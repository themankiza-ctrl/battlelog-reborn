import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const temporary = mkdtempSync(new URL('./.bf6-browser-', import.meta.url));
after(() => rmSync(temporary, {recursive:true, force:true}));
const source = readFileSync(new URL('../battlelog/web/lib/server-feed.ts', import.meta.url), 'utf8');
const file = join(temporary, 'server-feed.mjs');
writeFileSync(file, transpileModule(source, {
  compilerOptions:{module:ModuleKind.ESNext, target:ScriptTarget.ES2022},
}).outputText);
const {bf6FeedView, resolveServerRow} = await import(pathToFileURL(file).href);
const received = 1_000_000;
const meta = (extra = {}) => ({
  state:'fresh', provider:'GameTools', coverage:'portal', fetchedAt:received,
  errorCode:null, message:null, retryAt:null, ...extra,
});
const row = (extra = {}) => ({
  id:'server-one', game:'bf6', name:'Current feed name', map:'Current map',
  mapCode:null, mode:'Conquest', modeShort:'', preset:null,
  players:54, maxPlayers:64, queue:2, spectators:0,
  countsKnown:{players:true, maxPlayers:true, queue:true},
  ping:null, tickRate:null, country:null, region:'EU', thumb:null, image:null,
  expansions:[], punkbuster:false, fairfight:false, ranked:false,
  password:false, official:false, source:'gametools', ...extra,
});

test('a usable BF6 snapshot becomes unavailable exactly five minutes after receipt', () => {
  const result = bf6FeedView(meta(), false, received + 300_000);
  assert.equal(result.expired, true);
  assert.equal(result.feed.state, 'unavailable');
  assert.equal(result.feed.fetchedAt, received);
  assert.match(result.feed.message, /expir|five minutes|5 minutes|too old/i);
});

test('unexpired data stays usable and missing metadata stays missing before any transport failure', () => {
  const original = meta();
  const fresh = bf6FeedView(original, false, received + 299_999);
  assert.equal(fresh.expired, false);
  assert.deepEqual(fresh.feed, original);
  assert.deepEqual(bf6FeedView(null, false, received), {feed:null, expired:false});
  assert.deepEqual(bf6FeedView(undefined, false, received), {feed:undefined, expired:false});
});

test('a Reborn transport failure downgrades usable cached metadata to stale', () => {
  const original = meta();
  const view = bf6FeedView(original, true, received + 60_000);
  assert.equal(view.expired, false);
  assert.equal(view.feed.state, 'stale');
  assert.equal(view.feed.fetchedAt, received);
  assert.ok(view.feed.message);
  assert.equal(original.state, 'fresh');
  assert.equal(original.message, null);
});

test('an initial RPC failure is unavailable instead of an endless connecting notice', () => {
  for (const input of [null, undefined, meta({fetchedAt:null})]) {
    const view = bf6FeedView(input, true, received);
    assert.equal(view.expired, false);
    assert.equal(view.feed.state, 'unavailable');
    assert.equal(view.feed.fetchedAt, null);
    assert.ok(view.feed.message);
  }
});

test('expired data stays unavailable even when a transport error would otherwise make it stale', () => {
  const original = meta({state:'stale', errorCode:'UPSTREAM_ERROR', message:'Provider temporarily unavailable'});
  const view = bf6FeedView(original, true, received + 301_000);
  assert.equal(view.expired, true);
  assert.equal(view.feed.state, 'unavailable');
  assert.equal(view.feed.fetchedAt, received);
  assert.match(view.feed.message, /expir|five minutes|5 minutes|too old/i);
});

