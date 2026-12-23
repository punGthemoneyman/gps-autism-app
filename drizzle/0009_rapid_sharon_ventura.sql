CREATE TABLE `safety_plans` (
	`user_id` text PRIMARY KEY NOT NULL,
	`plan_json` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `care_entries` ADD `assignee` text;--> statement-breakpoint
ALTER TABLE `care_entries` ADD `reviewed_at` integer;