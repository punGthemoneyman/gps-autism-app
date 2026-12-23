CREATE TABLE `care_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`sender` text NOT NULL,
	`recipient` text NOT NULL,
	`template` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `care_messages_thread` ON `care_messages` (`space`,`sender`,`recipient`,`created`);