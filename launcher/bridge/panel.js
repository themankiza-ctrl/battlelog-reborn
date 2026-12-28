// Shared isolated-world UI. All page/request values enter through textContent.
(() => {
  // Reborn's language choice, copied to extension storage by site.js; otherwise the browser language.
  let language=/^s[rh]\b/i.test(globalThis.navigator?.language||'')?'sr':'en',relabel=null;
  const text=globalThis.RebornText=(message,...values)=>{
    const strings=language==='sr'?globalThis.RebornStrings||{}:{};
    const queue=/^Queue position (\d+)$/.exec(message);
    if(queue)return text('Queue position {0}',queue[1]);
    return (Object.hasOwn(strings,message)?strings[message]:message).replace(/\{(\d)\}/g,(all,i)=>values[i]??all);
  };
  try{
    globalThis.chrome?.storage?.local?.get('language')?.then(saved=>{
      if(saved?.language!=='en'&&saved?.language!=='sr')return;
      language=saved.language;relabel?.();
    }).catch(()=>{});
  }catch{/* The browser language remains in use. */}
  globalThis.RebornPanel03 = function({onClose,onCancel,onPrimary,official=false}) {
    const host=document.createElement('div');host.style.cssText='position:fixed;left:20px;bottom:18px;width:min(880px,calc(100vw - 40px));z-index:2147483646';
    const root=host.attachShadow({mode:'closed'});
    root.innerHTML=`<style>:host{all:initial;color-scheme:dark}*{box-sizing:border-box}section{background:#10161ef5;border:1px solid #35404d;border-top:3px solid #ff8900;color:#eef2f5;box-shadow:0 12px 40px #0009;font:14px/1.45 system-ui;padding:16px 20px}header{display:flex;align-items:center;gap:12px}.brand{font-size:12px;font-weight:800;letter-spacing:1.5px;color:#ff9b32}.phase{font-size:11px;text-transform:uppercase;color:#c7d1db}.close{margin-left:auto;background:none;color:#b7c2ce;font-size:23px;padding:0 4px}.row{display:flex;align-items:center;gap:20px;margin-top:12px}.copy{flex:1;min-width:0}h2{font-size:20px;line-height:1.3;margin:0 0 6px;overflow-wrap:anywhere}p{margin:5px 0;color:#b7c2ce;overflow-wrap:anywhere}button,a{font:600 13px system-ui;border:1px solid #58616d;padding:9px 13px;color:#fff;background:#1d2833;cursor:pointer;text-decoration:none;display:inline-block}button:disabled{opacity:.5;cursor:default}button.primary{background:#ff8900;border-color:#ff8900;color:#10161e}.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}.steps{display:flex;gap:6px;margin-top:13px}.step{height:3px;flex:1;background:#36414c}.step.on{background:#ff8900}small{display:block;color:#9aa8b7;font-size:11px;margin-top:10px}.error h2{color:#ffb078}.playing h2{color:#a6de78}[hidden]{display:none!important}@media(max-width:600px){section{padding:12px}.row{display:block}h2{font-size:17px}.brand{font-size:10px}}</style><section><header><span class="brand">BATTLELOG REBORN</span><span class="phase">BRIDGE 0.4.4</span><button class="close" >×</button></header><div class="row"><div class="copy"><h2 role="status" aria-live="polite"></h2><p class="server"></p><p class="account"></p></div></div><div class="actions"><button class="primary" hidden></button><button class="cancel" hidden></button><a class="return" href="https://battlelog-reborn.validibis.chatgpt.site/bf4/servers"></a></div><div class="steps" aria-hidden="true"><span class="step"></span><span class="step"></span><span class="step"></span><span class="step"></span></div><small></small></section>`;
    document.documentElement.append(host);
    const section=root.querySelector('section'),primary=root.querySelector('.primary'),cancel=root.querySelector('.cancel');
    root.querySelector('.close').onclick=()=>{onClose?.();host.remove();};primary.onclick=event=>{if(event.isTrusted)onPrimary?.();};cancel.onclick=()=>onCancel?.();
    let previous='',last=null,label='Join with my EA account';
    const panel={
      render(data){
        last=data;
        const phase=data.phase||'waiting',message=data.error||data.message||'Waiting for Battlelog…';
        section.className=data.error?'error':phase;
        if(previous!==message){root.querySelector('h2').textContent=text(message);previous=message;}
        root.querySelector('.phase').textContent='0.4.4 / '+text(phase);
        root.querySelector('.server').textContent=data.serverName?data.serverName+(data.map?' — '+data.map:''):(data.server?text('BF4 server {0}',data.server):'');
        root.querySelector('.account').textContent=data.persona?text('EA soldier: {0}',data.persona):'';
        cancel.hidden=!data.canCancel;cancel.disabled=!!data.busy;
        const stages={waiting:0,ready:0,submitted:1,reserving:1,queued:1,cancelling:1,starting:2,connecting:2,loading:3,playing:4};
        [...root.querySelectorAll('.step')].forEach((el,i)=>el.classList.toggle('on',i<(stages[phase]||0)));
      },
      primary(next,enabled,visible=true){label=next;primary.textContent=text(label);primary.disabled=!enabled;primary.hidden=!visible;},
      show(){host.style.display='';},
      remove(){host.remove();},
    };
    relabel=()=>{
      section.setAttribute('aria-label',text('Reborn launch status'));
      root.querySelector('.close').setAttribute('aria-label',text('Hide launch status'));
      primary.textContent=text(label);cancel.textContent=text('Cancel queue');
      root.querySelector('.return').textContent=text('New request in Reborn');
      root.querySelector('small').textContent=text(official
        ?'Keep Battlelog open for EA login, password prompts and launch progress. Hiding this panel does not cancel a join.'
        :'Status comes from the Battlelog tab in this browser. Keep that tab open. Hiding this panel does not cancel a join.');
      previous='';
      if(last)panel.render(last);else root.querySelector('h2').textContent=text('Preparing join monitor…');
    };
    relabel();
    return panel;
  };
})();
