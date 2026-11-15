import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import type { ServerRow } from './server-bits';
import { launcherApi, type LauncherResult } from '../lib/launcher';
const guid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function JoinServer({ server }: { server: ServerRow }) {
  const [expanded, setExpanded] = useState(false), [selected, setSelected] = useState('');
  const [ticket, setTicket] = useState<LauncherResult | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [now, setNow] = useState(Date.now());
  const devices = useQuery({ queryKey: ['launcher-devices'], queryFn: () => launcherApi(), enabled: expanded, retry: false });
  useEffect(() => {
    if (!ticket) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticket]);
  if (server.game !== 'bf4') return null;
  if (!guid.test(server.id)) return <p className="text-xs text-dim mt-2">Direct join needs a BF4 Battlelog server GUID. Select this server in the Battlelog live source.</p>;
  const rows = devices.data?.devices || [], device = rows.find(d => d.id === selected) || rows.find(d => !d.needsPairing);
  const expired = (ticket?.expires || 0) <= now;
  async function prepare() {
    if (!device) return;
    setBusy(true); setError(''); setTicket(null);
    try { const result = await launcherApi({ action: 'join', device: device.id, game: 'bf4', store: 'ea', server: server.id }); setNow(Date.now()); setTicket(result); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="panel p-3 space-y-3 mt-3">
    <button className="btn-primary w-full justify-center" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>▶ Join server · EA app</button>
    {expanded && <div className="space-y-3 text-sm">
      <p className="text-xs text-dim">Requires Launcher beta 0.3 and the Join Bridge in your default Chrome/Edge browser. Confirm your EA soldier on the official page. Bridge 0.3.2 shows launch stages and queue position in Reborn’s bottom game bar in the same browser.</p>
      <Link className="text-accent underline text-xs" to="/bf4/launcher">Download / setup launcher and bridge</Link>
      {devices.isPending ? <p>Loading PCs…</p> : devices.isError ? <p role="alert">{devices.error.message} <button className="underline" onClick={() => devices.refetch()}>Retry after signing in</button></p> : !rows.length ? <p>Pair your PC on the launcher page first.</p> : <>
        <select className="bl-input w-full" aria-label="PC for server join" value={device?.id || ''} onChange={e => { setSelected(e.target.value); setTicket(null); }}>
          {!device && <option value="">Choose a paired PC</option>}{rows.map(d => <option key={d.id} value={d.id}>{d.name}{d.needsPairing ? ' — pair again' : ''}</option>)}
        </select>
        <button className="btn w-full" disabled={busy || !device || device.needsPairing || !devices.data?.configured} onClick={prepare}>{busy ? 'Preparing…' : 'Prepare join request'}</button>
      </>}
      {ticket?.url && <div role="status"><p className="text-xs mb-2">{expired ? 'Request expired. Prepare a new one.' : `Ready for ${Math.max(0, Math.ceil(((ticket.expires || 0) - now) / 1000))} seconds.`}</p>{!expired && <a className="btn-primary" href={ticket.url}>Open Reborn Launcher</a>}</div>}
      {error && <p role="alert" className="text-orange-300">{error}</p>}
    </div>}
  </div>;
}
