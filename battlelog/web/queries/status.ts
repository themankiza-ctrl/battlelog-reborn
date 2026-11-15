import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Game } from "../lib/games";

export function useGameStatus(game: Game) {
  return useQuery({ ...orpc.status.game.queryOptions({ input: { game } }), staleTime: 120_000, refetchInterval: 120_000 });
}
