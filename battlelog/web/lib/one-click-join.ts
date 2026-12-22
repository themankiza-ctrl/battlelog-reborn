import { useEffect, useRef, useState } from 'react';
import { choosePC, launcherApi, openBridge, preferredPC, rememberPC, type LauncherDevice } from './launcher';

export function useOneClickJoin(gameId: string) {
  const active = useRef(false);
  const busy = useRef(false);
  const [status, setStatus] = useState<'idle' | 'preparing' | 'requested' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [devices, setDevices] = useState<LauncherDevice[]>([]);
  const [pc, setPc] = useState('');
  const [ticket, setTicket] = useState<{protocolUri: string; expires: number} | null>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    if (!ticket) return;
    const timer = window.setTimeout(() => {
      setTicket(null); setStatus('error'); setMessage('Request expired. If BF4 did not start, try again.');
    }, Math.max(0, ticket.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ticket]);
  async function joinServer() {
    if (busy.current) return;
    busy.current = true;
    setStatus('preparing'); setMessage(''); setTicket(null);
    try {
      const listing = await launcherApi();
      if (!active.current) return;
      if (!listing.configured) throw new Error('Bridge signing is unavailable on this site.');
      const paired = (listing.devices ?? []).filter(device => !device.needsPairing);
      const device = choosePC(paired, pc || preferredPC());
      if (!device) {
        setDevices(paired); setStatus('idle');
        setMessage(paired.length ? 'Choose the PC you are using.' : 'Set up this PC and pair it with your Reborn account.');
        return;
      }
      rememberPC(device.id); setDevices([]);
      const response = await fetch('/api/launcher/join-ticket', {
        method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({game: 'bf4', gameId, device: device.id, role: 'soldier'}),
      });
      const result = await response.json() as {protocolUri?: string; expires?: number; error?: string};
      if (!active.current) return;
      if (!response.ok) throw new Error(result.error || 'Unable to prepare a signed join request.');
      if (!result.protocolUri?.startsWith('bfreborn://ticket/') || !result.expires || result.expires <= Date.now()) {
        throw new Error('Request expired. Try again for a fresh signed link.');
      }
      setTicket({protocolUri: result.protocolUri, expires: result.expires});
      openBridge(result.protocolUri); setStatus('requested');
      setMessage('Confirm on Windows, then check BF4 for server entry or queue.');
    } catch (error) {
      if (active.current) { setStatus('error'); setMessage(error instanceof Error ? error.message : 'Bridge request failed.'); }
    } finally { busy.current = false; }
  }
  return {status, message, devices, pc, setPc, ticket, joinServer};
}
