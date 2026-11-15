import { sql } from "drizzle-orm";
import { db } from "../database";
import { soldiers } from "../database/schema";

type Sighting = {
  personaId: string | null;
  name: string;
  tag: string;
  rank: number | null;
};

const lastWrite = new Map<string, number>();

/** Upsert players seen on live scoreboards (rank + name only, never overwrites full stats). */
export async function recordSightings(game: string, players: Sighting[]) {
  const now = Date.now();
  const rows = players
    .filter((p) => p.personaId && p.name)
    .filter((p) => {
      const k = `${game}:${p.personaId}`;
      if ((lastWrite.get(k) ?? 0) > now - 10 * 60_000) return false;
      lastWrite.set(k, now);
      return true;
    })
    .map((p) => ({
      id: `${game}:pc:${p.personaId}`,
      game,
      platform: "pc",
      personaId: String(p.personaId),
      name: p.name,
      tag: p.tag || null,
      rank: p.rank,
      updatedAt: new Date(),
    }));
  if (lastWrite.size > 50_000) lastWrite.clear();
  for (let i = 0; i < rows.length; i += 50) {
    await db
      .insert(soldiers)
      .values(rows.slice(i, i + 50))
      .onConflictDoUpdate({
        target: soldiers.id,
        set: {
          name: sql`excluded.name`,
          tag: sql`excluded.tag`,
          rank: sql`coalesce(excluded.rank, ${soldiers.rank})`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }
}

export type SoldierUpsert = Omit<typeof soldiers.$inferInsert, "views" | "updatedAt">;

/** Full profile write (from a profile view). Bumps the view counter. */
export async function upsertSoldier(row: SoldierUpsert) {
  await db
    .insert(soldiers)
    .values({ ...row, full: true, views: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: soldiers.id,
      set: { ...row, full: true, views: sql`${soldiers.views} + 1`, updatedAt: new Date() },
    });
}
