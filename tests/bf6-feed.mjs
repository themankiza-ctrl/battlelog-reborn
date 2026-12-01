import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { NodeDatabase } from '../runtime/sqlite.mjs';

// Compile actual production modules, replacing only their local TS import paths.
// Network responses below are contract fixtures, never captured/live server data.
const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(new URL('./.bf6-feed-', import.meta.url));
after(() => rmSync(temporary, {recursive:true, force:true}));
const compiled = new Map();
function compile(file) {
  file = resolve(file);
  if (compiled.has(file)) return compiled.get(file);
  const output = join(temporary, relative(root, file).replace(/\.tsx?$/, '.mjs'));
  compiled.set(file, output);
  let source = transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions:{module:ModuleKind.ESNext, target:ScriptTarget.ES2022},
  }).outputText;
  source = source.replace(/(\b(?:from|import)\s*\(?\s*)(['"])(\.[^'"]+)\2/g, (all, before, quote, specifier) => {
    const path = resolve(dirname(file), specifier);
    const dependency = [path, path + '.ts', path + '.tsx'].find(p => existsSync(p) && /\.tsx?$/.test(p));
    if (!dependency) return all;
    let target = relative(dirname(output), compile(dependency)).replaceAll('\\', '/');
    if (!target.startsWith('.')) target = './' + target;
    return before + quote + target + quote;
  });
  mkdirSync(dirname(output), {recursive:true});
  writeFileSync(output, source);
  return output;
}

const {parseBF6Servers, BF6ServerFeed} = await import(pathToFileURL(compile(join(root, 'battlelog/api/lib/bf6-feed.ts'))).href);
const fixture = (extra = {}) => ({
  serverId:'server-one', prefix:'Contract fixture, not a live server',
  currentMap:'Fixture map', mode:'Conquest', playerAmount:32,
  maxPlayers:64, inQue:2, region:'Europe', ...extra,
});
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers:{'Content-Type':'application/json', ...headers},
});

test('BF6 feed parses documented fields and never invents PC ping or tick rate', () => {
  const [row] = parseBF6Servers({servers:[fixture({latency:12, tickRate:60})]});
  assert.equal(row.id, 'server-one');
  assert.equal(row.game, 'bf6');
  assert.equal(row.name, 'Contract fixture, not a live server');
  assert.equal(row.map, 'Fixture map');
  assert.equal(row.mode, 'Conquest');
  assert.equal(row.players, 32);
  assert.equal(row.maxPlayers, 64);
  assert.equal(row.queue, 2);
  assert.equal(row.region, 'EU');
  assert.equal(row.ping, null);
  assert.equal(row.tickRate, null);
  assert.deepEqual(row.countsKnown, {players:true, maxPlayers:true, queue:true});
});

test('BF6 successful payload with an empty errors array retains valid servers', () => {
  const rows = parseBF6Servers({errors:[], servers:[fixture()]});
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'server-one');
  assert.equal(rows[0].players, 32);
});

test('GameTools BF6 map CDN images are retained and lookalike hosts and paths are rejected', () => {
  const art='https://cdn.gametools.network/maps/bf6/T_UI_Abbasid_Large_OPT-49a3761a.webp';
  const [row]=parseBF6Servers({servers:[fixture({url:art})]});
  assert.equal(row.thumb,art);assert.equal(row.image,art);
  for(const url of ['https://cdn.gametools.network.evil.test/maps/bf6/a.webp','https://evil.test/maps/bf6/a.webp','http://cdn.gametools.network/maps/bf6/a.webp','https://user:secret@cdn.gametools.network/maps/bf6/a.webp','https://cdn.gametools.network/maps/bf4/a.webp','https://cdn.gametools.network/maps/bf6/../../other/a.webp']){
    assert.equal(parseBF6Servers({servers:[fixture({url})]})[0].thumb,null,url);
  }
});

