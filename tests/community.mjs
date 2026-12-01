import { DatabaseSync } from 'node:sqlite';
import { readFileSync,writeFileSync,unlinkSync,readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const compiled=new URL('../battlelog/social/.test-service.mjs',import.meta.url);
const { outputFiles } = await build({
  entryPoints:[fileURLToPath(new URL('../battlelog/social/service.ts',import.meta.url))],
  bundle:true, packages:'external', platform:'node', format:'esm', write:false,
});
writeFileSync(compiled,outputFiles[0].text);
const {Community}=await import(compiled.href);unlinkSync(compiled);
function setup(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON');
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
 return {sql,A:new Community(db,'auth-a'),B:new Community(db,'auth-b'),C:new Community(db,'auth-c')};
}
const profile=(handle,game='bf4')=>({action:'profile',handle,game,profiles:{bf4:'',bf1:'',bf6:''}});
async function players(){const x=setup();for(const [who,handle,game]of [[x.A,'alice','bf4'],[x.B,'bob','bf1'],[x.C,'eve','bf6']])await who.mutate(profile(handle,game));return {...x,a:(await x.A.me()).id,b:(await x.B.me()).id,c:(await x.C.me()).id};}
const url=(q='')=>new URL('https://test.invalid/api/community'+q);
async function friends(x){await x.A.mutate({action:'request',target:x.b});await x.B.mutate({action:'accept',target:x.a});}
const rejected=(fn,status)=>assert.rejects(fn,e=>e.status===status);
test('onboarding and public projection do not expose auth IDs or emails',async()=>{const x=setup();assert.equal((await x.A.read(url())).me,null);await x.A.mutate({...profile('Alice'),authId:'auth-b'});const s=await x.A.read(url());assert.equal(s.me.handle,'alice');assert.equal(s.me.authId,undefined);assert.equal(await x.B.me(false),null);await rejected(()=>x.B.mutate(profile('alice')),409);});
test('mutual friendship required; only recipient can accept',async()=>{const x=await players();await x.A.mutate({action:'request',target:x.b});await rejected(()=>x.A.mutate({action:'accept',target:x.b}),409);await rejected(()=>x.A.mutate({action:'send',target:x.b,body:'no',nonce:crypto.randomUUID()}),403);await rejected(()=>x.C.mutate({action:'accept',target:x.a}),409);await x.B.mutate({action:'accept',target:x.a});assert.equal((await x.A.read(url())).friends[0].game,'bf1');});
test('messages persist, bind sender, deduplicate retries, and deny outsider reads',async()=>{const x=await players();await friends(x);const message={action:'send',target:x.b,body:'Hello BF1',nonce:crypto.randomUUID(),sender:x.c};const sent=await x.A.mutate(message);await x.A.mutate(message);const chat=await x.B.read(url('?target='+x.a));assert.equal(chat.messages.length,1);assert.equal(chat.messages[0].sender,x.a);assert.equal(chat.messages[0].body,'Hello BF1');await rejected(()=>x.C.read(url('?target='+x.a)),403);assert.equal((await x.B.read(url())).friends[0].unread,1);await x.B.mutate({action:'read',target:x.a,seq:sent.seq});assert.equal((await x.B.read(url())).friends[0].unread,0);});
test('blocking stops messages in both directions and requires fresh friendship after unblock',async()=>{const x=await players();await friends(x);await x.B.mutate({action:'block',target:x.a});for(const [who,target]of [[x.A,x.b],[x.B,x.a]]){await rejected(()=>who.mutate({action:'send',target,body:'blocked',nonce:crypto.randomUUID()}),403);await rejected(()=>who.read(url('?target='+target)),403);}assert.equal((await x.A.read(url('?q=bob'))).results.length,0);await x.A.mutate({action:'unblock',target:x.b});await rejected(()=>x.A.mutate({action:'request',target:x.b}),403);await x.B.mutate({action:'unblock',target:x.a});await rejected(()=>x.A.mutate({action:'send',target:x.b,body:'still not friends',nonce:crypto.randomUUID()}),403);});
test('pagination gives ordered, non-overlapping bounded history',async()=>{const x=await players();await friends(x);for(let i=0;i<55;i++)await x.A.mutate({action:'send',target:x.b,body:String(i),nonce:crypto.randomUUID()});const latest=await x.B.read(url('?target='+x.a));assert.equal(latest.messages.length,50);assert.equal(latest.hasMore,true);const old=await x.B.read(url('?target='+x.a+'&before='+latest.messages[0].seq));assert.equal(old.messages.length,5);assert.equal(old.messages[0].body,'0');assert.equal(latest.messages.at(-1).body,'54');});
test('remove only affects the authenticated participant and disables chat',async()=>{const x=await players();await friends(x);await x.C.mutate({action:'remove',target:x.a});assert.equal((await x.A.read(url())).friends.length,1);await x.A.mutate({action:'remove',target:x.b});await rejected(()=>x.B.read(url('?target='+x.a)),403);});
test('input validation rejects empty/oversized messages and self requests',async()=>{const x=await players();await friends(x);for(const body of ['   ','x'.repeat(2001)])await assert.rejects(()=>x.A.mutate({action:'send',target:x.b,body,nonce:crypto.randomUUID()}));await rejected(()=>x.A.mutate({action:'request',target:x.a}),400);});
test('rate limit persists per account',async()=>{const x=await players();for(let i=0;i<89;i++)await x.A.mutate({action:'heartbeat',game:'bf4'});await rejected(()=>x.A.mutate({action:'heartbeat',game:'bf4'}),429);await x.B.mutate({action:'heartbeat',game:'bf1'});});
test('groups are game scoped, members can join/leave, and only owners can delete',async()=>{
 const x=await players();const group=await x.A.mutate({action:'group-create',game:'bf4',name:'Veterans',description:'Play together'});
 let hub=await x.B.read(url('?hub=1&game=bf4'));assert.equal(hub.groups.length,1);assert.equal(hub.groups[0].memberCount,1);assert.equal(hub.groups[0].joined,0);
 assert.equal((await x.B.read(url('?hub=1&game=bf6'))).groups.length,0);
 await x.B.mutate({action:'group-join',target:group.id});await x.B.mutate({action:'group-join',target:group.id});
 hub=await x.B.read(url('?hub=1&game=bf4'));assert.equal(hub.groups[0].memberCount,2);assert.equal(hub.groups[0].joined,1);
 await rejected(()=>x.B.mutate({action:'group-delete',target:group.id}),403);
 await x.B.mutate({action:'group-leave',target:group.id});await rejected(()=>x.A.mutate({action:'group-leave',target:group.id}),409);
 await x.A.mutate({action:'group-delete',target:group.id});assert.equal((await x.B.read(url('?hub=1&game=bf4'))).groups.length,0);
 assert.equal(x.sql.prepare('SELECT count(*) n FROM community_group_members').get().n,0);
});
test('events validate time, deduplicate RSVPs and are deleted by their owner',async()=>{
 const x=await players();const starts=Date.now()+86400000;
 await rejected(()=>x.A.mutate({action:'event-create',game:'bf6',title:'Past',description:'',starts:Date.now()-1000}),400);
 const event=await x.A.mutate({action:'event-create',game:'bf6',title:'Squad night',description:'Meet up',starts});
 await x.B.mutate({action:'event-join',target:event.id});await x.B.mutate({action:'event-join',target:event.id});
 let hub=await x.B.read(url('?hub=1&game=bf6'));assert.equal(hub.events[0].attending,1);assert.equal(hub.events[0].joined,1);
 await rejected(()=>x.C.mutate({action:'event-delete',target:event.id}),403);
 await x.B.mutate({action:'event-leave',target:event.id});await x.A.mutate({action:'event-delete',target:event.id});
 hub=await x.B.read(url('?hub=1&game=bf6'));assert.equal(hub.events.length,0);
});
test('blocking hides a creator and prevents joining their groups or events',async()=>{
 const x=await players();const group=await x.A.mutate({action:'group-create',game:'bf4',name:'Squad',description:''});
 const event=await x.A.mutate({action:'event-create',game:'bf4',title:'Event',description:'',starts:Date.now()+86400000});
 await x.B.mutate({action:'block',target:x.a});
 const hub=await x.B.read(url('?hub=1&game=bf4'));assert.equal(hub.groups.length,0);assert.equal(hub.events.length,0);
 await rejected(()=>x.B.mutate({action:'group-join',target:group.id}),403);await rejected(()=>x.B.mutate({action:'event-join',target:event.id}),403);
});
test('group roster is private to members and respects blocks',async()=>{
 const x=await players();const group=await x.A.mutate({action:'group-create',game:'bf4',name:'Squad',description:''});
 let page=await x.B.read(url('?group='+group.id));assert.equal(page.group.joined,0);assert.deepEqual(page.roster,[]);
 await x.B.mutate({action:'group-join',target:group.id});await x.C.mutate({action:'group-join',target:group.id});
 page=await x.B.read(url('?group='+group.id));assert.equal(page.roster.length,3);assert.equal(page.roster.some(m=>m.authId),false);
 await x.B.mutate({action:'block',target:x.c});page=await x.B.read(url('?group='+group.id));assert.equal(page.roster.some(m=>m.id===x.c),false);
});
test('theme settings are per account and validate values',async()=>{
 const x=await players();assert.equal((await x.A.read(url('?preferences=1'))).preferences,null);
 await x.A.mutate({action:'save-preferences',theme:'midnight',performance:true,dim:70});
 const p=(await x.A.read(url('?preferences=1'))).preferences;assert.equal(p.theme,'midnight');assert.equal(p.performance,1);assert.equal(p.dim,70);
 assert.equal((await x.B.read(url('?preferences=1'))).preferences,null);
 await assert.rejects(()=>x.A.mutate({action:'save-preferences',theme:'<script>',performance:true,dim:70}));
 await assert.rejects(()=>x.A.mutate({action:'save-preferences',theme:'default',performance:false,dim:500}));
});

test('Squad Night shares exact server choices and preserves existing event visibility and RSVPs', async () => {
  const { A, B, C } = await players();
  const group = await A.mutate({ action:'group-create', game:'bf4', name:'Warsaw squad', description:'' });
  const serverId = crypto.randomUUID();
  const backupId = crypto.randomUUID();
  const body = {
    action:'event-create', game:'bf4', title:'Squad Night', description:'Meet at the squad channel',
    starts:Date.now() + 86400000, groupId:group.id,
    primaryServer: { game:'bf4', name:'Primary', url:`https://battlelog.battlefield.com/bf4/servers/show/pc/${serverId}/my-server/?ref=old` },
    backupServer: { game:'bf4', name:'Backup', url:`https://battlelog.battlefield.com/bf4/servers/show/pc/${backupId}/` },
  };
  await rejected(() => C.mutate(body), 403);
  await assert.rejects(() => A.mutate({ ...body, primaryServer:{ ...body.primaryServer, url:'https://example.test/' } }));
  await rejected(() => A.mutate({ ...body, game:'bf6' }), 400);
  await rejected(() => A.mutate({ ...body, backupServer:body.primaryServer }), 400);

  const { id } = await A.mutate(body);
  const link = url('?event=' + id);
  const { event } = await B.read(link);
  assert.equal(event.groupName, 'Warsaw squad');
  assert.deepEqual(event.primaryServer, { game:'bf4', name:'Primary', serverId });
  assert.equal(event.backupServer.serverId, backupId);
  assert.equal((await B.read(url('?group=' + group.id))).events[0].id, id);
  await B.mutate({ action:'event-join', target:id });
  assert.equal((await B.read(link)).event.joined, 1);
  await A.mutate({ action:'group-delete', target:group.id });
  assert.equal((await B.read(link)).event.groupId, null);
  await B.mutate({ action:'block', target:event.owner });
  await rejected(() => B.read(link), 404);

  const portal = await A.mutate({
    action:'event-create', game:'bf6', title:'Portal night', description:'', starts:Date.now()+86400000,
    primaryServer:{ game:'bf6', name:'My Portal', experienceCode:'ABC123', joinCode:'AB12' },
  });
  assert.deepEqual((await C.read(url('?event=' + portal.id))).event.primaryServer, {
    game:'bf6', name:'My Portal', experienceCode:'ABC123', joinCode:'AB12',
  });
});
