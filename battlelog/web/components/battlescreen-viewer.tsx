import { t, tMessage } from '../lib/i18n';
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { ExternalLink, Maximize2, Minimize2, Radio } from 'lucide-react';
import { Link } from 'wouter';
import { useDeviceSetting } from '../hooks/use-device-setting';
import { DEFAULT_MAP_FRAME, normalizeMapFrame, panLimits, type MapFrame } from '../lib/battlescreen-frame';
import { createTabMirror } from '../lib/tab-mirror';

const eventName = 'reborn:battlescreen';
const shareOptions = {
  audio: false,
  video: { displaySurface: 'browser', frameRate: { ideal: 20, max: 30 } },
  selfBrowserSurface: 'exclude',
  monitorTypeSurfaces: 'exclude',
  surfaceSwitching: 'exclude',
} as DisplayMediaStreamOptions;

type ViewerStatus = { name: string; players?: string };
type Drag = { pointer: number; startX: number; startY: number; frame: MapFrame };

export function BattlescreenViewer({ compact = false, status }: { compact?: boolean; status?: ViewerStatus }) {
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const helpId = useId();
  const owner = useRef<ReturnType<typeof createTabMirror> | null>(null);
  const drag = useRef<Drag | null>(null);
  const hideTimer = useRef<number | undefined>(undefined);

  const [saved, save] = useDeviceSetting('bl.battlescreen-frame.bf4', eventName, normalizeMapFrame);
  const [draft, setDraft] = useState<MapFrame | null>(null);
  const [showStatus, saveStatus] = useDeviceSetting('bl.battlescreen-status.bf4', eventName, value => value === true);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 });

  const supported = !!navigator.mediaDevices?.getDisplayMedia;
  const framing = draft ?? saved;
  const limits = panLimits(stageSize, videoSize, framing.zoom);
  const zoom = Math.round(framing.zoom * 100);

  useEffect(() => {
    let mounted = true;
    const mirror = createTabMirror(() => navigator.mediaDevices.getDisplayMedia(shareOptions), (stream, reason) => {
      const element = video.current;
      if (element) {
        element.srcObject = stream;
        if (stream) void element.play().catch(() => {
          if (mounted && element.srcObject === stream) setError(t("Video could not start. Stop sharing and reconnect."));
        });
      }
      if (!stream) {
        drag.current = null;
        setVideoSize({ width: 0, height: 0 });
      }
      setInterrupted(reason === 'ended');
      setActive(!!stream);
    });
    owner.current = mirror;
    return () => { mounted = false; owner.current = null; mirror.dispose(); };
  }, []);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    const updateFullscreen = () => {
      window.clearTimeout(hideTimer.current);
      setFullscreen(document.fullscreenElement === element);
      setControls(true);
      // Leaving fullscreen after sharing ended removes the button that had focus.
      if (!document.fullscreenElement) requestAnimationFrame(() => {
        if (document.activeElement === document.body) primary.current?.focus();
      });
    };
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => {
      observer.disconnect();
      window.clearTimeout(hideTimer.current);
      document.removeEventListener('fullscreenchange', updateFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!fullscreen || !active) return;
    setControls(true);
    hideTimer.current = window.setTimeout(() => setControls(false), 2300);
    return () => window.clearTimeout(hideTimer.current);
  }, [fullscreen, active]);

  useEffect(() => {
    const element = surface.current;
    if (!active || !element) return;
    function wheel(event: WheelEvent) {
      event.preventDefault();
      const change = -Math.sign(event.deltaY) * 0.1;
      setDraft(previous => normalizeMapFrame({ ...(previous ?? saved), zoom: (previous ?? saved).zoom + change }));
      setNotice('');
    }
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [active, saved.zoom, saved.x, saved.y]);

  function revealControls() {
    if (!fullscreen) return;
    setControls(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControls(false), 2300);
  }

  async function start() {
    const mirror = owner.current;
    if (!mirror || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try { await mirror.start(); }
    catch (cause) {
      if (owner.current !== mirror) return;
      setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
        ? t("Tab sharing was cancelled or blocked. Choose the Battlelog tab to try again.")
        : cause instanceof Error ? tMessage(cause.message) : t("Could not display that tab."));
    } finally {
      if (owner.current === mirror) setBusy(false);
    }
  }

  async function toggleFullscreen() {
    const element = stage.current;
    if (!element) return;
    setError('');
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else if (element.requestFullscreen) await element.requestFullscreen();
      else setError(t("Fullscreen is unavailable in this browser."));
    } catch {
      setError(t("Fullscreen is unavailable in this browser."));
    }
  }

  function edit(next: MapFrame) {
    setDraft(normalizeMapFrame(next));
    setNotice('');
  }

  function saveFrame(next: MapFrame, message: string) {
    revealControls();
    setNotice(save(next) ? message : t("Framing is saved for this visit."));
    setDraft(null);
  }

  function beginPan(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current || (!limits.x && !limits.y)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY, frame: framing };
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    edit({
      ...start.frame,
      x: limits.x ? start.frame.x + (event.clientX - start.startX) / limits.x : start.frame.x,
      y: limits.y ? start.frame.y + (event.clientY - start.startY) / limits.y : start.frame.y,
    });
  }

  function stopSharing() {
    owner.current?.stop();
    setError('');
  }

  const primaryLabel = busy ? t("Choose the Battlelog tab…") : interrupted || error ? t("Reconnect Battlescreen") : t("Show Battlescreen here");
  const saveDisabled = saved.zoom === framing.zoom && saved.x === framing.x && saved.y === framing.y;

  return <section aria-label={t("Battlescreen")} className={`panel battlescreen-viewer ${compact ? 'compact' : ''}`}>
    <header className="panel-head flex items-center justify-between gap-3 px-4 py-3">
      <span className="flex items-center gap-2"><Radio size={14}/>{" "}{t("Battlescreen")}</span>
      <span role="status" className={active ? 'text-good' : 'text-dim'}>
        {active ? t("Local tab view") : interrupted ? t("Sharing interrupted") : t("Not connected")}
      </span>
    </header>
    <div ref={stage} className={`battlescreen-stage ${active ? 'active' : ''}`} data-controls={controls ? 'visible' : 'hidden'}
      onPointerMove={revealControls} onPointerDown={revealControls}
      onPointerLeave={() => { if (fullscreen) setControls(false); }}>
      <div ref={surface} className="battlescreen-surface"
        hidden={!active} role="application" aria-label={t("Battlescreen map framing")} aria-describedby={helpId} tabIndex={0}
        data-pan={!!(limits.x || limits.y)} onPointerDown={beginPan} onPointerMove={pan}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          revealControls();
          const key = event.key;
          if (key === '+' || key === '=' || key === '-') {
            event.preventDefault();
            edit({ ...framing, zoom: framing.zoom + (key === '-' ? -0.1 : 0.1) });
          } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
            event.preventDefault();
            edit({ ...framing,
              x: framing.x + (key === 'ArrowLeft' ? -0.1 : key === 'ArrowRight' ? 0.1 : 0),
              y: framing.y + (key === 'ArrowUp' ? -0.1 : key === 'ArrowDown' ? 0.1 : 0),
            });
          }
        }}>
        <video ref={video} autoPlay muted playsInline
          onResize={event => setVideoSize({ width: event.currentTarget.videoWidth, height: event.currentTarget.videoHeight })}
          onLoadedMetadata={event => setVideoSize({ width: event.currentTarget.videoWidth, height: event.currentTarget.videoHeight })}
          style={{ transform: `translate(${framing.x * limits.x}px, ${framing.y * limits.y}px) scale(${framing.zoom})` }}
          aria-label={t("Locally shared Battlelog Battlescreen tab")}/>
      </div>
      {!active && <div className="battlescreen-empty">
        <h2>{interrupted ? t("Battlescreen sharing ended") : t("Connect Battlescreen")}</h2>
        <p>{interrupted ? t("Choose the Battlelog tab again to resume the view.") : t("Open Battlescreen in Battlelog, then choose that tab in the browser picker.")}</p>
        {fullscreen && <button className="btn btn-accent mt-4" disabled={!supported || busy} onClick={() => void start()}>{primaryLabel}</button>}
      </div>}
      {active && showStatus && status && <p className="battlescreen-status">
        <span>{status.name}</span>{status.players && <strong>{t("{0} players", status.players)}</strong>}
      </p>}
      {(active || fullscreen) && <div className="battlescreen-overlays">
        {fullscreen && active && <>
          <span className="battlescreen-overlay-zoom">{zoom}%</span>
          <button className="btn" type="button" disabled={saveDisabled} onClick={() => saveFrame(framing, t("Framing saved on this device."))}>{t("Save framing")}</button>
          <button className="btn" type="button" onClick={() => saveFrame(DEFAULT_MAP_FRAME, t("Framing reset."))}>{t("Reset framing")}</button>
        </>}
        <button className="mirror-fullscreen" type="button" onClick={() => void toggleFullscreen()}
          aria-label={fullscreen ? t("Exit Battlescreen fullscreen") : t("Fullscreen Battlescreen")}>
          {fullscreen ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}
        </button>
      </div>}
      {fullscreen && notice && <p className="battlescreen-notice" role="status">{notice}</p>}
      {fullscreen && error && <p className="battlescreen-error" role="alert">{error}</p>}
    </div>
    <div hidden={fullscreen} className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <a className="btn" href="https://battlelog.battlefield.com/bf4/" target="_blank" rel="noopener noreferrer">{t("Open Battlelog")}{" "}<ExternalLink size={12}/></a>
        {active ? <button className="btn" type="button" onClick={stopSharing}>{t("Stop sharing")}</button>
          : <button ref={primary} className="btn btn-accent" type="button" disabled={!supported || busy} onClick={() => void start()}>{primaryLabel}</button>}
      </div>
      {active && <>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex flex-wrap items-center gap-2">{t("Zoom {0}%", zoom)}
            <input aria-label={t("Battlescreen viewer zoom")} type="range" min="1" max="3" step="0.1" value={framing.zoom}
              onChange={event => edit({ ...framing, zoom: Number(event.target.value) })}/>
          </label>
          <button className="btn" type="button" disabled={saveDisabled} onClick={() => saveFrame(framing, t("Framing saved on this device."))}>{t("Save framing")}</button>
          <button className="btn" type="button" onClick={() => saveFrame(DEFAULT_MAP_FRAME, t("Framing reset."))}>{t("Reset framing")}</button>
        </div>
        <p id={helpId} className="text-xs text-dim">{t("Scroll to zoom and drag to pan. With the map focused, use +, − and arrow keys.")}</p>
        {status && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={showStatus}
          onChange={event => saveStatus(event.target.checked)}/>{" "}{t("Show server strip on map")}</label>}
      </>}
      {!fullscreen && error && <p role="alert" className="text-sm text-warn">{error}</p>}
      {!fullscreen && notice && <p role="status" className="text-xs text-dim">{notice}</p>}
      <p className="text-xs text-dim">{supported ? t("Sharing stays in this browser. Keep the Battlelog tab open to continue viewing the map.")
        : t("Use a desktop browser with tab-sharing support to view Battlescreen here.")}</p>
      {compact && <Link className="inline-block text-xs text-accent" to="/bf4/battlescreen">{t("Setup and troubleshooting")}</Link>}
    </div>
  </section>;
}
