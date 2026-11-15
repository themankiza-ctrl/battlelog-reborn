CREATE TABLE `community_preferences` (
	`member_id` text PRIMARY KEY NOT NULL,
	`theme` text NOT NULL,
	`performance` integer DEFAULT 0 NOT NULL,
	`dim` integer DEFAULT 65 NOT NULL,
	`updated` integer NOT NULL
);
