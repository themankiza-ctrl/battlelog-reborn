import { z } from "zod";
import { base } from "../__core/app";
import { GAMETOOLS, getJson, getUpstreamMetrics } from "../lib/http";
import { gametoolsStatus } from "../lib/upstream-schemas";

export const status = {
  health: base.handler(async () => ({
    status: "ok" as const,
    upstream: getUpstreamMetrics(),
  })),
  game: base.input(z.object({ game: z.enum(["bf4", "bf1", "bf6"]) })).handler(async ({ input }) => {
    const url = input.game === "bf6" ? `${GAMETOOLS}/bf6/status/` : `${GAMETOOLS}/${input.game}/status/?platform=pc`;
    const d = await getJson(url, 120_000, undefined, { schema: gametoolsStatus }).catch(() => null);
    if (!d) return null;
    const r = d.regions?.ALL ?? d.regions?.all ?? d;
    const amounts = r.amounts ?? r;
    return {
      servers: Number(amounts.serverAmount ?? amounts.servers ?? 0) || null,
      soldiers: Number(amounts.soldierAmount ?? amounts.soldiers ?? 0) || null,
      queue: Number(amounts.queueAmount ?? 0) || null,
      community: Number(amounts.communitySoldierAmount ?? 0) || null,
      updated: d.timeStamp ?? null,
      maps: Object.entries<number>(r.mapPlayers ?? {})
        .map(([name, players]) => ({ name: name.replace(/([a-z])([A-Z])/g, "$1 $2"), players: Number(players) || 0 }))
        .sort((a, b) => b.players - a.players)
        .slice(0, 8),
    };
  }),
};
