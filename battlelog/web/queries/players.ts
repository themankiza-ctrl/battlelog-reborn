import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Game } from "../lib/games";

export function useProfile(game: Game, name: string | null, personaId?: string | null) {
  return useQuery({
    ...orpc.players.profile.queryOptions({
      input: { game, name: name || undefined, personaId: personaId || undefined },
    }),
    enabled: !!name || !!personaId,
    staleTime: 120_000,
    retry: false,
  });
}
