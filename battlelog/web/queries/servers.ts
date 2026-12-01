import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Game } from "../lib/games";

export interface ServerFilters {
  q?: string;
  mode?: string;
  map?: string;
  preset?: string;
  offset?: number;
  source?: "battlelog" | "populated";
  autoRefresh?: boolean;
  enabled?: boolean;
}

/** Battlelog pages 60 servers at a time; gametools returns one big page. */
export function useServers(game: Game, f: ServerFilters) {
  return useInfiniteQuery({
    ...orpc.servers.list.infiniteOptions({
      input: (offset: number) => ({
        game,
        q: f.q || undefined,
        mode: f.mode || undefined,
        map: f.map || undefined,
        preset: f.preset || undefined,
        offset,
        source: f.source ?? "battlelog",
      }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) => (last.hasMore ? pages.length * last.pageSize : undefined),
    }),
    // Never display a previous game's rows as the selected game's live feed.
    placeholderData: previous => previous?.pages[0]?.game === game ? previous : undefined,
    enabled: f.enabled ?? true,
    // TanStack Query v5: https://tanstack.com/query/v5/docs/framework/react/guides/query-retries
    ...(game === "bf6" ? { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } : {}),
    refetchInterval: query => f.autoRefresh && query.state.status !== "error" && !query.state.fetchFailureCount
      && (game === "bf4" || game === "bf6" && query.state.data?.pages[0]?.feed?.state === "fresh") ? 60_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
  });
}

export function useServerDetail(game: Game, id: string | null, refetchInterval: number | false = false) {
  return useQuery({
    ...orpc.servers.detail.queryOptions({ input: { game, id: id ?? "" } }),
    enabled: !!id,
    refetchInterval,
    refetchIntervalInBackground: !!refetchInterval,
    staleTime: 30_000,
    ...(game === "bf6" ? { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } : {}),
  });
}

export function useScoreboard(game: Game, id: string | null, live = true) {
  return useQuery({
    ...orpc.servers.scoreboard.queryOptions({ input: { game, id: id ?? "" } }),
    enabled: !!id && game !== "bf6",
    refetchInterval: live ? 15_000 : false,
    staleTime: 10_000,
  });
}
