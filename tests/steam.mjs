import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {transpileModule,ModuleKind,ScriptTarget} from 'typescript';
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
const temp=mkdtempSync(new URL('./.steam-',import.meta.url));after(()=>rmSync(temp,{recursive:true,force:true}));
function compile(path,name,replacements={}){let source=readFileSync(new URL('../'+path,import.meta.url),'utf8');for(const [a,b]of Object.entries(replacements))source=source.replaceAll(a,b);const file=join(temp,name+'.mjs');writeFileSync(file,transpileModule(source,{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText);return pathToFileURL(file).href;}
const authURL=compile('battlelog/auth/service.ts','auth');
const {Accounts,session,digest,COOKIE}=await import(authURL);
const {SteamAccounts,STEAM_ENDPOINT,OPENID_NS,FLOW_COOKIE,parseAssertion}=await import(compile('battlelog/steam/service.ts','steam',{"'../auth/service'":"'./auth.mjs'"}));
const origin='https://reborn.test',sid='76561198000000001',sid2='76561198000000002';
function setup(key='test-server-only-key'){
 const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 const db={prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)||null;},async all(){return {results:sql.prepare(query).all(...args)};},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}};}};}};},async batch(statements){sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 let provider=async()=>new Response('ns:'+OPENID_NS+'\nis_valid:true\n'),friends=async()=>Response.json({friendslist:{friends:[]}});const calls=[];
 const fetcher=async(url,opts)=>{calls.push({url,opts});return String(url)===STEAM_ENDPOINT?provider(url,opts):friends(url,opts);};
 const service=new SteamAccounts(db,key,fetcher),accounts=new Accounts(db);
 return {sql,db,service,accounts,calls,provider:fn=>provider=fn,friends:fn=>friends=fn};
}
const h=cookie=>new Headers({cookie:cookie?.split(';')[0]||'','cf-connecting-ip':'192.0.2.20'});
const rejected=(fn,status)=>assert.rejects(fn,e=>e.status===status);
const nonce=()=>new Date().toISOString().replace(/\.\d+Z$/,'Z')+crypto.randomUUID();
function callback(flow,id=sid,n=nonce()){
 const url=new URL(new URL(flow.url).searchParams.get('openid.return_to'));
 for(const [key,value]of Object.entries({ns:OPENID_NS,mode:'id_res',op_endpoint:STEAM_ENDPOINT,claimed_id:'https://steamcommunity.com/openid/id/'+id,identity:'https://steamcommunity.com/openid/id/'+id,return_to:url.href,response_nonce:n,assoc_handle:'test-association',signed:'op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',sig:'signature-from-provider'}))url.searchParams.set('openid.'+key,value);
 return url;
}
async function login(x,id=sid){const flow=await x.service.begin(h(),origin,'login');const result=await x.service.complete(callback(flow,id),h(flow.cookie));return {headers:h(result.cookie),result};}
function member(x,accountId,handle){const id=crypto.randomUUID();x.sql.prepare("INSERT INTO members(id,auth_id,handle,game,profiles,last_seen) VALUES(?,?,?,'bf4','{}',?)").run(id,'reborn:'+accountId,handle,Date.now());return id;}
test('Steam sign-in verifies provider, creates one account, and works without a Web API key',async()=>{
 const x=setup('');assert.equal((await x.service.status(h())).syncConfigured,false);const flow=await x.service.begin(h(),origin,'login');assert.equal(new URL(flow.url).origin,'https://steamcommunity.com');assert.ok(flow.cookie.includes('SameSite=Lax'));assert.ok(flow.cookie.includes('HttpOnly'));
 const r=await x.service.complete(callback(flow),h(flow.cookie)),a=await session(x.db,h(r.cookie));assert.ok(a);assert.ok(r.cookie.includes('SameSite=Strict'));assert.equal(x.sql.prepare('SELECT count(*) n FROM reborn_accounts').get().n,1);
 assert.equal(x.calls[0].url,STEAM_ENDPOINT);assert.equal(new URLSearchParams(x.calls[0].opts.body).get('openid.mode'),'check_authentication');
 await x.accounts.act({action:'logout'},h(r.cookie));const again=await login(x);assert.equal((await session(x.db,again.headers)).id,a.id);assert.equal(x.sql.prepare('SELECT count(*) n FROM reborn_accounts').get().n,1);
});
test('callback needs the browser cookie, is one-use, and rejects expired flows',async()=>{
 const x=setup(),f=await x.service.begin(h(),origin,'login'),url=callback(f);await rejected(()=>x.service.complete(url,h()),400);const result=await x.service.complete(url,h(f.cookie));assert.ok(result.cookie);await rejected(()=>x.service.complete(url,h(f.cookie)),400);
 const expired=await x.service.begin(h(),origin,'login');x.sql.exec('UPDATE steam_flows SET expires=0');await rejected(()=>x.service.complete(callback(expired),h(expired.cookie)),400);
});
test('forged fields, unsigned identity, replayed nonces and failed provider verification fail closed',async()=>{
 const x=setup();for(const edit of [u=>u.searchParams.set('openid.op_endpoint','https://evil.test'),u=>u.searchParams.set('openid.return_to','https://evil.test'),u=>u.searchParams.set('openid.claimed_id','https://evil.test/openid/id/'+sid),u=>u.searchParams.set('openid.signed','return_to,response_nonce'),u=>u.searchParams.append('openid.identity','duplicate'),u=>u.searchParams.set('openid.response_nonce','2000-01-01T00:00:00Zold')]){const f=await x.service.begin(h(),origin,'login'),u=callback(f);edit(u);await assert.rejects(()=>x.service.complete(u,h(f.cookie)));}
 assert.equal(x.calls.length,0);x.provider(async()=>new Response('is_valid:false'));const f=await x.service.begin(h(),origin,'login');await rejected(()=>x.service.complete(callback(f),h(f.cookie)),401);assert.equal(x.sql.prepare('SELECT count(*) n FROM steam_identities').get().n,0);
 x.provider(async()=>new Response('is_valid:true'));const reused=nonce(),one=await x.service.begin(h(),origin,'login');await x.service.complete(callback(one,sid,reused),h(one.cookie));const two=await x.service.begin(h(),origin,'login');await rejected(()=>x.service.complete(callback(two,sid,reused),h(two.cookie)),409);
});
test('linking preserves an existing account and rejects another account claiming the same SteamID',async()=>{
 const x=setup(),registered=await x.accounts.act({action:'register',username:'existing',password:'a secure test passphrase'},h()),headers=h(registered.cookie),before=await session(x.db,headers),m=member(x,before.id,'veteran');
 const f=await x.service.begin(headers,origin,'link'),r=await x.service.complete(callback(f),h(f.cookie));assert.equal((await session(x.db,h(r.cookie))).id,before.id);assert.equal(x.sql.prepare('SELECT id FROM members').get().id,m);assert.equal(await session(x.db,headers),null);
 const outsider=await x.accounts.act({action:'register',username:'outsider',password:'a secure test passphrase'},h()),other=await x.service.begin(h(outsider.cookie),origin,'link');await rejected(()=>x.service.complete(callback(other),h(other.cookie)),409);
 assert.equal(x.sql.prepare('SELECT account_id FROM steam_identities WHERE steam_id=?').get(sid).account_id,before.id);
});
test('revoked sessions cannot finish linking and a linked account cannot be silently replaced',async()=>{
 const x=setup(),r=await x.accounts.act({action:'register',username:'test_link',password:'a secure test passphrase'},h()),headers=h(r.cookie),f=await x.service.begin(headers,origin,'link');
 x.provider(async()=>{await x.accounts.act({action:'logout'},headers);return new Response('is_valid:true');});await rejected(()=>x.service.complete(callback(f),h(f.cookie)),401);assert.equal(x.sql.prepare('SELECT count(*) n FROM steam_identities').get().n,0);
 const first=await login(x);await rejected(()=>x.service.begin(first.headers,origin,'link'),409);await rejected(()=>x.service.begin(first.headers,origin,'login'),409);
});
test('Steam-only accounts require recent Steam sign-in to set a password and cannot disconnect their only login',async()=>{
 const x=setup(),a=await login(x);assert.equal((await x.accounts.status(a.headers)).canSetPassword,true);await rejected(()=>x.service.unlink(a.headers,'anything'),409);
 x.sql.exec('UPDATE reborn_sessions SET steam_verified_at=0');await rejected(()=>x.accounts.act({action:'setPassword',password:'new secure passphrase'},a.headers),401);
 const recent=await login(x),pw=await x.accounts.act({action:'setPassword',password:'new secure passphrase'},recent.headers);assert.equal(pw.body.recoveryCode.length,64);await rejected(()=>x.service.unlink(h(pw.cookie),'wrong'),401);
 const disconnected=await x.service.unlink(h(pw.cookie),'new secure passphrase');assert.ok(await session(x.db,h(disconnected.cookie)));assert.equal(x.sql.prepare('SELECT count(*) n FROM steam_identities').get().n,0);assert.equal(await session(x.db,h(pw.cookie)),null);
});
test('friend discovery uses verified IDs, opt-in and blocks without creating friendships',async()=>{
 const x=setup(),a=await login(x),b=await login(x,sid2),c=await login(x,'76561198000000003');const aa=await session(x.db,a.headers),bb=await session(x.db,b.headers),cc=await session(x.db,c.headers);const ma=member(x,aa.id,'alpha'),mb=member(x,bb.id,'bravo'),mc=member(x,cc.id,'charlie');
 x.friends(async()=>Response.json({friendslist:{friends:[{steamid:sid2},{steamid:sid2},{steamid:'76561198000000003'}]}}));
 await x.service.sync(a.headers);assert.equal((await x.service.status(a.headers)).matches.length,0);await x.service.discover(b.headers,true);await x.service.discover(c.headers,true);
 x.sql.prepare('INSERT INTO blocks(pair,owner,target) VALUES(?,?,?)').run(ma+':'+mc,ma,mc);
 const state=await x.service.status(a.headers);assert.deepEqual(state.matches.map(m=>m.id),[mb]);assert.equal(state.imported.count,2);assert.equal(x.sql.prepare('SELECT count(*) n FROM friendships').get().n,0);assert.equal(JSON.stringify(state).includes('test-server-only-key'),false);
 assert.equal((await x.service.status(b.headers)).matches.length,0);await x.service.clear(a.headers);assert.equal((await x.service.status(a.headers)).imported,null);
});
test('sync always uses the linked owner, throttles concurrent refreshes and clears private lists',async()=>{
 const x=setup(),a=await login(x);x.friends(async(url)=>{assert.equal(new URL(url).searchParams.get('steamid'),sid);return Response.json({friendslist:{friends:[{steamid:sid2}]}});});await x.service.sync(a.headers);await rejected(()=>x.service.sync(a.headers),429);
 x.sql.exec('UPDATE steam_imports SET attempted_at=0');x.friends(async()=>new Response('',{status:401}));await x.service.sync(a.headers);const state=await x.service.status(a.headers);assert.equal(state.imported.status,'private');assert.equal(state.imported.count,0);
});
test('missing API configuration, malformed data and transport failures never become successful imports',async()=>{
 const x=setup(''),a=await login(x);await rejected(()=>x.service.sync(a.headers),503);assert.equal(x.calls.filter(c=>c.url!==STEAM_ENDPOINT).length,0);
 const y=setup(),b=await login(y);y.friends(async()=>Response.json({friendslist:{friends:[{steamid:123}]}}));await rejected(()=>y.service.sync(b.headers),503);assert.equal((await y.service.status(b.headers)).imported.status,'unavailable');
 y.sql.exec('UPDATE steam_imports SET attempted_at=0');y.friends(async()=>{throw new Error('Do not leak URL key');});await rejected(()=>y.service.sync(b.headers),503);assert.equal((await y.service.status(b.headers)).imported.status,'unavailable');
});

