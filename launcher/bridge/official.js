// Serialized into the official page's MAIN world: keep this function self-contained.
// Observe EA's launcher without exporting tokens, cookies or command lines.
export function officialJoin(guid, action, nonce) {
  action = action === true ? 'join' : action === false ? 'inspect' : action;
  const w=window, pathGuid=location.pathname.match(/^\/bf4\/servers\/show\/pc\/([a-f0-9-]{36})(?:\/|$)/i)?.[1];
  if(location.origin!=='https://battlelog.battlefield.com'||pathGuid?.toLowerCase()!==guid.toLowerCase())return {issue:'tab-lost',error:'Server page changed. Request a new link from Reborn.'};
  const clean=v=>typeof v==='string'?v.replace(/[\x00-\x1f]/g,' ').slice(0,160):'';
  const current=w.__rebornJoin03;
  if(['poll','cancel','stop'].includes(action)){
    if(!current||current.nonce!==nonce||current.guid!==guid.toLowerCase())return {phase:'unavailable',issue:'tab-lost',message:'Tracking ended or Battlelog reloaded. Check the official launch panel.',terminal:true,canCancel:false};
    if(action==='stop')current.finish('stopped','Monitoring stopped. This does not cancel a join or close BF4.');
    if(action==='cancel')return current.cancel();
    return current.snapshot();
  }
  const persona=w.S?.globalContext?.staticContext?.activePersona,launcher=w.launcher,gm=w.gamemanager;
  if(!w.S?.globalContext?.session?.isLoggedIn)return {issue:'ea-sign-in',error:'Sign in to EA on Battlelog. Return to the selected server and check again.'};
  if(!persona||!w.platforms||!w.games||persona.platform!==w.platforms.PC||persona.game!==w.games.WARSAW)return {issue:'bf4-soldier',error:'Select your BF4 PC soldier in Battlelog, then retry.'};
  if(typeof gm?.joinServerByGuid!=='function'||typeof launcher?.useOriginLaunch!=='function'||w.gameServerRoleTypes?.SOLDIER===undefined)return {issue:'battlelog-unready',error:'Battlelog join integration is unavailable or still loading. Retry or use the official Join button.'};
  if(!launcher.useOriginLaunch())return {issue:'plugin-free',error:'Enable plugin-free game launching in Battlelog settings, then retry.'};
  const active=gm.launcherState,busy=gm.joinXhr||gm.reservation||(active?.name&&['LAUNCH_QUEUE','LAUNCH_CANCELLING'].some(k=>gm.states?.[k]===active.name));
  if(busy)return {issue:'battlelog-busy',error:'Battlelog already has an active join or reservation. Finish or cancel it in Battlelog before starting another.'};
  if(action==='inspect')return {persona:clean(persona.personaName)||'your BF4 PC soldier',ready:true,events:typeof launcher.registerForEvent==='function'&&typeof launcher.unregisterForEvent==='function'};
  if(action!=='join'||!/^[a-f0-9-]{36}$/i.test(nonce||''))return {error:'Unsupported join command.'};
  if(current&&!current.snapshot().terminal)return {error:'A Reborn join is already being monitored in this tab.'};
  current?.dispose();
  const started=Date.now(),bindings=[],game=w.games.WARSAW,personaId=String(persona.personaId);
  let bound=false,timer,watchdog,cancelTimer;
  let state={phase:'submitted',message:'Join requested. Waiting for Battlelog; check for password or account prompts.',serverName:'',map:'',persona:clean(persona.personaName),queue:null,updatedAt:started,terminal:false};
  function target(){
    const p=w.S?.globalContext?.staticContext?.activePersona;
    if(!p||String(p.personaId)!==personaId||p.game!==game||p.platform!==w.platforms.PC){finish('unavailable','EA soldier changed. Monitoring stopped.');return false;}
    const server=gm.launcherState?.server;
    if(server?.guid){
      if(String(server.guid).toLowerCase()!==guid.toLowerCase()){if(bound)finish('unavailable','Battlelog switched to another server. Monitoring stopped.');return false;}
      bound=true;state.serverName=clean(server.name);state.map=clean(server.map);
    }
    return bound;
  }
  function update(phase,message,extra={}){if(!state.terminal)state={...state,phase,message,queue:null,updatedAt:Date.now(),...extra};}
  function dispose(){for(const [name,fn]of bindings)launcher.unregisterForEvent(name,fn);bindings.length=0;clearTimeout(timer);clearTimeout(watchdog);clearTimeout(cancelTimer);}
  function finish(phase,message,issue){if(state.terminal)return;update(phase,message,{terminal:true,issue});dispose();}
  function queueReservation(){
    const r=gm.reservation,ls=gm.launcherState;
    return state.phase==='queued'&&r&&String(r.personaId)===personaId&&r.game===game&&r.platform===w.platforms.PC&&ls?.server?.guid?.toLowerCase()===guid.toLowerCase()&&String(r.gameId)===String(ls.server.gameId)&&gm.states?.LAUNCH_QUEUE!==undefined&&ls.name===gm.states.LAUNCH_QUEUE&&typeof launcher.cancelReservation==='function';
  }
  function snapshot(){if(!state.terminal)target();return {...state,canCancel:!state.terminal&&!!queueReservation(),started};}
  function cancel(){
    if(!target()||!queueReservation())return {error:'Queue cancellation is no longer available. Use Battlelog controls for the current launch stage.'};
    const reservation=gm.reservation;update('cancelling','Cancelling the queued reservation…');
    cancelTimer=setTimeout(()=>{if(state.phase==='cancelling')finish('unavailable','Queue cancellation was not confirmed. Check the official Battlelog controls.');},30000);
    try{launcher.cancelReservation(reservation,ok=>{
      clearTimeout(cancelTimer);
      if(state.terminal||state.phase!=='cancelling')return;
      if(!target()||gm.reservation!==reservation||gm.launcherState?.name!==gm.states?.LAUNCH_QUEUE)return finish('unavailable','The launch stage changed while cancelling. Check Battlelog for the current state.');
      if(!ok){update('queued','Could not cancel the queue. Retry or use Battlelog.');return;}
      // Never call cancelGameLaunch: it can kill an already running game.
      if(gm.reservation===reservation){gm.reservation=null;if(gm.launcherState?.name===gm.states?.LAUNCH_QUEUE){try{gm.resetQueueStatusPoll?.();gm.clearLaunchState?.(game);gm.updateGameStateUI?.(game);}catch{}}}
      finish('cancelled','Queued reservation cancelled. BF4 was not closed.');
    });}catch{clearTimeout(cancelTimer);update('queued','Cancellation failed. Use the official Battlelog controls.');}
    return snapshot();
  }
  function listen(name,fn){if(typeof launcher.registerForEvent==='function'&&typeof launcher.unregisterForEvent==='function'){launcher.registerForEvent(name,fn);bindings.push([name,fn]);}}
  function matches(g,p){return !state.terminal&&g===game&&(p==null||String(p)===personaId)&&target();}
  const phases={RESERVING_SLOT:['reserving','Reserving a server slot…'],State_Starting:['starting','Starting Battlefield 4…'],State_Init:['starting','Initializing Battlefield 4…'],State_ClaimReservation:['connecting','Claiming the server reservation…'],State_ConnectToGameId:['connecting','Connecting to the selected server…'],State_Connecting:['connecting','Connecting to the selected server…'],State_WaitForLevel:['loading','Waiting for the map…'],State_GameLoading:['loading','Loading the map…'],State_MenuReady:['starting','BF4 menu is ready. Waiting for the server…']};
  listen('gameStatus',(_e,g,value,p)=>{
    if(!matches(g,p))return;
    if(value==='State_Game')return finish('playing','In game — reported by Battlelog.');
    if(value==='GAMEISGONE')return finish('closed','Battlefield 4 closed before the join completed.');
    if(value==='State_Error')return finish('error','Battlelog reported a game error. Check its launch panel.');
    if(value==='State_NotLoggedIn')return finish('error','The game is not signed in. Check your EA session.', 'ea-sign-in');
    if(state.phase==='queued'||state.phase==='cancelling')return;
    if(phases[value])update(...phases[value]);
  });
  listen('serverQueuePosition',(_e,g,p,position)=>{if(matches(g,p)&&state.phase!=='cancelling'){const q=Number(position);update('queued',q>0?`Queue position ${q}`:'Waiting in the server queue…',{queue:Number.isSafeInteger(q)&&q>0?q:null});}});
  listen('reservation.ready',(_e,r)=>{if(matches(r?.game,r?.personaId)&&String(r.gameId)===String(gm.launcherState?.server?.gameId))update('connecting','A slot is ready. Connecting…');});
  listen('gameReadyToPlay',(_e,g,p)=>{if(matches(g,p))finish('playing','Game ready — reported by Battlelog.');});
  listen('gameIsGone',(_e,g)=>{if(matches(g))finish('closed','Battlefield 4 closed before the join completed.');});
  const errors={ERR_SERVERCONNECT_SERVERFULL:'The server is full.',ERR_SERVER_QUEUE_FULL:'The server queue is full.',ERR_LOGIN_INVALIDTOKEN:'Your EA session expired. Sign in again on Battlelog.',ERR_LOGIN_PERSONA:'Check the selected EA soldier.',ERR_ALREADY_IN_QUEUE:'You are already in a server queue.',ERR_PARAM_INVALIDGAMEID:'This server is no longer available.',ERR_RATE_LIMIT_EXCEEDED:'Too many requests. Wait before trying again.',ERR_CONFIG_MISSMATCH:'The game and server versions do not match.',ERR_LOGIN_MISSING_TFA_AUTH:'Complete EA account verification on the official page.'};
  listen('error.generic',(_e,g,p,code)=>{if(matches(g,p))finish('error',errors[code]||'Battlelog reported a join error. Check its launch panel for details.',code==='ERR_LOGIN_INVALIDTOKEN'?'ea-sign-in':undefined);});
  for(const[event,message]of Object.entries({'error.gameNotInstalled':'Battlefield 4 is not installed or not ready in EA app.','error.gameNotLaunched':'EA app could not start BF4. Check installation and sign-in.','error.gameUpdateRequired':'Update Battlefield 4 in EA app.','error.gameCrashed':'Battlefield 4 closed unexpectedly.','error.anotherGameRunning':'Another Battlelog game is running. Close it before retrying.','error.gameNotResponding':'Battlefield 4 is not responding. Check the game window.'}))listen(event,(_e,g)=>{if(matches(g))finish('error',message);});
  w.__rebornJoin03={nonce,guid:guid.toLowerCase(),snapshot,cancel,finish,dispose};
  timer=setTimeout(()=>finish('unavailable','Monitoring timed out. Check Battlelog for the current game state.'),2*60*60*1000);
  watchdog=setTimeout(()=>{if(state.phase==='submitted')update('waiting','No launch progress reported yet. Check Battlelog for a password, login or installation prompt.');},30000);
  try{
    const result=gm.joinServerByGuid(guid,w.platforms.PC,game,false,w.gameServerRoleTypes.SOLDIER);
    if(result===false){finish('error','Battlelog refused the join request. Check its prompts before retrying.');return {error:state.message,...snapshot(),submitted:false};}
    result?.fail?.(()=>finish('error','Battlelog could not retrieve the server. Check the official page and try a new request.'));
    return {...snapshot(),submitted:true};
  }catch{finish('error','Battlelog could not start this join. Check the official page.');return {error:state.message,...snapshot(),submitted:false};}
}
