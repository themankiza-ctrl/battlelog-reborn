import { t, tMessage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AccountForm } from '../components/account';
import { choosePC, clearPairing, clearServer, launcherApi, openBridge, pendingPairing, pendingServer, preferredPC, rememberPC, rememberServer,
  WINDOWS_BRIDGE_DOWNLOAD, type LauncherResult } from '../lib/launcher';

export default function LauncherPage() {
  const cache = useQueryClient();
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const [pairing] = useState(() => pendingPairing(window.location.hash));
  const requested = params.get('server') ?? '';
  const target = /^[a-z0-9_-]{1,128}$/i.test(requested) ? requested : '';
  const server = target ? '/bf4/servers/' + encodeURIComponent(target) : pendingServer();
  const [selected, setSelected] = useState(preferredPC);
  const [name, setName] = useState(t("My gaming PC"));
  const [store, setStore] = useState('ea');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState<LauncherResult | null>(null);
  const devices = useQuery({ queryKey: ['launcher-devices'], queryFn: () => launcherApi(), retry: false,
    // A refetch would replace the sign-in form while it still shows a new recovery code.
    refetchOnWindowFocus: false, refetchOnReconnect: false });
  const rows = devices.data?.devices ?? [];
  const device = rows.find(row => row.id === selected) ?? choosePC(rows, selected);

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (target) rememberServer(target);
  }, [target]);

  useEffect(() => {
    // Windows opens this page after confirming pairing, or after upgrading a paired PC.
    const ready = params.get('ready');
    if (!ready || !devices.data?.devices?.some(row => row.id === ready && !row.needsPairing)) return;
    clearPairing();
    rememberPC(ready);
    setSelected(ready);
    clearServer();
    window.location.replace(server ?? '/bf4/servers');
  }, [params, devices.data, server]);

  useEffect(() => {
    if (!ticket?.expires) return;
    const timer = window.setTimeout(() => {
      setTicket(null); setError(t("Request expired. Try again to get a fresh request."));
    }, Math.max(0, ticket.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ticket]);

  async function act(body: Record<string, unknown>) {
    setBusy(true); setTicket(null); setError('');
    try {
      const result = await launcherApi(body);
      if (result.url?.startsWith('reborn://ticket/')) {
        const url = result.url.replace('reborn://', 'bfreborn://');
        setTicket({ ...result, url });
        openBridge(url);
      }
      await cache.invalidateQueries({ queryKey: ['launcher-devices'] });
    } catch (e) { setError(tMessage((e as Error).message)); }
    finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <div className="panel p-6 space-y-3">
      <h1 className="font-display text-3xl uppercase">{t("Launcher settings")}</h1>
      <p>{t("Run Reborn Bridge Setup on your Windows gaming PC with Google Chrome installed. It registers browser links, finds BF4 and opens pairing on Reborn.")}</p>
      <a className="btn-primary" href={WINDOWS_BRIDGE_DOWNLOAD + (server ? '?server=' + encodeURIComponent(server.split('/').pop()!) : '')} download>{t("Download RebornBridge.exe")}</a>
      <p className="text-sm text-dim">{t("Already paired? Run the installer again to update or repair Bridge.")}</p>
      {server && <a className="btn" href={server}>{t("Return to selected server")}</a>}
    </div>
    {pairing && devices.isError && <div className="panel p-6 space-y-3 max-w-xl">
      <h2 className="font-display text-xl">{t("Pair this PC")}</h2>
      <p role="alert">{tMessage(devices.error.message)} <button className="underline" onClick={() => devices.refetch()}>{t("Retry")}</button></p>
      {devices.error.message.startsWith('Sign in') && <AccountForm/>}
    </div>}
    {pairing && devices.isSuccess && <form className="panel p-6 space-y-3" onSubmit={e => {
      e.preventDefault(); void act({ action: 'pair', ...pairing, name });
    }}>
      <h2 className="font-display text-xl">{t("Pair this PC")}</h2>
      <label className="block">{t("PC name")}<input className="bl-input block" value={name} required maxLength={40} onChange={e => setName(e.target.value)}/></label>
      <button disabled={busy} className="btn-primary">{t("Pair with my Reborn account")}</button>
      <p className="text-xs">{t("Confirm your account in Windows to finish setup.")}</p>
    </form>}
    {ticket?.url && <p role="status" className="panel p-4">{t("Waiting for Windows confirmation.")}{" "}<button className="underline" onClick={() => openBridge(ticket.url!)}>{t("Open Bridge")}</button></p>}
    {error && <p role="alert">{error}</p>}
    <div className="panel p-6 space-y-3">
      <h2 className="font-display text-xl">{t("Gaming PC")}</h2>
      {devices.isPending ? <p>{t("Loading devices…")}</p> : devices.isError ?
        <p role="alert">{tMessage(devices.error.message)} <button className="underline" onClick={() => devices.refetch()}>{t("Retry after signing in")}</button></p> :
        rows.length ? <>
          <select aria-label={t("Gaming PC")} className="bl-input" value={device?.id ?? ''} onChange={e => {
            setSelected(e.target.value); rememberPC(e.target.value); setTicket(null);
          }}>
            <option value="">{t("Choose this PC")}</option>
            {rows.map(row => <option key={row.id} value={row.id}>{row.name}{row.needsPairing ? t(" — pair again") : ''}</option>)}
          </select>
          <button className="btn" disabled={busy || !device} onClick={() => act({ action: 'revoke', device: device!.id })}>{t("Revoke selected PC")}</button>
          <details><summary>{t("Start BF4 without joining a server")}</summary>
            <select className="bl-input" aria-label={t("Game client")} value={store} onChange={e => setStore(e.target.value)}>
              <option value="ea">{t("EA app")}</option><option value="steam">Steam</option>
            </select>
            <button className="btn" disabled={busy || !device || device.needsPairing || !devices.data?.configured}
              onClick={() => act({ action: 'launch', device: device!.id, game: 'bf4', store })}>{t("Start BF4")}</button>
          </details>
        </> : <p>{t("Sign in to Reborn and run the installer to pair your first PC.")}</p>}
      <a className="btn" href="bfreborn://settings">{t("Reset local Go Bridge pairing")}</a>
      <p className="text-sm">{t("For a revoked PC, open the installed Bridge, unpair locally, then pair again.")}</p>
    </div>
  </section>;
}
