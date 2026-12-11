import { useLayoutEffect, useRef, useState } from 'react';
import { bf4GameId } from '../../social/bf4-server';
import { choosePC, launcherApi, openBridge, preferredPC, rememberPC, rememberServer, type LauncherDevice } from '../lib/launcher';
import type { ServerRow } from './server-bits';

function DirectJoin({ gameId, serverId }: { gameId: string; serverId: string }) {
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState('');
  const [choices, setChoices] = useState<LauncherDevice[]>([]);
  const [message, setMessage] = useState('');
  const [ticket, setTicket] = useState<{url: string; expires: number} | null>(null);
  const expires = ticket?.expires ?? 0;
  const [retry, setRetry] = useState(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useLayoutEffect(() => {
    if (!expires) return;
    const timer = window.setTimeout(() => {
      setTicket(null);
      setMessage('The request has expired. If BF4 did not start, try again.');
      setRetry(true);
    }, Math.max(0, expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expires]);

  async function join() {
    setBusy(true);
    setTicket(null);
    setMessage('');
    try {
      const listing = await launcherApi();
      if (!mounted.current) return;
      if (!listing.configured) throw new Error('Bridge signing is unavailable on this Reborn site.');
      const paired = (listing.devices ?? []).filter(device => !device.needsPairing);
      const device = choosePC(paired, choice || preferredPC());
      if (!device) {
        setChoices(paired);
        setMessage(paired.length ? 'Choose the PC you are using.' : 'Set up this PC to join from Reborn.');
        return;
      }
      setChoices([]);
      rememberPC(device.id);
      const result = await launcherApi({ action: 'direct-join', game: 'bf4', device: device.id, gameId });
      if (!mounted.current) return;
      if (!result.url?.startsWith('reborn://ticket/') || !result.expires || result.expires <= Date.now()) {
        throw new Error('The join request is unavailable. Try again.');
      }
      setTicket({url: result.url, expires: result.expires});
      setRetry(false);
      setMessage('Confirm in Windows, then check BF4 for server entry or queue. If Bridge did not open, use Set up this PC.');
      openBridge(result.url);
    } catch (error) {
      if (mounted.current) {
        setRetry(true);
        setMessage(error instanceof Error ? error.message : 'Unable to open Bridge.');
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return <div className="mt-3 space-y-2">
    {choices.length > 1 && <select className="bl-input w-full" aria-label="Gaming PC" value={choice} onChange={e => {
      setChoice(e.target.value); rememberPC(e.target.value);
    }}>
      <option value="">Choose this PC</option>
      {choices.map(device => <option key={device.id} value={device.id}>{device.name}</option>)}
    </select>}
    <button type="button" className="btn-primary w-full justify-center" disabled={busy} onClick={() => void join()}>
      {busy ? 'Opening Bridge…' : retry ? 'Try again' : 'Join server'}
    </button>
    {ticket && <button className="text-xs underline" onClick={() => openBridge(ticket.url)}>Open Bridge again</button>}
    {message && <p role="status" className="text-xs">{message}</p>}
    <a className="text-xs underline" href={'/bf4/launcher?server=' + encodeURIComponent(serverId)}
      onClick={() => rememberServer(serverId)}>Set up this PC</a>
  </div>;
}

export function JoinServer({ server }: { server: ServerRow }) {
  if (server.game !== 'bf4') return null;
  const gameId = bf4GameId(server.gameId);
  return gameId ? <DirectJoin key={gameId} gameId={gameId} serverId={server.id} /> :
    <p className="mt-3 text-xs text-dim">Direct join unavailable for this server.</p>;
}
