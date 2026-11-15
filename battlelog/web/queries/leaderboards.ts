import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Game } from "../lib/games";

export type Metric = "score" | "rank" | "kd" | "kpm" | "spm" | "skill" | "kills" | "winPct" | "accuracy" | "secondsPlayed" | "views" | "updatedAt";

export function useLeaderboard(game: Game, metric: Metric, q: string, offset: number, limit = 50) {
  return useQuery({
    ...orpc.leaderboards.list.queryOptions({ input: { game, metric, q: q || undefined, offset, limit } }),
    placeholderData: keepPreviousData,
  });
}

export function useLeaderboardStats(game: Game) {
  return useQuery(orpc.leaderboards.stats.queryOptions({ input: { game } }));
}

export function useSoldierStanding(game: Game, personaId: string, revision: number) {
  const options = orpc.leaderboards.standing.queryOptions({ input: { game, personaId } });
  return useQuery({
    ...options,
    queryKey: [...options.queryKey, revision],
    staleTime: 30_000,
    retry: 1,
  });
}