test('feed presentation does not mutate a frozen response or erase a provider denial before expiry', () => {
  const original = Object.freeze(meta({state:'stale', errorCode:'ACCESS_DENIED', message:'Provider denied access'}));
  const before = {...original};
  const stillUsable = bf6FeedView(original, false, received + 60_000);
  assert.equal(stillUsable.feed.state, 'stale');
  assert.equal(stillUsable.feed.errorCode, 'ACCESS_DENIED');
  assert.equal(stillUsable.feed.message, 'Provider denied access');
  bf6FeedView(original, false, received + 301_000);
  assert.deepEqual(original, before);
});

test('current BF6 list counts, name and map win over cached details', () => {
  const summary = row();
  const details = row({name:'Old name', map:'Old map', mode:'Old mode', players:11, maxPlayers:128, queue:9});
  const resolved = resolveServerRow(summary, details);
  assert.equal(resolved.name, 'Current feed name');
  assert.equal(resolved.map, 'Current map');
  assert.equal(resolved.mode, 'Conquest');
  assert.equal(resolved.players, 54);
  assert.equal(resolved.maxPlayers, 64);
  assert.equal(resolved.queue, 2);
  assert.deepEqual(resolved.countsKnown, {players:true, maxPlayers:true, queue:true});
  assert.equal(details.players, 11);
});

test('a BF6 favourite placeholder yields to real per-ID details instead of showing stub zeroes', () => {
  const placeholder = row({
    isPlaceholder:true, name:'Saved favourite name', map:'', mode:'',
    players:0, maxPlayers:0, queue:0,
    countsKnown:{players:false, maxPlayers:false, queue:false},
  });
  const details = row({name:'Current resolved server', players:38, maxPlayers:64, queue:3});
  const resolved = resolveServerRow(placeholder, details);
  assert.equal(resolved.name, 'Current resolved server');
  assert.equal(resolved.map, 'Current map');
  assert.equal(resolved.players, 38);
  assert.equal(resolved.maxPlayers, 64);
  assert.equal(resolved.queue, 3);
  assert.deepEqual(resolved.countsKnown, {players:true, maxPlayers:true, queue:true});
  assert.equal(placeholder.players, 0);
  assert.deepEqual(placeholder.countsKnown, {players:false, maxPlayers:false, queue:false});
});

test('a BF6 favourite without details keeps explicitly unknown counters', () => {
  const placeholder = row({
    isPlaceholder:true, map:'', mode:'', players:0, maxPlayers:0, queue:0,
    countsKnown:{players:false, maxPlayers:false, queue:false},
  });
  const resolved = resolveServerRow(placeholder, undefined);
  assert.equal(resolved.isPlaceholder, true);
  assert.deepEqual(resolved.countsKnown, {players:false, maxPlayers:false, queue:false});
  assert.deepEqual(resolved, placeholder);
});

test('BF4 and BF1 retain detail precedence and the existing image fallback rules', () => {
  for (const game of ['bf4', 'bf1']) {
    const summary = row({game, name:'List name', players:54, thumb:'list-thumb', image:'list-image'});
    const details = row({game, name:'Detail name', players:21, thumb:'detail-thumb', image:'detail-image'});
    const resolved = resolveServerRow(summary, details);
    assert.equal(resolved.name, 'Detail name');
    assert.equal(resolved.players, 21);
    assert.equal(resolved.thumb, 'list-thumb');
    assert.equal(resolved.image, 'detail-image');
    const noDetailImage = resolveServerRow(summary, {...details, image:null});
    assert.equal(noDetailImage.image, 'list-image');
  }
});

test('BF4 joins follow the selected server and its refreshed list ID', () => {
  const selected = row({game:'bf4', gameId:'36028797039321897'});
  assert.equal(resolveServerRow(selected, row({game:'bf4'})).gameId, selected.gameId);
  assert.equal(resolveServerRow(selected, row({game:'bf4', gameId:'123'})).gameId, selected.gameId);
  assert.equal(resolveServerRow(selected, row({game:'bf4', id:'other', gameId:'999'})), selected);
  assert.equal(resolveServerRow(row({game:'bf4'}), selected).gameId, selected.gameId);
});