test('Steam verification and contact requests reject redirects and keep credentials at the configured endpoint',async()=>{
 const x=setup();x.provider(async(url,options)=>{assert.equal(url,STEAM_ENDPOINT);assert.equal(options.redirect,'manual');return new Response('is_valid:true',{status:302,headers:{Location:'https://untrusted.example/verify'}});});
 const flow=await x.service.begin(h(),origin,'login');await rejected(()=>x.service.complete(callback(flow),h(flow.cookie)),401);assert.equal(x.sql.prepare('SELECT count(*) n FROM steam_identities').get().n,0);
 const y=setup(),a=await login(y);y.friends(async(url,options)=>{assert.equal(new URL(url).hostname,'api.steampowered.com');assert.equal(options.redirect,'manual');return Response.json({friendslist:{friends:[{steamid:sid2}]}},{status:307,headers:{Location:'https://untrusted.example/contacts'}});});
 await rejected(()=>y.service.sync(a.headers),503);assert.equal((await y.service.status(a.headers)).imported.status,'unavailable');assert.equal((await y.service.status(a.headers)).imported.count,0);
});

test('clear or disconnect during a running sync cannot restore the imported list',async()=>{
 const x=setup(),a=await login(x);let release,entered;const started=new Promise(r=>entered=r),waiting=new Promise(r=>release=r);x.friends(async()=>{entered();await waiting;return Response.json({friendslist:{friends:[{steamid:sid2}]}});});
 const sync=x.service.sync(a.headers);await started;await x.service.clear(a.headers);release();await sync;assert.equal((await x.service.status(a.headers)).imported,null);
});

