import { t } from '../lib/i18n';
import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { Plus, X, RotateCcw } from "lucide-react";
import { Empty, ErrorBox, Img, Loader, PageHeader, Panel, Seg, SourceNote } from "../components/bits";
import { useGame, useInk } from "../components/provider";
import { WeaponSectionNav } from "../components/weapon-section-nav";
import { CHART_METRICS, WeaponChart, type ChartMetric } from "../components/weapon-charts";
import { COMPARE_MAX, useCompare } from "../lib/compare";
import { GAMES } from "../lib/games";
import { PALETTE, applyVariant, btk, damageAt, rpmOf, ttk, variantLabel } from "../lib/weapons";
import { useSavedLoadouts } from "../lib/saved-loadouts";
import { useWeaponDetails, useWeapons } from "../queries/weapons";
import { LoadoutLab } from "../components/loadout-lab";
import { readScenario, type LoadoutScenario } from "../lib/loadout-scenario";

const number = (v: number | null | undefined, unit = "") => v != null && Number.isFinite(v) ? `${Math.round(v * 100) / 100}${unit}` : "—";

export default function Compare() {
  const game = useGame();
  return <Comparison key={game} lab={false} />;
}

export function LoadoutLabPage() {
  const game = useGame();
  return <Comparison key={game} lab />;
}

