// Splits public/data/weapons-<game>.json. Browse pages load a small index as a hashed asset;
// recoil, spread, attachments and raw values are requested per weapon from /api/weapons.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

export const GAMES = ['bf4', 'bf1', 'bf6'];
const SUMMARY_FIELDS = ['id', 'name', 'cls', 'ammo', 'img', 'rpm', 'rpmBurst', 'rpmSingle', 'mag', 'velocity', 'pellets', 'damage', 'hsMul'];

export function weaponIndex(file) {
  return {
    game: file.game,
    meta: file.meta,
    weapons: file.weapons.map((weapon) => {
      const summary = Object.fromEntries(SUMMARY_FIELDS.filter((key) => weapon[key] != null).map((key) => [key, weapon[key]]));
      const { tier, playstyle } = weapon.meta ?? {};
      if (tier || playstyle) summary.meta = { tier, playstyle };
      return summary;
    }),
  };
}

export function writeWeaponData(root) {
  const output = new URL('battlelog/generated/', root);
  mkdirSync(output, { recursive: true });
  const versions = {};
  for (const game of GAMES) {
    const source = readFileSync(new URL(`public/data/weapons-${game}.json`, root));
    versions[game] = createHash('sha256').update(source).digest('hex').slice(0, 12);
    writeFileSync(new URL(`weapons-${game}.json`, output), JSON.stringify(weaponIndex(JSON.parse(source))) + '\n');
  }
  writeFileSync(new URL('weapon-versions.json', output), JSON.stringify(versions, null, 2) + '\n');
}

export function precompress(path) {
  const body = readFileSync(path);
  writeFileSync(path + '.br', brotliCompressSync(body, { params: {
    [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
    [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
  } }));
  writeFileSync(path + '.gz', gzipSync(body, { level: 9 }));
}
