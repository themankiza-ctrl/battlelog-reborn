import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {officialJoin} from '../launcher/bridge/official.js';
const guid='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',nonce='11111111-2222-3333-4444-555555555555',other='ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee';
afterEach(()=>globalThis.window?.__rebornJoin03?.dispose());
function setup(joinResult={fail(){}}){
 const events=new Map();let kills=0,cancels=0,cancelResult=true;
 globalThis.location=new URL('https://battlelog.battlefield.com/bf4/servers/show/pc/'+guid+'/');
 const server={guid,name:'Test server',map:'MP_Siege',gameId:'123'};
 const gm={states:{LAUNCH_QUEUE:'queue'},launcherState:{server:null},joinServerByGuid(){gm.launcherState.server=server;return joinResult;},cancelGameLaunch(){kills++;},clearLaunchState(){gm.launcherState={};},resetQueueStatusPoll(){},updateGameStateUI(){}};
 globalThis.window={S:{globalContext:{session:{isLoggedIn:true},staticContext:{activePersona:{personaId:'42',personaName:'Tester',game:2048,platform:1}}}},games:{WARSAW:2048},platforms:{PC:1},gameServerRoleTypes:{SOLDIER:2},gamemanager:gm,launcher:{useOriginLaunch:()=>true,registerForEvent:(n,f)=>events.set(n,f),unregisterForEvent:n=>events.delete(n),cancelReservation(r,cb){cancels++;cb(cancelResult);}}};
 return {gm,server,events,emit(n,...args){events.get(n)?.({},...args);},counts:()=>({kills,cancels}),cancelResult(v){cancelResult=v;}};
}
const join=()=>officialJoin(guid,'join',nonce),poll=()=>officialJoin(guid,'poll',nonce);
test('a refused official join is not submitted and releases all listeners',()=>{const x=setup(false);const r=join();assert.equal(r.submitted,false);assert.equal(r.phase,'error');assert.match(r.error,/refused/);assert.equal(x.events.size,0);});
test('queue, map loading and game-ready events drive actual status, with listener cleanup',()=>{
 const x=setup();assert.equal(join().phase,'submitted');assert.equal(poll().phase,'submitted');
 x.emit('gameStatus',2048,'RESERVING_SLOT','42');assert.equal(poll().phase,'reserving');
 x.emit('serverQueuePosition',2048,'42',3);assert.equal(poll().queue,3);assert.equal(poll().phase,'queued');
 x.emit('reservation.ready',{game:2048,personaId:'42',gameId:'123'});assert.equal(poll().phase,'connecting');
 x.emit('gameStatus',2048,'State_GameLoading','42');assert.equal(poll().phase,'loading');
 x.emit('gameReadyToPlay',2048,'42');assert.equal(poll().phase,'playing');assert.equal(poll().terminal,true);assert.equal(x.events.size,0);
});
test('other games/personas do not report success, and switching server stops monitoring',()=>{
 const x=setup();join();x.emit('gameReadyToPlay',2,'42');x.emit('gameReadyToPlay',2048,'77');assert.equal(poll().phase,'submitted');
 x.gm.launcherState.server={...x.server,guid:other};x.emit('gameReadyToPlay',2048,'42');assert.equal(poll().phase,'unavailable');assert.equal(x.events.size,0);
});
test('changing EA persona stops the monitor and cannot cancel someone else’s queue',()=>{const x=setup();join();window.S.globalContext.staticContext.activePersona.personaId='77';assert.equal(poll().phase,'unavailable');assert.match(officialJoin(guid,'cancel',nonce).error,/no longer available/);assert.deepEqual(x.counts(),{kills:0,cancels:0});});
test('only a matching queued reservation may be cancelled, never a running game',()=>{
 const x=setup();join();assert.ok(officialJoin(guid,'cancel',nonce).error);
 x.gm.launcherState.name='queue';x.gm.reservation={game:2048,platform:1,personaId:'42',gameId:'123'};x.emit('serverQueuePosition',2048,'42',1);
 assert.equal(poll().canCancel,true);assert.equal(officialJoin(guid,'cancel',nonce).phase,'cancelled');assert.deepEqual(x.counts(),{kills:0,cancels:1});assert.equal(x.events.size,0);
});
test('reservation mismatch and queue-to-loading race disable cancellation',()=>{
 const x=setup();join();x.gm.launcherState.name='queue';x.gm.reservation={game:2048,platform:1,personaId:'77',gameId:'123'};x.emit('serverQueuePosition',2048,'42',2);assert.equal(poll().canCancel,false);
 x.gm.reservation.personaId='42';x.gm.launcherState.name='loading';assert.ok(officialJoin(guid,'cancel',nonce).error);assert.deepEqual(x.counts(),{kills:0,cancels:0});
});
test('cancel failure keeps the queue visible and permits a deliberate retry',()=>{const x=setup();join();x.gm.launcherState.name='queue';x.gm.reservation={game:2048,platform:1,personaId:'42',gameId:'123'};x.emit('serverQueuePosition',2048,'42',-1);assert.equal(poll().queue,null);x.cancelResult(false);const r=officialJoin(guid,'cancel',nonce);assert.equal(r.phase,'queued');assert.equal(r.canCancel,true);});
test('specific launch failures are displayed and remove listeners',()=>{const x=setup();join();x.emit('error.generic',2048,'42','ERR_SERVER_QUEUE_FULL');assert.match(poll().message,/queue is full/);assert.equal(poll().phase,'error');assert.equal(x.events.size,0);});
test('AJAX failure does not become a successful server join',()=>{let fail;setup({fail(fn){fail=fn;}});join();fail();assert.equal(poll().phase,'error');});
test('active joins are refused, and missing observer support never invents success',()=>{const x=setup();x.gm.joinXhr={};assert.ok(join().error);x.gm.joinXhr=null;delete window.launcher.registerForEvent;assert.equal(officialJoin(guid,'inspect',nonce).events,false);join();assert.equal(poll().phase,'submitted');});
test('monitoring commands require the exact server page and request nonce',()=>{setup();join();assert.equal(officialJoin(guid,'poll',other).phase,'unavailable');location=new URL('https://evil.test/bf4/servers/show/pc/'+guid+'/');assert.match(poll().error,/page changed/);});
test('queue updates cannot undo pending cancellation and a loading race cannot report cancelled',()=>{
 const x=setup();let callback;window.launcher.cancelReservation=(_r,cb)=>callback=cb;
 join();x.gm.launcherState.name='queue';x.gm.reservation={game:2048,platform:1,personaId:'42',gameId:'123'};
 x.emit('serverQueuePosition',2048,'42',2);officialJoin(guid,'cancel',nonce);
 x.emit('serverQueuePosition',2048,'42',1);assert.equal(poll().phase,'cancelling');assert.equal(poll().canCancel,false);
 x.gm.launcherState.name='loading';callback(true);assert.equal(poll().phase,'unavailable');assert.equal(x.counts().kills,0);
});
test('queue cancellation without a callback expires without claiming success',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const x=setup();window.launcher.cancelReservation=()=>{};
 join();x.gm.launcherState.name='queue';x.gm.reservation={game:2048,platform:1,personaId:'42',gameId:'123'};
 x.emit('serverQueuePosition',2048,'42',2);officialJoin(guid,'cancel',nonce);
 t.mock.timers.tick(30001);assert.equal(poll().phase,'unavailable');assert.match(poll().message,/not confirmed/);
});
