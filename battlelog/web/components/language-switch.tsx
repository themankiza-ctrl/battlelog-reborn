import { language, setLanguage, t } from '../lib/i18n';
import { cn } from '../lib/utils';

const other = language === 'sr'
  ? { id: 'en', code: 'EN', lang: 'en', name: 'English' } as const
  : { id: 'sr', code: 'SR', lang: 'sr-Latn', name: 'Srpski' } as const;

/** Compact header button. Its label is the language it switches to. */
export function LanguageButton() {
  return <button type="button" lang={other.lang} title={other.name} aria-label={`${other.code} – ${other.name}`}
    onClick={() => setLanguage(other.id)}
    className="h-full px-2 font-display text-xs font-semibold uppercase text-dim hover:bg-white/5 hover:text-ink sm:px-3">
    {other.code}
  </button>;
}

export function LanguageSwitch() {
  return <div className="flex gap-1" role="group" aria-label={t("Language")}>
    {([['en', 'English', 'en'], ['sr', 'Srpski', 'sr-Latn']] as const).map(([id, name, lang]) =>
      <button key={id} type="button" lang={lang} data-language={id} aria-pressed={language === id}
        className={cn('btn', language === id && 'btn-accent')}
        onClick={() => { if (language !== id) setLanguage(id); }}>{name}</button>)}
  </div>;
}
