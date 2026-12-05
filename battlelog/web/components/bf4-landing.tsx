import { ArrowRight, ArrowUpRight, Crosshair, Download, Monitor, RefreshCw, Server, Shield } from 'lucide-react';
import { Link } from 'wouter';
import type { useGameStatus } from '../queries/status';
import './bf4-landing.css';

type Population = ReturnType<typeof useGameStatus>;

const count = (value: number | null | undefined) => value == null ? '—' : value.toLocaleString('en-US');

function PopulationStrip({ status }: { status: Population }) {
  const data = status.isError ? undefined : status.data;
  const hasCounts = data?.soldiers != null || data?.servers != null;
  const updated = hasCounts && status.dataUpdatedAt ? new Date(status.dataUpdatedAt) : null;

  return (
    <div className="bf4-landing-population" aria-label="Battlefield 4 PC population">
      <dl className="bf4-landing-counts" aria-busy={status.isFetching}>
        <div><dt>Reported PC players</dt><dd>{status.isLoading ? '…' : count(data?.soldiers)}</dd></div>
        <div><dt>Reported servers</dt><dd>{status.isLoading ? '…' : count(data?.servers)}</dd></div>
      </dl>
      <div className="bf4-landing-feed">
        <div role="status">
          <strong>{hasCounts ? 'GameTools Network' : status.isLoading ? 'Checking population' : 'Population unavailable'}</strong>
          {updated && <time dateTime={updated.toISOString()}>Updated {updated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>}
        </div>
        <button type="button" onClick={() => void status.refetch()} disabled={status.isFetching} aria-label="Refresh population" title="Refresh population">
          <RefreshCw size={17} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function Bf4Landing({ status, soldierName }: { status: Population; soldierName: string }) {
  const soldierHref = soldierName ? `/bf4/soldier/${encodeURIComponent(soldierName)}` : '/bf4/soldier';
  const tools = [
    { to: soldierHref, icon: Shield, name: 'Soldier progress', description: 'Track assignments, weapon milestones and rank.' },
    { to: '/bf4/loadout-lab', icon: Crosshair, name: 'Loadout Lab', description: 'Compare weapons, attachments and time to kill.' },
    { to: '/bf4/battlescreen', icon: Monitor, name: 'Battlescreen', description: 'Keep the tactical map open on a second display.' },
  ];

  return (
    <div className="bf4-landing">
      <section className="bf4-landing-hero" aria-labelledby="bf4-landing-title">
        <img className="bf4-landing-art" src="/img/themes/bg/xp0-second-assault.jpg" alt="" width="1920" height="995" fetchPriority="high" />
        <div className="bf4-landing-copy">
          <p className="bf4-landing-platform">Battlefield 4 <span aria-hidden="true">/</span> PC</p>
          <h1 id="bf4-landing-title">Battlelog <span>Reborn</span></h1>
          <p className="bf4-landing-intro">Find a server, track your soldier and build your next loadout.</p>
          <div className="bf4-landing-actions">
            <Link className="bf4-landing-primary" to="/bf4/servers"><Server size={17} aria-hidden="true" /> Browse servers <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className="bf4-landing-secondary" to="/bf4/launcher"><Download size={17} aria-hidden="true" /> Get Reborn Bridge</Link>
          </div>
        </div>
      </section>
      <PopulationStrip status={status} />
      <nav className="bf4-landing-tools" aria-label="Battlefield 4 tools">
        {tools.map(({ to, icon: Icon, name, description }) => (
          <Link key={name} className="bf4-landing-tool" to={to}>
            <span className="bf4-landing-tool-icon"><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className="bf4-landing-tool-copy"><strong>{name}</strong><span>{description}</span></span>
            <ArrowUpRight className="bf4-landing-tool-arrow" size={17} aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
