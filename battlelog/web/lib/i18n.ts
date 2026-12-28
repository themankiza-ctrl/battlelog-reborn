/**
 * English text is the key. The site currently shows that English text unchanged.
 * `locales/sr.json` is kept for a later return, but nothing loads it.
 */
/** For dates only. Numbers keep one format because game stats are written that way everywhere. */
export const dateLocale = undefined;

type Value = string | number | null | undefined;

export function t(text: string, ...values: Array<Value>) {
  return values.length ? text.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)] ?? '')) : text;
}

/** Messages that arrive from the server or the Bridge. They are already English. */
export function tMessage(text: string) {
  return text;
}

if (typeof document !== 'undefined') document.documentElement.lang = 'en';
