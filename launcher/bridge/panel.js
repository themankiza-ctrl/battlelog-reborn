// Shared isolated-world UI. All page/request values enter through textContent.
(() => {
  globalThis.RebornPanel03 = function({onClose,onCancel,onPrimary,official=false}) {
    const host=document.createElement('div');host.style.cssText='position:fixed;left:20px;bottom:18px;width:min(880px,calc(100vw - 40px));z-index:2147483646';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>:host{all:initial;color-scheme:dark}*{box-sizing:border-box}section{background:#10161ef5;border:1px solid #35404d;border-top:3px solid #ff8900;color:#eef2f5;box-shadow:0 12px 40px #0009;font:14px/1.45 system-ui;padding:16px 20px}header{display:flex;align-items:center;gap:12px}.brand{font-size:12px;font-weight:800;letter-spacing:1.5px;color:#ff9b32}.phase{font-size:11px;text-transform:uppercase;color:#c7d1db}.close{margin-left:auto;background:none;color:#b7c2ce;font-size:23px;padding:0 4px}.row{display:flex;align-items:center;gap:20px;margin-top:12px}.copy{flex:1;min-width:0}h2{font-size:20px;line-height:1.3;margin:0 0 6px;overflow-wrap:anywhere}p{margin:5px 0;color:#b7c2ce;overflow-wrap:anywhere}button,a{font:600 13px system-ui;border:1px solid #58616d;padding:9px 13px;color:#fff;background:#1d2833;cursor:pointer;text-decoration:none;display:inline-block}button:disabled{opacity:.5;cursor:default}button.primary{background:#ff8900;border-color:#ff8900;color:#10161e}.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}.steps{display:flex;gap:6px;margin-top:13px}.step{height:3px;flex:1;background:#36414c}.step.on{background:#ff8900}small{display:block;color:#9aa8b7;font-size:11px;margin-top:10px}.error h2{color:#ffb078}.playing h2{color:#a6de78}[hidden]{display:none!important}@media(max-width:600px){section{padding:12px}.row{display:block}h2{font-size:17px}.brand{font-size:10px}}</style><section aria-label="Reborn launch status"><header><span class="brand">BATTLELOG REBORN</span><span class="phase">BRIDGE 0.4.0</span><button class="close" aria-label="Hide launch status">×</button></header><div class="row"><div class="copy"><h2 role="status" aria-live="polite">Preparing join monitor…</h2><p class="server"></p><p class="account"></p></div></div><div class="actions"><button class="primary" hidden>Join with my EA account</button><button class="cancel" hidden>Cancel queue</button><a class="return" href="https://battlelog-reborn.validibis.chatgpt.site/bf4/servers">New request in Reborn</a></div><div class="steps" aria-hidden="true"><span class="step"></span><span class="step"></span><span class="step"></span><span class="step"></span></div><small>${official?'Keep Battlelog open for EA login, password prompts and launch progress.':'Status comes from the Battlelog tab in this browser. Keep that tab open.'} Hiding this panel does not cancel a join.</small></section>`;
    document.documentElement.append(host);
    const section=root.querySelector('section'),primary=root.querySelector('.primary'),cancel=root.querySelector('.cancel');
    root.querySelector('.close').onclick=()=>{onClose?.();host.remove();};primary.onclick=event=>{if(event.isTrusted)onPrimary?.();};cancel.onclick=()=>onCancel?.();
    let previous='';
    return {
      render(data){
        const phase=data.phase||'waiting',message=data.error||data.message||'Waiting for Battlelog…';
        section.className=data.error?'error':phase;
        if(previous!==message){root.querySelector('h2').textContent=message;previous=message;}
        root.querySelector('.phase').textContent='0.4.0 / '+phase;
        root.querySelector('.server').textContent=data.serverName?data.serverName+(data.map?' — '+data.map:''):(data.server?'BF4 server '+data.server:'');
        root.querySelector('.account').textContent=data.persona?'EA soldier: '+data.persona:'';
        cancel.hidden=!data.canCancel;cancel.disabled=!!data.busy;
        const stages={waiting:0,ready:0,submitted:1,reserving:1,queued:1,cancelling:1,starting:2,connecting:2,loading:3,playing:4};
        [...root.querySelectorAll('.step')].forEach((el,i)=>el.classList.toggle('on',i<(stages[phase]||0)));
      },
      primary(label,enabled,visible=true){primary.textContent=label;primary.disabled=!enabled;primary.hidden=!visible;},
      show(){host.style.display='';},
      remove(){host.remove();},
    };
  };
})();
