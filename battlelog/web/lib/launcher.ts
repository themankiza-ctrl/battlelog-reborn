export type LauncherDevice = { id: string; name: string; created: number; needsPairing: boolean };
export type LauncherResult = { devices?: LauncherDevice[]; configured?: boolean; url?: string; expires?: number; error?: string };
export async function launcherApi(body?: unknown): Promise<LauncherResult> {
  const response = await fetch('/api/launcher', {
    method: body ? 'POST' : 'GET', credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json() as LauncherResult;
  if (!response.ok) throw new Error(data.error || 'Launcher request failed.');
  return data;
}
export const WINDOWS_BRIDGE_DOWNLOAD = '/downloads/RebornBridge.exe';
export const BROWSER_BRIDGE_DOWNLOAD = '/downloads/Reborn-BF4-Join-Bridge-beta-0.4.2.zip';


const pcKey = 'reborn.quickJoin.pc';
const destinationKey = 'reborn.quickJoin.server';

function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function setPreference(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* Joining still works without persistent preferences. */ }
}

export const preferredPC = () => readPreference(pcKey) || '';
export const rememberPC = (id: string) => setPreference(pcKey, id);

export function choosePC(devices: LauncherDevice[], preferred: string) {
  const paired = devices.filter(device => !device.needsPairing);
  return paired.find(device => device.id === preferred) ?? (paired.length === 1 ? paired[0] : undefined);
}

export function rememberServer(id: string) {
  setPreference(destinationKey, JSON.stringify({ id, time: Date.now() }));
}
export function pendingServer() {
  try {
    const entry = JSON.parse(readPreference(destinationKey) || 'null');
    if (typeof entry?.id === 'string' && /^[a-z0-9_-]{1,128}$/i.test(entry.id) &&
        Date.now() - entry.time >= 0 && Date.now() - entry.time < 3600000) {
      return '/bf4/servers/' + encodeURIComponent(entry.id);
    }
  } catch { /* Ignore incomplete or obsolete storage. */ }
  return null;
}
export const clearServer = () => setPreference(destinationKey, null);

// Signing in with Steam leaves the page, so an unfinished pairing has to survive the round trip in this tab.
const pairingKey = 'reborn.bridge.pairing';
export type Pairing = { device: string; challenge: string };

export function pendingPairing(hash = ''): Pairing | null {
  const link = new URLSearchParams(hash.slice(1));
  const valid = (value: Partial<Pairing> | null): value is Pairing =>
    /^[a-f0-9-]{36}$/.test(value?.device ?? '') && /^[a-f0-9]{64}$/.test(value?.challenge ?? '');
  const fresh = { device: link.get('device') ?? '', challenge: link.get('challenge') ?? '' };
  try {
    if (valid(fresh)) {
      sessionStorage.setItem(pairingKey, JSON.stringify({ ...fresh, time: Date.now() }));
      return fresh;
    }
    const saved = JSON.parse(sessionStorage.getItem(pairingKey) || 'null');
    if (valid(saved) && Date.now() - (saved as Pairing & { time: number }).time < 1800000) {
      return { device: saved.device, challenge: saved.challenge };
    }
    sessionStorage.removeItem(pairingKey);
  } catch { /* Pairing still works in this page without storage. */ }
  return valid(fresh) ? fresh : null;
}
export function clearPairing() {
  try { sessionStorage.removeItem(pairingKey); } catch { /* Nothing was stored. */ }
}

// Keep the Reborn page available if Windows has no registered protocol handler.
export function openBridge(url: string) {
  if (!url.startsWith('reborn://ticket/') && !url.startsWith('bfreborn://ticket/')) throw new Error('Invalid Bridge request.');
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Reborn Bridge handoff';
  frame.src = url;
  document.body.append(frame);
  window.setTimeout(() => frame.remove(), 60000);
}
