import { THEMES } from '../lib/themes';
import { useSettings } from '../components/provider';
import { AppearanceSettings } from '../components/appearance-settings';

export default function Page() {
  const { theme, setTheme } = useSettings();
  return <section className="space-y-5">
    <div className="panel p-6"><h1 className="text-3xl font-display uppercase">Choose your atmosphere</h1><p className="text-dim mt-2">{THEMES.length} themes. Your choices are saved on this device.</p></div>
    <AppearanceSettings />
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{THEMES.map(t => <button key={t.id} className="panel overflow-hidden text-left border-2" style={{ borderColor: theme.id === t.id ? (t.accent || '#f90') : 'transparent' }} onClick={() => setTheme(t.id)} aria-pressed={theme.id === t.id}><div className="h-28 p-4 relative" style={{ background: t.bg, color: t.text }}>{t.image && <img src={t.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-50"/>}<span className="relative font-display text-xl" style={{ color: t.accent || undefined }}>BATTLELOG REBORN</span></div><div className="p-4"><h2>{t.name}{theme.id === t.id ? ' ✓' : ''}</h2><p className="text-xs text-dim mt-1">{t.desc || t.group}</p>{t.credit && <p className="text-xs text-dim mt-2">Credit: {t.credit}</p>}</div></button>)}</div>
  </section>;
}
