CREATE TABLE `care_entry_media` (
	`id` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`space` text NOT NULL,
	`object_key` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`author_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `care_entry_media_entry_id_unique` ON `care_entry_media` (`entry_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `care_entry_media_object_key_unique` ON `care_entry_media` (`object_key`);--> statement-breakpoint
CREATE INDEX `care_entry_media_space_idx` ON `care_entry_media` (`space`,`entry_id`);--> statement-breakpoint
CREATE TABLE `community_blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`blocker_id` text NOT NULL,
	`blocked_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_block_pair_unique` ON `community_blocks` (`blocker_id`,`blocked_id`);--> statement-breakpoint
CREATE TABLE `community_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`author_id` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_comments_post_idx` ON `community_comments` (`post_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`requester_id` text NOT NULL,
	`recipient_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "community_connection_status_check" CHECK("community_connections"."status" in ('pending', 'accepted', 'declined'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_connection_pair_unique` ON `community_connections` (`requester_id`,`recipient_id`);--> statement-breakpoint
CREATE INDEX `community_connection_recipient_status_idx` ON `community_connections` (`recipient_id`,`status`);--> statement-breakpoint
CREATE TABLE `community_event_rsvps` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text DEFAULT 'going' NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "community_event_rsvp_status_check" CHECK("community_event_rsvps"."status" in ('going', 'not_going'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_event_rsvp_unique` ON `community_event_rsvps` (`post_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `community_group_members` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`joined_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_group_member_unique` ON `community_group_members` (`group_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `community_group_member_user_idx` ON `community_group_members` (`user_id`);--> statement-breakpoint
CREATE TABLE `community_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`creator_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `community_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`sender_id` text NOT NULL,
	`recipient_id` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_messages_thread_idx` ON `community_messages` (`sender_id`,`recipient_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`kind` text DEFAULT 'post' NOT NULL,
	`content` text NOT NULL,
	`group_id` text,
	`media_key` text,
	`media_mime` text,
	`event_starts_at` integer,
	`event_location` text,
	`source_space` text,
	`source_entry` text,
	`created_at` integer NOT NULL,
	CONSTRAINT "community_posts_kind_check" CHECK("community_posts"."kind" in ('post', 'event', 'care_share'))
);
--> statement-breakpoint
CREATE INDEX `community_posts_feed_idx` ON `community_posts` (`created_at`);--> statement-breakpoint
CREATE INDEX `community_posts_group_feed_idx` ON `community_posts` (`group_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`bio` text DEFAULT '' NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`joined` integer DEFAULT 0 NOT NULL,
	`discoverable` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_profiles_discovery_idx` ON `community_profiles` (`joined`,`discoverable`);--> statement-breakpoint
CREATE TABLE `community_reactions` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_reaction_unique` ON `community_reactions` (`post_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `community_reaction_post_idx` ON `community_reactions` (`post_id`);--> statement-breakpoint
CREATE TABLE `community_recommendations` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_key` text NOT NULL,
	`provider_name` text NOT NULL,
	`specialty` text NOT NULL,
	`region` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`author_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_recommendation_provider_author_unique` ON `community_recommendations` (`provider_key`,`author_id`);--> statement-breakpoint
CREATE INDEX `community_recommendation_rank_idx` ON `community_recommendations` (`provider_key`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`reporter_id` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_report_unique` ON `community_reports` (`post_id`,`reporter_id`);