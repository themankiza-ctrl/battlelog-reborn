import { t } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'wouter';
import type { Game } from '../lib/games';
import { localDay, REMINDER_LIMIT, useUnlockReminders, type UnlockReminder } from '../lib/unlock-reminders';
import { Panel } from './bits';

export function UnlockReminders({ game, compact = false }: { game: Game; compact?: boolean }) {
  const [items, save] = useUnlockReminders(game);
  const [notice, setNotice] = useState('');
  const [weapon, setWeapon] = useState('');
  const [target, setTarget] = useState('');
  const [due, setDue] = useState('');
  const today = localDay();
  const dueCount = items.filter(item => !item.done && item.due && item.due <= today).length;
  const sorted = items.filter(item => !compact || !item.done).sort((a, b) =>
    Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'));

  function update(next: UnlockReminder[]) {
    setNotice(save(next) ? '' : t("Browser storage unavailable. Changes apply for this visit."));
  }

  return <Panel title={t("Unlock reminders")} right={dueCount ? <strong className="text-accent">{t("{0} due", dueCount)}</strong> : undefined}
    bodyClass="space-y-3 p-4">
    {!compact && <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.5fr_1fr_auto] lg:items-end"
      onSubmit={event => {
        event.preventDefault();
        if (!target.trim() || items.length >= REMINDER_LIMIT) return;
        update([{ id: crypto.randomUUID(), weapon: weapon.trim(), target: target.trim(), due, done: false }, ...items]);
        setWeapon(''); setTarget(''); setDue('');
      }}>
      <label className="min-w-0 text-sm">{t("Weapon (optional)")}
        <input className="bl-input mt-1 w-full" maxLength={80} value={weapon} onChange={event => setWeapon(event.target.value)}/>
      </label>
      <label className="min-w-0 text-sm">{t("Attachment or unlock")}
        <input className="bl-input mt-1 w-full" maxLength={100} value={target} onChange={event => setTarget(event.target.value)} required/>
      </label>
      <label className="min-w-0 text-sm">{t("Remind on (optional)")}
        <input type="date" className="bl-input mt-1 w-full" value={due} onChange={event => setDue(event.target.value)}/>
      </label>
      <button type="submit" disabled={!target.trim() || items.length >= REMINDER_LIMIT} className="btn btn-accent">{t("Add reminder")}</button>
    </form>}
    {!compact && <p className="text-xs text-dim">{items.length >= REMINDER_LIMIT
      ? t("Remove a reminder to add another.") : t("Mark your own unlocks as complete. Reminders are saved in this browser and shown here and on the second screen.")}</p>}
    {sorted.length ? <ul className="divide-y divide-line">
      {sorted.map(item => <li key={item.id} className="flex min-w-0 items-start justify-between gap-3 py-2">
        <label className="flex min-w-0 items-start gap-2">
          <input className="mt-1 shrink-0 accent-accent" type="checkbox" checked={item.done}
            onChange={event => update(items.map(row => row.id === item.id ? { ...row, done: event.target.checked } : row))}/>
          <span className="min-w-0 break-words">
            <span className={item.done ? 'line-through text-dim' : ''}>{item.target}</span>
            {(item.weapon || item.due) && <span className={`block text-xs ${!item.done && item.due && item.due <= today ? 'text-accent' : 'text-dim'}`}>
              {[item.weapon, item.due && (item.due < today && !item.done ? t("Overdue · {0}", item.due) : item.due === today && !item.done ? t("Due today") : item.due)].filter(Boolean).join(' · ')}
            </span>}
          </span>
        </label>
        {!compact && <button type="button" className="btn shrink-0" aria-label={t("Remove reminder for {0}", item.target)}
          onClick={() => update(items.filter(row => row.id !== item.id))}>{t("Remove")}</button>}
      </li>)}
    </ul> : <p className="text-sm text-dim">{t("No pending reminders.")}</p>}
    {compact && <Link className="btn" to={`/${game}/loadouts#unlocks`}>{t("Manage reminders")}</Link>}
    {notice && <p role="status" className="text-xs text-dim">{notice}</p>}
  </Panel>;
}
