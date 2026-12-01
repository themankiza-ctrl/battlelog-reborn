import { useEffect, useRef, useState } from 'react';
import type { LaunchStatus } from '../lib/launch-status';
import { parseScreenReport, SCREEN_CHANNEL, SCREEN_REPORT_TTL, screenReport } from '../lib/second-screen-status';

export function usePublishScreenStatus(status: LaunchStatus | null) {
  const latest = useRef(status);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const link = new BroadcastChannel(SCREEN_CHANNEL);
    channel.current = link;
    link.onmessage = event => {
      if (event.data?.type !== 'request') return;
      const report = screenReport(latest.current);
      if (report) link.postMessage(report);
    };
    return () => { channel.current = null; link.close(); };
  }, []);
  useEffect(() => {
    latest.current = status;
    const report = screenReport(status);
    if (report) channel.current?.postMessage(report);
  }, [status]);
}

export function useSecondScreenStatus(game: string) {
  const [status, setStatus] = useState<LaunchStatus | null>(null);
  useEffect(() => {
    if (game !== 'bf4' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(SCREEN_CHANNEL);
    channel.onmessage = event => {
      const report = parseScreenReport(event.data);
      if (report) setStatus(current => !current || current.receivedAt <= report.receivedAt ? report : current);
    };
    channel.postMessage({ type: 'request' });
    const timer = setInterval(() => {
      setStatus(current => current && Date.now() - current.receivedAt >= SCREEN_REPORT_TTL ? null : current);
    }, 1000);
    return () => { clearInterval(timer); channel.close(); };
  }, [game]);
  return game === 'bf4' ? status : null;
}
