import { test, afterEach } from 'node:test';
afterEach(()=>globalThis.window?.__rebornJoin03?.dispose());
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyRequest } from '../launcher/bridge/verify.js';
import { SITE } from '../launcher/bridge/trust.js';
globalThis.chrome = { runtime: { onMessage: { addListener() {} } } };
const { officialJoin, installBridge } = await import('../launcher/bridge/background.js');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const key = { ...publicKey.export({ format: 'jwk' }), alg: 'RS256', ext: true }, site = 'https://unit.test';
const now = Date.now(), server = crypto.randomUUID(), page = `https://battlelog.battlefield.com/bf4/servers/show/pc/${server}/`;
const base = { v: 2, action: 'join', game: 'bf4', store: 'ea', site, server, device: crypto.randomUUID(), account: crypto.randomUUID(), nonce: crypto.randomUUID(), proof: 'a'.repeat(64), username: 'alpha', issued: now, expires: now + 60000 };
const signed = t => { const body = Buffer.from(JSON.stringify(t)).toString('base64url'); return body + '.' + sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url'); };
test('browser WebCrypto accepts the actual server ticket format', async () => {
  assert.equal((await verifyRequest(signed(base), page, now, key, site)).server, server);
});
test('browser bridge rejects tampering, expired links, wrong domains, wrong servers and unsupported requests', async () => {
  const token = signed(base);
  await assert.rejects(() => verifyRequest(token.slice(0, -5) + 'AAAAA', page, now, key, site));
  for (const change of [{ expires: now }, { site: 'https://evil.test' }, { server: crypto.randomUUID() }, { v: 1 }, { game: 'bf6' }, { store: 'steam' }, { action: 'exec' }, { issued: now + 31000 }, { expires: now + 61000 }, { proof: 'bad' }])
    await assert.rejects(() => verifyRequest(signed({ ...base, ...change }), page, now, key, site));
  await assert.rejects(() => verifyRequest(token, page.replace('battlelog.battlefield.com', 'evil.test'), now, key, site));
  await assert.rejects(() => verifyRequest(token, page.replace('/pc/', '/ps4/'), now, key, site));
});
test('EA bridge calls the official BF4 join flow with the selected GUID and soldier role only', () => {
  globalThis.location = new URL(page); let calls = [];
  globalThis.window = { S: { globalContext: { session: { isLoggedIn: true }, staticContext: { activePersona: { game: 2048, platform: 1, personaName: 'EA-Soldier' } } } }, games: { WARSAW: 2048 }, platforms: { PC: 1 }, gameServerRoleTypes: { SOLDIER: 2 }, launcher: { useOriginLaunch: () => true }, gamemanager: { joinServerByGuid: (...args) => calls.push(args) } };
  assert.equal(officialJoin(server, false).persona, 'EA-Soldier'); assert.equal(calls.length, 0);
  assert.equal(officialJoin(server, true, base.nonce).submitted, true); assert.deepEqual(calls, [[server, 1, 2048, false, 2]]);
  window.S.globalContext.session.isLoggedIn = false; assert.match(officialJoin(server, true, base.nonce).error, /Sign in/); assert.equal(calls.length, 1);
  window.S.globalContext.session.isLoggedIn = true; window.launcher.useOriginLaunch = () => false; assert.match(officialJoin(server, true, base.nonce).error, /plugin-free/); assert.equal(calls.length, 1);
  assert.match(officialJoin(crypto.randomUUID(), true).error, /page changed/); assert.equal(calls.length, 1);
});

test('bridge serializes concurrent activations, persists replay rejection and rejects untrusted callers', async () => {
 globalThis.location = new URL(page);let calls=0,listener,stored={};
 globalThis.window = { S:{globalContext:{session:{isLoggedIn:true},staticContext:{activePersona:{game:2048,platform:1,personaName:'EA-Soldier'}}}}, games:{WARSAW:2048}, platforms:{PC:1},gameServerRoleTypes:{SOLDIER:2},launcher:{useOriginLaunch:()=>true},gamemanager:{joinServerByGuid:()=>calls++} };
 const api={runtime:{id:'bridge',onMessage:{addListener:fn=>listener=fn}},storage:{local:{get:async()=>structuredClone(stored),set:async x=>{stored={...stored,...structuredClone(x)};}},session:{get:async()=>structuredClone(stored),set:async x=>{stored={...stored,...structuredClone(x)};}}},scripting:{executeScript:async ({func,args})=>[{result:func(...args)}]}};
 installBridge(api,(token,url)=>verifyRequest(token,url,now,key,site));
 const sender={id:'bridge',tab:{id:7},frameId:0,url:page};
 const run=(action,caller=sender)=>new Promise(resolve=>listener({action,token:signed(base)},caller,resolve));
 assert.equal((await run('inspect')).ready,true);assert.equal(calls,0);
 const results=await Promise.all([run('join'),run('join')]);
 assert.equal(results.filter(r=>r.submitted).length,1);assert.equal(results.filter(r=>/already used/.test(r.error||'')).length,1);assert.equal(calls,1);assert.equal(stored.used[0].nonce,base.nonce);
 assert.match((await run('join',{...sender,id:'other-extension'})).error,/caller/);
 assert.match((await run('join',{...sender,frameId:1})).error,/caller/);
 assert.equal(calls,1);
});

test('status survives ticket expiry and worker restart but stays bound to exact tab documents',async()=>{
 let listener,local={},session={},executions=[],closed=false,clock=Date.now();const realNow=Date.now;
 const ticket={...base,site:SITE,issued:clock,expires:clock+60000},token=signed(ticket);
 const official={id:'bridge',tab:{id:7},frameId:0,documentId:'official-document',url:page};
 const reborn={id:'bridge',tab:{id:8},frameId:0,documentId:'site-document',url:SITE+'/bf4/servers'};
 const api={runtime:{id:'bridge',onMessage:{addListener:fn=>listener=fn}},storage:{local:{get:async()=>structuredClone(local),set:async x=>{local={...local,...structuredClone(x)};}},session:{get:async()=>structuredClone(session),set:async x=>{session={...session,...structuredClone(x)};}}},scripting:{executeScript:async ({target,args})=>{executions.push({target,args});if(closed)throw new Error('Document removed');return [{result:args[1]==='inspect'?{ready:true,persona:'Tester'}:args[1]==='join'?{submitted:true,phase:'submitted'}:{phase:'queued',queue:2,canCancel:true}}];}}};
 const start=()=>installBridge(api,(t,url)=>verifyRequest(t,url,clock,key,SITE));
 const run=(action,sender=official,extra={})=>new Promise(resolve=>listener({action,token,nonce:ticket.nonce,...extra},sender,resolve));
 try{
  Date.now=()=>clock;start();
  assert.match((await run('watch',reborn,{token:token.slice(0,-8)+'AAAAAAAA'})).error,/not signed/);
  assert.ok((await run('watch',{...reborn,url:'https://evil.test'})).error);
  assert.equal((await run('watch',reborn)).nonce,ticket.nonce);
  assert.equal((await run('inspect')).ready,true);assert.equal((await run('join')).submitted,true);
  clock+=61000;start();assert.equal((await run('poll',reborn)).queue,2);
  assert.deepEqual(executions.at(-1).target,{tabId:7,documentIds:['official-document']});
  const before=executions.length;
  assert.ok((await run('cancel',{...reborn,tab:{id:9}})).error);
  assert.ok((await run('poll',{...reborn,documentId:'new-document'})).error);
  assert.ok((await run('cancel',{...official,documentId:'new-document'})).error);
  assert.equal(executions.length,before);
  assert.equal((await run('cancel',reborn)).phase,'queued');assert.equal(executions.at(-1).args[1],'cancel');
  assert.ok((await run('join')).error);closed=true;
  assert.equal((await run('poll',reborn)).phase,'unavailable');
  assert.equal((await run('poll',reborn)).terminal,true);
  assert.equal(JSON.stringify(session).includes(token),false);assert.equal(JSON.stringify(session).includes(ticket.proof),false);
 }finally{Date.now=realNow;}
});

test('browser join opens the selected BF4 tab and needs confirmation in that exact document', async () => {
  let listener;
  let saved = {};
  let ready = false;
  let refuseJoin = false;
  const opened = [];
  let tabUrl = page;
  const focused = [];
  const executed = [];
  const api = {
    runtime: { id: 'bridge', onMessage: { addListener: fn => { listener = fn; } } },
    storage: { session: {
      get: async () => structuredClone(saved),
      set: async data => { saved = structuredClone(data); },
    } },
    tabs: {
      create: async properties => { opened.push(properties); return { id: opened.length + 6 }; },
      update: async id => { focused.push(id); },
      get: async () => { if (!tabUrl) throw new Error('Tab closed'); return { url:tabUrl }; },
    },
    scripting: {
      executeScript: async ({ target, args }) => {
        executed.push({ target, args });
        if (args[1] === 'inspect') {
          return [{ result: ready ? { ready: true, persona: 'EA-Soldier' } : { error: 'Sign in to EA', issue:'ea-sign-in' } }];
        }
        if (args[1] === 'join' && refuseJoin) return [{ result: { error:'EA sign-in expired' } }];
        return [{ result: args[1] === 'join' ? { submitted: true, phase: 'submitted' } : { phase: 'queued', queue: 2 } }];
      },
    },
  };
  installBridge(api);
  const official = { id: 'bridge', tab: { id: 7 }, frameId: 0, url: page, documentId: 'battlelog-doc' };
  const reborn = { ...official, tab: { id: 9 }, url: SITE + '/bf4/servers', documentId: 'reborn-doc' };
  const send = (caller, action, fields) => new Promise(resolve => listener({ action, ...fields }, caller, resolve));

  assert.ok((await send(official, 'open-browser', { server })).error);
  assert.ok((await send(reborn, 'open-browser', { server: '../bf6' })).error);
  const { nonce } = await send(reborn, 'open-browser', { server });
  assert.deepEqual(opened, [{ url: page, openerTabId: 9 }]);
  assert.equal((await send(reborn, 'open-browser', { server })).nonce, nonce);
  assert.deepEqual(focused, [7]);
  assert.deepEqual(await send(reborn, 'diagnose'), {battlelogTab:'opened'});
  assert.deepEqual(await send({...reborn,documentId:'other-document'}, 'diagnose'), {battlelogTab:null});
  assert.deepEqual(await send({ ...official, tab: { id: 10 } }, 'inspect-browser'), { empty: true });
  assert.deepEqual(await send({ ...official, url: page.replace(server, crypto.randomUUID()) }, 'inspect-browser'), { empty: true });
  assert.ok((await send(official, 'join-browser', { nonce })).error);
  assert.match((await send(official, 'inspect-browser')).error, /Sign in/);
  assert.equal((await send(reborn,'poll',{nonce})).issue,'ea-sign-in');
  assert.deepEqual(await send(reborn, 'diagnose'), {battlelogTab:'checked'});
  tabUrl = null;
  assert.deepEqual(await send(reborn, 'diagnose'), {battlelogTab:'unavailable'});
  tabUrl = page;

  ready = true;
  const afterLogin = { ...official, documentId: 'after-login' };
  assert.equal((await send(afterLogin, 'inspect-browser')).persona, 'EA-Soldier');
  assert.ok((await send(official, 'join-browser', { nonce })).error);
  assert.ok((await send(afterLogin, 'join-browser', { nonce: crypto.randomUUID() })).error);
  const tries = await Promise.all([
    send(afterLogin, 'join-browser', { nonce }),
    send(afterLogin, 'join-browser', { nonce }),
  ]);
  assert.equal(tries.filter(result => result.submitted).length, 1);
  assert.deepEqual(executed.filter(e => e.args[1] === 'join'), [
    { target: { tabId: 7, documentIds: ['after-login'] }, args: [server, 'join', nonce] },
  ]);
  assert.equal((await send(reborn, 'poll', { nonce })).queue, 2);
  assert.ok((await send({ ...reborn, tab: { id: 11 } }, 'poll', { nonce })).error);

  const second = await send(reborn, 'open-browser', { server });
  const secondTab = { ...official, tab:{ id:8 }, documentId:'second-tab' };
  await send(secondTab, 'inspect-browser');
  refuseJoin = true;
  const failed = await send(secondTab, 'join-browser', { nonce:second.nonce });
  assert.equal(failed.terminal, true);
  assert.equal((await send(reborn, 'poll', { nonce:second.nonce })).phase, 'error');
  const retry = await send(reborn, 'open-browser', { server });
  assert.notEqual(retry.nonce, second.nonce);
  assert.equal(opened.length, 3);
  assert.equal((await send(secondTab, 'join-browser', { nonce:second.nonce })).empty, true);
});
