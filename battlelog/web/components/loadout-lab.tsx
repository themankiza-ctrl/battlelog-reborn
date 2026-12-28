import { t } from '../lib/i18n';
import { Panel, SourceNote } from './bits';
import { scenarioDamage, type HitPattern, type LoadoutScenario } from '../lib/loadout-scenario';
import { useInk } from './provider';
import { type Weapon, PALETTE } from '../lib/weapons';

const hitLabels: Record<HitPattern, string> = {
  body: t("Body shots"),
  'opening-head': t("First hit to head"),
  head: t("Headshots"),
};

const format = (value: number | null | undefined) =>
  value == null || !Number.isFinite(value) ? '—' : String(Math.round(value * 100) / 100);

export function LoadoutLab({ weapons, scenario, onChange, source, version }: {
  weapons: Weapon[];
  scenario: LoadoutScenario;
  onChange: (scenario: LoadoutScenario) => void;
  source: string;
  version?: string;
}) {
  const ink = useInk();
  const { health, distance, travel, hitPattern } = scenario;
  const stats = weapons.map(w => scenarioDamage(w, scenario));
  const timed = stats.flatMap(s => s?.time == null ? [] : [s.time]);
  const best = Math.min(...timed);
  const comparable = timed.length >= 2;

  return <>
    <Panel title={t("Loadout Lab")} className="mt-5" bodyClass="p-3 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="flex min-w-0 flex-col gap-2 text-sm">{t("Distance · {0} m", distance)}
          <input type="range" min={0} max={300} step={1} value={distance} aria-label={t("Loadout Lab distance")}
            onChange={event => onChange({ ...scenario, distance: Number(event.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">{t("Hit pattern")}
          <select className="bl-input" value={hitPattern} onChange={event => onChange({ ...scenario, hitPattern: event.target.value as HitPattern })}>
            {Object.entries(hitLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">{t("Target HP")}
          <input type="number" className="bl-input w-24" min={1} max={250} step={1} value={health}
            onChange={event => {
              const hp = event.target.valueAsNumber;
              if (Number.isFinite(hp)) onChange({ ...scenario, health: Math.max(1, Math.min(250, Math.round(hp))) });
            }} />
        </label>
      </div>
      <label className="my-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={travel} onChange={event => onChange({ ...scenario, travel: event.target.checked })} />
        {t("Include flight time")}
      </label>
      {weapons.length ? <div className="overflow-x-auto">
        <table className="w-full text-left text-sm tabnum">
          <thead><tr><th className="p-2">{t("At {0} m", distance)}</th>{weapons.map((w, i) =>
            <th scope="col" className="min-w-28 p-2" key={w.id} style={{ color: ink(PALETTE[i]) }}>{w.name}</th>
          )}</tr></thead>
          <tbody>
            <tr className="border-t border-line"><th scope="row" className="p-2 font-normal text-dim">{t("First shot damage")}</th>
              {weapons.map((w, i) => <td key={w.id} className="p-2">{format(stats[i]?.firstHit)}</td>)}</tr>
            {hitPattern === 'opening-head' && <tr className="border-t border-line"><th scope="row" className="p-2 font-normal text-dim">{t("Follow-up damage")}</th>
              {weapons.map((w, i) => <td key={w.id} className="p-2">{format(stats[i]?.nextHit)}</td>)}</tr>}
            <tr className="border-t border-line"><th scope="row" className="p-2 font-normal text-dim">{t("Shots to reach {0} HP", health)}</th>
              {weapons.map((w, i) => <td key={w.id} className="p-2">{format(stats[i]?.shots)}</td>)}</tr>
            <tr className="border-t border-line"><th scope="row" className="p-2 font-normal text-dim">{t("Ideal time")}</th>
              {weapons.map((w, i) => {
                const result = stats[i];
                const fastest = comparable && result?.time != null && Math.abs(result.time - best) < 0.005;
                return <td key={w.id} className="p-2">
                  {result?.reloadNeeded ? t("Reload needed") : result?.time == null ? '—' : format(result.time) + t(" ms")}
                  {fastest && <span className="ml-2 text-xs text-accent">{t("Fastest")}</span>}
                </td>;
              })}</tr>
          </tbody>
        </table>
      </div> : <p className="text-sm text-dim">{t("Add weapons above to compare them at this distance.")}</p>}
    </Panel>
    <SourceNote>{t("Archived data from {0}{1}. Estimates assume every shot and pellet lands in the selected pattern. Fire time uses the archived cyclic rate. The model omits healing, armor, burst delays and reload timing.", source, version ? ` · ${version}` : '')}</SourceNote>
  </>;
}
