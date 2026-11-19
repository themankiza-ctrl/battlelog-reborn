export const STATUS_CHANNEL = 'reborn-launch-status-v1';
export const PHASES = ['idle','waiting','ready','submitted','reserving','queued','cancelling','starting','connecting','loading','playing','closed','cancelled','stopped','expired','error','unavailable'] as const;
export type LaunchPhase = typeof PHASES[number];
export type LaunchStatus = { phase: LaunchPhase; message: string; server: string; serverName: string; persona: string; map: string; queue: number | null; bridge: string; receivedAt: number };
const clean = (v: unknown, max=160) => typeof v === 'string' ? v.replace(/[\x00-\x1f]/g,' ').slice(0,max) : '';
// Display-only data. No tickets, pairing secrets, commands or EA credentials are accepted.
export function parseLaunchStatus(value: unknown, now=Date.now()): LaunchStatus | null {
  if (!value || typeof value !== 'object') return null;
  const v=value as Record<string, unknown>, s=v.status as Record<string, unknown> | undefined;
  if(v.channel!==STATUS_CHANNEL||v.type!=='status'||!s||!PHASES.includes(s.phase as LaunchPhase)||typeof v.bridge!=='string'||!/^0\.[34]\.\d+$/.test(v.bridge))return null;
  return {phase:s.phase as LaunchPhase,message:clean(s.message,240),server:clean(s.server,36),serverName:clean(s.serverName),persona:clean(s.persona),map:clean(s.map),queue:typeof s.queue==='number'&&Number.isSafeInteger(s.queue)&&s.queue>0?s.queue:null,bridge:clean(v.bridge,16),receivedAt:now};
}
export function launchStage(phase: LaunchPhase) {
  return ({submitted:1,reserving:1,queued:1,cancelling:1,starting:2,connecting:2,loading:3,playing:4} as Partial<Record<LaunchPhase,number>>)[phase] || 0;
}
