CREATE TABLE `reborn_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password` text NOT NULL,
	`recovery` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reborn_accounts_username_unique` ON `reborn_accounts` (`username`);--> statement-breakpoint
CREATE TABLE `reborn_sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`revision` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `session_account` ON `reborn_sessions` (`account_id`);--> statement-breakpoint
CREATE INDEX `session_expiry` ON `reborn_sessions` (`expires`);