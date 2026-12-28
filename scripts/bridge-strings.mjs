// Generates launcher/bridge/strings.js, the part of the site's Serbian table that the
// browser extension uses. Unpacked extensions cannot read files outside their folder.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const bridge = new URL('../launcher/bridge/', import.meta.url);
const target = new URL('strings.js', bridge);

export function bridgeStrings() {
  const serbian = JSON.parse(readFileSync(new URL('../battlelog/web/locales/sr.json', import.meta.url), 'utf8'));
  const source = readdirSync(bridge)
    .filter(name => name.endsWith('.js') && name !== 'strings.js')
    .map(name => readFileSync(new URL(name, bridge), 'utf8')).join('\n');
  const used = Object.entries(serbian).filter(([key]) => source.includes(`'${key}'`));
  return '// Generated from battlelog/web/locales/sr.json by npm run build. Do not edit.\n'
    + `globalThis.RebornStrings = ${JSON.stringify(Object.fromEntries(used), null, 2)};\n`;
}

export function writeBridgeStrings() {
  writeFileSync(target, bridgeStrings());
}
