import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const manifest = new URL('../public/downloads/bridge-manifest.json', import.meta.url);
const binary = new URL('../bridge/RebornBridge.exe', import.meta.url);
const release = JSON.parse(readFileSync(manifest, 'utf8'));
release.bridge_sha256 = createHash('sha256').update(readFileSync(binary)).digest('hex');
writeFileSync(manifest, JSON.stringify(release, null, 2) + '\n');