test('BF6 documented server and map aliases retain names, maps and safe artwork', () => {
  const artwork = 'https://media.contentapi.ea.com/content/dam/battlefield/battlefield-6/maps/contract-fixture.jpg';
  const rows = parseBF6Servers({servers:[
    {serverId:'alias-current', server:'Current-map contract fixture', currentMap:'Current map fixture', mapImage:artwork},
    {serverId:'alias-name', server:'Map-name contract fixture', mapName:'Map name fixture', mapImage:artwork},
    {serverId:'alias-map', server:'Map contract fixture', map:'Map alias fixture', mapImage:artwork},
  ]});
  assert.equal(rows.length, 3);
  for (const [id, name, map] of [
    ['alias-current', 'Current-map contract fixture', 'Current map fixture'],
    ['alias-name', 'Map-name contract fixture', 'Map name fixture'],
    ['alias-map', 'Map contract fixture', 'Map alias fixture'],
  ]) {
    const row = rows.find(server => server.id === id);
    assert.ok(row, 'documented aliases must not discard a valid record');
    assert.equal(row.name, name);
    assert.equal(row.map, map);
    assert.equal(row.thumb, artwork);
    assert.equal(row.image, artwork);
  }
});

test('missing and invalid counts remain unknown while reported zero and aliases are preserved', () => {
  const [unknown] = parseBF6Servers({servers:[fixture({playerAmount:undefined, maxPlayers:-5, inQue:true})]});
  assert.deepEqual(unknown.countsKnown, {players:false, maxPlayers:false, queue:false});
  assert.equal(unknown.players, 0);
  assert.equal(unknown.maxPlayers, 0);
  assert.equal(unknown.queue, 0);
  const [zero] = parseBF6Servers({servers:[fixture({playerAmount:0, maxPlayers:undefined, maxPlayerAmount:128, inQue:undefined, inQueue:0})]});
  assert.equal(zero.players, 0);
  assert.equal(zero.maxPlayers, 128);
  assert.equal(zero.queue, 0);
  assert.deepEqual(zero.countsKnown, {players:true, maxPlayers:true, queue:true});
  const [huge] = parseBF6Servers({servers:[fixture({playerAmount:2 ** 53, maxPlayers:Infinity, inQue:NaN})]});
  assert.deepEqual(huge.countsKnown, {players:false, maxPlayers:false, queue:false});
});

test('duplicate server IDs do not duplicate rows, population is numeric and lists are bounded', () => {
  const ordered = parseBF6Servers({servers:[fixture({serverId:'small', playerAmount:2}), fixture({serverId:'big', playerAmount:90}), fixture({serverId:'small', playerAmount:2})]});
  assert.deepEqual(ordered.map(row => row.id), ['big', 'small']);
  const bounded = parseBF6Servers({servers:Array.from({length:260}, (_, i) => fixture({serverId:'bounded-' + i, playerAmount:i}))});
  assert.equal(bounded.length, 250);
  assert.equal(bounded[0].players, 259);
  assert.equal(bounded.at(-1).players, 10);
});

test('provider error/malformed payloads fail instead of masquerading as an empty browser', () => {
  assert.deepEqual(parseBF6Servers({servers:[]}), []);
  for (const payload of [null, [], {}, {servers:null}, {servers:'wrong shape'}, {errors:['upstream failed'], servers:[]}]) {
    assert.throws(() => parseBF6Servers(payload));
  }
});

test('hostile server strings remain inert plain data', () => {
  const name = '<img src=x onerror=alert(1)> fixture';
  const [row] = parseBF6Servers({servers:[fixture({prefix:name, currentMap:'<script>fixture</script>'})]});
  assert.equal(typeof row.name, 'string');
  assert.ok(row.name.includes('<img'));
  assert.equal(typeof row.map, 'string');
  assert.equal(row.id, 'server-one');
});

