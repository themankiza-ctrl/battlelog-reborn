import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { releaseFiles, staleReleaseFiles } from '../scripts/release.mjs';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url));

test('the committed release descriptor matches the files that own each version', () => {
  assert.deepEqual(staleReleaseFiles(), []);
});

test('the descriptor and the public Bridge manifest agree on version, key and hash', () => {
  const files = releaseFiles();
  const release = JSON.parse(files['release.json']);
  const manifest = JSON.parse(files['public/downloads/bridge-manifest.json']);
  assert.equal(release.release, JSON.parse(read('package.json')).version);
  assert.equal(release.browser_extension.version, JSON.parse(read('launcher/bridge/manifest.json')).version);
  assert.equal(manifest.version, release.windows_bridge.version);
  assert.equal(manifest.kid, release.windows_bridge.kid);
  assert.equal(manifest.bridge_sha256, createHash('sha256').update(read('bridge/RebornBridge.exe')).digest('hex'));
});

test('both .htaccess files send the same security policy', () => {
  const policy = name => read(name).toString().match(/Content-Security-Policy "([^"]+)"/)[1];
  assert.equal(policy('.htaccess'), policy('public/.htaccess'));
});

test('the security policy lets pages open the Windows Bridge', () => {
  const policy = read('.htaccess').toString().match(/Content-Security-Policy "([^"]+)"/)[1];
  const frames = policy.split(';').map(part => part.trim().split(/\s+/)).find(([name]) => name === 'frame-src') ?? [];
  assert.ok(frames.includes('bfreborn:') && frames.includes('reborn:'), 'openBridge uses a hidden frame for these links');
});

test('every bundled font and image used by the site exists in public', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const sources = readdirSync(join(root, 'battlelog/web'), { recursive: true }).filter(name => /\.tsx?$/.test(name)).map(name => 'battlelog/web/' + name);
  const text = [...sources, 'client/styles.css', 'index.html'].map(name => readFileSync(join(root, name), 'utf8')).join('\n');
  const used = new Set(text.match(/\/(?:fonts|bl|images|img\/themes)\/[\w./-]+\.\w+/g));
  for (const [, name] of text.matchAll(/\bBG\("([\w-]+)"\)/g)) used.add(`/img/themes/bg/${name}.webp`);
  assert.ok(used.size > 25);
  assert.deepEqual([...used].filter(path => !existsSync(join(root, 'public', path))), []);
  assert.ok(existsSync(join(root, 'public/fonts/OFL.txt')));
});
