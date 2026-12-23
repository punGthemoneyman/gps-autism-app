CREATE TABLE `care_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`scope` text NOT NULL,
	`specialty` text NOT NULL,
	`invited_by` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`accepted_at` integer,
	`accepted_by` text,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE INDEX `care_invitations_email` ON `care_invitations` (`email`);--> statement-breakpoint
CREATE INDEX `care_invitations_space` ON `care_invitations` (`space`);--> statement-breakpoint
CREATE TABLE `team_preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`specialty` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `care_members` ADD `specialty` text DEFAULT 'General support' NOT NULL;