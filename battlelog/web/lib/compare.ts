import { useCallback, useSyncExternalStore } from "react";
import type { Game } from "./games";

/** Weapons picked for the compare/charts page, persisted per game. Max 8 (one per palette colour). */
export const COMPARE_MAX = 8;
const key = (g: Game) => `bl.compare.${g}`;
const EVT = "bl-compare";

function read(g: Game): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(g)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, COMPARE_MAX) : [];
  } catch {
    return [];
  }
}

const cache = new Map<Game, { raw: string | null; ids: string[] }>();
const inMemory = new Set<Game>();
const empty: string[] = [];
function snapshot(g: Game) {
  if (inMemory.has(g)) return cache.get(g)?.ids ?? empty;
  let raw: string | null;
  try { raw = localStorage.getItem(key(g)); }
  catch { return cache.get(g)?.ids ?? empty; }
  const c = cache.get(g);
  if (c && c.raw === raw) return c.ids;
  const ids = read(g);
  cache.set(g, { raw, ids });
  return ids;
}

export function setCompare(g: Game, ids: string[]) {
  const next = [...new Set(ids)].slice(0, COMPARE_MAX), raw = JSON.stringify(next);
  try { localStorage.setItem(key(g), raw); inMemory.delete(g); }
  catch { inMemory.add(g); }
  cache.set(g, { raw, ids: next });
  window.dispatchEvent(new Event(EVT));
}

export function useCompare(g: Game) {
  const ids = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => snapshot(g),
  );
  const toggle = useCallback(
    (id: string) => setCompare(g, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]),
    [g, ids],
  );
  const set = useCallback((next: string[]) => setCompare(g, next), [g]);
  return { ids, toggle, set, full: ids.length >= COMPARE_MAX };
}
