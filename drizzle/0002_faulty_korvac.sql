CREATE TABLE `care_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `care_audit_space` ON `care_audit` (`space`);--> statement-breakpoint
CREATE TABLE `care_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`author` text NOT NULL,
	`kind` text NOT NULL,
	`area` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`progress` integer NOT NULL,
	`date` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `care_entries_space` ON `care_entries` (`space`);--> statement-breakpoint
CREATE TABLE `care_members` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`scope` text NOT NULL,
	`active` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `care_member_unique` ON `care_members` (`space`,`email`);--> statement-breakpoint
CREATE INDEX `care_member_email` ON `care_members` (`email`);--> statement-breakpoint
CREATE TABLE `care_spaces` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `care_spaces_owner` ON `care_spaces` (`owner`);