(() => {
  const token=new URLSearchParams(location.hash.slice(1)).get('rebornJoin');
  if(!token)return;
  history.replaceState(null,'',location.pathname+location.search);
  let nonce,expires=0,pollTimer,expiryTimer,closed=false,submitting=false,joined=false,last={};
  const panel=globalThis.RebornPanel03({official:true,onClose(){closed=true;clearTimeout(pollTimer);clearInterval(expiryTimer);},onCancel:cancel,onPrimary(){void (nonce?join():inspect());}});
  async function send(action){const r=await chrome.runtime.sendMessage(['inspect','join'].includes(action)?{action,token}:{action,nonce});if(!r)throw new Error('Bridge unavailable. Reload the extension and prepare a new request.');return r;}
  function draw(r){last={...last,...(r.phase?{error:null}:{}),...r};panel.render(last);}
  async function inspect(){
    panel.primary('Checking EA soldier…',false);
    try{const r=await send('inspect');if(r.error)throw new Error(r.error);nonce=r.nonce;expires=r.expires;draw({...r,error:null,phase:'ready',message:'Confirm your EA soldier before joining.'});panel.primary('Join with my EA account',true);
      clearInterval(expiryTimer);expiryTimer=setInterval(()=>{if(Date.now()>=expires){clearInterval(expiryTimer);panel.primary('Request expired',false);draw({phase:'expired',message:'Prepare a new request in Reborn.',canCancel:false});}},1000);
    }catch(e){nonce=null;draw({phase:'error',error:e.message});panel.primary('Retry readiness check',true);}
  }
  async function join(){
    if(submitting||joined)return;submitting=true;clearInterval(expiryTimer);panel.primary('Requesting join…',false);draw({error:null});
    try{const r=await send('join');draw(r);panel.primary('Prepare a new request in Reborn',false,false);joined=!!r.submitted;if(joined&&!r.terminal)void poll();}
    catch(e){draw({phase:'error',error:e.message});panel.primary('Prepare a new request in Reborn',false,false);}
    finally{submitting=false;}
  }
  async function poll(){if(closed)return;try{const r=await send('poll');draw(r);if(r.error||r.terminal)return;pollTimer=setTimeout(poll,1500);}catch(e){draw({phase:'unavailable',error:e.message,canCancel:false});}}
  async function cancel(){draw({busy:true,error:null});try{draw(await send('cancel'));}catch(e){draw({error:e.message});}finally{draw({busy:false});}}
  void inspect();
})();
