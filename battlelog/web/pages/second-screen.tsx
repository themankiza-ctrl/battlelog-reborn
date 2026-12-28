import { t, dateLocale, tMessage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize, Minimize, Settings2 } from 'lucide-react';
import { Link, useSearchParams } from 'wouter';
import { BattlescreenViewer } from '../components/battlescreen-viewer';
import { Panel } from '../components/bits';
import { LoadoutCards } from '../components/loadout-cards';
import { UnlockReminders } from '../components/unlock-reminders';
import { WeaponProgressPanel } from '../components/weapon-progress-panel';
import { useScreenSettings } from '../components/layout-settings';
import { useGame } from '../components/provider';
import { useSecondScreenStatus } from '../hooks/use-second-screen-status';
import { GAMES } from '../lib/games';
import { bf6FeedView } from '../lib/server-feed';
import type { ScreenSettings } from '../lib/dashboard-settings';
import { useServerDetail } from '../queries/servers';

const arrangements = {
  'map-left': 'lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]',
  'map-right': 'lg:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]',
  stacked: '',
};

export default function SecondScreenPage() {
  const game = useGame();
  return <SecondScreen key={game} />;
}

function SecondScreen() {
  const game = useGame(), settingsRef = useRef<HTMLElement>(null);
  const [settings, save] = useScreenSettings(game);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState('');
  const status = useSecondScreenStatus(game);
  const [params, setParams] = useSearchParams();
  const loadoutsOpen = params.get('view') === 'loadouts';
  const requested = params.get('server');
  function choose(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const serverId = requested && /^[a-z0-9][\w.:-]{0,79}$/i.test(requested) ? requested
    : !requested && status?.server && /^[a-f0-9-]{36}$/i.test(status.server) ? status.server : null;
  const trackedStatus = !requested || status?.server.toLowerCase() === serverId?.toLowerCase() ? status : null;
  const server = useServerDetail(game, settings.view !== 'battlelog' ? serverId : null, 30_000);
  const feedView = game === 'bf6' ? bf6FeedView(server.data?.feed, server.isError, Date.now()) : null;
  const row = feedView?.expired ? null : server.data?.server;
  const serverName = row?.name || trackedStatus?.serverName;
  const players = row && row.countsKnown?.players !== false
    ? String(row.players) + (row.countsKnown?.maxPlayers !== false && row.maxPlayers > 0 ? ' / ' + row.maxPlayers : '')
    : undefined;

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === settingsRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  async function toggleFullscreen() {
    setError('');
    try {
      if (fullscreen) await document.exitFullscreen();
      else if (settingsRef.current?.requestFullscreen) await settingsRef.current.requestFullscreen();
      else setError(t("Use your browser’s fullscreen controls."));
    } catch {
      setError(t("Fullscreen is unavailable. The second-screen view is still open."));
    }
  }

  return <main ref={settingsRef} className="reborn-second-screen min-h-dvh bg-panel2 text-ink">
    <div className="mx-auto max-w-[1480px] space-y-4 p-3 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-display text-xs uppercase tracking-wider text-accent">{GAMES[game].name}</p>
          <h1 className="font-display text-2xl uppercase sm:text-3xl">{t("Second screen")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link className="btn" to={`/${game}`}>{t("Back to Reborn")}</Link>
          <a className="btn" href={`/${game}/settings?tab=screen`} target="_blank" rel="noopener noreferrer"><Settings2 size={14}/>{" "}{t("Settings")}</a>
          <button className="btn btn-accent" type="button" onClick={() => void toggleFullscreen()}>
            {fullscreen ? <Minimize size={15}/> : <Maximize size={15}/>}
            {fullscreen ? t("Exit fullscreen") : t("Fullscreen")}
          </button>
        </div>
      </header>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Second-screen panels")}>
        <button type="button" className="section-tab" aria-pressed={!loadoutsOpen}
          onClick={() => choose('view', '')}>{game === 'bf4' ? t("Server and Battlescreen") : t("Server status")}</button>
        <button type="button" className="section-tab" aria-pressed={loadoutsOpen}
          onClick={() => choose('view', 'loadouts')}>{t("Loadouts and progress")}</button>
      </div>
      {loadoutsOpen && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <LoadoutCards game={game} selectedName={params.get('loadout')} onSelect={name => choose('loadout', name)}/>
        <div className="min-w-0 space-y-4">
          <UnlockReminders game={game} compact/>
          <WeaponProgressPanel game={game}/>
        </div>
      </div>}
      <div hidden={loadoutsOpen} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm text-dim">
        {game === 'bf4' && <label className="flex flex-wrap items-center gap-2">{t("View")}
          <select className="bl-input" value={settings.view}
            onChange={event => save({ ...settings, view: event.target.value as ScreenSettings['view'] })}>
            <option value="combined">{t("Battlescreen and status")}</option>
            <option value="battlelog">{t("Battlescreen only")}</option>
            <option value="status">{t("Status only")}</option>
          </select>
        </label>}
        <span>{t("Move this window to your other monitor, then choose Fullscreen.")}</span>
      </div>
      {error && <p role="alert" className="text-sm text-dim">{error}</p>}
      <div className={'grid grid-cols-1 items-start gap-4 ' + (settings.view === 'combined' ? arrangements[settings.arrangement] : '')}>
        {settings.view !== 'status' && <BattlescreenViewer status={serverName ? { name: serverName, players } : undefined}/>}
        {settings.view !== 'battlelog' && <div className={'min-w-0 space-y-4 ' +
          (settings.view === 'combined' && settings.arrangement === 'map-right' ? 'lg:order-first' : '')}>
          <Panel title={t("Server status")} bodyClass="space-y-3 p-4 sm:p-5">
            <div className={settings.largeText ? 'text-2xl' : 'text-lg'}>
              <strong className="break-words">{row?.name || trackedStatus?.serverName || (requested ? t("Selected server") : t("No server selected"))}</strong>
            </div>
            {(row?.map || trackedStatus?.map) && <p className={settings.largeText ? 'text-lg' : 'text-sm'}>{row?.map || trackedStatus?.map}</p>}
            {row && <dl className="grid grid-cols-2 gap-3 border-y border-line py-3">
              <div><dt className="text-xs text-dim">{t("Players")}</dt><dd>{row.countsKnown?.players === false ? '—' : row.players}{row.countsKnown?.maxPlayers === false || row.maxPlayers < 1 ? '' : ' / ' + row.maxPlayers}</dd></div>
              <div><dt className="text-xs text-dim">{t("Mode")}</dt><dd>{row.mode || '—'}</dd></div>
            </dl>}
            {serverId && server.isFetching && <p className="text-xs text-dim">{t("Checking server data…")}</p>}
            {feedView?.feed?.state === 'unavailable'
              ? <p className="text-sm text-dim">{tMessage(feedView.feed.message || "Portal data is unavailable.")}</p>
              : server.isError && <p className="text-sm text-dim">{t("The provider could not refresh this server.")}</p>}
            {feedView?.feed?.state === 'stale' && <p className="text-sm text-dim">{t("Saved Portal snapshot{0}", feedView.feed.fetchedAt ? ' · ' + new Date(feedView.feed.fetchedAt).toLocaleTimeString(dateLocale) : '')}</p>}
            <Link className="btn" to={`/${game}/servers`}>{t("Server browser")}{" "}<ExternalLink size={13}/></Link>
          </Panel>
          {game === 'bf4' && <Panel title={t("Bridge status")} bodyClass="space-y-2 p-4 sm:p-5">
            {trackedStatus ? <>
              <p className={settings.largeText ? 'text-xl' : 'text-base'}>{trackedStatus.phase === 'playing' ? t("Game ready") : t(trackedStatus.phase).replace(/^./, letter => letter.toUpperCase())}
                {trackedStatus.queue ? t(" · Queue #{0}", trackedStatus.queue) : ''}</p>
              <p className="text-xs text-dim">{t("Last report from another Reborn tab · {0}", new Date(trackedStatus.receivedAt).toLocaleTimeString(dateLocale))}</p>
            </> : <p className="text-sm text-dim">{requested
              ? t("Start a Bridge join for this server in another Reborn tab to see its status.")
              : t("Open a BF4 server with Bridge in another Reborn tab in this browser.")}</p>}
          </Panel>}
        </div>}
      </div>
      </div>
    </div>
  </main>;
}
