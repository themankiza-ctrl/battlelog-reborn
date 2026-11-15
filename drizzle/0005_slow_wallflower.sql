CREATE TABLE `steam_flows` (
	`state` text PRIMARY KEY NOT NULL,
	`browser_hash` text NOT NULL,
	`mode` text NOT NULL,
	`account_id` text,
	`session_hash` text,
	`revision` integer,
	`origin` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `steam_identities` (
	`steam_id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`discoverable` integer DEFAULT 0 NOT NULL,
	`linked_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `steam_identities_account_id_unique` ON `steam_identities` (`account_id`);--> statement-breakpoint
CREATE TABLE `steam_imports` (
	`account_id` text PRIMARY KEY NOT NULL,
	`friends` text DEFAULT '[]' NOT NULL,
	`synced_at` integer,
	`attempted_at` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'never' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `steam_nonces` (
	`nonce` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `reborn_sessions` ADD `steam_verified_at` integer;