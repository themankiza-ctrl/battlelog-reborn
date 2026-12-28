import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(`../battlelog/web/locales/${name}.json`, import.meta.url), 'utf8'));
const entries = (value, path = '') => typeof value === 'string'
  ? [[path, (value.match(/\{\w+\}/g) ?? []).sort().join()]]
  : Object.keys(value).sort().flatMap(key => entries(value[key], `${path}.${key}`));

test('English and Serbian have the same strings and placeholders', () => {
  assert.deepEqual(entries(read('sr')), entries(read('en')));
});
