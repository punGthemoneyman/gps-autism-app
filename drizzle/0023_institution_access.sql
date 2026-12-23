ALTER TABLE `care_entries` ADD `profile_id` text;
CREATE INDEX `care_entries_profile` ON `care_entries` (`space`,`profile_id`,`area`);
CREATE TABLE `care_profile_access` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`profile` text NOT NULL,
	`email` text NOT NULL,
	`scope` text NOT NULL,
	`granted_by` text NOT NULL,
	`created` integer NOT NULL,
	`revoked_at` integer,
	CONSTRAINT `care_profile_access_unique` UNIQUE(`space`,`profile`,`email`)
);
CREATE INDEX `care_profile_access_member` ON `care_profile_access` (`space`,`email`);
CREATE INDEX `care_profile_access_profile` ON `care_profile_access` (`profile`);
CREATE TABLE `institution_settings` (
	`space` text PRIMARY KEY NOT NULL,
	`context` text NOT NULL,
	`agreement_status` text DEFAULT 'Not reviewed' NOT NULL,
	`retention_review_at` integer,
	`updated_by` text NOT NULL,
	`updated_at` integer NOT NULL
);
