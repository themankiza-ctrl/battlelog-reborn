import { parseLaunchStatus, STATUS_CHANNEL, type LaunchStatus } from './launch-status';

export const SCREEN_CHANNEL = 'reborn-second-screen-v1';
export const SCREEN_REPORT_TTL = 45_000;

export function screenReport(status: LaunchStatus | null, now = Date.now()) {
  if (!status || status.phase === 'idle' || status.receivedAt > now || now - status.receivedAt >= SCREEN_REPORT_TTL) return null;
  return {
    type: 'report',
    receivedAt: status.receivedAt,
    bridge: status.bridge,
    status: {
      phase: status.phase,
      server: status.server,
      serverName: status.serverName,
      map: status.map,
      queue: status.queue,
    },
  };
}

export function parseScreenReport(value: unknown, now = Date.now()) {
  if (!value || typeof value !== 'object') return null;
  const { type, bridge, status, receivedAt } = value as Record<string, unknown>;
  if (type !== 'report' || typeof receivedAt !== 'number' || !Number.isSafeInteger(receivedAt) ||
      receivedAt > now || now - receivedAt >= SCREEN_REPORT_TTL || !status || typeof status !== 'object') return null;
  const { phase, server, serverName, map, queue } = status as Record<string, unknown>;
  if (phase === 'idle') return null;
  return parseLaunchStatus({ channel: STATUS_CHANNEL, type: 'status', bridge, status: { phase, server, serverName, map, queue } }, receivedAt);
}
