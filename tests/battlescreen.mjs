import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {installBattlescreen,matchesEndpoint} from '../launcher/bridge/battlescreen-worker.js';
const origin='https://battlelog.battlefield.com',url='ws://192.168.1.50:51982/battlescreen';
const flush=()=>new Promise(r=>setImmediate(r));
function signal(){const fns=[];return {addListener:fn=>fns.push(fn),emit:(...args)=>fns.forEach(fn=>fn(...args))};}
function setup(){
 let connect;const sockets=[],targets=[];
 class Socket{constructor(url,protocols){Object.assign(this,{url,protocols,readyState:0,bufferedAmount:0,protocol:'',extensions:'',sent:[],closed:false});sockets.push(this);}send(data){this.sent.push(data);}close(){this.closed=true;}}
 const api={runtime:{id:'bridge',onConnect:{addListener:fn=>connect=fn}},scripting:{executeScript:async x=>{targets.push(x.target);return [{result:{ip:'192.168.1.50',port:'51982'}}];}}};
 installBattlescreen(api,Socket);
 function port(sender={}){const p={name:'reborn-battlescreen-v1',sender:{id:'bridge',tab:{id:1},documentId:'doc1',frameId:0,url:origin+'/bf4/battlescreen/',...sender},onMessage:signal(),onDisconnect:signal(),sent:[],postMessage(m){this.sent.push(m);},disconnect(){if(this.disconnected)return;this.disconnected=true;this.onDisconnect.emit();}};connect(p);return p;}
 return {sockets,targets,port};
}
test('only the exact advertised Battlescreen endpoint is accepted',()=>{
 assert.equal(matchesEndpoint(url,'192.168.1.50','51982'),true);
 for(const raw of ['ws://127.0.0.1:51982/battlescreen','ws://192.168.1.50:9000/battlescreen',url+'?token=x',url+'#x',url.replace('/battlescreen','/admin'),url.replace('ws:','https:'),url.replace('192.168','user:pass@192.168')])assert.equal(matchesEndpoint(raw,'192.168.1.50','51982'),false);
 assert.equal(matchesEndpoint('ws://[::1]:51982/battlescreen','::1','51982'),true);
});
test('untrusted origins, frames and documents cannot create a relay',()=>{
 const x=setup();for(const sender of [{url:'https://evil.test/bf4/'},{url:'https://battlelog-reborn.validibis.chatgpt.site/bf4/'},{frameId:1},{documentId:null},{id:'other'},{url:origin+'/bf1/'}])assert.equal(x.port(sender).disconnected,true);assert.equal(x.sockets.length,0);
});
test('worker revalidates the document endpoint, relays binary/text, and closes on navigation',async()=>{
 const x=setup(),p=x.port();try{
 p.onMessage.emit({type:'open',url,protocols:[]});await flush();const s=x.sockets[0];assert.ok(s);assert.deepEqual(x.targets[0],{tabId:1,documentIds:['doc1']});
 s.readyState=1;s.onopen();assert.equal(p.sent.at(-1).type,'open');
 p.onMessage.emit({type:'send',data:'auth-packet',serial:1});p.onMessage.emit({type:'send',bytes:[1,2,255],serial:2});assert.equal(s.sent[0],'auth-packet');assert.deepEqual([...s.sent[1]],[1,2,255]);
 s.onmessage({data:Uint8Array.from([8,9]).buffer});assert.deepEqual(p.sent.at(-1).bytes,[8,9]);
 s.onmessage({data:'map-update'});assert.equal(p.sent.at(-1).data,'map-update');
 }finally{p.disconnect();}assert.equal(x.sockets[0].closed,true);
});
test('bad endpoints fail without opening a socket and socket IDs cannot cross ports',async()=>{
 const x=setup(),bad=x.port();bad.onMessage.emit({type:'open',url:url.replace('51982','80'),protocols:[]});await flush();assert.equal(x.sockets.length,0);assert.equal(bad.disconnected,true);
 const a=x.port(),b=x.port();try{
 a.onMessage.emit({type:'open',url,protocols:[]});b.onMessage.emit({type:'open',url,protocols:[]});await flush();
 for(const s of x.sockets){s.readyState=1;s.onopen();}
 a.onMessage.emit({type:'send',socketId:'another',data:'one',serial:1});assert.deepEqual(x.sockets[0].sent,['one']);assert.deepEqual(x.sockets[1].sent,[]);
 b.onMessage.emit({type:'send',bytes:[999]});assert.equal(b.disconnected,true);assert.equal(x.sockets[0].closed,false);
 }finally{a.disconnect();b.disconnect();}
});
test('relay has per-document connection limits and failed openings expire',t=>{
 t.mock.timers.enable({apis:['setTimeout','setInterval']});const x=setup(),a=x.port(),b=x.port(),c=x.port();assert.equal(c.disconnected,true);t.mock.timers.tick(15001);assert.equal(a.disconnected,true);assert.equal(b.disconnected,true);
});
function page(){
 const listeners=new Set(),sent=[],native=[];
 class Native extends EventTarget{constructor(...args){super();native.push(args);}}
 class Close extends Event{constructor(type,init){super(type);Object.assign(this,init);}}
 const win={WebSocket:Native,addEventListener:(n,f)=>listeners.add(f),removeEventListener:(n,f)=>listeners.delete(f),postMessage:m=>sent.push(m)};
 const context={window:win,location:{href:origin+'/bf4/battlescreen/'},EventTarget,Event,MessageEvent,CloseEvent:Close,URL,DOMException,Blob,TextEncoder,ArrayBuffer,Uint8Array,crypto,setTimeout,clearTimeout};
 vm.runInNewContext(readFileSync('launcher/bridge/battlescreen-page.js','utf8'),context);
 return {win,sent,native,listeners,emit(m,extra={}){for(const fn of [...listeners])fn({source:win,origin,data:{channel:'reborn-battlescreen-v1',direction:'extension',...m},...extra});}};
}
test('page adapter keeps secure presence native and preserves WebSocket states and binary data',async()=>{
 const x=page(),WS=x.win.WebSocket;
 assert.equal(WS.OPEN,1);new WS('wss://beaconpush.battlelog.com/');assert.equal(x.native.length,1);
 const ws=new WS(url,'battle');assert.ok(ws instanceof WS);assert.equal(ws.readyState,0);assert.throws(()=>ws.send('early'),{name:'InvalidStateError'});
 await new Promise(r=>setTimeout(r,1));const m=x.sent[0];assert.equal(m.type,'open');assert.deepEqual([...m.protocols],['battle']);
 x.emit({id:m.id,type:'open'},{origin:'https://evil.test'});assert.equal(ws.readyState,0);
 x.emit({id:m.id,type:'open',direction:'page'});assert.equal(ws.readyState,0);
 let opened=0;ws.onopen=()=>opened++;x.emit({id:m.id,type:'open'});assert.equal(opened,1);assert.equal(ws.readyState,1);
 const bytes=new Uint8Array([1,2]);ws.send(bytes);bytes[0]=99;await flush();assert.deepEqual([...x.sent.at(-1).bytes],[1,2]);assert.equal(ws.bufferedAmount,2);
 x.emit({id:m.id,type:'sent',serial:x.sent.at(-1).serial});assert.equal(ws.bufferedAmount,0);
 ws.binaryType='arraybuffer';let received;ws.onmessage=e=>received=e.data;x.emit({id:m.id,type:'message',bytes:[7,8]});assert.deepEqual([...new Uint8Array(received)],[7,8]);
 assert.throws(()=>ws.close(1006),{name:'InvalidAccessError'});ws.close(1000,'done');assert.equal(ws.readyState,2);await flush();assert.equal(x.sent.at(-1).type,'close');
 x.emit({id:m.id,type:'close',code:1000,reason:'done',wasClean:true});assert.equal(ws.readyState,3);assert.equal(x.listeners.size,0);
});
test('page adapter times out without falsely opening and rejects invalid protocols',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const x=page(),WS=x.win.WebSocket;
 assert.throws(()=>new WS(url,['duplicate','duplicate']),{name:'SyntaxError'});
 const ws=new WS(url);let code;ws.onclose=e=>code=e.code;t.mock.timers.tick(20001);assert.equal(ws.readyState,3);assert.equal(code,1006);assert.equal(x.listeners.size,0);
});
