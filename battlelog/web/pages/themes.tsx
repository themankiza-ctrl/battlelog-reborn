import { t } from '../lib/i18n';
import { THEMES } from '../lib/themes';
import { useSettings } from '../components/provider';
import { AppearanceSettings } from '../components/appearance-settings';

export default function Page() {
  const { theme, setTheme } = useSettings();
  return <section className="space-y-5">
    <div className="panel p-6"><h1 className="text-3xl font-display uppercase">{t("Choose your atmosphere")}</h1><p className="text-dim mt-2">{t("{0} themes. Your choices are saved on this device.", THEMES.length)}</p></div>
    <AppearanceSettings />
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{THEMES.map(item => <button key={item.id} className="panel overflow-hidden text-left border-2" style={{ borderColor: theme.id === item.id ? (item.accent || '#f90') : 'transparent' }} onClick={() => setTheme(item.id)} aria-pressed={theme.id === item.id}><div className="h-28 p-4 relative" style={{ background: item.bg, color: item.text }}>{item.image && <img src={item.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-50"/>}<span className="relative font-display text-xl" style={{ color: item.accent || undefined }}>BATTLELOG REBORN</span></div><div className="p-4"><h2>{item.name}{theme.id === item.id ? ' ✓' : ''}</h2><p className="text-xs text-dim mt-1">{t(item.desc || item.group)}</p>{item.credit && <p className="text-xs text-dim mt-2">{t("Credit: {0}", item.credit)}</p>}</div></button>)}</div>
  </section>;
}
