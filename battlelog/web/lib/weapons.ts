import type { Game } from "./games";

/** What browse pages need. The full record is loaded per weapon. */
export interface WeaponSummary {
  id: string;
  name: string;
  game: Game;
  cls: string;
  rpm: number | null;
  rpmBurst: number | null;
  rpmSingle: number | null;
  mag: number | null;
  ammo: string | null;
  velocity: number | null;
  pellets: number;
  damage: [number, number][];
  hsMul: number;
  img: string | null;
  meta?: { tier?: string; playstyle?: string };
}

export interface Weapon extends WeaponSummary {
  code?: string;
  velocitySuppressed: number | null;
  gravity: number | null;
  drag: number | null;
  ttl: number | null;
  reloadLeft: number | null;
  reloadEmpty: number | null;
  deploy: number | null;
  spread: {
    adsBase: number | null;
    adsMove: number | null;
    hipBase: number | null;
    hipMove: number | null;
    adsInc: number | null;
    hipInc: number | null;
    dec: number | null;
    crouchAds?: number | null;
    proneAds?: number | null;
  };
  recoil: {
    up: number | null;
    left: number | null;
    right: number | null;
    dec: number | null;
    fsrm: number | null;
    hipUp?: number | null;
    amount?: number | null;
    direction?: number | null;
    variation?: number | null;
    amountMul?: number | null;
    decFactor?: number | null;
  };
  icon?: string;
  description?: string;
  unlock?: number;
  meta?: { tier?: string; rating?: number; playstyle?: string; loadout?: Record<string, string> };
  variants: Record<string, Record<string, number>>;
  raw?: Record<string, any>;
}

export interface WeaponIndex {
  game: Game;
  meta: Record<string, any>;
  weapons: WeaponSummary[];
}

export interface WeaponFile extends WeaponIndex {
  weapons: Weapon[];
}

/** BF4 stores each shotgun ammo type as its own weapon — split "870 MCS Buckshot" → base + ammo. */
const AMMO = ["Buckshot", "Flechette", "Frag", "Slug"];
export function ammoSplit(w: WeaponSummary): { base: string; ammo: string | null } {
  const last = w.name.split(" ").pop() ?? "";
  if (w.game === "bf4" && AMMO.includes(last)) return { base: w.name.slice(0, -last.length - 1), ammo: last };
  return { base: w.name, ammo: null };
}

/** Class display name for BF4 (Engineer = PDW etc. matches the in-game loadout screen). */
export function classLabel(game: Game, cls: string) {
  if (game === "bf4") {
    return (
      {
        Assault: "Assault Rifles",
        Engineer: "PDWs",
        Support: "LMGs",
        Recon: "Sniper Rifles",
        Carbine: "Carbines",
        DMR: "DMRs",
        Shotgun: "Shotguns",
        Sidearm: "Handguns",
        Pickup: "Battle Pickups",
      } as Record<string, string>
    )[cls] ?? cls;
  }
  if (game === "bf1") {
    return ({ Assault: "Assault", Medic: "Medic", Support: "Support", Scout: "Scout", Sidearm: "Sidearms", Misc: "Elite & Misc." } as Record<string, string>)[cls] ?? cls;
  }
  return cls.endsWith("s") ? cls : `${cls}s`;
}

export function damageAt(w: WeaponSummary, d: number) {
  const pts = w.damage;
  if (!pts.length || !Number.isFinite(d) || d < 0 || pts.some(p => !p.every(Number.isFinite))) return 0;
  if (d < pts[0][0]) return pts[0][1];
  if (d === pts[0][0]) {
    let i = 0;
    while (i + 1 < pts.length && pts[i + 1][0] === d) i++;
    return pts[i][1];
  }
  for (let i = 1; i < pts.length; i++) {
    const [d0, v0] = pts[i - 1];
    const [d1, v1] = pts[i];
    if (d < d1) return d1 === d0 ? v1 : v0 + ((v1 - v0) * (d - d0)) / (d1 - d0);
    if (d === d1) {
      // step drop at the same distance: take the lowest value listed for that distance
      let v = v1;
      for (let j = i + 1; j < pts.length && pts[j][0] === d1; j++) v = pts[j][1];
      return v;
    }
  }
  return pts[pts.length - 1][1];
}

export const maxDamage = (w: WeaponSummary) => Math.max(...w.damage.map((p) => p[1]), 0);
export const minDamage = (w: WeaponSummary) => w.damage.length ? Math.min(...w.damage.map((p) => p[1])) : 0;

/** Shots to kill (shells for shotguns, all pellets assumed to hit). */
export function btk(w: WeaponSummary, d: number, hs = 0) {
  const per = damageAt(w, d) * Math.max(1, w.pellets);
  if (!Number.isFinite(per) || per <= 0) return Infinity;
  const headshots = Number.isFinite(hs) ? Math.max(0, Math.floor(hs)) : 0;
  if (!headshots) return Math.ceil(100 / per - 1e-9);
  if (!Number.isFinite(w.hsMul) || w.hsMul <= 0) return Infinity;
  const headDamage = per * w.hsMul;
  const headNeeded = Math.ceil(100 / headDamage - 1e-9);
  if (headNeeded <= headshots) return headNeeded;
  return headshots + Math.ceil((100 - headshots * headDamage) / per - 1e-9);
}

