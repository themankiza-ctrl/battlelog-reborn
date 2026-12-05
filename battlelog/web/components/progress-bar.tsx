import { fmt } from "../lib/format";

export function ProgressBar({ label, current, target }: { label: string; current: number; target: number }) {
  const filled = Math.max(0, Math.min(current, target));
  return <div className="bar h-2" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={target}
    aria-valuenow={filled} aria-valuetext={`${fmt(current)} of ${fmt(target)}`}>
    <i style={{ width: `${filled / target * 100}%` }} />
  </div>;
}
