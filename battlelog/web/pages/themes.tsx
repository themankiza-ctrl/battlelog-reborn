import { useState } from 'react';
import { THEMES } from '../lib/themes';
import { useSettings } from '../components/provider';
import { useCommunityState } from '../components/community';

export default function Page() {
  const { theme, setTheme, performanceMode, setPerformanceMode, customBackground, setCustomBackground, backgroundDim, setBackgroundDim } = useSettings();
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const community = useCommunityState();
  async function sync(save: boolean) {
    setSyncBusy(true); setSyncStatus('');
    try {
      const r = await fetch('/api/community' + (save ? '' : '?preferences=1'), { method: save ? 'POST' : 'GET', credentials: 'same-origin', headers: save ? {'Content-Type':'application/json'} : undefined, body: save ? JSON.stringify({action:'save-preferences',theme:theme.id,performance:performanceMode,dim:backgroundDim}) : undefined });
      const data = await r.json() as {error?:string;preferences?:{theme:string;performance:number;dim:number}|null};
      if (!r.ok) throw new Error(data.error || 'Settings are unavailable.');
      if (!save && data.preferences) {
        const setting = data.preferences;
        if (THEMES.some(t => t.id === setting.theme)) setTheme(setting.theme);
        setPerformanceMode(!!setting.performance); setBackgroundDim(setting.dim);
        setSyncStatus('Account settings restored on this device.');
      } else setSyncStatus(save ? 'Settings saved to your Reborn account.' : 'No saved settings on this account.');
    } catch (e) { setSyncStatus(e instanceof Error ? e.message : 'Settings are unavailable.'); }
    finally { setSyncBusy(false); }
  }
  function upload(file?: File) {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) { setError('Choose a JPG, PNG or WebP image up to 1 MB.'); return; }
    const reader = new FileReader();
    reader.onerror = () => setError('Could not read this image.');
    reader.onload = () => { if (typeof reader.result !== 'string' || !setCustomBackground(reader.result)) setError('The image could not be saved in this browser.'); };
    reader.readAsDataURL(file);
  }
  return <section className="space-y-5">
    <div className="panel p-6"><h1 className="text-3xl font-display uppercase">Choose your atmosphere</h1><p className="text-dim mt-2">{THEMES.length} themes. Your choices are saved on this device.</p></div>
    <div className="panel p-5 space-y-4"><h2 className="font-display text-lg uppercase">Personalize</h2>
      <label className="flex items-center gap-2"><input type="checkbox" checked={performanceMode} onChange={e => setPerformanceMode(e.target.checked)} /> Performance mode <span className="text-xs text-dim">Disables background video, blur and transitions.</span></label>
      <div><label className="text-sm">Custom background <input className="block mt-2 text-xs" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])}/></label><p className="text-xs text-dim mt-2">JPG, PNG or WebP, up to 1 MB. Stored only in this browser.</p></div>
      {customBackground && <div className="flex flex-wrap items-center gap-4"><label className="text-sm">Darken: {backgroundDim}% <input aria-label="Background darkness" type="range" min="20" max="90" value={backgroundDim} onChange={e => setBackgroundDim(Number(e.target.value))}/></label><button className="btn" onClick={() => { setCustomBackground(''); setError(''); }}>Remove background</button></div>}
      {error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
      {community.data?.me ? <div className="border-t border-line pt-4"><div className="flex flex-wrap gap-2"><button className="btn" disabled={syncBusy} onClick={() => void sync(true)}>Save settings to account</button><button className="btn" disabled={syncBusy} onClick={() => void sync(false)}>Restore account settings</button></div><p className="text-xs text-dim mt-2">Syncs theme, performance and darkness. Custom image stays on this device.</p><p role="status" className="text-xs text-dim mt-2">{syncStatus}</p></div> : <p className="border-t border-line pt-4 text-xs text-dim">Sign in and create a Reborn profile to sync theme settings between devices.</p>}
    </div>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{THEMES.map(t => <button key={t.id} className="panel overflow-hidden text-left border-2" style={{ borderColor: theme.id === t.id ? (t.accent || '#f90') : 'transparent' }} onClick={() => setTheme(t.id)} aria-pressed={theme.id === t.id}><div className="h-28 p-4 relative" style={{ background: t.bg, color: t.text }}>{t.image && <img src={t.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-50"/>}<span className="relative font-display text-xl" style={{ color: t.accent || undefined }}>BATTLELOG REBORN</span></div><div className="p-4"><h2>{t.name}{theme.id === t.id ? ' ✓' : ''}</h2><p className="text-xs text-dim mt-1">{t.desc || t.group}</p>{t.credit && <p className="text-xs text-dim mt-2">Credit: {t.credit}</p>}</div></button>)}</div>
  </section>;
}
