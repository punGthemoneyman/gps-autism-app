CREATE TABLE `patient_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`name` text NOT NULL,
	`overview` text NOT NULL,
	`communication` text NOT NULL,
	`strengths` text NOT NULL,
	`needs` text NOT NULL,
	`routines` text NOT NULL,
	`safety` text NOT NULL,
	`supports` text NOT NULL,
	`goals` text NOT NULL,
	`journey` text NOT NULL,
	`private_notes` text NOT NULL,
	`updated_at` integer NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `patient_profiles_space` ON `patient_profiles` (`space`);--> statement-breakpoint
CREATE TABLE `patient_updates` (
	`id` text PRIMARY KEY NOT NULL,
	`profile` text NOT NULL,
	`space` text NOT NULL,
	`author` text NOT NULL,
	`kind` text NOT NULL,
	`area` text NOT NULL,
	`body` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `patient_updates_profile_created` ON `patient_updates` (`profile`,`created`);