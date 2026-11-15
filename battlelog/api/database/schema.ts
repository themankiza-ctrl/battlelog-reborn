import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";

/**
 * Every soldier the app has seen — via a profile lookup or a live scoreboard.
 * Powers the community leaderboards.
 */
export const soldiers = sqliteTable(
  "soldiers",
  {
    id: text("id").primaryKey(), // `${game}:${platform}:${personaId}`
    game: text("game").notNull(),
    platform: text("platform").notNull(),
    personaId: text("persona_id").notNull(),
    name: text("name").notNull(),
    tag: text("tag"),
    avatar: text("avatar"),
    rank: integer("rank"),
    rankImg: text("rank_img"),
    score: real("score"),
    kills: integer("kills"),
    deaths: integer("deaths"),
    kd: real("kd"),
    kpm: real("kpm"),
    spm: real("spm"),
    winPct: real("win_pct"),
    accuracy: real("accuracy"),
    skill: real("skill"),
    secondsPlayed: integer("seconds_played"),
    full: integer("full", { mode: "boolean" }).notNull().default(false), // has full profile stats
    views: integer("views").notNull().default(0),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("soldiers_game_idx").on(t.game), index("soldiers_name_idx").on(t.name)],
);

/** Favourite servers (anonymous, per browser id). */
export const favorites = sqliteTable("favorites", {
  id: text("id").primaryKey(), // `${clientId}:${game}:${serverId}`
  clientId: text("client_id").notNull(),
  game: text("game").notNull(),
  serverId: text("server_id").notNull(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
