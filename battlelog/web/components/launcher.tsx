import { Link } from 'wouter';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Monitor, Play, Radio, ChevronDown, ChevronUp } from 'lucide-react';
import { useSettings } from './provider';
import { usePublishScreenStatus } from '../hooks/use-second-screen-status';
import { useLaunchStatus } from '../hooks/use-launch-status';
import { launchStage } from '../lib/launch-status';

const apps = { bf4: '1238860', bf1: '1238840', bf6: '2807960' };
const idleDelay = 4000;

export function Launcher() {
  const { game } = useSettings();
  const status = useLaunchStatus();
  usePublishScreenStatus(status);
  const [expanded, setExpanded] = useState(false);
  const [help, setHelp] = useState(false);
  const [steamGame, setSteamGame] = useState('');
  const dock = useRef<HTMLElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  function close() {
    window.clearTimeout(timer.current);
    if (document.activeElement !== handle.current && dock.current?.contains(document.activeElement)) {
      handle.current?.focus({ preventScroll: true });
    }
    setExpanded(false);
    setHelp(false);
  }

  function scheduleCollapse() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const element = document.activeElement;
      if (element !== handle.current && dock.current?.contains(element) && element?.matches(':focus-visible')) return;
      close();
    }, idleDelay);
  }

  function open() {
    setExpanded(true);
    scheduleCollapse();
  }

  useEffect(() => {
    if (!expanded) return;
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && dock.current?.contains(event.target)) return;
      close();
    }
    window.addEventListener('scroll', dismissOutside, true);
    window.addEventListener('pointerdown', dismissOutside, true);
    return () => {
      window.removeEventListener('scroll', dismissOutside, true);
      window.removeEventListener('pointerdown', dismissOutside, true);
    };
  }, [expanded]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const phase = status?.phase ?? 'idle';
  const stage = launchStage(phase);
  const tracked = status && phase !== 'idle';
  const error = ['error', 'unavailable', 'expired'].includes(phase);
  const title = tracked ? status.serverName || 'Battlefield 4 · server join'
    : steamGame === game ? 'Launch requested through Steam'
    : `Battlefield ${game === 'bf4' ? '4' : game === 'bf1' ? '1' : '6'} · ready when you are`;
  const message = tracked ? status.message
    : steamGame === game ? 'Check Steam and the game window. Game start is not confirmed.'
    : status ? 'Select a server to begin. Join Bridge is connected.'
    : 'Browse servers or pair your PC. Install Bridge for live join reports.';
  const badge = status?.queue ? `Queue #${status.queue}` : tracked ? phase : '';

  return <section ref={dock} className={`game-dock ${error ? 'game-dock-error' : ''}`} data-reborn-launch-dock data-expanded={expanded}
    aria-label="Game launch panel"
    onPointerMove={() => { if (expanded) scheduleCollapse(); }}
    onBlur={event => { if (expanded && !event.currentTarget.contains(event.relatedTarget)) scheduleCollapse(); }}
    onKeyDown={event => {
      if (event.key === 'Escape' && expanded) {
        event.preventDefault();
        close();
      } else if (expanded) scheduleCollapse();
    }}>
    <button ref={handle} type="button" className="dock-handle" aria-expanded={expanded} aria-controls="reborn-dock-content"
      onPointerEnter={event => { if (event.pointerType === 'mouse' && !expanded) open(); }}
      onClick={() => expanded ? close() : open()}>
      {expanded ? <ChevronDown size={15}/> : <ChevronUp size={15}/>}
      <span>Launcher</span>
      {badge && <span className="dock-handle-status">{badge}</span>}
    </button>
    <div id="reborn-dock-content" className="dock-content" hidden={!expanded}>
      <div className="dock-track" aria-label={`Launch stage: ${phase}`}><span style={{ width: `${stage * 25}%` }}/></div>
      <div className="dock-main">
        <div className="dock-icon"><Monitor size={24}/></div>
        <div className="dock-status">
          <div className="dock-eyebrow"><span className={status ? 'dock-dot connected' : 'dock-dot'}/>
            {tracked ? 'BF4 · Last Battlelog report' : status ? `Bridge ${status.bridge}` : 'PC COMPANION'}
            {status?.queue ? ` · QUEUE #${status.queue}` : ''}
          </div>
          <strong>{title}</strong>
          <p role="status">{message}</p>
        </div>
        <div className="dock-actions">
          <Link className="btn btn-accent" to={`/${game}/servers`} onClick={close}><Play size={13}/> Play</Link>
          <a className="btn" href={`/${game}/second-screen`} target="_blank" rel="noopener noreferrer"><Radio size={14}/> Second screen</a>
          <button type="button" className="btn dock-more" onClick={() => setHelp(value => !value)}
            aria-expanded={help} aria-controls="dock-help"><ChevronUp size={16}/><span className="sr-only">Launch options</span></button>
        </div>
      </div>
      {help && <div id="dock-help" className="dock-help">
        <strong className="font-display uppercase">Game manager</strong>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link className="btn" to={`/${game}/launcher`} onClick={close}>EA app · Pair & launch</Link>
          <a className="btn" href={`steam://run/${apps[game]}`} onClick={() => { setSteamGame(game); setHelp(false); }}>Launch {game.toUpperCase()} via Steam</a>
          <Link className="btn" to="/bf4/launch-doctor" onClick={close}>Launch Doctor</Link>
          <a className="btn" href="https://battlelog.battlefield.com/bf4/" target="_blank" rel="noopener noreferrer">Battlelog controls <ExternalLink size={12}/></a>
        </div>
        <p className="mt-3 text-xs text-dim">The four segments show stages reported by Battlelog. Queue cancellation and game prompts are in the official Battlelog tab.</p>
      </div>}
    </div>
    <span className="sr-only" role="status">{!expanded && tracked ? [badge, status.message].filter(Boolean).join('. ') : ''}</span>
  </section>;
}
