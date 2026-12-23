CREATE TABLE `permission_drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`creator_id` text NOT NULL,
	`discloser` text NOT NULL,
	`recipient` text NOT NULL,
	`record_category` text NOT NULL,
	`purpose` text NOT NULL,
	`signer_name` text NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL,
	`withdrawn` integer
);
--> statement-breakpoint
CREATE INDEX `permission_drafts_space` ON `permission_drafts` (`space`);