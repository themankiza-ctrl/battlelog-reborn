CREATE TABLE `analyst_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`started` integer NOT NULL,
	`ended` integer,
	`start_payload` text NOT NULL,
	`end_payload` text
);
--> statement-breakpoint
CREATE INDEX `analyst_sessions_tracker_date` ON `analyst_sessions` (`tracker_id`,`started`);--> statement-breakpoint
CREATE TABLE `analyst_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`day` text NOT NULL,
	`captured` integer NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analyst_snapshots_tracker_date` ON `analyst_snapshots` (`tracker_id`,`captured`);--> statement-breakpoint
CREATE TABLE `analyst_trackers` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`game` text NOT NULL,
	`persona_id` text NOT NULL,
	`name` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `analyst_tracker_owner_persona` ON `analyst_trackers` (`member_id`,`game`,`persona_id`);