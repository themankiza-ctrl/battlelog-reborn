import { t } from '../lib/i18n';
import { Check, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "wouter";
import { Empty, ErrorBox, Img, Loader, PageHeader, SourceNote } from "../components/bits";
import { useGame } from "../components/provider";
import { WeaponSectionNav } from "../components/weapon-section-nav";
import { COMPARE_MAX, useCompare } from "../lib/compare";
import { fmt } from "../lib/format";
import { GAMES } from "../lib/games";
import { cn } from "../lib/utils";
import { type WeaponGroup, type WeaponSummary, btk, classLabel, groupWeapons, maxDamage, minDamage, rpmOf, ttk } from "../lib/weapons";
import { useWeapons } from "../queries/weapons";

type Sort = "name" | "rpm" | "ttk" | "dmg" | "vel";

const TIER_COLOR: Record<string, string> = { S: "#ff7a00", A: "#e8b04b", B: "#7bc043", C: "#5ec8f2", D: "#9fb0c2" };

export function TierBadge({ tier }: { tier?: string }) {
  if (!tier) return null;
  return (
    <span className="inline-flex size-5 items-center justify-center font-display text-[11px] font-bold text-black" style={{ background: TIER_COLOR[tier] ?? "#888" }} title={t("battlefinity.gg tier {0}", tier)}>
      {tier}
    </span>
  );
}

export default function Weapons() {
  const game = useGame();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const cls = params.get("class") ?? "";
  const [sort, setSort] = useState<Sort>("name");
  const { data, isLoading, error } = useWeapons(game);
  const compare = useCompare(game);

  const setParam = (k: string, v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );

  const classes = useMemo(() => [...new Set((data?.weapons ?? []).map((w) => w.cls))], [data]);

  const sections = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const list = data.weapons.filter((w) => (!cls || w.cls === cls) && (!needle || w.name.toLowerCase().includes(needle) || w.cls.toLowerCase().includes(needle)));
    const groups = groupWeapons(list);
    const lead = (g: WeaponGroup) => g.members[0].w;
    const by: Record<Sort, (a: WeaponGroup, b: WeaponGroup) => number> = {
      name: (a, b) => a.base.localeCompare(b.base, "en", { numeric: true }),
      rpm: (a, b) => rpmOf(lead(b)) - rpmOf(lead(a)),
      ttk: (a, b) => (ttk(lead(a), 0) ?? 1e9) - (ttk(lead(b), 0) ?? 1e9),
      dmg: (a, b) => maxDamage(lead(b)) * lead(b).pellets - maxDamage(lead(a)) * lead(a).pellets,
      vel: (a, b) => (lead(b).velocity ?? 0) - (lead(a).velocity ?? 0),
    };
    return classes
      .map((c) => ({ cls: c, groups: groups.filter((g) => g.cls === c).sort(by[sort]) }))
      .filter((s) => s.groups.length);
  }, [data, q, cls, sort, classes]);

  const total = sections.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.members.length, 0), 0);
  const byId = useMemo(() => new Map((data?.weapons ?? []).map((w) => [w.id, w])), [data]);

  return (
    <div className="reveal pb-20">
      <PageHeader
        title={t("Weapons")}
        sub={
          <>
            {t("{0} weapon database — damage model, fire rate, ballistics, spread and recoil from {1}. Pick up to {2} weapons to overlay them on the charts.", GAMES[game].name, GAMES[game].weaponSource, COMPARE_MAX)}
          </>
        }
      />

      <WeaponSectionNav game={game} view="weapons" selected={compare.ids.length} />

      <div className="panel mb-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-2">
          <label className="relative flex min-w-[220px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 size-4 text-dim" />
            <input aria-label={t("Search weapons")} value={q} onChange={(e) => setParam("q", e.target.value)} placeholder={t("Search weapons…")} className="bl-input w-full pl-9" />
          </label>
          <span className="stat-label px-2">{t("Sort")}</span>
          {(
            [
              ["name", t("Name")],
              ["ttk", "TTK"],
              ["rpm", "RPM"],
              ["dmg", t("Damage")],
              ["vel", t("Velocity")],
            ] as [Sort, string][]
          ).map(([v, l]) => (
            <button key={v} type="button" className={cn("chip", sort === v && "on")} onClick={() => setSort(v)}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1 p-2">
          <button type="button" className={cn("chip", !cls && "on")} onClick={() => setParam("class", "")}>
            {t("All")}
          </button>
          {classes.map((c) => (
            <button key={c} type="button" className={cn("chip", cls === c && "on")} onClick={() => setParam("class", cls === c ? "" : c)}>
              {t(classLabel(game, c))}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <Loader label={t("Loading weapon data")} />}
      {error && <ErrorBox error={error} />}
      {data && !sections.length && <Empty>{t("No weapons match “{0}”.", q)}</Empty>}

      <div className="space-y-5">
        {sections.map((s) => (
          <section key={s.cls} className="panel">
            <header className="panel-head flex h-9 items-center justify-between px-3">
              <span>{t(classLabel(game, s.cls))}</span>
              <span className="tabnum">{s.groups.reduce((a, g) => a + g.members.length, 0)}</span>
            </header>
            <div className="hidden grid-cols-[minmax(0,1fr)_64px_56px_64px_96px_74px_74px_36px] items-center gap-2 border-b border-line px-3 py-1.5 font-display text-[10px] uppercase text-dim md:grid">
              <span>{t("Weapon")}</span>
              <span className="text-right">RPM</span>
              <span className="text-right">{t("Mag")}</span>
              <span className="text-right">m/s</span>
              <span className="text-right">{t("Damage")}</span>
              <span className="text-right">{t("BTK 0/50")}</span>
              <span className="text-right">TTK</span>
              <span />
            </div>
            {s.groups.map((g) => (
              <GroupRow key={g.key} g={g} selected={compare.ids} onToggle={compare.toggle} full={compare.full} />
            ))}
          </section>
        ))}
      </div>

      {data && <SourceNote>{t("{0} weapons · data: {1} · BTK assumes body shots, all pellets hitting · TTK excludes bullet travel time", total, GAMES[game].weaponSource)}</SourceNote>}

      {compare.ids.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-black/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1240px] items-center gap-2 overflow-x-auto px-4 py-2">
            <span className="stat-label shrink-0">{t("Compare")}</span>
            {compare.ids.map((id) => (
              <button key={id} type="button" onClick={() => compare.toggle(id)} className="chip flex shrink-0 items-center gap-1 normal-case text-white">
                {byId.get(id)?.name ?? id} <X className="size-3" />
              </button>
            ))}
            <span className="flex-1" />
            <button type="button" className="chip shrink-0" onClick={() => compare.set([])}>
              {t("Clear")}
            </button>
            <Link to={`/${game}/compare`} className="btn btn-accent shrink-0">
              {t("Open charts")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function GroupRow({ g, selected, onToggle, full }: { g: WeaponGroup; selected: string[]; onToggle: (id: string) => void; full: boolean }) {
  const [idx, setIdx] = useState(0);
  const { w } = g.members[Math.min(idx, g.members.length - 1)];
  return (
    <div className="bl-row group grid grid-cols-[minmax(0,1fr)_36px] items-center gap-2 px-3 py-1.5 md:grid-cols-[minmax(0,1fr)_64px_56px_64px_96px_74px_74px_36px]">
      <div className="flex min-w-0 items-center gap-3">
        <Link to={`/${w.game}/weapons/${w.id}`} className="shrink-0">
          <Img src={w.img} alt={w.name} className="h-9 w-24 object-contain [filter:var(--icon-filter,none)]" />
        </Link>
        <div className="min-w-0">
          <Link to={`/${w.game}/weapons/${w.id}`} className="flex items-center gap-2">
            <span className="truncate font-display text-[14px] font-semibold">{g.base}</span>
            <TierBadge tier={w.meta?.tier} />
          </Link>
          {g.members.length > 1 ? (
            <div className="mt-0.5 flex flex-wrap gap-1">
              {g.members.map((m, i) => (
                <button
                  key={m.w.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={cn("border px-1.5 text-[10px] uppercase", i === idx ? "border-accent text-accent" : "border-line text-dim hover:text-current")}
                >
                  {m.variant}
                </button>
              ))}
            </div>
          ) : (
            <div className="truncate text-[11px] text-dim">{[w.ammo, w.meta?.playstyle].filter(Boolean).join(" · ") || "—"}</div>
          )}
        </div>
      </div>
      <Cells w={w} />
      <button
        type="button"
        disabled={!selected.includes(w.id) && full}
        onClick={() => onToggle(w.id)}
        title={selected.includes(w.id) ? t("Remove from compare") : t("Add to compare")}
        className={cn("flex size-7 items-center justify-center justify-self-end border", selected.includes(w.id) ? "border-accent bg-accent text-black" : "border-line text-dim hover:text-current disabled:opacity-30")}
      >
        {selected.includes(w.id) ? <Check className="size-4" /> : <Plus className="size-4" />}
      </button>
    </div>
  );
}

function Cells({ w }: { w: WeaponSummary }) {
  const time = ttk(w, 0);
  const pel = w.pellets > 1 ? `×${w.pellets}` : "";
  const b0 = btk(w, 0);
  const b50 = btk(w, 50);
  return (
    <>
      <span className="hidden text-right font-display tabnum md:block">{fmt(rpmOf(w))}</span>
      <span className="hidden text-right tabnum text-dim md:block">{w.mag ?? "—"}</span>
      <span className="hidden text-right tabnum text-dim md:block">{fmt(w.velocity)}</span>
      <span className="hidden text-right tabnum md:block">
        {fmt(maxDamage(w), 1)}
        <span className="text-dim">→{fmt(minDamage(w), 1)}</span>
        <span className="text-dim">{pel}</span>
      </span>
      <span className="hidden text-right tabnum md:block">
        {Number.isFinite(b0) ? b0 : "—"}
        <span className="text-dim">/{Number.isFinite(b50) ? b50 : "—"}</span>
      </span>
      <span className="hidden text-right font-display tabnum md:block">{time == null ? "—" : time === 0 ? t("1 hit") : t("{0} ms", Math.round(time))}</span>
    </>
  );
}
