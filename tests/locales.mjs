import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { bridgeStrings } from '../scripts/bridge-strings.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const files = (dir, pattern) => readdirSync(new URL(dir, root), { recursive: true })
  .filter(name => pattern.test(name)).map(name => dir + name.replaceAll('\\', '/'));
const serbian = JSON.parse(read('battlelog/web/locales/sr.json'));
const placeholders = text => (text.match(/\{\d\}/g) ?? []).sort().join();
const visit = (node, callback) => { callback(node); ts.forEachChild(node, child => visit(child, callback)); };
const parse = path => ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true,
  path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

function literals(node) {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return literals(node.expression);
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  if (ts.isBinaryExpression(node)) return literals(node.right);
  return [];
}

test('every text passed to the translator has a Serbian translation', () => {
  const missing = [];
  for (const path of [...files('battlelog/web/', /\.tsx?$/), ...files('client/', /\.tsx?$/), 'battlelog/analyst/analysis.ts']) {
    visit(parse(path), node => {
      if (!ts.isCallExpression(node) || !['t', 'tMessage'].includes(node.expression.getText()) || !node.arguments[0]) return;
      for (const text of literals(node.arguments[0])) if (!Object.hasOwn(serbian, text)) missing.push(`${path}: ${text}`);
    });
  }
  assert.deepEqual(missing, []);
});

test('translations keep the placeholders and outer spaces of the English text', () => {
  for (const [english, text] of Object.entries(serbian)) {
    assert.ok(text.trim(), english);
    assert.equal(placeholders(text), placeholders(english), english);
    assert.equal(/^\s/.test(text), /^\s/.test(english), english);
    assert.equal(/\s$/.test(text), /\s$/.test(english), english);
  }
});

test('the translation table has no text that the product no longer uses', () => {
  const used = new Set();
  for (const path of [...files('battlelog/', /\.tsx?$/), ...files('client/', /\.tsx?$/), ...files('launcher/bridge/', /\.js$/).filter(path => !path.endsWith('/strings.js'))]) {
    visit(parse(path), node => {
      if (ts.isStringLiteralLike(node)) used.add(node.text);
      // `Text ${value}` is stored as "Text {0}".
      if (ts.isTemplateExpression(node)) used.add(node.head.text + node.templateSpans.map((span, i) => `{${i}}` + span.literal.text).join(''));
    });
  }
  assert.deepEqual(Object.keys(serbian).filter(text => !used.has(text)), []);
});

test('the extension carries the current translations of its own texts', () => {
  assert.equal(read('launcher/bridge/strings.js'), bridgeStrings(), 'Run npm run build.');
  for (const path of ['panel.js', 'content.js', 'site.js', 'background.js', 'official.js']) {
    const missing = [];
    visit(ts.createSourceFile(path, read('launcher/bridge/' + path), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), node => {
      if (ts.isStringLiteralLike(node) && /^[A-Z][a-z].* .*[.…]$/.test(node.text) && !Object.hasOwn(serbian, node.text)) missing.push(node.text);
    });
    assert.deepEqual(missing.filter(text => !/caller|origin|Invalid|Launch Doctor|command/.test(text)), [], path);
  }
});
