// Only the official BF4 document gets this isolated-world relay.
(() => {
  const channel='reborn-battlescreen-v1',origin='https://battlelog.battlefield.com',ports=new Map();
  function emit(id,message){window.postMessage({channel,direction:'extension',id,...message},origin);}
  window.addEventListener('message',e=>{
    const m=e.data;if(e.source!==window||e.origin!==origin||!m||m.channel!==channel||m.direction!=='page'||typeof m.id!=='string'||!/^[a-f0-9-]{36}$/i.test(m.id))return;
    if(m.type==='open'){
      if(ports.has(m.id)||ports.size>=2)return;
      let u;try{u=new URL(m.url);}catch{return;}
      if(u.protocol!=='ws:'||u.pathname!=='/battlescreen'||u.search||u.hash||u.username||u.password)return;
      let port;try{port=chrome.runtime.connect({name:channel});}catch{emit(m.id,{type:'close',code:1006,reason:'Reload Join Bridge and Battlelog.',wasClean:false});return;}
      const entry={port,timer:null,ended:false};ports.set(m.id,entry);
      port.onMessage.addListener(reply=>{if(reply.type==='pong')return;if(reply.type==='close')entry.ended=true;emit(m.id,reply);});
      port.onDisconnect.addListener(()=>{void chrome.runtime.lastError;clearInterval(entry.timer);ports.delete(m.id);if(!entry.ended)emit(m.id,{type:'close',code:1006,reason:'Battlescreen relay disconnected.',wasClean:false});});
      entry.timer=setInterval(()=>{try{port.postMessage({type:'ping'});}catch{clearInterval(entry.timer);}},20000);
      port.postMessage({type:'open',url:m.url,protocols:m.protocols});
    }else if(['send','close'].includes(m.type)){
      const entry=ports.get(m.id);if(entry)try{entry.port.postMessage(m);}catch{entry.port.disconnect();}
    }
  });
  window.addEventListener('pagehide',()=>{for(const {port,timer}of ports.values()){clearInterval(timer);port.disconnect();}ports.clear();});
})();