function Comparison({ lab }: { lab: boolean }) {
  const ink = useInk();
  const game = useGame();
  const query = useWeapons(game);
  const compare = useCompare(game);
  const shared = useSearch();
  const [scenario, setScenario] = useState<LoadoutScenario>(() => readScenario(new URLSearchParams(shared)));
  const [search, setSearch] = useState("");
  const [metric, setMetric] = useState<ChartMetric>("damage");
  const [range, setRange] = useState(100);
  const [distance, setDistance] = useState(25);
  const [travel, setTravel] = useState(false);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [loadoutName, setLoadoutName] = useState('');
  const [shareStatus, setShareStatus] = useState('');
  const [saved, setSaved] = useSavedLoadouts(game);
  useEffect(() => {
    const params = new URLSearchParams(shared);
    setScenario(readScenario(params));
    if (!params.has('weapon')) return;
    const ids = params.getAll('weapon').filter(id => id.length > 0 && id.length <= 120).slice(0, COMPARE_MAX);
    compare.set(ids);
    setDistance(readScenario(params).distance);
    setTravel(params.get('travel') === '1');
    try {
      const raw: unknown = JSON.parse(params.get('variants') || '{}');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        const items = Object.entries(raw).filter(([id, value]) => ids.includes(id) && typeof value === 'string' && value.length <= 100);
        setVariants(Object.fromEntries(items));
      }
    } catch { setVariants({}); }
  // Reload shared controls only when the actual query string changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, shared]);
  function persist(next: typeof saved) {
    const persisted = setSaved(next);
    if (!persisted) setShareStatus(t("Browser storage unavailable. Changes apply for this visit."));
    return persisted;
  }
  function saveLoadout() {
    const name = loadoutName.trim().slice(0, 40);
    if (!name || !compare.ids.length) return;
    const next = [{ ...saved.find(x => x.name === name), name, ids: compare.ids, variants }, ...saved.filter(x => x.name !== name)].slice(0, 10);
    if (persist(next)) { setLoadoutName(''); setShareStatus(t("Saved {0} on this device.", name)); }
  }
  async function shareComparison() {
    const url = new URL(`/${game}/${lab ? "loadout-lab" : "compare"}`, window.location.origin);
    compare.ids.forEach(id => url.searchParams.append('weapon', id));
    url.searchParams.set('distance', String(lab ? scenario.distance : distance));
    if (lab ? scenario.travel : travel) url.searchParams.set('travel', '1');
    if (lab) {
      url.searchParams.set('health', String(scenario.health));
      url.searchParams.set('hits', scenario.hitPattern);
    }
    if (Object.keys(variants).length) url.searchParams.set('variants', JSON.stringify(variants));
    try { await navigator.clipboard.writeText(url.href); setShareStatus(t("Comparison link copied.")); }
    catch { setShareStatus(t("Copy this link: {0}", url.href)); }
  }
  const byId = useMemo(() => new Map(query.data?.weapons.map(w => [w.id, w]) ?? []), [query.data]);
  const known = useMemo(() => compare.ids.filter(id => byId.has(id)), [compare.ids, byId]);
  const details = useWeaponDetails(game, known);
  const selected = useMemo(() => compare.ids.flatMap(id => {
    const w = details.weapons.find(weapon => weapon.id === id);
    return w ? [applyVariant(w, variants[id] ?? null)] : [];
  }), [details.weapons, compare.ids, variants]);
  const matches = useMemo(() => (query.data?.weapons ?? []).filter(w => !compare.ids.includes(w.id) && w.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 12), [query.data, compare.ids, search]);
  const invalid = compare.ids.filter(id => !byId.has(id));

  const snapshotDate = query.data?.meta.snapshotDate;
  const patch = query.data?.meta.bf6Version?.version;
  const version = [typeof snapshotDate === 'string' && t("Snapshot ") + snapshotDate, typeof patch === 'string' && t("Patch ") + patch].filter(Boolean).join(' · ');
  return <div className="reveal">
    <PageHeader title={lab ? t("Loadout Lab") : t("Weapon comparison")}
      sub={lab ? t("{0} · Compare the same shot scenario across multiple weapons.", GAMES[game].name) : t("{0} · Up to eight weapons.", GAMES[game].name)}
      right={<><Link className="btn" to={`/${game}/loadouts`}>{t("Saved loadouts")}</Link><Link className="btn" to={`/${game}/${lab ? "compare" : "loadout-lab"}`}>{lab ? t("Weapon comparison") : t("Open Loadout Lab")}</Link></>} />
    {!lab && <WeaponSectionNav game={game} view="compare" selected={compare.ids.length} />}
    {query.isLoading ? <Loader label={t("Loading weapon data")} /> : query.error ? <><ErrorBox error={query.error} /><button className="btn mt-3" onClick={() => query.refetch()}>{t("Retry")}</button></> : <>
      <Panel title={t("Your selection · {0}/{1}", known.length, COMPARE_MAX)} right={<button className="btn" disabled={!compare.ids.length} onClick={() => { compare.set([]); setVariants({}); }}><RotateCcw size={12} />{" "}{t("Clear all")}</button>}>
        <div className="border-b border-line p-3 space-y-3">
          <div className="flex flex-wrap gap-2"><input className="bl-input" aria-label={t("Loadout name")} maxLength={40} placeholder={t("Name this loadout")} value={loadoutName} onChange={e => setLoadoutName(e.target.value)} /><button className="btn" onClick={saveLoadout} disabled={!compare.ids.length || !loadoutName.trim()}>{t("Save loadout")}</button><button className="btn" onClick={() => void shareComparison()} disabled={!compare.ids.length}>{t("Share comparison")}</button></div>
          {!!saved.length && <div className="flex flex-wrap gap-2">{saved.map(x => <span className="flex items-center border border-line" key={x.name}><button className="px-3 py-1 text-sm hover:text-accent" onClick={() => { compare.set(x.ids); setVariants(x.variants); setShareStatus(t("Loaded {0}.", x.name)); }}>{x.name}</button><button className="px-2" aria-label={t("Delete {0}", x.name)} onClick={() => persist(saved.filter(y => y.name !== x.name))}>×</button></span>)}</div>}
          <p className="text-xs text-dim">{lab ? t("Loadouts are saved on this device. Shared links include the current weapons, attachments and scenario.") : t("Loadouts are saved on this device. Shared links include the current weapons, attachments and distance.")}</p><p role="status" className="text-xs text-dim break-all">{shareStatus}</p>
        </div>
        {details.error && <div className="p-3"><ErrorBox error={details.error} /><button className="btn mt-3" onClick={details.retry}>{t("Retry")}</button></div>}
        {details.isLoading && <Loader label={t("Loading weapon details")} />}
        {!known.length && <Empty>{t("Choose weapons below, or add them from the weapon database.")}</Empty>}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4">
          {selected.map((w, i) => <article key={w.id} className="min-w-0 border-b border-r border-line p-3" style={{ borderTop: `3px solid ${PALETTE[i]}` }}>
            <div className="flex items-center justify-between gap-2"><Link className="font-display uppercase hover:text-accent" to={`/${game}/weapons/${w.id}`}>{w.name}</Link><button className="btn p-1" aria-label={t("Remove {0}", w.name)} onClick={() => compare.toggle(w.id)}><X size={14} /></button></div>
            <Img src={w.img} alt="" className="mx-auto my-3 h-12 max-w-full object-contain" />
            <div className="text-xs text-dim">{t(w.cls)} · {number(rpmOf(w))} RPM</div>
            {Object.keys(w.variants ?? {}).length > 0 && <label className="mt-3 block text-xs text-dim">{t("Attachments")}<select aria-label={t("{0} attachments", w.name)} className="bl-input mt-1 w-full" value={variants[w.id] ?? ""} onChange={e => setVariants(v => ({ ...v, [w.id]: e.target.value }))}><option value="">{t("No attachments")}</option>{Object.keys(w.variants).map(k => <option key={k} value={k}>{variantLabel(k)}</option>)}</select></label>}
          </article>)}
        </div>
        {!!invalid.length && <div className="p-3 text-sm text-dim">{t("{0} saved selections are no longer available.", invalid.length)}{" "}<button className="underline" onClick={() => compare.set(compare.ids.filter(id => byId.has(id)))}>{t("Remove unavailable selections")}</button></div>}
        <div className="border-t border-line p-3">
          <label className="block text-xs text-dim" htmlFor="compare-search">{t("Add a weapon {0}", compare.full ? t("— selection is full") : "")}</label>
          <input aria-label={t("Search weapons to compare")} id="compare-search" type="search" className="bl-input my-2 w-full sm:max-w-sm" placeholder={t("Search weapons…")} value={search} onChange={e => setSearch(e.target.value)} />
          <div className="flex flex-wrap gap-2">{matches.map(w => <button key={w.id} className="chip flex items-center gap-1" disabled={compare.full} onClick={() => compare.toggle(w.id)}><Plus size={12} />{w.name}</button>)}</div>
          {!matches.length && <p className="text-sm text-dim">{t("No matching weapons available to add.")}</p>}
        </div>
      </Panel>
      {lab && <LoadoutLab weapons={selected} scenario={scenario} onChange={setScenario}
        source={GAMES[game].weaponSource} version={version} />}
      {!lab && selected.length > 0 && <>
        <Panel title={t("Performance over distance")} className="mt-5" bodyClass="p-3 sm:p-5">
          <Seg value={metric} options={CHART_METRICS} onChange={setMetric} />
          <div className="my-5 flex flex-wrap items-center gap-5 text-sm">
            <label className="flex items-center gap-2">{t("Chart range")}<select className="bl-input" value={range} onChange={e => setRange(Number(e.target.value))}>{[50, 100, 200, 300].map(n => <option key={n} value={n}>{n} m</option>)}</select></label>
            <label className="flex items-center gap-2"><input aria-label={t("Include bullet travel in TTK")} type="checkbox" checked={travel} onChange={e => setTravel(e.target.checked)} />{" "}{t("Include bullet travel in TTK")}</label>
          </div>
          <WeaponChart weapons={selected} metric={metric} range={range} travel={travel} height={330} />
        </Panel>
        <Panel title={t("Side by side")} className="mt-5" bodyClass="p-3 sm:p-5">
          <label className="mb-4 flex items-center gap-3 text-sm">{t("Distance: {0} m", distance)}<input aria-label={t("Table distance")} type="range" min="0" max="300" step="5" value={distance} onChange={e => setDistance(Number(e.target.value))} /></label>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm tabnum"><thead><tr><th className="p-3">{t("Metric")}</th>{selected.map((w, i) => <th className="min-w-32 p-3 font-display" style={{ color: ink(PALETTE[i]) }} key={w.id}>{w.name}</th>)}</tr></thead><tbody>
            {[
              { label: t("Damage / shot at {0} m", distance), value: (w: typeof selected[number]) => number(damageAt(w, distance) * Math.max(1, w.pellets)) },
              { label: t("Shots to kill · 100 HP"), value: (w: typeof selected[number]) => number(btk(w, distance)) },
              { label: `TTK${travel ? t(" + travel") : ""}`, value: (w: typeof selected[number]) => number(ttk(w, distance, travel), " ms") },
              { label: t("Rate of fire"), value: (w: typeof selected[number]) => number(rpmOf(w), " RPM") },
              { label: t("Magazine"), value: (w: typeof selected[number]) => number(w.mag) },
              { label: t("Empty reload"), value: (w: typeof selected[number]) => number(w.reloadEmpty, " s") },
              { label: t("Muzzle velocity"), value: (w: typeof selected[number]) => number(w.velocity, " m/s") },
            ].map(row => <tr key={row.label} className="border-t border-line"><th className="p-3 font-normal text-dim">{row.label}</th>{selected.map(w => <td className="p-3" key={w.id}>{row.value(w)}</td>)}</tr>)}
          </tbody></table></div>
        </Panel>
      </>}
      {!lab && <SourceNote>{t("Snapshot:")}{" "}{query.data?.meta.snapshotDate ?? t("date unknown")}{" "}{t("· {0}. 100 HP, body shots, no misses, no reloads. Shotguns assume all pellets hit. TTK uses ideal cyclic fire; burst delays are not modeled. Travel in TTK assumes constant muzzle velocity. Spread and trajectory are experimental estimates, not verified game simulation. “—” means unavailable.", GAMES[game].weaponSource)}</SourceNote>}
    </>}
  </div>;
}
