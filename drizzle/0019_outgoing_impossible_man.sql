CREATE TABLE `billing_provider_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`event_id` text NOT NULL,
	`received_at` integer NOT NULL,
	CONSTRAINT "billing_provider_events_provider_check" CHECK("billing_provider_events"."provider" in ('stripe', 'apple', 'google_play'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_provider_events_provider_event_unique` ON `billing_provider_events` (`provider`,`event_id`);--> statement-breakpoint
CREATE TABLE `billing_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_subscription_id` text NOT NULL,
	`provider_customer_id` text,
	`plan_key` text NOT NULL,
	`status` text NOT NULL,
	`environment` text NOT NULL,
	`current_period_end` integer,
	`cancel_at_period_end` integer DEFAULT 0 NOT NULL,
	`verified_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_event_id` text NOT NULL,
	CONSTRAINT "billing_subscriptions_provider_check" CHECK("billing_subscriptions"."provider" in ('stripe', 'apple', 'google_play')),
	CONSTRAINT "billing_subscriptions_environment_check" CHECK("billing_subscriptions"."environment" in ('test', 'live')),
	CONSTRAINT "billing_subscriptions_status_check" CHECK("billing_subscriptions"."status" in ('active', 'trialing', 'grace_period', 'past_due', 'pending', 'canceled', 'expired', 'revoked', 'unpaid', 'unknown'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `billing_subscriptions_provider_subscription_unique` ON `billing_subscriptions` (`provider`,`provider_subscription_id`);--> statement-breakpoint
CREATE INDEX `billing_subscriptions_user_idx` ON `billing_subscriptions` (`user_id`);--> statement-breakpoint
CREATE INDEX `billing_subscriptions_user_environment_idx` ON `billing_subscriptions` (`user_id`,`environment`);