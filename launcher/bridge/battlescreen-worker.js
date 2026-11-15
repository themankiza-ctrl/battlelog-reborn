// Reborn implementation of the extension WebSocket relay approach by HumanBurger.
// No socket data is persisted or sent to Reborn. One port owns one socket.
export function matchesEndpoint(raw,ip,port){
  try{
    if(typeof raw!=='string'||raw.length>512||!ip||!/^\d{1,5}$/.test(String(port)))return false;
    const u=new URL(raw),expected=new URL('ws://'+(ip.includes(':')&&!ip.startsWith('[')?'['+ip+']':ip)+':'+port+'/battlescreen');
    return u.protocol==='ws:'&&u.pathname==='/battlescreen'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.href===expected.href;
  }catch{return false;}
}
// Serialized into the exact sender document, in the isolated world.
export function readEndpoint(){return {ip:document.getElementById('client-ip')?.value||'',port:document.getElementById('client-port')?.value||''};}
export function installBattlescreen(api=chrome,Socket=WebSocket){
  const active=new Map();let total=0;
  api.runtime.onConnect.addListener(port=>{
    if(port.name!=='reborn-battlescreen-v1')return;
    const s=port.sender;let url;
    try{url=new URL(s?.url);}catch{port.disconnect();return;}
    if(s.id!==api.runtime.id||s.frameId!==0||!s.tab?.id||!s.documentId||url.origin!=='https://battlelog.battlefield.com'||!/^\/bf4\//.test(url.pathname)){port.disconnect();return;}
    const key=s.tab.id+':'+s.documentId;
    if((active.get(key)||0)>=2||total>=32){port.disconnect();return;}
    active.set(key,(active.get(key)||0)+1);total++;
    let socket,disposed=false,opened=false,opening=false,lastPing=Date.now();
    const deadline=setTimeout(()=>fail(),15000);
    const heartbeat=setInterval(()=>{if(Date.now()-lastPing>60000)dispose();},20000);
    function post(message){if(!disposed)try{port.postMessage(message);}catch{dispose();}}
    function dispose(){if(disposed)return;disposed=true;clearTimeout(deadline);clearInterval(heartbeat);active.set(key,(active.get(key)||1)-1);if(!active.get(key))active.delete(key);total--;if(socket){socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null;try{socket.close();}catch{}}try{port.disconnect();}catch{}}
    function fail(){post({type:'error'});post({type:'close',code:1006,reason:'Battlescreen connection unavailable.',wasClean:false});dispose();}
    port.onDisconnect.addListener(dispose);
    port.onMessage.addListener(async m=>{
      if(disposed||!m||typeof m!=='object')return;
      try{
        if(m.type==='ping'){lastPing=Date.now();post({type:'pong'});return;}
        if(m.type==='open'){
          if(opening||socket)throw new Error('Already opened');opening=true;
          if(!Array.isArray(m.protocols)||m.protocols.length>8||m.protocols.some(p=>typeof p!=='string'||p.length>128))throw new Error('Protocols');
          const result=await api.scripting.executeScript({target:{tabId:s.tab.id,documentIds:[s.documentId]},world:'ISOLATED',func:readEndpoint});
          if(disposed)return;
          const endpoint=result[0]?.result;
          if(!endpoint||!matchesEndpoint(m.url,endpoint.ip,endpoint.port))throw new Error('Endpoint mismatch');
          socket=new Socket(m.url,m.protocols);socket.binaryType='arraybuffer';
          socket.onopen=()=>{opened=true;clearTimeout(deadline);post({type:'open',protocol:socket.protocol,extensions:socket.extensions});};
          socket.onmessage=e=>{if(typeof e.data==='string'){if(e.data.length>4194304)return fail();post({type:'message',data:e.data});}else if(e.data instanceof ArrayBuffer){if(e.data.byteLength>4194304)return fail();post({type:'message',bytes:Array.from(new Uint8Array(e.data))});}else fail();};
          socket.onerror=()=>post({type:'error'});
          socket.onclose=e=>{post({type:'close',code:e.code,reason:e.reason,wasClean:e.wasClean});dispose();};
        }else if(m.type==='send'){
          if(!opened||socket?.readyState!==1)throw new Error('Not open');
          if(socket.bufferedAmount>4194304)throw new Error('Backpressure');
          if(typeof m.data==='string'&&m.data.length<=1048576)socket.send(m.data);
          else if(Array.isArray(m.bytes)&&m.bytes.length<=1048576&&m.bytes.every(b=>Number.isInteger(b)&&b>=0&&b<=255))socket.send(Uint8Array.from(m.bytes));
          else throw new Error('Invalid payload');
          post({type:'sent',serial:m.serial});
        }else if(m.type==='close'){
          if(!socket)return dispose();
          if(m.code!==undefined&&m.code!==1000&&!(Number.isInteger(m.code)&&m.code>=3000&&m.code<=4999))throw new Error('Close code');
          if(typeof m.reason!=='string'||new TextEncoder().encode(m.reason).length>123)throw new Error('Close reason');
          socket.close(m.code,m.reason);
        }
      }catch{fail();}
    });
  });
}
