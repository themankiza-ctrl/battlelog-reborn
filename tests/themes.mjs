import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

const lib = new URL('../battlelog/web/lib/', import.meta.url);
async function load() {
  const files = ['contrast', 'themes'].map(name => {
    const output = new URL(`.test-${name}.mjs`, lib);
    const code = transpileModule(readFileSync(new URL(`${name}.ts`, lib), 'utf8'), { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 } }).outputText;
    writeFileSync(output, code.replace("from './contrast'", "from './.test-contrast.mjs'"));
    return output;
  });
  try { return await Promise.all(files.map(file => import(file.href))); }
  finally { files.forEach(file => unlinkSync(file)); }
}
const [{ contrast, inkOn, parseColor }, { THEMES, readableFor }] = await load();
const ratio = (a, b) => contrast(parseColor(a).rgb, parseColor(b).rgb);

test('contrast follows the WCAG formula', () => {
  assert.equal(ratio('#000', '#fff').toFixed(2), '21.00');
  assert.equal(ratio('#777777', '#ffffff').toFixed(2), '4.48');
});

test('text is readable on every theme, over the darkest and brightest artwork', () => {
  const failures = [];
  for (const theme of THEMES) for (const game of ['bf4', 'bf1', 'bf6']) {
    const colors = readableFor(theme, game);
    const inks = { text: colors.text, dim: colors.dim, accent: colors.accentInk, tier: inkOn(colors, '#fff1b8'), ...colors.signals };
    for (const [name, color] of Object.entries(inks)) for (const surface of colors.surfaces) {
      const value = contrast(parseColor(color).rgb, surface);
      if (value < 4.5) failures.push(`${theme.id} ${game} ${name}: ${value.toFixed(2)}`);
    }
    if (ratio(colors.onAccent, theme.accent ?? '#ff7a00') < 4.5) failures.push(`${theme.id} label on accent`);
    if (ratio(colors.accentInkOnDark, '#000') < 4.5) failures.push(`${theme.id} accent on black`);
  }
  assert.deepEqual([...new Set(failures)], []);
});

test('already readable colours are left alone', () => {
  const oled = THEMES.find(theme => theme.id === 'oled');
  assert.equal(readableFor(oled, 'bf4').text, oled.text);
  assert.equal(readableFor(oled, 'bf4').accentInk, oled.accent);
});
