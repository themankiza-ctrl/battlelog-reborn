CREATE TABLE `community_event_rsvps` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`member_id` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_event_rsvps_event` ON `community_event_rsvps` (`event_id`);--> statement-breakpoint
CREATE TABLE `community_events` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`game` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`starts` integer NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_events_game_starts` ON `community_events` (`game`,`starts`);--> statement-breakpoint
CREATE TABLE `community_group_members` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`member_id` text NOT NULL,
	`joined` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_group_members_group` ON `community_group_members` (`group_id`);--> statement-breakpoint
CREATE TABLE `community_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`game` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_groups_game` ON `community_groups` (`game`);