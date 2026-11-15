import { and, asc, desc, eq, gt, gte, isNotNull, lt, or, sql } from "drizzle-orm";
import type { db } from "../database";
import { soldiers } from "../database/schema";

export const STANDING_METRICS = ["score", "kills", "kd", "spm"] as const;
type RankingMetric = "score" | "rank" | "kd" | "kpm" | "spm" | "skill" | "kills" | "winPct" | "accuracy" | "secondsPlayed" | "views" | "updatedAt";
export const isRatioMetric = (metric: RankingMetric) => ["kd", "kpm", "spm", "winPct", "accuracy", "skill"].includes(metric);

/** Shared eligibility keeps profile standings and leaderboard rows consistent. */
export function rankingWhere(game: string, metric: RankingMetric) {
  return and(
    eq(soldiers.game, game),
    eq(soldiers.platform, "pc"),
    isNotNull(soldiers[metric]),
    !["rank", "updatedAt", "views"].includes(metric) ? eq(soldiers.full, true) : undefined,
    isRatioMetric(metric) ? gte(soldiers.kills, 500) : undefined,
  );
}

export function rankingOrder(metric: RankingMetric) {
  return [desc(soldiers[metric]), ...(metric === "rank" ? [desc(soldiers.score)] : []), asc(soldiers.name), asc(soldiers.id)];
}

export async function soldierStandings(database: Pick<typeof db, "select">, game: string, personaId: string) {
  const [own] = await database.select().from(soldiers).where(and(eq(soldiers.game, game), eq(soldiers.platform, "pc"), eq(soldiers.personaId, personaId))).limit(1);
  const metrics = await Promise.all(STANDING_METRICS.map(async (metric) => {
    const value = own?.[metric] ?? null;
    const eligible = !!own?.full && value != null && (!isRatioMetric(metric) || (own.kills ?? 0) >= 500);
    if (!eligible) return { metric, position: null, total: null, value, offset: 0, reason: !own ? "not-indexed" : isRatioMetric(metric) && (own.kills ?? 0) < 500 ? "minimum-kills" : "unavailable" };
    const col = soldiers[metric];
    // Exact same tie order as the list, including a unique final key for stable pagination.
    const ahead = or(gt(col, value!), and(eq(col, value!), or(lt(soldiers.name, own.name), and(eq(soldiers.name, own.name), lt(soldiers.id, own.id)))));
    const [result] = await database.select({
      total: sql<number>`count(*)`,
      ahead: sql<number>`coalesce(sum(case when ${ahead} then 1 else 0 end), 0)`,
    }).from(soldiers).where(rankingWhere(game, metric));
    const position = Number(result.ahead) + 1;
    return { metric, position, total: Number(result.total), value, offset: Math.floor((position - 1) / 50) * 50, reason: null };
  }));
  return { metrics, updatedAt: own?.updatedAt ?? null };
}
