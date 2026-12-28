/**
 * English text is the key; `locales/sr.json` maps it to Serbian (Latin script).
 * The same table feeds the Bridge preview and the browser extension.
 * Changing the language reloads the page, so labels may be built at module level.
 */
export type Language = 'en' | 'sr';
export const LANGUAGE_KEY = 'bl.language';

const isLanguage = (value: unknown): value is Language => value === 'en' || value === 'sr';

function initialLanguage(): Language {
  if (typeof window === 'undefined' || typeof location === 'undefined') return 'en';
  const linked = new URLSearchParams(location.search).get('lang');
  if (isLanguage(linked)) {
    try { localStorage.setItem(LANGUAGE_KEY, linked); } catch { /* The link still applies to this page. */ }
    return linked;
  }
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch { /* Fall back to the browser language. */ }
  return /^s[rh]\b/i.test(navigator.language) ? 'sr' : 'en';
}

export const language = initialLanguage();
/** For dates only. Numbers keep one format because game stats are written that way everywhere. */
export const dateLocale = language === 'sr' ? 'sr-Latn-RS' : undefined;

let dictionary: Record<string, string> = {};
if (language === 'sr') {
  // Modules that import this one wait here, so no English text flashes first.
  try { dictionary = (await import('../locales/sr.json')).default; } catch { /* English remains usable. */ }
}
if (typeof document !== 'undefined') document.documentElement.lang = language === 'sr' ? 'sr-Latn' : 'en';

type Value = string | number | null | undefined;

const fill = (text: string, values: Value[]) =>
  values.length ? text.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)] ?? '')) : text;

export function t(text: string, ...values: Value[]) {
  return fill(dictionary[text] ?? text, values);
}

// Messages that arrive from the server or the Bridge with a value already inside.
const PATTERNS = [
  'Queue position {0}',
  'Rank {0}',
  'Reborn rank {0}',
  'Immortal star {0}',
  'The BF6 provider is unavailable (HTTP {0}).',
  'No Battlefield {0} soldier called "{1}"',
  '{0} did not return a usable server list. Refresh to try again.',
].map(key => ({
  key,
  match: new RegExp('^' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)') + '$'),
}));

/** Translate a complete message produced outside the web app. */
export function tMessage(text: string) {
  if (language === 'en' || text in dictionary) return t(text);
  for (const { key, match } of PATTERNS) {
    const values = match.exec(text)?.slice(1);
    if (values) return t(key, ...values);
  }
  return text;
}

export function setLanguage(next: Language) {
  const url = new URL(location.href);
  try { localStorage.setItem(LANGUAGE_KEY, next); url.searchParams.delete('lang'); }
  catch { url.searchParams.set('lang', next); }
  if (url.href === location.href) location.reload();
  else location.replace(url);
}
