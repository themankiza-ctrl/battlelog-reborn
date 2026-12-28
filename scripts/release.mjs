// Generates release.json and public/downloads/bridge-manifest.json from the files that own
// each version. `--check` fails when a committed copy is out of date.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (name) => fileURLToPath(new URL('../' + name, import.meta.url));
const read = (name) => readFileSync(path(name), 'utf8');
const constant = (file, name) => {
  const match = new RegExp(`^const ${name} = "([^"]+)"$`, 'm').exec(read(file));
  if (!match) throw new Error(`${name} was not found in ${file}`);
  return match[1];
};
const serialize = (value) => JSON.stringify(value, null, 2) + '\n';

export function releaseFiles() {
  const app = JSON.parse(read('package.json'));
  const extension = JSON.parse(read('launcher/bridge/manifest.json'));
  const origin = constant('bridge/manifest.go', 'bootstrapOrigin');
  const bridge = {
    version: constant('bridge/core.go', 'bridgeVersion'),
    kid: constant('bridge/manifest.go', 'releasePin'),
    sha256: createHash('sha256').update(readFileSync(path('bridge/RebornBridge.exe'))).digest('hex'),
  };
  return {
    'release.json': serialize({
      release: app.version,
      node: app.engines.node,
      origin,
      windows_bridge: bridge,
      browser_extension: { version: extension.version },
    }),
    'public/downloads/bridge-manifest.json': serialize({
      version: bridge.version,
      kid: bridge.kid,
      bridge_url: origin + '/downloads/RebornBridge.exe',
      default_game: 'bf4',
      supported_games: ['bf4'],
      supported_roles: ['soldier'],
      protocol: 'bfreborn://ticket/',
      updates: 'Download and run the current helper from your Reborn site.',
      bridge_sha256: bridge.sha256,
    }),
  };
}

export function writeRelease() {
  for (const [name, content] of Object.entries(releaseFiles())) writeFileSync(path(name), content);
}

export function staleReleaseFiles() {
  return Object.entries(releaseFiles()).filter(([name, content]) => {
    try { return read(name) !== content; } catch { return true; }
  }).map(([name]) => name);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    const stale = staleReleaseFiles();
    if (stale.length) {
      console.error(`Out of date: ${stale.join(', ')}. Run npm run release.`);
      process.exitCode = 1;
    } else console.log('Release descriptor is current.');
  } else writeRelease();
}
