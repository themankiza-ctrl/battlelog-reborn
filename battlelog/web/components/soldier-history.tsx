import { t } from '../lib/i18n';
import { useEffect, useState } from 'react';
import type { Profile } from '../../api/routes/players';
import { fmt } from '../lib/format';
import { Panel } from './bits';

type Snapshot = { day: string; kills: number; kd: number | null; spm: number | null };
function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const x = value as Snapshot;
  return /^\d{4}-\d{2}-\d{2}$/.test(x.day) && Number.isFinite(x.kills) && (x.kd === null || Number.isFinite(x.kd)) && (x.spm === null || Number.isFinite(x.spm));
}
export function SoldierHistory({ profile, revision }: { profile: Profile; revision: number }) {
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    const key = `bl.history.${profile.game}.${profile.personaId}`;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      const day = new Date(revision).toISOString().slice(0, 10);
      const cutoff = new Date(revision - 30 * 86400000).toISOString().slice(0, 10);
      const entry: Snapshot = { day, kills: profile.kills, kd: profile.kd, spm: profile.spm };
      const next = [...(Array.isArray(saved) ? saved.filter(isSnapshot).filter(x => x.day >= cutoff && x.day < day) : []), entry].slice(-31);
      localStorage.setItem(key, JSON.stringify(next)); setHistory(next); setStorageError(false);
    } catch { setStorageError(true); setHistory([]); }
  }, [profile, revision]);
  const oldest = history[0], latest = history.at(-1);
  return <Panel title={t("Career history · this device")} className="mt-4" bodyClass="p-4">
    <p className="text-xs text-dim">{t("One snapshot per day is saved in this browser when you visit or refresh this profile. No earlier history is invented; snapshots remain on this device for up to 30 days.")}</p>
    {storageError ? <p className="mt-3 text-sm text-dim">{t("Browser storage is unavailable.")}</p> : history.length < 2 ? <p className="mt-3 text-sm text-dim">{t("First snapshot saved. Return another day to see progress.")}</p> : <>
      <div className="grid grid-cols-2 gap-3 mt-4 sm:grid-cols-3"><div><span className="stat-label">{t("Kills change")}</span><strong className="block text-xl">{oldest && latest ? `${latest.kills - oldest.kills >= 0 ? '+' : ''}${fmt(latest.kills - oldest.kills)}` : '—'}</strong></div><div><span className="stat-label">{t("First snapshot")}</span><strong className="block">{oldest?.day}</strong></div><div><span className="stat-label">{t("Latest snapshot")}</span><strong className="block">{latest?.day}</strong></div></div>
      <div className="overflow-x-auto mt-4"><table className="w-full text-left text-xs"><thead><tr className="text-dim"><th className="p-2">{t("Date (UTC)")}</th><th className="p-2">{t("Kills")}</th><th className="p-2">K/D</th><th className="p-2">SPM</th></tr></thead><tbody>{[...history].reverse().map(x => <tr key={x.day} className="border-t border-line"><td className="p-2">{x.day}</td><td className="p-2">{fmt(x.kills)}</td><td className="p-2">{fmt(x.kd,2)}</td><td className="p-2">{fmt(x.spm)}</td></tr>)}</tbody></table></div>
    </>}
  </Panel>;
}

export function downloadSoldierCard(profile: Profile) {
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t("Image export is unavailable in this browser."));
  ctx.fillStyle = '#0b121b'; ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = profile.game === 'bf6' ? '#f04e23' : '#ff8700'; ctx.fillRect(0, 0, 14, 630);
  ctx.fillStyle = '#94a5b5'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('BATTLELOG REBORN   /   ' + profile.game.toUpperCase() + ' PC', 60, 70);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 52px sans-serif'; ctx.fillText(profile.name.slice(0, 35), 60, 160, 1080);
  ctx.fillStyle = '#b5c5d0'; ctx.font = '24px sans-serif'; ctx.fillText(t("RANK {0}  ·  {1} PLAYED", fmt(profile.rank), hoursForCard(profile.secondsPlayed)), 60, 205);
  const stats = [['K/D', fmt(profile.kd, 2)], [t("KILLS"), fmt(profile.kills)], ['SPM', fmt(profile.spm)], [t("WIN RATE"), profile.winPct == null ? '—' : `${fmt(profile.winPct, 1)}%`]];
  stats.forEach(([label, value], i) => { const x = 60 + (i % 2) * 550, y = 300 + Math.floor(i / 2) * 135; ctx.fillStyle = '#94a5b5'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(label, x, y); ctx.fillStyle = '#fff'; ctx.font = 'bold 43px sans-serif'; ctx.fillText(value, x, y + 54); });
  ctx.fillStyle = '#94a5b5'; ctx.font = '18px sans-serif'; ctx.fillText(t("PC profile  ·  Captured from available provider data"), 60, 590);
  const a = document.createElement('a'); a.download = `reborn-${profile.game}-soldier.png`; a.href = canvas.toDataURL('image/png'); a.click();
}
function hoursForCard(seconds: number) { return seconds > 0 ? `${Math.floor(seconds / 3600)}H` : '—'; }
