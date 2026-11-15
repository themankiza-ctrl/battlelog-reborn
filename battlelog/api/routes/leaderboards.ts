import { z } from "zod";
import { and, eq, like, sql } from "drizzle-orm";
import { base } from "../__core/app";
import { db } from "../database";
import { soldiers } from "../database/schema";
import { rankingOrder, rankingWhere, soldierStandings } from "../lib/rankings";

const metric = z.enum(["score", "rank", "kd", "kpm", "spm", "skill", "kills", "winPct", "accuracy", "secondsPlayed", "views", "updatedAt"]);

export const leaderboards = {
  standing: base.input(z.object({ game: z.enum(["bf4", "bf1", "bf6"]), personaId: z.string().min(1).max(30) }))
    .handler(({ input }) => soldierStandings(db, input.game, input.personaId)),
  list: base
    .input(
      z.object({
        game: z.enum(["bf4", "bf1", "bf6"]),
        metric: metric.default("score"),
        q: z.string().max(40).optional(),
        limit: z.number().int().min(1).max(100).default(50),
        offset: z.number().int().min(0).default(0),
      }),
    )
    .handler(async ({ input }) => {
      const where = and(
        rankingWhere(input.game, input.metric),
        input.q ? like(soldiers.name, `%${input.q.replace(/[%_]/g, "")}%`) : undefined,
      );
      const [rows, [{ count }]] = await Promise.all([
        db
          .select()
          .from(soldiers)
          .where(where)
          .orderBy(...rankingOrder(input.metric))
          .limit(input.limit)
          .offset(input.offset),
        db.select({ count: sql<number>`count(*)` }).from(soldiers).where(where),
      ]);
      return { rows, total: Number(count) };
    }),

  stats: base.input(z.object({ game: z.enum(["bf4", "bf1", "bf6"]) })).handler(async ({ input }) => {
    const [r] = await db
      .select({
        total: sql<number>`count(*)`,
        full: sql<number>`sum(case when ${soldiers.full} then 1 else 0 end)`,
        reborn: sql<number>`sum(case when ${soldiers.game} = 'bf4' and ${soldiers.score} >= 32460000 then 1 else 0 end)`,
      })
      .from(soldiers)
      .where(eq(soldiers.game, input.game));
    return { total: Number(r?.total ?? 0), full: Number(r?.full ?? 0), reborn: Number(r?.reborn ?? 0) };
  }),
};
