import { useQueries, useQuery } from "@tanstack/react-query";
import bf4Index from "../../generated/weapons-bf4.json?url";
import bf1Index from "../../generated/weapons-bf1.json?url";
import bf6Index from "../../generated/weapons-bf6.json?url";
import versions from "../../generated/weapon-versions.json";
import type { Game } from "../lib/games";
import type { Weapon, WeaponIndex, WeaponSummary } from "../lib/weapons";

const INDEX_URL: Record<Game, string> = { bf4: bf4Index, bf1: bf1Index, bf6: bf6Index };

/** The generated index leaves out empty fields. */
const EMPTY = { ammo: null, img: null, rpm: null, rpmBurst: null, rpmSingle: null, mag: null, velocity: null };

async function loadIndex(game: Game): Promise<WeaponIndex> {
  const response = await fetch(INDEX_URL[game]);
  if (!response.ok) throw new Error("Weapon data is unavailable.");
  const index = (await response.json()) as Omit<WeaponIndex, "weapons"> & { weapons: Omit<WeaponSummary, "game">[] };
  return { ...index, weapons: index.weapons.map((weapon) => ({ ...EMPTY, ...weapon, game })) };
}

const detailQuery = (game: Game, id: string) => ({
  queryKey: ["weapon", game, id],
  queryFn: async (): Promise<Weapon | null> => {
    const response = await fetch(`/api/weapons/${game}/${encodeURIComponent(id)}?v=${versions[game]}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Weapon details are unavailable.");
    return response.json();
  },
  staleTime: Infinity,
});

/** Names, classes and headline stats for every weapon, from sym.gg (+ battlefinity.gg for BF6). */
export function useWeapons(game: Game, enabled = true) {
  return useQuery({ queryKey: ["weapon-index", game], queryFn: () => loadIndex(game), enabled, staleTime: Infinity });
}

/** One full weapon record, or null when the dataset has no such weapon. */
export const useWeapon = (game: Game, id: string) => useQuery(detailQuery(game, id));

/** Full records for a selection, in the order given. */
export function useWeaponDetails(game: Game, ids: string[]) {
  return useQueries({
    queries: ids.map((id) => detailQuery(game, id)),
    combine: (results) => ({
      weapons: results.flatMap((result) => (result.data ? [result.data] : [])),
      isLoading: results.some((result) => result.isLoading),
      error: results.find((result) => result.error)?.error ?? null,
      retry: () => results.forEach((result) => { if (result.error) void result.refetch(); }),
    }),
  });
}
