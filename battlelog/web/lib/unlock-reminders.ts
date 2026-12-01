import { useDeviceSetting } from '../hooks/use-device-setting';
import type { Game } from './games';

export type UnlockReminder = { id: string; weapon: string; target: string; due: string; done: boolean };
export const REMINDER_LIMIT = 30;

export function normalizeReminders(input: unknown): UnlockReminder[] {
  if (!Array.isArray(input)) return [];
  const ids = new Set<string>();
  const reminders: UnlockReminder[] = [];
  for (const item of input) {
    if (!item || typeof item.id !== 'string' || ids.has(item.id) || typeof item.target !== 'string' || !item.target.trim()) continue;
    ids.add(item.id);
    reminders.push({
      id: item.id,
      weapon: typeof item.weapon === 'string' ? item.weapon.slice(0, 80) : '',
      target: item.target.trim().slice(0, 100),
      due: typeof item.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.due) && !Number.isNaN(Date.parse(item.due)) ? item.due : '',
      done: item.done === true,
    });
    if (reminders.length === REMINDER_LIMIT) break;
  }
  return reminders;
}

export function useUnlockReminders(game: Game) {
  return useDeviceSetting(`bl.unlock-reminders.${game}`, 'reborn:unlock-reminders', normalizeReminders);
}

export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}
