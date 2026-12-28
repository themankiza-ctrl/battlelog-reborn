(() => {
  const token=new URLSearchParams(location.hash.slice(1)).get('rebornJoin');
  if (token) history.replaceState(null, '', location.pathname + location.search);
  let nonce,expires=0,pollTimer,expiryTimer,closed=false,submitting=false,joined=false,last={};
  let panel;
  const text=globalThis.RebornText;
  const makePanel=()=>globalThis.RebornPanel03({official:true,onClose(){closed=true;clearTimeout(pollTimer);clearInterval(expiryTimer);},onCancel:cancel,onPrimary(){void (nonce?join():inspect());}});
  async function send(action) {
    let message = { action, nonce };
    if (action === 'inspect' || action === 'join') {
      message = token ? { action, token } : { action: action + '-browser', nonce };
    }
    const result = await chrome.runtime.sendMessage(message);
    if (!result) throw new Error('Bridge unavailable. Use the official Battlelog Join button.');
    return result;
  }
  function draw(r){last={...last,...(r.phase?{error:null}:{}),...r};panel.render(last);}
  async function inspect() {
    panel?.primary('Checking EA soldier…', false);
    try {
      const r = await send('inspect');
      if (r.empty || closed) return;
      if (!panel && !r.nonce && !token) return;
      panel ??= makePanel();
      if (r.error || !r.ready) throw new Error(r.error || r.message || 'Battlelog is still loading. Retry here or use its Join button.');
      nonce = r.nonce;
      expires = r.expires;
      draw({ ...r, error: null, phase: 'ready', message: 'Confirm your EA soldier before joining.' });
      panel.primary('Join with my EA account', true);
      clearInterval(expiryTimer);
      expiryTimer = setInterval(() => {
        if (Date.now() < expires) return;
        clearInterval(expiryTimer);
        panel.primary('Request expired', false);
        draw({ phase: 'expired', message: 'Use the Battlelog Join button or reopen the server from Reborn.', canCancel: false });
      }, 1000);
    } catch (e) {
      nonce = null;
      if (!panel || closed) return;
      draw({ phase: 'error', error: e.message });
      panel.primary('Check again', true);
    }
  }
  async function join(){
    if(submitting||joined)return;submitting=true;clearInterval(expiryTimer);panel.primary('Requesting join…',false);draw({error:null});
    try {
      const result = await send('join');
      if (result.empty) throw new Error('Join request is no longer active. Use the Battlelog Join button.');
      draw(result.submitted ? result : {
        ...result,
        message: (result.message ? text(result.message) + ' ' : '') + text('Use Battlelog’s Join button or start a new request in Reborn.'),
        error: result.error ? text(result.error) + ' ' + text('Use Battlelog’s Join button or reopen the server from Reborn.') : null,
      });
      panel.primary('', false, false);
      joined = !!result.submitted;
      if (joined && !result.terminal) void poll();
    } catch (e) {
      draw({ phase: 'error', error: e.message });
      panel.primary('', false, false);
    }
    finally{submitting=false;}
  }
  async function poll(){if(closed)return;try{const r=await send('poll');draw(r);if(r.error||r.terminal)return;pollTimer=setTimeout(poll,1500);}catch(e){draw({phase:'unavailable',error:e.message,canCancel:false});}}
  async function cancel(){draw({busy:true,error:null});try{draw(await send('cancel'));}catch(e){draw({error:e.message});}finally{draw({busy:false});}}
  if (token) panel = makePanel();
  void inspect();
})();
