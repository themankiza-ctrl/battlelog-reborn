import { t } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'wouter';
import { useGame } from '../components/provider';
import { ErrorBox, Loader, PageHeader, Panel } from '../components/bits';
import { useProfile } from '../queries/players';
import { fmt, pctf, hours } from '../lib/format';
import type { Profile } from '../../api/routes/players';

export default function SoldierCompare() {
  const game = useGame();
  const params = new URLSearchParams(window.location.search);
  const [firstInput, setFirstInput] = useState(params.get('a')?.slice(0, 64) || '');
  const [secondInput, setSecondInput] = useState(params.get('b')?.slice(0, 64) || '');
  const [names, setNames] = useState<[string, string]>([firstInput.trim(), secondInput.trim()]);
  const a = useProfile(game, names[0] || null), b = useProfile(game, names[1] || null);
  const [status, setStatus] = useState('');
  const rows: { label: string; value: (p: Profile) => string }[] = [
    { label: t("Rank"), value: p => fmt(p.rank) }, { label: t("Score"), value: p => fmt(p.score) },
    { label: 'K/D', value: p => fmt(p.kd, 2) }, { label: t("Kills"), value: p => fmt(p.kills) },
    { label: t("Deaths"), value: p => fmt(p.deaths) }, { label: t("Kills / minute"), value: p => fmt(p.kpm, 2) },
    { label: t("Score / minute"), value: p => fmt(p.spm) }, { label: t("Win rate"), value: p => pctf(p.winPct) },
    { label: t("Accuracy"), value: p => pctf(p.accuracy) }, { label: t("Headshots"), value: p => pctf(p.headshotPct) },
    { label: t("Time played"), value: p => hours(p.secondsPlayed) },
  ];
  async function share() {
    const url = new URL(`/${game}/soldier-compare`, window.location.origin);
    url.searchParams.set('a', names[0]); url.searchParams.set('b', names[1]);
    try { await navigator.clipboard.writeText(url.href); setStatus(t("Comparison link copied.")); }
    catch { setStatus(t("Copy this link: {0}", url.href)); }
  }
  return <div className="reveal space-y-5"><PageHeader title={t("Soldier vs Soldier")} sub={t("Compare two PC soldiers using the available profile data.")} right={<Link className="btn" to={`/${game}/soldier`}>{t("Find a soldier")}</Link>} />
    <form className="panel grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={e => { e.preventDefault(); setNames([firstInput.trim(), secondInput.trim()]); setStatus(''); }}>
      <label className="text-xs text-dim">{t("First soldier")}<input required maxLength={64} className="bl-input mt-1 w-full" value={firstInput} onChange={e => setFirstInput(e.target.value)} /></label>
      <label className="text-xs text-dim">{t("Second soldier")}<input required maxLength={64} className="bl-input mt-1 w-full" value={secondInput} onChange={e => setSecondInput(e.target.value)} /></label>
      <button className="btn btn-accent self-end">{t("Compare")}</button>
    </form>
    {!names[0] || !names[1] ? <p className="panel p-5 text-sm text-dim">{t("Enter two exact soldier names to begin.")}</p> : a.isLoading || b.isLoading ? <Loader label={t("Loading soldier profiles")} /> : a.error || b.error ? <><ErrorBox error={a.error || b.error} /><p className="text-sm text-dim">{t("Both profiles must be available from the provider. Check the names and try again.")}</p></> : a.data && b.data ? <Panel title={t("Career comparison")} right={<button className="text-accent" onClick={() => void share()}>{t("Share comparison")}</button>}>
      <p role="status" className="px-4 pt-2 text-xs text-dim">{status}</p>
      <div className="overflow-x-auto"><table className="w-full text-sm tabnum"><thead><tr className="text-left"><th className="p-4">{t("Metric")}</th>{[a.data,b.data].map((p,i) => <th className="p-4 min-w-40" key={i}><Link className="text-accent" to={`/${game}/soldier/${encodeURIComponent(p.name)}`}>{p.name}</Link></th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.label} className="border-t border-line"><th className="p-4 text-left font-normal text-dim">{row.label}</th><td className="p-4">{row.value(a.data!)}</td><td className="p-4">{row.value(b.data!)}</td></tr>)}</tbody></table></div>
      <p className="p-4 text-xs text-dim">{t("Reported values from {0}. Missing values are shown as —; profiles may update at different times.", Array.from(new Set([...a.data.source, ...b.data.source])).join(' + '))}</p>
    </Panel> : null}
  </div>;
}
