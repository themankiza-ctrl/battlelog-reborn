import { t } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'wouter';
import { Img, Panel } from './bits';
import type { Game } from '../lib/games';
import { LOADOUT_CLASSES, loadoutLabUrl, loadoutScreenUrl, useSavedLoadouts, type SavedLoadout } from '../lib/saved-loadouts';
import { variantLabel } from '../lib/weapons';
import { useWeapons } from '../queries/weapons';

export function LoadoutCards({ game, selectedName, onSelect }: {
  game: Game; selectedName?: string | null; onSelect?: (name: string) => void;
}) {
  const [loadouts, save] = useSavedLoadouts(game);
  const [notice, setNotice] = useState('');
  const query = useWeapons(game);
  const weapons = new Map(query.data?.weapons.map(weapon => [weapon.id, weapon]));
  const active = loadouts.find(item => item.name === selectedName) ?? loadouts[0];
  const displayed = onSelect && active ? [active] : loadouts;

  function update(item: SavedLoadout) {
    const persisted = save(loadouts.map(row => row.name === item.name ? item : row));
    setNotice(persisted ? t("Loadout details saved.") : t("Browser storage unavailable. Changes apply for this visit."));
  }

  return <Panel title={t("Saved loadouts")} bodyClass="space-y-3 p-4">
    {!loadouts.length && <p className="text-sm text-dim">{t("Choose weapons and attachments in Loadout Lab, then name and save the selection.")}</p>}
    {onSelect && active && <label className="flex flex-wrap items-center gap-2 text-sm">{t("Loadout")}
      <select value={active.name} onChange={event => onSelect(event.target.value)} className="bl-input max-w-full">
        {loadouts.map(item => <option key={item.name}>{item.name}</option>)}
      </select>
    </label>}
    {!!loadouts.length && query.isError && <p className="text-sm text-dim">{t("Weapon details are unavailable. Your selections are still saved.")}</p>}
    <div className={onSelect ? 'space-y-3' : 'grid items-start gap-3 lg:grid-cols-2'}>
      {displayed.map(item => <article key={item.name} className="min-w-0 space-y-3 border border-line bg-panel2 p-4">
        <div>
          {item.className && <p className="stat-label">{item.className}</p>}
          <h3 className="break-words font-display text-lg">{item.name}</h3>
          {item.notes && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-dim">{item.notes}</p>}
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {item.ids.map(id => {
            const weapon = weapons.get(id);
            const variant = item.variants[id];
            return <li key={id} className="flex min-w-0 items-center gap-3 py-2">
              {weapon?.img && <Img src={weapon.img} alt="" className="h-10 w-24 shrink-0 object-contain"/>}
              <div className="min-w-0 break-words">
                {weapon ? <Link className="font-medium hover:text-accent" to={`/${game}/weapons/${encodeURIComponent(id)}`}>{weapon.name}</Link>
                  : <span>{id}</span>}
                <p className="text-xs text-dim">{variant ? t(variantLabel(variant)) : t("No attachment variant selected")}</p>
              </div>
            </li>;
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Link className="btn" to={loadoutLabUrl(game, item)}>{t("Open in Loadout Lab")}</Link>
          {!onSelect && <a className="btn" href={loadoutScreenUrl(game, item.name)} target="_blank" rel="noopener noreferrer">{t("Open on second screen")}</a>}
        </div>
        {!onSelect && <details>
          <summary className="cursor-pointer text-sm text-accent">{t("Edit class and notes")}</summary>
          <LoadoutDetails key={JSON.stringify([item.className, item.notes])} item={item} onSave={update}/>
        </details>}
      </article>)}
    </div>
    {!loadouts.length && <Link className="btn" to={`/${game}/loadout-lab`}>{t("Open Loadout Lab")}</Link>}
    {notice && <p role="status" className="text-sm text-dim">{notice}</p>}
  </Panel>;
}

function LoadoutDetails({ item, onSave }: { item: SavedLoadout; onSave: (item: SavedLoadout) => void }) {
  const [className, setClass] = useState<SavedLoadout['className'] | ''>(item.className ?? '');
  const [notes, setNotes] = useState(item.notes ?? '');
  return <form className="mt-3 space-y-3" onSubmit={event => {
    event.preventDefault();
    onSave({ ...item, className: className || undefined, notes: notes.trim() || undefined });
  }}>
    <label className="block text-sm">{t("Class")}
      <select className="bl-input mt-1 block" value={className} onChange={event => setClass(LOADOUT_CLASSES.find(value => value === event.target.value) ?? '')}>
        <option value="">{t("Unassigned")}</option>
        {LOADOUT_CLASSES.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>
    <label className="block text-sm">{t("Notes")}
      <textarea className="bl-input mt-1 block w-full" rows={2} maxLength={240} value={notes} onChange={event => setNotes(event.target.value)}/>
    </label>
    <button type="submit" className="btn">{t("Save details")}</button>
  </form>;
}
