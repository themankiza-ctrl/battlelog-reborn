import { t, dateLocale } from '../lib/i18n';
import { useState } from "react";
import { Link } from "wouter";
import { weaponKey } from "../../analyst/analysis";
import type { Profile, StatItem } from "../../api/routes/players";
import { useDeviceSetting } from "../hooks/use-device-setting";
import { fmt, pctf } from "../lib/format";
import { Img, Panel } from "./bits";
import { ProgressBar } from "./progress-bar";
import { WeaponProgressPanel } from "./weapon-progress-panel";

const MAX_GOALS = 5;
const milestones = [25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000];

type Goal = { key: string; name: string; target: number };

function normalizeGoals(input: unknown): Goal[] {
  if (!Array.isArray(input)) return [];
  return input.filter((item): item is Goal => item && typeof item.key === "string" && typeof item.name === "string"
    && Number.isSafeInteger(item.target) && item.target > 0).slice(0, MAX_GOALS);
}

function knownKills(weapon: StatItem | undefined) {
  return weapon && weapon.killsKnown !== false && Number.isSafeInteger(weapon.kills) && weapon.kills >= 0 ? weapon.kills : null;
}

function nextGoal(kills: number) {
  return milestones.find(target => target > kills) ?? (Math.floor(kills / 50_000) + 1) * 50_000;
}

export function SoldierWeaponGoals({ profile, updatedAt }: { profile: Profile; updatedAt: number }) {
  const [goals, save] = useDeviceSetting(`bl.${profile.game}.weapon-goals.${profile.personaId}`, "reborn:weapon-goals", normalizeGoals);
  const [selected, setSelected] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const available = new Map(profile.weapons.map(weapon => [weaponKey(weapon), weapon]));
  const pinned = new Set(goals.map(goal => goal.key));
  const options = [...available].filter(([key, weapon]) => !pinned.has(key) && knownKills(weapon) !== null)
    .sort(([, a], [, b]) => a.name.localeCompare(b.name));
  const choice = options.find(([key]) => key === selected) ?? options[0];
  const displayed = goals.length ? goals : [...available].filter(([, weapon]) => knownKills(weapon) !== null)
    .sort(([, a], [, b]) => b.kills - a.kills).slice(0, 3)
    .map(([key, weapon]) => ({ key, name: weapon.name, target: nextGoal(weapon.kills) }));

  function saveGoals(value: Goal[]) {
    setSaveFailed(!save(value));
  }

  return <section id="weapon-progress" className="scroll-mt-28" aria-label={t("Weapon progress")}>
    <Panel title={t("Weapon progress")} right={updatedAt > 0 ? <time dateTime={new Date(updatedAt).toISOString()} className="text-[11px] text-dim">
      {t("Loaded {0}", new Date(updatedAt).toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" }))}
    </time> : undefined} bodyClass="space-y-4 p-4">
      <p className="text-xs text-dim">{t("Pin up to {0} weapons to save personal kill milestones on this browser. Kills and accuracy update with the soldier’s stats.", MAX_GOALS)}</p>
      {choice && <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1 text-xs text-dim sm:max-w-xs">{t("Weapon to pin")}
          <select className="bl-input w-full" value={choice[0]} onChange={event => setSelected(event.target.value)}>
            {options.map(([key, weapon]) => <option key={key} value={key}>{weapon.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn text-xs" disabled={goals.length >= MAX_GOALS} onClick={() => {
          const [key, weapon] = choice;
          saveGoals([...goals, { key, name: weapon.name, target: nextGoal(weapon.kills) }]);
        }}>{t("Pin weapon")}</button>
      </div>}
      {displayed.length ? <ul className="grid gap-3 sm:grid-cols-2">
        {displayed.map(goal => {
          const weapon = available.get(goal.key);
          const kills = knownKills(weapon);
          return <li key={goal.key} className="min-w-0 space-y-2 border border-line bg-panel2 p-3">
            <div className="flex items-center justify-between gap-2">
              <Link to={`/${profile.game}/weapons?q=${encodeURIComponent(goal.name)}`} className="min-w-0 truncate font-display font-semibold hover:underline">{goal.name}</Link>
              {weapon?.image && <Img src={weapon.image} alt="" className="h-6 w-14 shrink-0 object-contain [filter:var(--icon-filter,none)]" />}
            </div>
            {kills === null ? <p className="text-xs text-dim">{t("Kill count unavailable in this snapshot.")}</p> : <>
              <div className="flex flex-wrap justify-between gap-2 text-xs tabnum"><span>{t("{0} / {1} kills", fmt(kills), fmt(goal.target))}</span><span className="text-dim">{t("{0} accuracy", pctf(weapon?.accuracy))}</span></div>
              <ProgressBar label={t("{0} kill milestone", goal.name)} current={kills} target={goal.target} />
            </>}
            {pinned.has(goal.key) && <div className="flex flex-wrap gap-2 text-xs">
              {kills !== null && kills >= goal.target && <button type="button" className="btn" onClick={() => saveGoals(goals.map(item => item.key === goal.key ? { ...item, target: nextGoal(kills) } : item))}>{t("Next milestone")}</button>}
              <button type="button" className="btn" aria-label={t("Unpin {0}", goal.name)} onClick={() => saveGoals(goals.filter(item => item.key !== goal.key))}>{t("Unpin")}</button>
            </div>}
          </li>;
        })}
      </ul> : <p className="text-sm text-dim">{t("This soldier’s weapon kill counts are currently unavailable.")}</p>}
      {saveFailed && <p role="status" className="text-xs text-dim">{t("Browser storage is unavailable. Changes will last for this session.")}</p>}
      <details onToggle={event => setShowHistory(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm text-accent">{t("Weapon history")}</summary>
        {showHistory && <div className="mt-3"><WeaponProgressPanel game={profile.game} personaId={profile.personaId} soldierName={profile.name} /></div>}
      </details>
    </Panel>
  </section>;
}
