import { useState } from 'react';
import { choosePC, launcherApi, preferredPC, WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';
import { t, tMessage } from '../lib/i18n';

interface BridgeQuickStartProps {
  downloadUrl?: string;
  defaultGame?: 'bf4' | 'bf1' | 'bf6';
}

export function BridgeQuickStart({
  downloadUrl = WINDOWS_BRIDGE_DOWNLOAD,
  defaultGame = 'bf4',
}: BridgeQuickStartProps = {}) {
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const supported = defaultGame === 'bf4';

  async function checkPairing() {
    setChecking(true);
    setMessage('');
    try {
      const result = await launcherApi();
      if (!result.configured) {
        setMessage(t("Bridge signing is not configured on this site. Contact the site owner."));
        return;
      }
      const devices = result.devices ?? [];
      const pc = choosePC(devices, preferredPC());
      if (pc) {
        setMessage(t("PC “{0}” is paired with your account. Confirm the launch on your Windows PC after selecting a server.", pc.name));
      } else if (devices.some(device => !device.needsPairing)) {
        setMessage(t("Select your PC in Bridge settings."));
      } else {
        setMessage(t("Run the installer and pair your PC with your Reborn account."));
      }
    } catch (error) {
      setMessage(error instanceof Error ? tMessage(error.message) : t("The check failed. Please try again."));
    } finally {
      setChecking(false);
    }
  }

  return <section className="panel overflow-hidden" id="bridge-setup" aria-labelledby="bridge-quick-start">
    <header className="panel-head flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h2 className="font-display" id="bridge-quick-start">WINDOWS PHANTOM BRIDGE</h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className="border border-line px-2 py-0.5 text-[10px] uppercase text-dim">BF4 · DIRECT JOIN</span>
      </div>
    </header>
    <div className="space-y-4 p-4">
      <p className="text-sm text-dim">{t("Join BF4 servers directly from Reborn. Run the installer once and pair your PC. Installation uses your Windows account and requires no administrator access.")}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">{t("Step 1 · Download")}</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">{t("Download RebornBridge.exe")}</p>
          <p className="mt-1 text-xs text-dim">{t("Standalone Go helper for Windows 10/11 (64-bit). Requires an installed copy of Battlefield 4.")}</p>
        </div>
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">{t("Step 2 · Connect your PC")}</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">{t("Run and pair your PC")}</p>
          <p className="mt-1 text-xs text-dim">{t("Bridge registers Reborn links, finds BF4 and opens pairing on the site. If the game is not found, select bf4.exe. After pairing, choose a server and confirm the join on Windows.")}</p>
        </div>
      </div>
      {!supported && <p className="text-sm text-dim">{t("Direct joining is currently available for BF4. You can browse BF1 and BF6 on the site.")}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <a href={downloadUrl} download className="btn btn-accent">{t("Download Windows Bridge")}</a>
          <button type="button" onClick={() => void checkPairing()} disabled={checking || !supported} className="btn">
            {checking ? t("Checking pairing…") : t("Check PC pairing")}
          </button>
          <a href="/bf4/launcher" className="btn">{t("Settings and repair")}</a>
          <a href={`/${defaultGame}/servers`} className="btn">{t("Browse servers")}</a>
        </div>
        <span className="text-[11px] text-dim">Windows 10 / 11</span>
      </div>
      <p className="text-xs text-dim">{t("This check confirms account pairing. Bridge availability on this PC is checked when launching the game.")}</p>
      <p role="status" aria-live="polite" aria-atomic="true" className="text-sm">{message}</p>
    </div>
  </section>;
}
