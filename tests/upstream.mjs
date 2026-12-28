import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';

const temporary = mkdtempSync(new URL('./.upstream-', import.meta.url));
after(() => rmSync(temporary, { recursive: true, force: true }));
async function load(name) {
  const source = readFileSync(new URL(`../battlelog/api/lib/${name}.ts`, import.meta.url), 'utf8');
  const file = join(temporary, name + '.mjs');
  writeFileSync(file, transpileModule(source, { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 } }).outputText);
  return import(pathToFileURL(file).href);
}
const { getJson, getUpstreamMetrics } = await load('http');
const schemas = await load('upstream-schemas');

let origins = 0;
/** Serves the queued replies in order from a fresh origin, so circuits do not leak between tests. */
function provider(t, ...replies) {
  const origin = `https://upstream-${++origins}.test`;
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    const [body, status = 200] = replies[Math.min(requests++, replies.length - 1)];
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  });
  return {
    get: (path, ttl = 0, options = {}) => getJson(origin + path, ttl, undefined, { retries: 0, ...options }),
    metrics: () => getUpstreamMetrics().origins.find((row) => row.origin === origin),
    requests: () => requests,
  };
}

test('unknown soldiers and ended servers do not open the circuit for the whole provider', async (t) => {
  const p = provider(t, ['{}', 404]);
  for (let i = 0; i < 12; i++) await assert.rejects(p.get('/soldier/' + i), /Upstream HTTP 404/);
  assert.equal(p.requests(), 12);
  assert.equal(p.metrics().circuitOpen, false);
  assert.equal(p.metrics().errors, 0);
});

test('a removed record is reported instead of served from the stale cache', async (t) => {
  const p = provider(t, [{ ok: true }], ['{}', 404], ['{}', 500]);
  assert.deepEqual(await p.get('/server'), { ok: true });
  await assert.rejects(p.get('/server'), /Upstream HTTP 404/);
  assert.deepEqual(await p.get('/server'), { ok: true }, 'an outage still falls back to the last good payload');
});

for (const [name, reply] of [
  ['server errors', ['{}', 500]],
  ['throttling', ['{}', 429]],
  ['HTML error pages', ['<html>Maintenance</html>', 200]],
]) test(`${name} open the circuit after five failures`, async (t) => {
  const p = provider(t, reply);
  for (let i = 0; i < 5; i++) await assert.rejects(p.get('/' + i));
  await assert.rejects(p.get('/blocked'), /circuit open/);
  assert.equal(p.requests(), 5);
});

test('a payload with the wrong structure is rejected and never replaces the cached one', async (t) => {
  const good = { servers: [{ prefix: 'One' }] };
  const p = provider(t, [good], [{ servers: 'offline' }]);
  const options = { schema: schemas.gametoolsServerList };
  assert.deepEqual(await p.get('/servers', 0, options), good);
  assert.deepEqual(await p.get('/servers', 0, options), good);
  assert.equal(p.requests(), 2);
  assert.match(p.metrics().lastError, /schema validation/);
});

test('schemas keep the payload variants that the adapters already interpret', () => {
  const accepts = (schema, value) => assert.deepEqual(schema.parse(value), value);
  accepts(schemas.battlelogServerList, { globalContext: { servers: [{ guid: 'a', extra: 1 }] } });
  accepts(schemas.battlelogServerList, { globalContext: [] });
  accepts(schemas.battlelogServerDetail, { message: 'NOT_FOUND', type: 'error' });
  accepts(schemas.battlelogServerDetail, { message: { SERVER_INFO: { maps: { maps: [] }, settings: [], extendedInfo: null }, SERVER_PLAYERS: [] } });
  accepts(schemas.battlelogUser, { context: { profilePersonas: [], profileCommon: { user: {} } } });
  accepts(schemas.battlelogOverview, { data: null });
  accepts(schemas.keeperSnapshot, { snapshot: { status: 'SUCCESS', teamInfo: { 1: { players: [] } } } });
  accepts(schemas.gametoolsProfile, { errors: ['Player not found'] });
  accepts(schemas.gametoolsProfile, { errors: [], kills: '12', weapons: [{ weaponName: 'M416' }] });
  accepts(schemas.gametoolsScoreboard, { errors: ['not found'] });
  accepts(schemas.folderListing, { folder: [] });
  assert.equal(schemas.gametoolsProfile.safeParse({ weapons: 'none' }).success, false);
  assert.equal(schemas.battlelogServerDetail.safeParse({ message: { SERVER_PLAYERS: 'none' } }).success, false);
  assert.equal(schemas.folderListing.safeParse('maintenance').success, false);
});
