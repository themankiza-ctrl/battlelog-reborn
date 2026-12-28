import { t } from '../lib/i18n';
import { Weapon3DViewer } from '../components/weapon-3d-viewer';
import { ArrowLeft, Check, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { PatternPlot } from "../components/chart";
import { Empty, ErrorBox, Img, Loader, Panel, Seg, SourceNote, Stat } from "../components/bits";
import { useGame } from "../components/provider";
import { CHART_METRICS, type ChartMetric, WeaponChart, defaultRange } from "../components/weapon-charts";
import { useCompare } from "../lib/compare";
import { fmt } from "../lib/format";
import { GAMES } from "../lib/games";
import { cn } from "../lib/utils";
import {
  type Weapon,
  type WeaponSummary,
  TABLE_DISTANCES,
  applyVariant,
  btk,
  classLabel,
  damageAt,
  dps,
  maxDamage,
  minDamage,
  partLabel,
  recoilBias,
  recoilPattern,
  rpmOf,
  trajectory,
  ttk,
  variantSlots,
  variantSplit,
} from "../lib/weapons";
import { useWeapon, useWeapons } from "../queries/weapons";
import { TierBadge } from "./weapons";

const NO_WEAPONS: WeaponSummary[] = [];

export default function WeaponPage() {
  const game = useGame();
  const { id } = useParams<{ id: string }>();
  const { data: base, isLoading, error } = useWeapon(game, id);
  const index = useWeapons(game);

  if (isLoading) return <Loader label={t("Loading weapon")} />;
  if (error) return <ErrorBox error={error} />;
  if (!base)
    return (
      <Panel title={t("Weapon not found")}>
        <Empty>
          {t("No weapon “{0}” in the {1} dataset.", id, GAMES[game].short)}{" "}<Link to={`/${game}/weapons`} className="text-accent underline">
            {t("Back to weapons")}
          </Link>
        </Empty>
      </Panel>
    );
  return <Detail key={base.id} base={base} all={index.data?.weapons ?? NO_WEAPONS} />;
}

function Detail({ base, all }: { base: Weapon; all: WeaponSummary[] }) {
  const game = base.game;
  const compare = useCompare(game);
  const slots = useMemo(() => variantSlots(base), [base]);
  const [pick, setPick] = useState<string[]>(["none", "none", "none"]);
  const vkey = pick.join("-");
  const hasVariant = vkey !== "none-none-none" && !!base.variants?.[vkey];
  const w = useMemo(() => applyVariant(base, hasVariant ? vkey : null), [base, vkey, hasVariant]);
  const [metric, setMetric] = useState<ChartMetric>("damage");
  const range = defaultRange([w]);

  const { base: baseName, variant } = variantSplit(base);
  const siblings = all.filter((o) => o.cls === base.cls && variantSplit(o).base === baseName);
  const inCompare = compare.ids.includes(base.id);
  const pattern = useMemo(() => recoilPattern(w, 20), [w]);
  const traj = useMemo(() => trajectory(w, 300, 50), [w]);
  const bias = recoilBias(w);
  const similar = useMemo(() => all.filter(other => other.id !== base.id && other.cls === base.cls && variantSplit(other).base !== baseName).flatMap(other => {
    const pairs = [[rpmOf(base), rpmOf(other)], [base.mag, other.mag], [base.velocity, other.velocity], [maxDamage(base), maxDamage(other)]];
    const differences = pairs.flatMap(([a,b]) => a != null && b != null && Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0 ? [Math.abs(a-b)/Math.max(a,b)] : []);
    return differences.length >= 2 ? [{ weapon: other, distance: differences.reduce((a,b) => a+b,0)/differences.length }] : [];
  }).sort((a,b) => a.distance-b.distance).slice(0,4), [all,base,baseName]);

  return (
    <div className="reveal space-y-4">
      <Link to={`/${game}/weapons`} className="on-photo inline-flex items-center gap-1 font-display text-xs uppercase text-dim hover:text-ink">
        <ArrowLeft className="size-3.5" />{" "}{t("All weapons")}
      </Link>

      <Weapon3DViewer game={game} weaponSlug={base.id} weaponName={base.name}
        stats={{damageMax: maxDamage(w), damageMin: minDamage(w), rpm: rpmOf(w), velocity: w.velocity}} />
      <section className="panel relative overflow-hidden">
        <div className="pointer-events-none absolute -right-10 top-1/2 h-[140%] w-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--bl-accent)_10%,transparent),transparent)]" />
        <div className="relative grid gap-6 p-5 md:grid-cols-[1fr_360px] md:items-center">
          <div>
            <div className="stat-label">{t(classLabel(game, base.cls))}</div>
            <h1 className="mt-1 flex flex-wrap items-center gap-3 font-display text-4xl font-bold uppercase leading-none">
              {baseName}
              {variant && <span className="border border-accent px-2 py-0.5 text-sm text-accent">{variant}</span>}
              <TierBadge tier={base.meta?.tier} />
            </h1>
            {base.description && <p className="mt-3 max-w-xl text-sm text-dim">{base.description}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className={cn("btn", inCompare && "btn-accent")}
                disabled={!inCompare && compare.full}
                onClick={() => compare.toggle(base.id)}
              >
                {inCompare ? <Check className="size-4" /> : <Plus className="size-4" />} {inCompare ? t("In compare") : t("Add to compare")}
              </button>
              <Link to={`/${game}/compare`} className="btn">
                {t("Open charts")}
              </Link>
            </div>
            {siblings.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center gap-1">
                <span className="stat-label mr-2">{game === "bf4" ? t("Ammo") : t("Variant")}</span>
                {siblings.map((s) => (
                  <Link key={s.id} to={`/${game}/weapons/${s.id}`} className={cn("chip", s.id === base.id && "on")}>
                    {variantSplit(s).variant ?? s.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <Img src={base.img} alt={base.name} className="h-40 w-full object-contain drop-shadow-[0_10px_30px_rgba(0,0,0,0.6)] [filter:var(--icon-filter,none)]" />
        </div>
        <div className="relative grid grid-cols-2 border-t border-line sm:grid-cols-4 lg:grid-cols-8">
          <Stat label={t("Fire rate")} value={fmt(rpmOf(w))} sub={w.rpmSingle && w.rpmSingle !== w.rpm ? t("{0} single", fmt(w.rpmSingle)) : t("rpm")} />
          <Stat label={t("Magazine")} value={w.mag ?? "—"} sub={w.ammo ?? undefined} />
          <Stat label={t("Damage")} value={`${fmt(maxDamage(w), 1)}`} sub={`→ ${fmt(minDamage(w), 1)}${w.pellets > 1 ? t(" · {0} pellets", w.pellets) : ""}`} />
          <Stat label={t("Velocity")} value={fmt(w.velocity)} sub="m/s" />
          <Stat label={t("Reload")} value={w.reloadLeft ? `${w.reloadLeft.toFixed(2)}s` : "—"} sub={w.reloadEmpty ? t("{0}s empty", w.reloadEmpty.toFixed(2)) : undefined} />
          <Stat label={t("Deploy")} value={w.deploy ? `${w.deploy.toFixed(2)}s` : "—"} />
          <Stat label={t("TTK (0m)")} value={fmtTtk(ttk(w, 0))} sub={t("{0} shots", btk(w, 0))} />
          <Stat label={t("DPS (0m)")} value={fmt(dps(w, 0))} />
        </div>
      </section>

      {game === "bf4" && Object.keys(base.variants ?? {}).length > 0 && (
        <Panel title={t("Attachments")} right={<span className="text-[11px] text-dim">{hasVariant ? t("Modified values highlighted") : vkey === "none-none-none" ? t("Base weapon") : t("Combo not in dataset")}</span>}>
          <div className="grid gap-3 p-3 md:grid-cols-3">
            {[t("Muzzle / barrel"), t("Grip / underbarrel"), t("Accessory")].map((label, i) =>
              slots[i].length > 1 ? (
                <div key={label}>
                  <div className="stat-label mb-1">{label}</div>
                  <div className="flex flex-wrap gap-1">
                    {slots[i].map((p) => (
                      <button key={p} type="button" className={cn("chip", pick[i] === p && "on")} onClick={() => setPick((o) => o.map((x, j) => (j === i ? p : x)))}>
                        {t(partLabel(p))}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null,
            )}
          </div>
          {hasVariant && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-3 py-2 text-xs">
              {Object.entries(base.variants[vkey]).map(([k, v]) => (
                <span key={k}>
                  <span className="text-dim">{k}</span> <b className="tabnum text-accent">{v}</b>
                  {base.raw?.[k] != null && <span className="text-dim">{" "}{t("(was {0})", String(base.raw[k]))}</span>}
                </span>
              ))}
            </div>
          )}
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Panel title={t("Charts")} right={<Seg value={metric} onChange={setMetric} options={CHART_METRICS} />} bodyClass="p-3">
          <WeaponChart weapons={[w]} metric={metric} range={metric === "drop" || metric === "flight" ? 300 : range} height={320} />
        </Panel>

        <Panel title={t("Shots & time to kill")}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line font-display text-[10px] uppercase text-dim">
                <th className="px-3 py-1.5 text-left">{t("Range")}</th>
                <th className="px-2 text-right">{t("Dmg")}</th>
                <th className="px-2 text-right">BTK</th>
                <th className="px-2 text-right">{t("BTK +HS")}</th>
                <th className="px-3 text-right">TTK</th>
              </tr>
            </thead>
            <tbody>
              {TABLE_DISTANCES.map((d) => (
                <tr key={d} className="border-b border-line last:border-0">
                  <td className="px-3 py-1.5 font-display">{d} m</td>
                  <td className="px-2 text-right tabnum">{fmt(damageAt(w, d) * Math.max(1, w.pellets), 1)}</td>
                  <td className="px-2 text-right tabnum font-semibold">{fin(btk(w, d))}</td>
                  <td className="px-2 text-right tabnum text-dim">{fin(btk(w, d, 1))}</td>
                  <td className="px-3 text-right tabnum">{fmtTtk(ttk(w, d))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-3 py-2 text-[11px] text-dim">
            {t("100 HP. “+HS” = first shot is a headshot at an assumed ×{0} multiplier. TTK is fire time only.", w.hsMul)}
            {w.pellets > 1 && t(" Shotgun values assume every pellet hits.")}
          </p>
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Panel title={t("Spread (degrees)")}>
          <KV
            rows={[
              [t("ADS standing"), w.spread.adsBase],
              [t("ADS moving"), w.spread.adsMove],
              [t("Hip standing"), w.spread.hipBase],
              [t("Hip moving"), w.spread.hipMove],
              [t("Increase / shot (ADS)"), w.spread.adsInc],
              [t("Increase / shot (hip)"), w.spread.hipInc],
              [t("Recovery / s"), w.spread.dec],
            ]}
          />
        </Panel>
        <Panel title={t("Recoil")}>
          <div className="flex items-start gap-3 p-3">
            <PatternPlot series={[{ name: w.name, color: "var(--bl-accent)", points: pattern }]} size={150} />
            <div className="min-w-0 flex-1 text-xs">
              <div className="stat-label mb-1">{t("Horizontal bias")}</div>
              <div className="relative mb-3 h-2 bg-white/10">
                <i className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 bg-accent" style={{ left: `${50 + bias * 50}%` }} />
                <i className="absolute left-1/2 top-0 h-full w-px bg-white/30" />
              </div>
              <p className="text-dim">{t("20-shot sample pattern, seeded — illustrates direction and spread of kicks, not an exact spray.")}</p>
            </div>
          </div>
          <KV
            rows={
              w.recoil.amount != null
                ? [
                    [t("Kick amount"), w.recoil.amount],
                    [t("Direction (°)"), w.recoil.direction],
                    [t("Variation (°)"), w.recoil.variation],
                    [t("Amount multiplier"), w.recoil.amountMul],
                    [t("Recovery"), w.recoil.decFactor],
                  ]
                : [
                    [t("Vertical"), w.recoil.up],
                    [t("Left"), w.recoil.left],
                    [t("Right"), w.recoil.right],
                    [t("First-shot ×"), w.recoil.fsrm],
                    [t("Recovery / s"), w.recoil.dec],
                  ]
            }
          />
        </Panel>
        <Panel title={t("Ballistics")}>
          <KV
            rows={[
              [t("Muzzle velocity (m/s)"), w.velocity],
              [t("Gravity (m/s²)"), w.gravity],
              [t("Drag"), w.drag],
            ]}
          />
          <table className="w-full border-t border-line text-xs">
            <thead>
              <tr className="font-display text-[10px] uppercase text-dim">
                <th className="px-3 py-1 text-left">{t("Range")}</th>
                <th className="text-right">{t("Drop")}</th>
                <th className="px-3 text-right">{t("Flight")}</th>
              </tr>
            </thead>
            <tbody>
              {traj.slice(1, 7).map(([d, drop, time]) => (
                <tr key={d} className="border-t border-line">
                  <td className="px-3 py-1 font-display">{d} m</td>
                  <td className="text-right tabnum">{t("{0} cm", fmt(drop * 100))}</td>
                  <td className="px-3 text-right tabnum">{t("{0} ms", fmt(time * 1000))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!traj.length && <Empty>{t("No projectile data.")}</Empty>}
        </Panel>
      </div>

      {base.meta?.loadout && (
        <Panel title={t("Meta loadout · battlefinity.gg{0}", base.meta.rating ? t(" · rating {0}", base.meta.rating.toFixed(2)) : "")}>
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(base.meta.loadout).map(([slot, part]) => (
              <div key={slot} className="bg-panel px-3 py-2">
                <div className="stat-label">{slot}</div>
                <div className="font-display font-semibold">{part}</div>
              </div>
            ))}
          </div>
          {base.unlock != null && <div className="border-t border-line px-3 py-2 text-xs text-dim">{t("Unlocks at rank {0}{1}", base.unlock, base.meta.playstyle ? ` · ${base.meta.playstyle}` : "")}</div>}
        </Panel>
      )}

      {similar.length > 0 && <Panel title={t("Similar weapons")}><div className="grid gap-px sm:grid-cols-2 lg:grid-cols-4">{similar.map(({weapon}) => <Link key={weapon.id} to={`/${game}/weapons/${weapon.id}`} className="bl-row p-4"><strong className="font-display">{weapon.name}</strong><span className="block mt-1 text-xs text-dim">{t("{0} RPM · {1} magazine", fmt(rpmOf(weapon)), weapon.mag ?? '—')}</span></Link>)}</div><p className="border-t border-line p-3 text-xs text-dim">{t("Suggestions use the same class and available fire rate, magazine size, velocity and maximum damage. They are approximations, not rankings.")}</p></Panel>}
      <RawData w={w} />
      <SourceNote>{t("Data: {0}. Values are game-file extracts; patches may have changed them.", GAMES[game].weaponSource)}</SourceNote>
    </div>
  );
}

function RawData({ w }: { w: Weapon }) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(w.raw ?? {}).filter(([, v]) => v == null || typeof v !== "object");
  if (!entries.length) return null;
  return (
    <Panel
      title={t("Raw values · {0}", entries.length)}
      right={
        <button type="button" className="chip" onClick={() => setOpen((o) => !o)}>
          {open ? t("Hide") : t("Show")}
        </button>
      }
    >
      {open && (
        <div className="grid gap-x-6 p-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b border-line py-1">
              <span className="truncate text-dim">{k}</span>
              <span className="mono shrink-0">{String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function KV({ rows }: { rows: [string, number | null | undefined][] }) {
  return (
    <div className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between px-3 py-1.5 text-sm">
          <span className="text-dim">{k}</span>
          <span className="tabnum font-display">{v == null ? "—" : +v.toFixed(3)}</span>
        </div>
      ))}
    </div>
  );
}

const fin = (n: number) => (Number.isFinite(n) ? n : "—");
export const fmtTtk = (time: number | null) => (time == null ? "—" : time === 0 ? t("1 hit") : t("{0} ms", Math.round(time)));
