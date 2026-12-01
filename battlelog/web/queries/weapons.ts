import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Game } from "../lib/games";

/** Static weapon datasets built from sym.gg (+ battlefinity.gg for BF6) into /public/data. */
export function useWeapons(game: Game, enabled = true) {
  return useQuery({
    ...orpc.weapons.list.queryOptions({ input: { game } }),
    enabled,
    staleTime: Infinity,
  });
}
