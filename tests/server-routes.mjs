import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { call } from '@orpc/server';

const root=fileURLToPath(new URL('../',import.meta.url));
const temporary=mkdtempSync(new URL('./.server-routes-',import.meta.url));
after(()=>rmSync(temporary,{recursive:true,force:true}));
const compiled=new Map();
function compile(file){
  file=resolve(file);if(compiled.has(file))return compiled.get(file);
  const output=join(temporary,relative(root,file).replace(/\.tsx?$/,'.mjs'));compiled.set(file,output);
  let source=readFileSync(file,'utf8');
  if(file.endsWith('/routes/servers.ts'))source=source
    .replace('import { env } from "cloudflare:workers";','const env=globalThis.__serverRouteEnv;')
    .replace('import { base } from "../__core/app";','import { os } from "@orpc/server"; const base=os;')
    .replace('import { recordSightings } from "../lib/soldiers";','async function recordSightings() {}');
  source=transpileModule(source,{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;
  source=source.replace(/(\b(?:from|import)\s*\(?\s*)(['"])(\.[^'"]+)\2/g,(all,before,quote,specifier)=>{
    const p=resolve(dirname(file),specifier),dependency=[p,p+'.ts',p+'.tsx'].find(v=>existsSync(v)&&/\.tsx?$/.test(v));
    if(!dependency)return all;let target=relative(dirname(output),compile(dependency)).replaceAll('\\','/');if(!target.startsWith('.'))target='./'+target;
    return before+quote+target+quote;
  });
  mkdirSync(dirname(output),{recursive:true});writeFileSync(output,source);return output;
}
const moduleURL=pathToFileURL(compile(join(root,'battlelog/api/routes/servers.ts'))).href;
let sequence=0;
const row=(id='listed-server')=>({serverId:id,prefix:'Route contract fixture, not live',currentMap:'Fixture map',mode:'Conquest',playerAmount:42,maxPlayers:64,inQue:3,region:'Europe'});
async function setup(t,fetcher,env={},game='bf6'){
  globalThis.__serverRouteEnv=env;
  const original=globalThis.fetch;globalThis.fetch=fetcher;
  t.after(()=>{globalThis.fetch=original;delete globalThis.__serverRouteEnv;});
  const {servers}=await import(moduleURL+'?case='+sequence++);
  return {list:input=>call(servers.list,{game,...input}),detail:id=>call(servers.detail,{game,id})};
}
const response=(body,status=200)=>Response.json(body,{status});

test('real BF6 list procedure returns a typed feed and filters the cached snapshot',async t=>{
  let requests=0;
  const api=await setup(t,async url=>{assert.match(String(url),/\/bf6\/servers\//);requests++;return response({servers:[row()]});});
  const initial=await api.list({});assert.equal(initial.game,'bf6');assert.equal(initial.source,'gametools');assert.equal(initial.feed.state,'fresh');assert.equal(initial.servers[0].players,42);
  assert.equal((await api.list({q:'Fixture map'})).servers.length,1);
  assert.equal((await api.list({q:'does-not-match'})).servers.length,0);assert.equal(requests,1);
});
test('per-ID lookup outside capped feed returns metadata with explicitly unknown counters',async t=>{
  const api=await setup(t,async url=>String(url).includes('/detailedserver/')
    ?response({serverInfo:{configName:'Bookmarked contract fixture'},game:{gameMap:'Outside map',gameMode:'conquest'}})
    :response({servers:[row()]}));
  const detail=await api.detail('outside-capped-list');
  assert.equal(detail.server.id,'outside-capped-list');assert.equal(detail.server.name,'Bookmarked contract fixture');
  assert.equal(detail.server.map,'Outside map');assert.deepEqual(detail.server.countsKnown,{players:false,maxPlayers:false,queue:false});assert.equal(detail.server.ping,null);
});
test('partial errored detail response cannot establish a missing server',async t=>{
  const api=await setup(t,async url=>String(url).includes('/detailedserver/')
    ?response({errors:['not available'],serverInfo:{configName:'Must not become a server'}})
    :response({servers:[]}));
  await assert.rejects(api.detail('partial-error-case'),error=>error.code==='NOT_FOUND');
});
test('list counters win when extended details omit or contradict those counters',async t=>{
  const api=await setup(t,async url=>String(url).includes('/detailedserver/')
    ?response({serverInfo:{configName:'Old detail fixture'},playerAmount:0,maxPlayerAmount:0})
    :response({servers:[row('known-counts-case')]}));
  const detail=await api.detail('known-counts-case');assert.equal(detail.server.players,42);assert.equal(detail.server.maxPlayers,64);assert.equal(detail.server.queue,3);
});
test('denied feed neither becomes an empty success nor triggers a separate detail request',async t=>{
  let requests=0;const api=await setup(t,async()=>{requests++;return response({},403);});
  const list=await api.list({});assert.equal(list.feed.state,'unavailable');assert.equal(list.feed.errorCode,'ACCESS_DENIED');assert.deepEqual(list.servers,[]);
  await assert.rejects(api.detail('denied-case'),error=>error.code==='BAD_GATEWAY');assert.equal(requests,1);
});
test('custom authorized feed stays server-side and never silently queries GameTools details',async t=>{
  const calls=[];const token='route-fixture-token-not-a-real-secret';
  const api=await setup(t,async(url,options)=>{calls.push(String(url));assert.equal(options.headers.Authorization,'Bearer '+token);return response({servers:[row('configured-case')]});},{REBORN_BF6_FEED_URL:'https://authorized-provider.example/bf6/servers',REBORN_BF6_FEED_TOKEN:token});
  const detail=await api.detail('configured-case');assert.equal(detail.feed.provider,'Configured feed');assert.equal(calls.length,1);assert.equal(JSON.stringify(detail).includes(token),false);
  await assert.rejects(api.detail('not-in-configured-feed'),error=>error.code==='NOT_FOUND');assert.equal(calls.length,1);
});
test('malformed feed is unavailable',async t=>{
  const api=await setup(t,async()=>response({servers:'wrong'}));assert.equal((await api.list({})).feed.state,'unavailable');
});
test('valid empty list remains a fresh successful feed',async t=>{
  const api=await setup(t,async()=>response({servers:[]}));
  const list=await api.list({});assert.equal(list.feed.state,'fresh');assert.deepEqual(list.servers,[]);assert.equal(list.feed.errorCode,null);
});

// Minimal public server fields from the observed 60-row Battlelog BF4 response.
// Omit globalContext account, session, and network fields; use a descriptive fixture name.
const battlelogRow=()=>({
  guid:'73b3136c-6178-4752-8bb6-5190c9b6fa5e',name:'Observed BF4 schema fixture',
  map:'XP2_001',mapMode:'64',preset:8,gameId:'36028797039321897',
  slots:{'1':{current:0,max:20},'2':{current:1,max:34},'8':{current:0,max:0}},
  region:1,country:'us',ranked:1,online:1,punkbuster:1,hasPassword:0,tickRate:45,
});

for(const [label,body] of [
  ['missing context',{}],
  ['missing servers',{globalContext:{}}],
  ['null servers',{globalContext:{servers:null}}],
  ['object instead of servers',{globalContext:{servers:{}}}],
])test(`BF4 Battlelog ${label} rejects BAD_GATEWAY without changing provider`,async t=>{
  const calls=[];
  const api=await setup(t,async url=>{calls.push(String(url));return response(body);},{},'bf4');
  await assert.rejects(api.list({q:`battlelog-invalid-${label}`}),error=>error.code==='BAD_GATEWAY');
  assert.equal(calls.length,1,'invalid Battlelog data must not silently query another provider');
  assert.equal(new URL(calls[0]).hostname,'battlelog.battlefield.com');
});

test('BF4 Battlelog explicit empty servers is a successful empty result',async t=>{
  let requests=0;
  const api=await setup(t,async()=>{requests++;return response({globalContext:{servers:[]}});},{},'bf4');
  const result=await api.list({q:'battlelog-valid-empty'});
  assert.equal(result.game,'bf4');assert.equal(result.source,'battlelog');
  assert.deepEqual(result.servers,[]);assert.equal(result.hasMore,false);assert.equal(requests,1);
});

test('BF4 Battlelog observed public server shape retains slots and map normalization',async t=>{
  const api=await setup(t,async()=>response({globalContext:{servers:[battlelogRow()]}}),{},'bf4');
  const result=await api.list({q:'battlelog-observed-shape'});
  assert.equal(result.source,'battlelog');assert.equal(result.servers.length,1);
  const server=result.servers[0];
  assert.equal(server.id,'73b3136c-6178-4752-8bb6-5190c9b6fa5e');
  assert.equal(server.gameId,'36028797039321897');
  assert.equal(server.name,'Observed BF4 schema fixture');assert.equal(server.game,'bf4');
  assert.equal(server.map,'Lost Islands');assert.equal(server.mapCode,'XP2_001');
  assert.equal(server.players,1);assert.equal(server.maxPlayers,34);assert.equal(server.queue,0);
  assert.equal(server.region,'NA');assert.equal(server.tickRate,45);
});

test('BF4 Battlelog skips malformed entries while retaining valid public servers',async t=>{
  let requests=0;
  const api=await setup(t,async()=>{requests++;return response({globalContext:{servers:[null,{},'not a server',battlelogRow()]}});},{},'bf4');
  const result=await api.list({q:'battlelog-mixed-validity'});
  assert.equal(result.source,'battlelog');assert.equal(result.servers.length,1);
  assert.equal(result.servers[0].id,battlelogRow().guid);assert.equal(requests,1);
});

for(const game of ['bf4','bf1']){
  for(const [label,body] of [
    ['missing servers',{}],
    ['provider errors',{errors:['Provider unavailable']}],
    ['error despite empty array',{error:'Provider unavailable',servers:[]}],
    ['null servers',{servers:null}],
    ['object instead of servers',{servers:{}}],
  ])test(`${game} GameTools ${label} rejects BAD_GATEWAY`,async t=>{
    const api=await setup(t,async()=>response(body),{},game);
    await assert.rejects(api.list({source:'populated',q:`${game}-gametools-invalid-${label}`}),error=>error.code==='BAD_GATEWAY');
  });

  test(`${game} GameTools explicit empty servers is a successful empty result`,async t=>{
    const api=await setup(t,async()=>response({servers:[]}),{},game);
    const result=await api.list({source:'populated',q:`${game}-gametools-valid-empty`});
    assert.equal(result.game,game);assert.equal(result.source,'gametools');
    assert.deepEqual(result.servers,[]);assert.equal(result.hasMore,false);
  });

  test(`${game} GameTools skips malformed entries while retaining valid servers`,async t=>{
    const id=game==='bf4'?'11111111-2222-4333-8444-555555555555':'1234567890123';
    const valid={battlelogId:id,gameId:id,prefix:`${game} public schema fixture`,currentMap:'Public fixture map',mode:'conquest',playerAmount:12,maxPlayers:64,inQue:2,region:'Europe'};
    const api=await setup(t,async()=>response({servers:[null,{},'not a server',valid]}),{},game);
    const result=await api.list({source:'populated',q:`${game}-gametools-mixed-validity`});
    assert.equal(result.servers.length,1);assert.equal(result.servers[0].id,id);
    assert.equal(result.servers[0].game,game);assert.equal(result.servers[0].players,12);
    assert.equal(result.servers[0].maxPlayers,64);assert.equal(result.servers[0].queue,2);
  });
}

test('BF4 direct join preserves exact decimal IDs and omits ambiguous launch targets', async t => {
  const ids = ['36028797039321897', 12345, Number('36028797039321897'), '0', '18446744073709551616', '42/other', null];
  const servers = ids.map((gameId, i) => ({
    battlelogId: `11111111-2222-4333-8444-00000000000${i}`, gameId, prefix: `Fixture ${i}`,
    currentMap: 'Siege of Shanghai', mode: 'conquest', playerAmount: 20, maxPlayers: 64,
  }));
  const api = await setup(t, async () => response({servers}), {}, 'bf4');
  const result = await api.list({source:'populated', q:'direct-join-id-fixtures'});
  assert.equal(result.servers.length, servers.length);
  for (const [i, server] of servers.entries()) {
    const actual = result.servers.find(row => row.id === server.battlelogId);
    assert.equal(actual.gameId, ['36028797039321897', '12345'][i]);
  }
});

test('BF4 malformed country cannot escape as an object and break flag rendering',async t=>{
  const good=battlelogRow();
  const malformed={...good,guid:'22222222-3333-4444-8555-666666666666',country:{code:'us'}};
  const api=await setup(t,async()=>response({globalContext:{servers:[good,malformed]}}),{},'bf4');
  const result=await api.list({q:'battlelog-country-shape'});
  assert.ok(result.servers.some(server=>server.id===good.guid),'valid servers must remain available');
  assert.ok(result.servers.every(server=>server.country===null||typeof server.country==='string'),'Flag requires a string or null country');
});

for(const game of ['bf4','bf1'])test(`${game} GameTools malformed map stays scalar without losing valid servers`,async t=>{
  const id=game==='bf4'?'33333333-4444-4555-8666-777777777777':'1234567890456';
  const good={battlelogId:id,gameId:id,prefix:'Valid public map fixture',currentMap:'Public fixture map',mode:'conquest',playerAmount:12,maxPlayers:64};
  const malformed={...good,battlelogId:'44444444-5555-4666-8777-888888888888',gameId:'1234567890789',currentMap:{name:'Not a string'}};
  const api=await setup(t,async()=>response({servers:[good,malformed]}),{},game);
  const result=await api.list({source:'populated',q:`${game}-gametools-map-shape`});
  assert.ok(result.servers.some(server=>server.id===id),'valid servers must remain available');
  assert.ok(result.servers.every(server=>typeof server.map==='string'),'map options and server details require a string map');
});

test('BF1 GameTools requires gameId even when a Battlelog ID is present',async t=>{
  const id='1234567890999';
  const good={gameId:id,prefix:'Valid BF1 ID fixture',currentMap:'Public fixture map',mode:'conquest',playerAmount:12,maxPlayers:64};
  const malformed={battlelogId:'55555555-6666-4777-8888-999999999999',prefix:'Missing BF1 game ID',currentMap:'Public fixture map',mode:'conquest',playerAmount:20};
  const api=await setup(t,async()=>response({servers:[good,malformed]}),{},'bf1');
  const result=await api.list({source:'populated',q:'bf1-gametools-required-game-id'});
  assert.deepEqual(result.servers.map(server=>server.id),[id]);
});
