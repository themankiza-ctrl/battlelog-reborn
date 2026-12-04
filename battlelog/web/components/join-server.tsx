import { useLayoutEffect, useRef, useState } from 'react';
import { launcherApi, type LauncherDevice } from '../lib/launcher';
import { Link } from 'wouter';
import type { ServerRow } from './server-bits';

import { bf4GameId, bf4ServerUrl } from '../../social/bf4-server';
import { BF4JoinLink } from './bf4-join-link';

function DirectJoin({ gameId }: { gameId: string }) {
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<LauncherDevice[]>([]);
  const [pc, setPc] = useState('');
  const [message, setMessage] = useState('');
  const [ticket, setTicket] = useState<{url: string; expires: number} | null>(null);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useLayoutEffect(() => {
    if (!ticket) return;
    const timer = window.setTimeout(() => setTicket(null), Math.max(0, ticket.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ticket]);

  async function join() {
    setBusy(true);
    setMessage('');
    setTicket(null);
    try {
      const listing = await launcherApi();
      if (!active.current) return;
      const paired = (listing.devices ?? []).filter(device => !device.needsPairing);
      if (!listing.configured) throw new Error('Bridge signing is unavailable on this Reborn site.');
      if (!paired.length) throw new Error('Pair this PC in Bridge setup, then try again.');
      setDevices(paired);
      const device = paired.length === 1 ? paired[0].id : paired.find(device => device.id === pc)?.id;
      if (!device) { setMessage('Choose the PC you are using.'); return; }
      const result = await launcherApi({action: 'direct-join', device, game: 'bf4', gameId});
      if (!active.current) return;
      if (!result.url?.startsWith('reborn://ticket/') || !result.expires) throw new Error('Reborn could not prepare the join.');
      setTicket({url: result.url, expires: result.expires});
      window.location.assign(result.url);
    } catch (error) {
      if (active.current) setMessage(error instanceof Error ? error.message : 'Unable to open Bridge.');
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return <>
    {devices.length > 1 && <select className="bl-input w-full" aria-label="Gaming PC" value={pc} disabled={busy} onChange={e => { setPc(e.target.value); setTicket(null); }}>
      <option value="">Choose this PC</option>
      {devices.map(device => <option key={device.id} value={device.id}>{device.name}</option>)}
    </select>}
    <button type="button" className="btn-primary w-full justify-center" disabled={busy} onClick={() => void join()}>{busy ? 'Opening Bridge…' : 'Direct join (Windows)'}</button>
    {message && <p role="status" className="text-xs">{message}</p>}
    {ticket && <a className="text-xs underline" href={ticket.url}>Open Reborn Bridge again</a>}
    <p className="text-xs text-dim">Uses your paired Reborn Bridge. <a className="underline" href="/bf4/launcher#direct-join">Bridge setup</a></p>
  </>;
}

export function JoinServer({ server }: { server: ServerRow }) {
  if (server.game !== 'bf4') return null;

  const gameId = bf4GameId(server.gameId);
  const battlelogUrl = bf4ServerUrl(server.id);
  if (gameId) {
    return (
      <div className="mt-3 space-y-2">
        <DirectJoin key={gameId} gameId={gameId} />
        {battlelogUrl && <a className="text-xs underline" href={battlelogUrl} target="_blank" rel="noopener noreferrer" data-reborn-bf4-join>Join via Battlelog</a>}
      </div>
    );
  }

  if (!battlelogUrl) {
    return (
      <a className="btn w-full justify-center" href="https://battlelog.battlefield.com/bf4/servers/pc/" target="_blank" rel="noopener noreferrer">
        Find this server on Battlelog
      </a>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <BF4JoinLink id={server.id} label="Join via Battlelog" />
      <p className="text-xs text-dim">
        Confirm the join on Battlelog. <Link className="underline" to="/bf4/launcher#join-bridge">Bridge setup</Link>
      </p>
    </div>
  );
}
