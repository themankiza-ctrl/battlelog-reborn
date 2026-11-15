// MAIN world adapter. Only legacy /battlescreen sockets use the extension.
// All other WebSockets, including Battlelog's secure presence channel, stay native.
(() => {
  const Native=window.WebSocket,channel='reborn-battlescreen-v1',origin='https://battlelog.battlefield.com';
  if(!Native||Native.rebornBattlescreen)return;
  class BattleSocket extends EventTarget {
    constructor(url,protocols){
      super();this._url=url;this._state=0;this._protocol='';this._extensions='';this._buffered=0;this._binaryType='blob';this._pending=new Map();this._serial=0;this._chain=Promise.resolve();this._id=crypto.randomUUID();
      this.onopen=this.onmessage=this.onerror=this.onclose=null;
      this._listener=e=>{
        const m=e.data;if(e.source!==window||e.origin!==origin||!m||m.channel!==channel||m.direction!=='extension'||m.id!==this._id||this._state===3)return;
        if(m.type==='open'){if(this._state===2)return;this._state=1;this._protocol=m.protocol||'';this._extensions=m.extensions||'';this._emit(new Event('open'));}
        else if(m.type==='message'){let data=m.data;if(Array.isArray(m.bytes)){const bytes=Uint8Array.from(m.bytes);data=this.binaryType==='arraybuffer'?bytes.buffer:new Blob([bytes]);}this._emit(new MessageEvent('message',{data,origin:new URL(url).origin}));}
        else if(m.type==='error')this._emit(new Event('error'));
        else if(m.type==='sent'){this._buffered=Math.max(0,this._buffered-(this._pending.get(m.serial)||0));this._pending.delete(m.serial);}
        else if(m.type==='close')this._finish(m.code,m.reason,m.wasClean);
      };
      window.addEventListener('message',this._listener);
      this._timeout=setTimeout(()=>{this._post({type:'close',reason:''});this._emit(new Event('error'));this._finish(1006,'Battlescreen relay did not respond.',false);},20000);
      setTimeout(()=>{if(this._state===0)this._post({type:'open',url,protocols});else if(this._state===2)this._finish(1006,'Connection cancelled.',false);},0);
    }
    get url(){return this._url;}get readyState(){return this._state;}get protocol(){return this._protocol;}get extensions(){return this._extensions;}get bufferedAmount(){return this._buffered;}get binaryType(){return this._binaryType;}set binaryType(v){if(v==='blob'||v==='arraybuffer')this._binaryType=v;}
    _post(m){window.postMessage({channel,direction:'page',id:this._id,...m},origin);}
    _emit(e){if(e.type==='open')clearTimeout(this._timeout);this.dispatchEvent(e);const fn=this['on'+e.type];if(typeof fn==='function')fn.call(this,e);}
    _finish(code=1006,reason='',wasClean=false){if(this._state===3)return;this._state=3;clearTimeout(this._timeout);window.removeEventListener('message',this._listener);this._pending.clear();this._buffered=0;this._emit(new CloseEvent('close',{code,reason,wasClean}));}
    send(value){
      if(this._state===0)throw new DOMException('WebSocket is connecting.','InvalidStateError');if(this._state!==1)return;
      let data=value;if(!(data instanceof Blob)&&!(data instanceof ArrayBuffer)&&!ArrayBuffer.isView(data))data=String(data);
      // Snapshot mutable buffers at send time, preserving order with Blob conversion.
      if(data instanceof ArrayBuffer)data=data.slice(0);else if(ArrayBuffer.isView(data))data=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
      const size=typeof data==='string'?new TextEncoder().encode(data).length:data instanceof Blob?data.size:data.byteLength;
      if(size>1048576||this._buffered+size>4194304)throw new DOMException('Battlescreen send buffer limit exceeded.','QuotaExceededError');
      const serial=++this._serial;this._pending.set(serial,size);this._buffered+=size;
      this._chain=this._chain.then(async()=>{if(data instanceof Blob)data=await data.arrayBuffer();if(this._state===3)return;this._post(typeof data==='string'?{type:'send',data,serial}:{type:'send',bytes:Array.from(new Uint8Array(data)),serial});}).catch(()=>{this._emit(new Event('error'));this.close();});
    }
    close(code,reason=''){
      if(code!==undefined&&code!==1000&&!(Number.isInteger(code)&&code>=3000&&code<=4999))throw new DOMException('Invalid close code.','InvalidAccessError');
      reason=String(reason);if(new TextEncoder().encode(reason).length>123)throw new DOMException('Close reason exceeds 123 bytes.','SyntaxError');
      if(this._state>=2)return;this._state=2;this._chain=this._chain.then(()=>this._post({type:'close',code,reason}));
      clearTimeout(this._timeout);this._timeout=setTimeout(()=>this._finish(1006,'Close timed out.',false),5000);
    }
  }
  function RebornWebSocket(url,protocols){
    if(!new.target)throw new TypeError('WebSocket requires new.');
    const parsed=new URL(String(url),location.href);
    if(parsed.protocol!=='ws:'||parsed.pathname!=='/battlescreen')return protocols===undefined?new Native(url):new Native(url,protocols);
    if(parsed.username||parsed.password||parsed.search||parsed.hash)throw new DOMException('Invalid Battlescreen URL.','SyntaxError');
    const list=protocols===undefined?[]:typeof protocols==='string'?[protocols]:Array.from(protocols);
    if(list.some(p=>typeof p!=='string'||!p.length||!/^[-!#$%&'*+.^_`|~0-9A-Za-z]+$/.test(p))||new Set(list).size!==list.length)throw new DOMException('Invalid protocols.','SyntaxError');
    return new BattleSocket(parsed.href,list);
  }
  RebornWebSocket.prototype=BattleSocket.prototype;
  Object.defineProperty(RebornWebSocket,Symbol.hasInstance,{value:value=>value instanceof Native||value instanceof BattleSocket});
  for(const [name,value]of Object.entries({CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3})){Object.defineProperty(RebornWebSocket,name,{value});Object.defineProperty(BattleSocket.prototype,name,{value});}
  Object.defineProperty(RebornWebSocket,'rebornBattlescreen',{value:true});window.WebSocket=RebornWebSocket;
})();
