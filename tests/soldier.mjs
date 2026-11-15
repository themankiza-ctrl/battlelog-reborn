import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

const temporary = mkdtempSync(new URL('./.soldier-', import.meta.url));
after(() => rmSync(temporary,{recursive:true,force:true}));
function compile(source, name, replacements={}) {
  let text=readFileSync(new URL('../'+source,import.meta.url),'utf8');
  for(const [from,to] of Object.entries(replacements))text=text.replaceAll(from,to);
  const file=join(temporary,name+'.mjs');
  writeFileSync(file,transpileModule(text,{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText);
  return pathToFileURL(file).href;
}
const schema=await import(compile('battlelog/api/database/schema.ts','schema'));
const {soldierStandings,rankingOrder,rankingWhere}=await import(compile('battlelog/api/lib/rankings.ts','rankings',{'"../database/schema"':'"./schema.mjs"'}));
const ranks=await import(compile('battlelog/web/lib/ranks.ts','ranks'));
const {rankJourney,nextMilestone}=await import(compile('battlelog/web/lib/soldier.ts','soldier',{'"./ranks"':'"./ranks.mjs"'}));
function setup() {
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../drizzle/0000_abandoned_carmella_unuscione.sql',import.meta.url),'utf8'));
  const db=drizzle(async(query,params,method)=>{
    const statement=sql.prepare(query);
    if(method==='run'){statement.run(...params);return {rows:[]};}
    const rows=statement.all(...params).map(Object.values);
    return {rows:method==='get'?rows[0]:rows};
  });
  const add=(id,values={})=>{
    const row={id:`bf4:pc:${id}`,game:'bf4',platform:'pc',persona_id:id,name:id,score:1000,kills:500,kd:1,spm:100,full:1,updated_at:1,...values};
    sql.prepare(`insert into soldiers (${Object.keys(row).join(',')}) values (${Object.keys(row).map(()=>'?').join(',')})`).run(...Object.values(row));
  };
  return {db,sql,add};
}
test('standing matches leaderboard order and page offset, including ties',async()=>{
  const {db,sql,add}=setup();
  for(let i=0;i<53;i++)add(`soldier-${String(i).padStart(3,'0')}`,{score:2000});
  add('target',{score:1000});
  add('same-score',{score:1000});
  add('lower',{score:10});
  const result=await soldierStandings(db,'bf4','target');
  const score=result.metrics.find(m=>m.metric==='score');
  assert.equal(score.position,55);assert.equal(score.offset,50);assert.equal(score.total,56);
  const rows=await db.select().from(schema.soldiers).where(rankingWhere('bf4','score')).orderBy(...rankingOrder('score')).limit(50).offset(score.offset);
  assert.equal(rows[score.position-score.offset-1].personaId,'target');
  sql.close();
});
test('500-kill eligibility, null stats and game/platform isolation',async()=>{
  const {db,sql,add}=setup();
  add('target',{kills:499,score:null});
  add('valid',{score:9000});
  add('other-game',{game:'bf1',score:99999});
  add('other-platform',{platform:'ps4',score:99999});
  add('sighting',{full:0,score:99999,kd:10});
  let result=await soldierStandings(db,'bf4','target');
  assert.equal(result.metrics.find(m=>m.metric==='kd').reason,'minimum-kills');
  assert.equal(result.metrics.find(m=>m.metric==='score').position,null);
  assert.equal(result.metrics.find(m=>m.metric==='kills').total,2);
  sql.prepare('update soldiers set kills=500 where persona_id=?').run('target');
  result=await soldierStandings(db,'bf4','target');
  assert.equal(result.metrics.find(m=>m.metric==='kd').total,2);
  assert.equal(result.metrics.find(m=>m.metric==='kd').position,1);
  const absent=await soldierStandings(db,'bf4','missing');
  assert.ok(absent.metrics.every(m=>m.position===null&&m.reason==='not-indexed'));
  sql.close();
});
test('duplicate names use a unique stable tie-breaker',async()=>{
  const {db,sql,add}=setup();add('a',{name:'Same'});add('b',{name:'Same'});
  assert.equal((await soldierStandings(db,'bf4','b')).metrics[0].position,2);sql.close();
});
const profile={game:'bf4',rank:140,score:ranks.BF4_CAP_SCORE,spm:100,rankProgress:null};
test('official cap progresses toward first Reborn rank, then resets accurately',()=>{
  const cap=rankJourney(profile);assert.equal(cap.remaining,300000);assert.equal(cap.progress,0);assert.equal(cap.estimatedHours,50);
  const halfway=rankJourney({...profile,score:ranks.BF4_CAP_SCORE+150000});assert.equal(halfway.progress,.5);
  const first=rankJourney({...profile,score:ranks.BF4_CAP_SCORE+300000});assert.equal(first.reborn.rank,141);assert.equal(first.remaining,315000);assert.equal(first.progress,0);
});
test('prestige star boundaries, missing data and zero SPM are safe',()=>{
  const prestige=rankJourney({...profile,score:ranks.MAX_REBORN_SCORE+ranks.PRESTIGE_STEP});assert.equal(prestige.reborn.stars,1);assert.equal(prestige.target,'Immortal star 2');assert.equal(prestige.progress,0);
  assert.equal(rankJourney({...profile,score:null}).progress,null);
  assert.equal(rankJourney({...profile,spm:0}).estimatedHours,null);
  assert.equal(rankJourney({...profile,game:'bf6',rank:null,score:99999999}).progress,null);
  assert.equal(rankJourney({...profile,game:'bf1',rank:12,rankProgress:{current:200,needed:100}}).progress,1);
  assert.equal(rankJourney({...profile,game:'bf1',rankProgress:{current:1,needed:0}}).progress,null);
  assert.equal(nextMilestone(5000,[1000,5000]),10000);
});
