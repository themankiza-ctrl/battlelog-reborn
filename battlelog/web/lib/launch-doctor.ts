import type { LaunchIssue, LaunchPhase, LaunchStatus, TabReport } from './launch-status';

const tabLabels: Record<TabReport, string> = {
  waiting: 'Waiting for Battlelog',
  opened: 'Server tab opened',
  checked: 'Server page checked by Bridge',
  unavailable: 'Server page no longer available',
};

const issueHints: Record<LaunchIssue, string> = {
  'ea-sign-in': 'Sign in on official Battlelog and in EA App, then retry.',
  'bf4-soldier': 'Select a Battlefield 4 PC soldier in Battlelog, then use Check again.',
  'battlelog-unready': 'Let the server page finish loading, then retry or use its official Join button.',
  'plugin-free': 'Enable plugin-free game launching in Battlelog settings, then retry.',
  'battlelog-busy': 'Finish or cancel the active join in Battlelog before starting a new one.',
  'tab-lost': 'Reopen the server from Reborn to start a fresh join.',
};

const phaseHints: Partial<Record<LaunchPhase, string>> = {
  ready: 'Confirm your soldier in the Battlelog tab.',
  queued: 'Keep Battlelog open for queue updates.',
  expired: 'Return to the BF4 server browser and try again.',
  error: 'Check the official Battlelog join panel for details. You can also use Open in Battlelog on the server card.',
  unavailable: 'Open the selected server in Battlelog and check the launch panel.',
  playing: 'Battlelog reported that the game is ready.',
};

type PublicHealth = { version: string; bridgeVersion: string };

export function launchDoctorReport(status: LaunchStatus | null, health: PublicHealth | null) {
  const newerBridge = !!(status && health && health.bridgeVersion.localeCompare(status.bridge, 'en', { numeric: true }) > 0);
  const tab = status?.battlelogTab ? tabLabels[status.battlelogTab] : 'No tab report for this join';
  const next = !status
    ? 'Load Bridge in Chrome or Edge, then refresh this Reborn tab in the same profile.'
    : status.battlelogTab === 'unavailable' ? issueHints['tab-lost']
      : status.issue ? issueHints[status.issue]
      : phaseHints[status.phase] ?? (newerBridge
        ? 'Download the current Bridge from setup, then reload the extension and this tab.'
        : status.phase === 'idle' ? 'Choose a BF4 server to check a join.' : 'Follow any prompts in the Battlelog tab.');

  // Build the export from version numbers and enums. Messages, server IDs, soldier names
  // and values from Battlelog or the user's browser never enter the exported report.
  const text = [
    'Battlelog Reborn · BF4 launch diagnostics',
    'Reborn version ' + (health?.version ?? 'unavailable'),
    'Expected Bridge ' + (health?.bridgeVersion ?? 'unavailable'),
    'Detected Bridge ' + (status?.bridge ?? 'no reply'),
    'Battlelog tab ' + (status?.battlelogTab ?? 'unreported'),
    'Launch phase ' + (status?.phase ?? 'unreported'),
    'Issue ' + (status?.issue ?? 'unreported'),
    'Queue position ' + (status?.queue ?? 'unreported'),
  ].join('\n');

  return { newerBridge, tab, next, text };
}

export function parseLaunchHealth(value: unknown): PublicHealth | null {
  if (!value || typeof value !== 'object') return null;
  const { version, bridgeVersion } = value as Record<string, unknown>;
  return typeof version === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-cpanel\.\d{1,4})?$/.test(version)
    && typeof bridgeVersion === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(bridgeVersion)
    ? { version, bridgeVersion } : null;
}
