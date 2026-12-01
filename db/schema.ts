import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";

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

// Reborn identity is separate from an unverified Battlefield player name.
export const members = sqliteTable('members', {
  id: text('id').primaryKey(), authId: text('auth_id').notNull().unique(),
  handle: text('handle').notNull().unique(), game: text('game').notNull(),
  profiles: text('profiles').notNull().default('{}'), lastSeen: integer('last_seen').notNull(),
});
export const friendships = sqliteTable('friendships', {
  pair: text('pair').primaryKey(), sender: text('sender').notNull(), recipient: text('recipient').notNull(),
  status: text('status').notNull(), created: integer('created').notNull(),
}, t => [index('friend_sender').on(t.sender), index('friend_recipient').on(t.recipient)]);
export const blocks = sqliteTable('blocks', { pair: text('pair').primaryKey(), owner: text('owner').notNull(), target: text('target').notNull() });
export const messages = sqliteTable('messages', {
  seq: integer('seq').primaryKey({autoIncrement:true}), sender: text('sender').notNull(), recipient: text('recipient').notNull(),
  body: text('body').notNull(), nonce: text('nonce').notNull().unique(), created: integer('created').notNull(),
}, t => [index('message_conversation').on(t.sender,t.recipient,t.seq), index('message_inbox').on(t.recipient,t.seq)]);
export const chatReads = sqliteTable('chat_reads', { pair:text('pair').primaryKey(), lastSeq:integer('last_seq').notNull() });
export const socialLimits = sqliteTable('social_limits', { id:text('id').primaryKey(), window:integer('window').notNull(), count:integer('count').notNull() });

export const communityGroups = sqliteTable('community_groups', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), game:text('game').notNull(),
 name:text('name').notNull(), description:text('description').notNull(), created:integer('created').notNull(),
}, t => [index('community_groups_game').on(t.game)]);
export const communityGroupMembers = sqliteTable('community_group_members', {
 id:text('id').primaryKey(), groupId:text('group_id').notNull(), memberId:text('member_id').notNull(), joined:integer('joined').notNull(),
}, t => [index('community_group_members_group').on(t.groupId)]);
export const communityEvents = sqliteTable('community_events', {
 id:text('id').primaryKey(), owner:text('owner').notNull(), game:text('game').notNull(), title:text('title').notNull(),
 description:text('description').notNull(), starts:integer('starts').notNull(), created:integer('created').notNull(),
 groupId:text('group_id').references(() => communityGroups.id, {onDelete:'set null'}),
 primaryServer:text('primary_server'), backupServer:text('backup_server'),
}, t => [index('community_events_game_starts').on(t.game,t.starts), index('community_events_group_starts').on(t.groupId,t.starts)]);
export const bf6PortalSnapshot = sqliteTable('bf6_portal_snapshot', {
 id:integer('id').primaryKey(), scope:text('scope').notNull(),
 fetchedAt:integer('fetched_at').notNull(), payload:text('payload').notNull(),
});
export const communityEventRsvps = sqliteTable('community_event_rsvps', {
 id:text('id').primaryKey(), eventId:text('event_id').notNull(), memberId:text('member_id').notNull(), created:integer('created').notNull(),
}, t => [index('community_event_rsvps_event').on(t.eventId)]);
export const communityPreferences = sqliteTable('community_preferences', {
 memberId:text('member_id').primaryKey(), theme:text('theme').notNull(), performance:integer('performance').notNull().default(0), dim:integer('dim').notNull().default(65), updated:integer('updated').notNull(),
});

// Analyst records are private to the Reborn member who enabled tracking.
export const analystTrackers = sqliteTable('analyst_trackers', {
 id:text('id').primaryKey(), memberId:text('member_id').notNull(), game:text('game').notNull(), personaId:text('persona_id').notNull(), name:text('name').notNull(), created:integer('created').notNull(),
}, t => [uniqueIndex('analyst_tracker_owner_persona').on(t.memberId,t.game,t.personaId)]);
export const analystSnapshots = sqliteTable('analyst_snapshots', {
 id:text('id').primaryKey(), trackerId:text('tracker_id').notNull(), day:text('day').notNull(), captured:integer('captured').notNull(), payload:text('payload').notNull(),
}, t => [index('analyst_snapshots_tracker_date').on(t.trackerId,t.captured)]);
export const analystSessions = sqliteTable('analyst_sessions', {
 id:text('id').primaryKey(), trackerId:text('tracker_id').notNull(), started:integer('started').notNull(), ended:integer('ended'), startPayload:text('start_payload').notNull(), endPayload:text('end_payload'),
}, t => [index('analyst_sessions_tracker_date').on(t.trackerId,t.started)]);
export const analystChallenges = sqliteTable('analyst_challenges', {
 id:text('id').primaryKey(), groupId:text('group_id').notNull(), owner:text('owner').notNull(), game:text('game').notNull(), weaponName:text('weapon_name').notNull(), weaponType:text('weapon_type').notNull(), target:integer('target').notNull(), starts:integer('starts').notNull(), ends:integer('ends').notNull(),
}, t => [index('analyst_challenges_group').on(t.groupId,t.ends)]);
export const analystChallengeMembers = sqliteTable('analyst_challenge_members', {
 id:text('id').primaryKey(), challengeId:text('challenge_id').notNull(), memberId:text('member_id').notNull(), trackerId:text('tracker_id').notNull(), baseline:integer('baseline').notNull(), joined:integer('joined').notNull(), latestKills:integer('latest_kills'), received:integer('received'),
}, t => [index('analyst_challenge_members_challenge').on(t.challengeId)]);

export const accounts = sqliteTable('reborn_accounts', {
 id:text('id').primaryKey(), username:text('username').notNull().unique(),
 password:text('password').notNull(), recovery:text('recovery').notNull(),
 revision:integer('revision').notNull().default(1), created:integer('created').notNull(),
});
export const sessions = sqliteTable('reborn_sessions', {
 token:text('token').primaryKey(), accountId:text('account_id').notNull(),
 revision:integer('revision').notNull(), expires:integer('expires').notNull(),
 steamVerifiedAt:integer('steam_verified_at'),
},t=>[index('session_account').on(t.accountId),index('session_expiry').on(t.expires)]);

export const launcherDevices = sqliteTable('launcher_devices', {
 id:text('id').primaryKey(),accountId:text('account_id').notNull(),
 revision:integer('revision').notNull(),name:text('name').notNull(),proof:text('proof').notNull(),
 created:integer('created').notNull(),revoked:integer('revoked').notNull().default(0),
},t=>[index('launcher_owner').on(t.accountId)]);

export const steamIdentities = sqliteTable('steam_identities', {
 steamId:text('steam_id').primaryKey(), accountId:text('account_id').notNull().unique(),
 discoverable:integer('discoverable').notNull().default(0), linkedAt:integer('linked_at').notNull(),
});
export const steamFlows = sqliteTable('steam_flows', {
 state:text('state').primaryKey(), browserHash:text('browser_hash').notNull(), mode:text('mode').notNull(),
 accountId:text('account_id'), sessionHash:text('session_hash'), revision:integer('revision'),
 origin:text('origin').notNull(), expires:integer('expires').notNull(),
});
export const steamNonces = sqliteTable('steam_nonces', {nonce:text('nonce').primaryKey(),expires:integer('expires').notNull()});
export const steamImports = sqliteTable('steam_imports', {
 accountId:text('account_id').primaryKey(), friends:text('friends').notNull().default('[]'),
 syncedAt:integer('synced_at'), attemptedAt:integer('attempted_at').notNull().default(0), status:text('status').notNull().default('never'),
});
