import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Clipboard, RefreshCw } from 'lucide-react';
import { PageHeader, Panel } from '../components/bits';
import { requestLaunchStatus, useLaunchStatus } from '../hooks/use-launch-status';
import { launchDoctorReport, parseLaunchHealth } from '../lib/launch-doctor';

export default function LaunchDoctor() {
  const status = useLaunchStatus();
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState(false);
  const health = useQuery({
    queryKey: ['launch-doctor-health'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/health', { signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Health endpoint unavailable.');
      const parsed = parseLaunchHealth(await response.json());
      if (!parsed) throw new Error('This deployment did not report its versions.');
      return parsed;
    },
    retry: false,
  });
  const report = launchDoctorReport(status, health.data ?? null);

  useEffect(() => { requestLaunchStatus(true); }, []);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report.text);
      setManual(false);
      setNotice('Diagnostic report copied.');
    } catch {
      setManual(true);
      setNotice('Select and copy the report below.');
    }
  }

  return <div className="reveal space-y-5">
    <PageHeader title="BF4 Launch Doctor" sub="Check Bridge and the last join reported in this browser tab."
      right={<Link to="/bf4/launcher" className="btn">Bridge setup</Link>} />
    <Panel title="Launch checks" bodyClass="p-4 sm:p-5">
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ['Reborn version', health.data?.version || (health.isFetching ? 'Checking…' : 'Unavailable')],
          ['Bridge version', status?.bridge || 'No reply in this tab'],
          ['Expected Bridge', health.data?.bridgeVersion || 'Unavailable'],
          ['Battlelog tab', report.tab],
          ['Last reported phase', status?.phase ?? 'No join reported'],
          ['Queue position', status?.queue ? '#' + status.queue : '—'],
        ].map(([label, value]) => <div key={label} className="min-w-0 border border-line p-3">
          <dt className="text-xs text-dim">{label}</dt>
          <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
        </div>)}
      </dl>
      {report.newerBridge && <p className="mt-3 text-sm text-accent">A newer Bridge download is available.</p>}
      <div className="mt-4 border-l-2 border-accent bg-panel2 px-3 py-2">
        <h3 className="font-display text-sm uppercase">Next step</h3>
        <p className="mt-1 text-sm">{report.next}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/bf4/servers" className="btn btn-accent">BF4 servers</Link>
        <button type="button" className="btn" onClick={() => { requestLaunchStatus(true); void health.refetch(); setNotice('Status requested.'); }}>
          <RefreshCw size={14} aria-hidden="true" /> Check again
        </button>
        <button type="button" className="btn" onClick={() => void copyReport()}>
          <Clipboard size={14} aria-hidden="true" /> Copy diagnostics
        </button>
      </div>
      {notice && <p role="status" className="mt-2 text-sm text-dim">{notice}</p>}
      {manual && <textarea aria-label="Diagnostic report" className="bl-input mt-3 w-full" readOnly rows={9} value={report.text}
        onFocus={event => event.currentTarget.select()} />}
    </Panel>
  </div>;
}
