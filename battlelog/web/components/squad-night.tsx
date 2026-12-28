import { t, tMessage, dateLocale } from '../lib/i18n';
import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { parseBf4ServerUrl } from '../../social/bf4-server';
import type { CommunityEvent, EventServer } from '../../social/service';


type EventGame = 'bf4' | 'bf6';
type EventAction = (body: unknown) => Promise<boolean>;

export function squadNightPath(game: EventGame, id: string) {
  return `/${game}/community/event/${id}`;
}

function ServerFields({ game, slot }: { game: EventGame; slot: 'primary' | 'backup' }) {
  return <fieldset className="space-y-2 rounded border border-line p-3">
    <legend className="px-1 text-sm">{t("{0} (optional)", slot === 'primary' ? t("Primary server") : t("Backup server"))}</legend>
    <label className="block text-xs text-dim">
      {t("Server name")}<input className="bl-input mt-1 w-full" name={slot + 'Name'} maxLength={120} />
    </label>
    {game === 'bf4'
      ? <label className="block text-xs text-dim">
          {t("BF4 PC Battlelog link")}<input className="bl-input mt-1 w-full" name={slot + 'Url'} type="url" maxLength={2048} />
        </label>
      : <div className="grid gap-2 sm:grid-cols-2">
          <label className="block text-xs text-dim">
            {t("Portal experience code")}<input className="bl-input mt-1 w-full" name={slot + 'Experience'} maxLength={40} pattern="[A-Za-z0-9\-]+" />
          </label>
          <label className="block text-xs text-dim">
            {t("Lobby join code")}<input className="bl-input mt-1 w-full" name={slot + 'Join'} maxLength={40} pattern="[A-Za-z0-9\-]+" />
          </label>
        </div>}
  </fieldset>;
}

function readServer(form: FormData, game: EventGame, slot: 'primary' | 'backup') {
  const name = String(form.get(slot + 'Name') ?? '').trim();
  if (game === 'bf4') {
    const url = String(form.get(slot + 'Url') ?? '').trim();
    if (!name && !url) return undefined;
    if (!name || !parseBf4ServerUrl(url)) throw new Error(t("Enter a name and an official BF4 PC link for the {0} server.", t(slot)));
    return { game, name, url };
  }
  const experienceCode = String(form.get(slot + 'Experience') ?? '').trim() || undefined;
  const joinCode = String(form.get(slot + 'Join') ?? '').trim() || undefined;
  if (!name && !experienceCode && !joinCode) return undefined;
  if (!name) throw new Error(t("Enter a name for the {0} server.", t(slot)));
  return { game, name, experienceCode, joinCode };
}

export function SquadNightForm({ game, groups, busy, act, onCreated }: {
  game: EventGame; groups: { id: string; name: string }[]; busy: boolean; act: EventAction; onCreated: () => void;
}) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const starts = new Date(String(data.get('starts'))).getTime();
    try {
      if (!Number.isFinite(starts)) throw new Error(t("Choose a valid date and time."));
      const primaryServer = readServer(data, game, 'primary');
      const backupServer = readServer(data, game, 'backup');
      if (backupServer && !primaryServer) throw new Error(t("Add a primary server before adding a backup."));
      if (await act({
        action: 'event-create', game, starts, title: data.get('title'), description: data.get('description'),
        groupId: data.get('group') || undefined, primaryServer, backupServer,
      })) onCreated();
    } catch (e) {
      setError(e instanceof Error ? tMessage(e.message) : t("Could not create the event."));
    }
  }
  return <form className="panel space-y-3 p-4" onSubmit={submit}>
    <h2 className="font-display text-lg uppercase">{t("Plan Squad Night")}</h2>
    <label className="block text-xs text-dim">
      {t("Title")}<input className="bl-input mt-1 w-full" name="title" minLength={3} maxLength={70} required />
    </label>
    <label className="block text-xs text-dim">
      {t("Your local date and time")}<input className="bl-input mt-1 w-full" name="starts" type="datetime-local" required />
    </label>
    {groups.length > 0 && <label className="block text-xs text-dim">
      {t("Group")}<select className="bl-input mt-1 w-full" name="group">
        <option value="">{t("No group")}</option>
        {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
      </select>
    </label>}
    <label className="block text-xs text-dim">
      {t("Details")}<textarea className="bl-input mt-1 w-full" name="description" maxLength={500} rows={3} />
    </label>
    <ServerFields game={game} slot="primary" />
    <ServerFields game={game} slot="backup" />
    {game === 'bf6' && <p className="text-xs text-dim">{t("Use the experience code for Portal search and the join code for a specific lobby. Only share codes intended for Reborn members.")}</p>}
    {error && <p role="alert" className="text-orange-300">{error}</p>}
    <button disabled={busy} className="btn btn-accent">{t("Create event")}</button>
  </form>;
}

