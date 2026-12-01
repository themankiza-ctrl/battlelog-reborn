export const CFG_SIZE_LIMIT = 256 * 1024;

export type ConfigEntry = { name: string; value: string; line: number; copies: number };
export type ConfigDiff = { key: string; imported?: ConfigEntry; reference?: ConfigEntry; state: 'added' | 'changed' | 'same' | 'reference-only' };

export function decodeConfig(bytes: ArrayBuffer) {
  if (bytes.byteLength > CFG_SIZE_LIMIT) throw new Error('Choose a text configuration file up to 256 KB.');
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { throw new Error('Use a UTF-8 or ASCII text configuration file.'); }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw new Error('This file contains binary data.');
  return text;
}

function withoutComment(value: string) {
  let quote = '';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if ((i === 0 || /\s/.test(value[i - 1])) && (ch === '#' || ch === ';' || value.startsWith('//', i))) {
      return value.slice(0, i).trimEnd();
    }
  }
  return value.trimEnd();
}

export function configEntries(text: string) {
  const entries = new Map<string, ConfigEntry>();
  text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).forEach((line, index) => {
    const match = /^\s*([A-Za-z][\w.-]*)(?:\s*=\s*|[\t ]+)(.*?)\s*$/.exec(line);
    if (!match) return;
    const [, name, rawValue] = match;
    const value = withoutComment(rawValue);
    if (!value || value.startsWith('=')) return;
    const key = name.toLowerCase();
    entries.set(key, { name, value, line: index + 1, copies: 1 + (entries.get(key)?.copies ?? 0) });
  });
  return entries;
}

export function configDiff(imported: Map<string, ConfigEntry>, reference: Map<string, ConfigEntry>): ConfigDiff[] {
  const keys = new Set([...imported.keys(), ...reference.keys()]);
  return [...keys].sort().map(key => {
    const next = imported.get(key), previous = reference.get(key);
    return { key, imported: next, reference: previous,
      state: !previous ? 'added' : !next ? 'reference-only' : next.value === previous.value ? 'same' : 'changed' };
  });
}

export function configExport(original: string, edited: string) {
  if (edited === original) return original;
  const linebreak = /\r\n|\n|\r/.exec(original)?.[0] ?? '\r\n';
  return edited.replace(/\r\n|\n|\r/g, linebreak);
}

export function configFilename(name: string) {
  const safe = name.replace(/[^a-zA-Z0-9_.-]/g, '_').replace(/^[.-]+|[.]+$/g, '').slice(0, 100);
  return !safe || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe) ? 'user.cfg' : safe;
}
