// Display-only, allowlisted launch status. No credentials or control commands reach site JS.
(() => {
  let panel,nonce,pollTimer,closed=false,last={},generation=0,opening=false;
  const manualLinks=new WeakSet();
  const channel='reborn-launch-status-v1';
  const hasDock=()=>!!document.querySelector('[data-reborn-launch-dock]');
  function publish(){
    const status={phase:last.phase||'idle',queue:Number.isSafeInteger(last.queue)&&last.queue>0?last.queue:null};
    for(const key of ['server','serverName','map','persona'])status[key]=typeof last[key]==='string'?last[key].replace(/[\x00-\x1f]/g,' ').slice(0,160):'';
    status.message=String(last.error||last.message||'Join Bridge connected.').replace(/[\x00-\x1f]/g,' ').slice(0,240);
    if(last.error)status.phase='error';
    window.postMessage({channel,type:'status',bridge:'0.4.0',status},location.origin);
  }
  window.addEventListener('message',e=>{if(e.source===window&&e.origin===location.origin&&e.data?.channel===channel&&e.data?.type==='status-request')publish();});
  function make(){if(hasDock())return;if(panel&&!closed)return;closed=false;panel=globalThis.RebornPanel03({onClose(){closed=true;generation++;clearTimeout(pollTimer);},onCancel:cancel});}
  function draw(r){last={...last,...(r.phase?{error:null}:{}),...r};if(hasDock()){panel?.remove();panel=null;}else panel?.render(last);publish();}
  async function poll(turn){
    if(closed||!nonce||turn!==generation)return;
    try{
      const r=await chrome.runtime.sendMessage({action:'poll',nonce});
      if(closed||turn!==generation)return;
      if(!r)throw new Error('Join Bridge disconnected. Check the Battlelog tab.');
      draw(r);if(r.error||r.terminal)return;pollTimer=setTimeout(()=>poll(turn),1500);
    }catch(e){if(turn===generation&&!closed)draw({phase:'unavailable',error:e.message,canCancel:false});}
  }
  async function cancel(){
    const turn=generation;draw({busy:true,error:null});
    try{const r=await chrome.runtime.sendMessage({action:'cancel',nonce});if(turn===generation&&!closed)draw(r||{error:'Join Bridge disconnected.',canCancel:false});}
    catch(e){if(turn===generation&&!closed)draw({error:e.message});}
    finally{if(turn===generation&&!closed)draw({busy:false});}
  }
  publish();
  // Same-document recovery only; this cannot authorize a new join.
  chrome.runtime.sendMessage({action:'resume'}).then(r=>{if(generation===0&&r?.nonce){nonce=r.nonce;draw(r);if(!r.terminal)void poll(generation);}}).catch(()=>{});
  document.addEventListener('click',async event=>{
    const a=event.target instanceof Element?event.target.closest('a[href^="reborn://ticket/"]'):null;
    if(!a)return;
    const token=a.getAttribute('href').slice('reborn://ticket/'.length);
    // Normal browser protocol navigation proceeds; this only watches signed joins.
    try{const body=JSON.parse(atob(token.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));if(body.action!=='join')return;}catch{return;}
    make();const turn=++generation;clearTimeout(pollTimer);nonce=null;last={};draw({phase:'waiting',message:'Opening Reborn Launcher…'});
    try{
      const r=await chrome.runtime.sendMessage({action:'watch',token});if(turn!==generation||closed)return;
      if(!r)throw new Error('Join Bridge unavailable. Reload it in Extensions.');
      draw(r);if(r.error)return;nonce=r.nonce;void poll(turn);
    }catch(e){if(turn===generation&&!closed)draw({phase:'error',error:e.message});}
  },true);
  // A real click may open the exact Battlelog page. The extension's own panel confirms join there.
  document.addEventListener('click', async event => {
    if (!event.isTrusted || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !chrome.runtime.id) return;
    const link = event.target instanceof Element ? event.target.closest('a[data-reborn-bf4-join]') : null;
    if (!link || manualLinks.has(link)) return;
    const url = new URL(link.href);
    const server = url.pathname.match(/^\/bf4\/servers\/show\/pc\/([0-9a-f-]{36})\/$/i)?.[1];
    if (!server || url.origin !== 'https://battlelog.battlefield.com') return;
    event.preventDefault();
    if (opening) return;
    opening = true;
    make();
    const turn = ++generation;
    clearTimeout(pollTimer);
    nonce = null;
    last = {};
    draw({ phase: 'waiting', message: 'Opening Battlelog…' });
    try {
      const result = await chrome.runtime.sendMessage({ action: 'open-browser', server });
      if (turn !== generation || closed) return;
      if (!result?.nonce) throw new Error('Could not open Battlelog.');
      nonce = result.nonce;
      draw(result);
      void poll(turn);
    } catch {
      manualLinks.add(link);
      if (turn === generation && !closed) {
        draw({ phase: 'error', error: 'Click Join server again to open Battlelog directly.' });
      }
    } finally {
      opening = false;
    }
  }, true);
  document.addEventListener('click',async event=>{
    const a=event.target instanceof Element?event.target.closest('a[href^="reborn://ticket/"]'):null;
    if(!a)return;
    const token=a.getAttribute('href').slice('reborn://ticket/'.length);
    // Normal browser protocol navigation proceeds; this only watches signed joins.
    try{const body=JSON.parse(atob(token.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));if(body.action!=='join')return;}catch{return;}
    make();const turn=++generation;clearTimeout(pollTimer);nonce=null;last={};draw({phase:'waiting',message:'Opening Reborn Launcher…'});
    try{
      const r=await chrome.runtime.sendMessage({action:'watch',token});if(turn!==generation||closed)return;
      if(!r)throw new Error('Join Bridge unavailable. Reload it in Extensions.');
      draw(r);if(r.error)return;nonce=r.nonce;void poll(turn);
    }catch(e){if(turn===generation&&!closed)draw({phase:'error',error:e.message});}
  },true);
})();