export const rpmOf = (w: WeaponSummary) => w.rpm ?? w.rpmBurst ?? w.rpmSingle ?? 0;

/** Time to kill in ms (fire time only; add flight time when withTravel). */
export function ttk(w: WeaponSummary, d: number, withTravel = false) {
  const n = btk(w, d);
  const rpm = rpmOf(w);
  if (!Number.isFinite(n) || !Number.isFinite(rpm) || rpm <= 0) return null;
  if (withTravel && (w.velocity == null || !Number.isFinite(w.velocity) || w.velocity <= 0)) return null;
  const fire = ((n - 1) * 60_000) / rpm;
  return withTravel && w.velocity ? fire + (d / w.velocity) * 1000 : fire;
}

export const dps = (w: WeaponSummary, d: number) => (damageAt(w, d) * Math.max(1, w.pellets) * rpmOf(w)) / 60;

/** Simple ballistic sim: returns [distance m, drop m, time s] samples until maxRange. */
export function trajectory(w: Weapon, maxRange = 300, step = 5) {
  const v0 = w.velocity ?? 0;
  if (!Number.isFinite(v0) || v0 <= 0 || !Number.isFinite(maxRange) || maxRange < 0 || !Number.isFinite(step) || step <= 0) return [];
  const g = w.gravity ?? 9.81;
  const k = w.drag ?? 0;
  const dt = 1 / 240;
  let x = 0;
  let y = 0;
  let vx = v0;
  let vy = 0;
  let t = 0;
  let next = 0;
  const out: [number, number, number][] = [];
  while (x <= maxRange && t < 10) {
    if (x >= next) {
      out.push([next, -y, t]);
      next += step;
    }
    const v = Math.hypot(vx, vy);
    vx -= k * v * vx * dt;
    vy += (-g - k * v * vy) * dt;
    x += vx * dt;
    y += vy * dt;
    t += dt;
  }
  return out;
}

/**
 * Spread over a burst (ADS standing). Each shot adds `inc`, decay `dec`/s between shots,
 * clamped to [min, max]. Values are degrees.
 */
export function spreadBurst(w: Weapon, shots = 30, mode: "ads" | "hip" = "ads") {
  const r = w.raw ?? {};
  const min = (mode === "ads" ? w.spread.adsBase : w.spread.hipBase) ?? 0;
  const inc = (mode === "ads" ? w.spread.adsInc : w.spread.hipInc) ?? 0;
  const max = Number(mode === "ads" ? r.ADSStandBaseMax : r.HIPStandBaseMax) || min + inc * 20;
  const dec = w.spread.dec ?? 0;
  const rpm = rpmOf(w) || 600;
  const gap = 60 / rpm;
  const out: number[] = [];
  let s = min;
  for (let i = 0; i < shots; i++) {
    out.push(s);
    s = Math.min(max, s + inc);
    s = Math.max(min, s - dec * gap);
  }
  return out;
}

/** Deterministic pseudo-random recoil pattern for display (sym.gg-style scatter). */
export function recoilPattern(w: Weapon, shots = 20, seed = 7) {
  let st = seed;
  const rnd = () => ((st = (st * 16807) % 2147483647) / 2147483647);
  const pts: [number, number][] = [[0, 0]];
  let x = 0;
  let y = 0;
  const rc = w.recoil;
  for (let i = 1; i < shots; i++) {
    let dx: number;
    let dy: number;
    if (rc.amount != null) {
      // BF6: amount along direction ± variation (degrees from vertical)
      const ang = (((rc.direction ?? 0) + (rnd() * 2 - 1) * (rc.variation ?? 0)) * Math.PI) / 180;
      const a = rc.amount * (i === 1 ? 1 : (rc.amountMul ?? 1));
      dx = Math.sin(ang) * a;
      dy = Math.cos(ang) * a;
    } else {
      const fs = i === 1 ? (rc.fsrm ?? 1) : 1;
      dy = (rc.up ?? 0) * fs;
      dx = (-(rc.left ?? 0) + rnd() * ((rc.left ?? 0) + (rc.right ?? 0))) * fs;
    }
    x += dx;
    y += dy;
    pts.push([x, y]);
  }
  return pts;
}

/** Horizontal recoil balance: −1 fully left … +1 fully right. */
export function recoilBias(w: Weapon) {
  const l = w.recoil.left ?? 0;
  const r = w.recoil.right ?? 0;
  if (w.recoil.direction != null) return Math.max(-1, Math.min(1, w.recoil.direction / 45));
  return l + r ? (r - l) / (l + r) : 0;
}

export const PALETTE = ["var(--bl-accent)", "#5ec8f2", "#7bc043", "#ef6b4a", "#b26bff", "#e8b04b", "#ff5ab4", "#9fb0c2"];

