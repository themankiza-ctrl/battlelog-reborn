CREATE TABLE `analyst_challenge_members` (
	`id` text PRIMARY KEY NOT NULL,
	`challenge_id` text NOT NULL,
	`member_id` text NOT NULL,
	`tracker_id` text NOT NULL,
	`baseline` integer NOT NULL,
	`joined` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analyst_challenge_members_challenge` ON `analyst_challenge_members` (`challenge_id`);--> statement-breakpoint
CREATE TABLE `analyst_challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`owner` text NOT NULL,
	`game` text NOT NULL,
	`weapon_name` text NOT NULL,
	`weapon_type` text NOT NULL,
	`target` integer NOT NULL,
	`starts` integer NOT NULL,
	`ends` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analyst_challenges_group` ON `analyst_challenges` (`group_id`,`ends`);