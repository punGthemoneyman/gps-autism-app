CREATE TABLE `legal_readiness_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`jurisdiction` text NOT NULL,
	`control_key` text NOT NULL,
	`status` text NOT NULL,
	`evidence_url` text NOT NULL,
	`note` text NOT NULL,
	`actor_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `legal_readiness_subject_time` ON `legal_readiness_reviews` (`jurisdiction`,`control_key`,`created_at`);