test('a successful read uses one public credential-free GET and returns real receipt metadata', async () => {
  const now = 1_000_000;
  const requests = [];
  const service = new BF6ServerFeed({now:() => now, fetcher:async (url, options) => {
    requests.push({url:String(url), options});
    return json({servers:[fixture()]});
  }});
  const result = await service.read();
  assert.equal(requests.length, 1);
  const request = requests[0], url = new URL(request.url), headers = new Headers(request.options.headers);
  assert.equal(url.origin, 'https://api.gametools.network');
  assert.equal(url.pathname, '/bf6/servers/');
  assert.equal(url.searchParams.get('region'), 'all');
  assert.equal(url.searchParams.get('limit'), '250');
  assert.equal(url.searchParams.has('platform'), false);
  assert.equal(request.options.method ?? 'GET', 'GET');
  assert.equal(request.options.credentials, 'omit');
  assert.equal(request.options.redirect, 'manual');
  assert.ok(headers.get('Accept').includes('application/json'));
  assert.equal(headers.has('Authorization'), false);
  assert.equal(result.feed.state, 'fresh');
  assert.equal(result.feed.coverage, 'portal');
  assert.equal(typeof result.feed.provider, 'string');
  assert.equal(result.feed.fetchedAt, now);
  assert.equal(result.feed.errorCode, null);
  assert.equal(result.servers[0].id, 'server-one');
});

test('a valid empty provider response is fresh data, not a transport failure', async () => {
  const service = new BF6ServerFeed({now:() => 123456, fetcher:async () => json({servers:[]})});
  const result = await service.read();
  assert.equal(result.feed.state, 'fresh');
  assert.equal(result.feed.errorCode, null);
  assert.equal(result.feed.fetchedAt, 123456);
  assert.deepEqual(result.servers, []);
});

test('the thirty-second fresh cache does not refetch or rewrite its receipt timestamp', async () => {
  let now = 1_000_000, calls = 0;
  const service = new BF6ServerFeed({now:() => now, fetcher:async () => {
    calls++;
    return json({servers:[fixture({playerAmount:calls})]});
  }});
  const first = await service.read();
  now += 29_000;
  const cached = await service.read();
  assert.equal(calls, 1);
  assert.equal(cached.feed.state, 'fresh');
  assert.equal(cached.feed.fetchedAt, first.feed.fetchedAt);
  assert.equal(cached.servers[0].players, 1);
  now += 2_000;
  const refreshed = await service.read();
  assert.equal(calls, 2);
  assert.equal(refreshed.servers[0].players, 2);
  assert.equal(refreshed.feed.fetchedAt, now);
});

test('concurrent readers share the pending fetch and receive the same successful snapshot', async () => {
  let calls = 0, finish, entered;
  const started = new Promise(resolve => { entered = resolve; });
  const response = new Promise(resolve => { finish = resolve; });
  const service = new BF6ServerFeed({fetcher:async () => {calls++; entered(); return response;}});
  const first = service.read();
  await started;
  const second = service.read();
  finish(json({servers:[fixture()]}));
  const results = await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(results[0].feed.state, 'fresh');
  assert.equal(results[1].feed.state, 'fresh');
  assert.deepEqual(results[0].servers, results[1].servers);
});

test('a caller cannot mutate the cached row or its nested count metadata', async () => {
  const service = new BF6ServerFeed({fetcher:async () => json({servers:[fixture()]})});
  const first = await service.read();
  try { first.servers[0].name = 'Poisoned by detail consumer'; } catch {}
  try { first.servers[0].players = 999; } catch {}
  try { first.servers[0].countsKnown.players = false; } catch {}
  try { first.servers.push({...first.servers[0], id:'injected'}); } catch {}
  const second = await service.read();
  assert.equal(second.servers.length, 1);
  assert.equal(second.servers[0].name, 'Contract fixture, not a live server');
  assert.equal(second.servers[0].players, 32);
  assert.equal(second.servers[0].countsKnown.players, true);
});

