CREATE TABLE `maintenance_events` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`severity` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`summary` text NOT NULL,
	`created_at` integer NOT NULL,
	`resolved_at` integer
);
--> statement-breakpoint
CREATE INDEX `maintenance_events_status_time` ON `maintenance_events` (`status`,`created_at`);
