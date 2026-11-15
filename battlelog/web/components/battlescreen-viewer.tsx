import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Monitor, Radio, Square } from 'lucide-react';
import { Link } from 'wouter';
import { createTabMirror } from '../lib/tab-mirror';
export function BattlescreenViewer({compact=false}:{compact?:boolean}){
  const video=useRef<HTMLVideoElement>(null),frame=useRef<HTMLDivElement>(null),owner=useRef<ReturnType<typeof createTabMirror>|null>(null),mounted=useRef(false);
  const [active,setActive]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [zoom,setZoom]=useState(1);
  const supported=typeof navigator!=='undefined'&&!!navigator.mediaDevices?.getDisplayMedia;
  useEffect(()=>{
    mounted.current=true;
    owner.current=createTabMirror(()=>navigator.mediaDevices.getDisplayMedia({audio:false,video:{displaySurface:'browser',frameRate:{ideal:20,max:30}},selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude',surfaceSwitching:'exclude'} as DisplayMediaStreamOptions),stream=>{
      if(video.current){video.current.srcObject=stream;if(stream)void video.current.play().catch(()=>{if(mounted.current)setError('Press play in the viewer to show the selected tab.');});}
      setActive(!!stream);
    });
    return ()=>{mounted.current=false;owner.current?.dispose();};
  },[]);
  async function start(){setError('');setBusy(true);try{await owner.current?.start();}catch(e){if(mounted.current)setError(e instanceof DOMException&&e.name==='NotAllowedError'?'Tab sharing was cancelled or blocked. You can try again.':e instanceof Error?e.message:'Could not display that tab.');}finally{if(mounted.current)setBusy(false);}}
  async function fullscreen(){try{await frame.current?.requestFullscreen();}catch{setError('Fullscreen is unavailable in this browser.');}}
  return <section className={`panel battlescreen-viewer ${compact?'compact':''}`}>
    <header className="panel-head flex items-center justify-between gap-3 px-4 py-3"><span className="flex items-center gap-2"><Radio size={14}/> Battlescreen</span><span className={active?'text-green-400':'text-dim'}>{active?'LOCAL TAB VIEW':'NOT CONNECTED'}</span></header>
    <div ref={frame} className={`battlescreen-stage ${active?'active':''}`}>
      <video ref={video} autoPlay muted playsInline controls={active} className={active?'':'hidden'} style={{transform:`scale(${zoom})`}} aria-label="Locally shared Battlelog Battlescreen tab"/>
      {!active&&<div className="battlescreen-empty"><div className="tactical-reticle" aria-hidden><Monitor size={32}/></div><h2>Your battlefield. A second perspective.</h2><p>Open Battlescreen in Battlelog, then choose that tab to view it here.</p><span>LIVE VIEW AVAILABLE AFTER YOU CONNECT</span></div>}
      {active&&<button className="mirror-fullscreen" onClick={fullscreen} aria-label="Fullscreen Battlescreen"><Maximize2 size={18}/></button>}
    </div>
    <div className="p-4"><div className="flex flex-wrap gap-2"><a className="btn" href="https://battlelog.battlefield.com/bf4/" target="_blank" rel="noopener noreferrer">1. Open Battlelog <ExternalLink size={12}/></a><button className="btn btn-accent" disabled={!supported||busy||active} onClick={start}>{busy?'Choose the Battlelog tab…':'2. Show Battlescreen here'}</button>{active&&<button className="btn" onClick={()=>{owner.current?.stop();setZoom(1);}}><Square size={12}/> Stop sharing</button>}</div>
    {active && <label className="mt-3 flex items-center gap-3 text-xs">Viewer zoom {Math.round(zoom*100)}% <input aria-label="Battlescreen viewer zoom" type="range" min="1" max="2" step="0.1" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/><button className="underline" onClick={()=>setZoom(1)}>Reset</button></label>}
    {error&&<p role="alert" className="text-orange-300 text-sm mt-3">{error}</p>}
    <p className="text-xs text-dim mt-3">{supported?'Choose only the Battlescreen browser tab. This is a local view with no recording or upload. Control the map in Battlelog; keep that tab open. Sharing stops when you leave this page.':'Tab viewing needs a desktop browser with screen-sharing support. You can still use the official Battlescreen page on your gaming PC.'}</p>
    {compact&&<Link className="inline-block mt-3 text-xs text-accent" to="/bf4/battlescreen">Setup, requirements & troubleshooting →</Link>}</div>
  </section>;
}