test('failed refresh serves an explicitly stale previous snapshot for at most five minutes', async () => {
  let now = 1_000_000, calls = 0;
  const service = new BF6ServerFeed({now:() => now, fetcher:async () => {
    calls++;
    return calls === 1 ? json({servers:[fixture()]}) : json({detail:'Temporary outage'}, 503);
  }});
  const fresh = await service.read();
  now += 31_000;
  const stale = await service.read();
  assert.equal(stale.feed.state, 'stale');
  assert.equal(stale.feed.fetchedAt, fresh.feed.fetchedAt);
  assert.equal(stale.servers[0].id, 'server-one');
  assert.ok(stale.feed.errorCode);
  assert.ok(stale.feed.message);
  now = fresh.feed.fetchedAt + 301_000;
  const expired = await service.read();
  assert.equal(expired.feed.state, 'unavailable');
  assert.deepEqual(expired.servers, []);
});

test('a malformed successful refresh never overwrites the last valid server snapshot', async () => {
  let now = 1_000_000, payload = {servers:[fixture()]};
  const service = new BF6ServerFeed({now:() => now, fetcher:async () => json(payload)});
  const first = await service.read();
  payload = {errors:['Provider failed'], servers:[]};
  now += 31_000;
  const failed = await service.read();
  assert.equal(failed.feed.state, 'stale');
  assert.equal(failed.feed.fetchedAt, first.feed.fetchedAt);
  assert.equal(failed.servers[0].name, first.servers[0].name);
});

test('403 access denial latches and never attempts another request for that service instance', async () => {
  let now = 1_000_000, calls = 0;
  const service = new BF6ServerFeed({now:() => now, fetcher:async () => {calls++; return json({detail:'Access denied'}, 403);}});
  const blocked = await service.read();
  assert.equal(blocked.feed.state, 'unavailable');
  assert.equal(blocked.feed.errorCode, 'ACCESS_DENIED');
  assert.equal(blocked.feed.fetchedAt, null);
  assert.deepEqual(blocked.servers, []);
  now += 86_400_000;
  const repeated = await service.read();
  assert.equal(repeated.feed.errorCode, 'ACCESS_DENIED');
  assert.equal(calls, 1);
});

test('temporary failures cool down before the next explicit read can recover', async () => {
  let now = 1_000_000, recovered = false, calls = 0;
  const service = new BF6ServerFeed({now:() => now, fetcher:async () => {
    calls++;
    return recovered ? json({servers:[fixture()]}) : json({detail:'Busy'}, 503);
  }});
  const unavailable = await service.read();
  assert.equal(unavailable.feed.state, 'unavailable');
  assert.ok(unavailable.feed.retryAt >= now + 30_000);
  recovered = true;
  now += 29_000;
  assert.equal((await service.read()).feed.state, 'unavailable');
  assert.equal(calls, 1);
  now = unavailable.feed.retryAt + 1;
  const good = await service.read();
  assert.equal(good.feed.state, 'fresh');
  assert.equal(good.feed.errorCode, null);
  assert.equal(calls, 2);
});

test('HTML, invalid JSON and network failures produce an unavailable state with no invented rows', async () => {
  for (const fetcher of [
    async () => new Response('<html>Provider unavailable</html>', {status:200}),
    async () => new Response('{broken json', {status:200}),
    async () => { throw new TypeError('Failed to fetch'); },
  ]) {
    const service = new BF6ServerFeed({fetcher});
    const result = await service.read();
    assert.equal(result.feed.state, 'unavailable');
    assert.equal(result.feed.fetchedAt, null);
    assert.ok(result.feed.errorCode);
    assert.deepEqual(result.servers, []);
  }
});

