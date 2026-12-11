import { WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';

export function BridgeQuickStart() {
  return <section className="panel p-4 sm:p-6 space-y-3" id="bridge-setup">
    <h2 className="font-display text-2xl uppercase">BF4 Quick Join</h2>
    <p>Run the Windows installer once and pair your PC. Then choose a Reborn server and confirm the join on Windows.</p>
    <div className="flex flex-wrap gap-2">
      <a className="btn-primary" href={WINDOWS_BRIDGE_DOWNLOAD} download>Download Windows installer</a>
      <a className="btn" href="/bf4/servers">Browse BF4 servers</a>
      <a className="btn" href="/bf4/launcher">Launcher settings</a>
    </div>
  </section>;
}
