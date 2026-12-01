import { Link } from 'wouter';
import { useState } from 'react';
import { ExternalLink, Monitor, Play, Radio, ChevronUp } from 'lucide-react';
import { useSettings } from './provider';
import { usePublishScreenStatus } from '../hooks/use-second-screen-status';
import { useLaunchStatus } from '../hooks/use-launch-status';
import { launchStage } from '../lib/launch-status';
const apps={bf4:'1238860',bf1:'1238840',bf6:'2807960'};
export function Launcher(){
  const {game}=useSettings(),status=useLaunchStatus();
  usePublishScreenStatus(status);
  const [help,setHelp]=useState(false),[steamGame,setSteamGame]=useState('');
  const tracked=status&&status.phase!=='idle';
  const phase=status?.phase||'idle',stage=launchStage(phase);
  const error=['error','unavailable','expired'].includes(phase);
  const title=tracked?(status.serverName||'Battlefield 4 · server join'):steamGame===game?'Launch requested through Steam':`Battlefield ${game==='bf4'?'4':game==='bf1'?'1':'6'} · ready when you are`;
  const message=tracked?status.message:steamGame===game?'Check Steam and the game window. Game start is not confirmed.':status?'Select a server to begin. Join Bridge is connected.':'Browse servers or pair your PC. Install Bridge for live join reports.';
  return <section className={`game-dock ${error?'game-dock-error':''}`} data-reborn-launch-dock aria-label="Game launch panel">
    <div className="dock-track" aria-label={`Launch stage: ${phase}`}><span style={{width:`${stage*25}%`}} /></div>
    <div className="dock-main"><div className="dock-icon"><Monitor size={24}/></div><div className="dock-status"><div className="dock-eyebrow"><span className={status?'dock-dot connected':'dock-dot'}/>{tracked?'BF4 · Last Battlelog report':status?`Bridge ${status.bridge}`:'PC COMPANION'}{status?.queue ? ` · QUEUE #${status.queue}`:''}</div><strong>{title}</strong><p role="status" aria-live="polite">{message}</p></div>
    <div className="dock-actions"><Link className="btn btn-accent" to={`/${game}/servers`}><Play size={13}/> Play</Link><a className="btn" href={`/${game}/second-screen`} target="_blank" rel="noopener noreferrer"><Radio size={14}/><span>Second screen</span></a><button className="btn dock-more" onClick={()=>setHelp(v=>!v)} aria-expanded={help} aria-controls="dock-help"><ChevronUp size={16}/><span className="sr-only">Launch options</span></button></div></div>
    {help&&<div id="dock-help" className="dock-help"><strong className="font-display uppercase">Game manager</strong><div className="flex flex-wrap gap-2 mt-3"><Link className="btn" to={`/${game}/launcher`} onClick={()=>setHelp(false)}>EA app · Pair & launch</Link><a className="btn" href={`steam://run/${apps[game]}`} onClick={()=>{setSteamGame(game);setHelp(false);}}>Launch {game.toUpperCase()} via Steam</a><Link className="btn" to="/bf4/launch-doctor" onClick={()=>setHelp(false)}>Launch Doctor</Link><a className="btn" href="https://battlelog.battlefield.com/bf4/" target="_blank" rel="noopener noreferrer">Battlelog controls <ExternalLink size={12}/></a></div><p className="text-xs text-dim mt-3">The four segments show reported stages: request, connect, load and game ready. They are not a download percentage. Queue cancellation and game prompts remain in the official Battlelog tab. BF4 tracking can continue while you browse other games.</p></div>}
  </section>;
}
