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
export const WINDOWS_BRIDGE_DOWNLOAD = '/downloads/Reborn-BF4-Bridge-Windows.zip';
export const BROWSER_BRIDGE_DOWNLOAD = '/downloads/Reborn-BF4-Join-Bridge-beta-0.4.2.zip';