function Destination({ server, backup = false, copy }: { server: EventServer; backup?: boolean; copy: (text: string, label: string) => void }) {
  return <div className="space-y-2 rounded border border-line p-3">
    <p className="text-xs text-dim">{backup ? t("Backup server") : t("Primary server")}</p>
    <p className="break-words font-semibold">{server.name}</p>
    {server.game === 'bf4' ? <a className="btn-primary" href={`/bf4/servers/${encodeURIComponent(server.serverId)}`}>{t("View server on Reborn")}</a> : <>
      <p className="text-xs text-dim">{t("Open Battlefield 6 and use Portal to find the server or lobby.")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => copy(server.name, t("Server name"))}>{t("Copy server name")}</button>
        {server.experienceCode && <button type="button" className="btn" onClick={() => copy(server.experienceCode!, t("Experience code"))}>{t("Copy experience code")}</button>}
        {server.joinCode && <button type="button" className="btn" onClick={() => copy(server.joinCode!, t("Join code"))}>{t("Copy join code")}</button>}
      </div>
      {server.experienceCode && <p className="text-xs">{t("Experience code")}{" "}<code>{server.experienceCode}</code></p>}
      {server.joinCode && <p className="text-xs">{t("Lobby join code")}{" "}<code>{server.joinCode}</code></p>}
    </>}
  </div>;
}

export function SquadNightCard({ event, me, busy, act, detail = false }: {
  event: CommunityEvent; me: string; busy: boolean; act: EventAction; detail?: boolean;
}) {
  const [notice, setNotice] = useState('');
  const path = squadNightPath(event.game, event.id);
  const upcoming = event.starts >= Date.now();
  async function copy(value: string, name: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(name + ' copied.');
    } catch {
      setNotice(t("Copy manually: ") + value);
    }
  }
  return <article className="space-y-3 border-b border-line p-4 last:border-0">
    <div className="flex flex-wrap justify-between gap-2">
      <div>
        {!detail && <h3 className="font-display text-lg"><Link className="hover:text-accent" to={path}>{event.title}</Link></h3>}
        <p className="text-xs text-accent">{t("{0} · hosted by @{1}", new Date(event.starts).toLocaleString(dateLocale), event.ownerHandle)}</p>
        {event.groupId && <Link className="text-xs underline" to={`/${event.game}/community/${event.groupId}`}>{event.groupName}</Link>}
      </div>
      <span className="text-xs text-dim">{t("{0} attending", event.attending)}</span>
    </div>
    {event.description && <p className="whitespace-pre-wrap break-words text-sm">{event.description}</p>}
    {event.primaryServer && <div className="grid gap-2 sm:grid-cols-2">
      <Destination server={event.primaryServer} copy={copy} />
      {event.backupServer && <Destination server={event.backupServer} copy={copy} backup />}
    </div>}
    <div className="flex flex-wrap gap-2">
      {(upcoming || !!event.joined) && <button disabled={busy} className="btn" onClick={() => void act({
        action: event.joined ? 'event-leave' : 'event-join', target: event.id,
      })}>{event.joined ? t("Cancel RSVP") : t("Attend")}</button>}
      <button className="btn" onClick={() => void copy(window.location.origin + path, t("Event link"))}>{t("Copy event link")}</button>
      {event.owner === me && <button disabled={busy} className="btn" onClick={() => {
        if (window.confirm(t("Delete this event?"))) void act({ action: 'event-delete', target: event.id });
      }}>{t("Delete")}</button>}
    </div>
    {notice && <p role="status" className="break-all text-xs text-dim">{notice}</p>}
  </article>;
}
