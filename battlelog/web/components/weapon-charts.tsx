import { t } from '../lib/i18n';
import { useMemo } from "react";
import { type Weapon, btk, damageAt, dps, PALETTE, rpmOf, spreadBurst, trajectory, ttk } from "../lib/weapons";
import { LineChart, type Series } from "./chart";

export type ChartMetric = "damage" | "btk" | "ttk" | "dps" | "drop" | "flight" | "spread";

export const CHART_METRICS: { value: ChartMetric; label: string }[] = [
  { value: "damage", label: t("Damage") },
  { value: "btk", label: t("Shots to kill") },
  { value: "ttk", label: t("Time to kill") },
  { value: "dps", label: "DPS" },
  { value: "drop", label: t("Bullet drop") },
  { value: "flight", label: t("Flight time") },
  { value: "spread", label: t("Spread bloom") },
];

export function defaultRange(ws: Weapon[]) {
  const far = Math.max(...ws.map((w) => w.damage[w.damage.length - 1]?.[0] ?? 50), 50);
  return Math.min(300, Math.max(60, Math.ceil((far * 1.3) / 10) * 10));
}

export function WeaponChart({ weapons, metric, range, height = 300, travel = false }: { weapons: Weapon[]; metric: ChartMetric; range: number; height?: number; travel?: boolean }) {
  const series: Series[] = useMemo(() => {
    const stepM = range / 150;
    const xs = Array.from({ length: 151 }, (_, i) => +(i * stepM).toFixed(2));
    return weapons.map((w, i) => {
      const color = PALETTE[i % PALETTE.length];
      let points: [number, number][] = [];
      if (metric === "damage") points = xs.map((x) => [x, damageAt(w, x) * Math.max(1, w.pellets)]);
      else if (metric === "btk") points = xs.map((x) => [x, btk(w, x)]);
      else if (metric === "ttk") points = xs.map((x) => [x, ttk(w, x, travel) ?? Number.NaN]);
      else if (metric === "dps") points = xs.map((x) => [x, dps(w, x)]);
      else if (metric === "drop") points = trajectory(w, range, Math.max(1, Math.round(range / 60))).map(([d, drop]) => [d, drop * 100]);
      else if (metric === "flight") points = trajectory(w, range, Math.max(1, Math.round(range / 60))).map(([d, , t]) => [d, t * 1000]);
      else if (metric === "spread") points = spreadBurst(w, 30).map((s, k) => [k + 1, s]);
      return { name: w.name, color, points };
    });
  }, [weapons, metric, range, travel]);

  const cfg: Record<ChartMetric, { y: string; x?: string; step?: boolean; yf: (v: number) => string; xMax?: number; yMin?: number }> = {
    damage: { y: t("Damage per shot"), yf: (v) => v.toFixed(1) },
    btk: { y: t("Shots to kill"), step: true, yf: (v) => `${Math.round(v)}` },
    ttk: { y: t("TTK (ms)"), step: true, yf: (v) => `${Math.round(v)}` },
    dps: { y: t("Damage / s"), yf: (v) => `${Math.round(v)}` },
    drop: { y: t("Drop (cm)"), yf: (v) => `${Math.round(v)}` },
    flight: { y: t("Flight time (ms)"), yf: (v) => `${Math.round(v)}` },
    spread: { y: t("Spread (°) ADS standing"), x: t("Shot #"), yf: (v) => v.toFixed(2), xMax: 30 },
  };
  const c = cfg[metric];
  return (
    <LineChart
      series={series}
      height={height}
      xLabel={c.x ?? t("Distance (m)")}
      yLabel={c.y}
      step={c.step}
      yFmt={c.yf}
      xFmt={(v) => (metric === "spread" ? `${Math.round(v)}` : `${Math.round(v)}m`)}
      xMax={c.xMax ?? range}
      yMin={0}
    />
  );
}

/** Key numbers used in tables and cards. */
export function quickStats(w: Weapon) {
  const rpm = rpmOf(w);
  const close = btk(w, 0);
  const ttkClose = ttk(w, 0);
  const ttk50 = ttk(w, 50);
  return { rpm, close, ttkClose, ttk50, btk50: btk(w, 50) };
}
