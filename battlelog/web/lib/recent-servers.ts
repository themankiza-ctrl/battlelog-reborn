import type { Game } from './games';

export type RecentServer = { id: string; name: string; visitedAt: number };
const key = (game: Game) => `bl.recent-servers.${game}`;
const memory = new Map<Game, RecentServer[]>();
const memoryOnly = new Set<Game>();

export function readRecentServers(game: Game): RecentServer[] {
  if (memoryOnly.has(game)) return memory.get(game) || [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key(game)) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter((r): r is RecentServer => !!r && typeof r.id === 'string' && r.id.length <= 120 && typeof r.name === 'string' && r.name.length <= 200 && Number.isFinite(r.visitedAt)).slice(0, 12);
  } catch { return memory.get(game) || []; }
}

export function recordRecentServer(game: Game, id: string, name: string) {
  if (!id || !name || id.length > 120 || name.length > 200) return;
  const next = [{ id, name, visitedAt: Date.now() }, ...readRecentServers(game).filter(r => r.id !== id)].slice(0, 12);
  memory.set(game, next);
  try { localStorage.setItem(key(game), JSON.stringify(next)); memoryOnly.delete(game); } catch { memoryOnly.add(game); }
}

export function clearRecentServers(game: Game) {
  memory.set(game, []);
  try { localStorage.removeItem(key(game)); memoryOnly.delete(game); } catch { memoryOnly.add(game); }
}
