import { t, tMessage } from '../lib/i18n';
import { LanguageSwitch } from './language-switch';
import { useState } from 'react';
import { THEMES } from '../lib/themes';
import { useSettings } from './provider';
import { useCommunityState } from '../queries/community';

export function AppearanceSettings() {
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
      if (!r.ok) throw new Error(data.error || t("Settings are unavailable."));
      if (!save && data.preferences) {
        const setting = data.preferences;
        if (THEMES.some(t => t.id === setting.theme)) setTheme(setting.theme);
        setPerformanceMode(!!setting.performance); setBackgroundDim(setting.dim);
        setSyncStatus(t("Account settings restored on this device."));
      } else setSyncStatus(save ? t("Settings saved to your Reborn account.") : t("No saved settings on this account."));
    } catch (e) { setSyncStatus(e instanceof Error ? tMessage(e.message) : t("Settings are unavailable.")); }
    finally { setSyncBusy(false); }
  }
  function upload(file?: File) {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) { setError(t("Choose a JPG, PNG or WebP image up to 1 MB.")); return; }
    const reader = new FileReader();
    reader.onerror = () => setError(t("Could not read this image."));
    reader.onload = () => { if (typeof reader.result !== 'string' || !setCustomBackground(reader.result)) setError(t("The image could not be saved in this browser.")); };
    reader.readAsDataURL(file);
  }
  return <div className="panel p-5 space-y-4"><h2 className="font-display text-lg uppercase">{t("Appearance")}</h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">{t("Language")}<LanguageSwitch /></div>
      <label className="flex flex-wrap items-center gap-2 text-sm">{t("Theme")}<select className="bl-input" value={theme.id} onChange={event => setTheme(event.target.value)}>{THEMES.map(option => <option value={option.id} key={option.id}>{option.name}</option>)}</select></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={performanceMode} onChange={e => setPerformanceMode(e.target.checked)} />{" "}{t("Performance mode")}{" "}<span className="text-xs text-dim">{t("Disables background video, blur and transitions.")}</span></label>
      <div><label className="text-sm">{t("Custom background")}{" "}<input className="block mt-2 text-xs" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])}/></label><p className="text-xs text-dim mt-2">{t("JPG, PNG or WebP, up to 1 MB. Stored only in this browser.")}</p></div>
      {customBackground && <div className="flex flex-wrap items-center gap-4"><label className="text-sm">{t("Darken: {0}%", backgroundDim)}{" "}<input aria-label={t("Background darkness")} type="range" min="20" max="90" value={backgroundDim} onChange={e => setBackgroundDim(Number(e.target.value))}/></label><button className="btn" onClick={() => { setCustomBackground(''); setError(''); }}>{t("Remove background")}</button></div>}
      {error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
      {community.data?.me ? <div className="border-t border-line pt-4"><div className="flex flex-wrap gap-2"><button className="btn" disabled={syncBusy} onClick={() => void sync(true)}>{t("Save settings to account")}</button><button className="btn" disabled={syncBusy} onClick={() => void sync(false)}>{t("Restore account settings")}</button></div><p className="text-xs text-dim mt-2">{t("Syncs theme, performance and darkness. Custom image stays on this device.")}</p><p role="status" className="text-xs text-dim mt-2">{syncStatus}</p></div> : <p className="border-t border-line pt-4 text-xs text-dim">{t("Sign in and create a Reborn profile to sync theme settings between devices.")}</p>}
    </div>;
}
