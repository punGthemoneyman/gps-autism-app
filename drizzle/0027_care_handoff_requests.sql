CREATE TABLE `care_handoff_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`profile` text NOT NULL,
	`manager_space` text NOT NULL,
	`manager_profile` text NOT NULL,
	`requester_id` text NOT NULL,
	`requester_email` text NOT NULL,
	`role` text NOT NULL,
	`scope` text NOT NULL,
	`specialty` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`status` text NOT NULL DEFAULT 'Pending',
	`decided_at` integer,
	CONSTRAINT `care_handoff_request_unique` UNIQUE(`space`,`profile`,`requester_email`,`status`)
);
CREATE INDEX `care_handoff_requests_profile` ON `care_handoff_requests` (`profile`,`status`);
CREATE INDEX `care_handoff_requests_requester` ON `care_handoff_requests` (`requester_id`,`status`);