const {steamAccount}=await import(compile('battlelog/steam/handler.ts','handler',{
 "import { env } from 'cloudflare:workers';":"const env=new Proxy({}, {get:(_t,key)=>globalThis.__steamTestEnv[key]});",
 "'../auth/service'":"'./auth.mjs'","'./service'":"'./steam.mjs'"
}));
test('HTTP endpoint enforces CSRF, keeps secrets private, and returns separate secure cookies',async()=>{
 const x=setup();globalThis.__steamTestEnv={DB:x.db,STEAM_WEB_API_KEY:'server-key-never-in-client'};
 const bad=await steamAccount(new Request(origin+'/api/steam',{method:'POST',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:JSON.stringify({action:'begin',mode:'login'})}));assert.equal(bad.status,403);
 const read=await steamAccount(new Request(origin+'/api/steam'));assert.equal(read.headers.get('Cache-Control'),'private, no-store');assert.equal((await read.text()).includes('server-key-never-in-client'),false);
 const begin=await steamAccount(new Request(origin+'/api/steam',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'begin',mode:'login'})}));
 const flow=await begin.json();flow.cookie=begin.headers.get('set-cookie');const realFetch=globalThis.fetch;
 try{globalThis.fetch=async()=>new Response('is_valid:true');const response=await steamAccount(new Request(callback(flow),{headers:h(flow.cookie)}));assert.equal(response.status,303);assert.equal(response.headers.get('Location'),origin+'/bf4/connections?steam=signed_in');const values=response.headers.getSetCookie();assert.equal(values.length,2);assert.ok(values.some(c=>c.startsWith(COOKIE+'=')&&c.includes('SameSite=Strict')));assert.ok(values.some(c=>c.startsWith(FLOW_COOKIE+'=')&&c.includes('Max-Age=0')));}
 finally{globalThis.fetch=realFetch;delete globalThis.__steamTestEnv;}
});
