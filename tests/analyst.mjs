import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, unlinkSync, readdirSync } from 'node:fs';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { test } from 'node:test';
import assert from 'node:assert/strict';
async function load(name){const source=new URL(`../battlelog/analyst/${name}.ts`,import.meta.url),dest=new URL(`../battlelog/analyst/.test-${name}.mjs`,import.meta.url);writeFileSync(dest,transpileModule(readFileSync(source,'utf8'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText);try{return await import(dest.href);}finally{unlinkSync(dest);}}
const {Analyst,toReading}=await load('service'),{counterChange,weaponChanges,sessionReport,coachAnswer}=await load('analysis');
const {modelStatus,askModel}=await load('model');
function setup(){const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const db={prepare(query){return{bind(...args){return{async first(){return sql.prepare(query).get(...args)||null;},async all(){return{results:sql.prepare(query).all(...args)};},async run(){return{meta:{changes:Number(sql.prepare(query).run(...args).changes)}};}};} };},async batch(statements){sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 let now=Date.UTC(2026,0,1),profile={game:'bf4',personaId:'123',name:'soldier',source:['Battlelog'],availability:{kills:true,deaths:true},kills:100,deaths:50,kd:2,kpm:1,spm:300,score:10000,secondsPlayed:6000,weapons:[{name:'M416',type:'Assault',kills:60,killsKnown:true,kpm:1.2,accuracy:20,headshots:15,seconds:1000}]};
 return {sql,db,profile,clock:()=>now,advance:ms=>now+=ms,A:new Analyst(db,'alice',async()=>structuredClone(profile),()=>now),B:new Analyst(db,'bob',async()=>structuredClone(profile),()=>now)};}

test('missing counts stay unknown, and malformed identities are rejected',()=>{const x=setup();delete x.profile.availability;delete x.profile.weapons[0].killsKnown;const p=toReading(x.profile);assert.equal(p.kills,null);assert.equal(p.weapons[0].kills,null);x.profile.personaId='undefined';assert.throws(()=>toReading(x.profile));});
test('tracking is opt-in, owner scoped, daily snapshots and sessions persist then delete',async()=>{const x=setup();assert.equal((await x.A.list()).length,0);const t=await x.A.track('bf4','soldier');assert.equal((await x.A.read(t.id)).snapshots.length,1);await assert.rejects(()=>x.B.read(t.id),e=>e.status===404);await assert.rejects(()=>x.B.remove(t.id),e=>e.status===404);
 await x.A.start(t.id);await assert.rejects(()=>x.A.start(t.id),e=>e.status===409);x.profile.kills=140;x.profile.deaths=65;x.profile.weapons[0].kills=90;x.advance(86400000);await x.A.end(t.id);const data=await x.A.read(t.id);assert.equal(data.snapshots.length,2);assert.equal(sessionReport(data.sessions[0].start,data.sessions[0].end).kills,40);assert.equal(weaponChanges(data.sessions[0].start,data.sessions[0].end)[0].kills,30);
 await x.A.remove(t.id);assert.equal((await x.A.list()).length,0);assert.equal(x.sql.prepare('SELECT count(*) n FROM analyst_sessions').get().n,0);assert.equal(x.sql.prepare('SELECT count(*) n FROM analyst_snapshots').get().n,0);});
test('changed identity, reset or absent counters never produce fabricated deltas',async()=>{const x=setup();const t=await x.A.track('bf4','soldier');x.profile.personaId='999';await assert.rejects(()=>x.A.refresh(t.id),e=>e.status===409);assert.equal((await x.A.read(t.id)).snapshots.length,1);assert.equal(counterChange(100,50),null);assert.equal(counterChange(null,50),null);const a=toReading(x.profile),b={...a,personaId:'other'};assert.equal(sessionReport(a,b),null);assert.match(coachAnswer('progress',a,null),/previous/i);});
test('deletion while an upstream request is in flight cannot recreate private history',async()=>{const x=setup();const t=await x.A.track('bf4','soldier');let release;const gate=new Promise(r=>release=r);const delayed=new Analyst({prepare(q){return{bind(...args){return{async first(){return x.sql.prepare(q).get(...args)||null;},async all(){return{results:x.sql.prepare(q).all(...args)};},async run(){return{meta:{changes:Number(x.sql.prepare(q).run(...args).changes)}};}};} };},async batch(stmts){x.sql.exec('BEGIN');try{for(const s of stmts)await s.run();x.sql.exec('COMMIT');}catch(e){x.sql.exec('ROLLBACK');throw e;}}},'alice',async()=>{await gate;return x.profile;});const pending=delayed.refresh(t.id);await new Promise(r=>setImmediate(r));await x.A.remove(t.id);release();await assert.rejects(pending,e=>e.status===409);assert.equal(x.sql.prepare('SELECT count(*) n FROM analyst_snapshots').get().n,0);});
test('squad challenges require group membership and explicit opt-in, and aggregate only valid changes',async()=>{
 const base=new URL('../battlelog/analyst/',import.meta.url),service=new URL('.test-service.mjs',base),module=new URL('.test-challenges.mjs',base);
 const transpile=file=>transpileModule(readFileSync(new URL(file,base),'utf8'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;
 writeFileSync(service,transpile('service.ts'));writeFileSync(module,transpile('challenges.ts').replace("from './service'","from './.test-service.mjs'"));
 let Challenges;try{({Challenges}=await import(module.href));}finally{unlinkSync(service);unlinkSync(module);}
 const x=setup();x.sql.prepare("INSERT INTO community_groups(id,owner,game,name,description,created) VALUES('group','alice','bf4','Test','',0)").run();x.sql.prepare("INSERT INTO community_group_members(id,group_id,member_id,joined) VALUES('a','group','alice',0)").run();
 const A=new Challenges(x.db,'alice',x.A,x.clock),B=new Challenges(x.db,'bob',x.B,x.clock);const tracked=await x.A.track('bf4','soldier');const c=await A.create('group','M416','Assault',1000,7);
 await assert.rejects(()=>B.list('group'),e=>e.status===404);assert.equal((await A.list('group'))[0].participants,0);await A.join(c.id,tracked.id);assert.equal((await A.list('group'))[0].joined,true);
 x.profile.weapons[0].kills=70;x.advance(1000);await x.A.refresh(tracked.id);let view=(await A.list('group'))[0];assert.equal(view.progress,10);assert.equal(view.participants,1);
 x.profile.weapons[0].kills=10;x.advance(1000);await x.A.refresh(tracked.id);view=(await A.list('group'))[0];assert.equal(view.progress,null);
 x.profile.weapons[0].kills=85;x.advance(1000);await x.A.refresh(tracked.id);assert.equal((await A.list('group'))[0].progress,25);
 x.advance(8*86400000);x.profile.weapons[0].kills=200;await x.A.refresh(tracked.id);assert.equal((await A.list('group'))[0].progress,25,'an expired challenge keeps the last contribution received before its deadline');
 await A.leave(c.id);assert.equal((await A.list('group'))[0].participants,0);await A.remove(c.id);assert.equal((await A.list('group')).length,0);
});

test('optional model is disabled until configured, and only local HTTP or HTTPS destinations are allowed',()=>{
 assert.equal(modelStatus({}).configured,false);assert.equal(modelStatus({url:'http://remote.example/v1/chat/completions',model:'local'}).configured,false);
 assert.equal(modelStatus({url:'https://user:pass@example.test/v1',model:'model'}).configured,false);
 assert.equal(modelStatus({url:'https://example.test/v1?key=private',model:'model'}).configured,false);
 assert.deepEqual(modelStatus({url:'http://127.0.0.1:1234/v1/chat/completions',model:'local'}),{configured:true,destination:'127.0.0.1:1234'});
});
test('model receives only the selected owned statistics and question, caps weapons and never exposes its token',async()=>{
 const current=toReading(setup().profile);current.weapons=Array.from({length:30},(_,i)=>({...current.weapons[0],name:'Weapon '+i}));
 const config={url:'https://configured.example/v1/chat/completions',model:'local-model',token:'fixture-only'};
 const answer=await askModel(config,'Which weapon?',current,null,async(url,options)=>{
  assert.equal(url,config.url);assert.equal(options.redirect,'manual');assert.equal(options.headers.Authorization,'Bearer fixture-only');assert.ok(options.signal);
  const body=JSON.parse(options.body),payload=JSON.parse(body.messages[1].content);assert.equal(payload.current.weapons.length,20);assert.equal(payload.current.personaId,undefined);assert.equal(payload.question,'Which weapon?');assert.equal(options.body.includes(config.token),false);
  return Response.json({choices:[{message:{content:'  Based on the supplied data.  '}}]});
 });assert.equal(answer,'Based on the supplied data.');
});
test('model rejects malformed, oversized and failing responses with a safe error',async()=>{
 const cfg={url:'https://configured.example/v1/chat/completions',model:'model'},current=toReading(setup().profile);
 for(const response of [Response.json({error:'secret provider error'},{status:500}),Response.json({choices:[]}),new Response('x'.repeat(65537))])await assert.rejects(()=>askModel(cfg,'test',current,null,async()=>response),/Model service unavailable or returned an invalid response/);
 await assert.rejects(()=>askModel({},'test',current,null),/not configured/);
});
