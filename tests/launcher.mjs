import { DatabaseSync } from 'node:sqlite';
import { readFileSync,writeFileSync,unlinkSync,readdirSync,mkdirSync } from 'node:fs';
import { transpileModule,ModuleKind,ScriptTarget } from 'typescript';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify,sign,createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const compiled=new URL('../battlelog/launcher/.test-service.mjs',import.meta.url);
writeFileSync(compiled,transpileModule(readFileSync(new URL('../battlelog/launcher/service.ts',import.meta.url),'utf8'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText);
const {LauncherService}=await import(compiled.href);unlinkSync(compiled);
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const key=privateKey.export({type:'pkcs8',format:'pem'}),site='https://unit.test';
const A={id:crypto.randomUUID(),username:'alpha',revision:1},B={id:crypto.randomUUID(),username:'bravo',revision:1};
const request=()=>({action:'pair',device:crypto.randomUUID(),challenge:'b'.repeat(64),name:'Gaming PC'});
const deny=(fn,status)=>assert.rejects(fn,e=>e.status===status);
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const db = {
   prepare(query) {
     return { bind(...args) {
       return {
         async first() { return sql.prepare(query).get(...args) || null; },
         async all() { return { results: sql.prepare(query).all(...args) }; },
         async run() { return { meta: { changes: Number(sql.prepare(query).run(...args).changes) } }; }
       };
     }};
   },
   async batch(statements) {
     sql.exec('BEGIN');
     try { const result=[]; for(const statement of statements) result.push(await statement.run()); sql.exec('COMMIT'); return result; }
     catch(error) { sql.exec('ROLLBACK'); throw error; }
   }
 };
 return {sql,db};
}function services(){const {db,sql}=setup();return {db,sql,a:new LauncherService(db,A,key,site),b:new LauncherService(db,B,key,site)};}
test('pairing and launch tickets have verifiable RSA signatures and PC/account scope',async()=>{const x=services(),p=request(),r=await x.a.act(p);const [body,sig]=r.url.slice('reborn://ticket/'.length).split('.');assert.equal(verify('RSA-SHA256',Buffer.from(body),publicKey,Buffer.from(sig,'base64url')),true);const ticket=JSON.parse(Buffer.from(body,'base64url').toString());assert.match(ticket.kid,/^[0-9a-f]{64}$/);assert.equal(ticket.device,p.device);assert.equal(ticket.account,A.id);assert.equal(ticket.proof,createHash('sha256').update(p.challenge).digest('hex'));assert.equal(ticket.expires-ticket.issued,60000);assert.equal(ticket.game,'bf4');assert.ok((await x.a.act({action:'launch',device:p.device,game:'bf4'})).url);});
test('another account cannot launch, overwrite pairing, or revoke an owned PC',async()=>{const x=services(),p=request();await x.a.act(p);await deny(()=>x.b.act({action:'launch',device:p.device,game:'bf4'}),403);await deny(()=>x.b.act(p),409);await x.b.act({action:'revoke',device:p.device});assert.equal((await x.a.list()).devices.length,1);});
test('revocation and password revision stop new tickets',async()=>{const x=services(),p=request();await x.a.act(p);const updated=new LauncherService(x.db,{...A,revision:2},key,site);await deny(()=>updated.act({action:'launch',device:p.device,game:'bf4'}),403);assert.equal((await updated.list()).devices[0].needsPairing,true);await x.a.act({action:'revoke',device:p.device});await deny(()=>x.a.act({action:'launch',device:p.device,game:'bf4'}),403);await deny(()=>x.a.act(p),409);});
test('no arbitrary game, executable path, empty challenge, or missing signing key',async()=>{const x=services(),p=request();await assert.rejects(()=>x.a.act({...p,challenge:'short'}));await x.a.act(p);await assert.rejects(()=>x.a.act({action:'launch',device:p.device,game:'bf6',path:'cmd.exe'}));const unconfigured=new LauncherService(x.db,A,undefined,site);await deny(()=>unconfigured.act({action:'launch',device:p.device,game:'bf4'}),503);});
test('registration limit is bounded and challenge replacement is denied',async()=>{const x=services(),p=request();await x.a.act(p);await deny(()=>x.a.act({...p,challenge:'c'.repeat(64)}),409);for(let i=0;i<9;i++)await x.a.act(request());await deny(()=>x.a.act(request()),409);});
test('C# verifier accepts genuine server signatures and rejects malicious/replayed tickets',t=>{
 const root=process.env.REBORN_MONO_ROOT;if(!root){t.skip('Set REBORN_MONO_ROOT to run the cross-language verifier test.');return;}
 const dir=new URL('./.launcher-build/',import.meta.url);mkdirSync(dir,{recursive:true});const pub=publicKey.export({format:'jwk'});writeFileSync(new URL('TrustedSite.cs',dir),`namespace RebornLauncher {static class TrustedSite {public const string Origin="${site}";public const string Modulus="${Buffer.from(pub.n,'base64url').toString('base64')}";public const string Exponent="${Buffer.from(pub.e,'base64url').toString('base64')}";}}`);
 const now=Date.now(),state={Device:crypto.randomUUID(),Challenge:'a'.repeat(64),Account:A.id,Username:A.username,Used:[]};
 const base={v:1,action:'launch',device:state.Device,proof:createHash('sha256').update(state.Challenge).digest('hex'),account:A.id,username:A.username,site,game:'bf4',issued:now,expires:now+60000,nonce:crypto.randomUUID()};
 const signed=p=>{const body=Buffer.from(JSON.stringify(p)).toString('base64url');return 'reborn://ticket/'+body+'.'+sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url');};const valid=signed(base);
 const vector=(label,link,st=state,ok=false)=>({label,link,state:st,now,valid:ok});
 const vectors=[vector('valid launch',valid,state,true),vector('valid pairing',signed({...base,action:'pair'}),{...state,Account:null},true),vector('bad signature',valid.slice(0,-5)+'AAAAA'),vector('expired',signed({...base,issued:now-61000,expires:now-1000})),vector('future',signed({...base,issued:now+60000,expires:now+120000})),vector('too long lifetime',signed({...base,expires:now+120000})),vector('wrong PC',valid,{...state,Device:crypto.randomUUID()}),vector('wrong account',valid,{...state,Account:B.id}),vector('replay',valid,{...state,Used:[base.nonce]}),vector('wrong proof',valid,{...state,Challenge:'c'.repeat(64)}),vector('wrong site',signed({...base,site:'https://attacker.test'})),vector('wrong game',signed({...base,game:'bf6'})),vector('unsigned', 'reborn://launch/bf4'),vector('extra argument','reborn://ticket/abc.def/evil'),vector('unsupported action',signed({...base,action:'exec'})),vector('EA launch',signed({...base,v:2,store:'ea'}),state,true),vector('Steam v2',signed({...base,v:2,store:'steam'}),state,true),vector('join v2',signed({...base,v:2,action:'join',store:'ea',server:crypto.randomUUID()}),state,true),vector('bad store',signed({...base,v:2,store:'cmd'})),vector('v1 EA confusion',signed({...base,store:'ea'})),vector('join wrong store',signed({...base,v:2,action:'join',store:'steam',server:crypto.randomUUID()})),vector('server URL injection',signed({...base,v:2,action:'join',store:'ea',server:'https://evil.test'})),vector('launch with server',signed({...base,v:2,store:'ea',server:crypto.randomUUID()})),vector('v1 join',signed({...base,action:'join',server:crypto.randomUUID()})),vector('join unpaired',signed({...base,v:2,action:'join',store:'ea',server:crypto.randomUUID()}),{...state,Account:null})];
 const direct={...base,v:3,action:'direct-join',gameId:'36028797039321897'};
 vectors.push(vector('exact direct join',signed(direct),state,true),vector('unsigned direct','reborn://join/36028797039321897'),vector('not paired',signed(direct),{...state,Account:null}),vector('wrong direct version',signed({...direct,v:2})),vector('wrong action for v3',signed({...direct,action:'launch'})),vector('extra server in v3',signed({...direct,server:crypto.randomUUID()})));
 for(const id of ['0','01','123 -other','18446744073709551616'])vectors.push(vector('invalid direct ID '+id,signed({...direct,gameId:id})));
 writeFileSync(new URL('vectors.json',dir),JSON.stringify(vectors));const env={...process.env,MONO_PATH:root+'/usr/lib/mono/4.5',MONO_CFG_DIR:root+'/etc',LD_LIBRARY_PATH:root+'/usr/lib'};const mono=root+'/usr/bin/mono-sgen',output=new URL('CoreTests.exe',dir).pathname;
 let r=spawnSync(mono,[root+'/usr/lib/mono/4.5/mcs.exe','-out:'+output,'-r:System.Security','-r:System.Web.Extensions','-r:System.Xml',new URL('../launcher/windows/Core.cs',import.meta.url).pathname,new URL('../launcher/windows/CoreTests.cs',import.meta.url).pathname,new URL('TrustedSite.cs',dir).pathname],{env,encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);
 writeFileSync(new URL('ea.json',dir),JSON.stringify([{xml:'<x><contentID>1010269</contentID><contentID>1010270</contentID><contentID>1010269</contentID></x>',offers:'1010269,1010270',valid:true},{xml:'<x xmlns="ea"><contentID>Origin.OFR.50.0001380</contentID></x>',offers:'Origin.OFR.50.0001380',valid:true},{xml:'<x/>',valid:false},{xml:'<x><contentID>123&amp;cmdParams=evil</contentID></x>',valid:false},{xml:'<!DOCTYPE x [<!ENTITY e SYSTEM "file:///secret">]><x><contentID>&e;</contentID></x>',valid:false}]));
 r=spawnSync(mono,[output,new URL('vectors.json',dir).pathname,new URL('ea.json',dir).pathname],{env,encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);assert.ok(r.stdout.includes(vectors.length+"/"+vectors.length+" signed-ticket checks passed"),r.stdout);
});

test('EA launch binds the store and legacy Battlelog join requests retire on Reborn',async()=>{
 const x=services(),p=request();await x.a.act(p);const server=crypto.randomUUID();
 const unpack=r=>JSON.parse(Buffer.from(r.url.split('/').at(-1).split('.')[0],'base64url').toString());
 const launch=unpack(await x.a.act({action:'launch',device:p.device,game:'bf4',store:'ea'}));assert.equal(launch.v,2);assert.equal(launch.store,'ea');
 await deny(()=>x.a.act({action:'join',device:p.device,game:'bf4',store:'ea',server:server.toUpperCase()}),410);
 await assert.rejects(()=>x.a.act({action:'join',device:p.device,game:'bf4',store:'ea',server:'127.0.0.1:25200'}));
 await assert.rejects(()=>x.a.act({action:'join',device:p.device,game:'bf4',store:'steam',server}));
 await assert.rejects(()=>x.a.act({action:'launch',device:p.device,game:'bf4',store:'ea',path:'cmd.exe'}));
 await deny(()=>x.b.act({action:'join',device:p.device,game:'bf4',store:'ea',server}),403);
 await x.a.act({action:'revoke',device:p.device});await deny(()=>x.a.act({action:'join',device:p.device,game:'bf4',store:'ea',server}),403);
});

test('direct join signs the exact decimal game ID for the paired PC',async()=>{
 const x=services(),p=request();await x.a.act(p);
 const join={action:'direct-join',device:p.device,game:'bf4',gameId:'36028797039321897'};
 const ticket=await x.a.act(join);
 const [body,sig]=ticket.url.slice('reborn://ticket/'.length).split('.');
 assert.ok(verify('RSA-SHA256',Buffer.from(body),publicKey,Buffer.from(sig,'base64url')));
 const data=JSON.parse(Buffer.from(body,'base64url'));
 assert.equal(data.gameId,join.gameId);assert.equal(data.device,p.device);assert.equal(data.action,'direct-join');assert.equal(data.v,3);
 for(const gameId of [Number(join.gameId),'42 --flag','18446744073709551616','0','01'])await assert.rejects(()=>x.a.act({...join,gameId}));
 await assert.rejects(()=>x.a.act({...join,path:'another.exe'}));
 await deny(()=>x.b.act(join),403);await x.a.act({action:'revoke',device:p.device});await deny(()=>x.a.act(join),403);
});

test('an unfinished Bridge pairing survives leaving the page to sign in', async () => {
  const { build } = await import('esbuild');
  const out = await build({ entryPoints: ['battlelog/web/lib/launcher.ts'], bundle: true, format: 'esm', write: false });
  const { pendingPairing, clearPairing } = await import('data:text/javascript,' + encodeURIComponent(out.outputFiles[0].text));
  const store = new Map();
  globalThis.sessionStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  try {
    const pairing = { device: '02d9bcad-383f-49f8-8c5c-7d489f24504b', challenge: 'a'.repeat(64) };
    assert.equal(pendingPairing('#device=bad&challenge=bad'), null);
    assert.deepEqual(pendingPairing('#' + new URLSearchParams(pairing)), pairing);
    assert.deepEqual(pendingPairing(), pairing);
    const [key] = store.keys();
    store.set(key, JSON.stringify({ ...pairing, time: Date.now() - 1800001 }));
    assert.equal(pendingPairing(), null);
    pendingPairing('#' + new URLSearchParams(pairing));
    clearPairing();
    assert.equal(pendingPairing(), null);
  } finally { delete globalThis.sessionStorage; }
});
