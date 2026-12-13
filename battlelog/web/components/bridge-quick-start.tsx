import { useState } from 'react';
import { choosePC, launcherApi, preferredPC, WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';

interface BridgeQuickStartProps {
  downloadUrl?: string;
  defaultGame?: 'bf4' | 'bf1' | 'bf6';
  language?: 'en' | 'sr';
}

const translations = {
  en: {
    intro: 'Join BF4 servers directly from Reborn. Run the installer once and pair your PC. Installation uses your Windows account and requires no administrator access.',
    downloadStep: 'Step 1 · Download',
    downloadTitle: 'Download Reborn Bridge Setup.exe',
    downloadDescription: 'Prebuilt Windows installer. Requires .NET Framework 4.8 and an installed copy of Battlefield 4.',
    pairingStep: 'Step 2 · Connect your PC',
    pairingTitle: 'Run and pair your PC',
    pairingDescription: 'Bridge registers Reborn links, finds BF4 and opens pairing on the site. If the game is not found, select bf4.exe. After pairing, choose a server and confirm the join on Windows.',
    unsupported: 'Direct joining is currently available for BF4. You can browse BF1 and BF6 on the site.',
    download: 'Download Windows Bridge',
    check: 'Check PC pairing',
    checking: 'Checking pairing…',
    settings: 'Settings and repair',
    servers: 'Browse servers',
    explanation: 'This check confirms account pairing. Bridge availability on this PC is checked when launching the game.',
    unconfigured: 'Bridge signing is not configured on this site. Contact the site owner.',
    paired: (name: string) => `PC “${name}” is paired with your account. Confirm the launch on your Windows PC after selecting a server.`,
    choose: 'Select your PC in Bridge settings.',
    setup: 'Run the installer and pair your PC with your Reborn account.',
    failed: 'The check failed. Please try again.',
  },
  sr: {
    intro: 'Direktan ulazak na BF4 servere sa Reborn sajta. Pokrenite instalacioni program jednom i uparite svoj PC. Instalacija se obavlja za vaš Windows nalog, bez administratorskih prava.',
    downloadStep: 'Korak 1 · Preuzimanje',
    downloadTitle: 'Preuzmi Reborn Bridge Setup.exe',
    downloadDescription: 'Gotov Windows instalacioni program. Potrebni su .NET Framework 4.8 i instaliran Battlefield 4.',
    pairingStep: 'Korak 2 · Povezivanje računara',
    pairingTitle: 'Pokreni i upari PC',
    pairingDescription: 'Bridge registruje Reborn linkove, traži BF4 i otvara uparivanje na sajtu. Ako igra nije pronađena, izaberite bf4.exe. Posle uparivanja izaberite server i potvrdite ulazak na Windows-u.',
    unsupported: 'Direktan ulazak je trenutno dostupan za BF4. BF1 i BF6 možete pregledati na sajtu.',
    download: 'Preuzmi Windows Bridge',
    check: 'Proveri uparivanje PC-a',
    checking: 'Proveravam uparivanje…',
    settings: 'Podešavanja i popravka',
    servers: 'Pregled servera',
    explanation: 'Provera potvrđuje uparivanje sa nalogom. Dostupnost Bridge-a na ovom računaru proverava se pri pokretanju igre.',
    unconfigured: 'Povezivanje nije podešeno na ovom sajtu. Obratite se vlasniku sajta.',
    paired: (name: string) => `PC „${name}” je uparen sa nalogom. Potvrdite pokretanje na svom Windows računaru kada izaberete server.`,
    choose: 'Izaberite svoj PC u podešavanjima Bridge-a.',
    setup: 'Pokrenite instalacioni program i uparite svoj PC sa Reborn nalogom.',
    failed: 'Provera nije uspela. Pokušajte ponovo.',
  },
};

export function BridgeQuickStart({
  downloadUrl = WINDOWS_BRIDGE_DOWNLOAD,
  defaultGame = 'bf4',
  language = 'en',
}: BridgeQuickStartProps = {}) {
  const [locale, setLocale] = useState(language);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const text = translations[locale];
  const supported = defaultGame === 'bf4';

  async function checkPairing() {
    setChecking(true);
    setMessage('');
    try {
      const result = await launcherApi();
      if (!result.configured) {
        setMessage(text.unconfigured);
        return;
      }
      const devices = result.devices ?? [];
      const pc = choosePC(devices, preferredPC());
      if (pc) {
        setMessage(text.paired(pc.name));
      } else if (devices.some(device => !device.needsPairing)) {
        setMessage(text.choose);
      } else {
        setMessage(text.setup);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : text.failed);
    } finally {
      setChecking(false);
    }
  }

  return <section className="panel overflow-hidden" id="bridge-setup" aria-labelledby="bridge-quick-start" lang={locale === 'sr' ? 'sr-Latn' : 'en'}>
    <header className="panel-head flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h2 className="font-display" id="bridge-quick-start">WINDOWS PHANTOM BRIDGE</h2>
      <div className="flex flex-wrap items-center gap-2">
        <span className="border border-line px-2 py-0.5 text-[10px] uppercase text-dim">BF4 · DIRECT JOIN</span>
        <div className="flex gap-1" role="group" aria-label={locale === 'en' ? 'Panel language' : 'Jezik panela'}>
          {(['en', 'sr'] as const).map(option => <button key={option} type="button" data-language={option}
            className={`btn ${locale === option ? 'btn-accent' : ''}`} aria-pressed={locale === option}
            disabled={checking} onClick={() => { setLocale(option); setMessage(''); }}>
            {option === 'en' ? 'English' : 'Srpski'}
          </button>)}
        </div>
      </div>
    </header>
    <div className="space-y-4 p-4">
      <p className="text-sm text-dim">{text.intro}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">{text.downloadStep}</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">{text.downloadTitle}</p>
          <p className="mt-1 text-xs text-dim">{text.downloadDescription}</p>
        </div>
        <div className="border border-line bg-black/35 p-3.5">
          <h3 className="font-display text-xs uppercase tracking-wider text-accent">{text.pairingStep}</h3>
          <p className="mt-1 font-display text-base font-bold uppercase text-ink">{text.pairingTitle}</p>
          <p className="mt-1 text-xs text-dim">{text.pairingDescription}</p>
        </div>
      </div>
      {!supported && <p className="text-sm text-dim">{text.unsupported}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <a href={downloadUrl} download className="btn btn-accent">{text.download}</a>
          <button type="button" onClick={() => void checkPairing()} disabled={checking || !supported} className="btn">
            {checking ? text.checking : text.check}
          </button>
          <a href="/bf4/launcher" className="btn">{text.settings}</a>
          <a href={`/${defaultGame}/servers`} className="btn">{text.servers}</a>
        </div>
        <span className="text-[11px] text-dim">Windows 10 / 11</span>
      </div>
      <p className="text-xs text-dim">{text.explanation}</p>
      <p role="status" aria-live="polite" aria-atomic="true" className="text-sm">{message}</p>
    </div>
  </section>;
}
