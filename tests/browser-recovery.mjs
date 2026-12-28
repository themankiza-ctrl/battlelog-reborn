import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';

const source=readFileSync(new URL('../battlelog/web/lib/format.ts',import.meta.url),'utf8');
const compiled=transpileModule(source,{compilerOptions:{module:ModuleKind.CommonJS,target:ScriptTarget.ES2022}}).outputText;
function load(storage){
  const exports={};
  runInNewContext(compiled,{exports,require:()=>({t:(text,...values)=>text.replace(/\{(\d)\}/g,(_,i)=>values[i])}),localStorage:storage,crypto:{getRandomValues:bytes=>{bytes.forEach((_,i)=>bytes[i]=i+1);return bytes;}},Math,Date,Uint8Array});
  return exports;
}
test('server browsing obtains a stable client ID without the secure-context randomUUID API',()=>{
  const values=new Map();const api=load({getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)});
  const id=api.clientId();assert.match(id,/^[a-f0-9]{32}$/);assert.equal(api.clientId(),id);assert.equal(values.get('bl.client'),id);
});
test('blocked browser storage cannot crash server browsing or change the in-memory client ID',()=>{
  const api=load({getItem(){throw new Error('Storage unavailable');},setItem(){throw new Error('Storage unavailable');}});
  const id=api.clientId();assert.match(id,/^[a-f0-9]{32}$/);assert.equal(api.clientId(),id);
});
test('an existing valid browser client ID is preserved',()=>{
  const id='aabbccddeeff11223344556677889900';const api=load({getItem:()=>id,setItem(){assert.fail('Unexpected write');}});
  assert.equal(api.clientId(),id);
});

test('weapon comparison stays usable when browser storage is blocked',()=>{
  const text=readFileSync(new URL('../battlelog/web/lib/compare.ts',import.meta.url),'utf8');
  const code=transpileModule(text,{compilerOptions:{module:ModuleKind.CommonJS,target:ScriptTarget.ES2022}}).outputText;
  const exports={},storage={getItem(){throw new Error('Storage unavailable');},setItem(){throw new Error('Storage unavailable');}};
  runInNewContext(code,{exports,require:()=>({useCallback:f=>f,useSyncExternalStore:(_subscribe,snapshot)=>snapshot()}),localStorage:storage,window:{dispatchEvent(){}},Event:class {}});
  const empty=exports.useCompare('bf4').ids;assert.equal(empty.length,0);assert.equal(exports.useCompare('bf4').ids,empty);
  exports.setCompare('bf4',['aek-971','scar-h']);assert.deepEqual(Array.from(exports.useCompare('bf4').ids),['aek-971','scar-h']);
  assert.equal(exports.useCompare('bf6').ids.length,0);
});

test('recent server history is game scoped, bounded, and handles blocked writes',()=>{
  const text=readFileSync(new URL('../battlelog/web/lib/recent-servers.ts',import.meta.url),'utf8');
  const code=transpileModule(text,{compilerOptions:{module:ModuleKind.CommonJS,target:ScriptTarget.ES2022}}).outputText;
  const exports={},values=new Map();let blocked=false;
  const localStorage={getItem:k=>values.get(k)||null,setItem(k,v){if(blocked)throw new Error('quota');values.set(k,v);},removeItem(k){if(blocked)throw new Error('quota');values.delete(k);}};
  runInNewContext(code,{exports,localStorage,Date,JSON,Array,Number,Map,Set});
  exports.recordRecentServer('bf4','abc','First');exports.recordRecentServer('bf4','abc','Updated');
  assert.equal(exports.readRecentServers('bf4').length,1);assert.equal(exports.readRecentServers('bf4')[0].name,'Updated');
  assert.equal(exports.readRecentServers('bf6').length,0);blocked=true;
  exports.recordRecentServer('bf4','def','Second');assert.equal(exports.readRecentServers('bf4')[0].name,'Second');
  exports.clearRecentServers('bf4');assert.equal(exports.readRecentServers('bf4').length,0);
});
