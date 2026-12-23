CREATE TABLE `video_meetings` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`host_email` text NOT NULL,
	`guest_email` text NOT NULL,
	`title` text NOT NULL,
	`starts_at` integer NOT NULL,
	`duration_minutes` integer NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "video_meetings_status_check" CHECK("video_meetings"."status" in ('scheduled', 'cancelled', 'completed')),
	CONSTRAINT "video_meetings_duration_check" CHECK("video_meetings"."duration_minutes" in (15, 30, 45, 60))
);
--> statement-breakpoint
CREATE INDEX `video_meetings_host_schedule_idx` ON `video_meetings` (`host_email`,`starts_at`);--> statement-breakpoint
CREATE INDEX `video_meetings_guest_schedule_idx` ON `video_meetings` (`guest_email`,`starts_at`);--> statement-breakpoint
CREATE INDEX `video_meetings_space_schedule_idx` ON `video_meetings` (`space`,`starts_at`);