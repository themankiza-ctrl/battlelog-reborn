CREATE TABLE `favorites` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`game` text NOT NULL,
	`server_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `soldiers` (
	`id` text PRIMARY KEY NOT NULL,
	`game` text NOT NULL,
	`platform` text NOT NULL,
	`persona_id` text NOT NULL,
	`name` text NOT NULL,
	`tag` text,
	`avatar` text,
	`rank` integer,
	`rank_img` text,
	`score` real,
	`kills` integer,
	`deaths` integer,
	`kd` real,
	`kpm` real,
	`spm` real,
	`win_pct` real,
	`accuracy` real,
	`skill` real,
	`seconds_played` integer,
	`full` integer DEFAULT false NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `soldiers_game_idx` ON `soldiers` (`game`);--> statement-breakpoint
CREATE INDEX `soldiers_name_idx` ON `soldiers` (`name`);