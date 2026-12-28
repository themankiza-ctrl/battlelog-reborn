import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { call } from '@orpc/server';

const root=fileURLToPath(new URL('../',import.meta.url));
const temporary=mkdtempSync(new URL('./.player-routes-',import.meta.url));
after(()=>rmSync(temporary,{recursive:true,force:true}));
const compiled=new Map();
function compile(file){
  file=resolve(file);if(compiled.has(file))return compiled.get(file);
  const output=join(temporary,relative(root,file).replace(/\.tsx?$/,'.mjs'));compiled.set(file,output);
  let source=readFileSync(file,'utf8');
  if(file.endsWith('/routes/players.ts'))source=source
    
    .replace('import { base } from "../__core/app";','import { os } from "@orpc/server"; const base=os;')
    .replace('import { upsertSoldier } from "../lib/soldiers";','async function upsertSoldier() {}');
  source=transpileModule(source,{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;
  source=source.replace(/(\b(?:from|import)\s*\(?\s*)(['"])(\.[^'"]+)\2/g,(all,before,quote,specifier)=>{
    const p=resolve(dirname(file),specifier),dependency=[p,p+'.ts',p+'.tsx'].find(v=>existsSync(v)&&/\.tsx?$/.test(v));
    if(!dependency)return all;let target=relative(dirname(output),compile(dependency)).replaceAll('\\','/');if(!target.startsWith('.'))target='./'+target;
    return before+quote+target+quote;
  });
  mkdirSync(dirname(output),{recursive:true});writeFileSync(output,source);return output;
}
const moduleURL=pathToFileURL(compile(join(root,'battlelog/api/routes/players.ts'))).href;
const {players}=await import(moduleURL);
let id=1000;
async function fixture(t,game,body){
 const unique=String(++id),original=globalThis.fetch;globalThis.fetch=async url=>{
  const path=new URL(url).pathname;
  if(path.includes('/user/'))return Response.json({context:{profilePersonas:[{personaId:unique,personaName:'Fixture '+unique,games:{'1':2048}}]}});
  if(path.includes('warsawoverviewpopulate'))return Response.json({data:{}});
  return Response.json({...body,id:unique,userName:'Fixture '+unique});
 };t.after(()=>globalThis.fetch=original);
 return call(players.profile,{game,name:'Fixture-'+unique});
}
test('BF4 GameTools weapons remain usable when the error array is empty and overview is unavailable',async t=>{
 const p=await fixture(t,'bf4',{errors:[],kills:100,deaths:50,weapons:[{weaponName:'M416',type:'Assault',kills:0,killsPerMinute:1,accuracy:'20%',headshots:'10%'}]});
 assert.equal(p.availability.kills,true);assert.equal(p.weapons[0].killsKnown,true);assert.equal(p.weapons[0].kills,0);assert.equal(p.weapons[0].accuracy,20);assert.ok(p.source.includes('gametools.network'));
});
test('BF6 missing, boolean, blank and negative counters cannot become reported zeroes',async t=>{
 const p=await fixture(t,'bf6',{errors:[],kills:false,deaths:' ',weapons:[{weaponName:'Missing'},{weaponName:'Blank',kills:' '},{weaponName:'Boolean',kills:false},{weaponName:'Negative',kills:-1},{weaponName:'Zero',kills:'0'}]});
 assert.equal(p.availability.kills,false);assert.equal(p.availability.deaths,false);assert.deepEqual(Object.fromEntries(p.weapons.map(w=>[w.name,w.killsKnown])),{Missing:false,Blank:false,Boolean:false,Negative:false,Zero:true});
});
test('BF6 positive reported counters survive the actual player procedure',async t=>{
 const p=await fixture(t,'bf6',{kills:'123',deaths:20,weapons:[{weaponName:'Fixture rifle',type:'Assault',kills:'50',killsPerMinute:1.5}]});assert.equal(p.availability.kills,true);assert.equal(p.kills,123);assert.equal(p.weapons[0].kills,50);
});
test('provider error payloads do not become successful profiles',async t=>{
 await assert.rejects(fixture(t,'bf6',{errors:['not available'],kills:999}),e=>e.code==='NOT_FOUND');
});
for(const [game,title] of [['bf1','Battlefield 1'],['bf6','Battlefield 6']])test(`an unknown ${game} soldier is reported as not found, and an outage is not`,async t=>{
 let status=404;t.mock.method(globalThis,'fetch',async()=>Response.json({errors:['Player not found']},{status}));
 await assert.rejects(call(players.profile,{game,name:'Nobody'}),e=>e.code==='NOT_FOUND'&&e.message===`No ${title} soldier called "Nobody"`);
 status=500;await assert.rejects(call(players.profile,{game,name:'Nobody'}),e=>e.code==='BAD_GATEWAY');
});
