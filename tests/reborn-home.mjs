import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transpileModule,ModuleKind,ScriptTarget} from 'typescript';
import vm from 'node:vm';
async function load(file){const source=transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText;return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));}
const {parseLaunchStatus,launchStage,STATUS_CHANNEL}=await load('battlelog/web/lib/launch-status.ts');
const {createTabMirror}=await load('battlelog/web/lib/tab-mirror.ts');
const flush=()=>new Promise(r=>setImmediate(r));
function stream(surface='browser'){
 const tracks=[{stopped:false,stop(){this.stopped=true;},getSettings:()=>({displaySurface:surface}),addEventListener(_event,cb){this.ended=cb;}},{stopped:false,stop(){this.stopped=true;}}];
 return {tracks,getTracks:()=>tracks,getVideoTracks:()=>tracks.slice(0,1),getAudioTracks:()=>tracks.slice(1)};
}
test('status parser allowlists display fields and never accepts credentials or arbitrary phases',()=>{
 const value={channel:STATUS_CHANNEL,type:'status',bridge:'0.3.2',status:{phase:'queued',message:'Queue\n2',queue:2,nonce:'secret-nonce',token:'secret-token',proof:'secret-proof'}};
 const result=parseLaunchStatus(value);assert.equal(result.phase,'queued');assert.equal(result.message,'Queue 2');assert.equal(result.queue,2);assert.equal(parseLaunchStatus({...value,bridge:'0.4.1'}).phase,'queued');assert.equal(JSON.stringify(result).includes('secret'),false);
 for(const change of [{channel:'other'},{type:'command'},{bridge:'malformed'},{status:{phase:'invented'}}])assert.equal(parseLaunchStatus({...value,...change}),null);
 assert.deepEqual(['idle','submitted','queued','connecting','loading','playing','error'].map(launchStage),[0,1,1,2,3,4,0]);
});
test('tab mirror stops all tracks on stop and releases prior media on replacement',async()=>{
 const one=stream(),two=stream(),values=[];let next=one;const mirror=createTabMirror(async()=>next,s=>values.push(s));
 await mirror.start();assert.equal(one.tracks[1].stopped,true);assert.equal(one.tracks[0].stopped,false);
 next=two;await mirror.start();assert.equal(one.tracks[0].stopped,true);mirror.stop();assert.ok(two.tracks.every(t=>t.stopped));assert.equal(values.at(-1),null);mirror.dispose();
});
test('tab mirror rejects screen/window capture and late permissions cannot restart a stopped viewer',async()=>{
 const screen=stream('monitor');const rejected=createTabMirror(async()=>screen,()=>assert.fail('No media should attach'));await assert.rejects(()=>rejected.start(),/browser tab/);assert.ok(screen.tracks.every(t=>t.stopped));rejected.dispose();
 let resolve;const late=stream(),values=[];const mirror=createTabMirror(()=>new Promise(r=>resolve=r),s=>values.push(s));const pending=mirror.start();mirror.dispose();resolve(late);assert.equal(await pending,false);assert.ok(late.tracks.every(t=>t.stopped));assert.equal(values.length,0);
});
test('browser Stop sharing clears the local viewer',async()=>{
 const next=stream(),values=[];const mirror=createTabMirror(async()=>next,s=>values.push(s));await mirror.start();next.tracks[0].ended();assert.equal(values.at(-1),null);assert.ok(next.tracks.every(t=>t.stopped));mirror.dispose();
});
test('extension publishes only display status and page messages cannot issue launcher commands',async()=>{
 const calls=[],messages=[],handlers={};
 const win={postMessage:(m,origin)=>messages.push({m,origin}),addEventListener:(name,fn)=>handlers[name]=fn};
 const context={window:win,location:{origin:'https://battlelog-reborn.validibis.chatgpt.site'},document:{querySelector:()=>true,addEventListener(){}},chrome:{runtime:{sendMessage:async m=>{calls.push(m);return {nonce:'private-nonce',token:'private-token',proof:'private-proof',phase:'queued',message:'Waiting',queue:3,terminal:true};}}},setTimeout,clearTimeout,Number,String};
 vm.runInNewContext(readFileSync('launcher/bridge/site.js','utf8'),context);await flush();
 assert.equal(messages.at(-1).m.status.queue,3);assert.equal(JSON.stringify(messages).includes('private-'),false);assert.deepEqual(calls.map(c=>c.action),['resume']);
 const before=messages.length;handlers.message({source:win,origin:'https://evil.test',data:{channel:STATUS_CHANNEL,type:'status-request'}});assert.equal(messages.length,before);
 handlers.message({source:win,origin:context.location.origin,data:{channel:STATUS_CHANNEL,type:'status-request',action:'cancel'}});assert.equal(messages.length,before+1);assert.equal(calls.length,1);
 handlers.message({source:win,origin:context.location.origin,data:{channel:STATUS_CHANNEL,type:'cancel',nonce:'private-nonce'}});assert.equal(calls.length,1);
});

test('one legacy launch click sends one watch message', async () => {
  const clickHandlers = [];
  const messages = [];
  const token = Buffer.from(JSON.stringify({action:'join'})).toString('base64');
  class Element {
    closest(selector) { return selector.includes('reborn://ticket/') ? this : null; }
    getAttribute() { return 'reborn://ticket/' + token; }
  }
  const context = {
    Element, atob, setTimeout, clearTimeout,
    location:{origin:'https://reborn.example'},
    window:{postMessage(){},addEventListener(){}},
    document:{querySelector:() => true, addEventListener(type,fn) { if (type === 'click') clickHandlers.push(fn); }},
    chrome:{runtime:{id:'bridge',sendMessage:async message => { messages.push(message); return {error:'stop test polling'}; }}},
  };
  vm.runInNewContext(readFileSync('launcher/bridge/site.js','utf8'), context);
  await Promise.all(clickHandlers.map(handle => handle({target:new Element()})));
  assert.equal(messages.filter(message => message.action === 'watch').length, 1);
});
