import { useState } from 'react';
import { choosePC, launcherApi, preferredPC, WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';
import en from '../locales/en.json';
import sr from '../locales/sr.json';

interface BridgeQuickStartProps {
  downloadUrl?: string;
  defaultGame?: 'bf4' | 'bf1' | 'bf6';
  language?: 'en' | 'sr';
}

const translations = { en: en.bridge, sr: sr.bridge };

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
        setMessage(text.paired.replace('{name}', () => pc.name));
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
        <div className="flex gap-1" role="group" aria-label={text.languageLabel}>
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
