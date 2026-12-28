import { t } from '../lib/i18n';
import { fmt } from "../lib/format";

export function ProgressBar({ label, current, target }: { label: string; current: number; target: number }) {
  const filled = Math.max(0, Math.min(current, target));
  return <div className="bar h-2" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={target}
    aria-valuenow={filled} aria-valuetext={t("{0} of {1}", fmt(current), fmt(target))}>
    <i style={{ width: `${filled / target * 100}%` }} />
  </div>;
}
