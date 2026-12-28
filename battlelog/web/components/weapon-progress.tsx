import { t } from '../lib/i18n';
import { useState } from 'react';
import type { AnalystHistory, WeaponReading } from '../../analyst/service';
import { counterChange, weaponKey } from '../../analyst/analysis';
import { fmt, pctf } from '../lib/format';

export function ChartLine({values,color,min,max}:{values:(number|null)[];color:string;min:number;max:number}){
 const x=(i:number)=>values.length>1?20+i*560/(values.length-1):300;
 const y=(v:number)=>160-(v-min)/(max-min||1)*120;
 let connected=false;const path=values.map((v,i)=>{if(v==null){connected=false;return '';}const command=connected?'L':'M';connected=true;return `${command}${x(i)} ${y(v)}`;}).join(' ');
 return <><path d={path} fill="none" stroke={color} strokeWidth="3"/>{values.map((v,i)=>v==null?null:<circle key={i} cx={x(i)} cy={y(v)} r="4" fill={color}/>)}</>;
}
const metrics = {
  kills: { label: t("Kills"), value: (weapon: WeaponReading) => weapon.kills, format: (value: number | null) => fmt(value) },
  accuracy: { label: t("Accuracy"), value: (weapon: WeaponReading) => weapon.accuracy, format: pctf },
  minutes: {
    label: t("Time used"),
    value: (weapon: WeaponReading) => weapon.seconds === null ? null : weapon.seconds / 60,
    format: (value: number | null) => value === null ? '—' : `${fmt(value, 1)} min`,
  },
};
type Metric = keyof typeof metrics;

export function WeaponTrend({ snapshots, selected, second }: {
  snapshots: AnalystHistory['snapshots']; selected: WeaponReading; second?: WeaponReading;
}) {
  const [metric, setMetric] = useState<Metric>('kills');
  const { label, value, format } = metrics[metric];
  const firstKey = weaponKey(selected);
  const otherKey = second ? weaponKey(second) : null;
  const points = snapshots.map(snapshot => {
    const first = snapshot.data.weapons.find(weapon => weaponKey(weapon) === firstKey);
    const other = otherKey ? snapshot.data.weapons.find(weapon => weaponKey(weapon) === otherKey) : null;
    return { day: snapshot.day, first: first ? value(first) : null, other: other ? value(other) : null };
  });
  const firstSeries = points.map(point => point.first);
  const otherSeries = points.map(point => point.other);
  const present = (x: number | null): x is number => x !== null && Number.isFinite(x);
  const values = [...firstSeries, ...otherSeries].filter(present);
  const hasTrend = firstSeries.filter(present).length >= 2 || otherSeries.filter(present).length >= 2;
  const min = Math.min(...values);
  const max = Math.max(...values);

  return <div className="mt-4 space-y-3">
    <label className="flex flex-wrap items-center gap-2 text-sm">{t("Metric")}
      <select className="bl-input" value={metric} onChange={event => setMetric(event.target.value as Metric)}>
        {Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
      </select>
    </label>
    {hasTrend ? <>
      <svg viewBox="0 0 600 180" role="img" aria-label={t("{0} for {1}{2} across saved dates", label, selected.name, second ? t(" and ") + second.name : '')} className="h-44 w-full">
        <path d="M20 160H580" stroke="currentColor" opacity="0.3"/>
        <ChartLine values={firstSeries} color="var(--bl-accent)" min={min} max={max}/>
        {second && <ChartLine values={otherSeries} color="#54bce5" min={min} max={max}/>}
      </svg>
      <p className="text-xs text-dim">{t("{0}{1} · {2} to {3}. Missing snapshots break the line.", selected.name, second ? t(" · {0} (blue)", second.name) : '', format(min), format(max))}</p>
    </> : <p className="text-sm text-dim">{t("Two recorded values for the same weapon are needed to show a trend.")}</p>}
    {!!points.length && <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{t("{0} by snapshot date", label)}</caption>
        <thead className="text-dim"><tr><th scope="col">{t("Date (UTC)")}</th><th scope="col">{selected.name}</th>{second && <th scope="col">{second.name}</th>}{metric === 'kills' && <th scope="col">{t("Change from prior")}</th>}</tr></thead>
        <tbody>{points.map((row, index) => {
          const change = index ? counterChange(points[index - 1].first, row.first) : null;
          return <tr key={row.day} className="border-t border-line">
            <th scope="row" className="py-2 font-normal">{row.day}</th>
            <td>{format(row.first)}</td>{second && <td>{format(row.other)}</td>}
            {metric === 'kills' && <td>{change === null ? '—' : `+${fmt(change)}`}</td>}
          </tr>;
        })}</tbody>
      </table>
    </div>}
  </div>;
}