/* ── Grouping: BF4 shotgun ammo types and BF1 factory variants are listed as separate weapons ── */

const BF1_VARIANTS = [
  "Patrol Carbine", "Low Weight", "Factory", "Storm", "Trench", "Optical", "Experimental", "Sniper", "Marksman", "Infantry",
  "Hunter", "Backbored", "Extended", "Slug", "Sweeper", "Defensive", "Telescopic", "Suppressive", "Silenced", "Patrol", "Carbine",
];

export function variantSplit(w: WeaponSummary): { base: string; variant: string | null } {
  if (w.game === "bf4") {
    const a = ammoSplit(w);
    return { base: a.base, variant: a.ammo };
  }
  if (w.game === "bf1") {
    for (const v of BF1_VARIANTS) {
      if (w.name.endsWith(` ${v}`)) return { base: w.name.slice(0, -v.length - 1), variant: v };
    }
  }
  return { base: w.name, variant: null };
}

export interface WeaponGroup {
  key: string;
  base: string;
  cls: string;
  members: { w: WeaponSummary; variant: string | null }[];
}

/** Group by base name inside each class; single-member groups keep the full weapon name. */
export function groupWeapons(list: WeaponSummary[]): WeaponGroup[] {
  const map = new Map<string, WeaponGroup>();
  for (const w of list) {
    const { base, variant } = variantSplit(w);
    const key = `${w.cls}|${base}`;
    let g = map.get(key);
    if (!g) map.set(key, (g = { key, base, cls: w.cls, members: [] }));
    g.members.push({ w, variant });
  }
  return [...map.values()].map((g) => (g.members.length === 1 ? { ...g, base: g.members[0].w.name, members: [{ w: g.members[0].w, variant: null }] } : g));
}

/* ── BF4 attachment combos (sym.gg "variants"): raw-key overrides mapped back onto the weapon ── */

const VARIANT_MAP: Record<string, (w: Weapon, v: number) => void> = {
  ADSStandBaseMin: (w, v) => (w.spread.adsBase = v),
  ADSStandMoveMin: (w, v) => (w.spread.adsMove = v),
  HIPStandBaseMin: (w, v) => (w.spread.hipBase = v),
  HIPStandMoveMin: (w, v) => (w.spread.hipMove = v),
  ADSStandBaseSpreadInc: (w, v) => (w.spread.adsInc = v),
  HIPStandBaseSpreadInc: (w, v) => (w.spread.hipInc = v),
  ADSStandBaseSpreadDec: (w, v) => (w.spread.dec = v),
  ADSRecoilUp: (w, v) => (w.recoil.up = v),
  ADSRecoilLeft: (w, v) => (w.recoil.left = v),
  ADSRecoilRight: (w, v) => (w.recoil.right = v),
  ADSRecoilDec: (w, v) => (w.recoil.dec = v),
  HIPRecoilUp: (w, v) => (w.recoil.hipUp = v),
  FirstShotRecoilMul: (w, v) => (w.recoil.fsrm = v),
  InitialSpeed: (w, v) => (w.velocity = v),
};

export function applyVariant(w: Weapon, key: string | null): Weapon {
  const ov = key ? w.variants?.[key] : null;
  if (!ov) return w;
  const out: Weapon = { ...w, spread: { ...w.spread }, recoil: { ...w.recoil }, raw: { ...w.raw, ...ov } };
  for (const [k, v] of Object.entries(ov)) VARIANT_MAP[k]?.(out, v);
  return out;
}

const PART: Record<string, string> = {
  barrel_suppressor: "Suppressor",
  barrel_heavy: "Heavy Barrel",
  barrel_flashhider: "Flash Hider",
  barrel_compensator: "Compensator",
  barrel_muzzlebrake: "Muzzle Brake",
  // grip names differ per weapon list on Battlelog, so label grips by their effect
  grip_firstshotrecoil: "Grip (first-shot recoil)",
  grip_movingdispersion: "Grip (moving spread)",
  grip_sprintrecovery: "Grip (sprint recovery)",
  bipod: "Bipod",
  accesory_targetpointer: "Laser",
};

/** "barrel_heavy-none-accesory_targetpointer" → "Heavy Barrel + Laser" */
export function variantLabel(key: string) {
  const parts = key.split("-").filter((p) => p !== "none");
  return parts.length ? parts.map((p) => PART[p] ?? p.replace(/_/g, " ")).join(" + ") : "No attachments";
}

/** Attachment slots present across a weapon's variant keys: [barrels, grips, accessories]. */
export function variantSlots(w: Weapon): string[][] {
  const slots: Set<string>[] = [new Set(["none"]), new Set(["none"]), new Set(["none"])];
  for (const k of Object.keys(w.variants ?? {})) k.split("-").forEach((p, i) => slots[i]?.add(p));
  return slots.map((s) => [...s]);
}

export const partLabel = (p: string) => (p === "none" ? "None" : (PART[p] ?? p.replace(/_/g, " ")));

/** Distances used for BTK/TTK tables. */
export const TABLE_DISTANCES = [0, 10, 25, 50, 75, 100, 150];
