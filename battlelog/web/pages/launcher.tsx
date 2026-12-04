import { Link } from 'wouter';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BROWSER_BRIDGE_DOWNLOAD, WINDOWS_BRIDGE_DOWNLOAD, launcherApi as api, type LauncherResult as Result } from '../lib/launcher';
export default function LauncherPage() {
    const cache = useQueryClient();
    const [bootstrap] = useState(() => { const p = new URLSearchParams(window.location.hash.slice(1)); return { device: p.get('device'), challenge: p.get('challenge') }; });
    const [name, setName] = useState('My gaming PC'), [selected, setSelected] = useState(''), [store, setStore] = useState<'ea' | 'steam'>('ea'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [ticket, setTicket] = useState<Result | null>(null), [now, setNow] = useState(Date.now());
    const devices = useQuery({ queryKey: ['launcher-devices'], queryFn: () => api(), retry: false });
    useEffect(() => { if (bootstrap.device || bootstrap.challenge)
        window.history.replaceState(null, '', window.location.pathname + window.location.search); }, [bootstrap]);
    useEffect(() => {
        const section = window.location.hash;
        if (section !== '#direct-join' && section !== '#join-bridge') return;
        const frame = window.requestAnimationFrame(() => document.getElementById(section.slice(1))?.scrollIntoView());
        return () => window.cancelAnimationFrame(frame);
    }, []);
    useEffect(() => { if (!ticket)
        return; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [ticket]);
    const rows = devices.data?.devices || [], device = rows.find(d => d.id === selected) || rows.find(d => !d.needsPairing);
    const pairing = !!bootstrap.device && !!bootstrap.challenge;
    async function act(body: unknown) { setBusy(true); setError(''); setTicket(null); try {
        const result = await api(body);
        setNow(Date.now());
        if (result.url)
            setTicket(result);
        await cache.invalidateQueries({ queryKey: ['launcher-devices'] });
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    const expired = !!ticket?.expires && ticket.expires <= now;
    return <section className="space-y-5">
 <div id="direct-join" className="panel scroll-mt-28 p-6 space-y-3">
  <h1 className="font-display text-3xl uppercase">Reborn BF4 Bridge for Windows</h1>
  <p>Join the selected BF4 server directly from Reborn. Use the same Bridge package for direct join, the Battlelog extension and Battlescreen.</p>
  <a className="btn-primary" href={WINDOWS_BRIDGE_DOWNLOAD} download>Download Reborn Bridge for Windows</a>
  <ol className="list-decimal pl-5 space-y-2 text-sm">
    <li>Exit any older companion from the system tray. Extract the ZIP and run <strong>BUILD-AND-RUN.cmd</strong>.</li>
    <li>Choose <strong>Install / register browser links</strong>. Pair this PC with your Reborn account if needed. Existing pairings carry over.</li>
    <li>Sign in to the game client. With BF4 closed, select a server in Reborn, click <strong>Direct join (Windows)</strong> and confirm in Bridge. If Bridge cannot find the game, use <strong>Choose bf4.exe for direct join</strong>.</li>
  </ol>
 </div>
 <div id="join-bridge" className="panel scroll-mt-28 p-6 space-y-3">
  <h2 className="font-display text-2xl uppercase">Battlelog browser extension</h2>
  <p className="text-dim">Choose a BF4 server in Reborn and confirm the join on official Battlelog. The Chrome or Edge extension adds queue and launch status.</p>
  <a className="btn-primary" href={BROWSER_BRIDGE_DOWNLOAD} download>Download extension only</a> <Link className="btn" to="/bf4/launch-doctor">Launch Doctor</Link>
  <ol className="list-decimal pl-5 space-y-2 text-sm">
   <li>Extract the ZIP. Open <strong>chrome://extensions</strong> or <strong>edge://extensions</strong>, enable Developer mode and choose <strong>Load unpacked</strong>. Select the <strong>RebornJoinBridge</strong> folder.</li>
   <li>In that browser profile, sign in to Battlelog with your EA account and select your BF4 PC soldier. Keep EA app signed in.</li>
   <li>In Reborn, choose <strong>Join via Battlelog</strong>. Check your soldier and confirm on the Battlelog tab.</li>
  </ol>
  <p className="text-xs text-dim">Updating? Remove the old unpacked Bridge or replace its folder and reload the extension. Refresh both tabs. If the Reborn panel is unavailable, use Battlelog’s own Join button.</p>
 </div>
 <details className="panel p-6" open={pairing || undefined}>
 <summary className="cursor-pointer font-display text-xl uppercase">PC pairing and launch settings</summary>
 <p className="text-sm text-dim mt-3">Use the companion to start BF4 through EA app or Steam and return to the game window.</p>
 <a className="btn-primary my-4" href={WINDOWS_BRIDGE_DOWNLOAD} download>Download Windows Bridge</a>
 <p className="text-xs text-dim mb-4">Windows 10/11 · .NET Framework 4.8 Developer Pack · builds the companion from source on your PC.</p>
 <div className="grid lg:grid-cols-2 gap-5"><div className="panel p-6 space-y-4"><h2 className="text-xl font-display uppercase">Connect your PC</h2><ol className="list-decimal pl-5 space-y-3 text-sm"><li>Extract the ZIP and run <strong>BUILD-AND-RUN.cmd</strong>.</li><li>Click <strong>Install / register browser links</strong>. No administrator access is required.</li><li>For EA app launch, choose your installed <strong>bf4.exe</strong> in the launcher. It reads the local installer manifest; it does not run that executable directly.</li><li>Click <strong>Pair with my Reborn account</strong>. Sign in to Reborn using Com Center if needed.</li><li>Authorize below, open the signed pairing link and confirm the account name in the Windows prompt.</li></ol><p className="text-xs text-dim">Only start pairing from the launcher installed on your own PC. Sign in with your Reborn account to pair this PC.</p>
 {pairing && <form className="border-t border-line pt-4 space-y-3" onSubmit={e => { e.preventDefault(); void act({ action: 'pair', device: bootstrap.device, challenge: bootstrap.challenge, name }); }}><label className="block text-sm">Name this PC<input className="bl-input block w-full mt-2" value={name} onChange={e => setName(e.target.value)} required maxLength={40}/></label><button className="btn-primary" disabled={busy}>Authorize pairing with my account</button><p className="text-xs text-dim">If you refresh this page before pairing finishes, reopen it from the Windows launcher.</p></form>}
 </div><div className="panel p-6 space-y-4"><h2 className="text-xl font-display uppercase">Your devices</h2>{devices.isPending ? <p>Loading devices…</p> : devices.isError ? <p role="alert">{devices.error.message} <button className="underline" onClick={() => devices.refetch()}>Retry after signing in</button></p> : <>{!rows.length ? <p className="text-dim">No PCs registered yet. Start pairing from the downloaded launcher.</p> : <><select className="bl-input w-full" aria-label="Gaming PC" value={device?.id || ''} onChange={e => { setSelected(e.target.value); setTicket(null); }}>{!device && <option value="">Choose a PC</option>}{rows.map(d => <option key={d.id} value={d.id}>{d.name}{d.needsPairing ? ' — pair again' : ''}</option>)}</select><p className="text-xs text-dim">Registration does not mean the PC is online. Complete the Windows confirmation before launching.</p><label className="block text-sm">Game client<select className="bl-input block w-full mt-2" value={store} onChange={e => { setStore(e.target.value as 'ea' | 'steam'); setTicket(null); }}><option value="ea">EA app</option><option value="steam">Steam</option></select></label><button className="btn-primary" disabled={busy || !device || device.needsPairing || !devices.data.configured} onClick={() => act({ action: 'launch', device: device!.id, game: 'bf4', store })}>Prepare BF4 launch</button><button className="block text-sm text-dim underline" disabled={busy || !device} onClick={() => act({ action: 'revoke', device: device!.id })}>Revoke selected PC</button></>}{!devices.data.configured && <p>Launcher signing is unavailable. Contact the site owner.</p>}</>}
 {ticket?.url && <div className="border border-accent p-4 space-y-3" role="status"><p>{expired ? 'This request expired. Prepare a new one.' : 'Request ready. Open it on the paired PC:'}</p>{!expired && <a href={ticket.url} className="btn-primary">Open Reborn Launcher</a>}<p className="text-xs text-dim">Valid for {Math.max(0, Math.ceil(((ticket.expires || 0) - now) / 1000))} seconds. Your browser may ask permission to open the launcher.</p></div>}
 {error && <p role="alert" className="text-orange-300">{error}</p>}
 </div></div></details><div id="battlescreen" className="panel p-6 space-y-4"><p className="text-xs uppercase tracking-widest text-accent">Second-screen support · Bridge 0.4.2</p><h2 className="font-display text-2xl uppercase">Bring back Battlescreen</h2><p className="text-sm text-dim max-w-3xl">Use Battlefield 4’s live tactical map on a second monitor. Join Bridge now includes a connection fix inspired by HumanBurger’s BF4 Battlescreen Fix. The map runs on official Battlelog while you play BF4 on PC.</p><ol className="list-decimal pl-5 space-y-2 text-sm"><li>Install or reload <strong>Join Bridge 0.4.2</strong> in Chrome / Edge 116 or newer, then refresh Battlelog. If you already have HumanBurger’s standalone fix installed, disable it while testing the integrated version.</li><li>Join a BF4 multiplayer match and sign in to Battlelog with the same EA account.</li><li>On Battlelog, click <strong>Battlescreen</strong> in its bottom game bar, then move that page to your second monitor.</li></ol><div className="flex flex-wrap gap-3"><a className="btn-primary" href="https://battlelog.battlefield.com/bf4/" target="_blank" rel="noopener noreferrer">Open Battlelog</a><a className="btn-primary" href="/downloads/Reborn-BF4-Join-Bridge-beta-0.4.2.zip" download>Download bridge 0.4.2</a></div><p className="text-xs text-dim">The relay accepts only the Battlescreen host and port supplied by the official page. Game data stays between your browser and the game; it is not uploaded to Reborn. Use the Battlescreen page on Reborn to display the official tab locally after choosing it in your browser’s sharing picker. Windows and in-game verification are still pending.</p><p className="text-xs text-dim">If the map stays blank, check the active match and EA account, then leave and reopen Battlescreen. Your browser may request local-network access. Allow it only for this connection; do not disable browser security or your firewall.</p><a className="btn-primary" href="/bf4/battlescreen">Open Battlescreen viewer</a><p className="text-xs text-dim">Reborn integration by KizaTheMan. Connection approach: <a className="underline" href="https://gitlab.com/HumanBurger/bf4-battlescreen-fix" target="_blank" rel="noopener noreferrer">HumanBurger / BF4 Battlescreen Fix</a>.</p></div></section>;
}
