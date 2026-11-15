import { useLayoutEffect, useMemo, useRef, useState } from "react";

export interface Series {
  name: string;
  color: string;
  points: [number, number][];
  dashed?: boolean;
}

interface Props {
  series: Series[];
  height?: number;
  xLabel?: string;
  yLabel?: string;
  xMax?: number;
  yMin?: number;
  yMax?: number;
  step?: boolean;
  xFmt?: (v: number) => string;
  yFmt?: (v: number) => string;
  /** reverse y so smaller is better appears on top (not used by default) */
  className?: string;
}

function niceTicks(min: number, max: number, count = 5) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Hand-rolled SVG line chart, sym.gg style: crosshair + per-series readout. */
export function LineChart({ series, height = 300, xLabel, yLabel, xMax, yMin, yMax, step, xFmt = String, yFmt = (v) => `${+v.toFixed(2)}`, className }: Props) {
  const [ref, width] = useWidth();
  const [hx, setHx] = useState<number | null>(null);
  const pad = { l: 46, r: 14, t: 12, b: 34 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;

  const { x0, x1, y0, y1 } = useMemo(() => {
    const xs = series.flatMap((s) => s.points.map((p) => p[0]));
    const ys = series.flatMap((s) => s.points.map((p) => p[1])).filter(Number.isFinite);
    const lo = yMin ?? Math.min(0, ...ys);
    const hi = yMax ?? (Math.max(...ys, 1) * 1.08);
    return { x0: 0, x1: xMax ?? Math.max(...xs, 1), y0: lo, y1: hi };
  }, [series, xMax, yMin, yMax]);

  const sx = (v: number) => pad.l + ((v - x0) / (x1 - x0 || 1)) * iw;
  const sy = (v: number) => pad.t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;

  const path = (pts: [number, number][]) => {
    const f = pts.filter((p) => Number.isFinite(p[1]) && p[0] <= x1);
    if (!f.length) return "";
    let d = `M${sx(f[0][0])},${sy(f[0][1])}`;
    for (let i = 1; i < f.length; i++) {
      if (step) d += `H${sx(f[i][0])}V${sy(f[i][1])}`;
      else d += `L${sx(f[i][0])},${sy(f[i][1])}`;
    }
    return d;
  };

  const valueAt = (pts: [number, number][], x: number) => {
    let best: [number, number] | null = null;
    for (const p of pts) {
      if (p[0] <= x + 1e-9) best = p;
      else break;
    }
    if (!step && best) {
      const i = pts.indexOf(best);
      const n = pts[i + 1];
      if (n && n[0] !== best[0]) return best[1] + ((n[1] - best[1]) * (x - best[0])) / (n[0] - best[0]);
    }
    return best?.[1] ?? null;
  };

  const xt = niceTicks(x0, x1, Math.max(3, Math.round(iw / 90)));
  const yt = niceTicks(y0, y1, 5);

  return (
    <div ref={ref} className={className}>
      <svg
        width={width}
        height={height}
        className="block select-none"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = x0 + ((e.clientX - r.left - pad.l) / iw) * (x1 - x0);
          setHx(x < x0 || x > x1 ? null : x);
        }}
        onMouseLeave={() => setHx(null)}
      >
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={pad.l} x2={pad.l + iw} y1={sy(v)} y2={sy(v)} stroke="var(--bl-line)" />
            <text x={pad.l - 6} y={sy(v) + 3} textAnchor="end" fontSize="10" fill="var(--bl-dim)" className="tabnum">
              {yFmt(v)}
            </text>
          </g>
        ))}
        {xt.map((v) => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={pad.t} y2={pad.t + ih} stroke="var(--bl-line)" strokeDasharray="2 3" />
            <text x={sx(v)} y={pad.t + ih + 14} textAnchor="middle" fontSize="10" fill="var(--bl-dim)" className="tabnum">
              {xFmt(v)}
            </text>
          </g>
        ))}
        {xLabel && (
          <text x={pad.l + iw} y={height - 4} textAnchor="end" fontSize="10" fill="var(--bl-dim)" className="font-display uppercase">
            {xLabel}
          </text>
        )}
        {yLabel && (
          <text x={pad.l} y={pad.t - 2} fontSize="10" fill="var(--bl-dim)" className="font-display uppercase">
            {yLabel}
          </text>
        )}
        {series.map((s) => (
          <path key={s.name} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "5 4" : undefined} />
        ))}
        {hx != null && (
          <g pointerEvents="none">
            <line x1={sx(hx)} x2={sx(hx)} y1={pad.t} y2={pad.t + ih} stroke="var(--bl-text)" strokeOpacity={0.5} />
            {series.map((s) => {
              const v = valueAt(s.points, hx);
              return v == null || !Number.isFinite(v) ? null : <circle key={s.name} cx={sx(hx)} cy={sy(v)} r={3.5} fill={s.color} />;
            })}
          </g>
        )}
      </svg>
      <div className="flex min-h-6 flex-wrap gap-x-4 gap-y-1 px-1 pt-1 text-xs">
        {hx != null && <span className="font-display text-dim">{xFmt(+hx.toFixed(1))}</span>}
        {series.map((s) => {
          const v = hx != null ? valueAt(s.points, hx) : null;
          return (
            <span key={s.name} className="flex items-center gap-1.5">
              <i className="inline-block h-0.5 w-3" style={{ background: s.color }} />
              <span className="text-dim">{s.name}</span>
              {v != null && Number.isFinite(v) && <b className="tabnum font-display">{yFmt(v)}</b>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Scatter of recoil / spread points, origin at bottom centre. */
export function PatternPlot({ series, size = 240, unit = "°" }: { series: Series[]; size?: number; unit?: string }) {
  const all = series.flatMap((s) => s.points);
  const maxX = Math.max(0.5, ...all.map((p) => Math.abs(p[0])));
  const maxY = Math.max(0.5, ...all.map((p) => p[1]));
  const m = Math.max(maxX * 2, maxY) * 1.1;
  const sx = (x: number) => size / 2 + (x / m) * size;
  const sy = (y: number) => size - 10 - (y / m) * (size - 20);
  return (
    <svg width={size} height={size} className="block">
      <line x1={size / 2} x2={size / 2} y1={0} y2={size} stroke="var(--bl-line)" />
      <line x1={0} x2={size} y1={sy(0)} y2={sy(0)} stroke="var(--bl-line)" />
      {series.map((s) => (
        <g key={s.name}>
          <polyline points={s.points.map((p) => `${sx(p[0])},${sy(p[1])}`).join(" ")} fill="none" stroke={s.color} strokeOpacity={0.35} />
          {s.points.map((p, i) => (
            <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={i === 0 ? 3 : 2.2} fill={s.color} />
          ))}
        </g>
      ))}
      <text x={4} y={12} fontSize="10" fill="var(--bl-dim)" className="tabnum">
        {m.toFixed(1)}
        {unit}
      </text>
    </svg>
  );
}
