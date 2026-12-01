import { useDeviceSetting } from '../hooks/use-device-setting';
import { COMPARE_MAX } from './compare';
import type { Game } from './games';

export const LOADOUT_CLASSES = ['Assault', 'Engineer', 'Support', 'Recon'] as const;
export type LoadoutClass = typeof LOADOUT_CLASSES[number];
export type SavedLoadout = {
  name: string;
  ids: string[];
  variants: Record<string, string>;
  className?: LoadoutClass;
  notes?: string;
};

export function normalizeLoadouts(input: unknown): SavedLoadout[] {
  if (!Array.isArray(input)) return [];
  const names = new Set<string>();
  const result: SavedLoadout[] = [];
  for (const entry of input) {
    if (!entry || typeof entry.name !== 'string' || !entry.name.trim() || names.has(entry.name) || !Array.isArray(entry.ids)) continue;
    const ids = [...new Set<string>(entry.ids.filter((id: unknown) => typeof id === 'string' && id.length > 0 && id.length <= 120))].slice(0, COMPARE_MAX);
    if (!ids.length) continue;
    const variants = Object.fromEntries(Object.entries(entry.variants ?? {}).filter(([id, value]) =>
      ids.includes(id) && typeof value === 'string' && value.length <= 100)) as Record<string, string>;
    result.push({ name: entry.name, ids, variants,
      className: LOADOUT_CLASSES.find(label => label === entry.className),
      notes: typeof entry.notes === 'string' ? entry.notes.slice(0, 240) : undefined,
    });
    names.add(entry.name);
    if (result.length === 10) break;
  }
  return result;
}

export function useSavedLoadouts(game: Game) {
  return useDeviceSetting(`bl.loadouts.${game}`, 'reborn:saved-loadouts', normalizeLoadouts);
}

export function loadoutLabUrl(game: Game, loadout: SavedLoadout) {
  const params = new URLSearchParams(loadout.ids.map(id => ['weapon', id]));
  if (Object.keys(loadout.variants).length) params.set('variants', JSON.stringify(loadout.variants));
  return `/${game}/loadout-lab?${params}`;
}

export function loadoutScreenUrl(game: Game, name: string) {
  return `/${game}/second-screen?${new URLSearchParams({ view: 'loadouts', loadout: name })}`;
}
