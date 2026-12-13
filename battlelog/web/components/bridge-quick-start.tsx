import { useState } from 'react';
import { choosePC, launcherApi, preferredPC, WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';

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
        setMessage('Povezivanje nije podešeno na ovom sajtu. Obratite se vlasniku sajta.');
        return;
      }
      const devices = result.devices ?? [];
      const pc = choosePC(devices, preferredPC());
      if (pc) {
        setMessage(`PC „${pc.name}” je uparen sa nalogom. Potvrdite pokretanje na svom Windows računaru kada izaberete server.`);
      } else {
        setMessage(devices.some(device => !device.needsPairing)
          ? 'Izaberite svoj PC u podešavanjima Bridge-a.'
          : 'Pokrenite instalacioni program i uparite svoj PC sa Reborn nalogom.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Provera nije uspela. Pokušajte ponovo.');
    } finally {
      setChecking(false);
    }
  }

  return <section className="panel overflow-hidden" id="bridge-setup" aria-labelledby="bridge-quick-start">
    <header className="panel-head flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h2 className="font-display" id="bridge-quick-start">WINDOWS PHANTOM BRIDGE</h2>
      <span className="border border-line px-2 py-0.5 text-[10px] uppercase text-dim">BF4 · DIRECT JOIN</span>
    </header>
    <div className="space-y-4 p-4" lang="sr-Latn">
      <p className="text-sm text-dim">
        Direktan ulazak na BF4 servere sa Reborn sajta. Pokrenite instalacioni program jednom i uparite svoj PC.
        Instalacija se obavlja za vaš Windows nalog, bez administratorskih prava.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">Korak 1 · Preuzimanje</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">Preuzmi Reborn Bridge Setup.exe</p>
          <p className="mt-1 text-xs text-dim">
            Gotov Windows instalacioni program. Potrebni su .NET Framework 4.8 i instaliran Battlefield 4.
          </p>
        </div>
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">Korak 2 · Povezivanje računara</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">Pokreni i upari PC</p>
          <p className="mt-1 text-xs text-dim">
            Bridge registruje Reborn linkove, traži BF4 i otvara uparivanje na sajtu.
            Ako igra nije pronađena, izaberite bf4.exe. Posle uparivanja izaberite server i potvrdite ulazak na Windows-u.
          </p>
        </div>
      </div>
      {!supported && <p className="text-sm text-dim">Direktan ulazak je trenutno dostupan za BF4. BF1 i BF6 možete pregledati na sajtu.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <a href={downloadUrl} download className="btn btn-accent">Preuzmi Windows Bridge</a>
          <button type="button" onClick={() => void checkPairing()} disabled={checking || !supported} className="btn">
            {checking ? 'Proveravam uparivanje…' : 'Proveri uparivanje PC-a'}
          </button>
          <a href="/bf4/launcher" className="btn">Podešavanja i popravka</a>
          <a href={`/${defaultGame}/servers`} className="btn">Pregled servera</a>
        </div>
        <span className="text-[11px] text-dim">Windows 10 / 11</span>
      </div>
      <p className="text-xs text-dim">Provera potvrđuje uparivanje sa nalogom. Dostupnost Bridge-a na ovom računaru proverava se pri pokretanju igre.</p>
      <p role="status" aria-live="polite" aria-atomic="true" className="text-sm">{message}</p>
    </div>
  </section>;
}