test('custom-feed bearer tokens stay in the outbound header and are absent from returned data/errors', async () => {
  const secret = 'test-server-token-never-in-client';
  const endpoint = 'https://provider.example.test/feed';
  let options;
  const good = new BF6ServerFeed({endpoint, token:secret, fetcher:async (url, opts) => {
    assert.equal(String(url), endpoint);
    options = opts;
    return json({servers:[fixture()]});
  }});
  const result = await good.read();
  assert.equal(new Headers(options.headers).get('Authorization'), 'Bearer ' + secret);
  assert.equal(options.credentials, 'omit');
  assert.equal(JSON.stringify(result).includes(secret), false);
  for (const fetcher of [
    async () => { throw new Error('Request URL and secret must not leak: ' + secret); },
    async () => json({error:'Provider echoed ' + secret}, 503),
  ]) {
    const bad = new BF6ServerFeed({endpoint, token:secret, fetcher});
    const errorResult = await bad.read();
    assert.equal(errorResult.feed.state, 'unavailable');
    assert.equal(JSON.stringify(errorResult).includes(secret), false);
  }
});

test('unsafe feed URL configuration is rejected before any network access', () => {
  let calls = 0;
  const fetcher = async () => {calls++; return json({servers:[]});};
  for (const endpoint of [
    'http://provider.example.test/feed',
    'https://user:configuration-secret@provider.example.test/feed',
    'https://provider.example.test/feed#fragment',
    'https://localhost/feed',
    'https://127.0.0.1/feed',
    'https://10.0.0.1/feed',
    'https://172.16.0.1/feed',
    'https://192.168.0.1/feed',
    'https://169.254.169.254/feed',
    'https://[::1]/feed',
    'https://[fc00::1]/feed',
    'https://[fe80::1]/feed',
  ]) {
    assert.throws(() => new BF6ServerFeed({endpoint, fetcher}), error => {
      assert.equal(error.message.includes('configuration-secret'), false);
      return true;
    });
  }
  assert.equal(calls, 0);
});

test('redirect responses are not followed or treated as an empty success', async () => {
  let calls = 0;
  const service = new BF6ServerFeed({fetcher:async (url, options) => {
    calls++;
    assert.equal(options.redirect, 'manual');
    return new Response('', {status:302, headers:{Location:'https://redirect.invalid/feed'}});
  }});
  const result = await service.read();
  assert.equal(calls, 1);
  assert.equal(result.feed.state, 'unavailable');
  assert.deepEqual(result.servers, []);
});

test('BF6 recovers the SQLite snapshot after restart and expires or scopes it correctly', async () => {
  const { bf6SnapshotStore } = await import(pathToFileURL(compile(join(root, 'battlelog/api/lib/bf6-snapshot-store.ts'))).href);
  const dbFile = join(temporary, 'restart.sqlite');
  const migrations = join(root, 'drizzle');
  const endpoint = 'https://provider.example/servers';
  let db = new NodeDatabase(dbFile, migrations);
  try {
    const fetchedAt = Date.now();
    const feed = new BF6ServerFeed({
      endpoint, now:() => fetchedAt,
      store:bf6SnapshotStore(db, endpoint, 'test-token'),
      fetcher:async () => json({servers:[fixture({prefix:'Cached server'})]}),
    });
    assert.equal((await feed.read()).feed.state, 'fresh');
    db.close();
    db = new NodeDatabase(dbFile, migrations);

    const restarted = (now, token) => new BF6ServerFeed({
      endpoint, token, now:() => now, store:bf6SnapshotStore(db, endpoint, token),
      fetcher:async () => json({}, 503),
    });
    const afterRestart = restarted(fetchedAt + 1000, 'test-token');
    const result = await afterRestart.read();
    assert.equal(result.feed.state, 'stale');
    assert.equal(result.feed.fetchedAt, fetchedAt);
    assert.equal(result.servers[0].name, 'Cached server');
    assert.equal((await afterRestart.read()).feed.state, 'stale');
    for (const feed of [restarted(fetchedAt+300000, 'test-token'), restarted(fetchedAt+1000, 'other-scope')]) {
      const expired = await feed.read();
      assert.equal(expired.feed.state, 'unavailable');
      assert.deepEqual(expired.servers, []);
    }
    assert.equal(db.sql.prepare('SELECT payload,scope FROM bf6_portal_snapshot').get().scope.includes('test-token'), false);
  } finally {
    db.close();
  }
});
