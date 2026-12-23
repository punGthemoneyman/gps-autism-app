CREATE TABLE `institution_authorizations` (
	`id` text PRIMARY KEY NOT NULL,
	`space` text NOT NULL,
	`profile` text NOT NULL,
	`authorizer_name` text NOT NULL,
	`authorizer_email` text NOT NULL,
	`authority_type` text NOT NULL,
	`recipient_email` text NOT NULL,
	`scope` text NOT NULL,
	`purpose` text NOT NULL,
	`expires_at` integer NOT NULL,
	`status` text NOT NULL,
	`recorded_by` text NOT NULL,
	`created` integer NOT NULL,
	`withdrawn_at` integer
);
CREATE INDEX `institution_authorizations_member` ON `institution_authorizations` (`space`,`profile`,`recipient_email`,`scope`);
CREATE INDEX `institution_authorizations_expiry` ON `institution_authorizations` (`expires_at`);
