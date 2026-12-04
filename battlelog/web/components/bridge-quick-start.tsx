import { ArrowRight, Download } from 'lucide-react';
import { BROWSER_BRIDGE_DOWNLOAD, WINDOWS_BRIDGE_DOWNLOAD } from '../lib/launcher';

const guide = [
  {
    image: 'install',
    title: 'Download and extract',
    description: <>Extract the Windows ZIP, then run <strong>BUILD-AND-RUN.cmd</strong>. If it asks for a compiler, install the .NET Framework 4.8 Developer Pack.</>,
  },
  {
    image: 'pair',
    title: 'Connect your gaming PC',
    description: <>In Bridge, click <strong>Install / register browser links</strong>, then <strong>Pair with my Reborn account</strong> and approve the pairing on the site.</>,
  },
  {
    image: 'join',
    title: 'Join a server',
    description: <>Sign in to EA app or Steam. With BF4 closed, pick a server, click <strong>Direct join (Windows)</strong>, and confirm in Bridge.</>,
  },
];

export function BridgeQuickStart() {
  return <section id="bridge-setup" className="panel bridge-quick-start p-4 sm:p-6" aria-labelledby="bridge-quick-start">
    <h2 id="bridge-quick-start" className="font-display text-2xl font-bold uppercase sm:text-3xl">BF4 Bridge</h2>
    <div className="mt-4 flex flex-wrap gap-2">
      <a href={WINDOWS_BRIDGE_DOWNLOAD} download className="btn-primary min-h-11">
        <Download size={16} aria-hidden /> Download Windows Bridge
      </a>
      <a href={BROWSER_BRIDGE_DOWNLOAD} download className="btn min-h-11">
        <Download size={16} aria-hidden /> Download browser extension
      </a>
    </div>
    <p className="mt-2 text-sm text-dim">Windows Bridge enables Direct Join. The Chrome and Edge extension adds Battlelog queue status and Battlescreen support.</p>
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <a className="inline-flex items-center gap-1.5 underline" href="/bf4/launcher#join-bridge">Browser extension setup <ArrowRight size={13} aria-hidden /></a>
      <a className="inline-flex items-center gap-1.5 underline" href="/bf4/servers">Open BF4 server browser <ArrowRight size={13} aria-hidden /></a>
    </div>
    <ol className="mt-5 grid list-none gap-3 sm:grid-cols-3" role="list" aria-label="Windows Bridge setup">
      {guide.map(({ image, title, description }, index) => (
        <li key={image} className="min-w-0 border border-line">
          <img src={`/images/bridge-guide-${image}.webp`} width="720" height="400" alt="" loading="lazy" decoding="async" className="block h-auto w-full border-b border-line" />
          <div className="p-3">
            <h3 className="font-display text-base font-bold uppercase"><span className="text-accent">{index + 1}.</span> {title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">{description}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>;
}
