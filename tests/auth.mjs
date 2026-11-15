import { DatabaseSync } from 'node:sqlite';
import { readFileSync,writeFileSync,unlinkSync,readdirSync } from 'node:fs';
import { transpileModule,ModuleKind,ScriptTarget } from 'typescript';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const compiled=new URL('../battlelog/auth/.test-service.mjs',import.meta.url);
writeFileSync(compiled,transpileModule(readFileSync(new URL('../battlelog/auth/service.ts',import.meta.url),'utf8'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText);
const {Accounts,identity,session,COOKIE,digest}=await import(compiled.href);unlinkSync(compiled);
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
 return {sql,db,accounts:new Accounts(db)};
}
const password='Unique test passphrase 123!';
const input=(username='tester')=>({action:'register',username,password});
const cookies=r=>new Headers({cookie:r.cookie.split(';')[0],'cf-connecting-ip':'192.0.2.1'});
const rejected=(fn,status)=>assert.rejects(fn,e=>e.status===status);
test('registration hashes credentials and issues secure random server session',async()=>{const x=setup(),r=await x.accounts.act(input(),new Headers()),h=cookies(r),a=await session(x.db,h);assert.ok(a.id);assert.equal(a.username,'tester');for(const flag of ['HttpOnly','Secure','SameSite=Strict','Path=/'])assert.ok(r.cookie.includes(flag));assert.equal(r.body.recoveryCode.length,64);const stored=x.sql.prepare('SELECT * FROM reborn_accounts').get();assert.notEqual(stored.password,password);assert.notEqual(stored.recovery,r.body.recoveryCode);assert.equal(stored.recovery,digest(r.body.recoveryCode));assert.equal(await identity(x.db,h),'reborn:'+a.id);assert.equal(await identity(x.db,new Headers({'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'})),null);assert.equal(await identity(x.db,new Headers({cookie:COOKIE+'='+'a'.repeat(64)})),null);});
test('login rejects wrong password and rotates the current browser session',async()=>{const x=setup(),r=await x.accounts.act(input(),new Headers()),old=cookies(r);await rejected(()=>x.accounts.act({action:'login',username:'tester',password:'wrong'},old),401);const login=await x.accounts.act({action:'login',username:'TESTER',password},old);assert.equal(await session(x.db,old),null);assert.ok(await session(x.db,cookies(login)));await x.accounts.act({action:'logout'},cookies(login));assert.equal(await session(x.db,cookies(login)),null);});
test('expired sessions fail closed',async()=>{const x=setup(),r=await x.accounts.act(input(),new Headers());x.sql.exec('UPDATE reborn_sessions SET expires=0');assert.equal(await session(x.db,cookies(r)),null);});
test('recovery code is single use and revokes all old sessions',async()=>{const x=setup(),r=await x.accounts.act(input(),new Headers()),login=await x.accounts.act({action:'login',username:'tester',password},new Headers());await rejected(()=>x.accounts.act({action:'recover',username:'tester',password,code:'0'.repeat(64)},new Headers()),401);const recovered=await x.accounts.act({action:'recover',username:'tester',password:'new passphrase 456!',code:r.body.recoveryCode},new Headers());assert.notEqual(recovered.body.recoveryCode,r.body.recoveryCode);assert.equal(await session(x.db,cookies(r)),null);assert.equal(await session(x.db,cookies(login)),null);assert.ok(await session(x.db,cookies(recovered)));await rejected(()=>x.accounts.act({action:'recover',username:'tester',password,code:r.body.recoveryCode},new Headers()),401);});
test('password change requires current password and revokes other devices',async()=>{const x=setup(),r=await x.accounts.act(input(),new Headers()),other=await x.accounts.act({action:'login',username:'tester',password},new Headers());await rejected(()=>x.accounts.act({action:'changePassword',current:'incorrect',password},cookies(r)),401);const changed=await x.accounts.act({action:'changePassword',current:password,password:'another unique passphrase'},cookies(r));assert.equal(await session(x.db,cookies(other)),null);assert.ok(await session(x.db,cookies(changed)));});
test('registration uniqueness and credential input validation',async()=>{const x=setup();await x.accounts.act(input(),new Headers());await rejected(()=>x.accounts.act(input('TESTER'),new Headers()),409);await assert.rejects(()=>x.accounts.act({...input('short'),password:'short'},new Headers()));await assert.rejects(()=>x.accounts.act(input('not valid name'),new Headers()));});
test('migration preserves member identity and requires verified existing owner',async()=>{const x=setup();x.sql.prepare('INSERT INTO members(id,auth_id,handle,game,profiles,last_seen) VALUES(?,?,?,?,?,?)').run('member-old','legacy-owner','veteran','bf4','{}',Date.now());await rejected(()=>x.accounts.act({...input('outsider'),migrate:true},new Headers()),403);const h=new Headers({'oai-authenticated-user-id':'legacy-owner','oai-authenticated-user-email':'owner@example.test'});const r=await x.accounts.act({...input(),migrate:true},h);const auth=await identity(x.db,cookies(r));const member=x.sql.prepare('SELECT * FROM members WHERE id=?').get('member-old');assert.equal(member.auth_id,auth);assert.equal(member.handle,'veteran');assert.equal((await x.accounts.status(h)).migrationHandle,null);});
test('login attempt limits cannot be bypassed by rotating IP for same account',async()=>{const x=setup();for(let i=0;i<10;i++)await x.accounts.limit('username:victim',10);await rejected(()=>x.accounts.limit('username:victim',10),429);});
