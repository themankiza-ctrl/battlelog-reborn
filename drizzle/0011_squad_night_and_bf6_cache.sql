ALTER TABLE community_events ADD COLUMN group_id TEXT REFERENCES community_groups(id) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE community_events ADD COLUMN primary_server TEXT;
--> statement-breakpoint
ALTER TABLE community_events ADD COLUMN backup_server TEXT;
--> statement-breakpoint
CREATE INDEX community_events_group_starts ON community_events(group_id, starts);
--> statement-breakpoint
CREATE TABLE bf6_portal_snapshot (
    id INTEGER PRIMARY KEY NOT NULL,
    scope TEXT NOT NULL,
    fetched_at INTEGER NOT NULL,
    payload TEXT NOT NULL
);
