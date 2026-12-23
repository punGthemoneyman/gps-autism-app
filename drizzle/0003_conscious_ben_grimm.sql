CREATE TABLE `person_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`connection` text NOT NULL,
	`bio` text NOT NULL,
	`avatar_version` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `person_profiles_email_unique` ON `person_profiles` (`email`);--> statement-breakpoint
ALTER TABLE `care_spaces` ADD `avatar_version` integer DEFAULT 0 NOT NULL;