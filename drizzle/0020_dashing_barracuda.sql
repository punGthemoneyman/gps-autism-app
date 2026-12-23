CREATE TABLE `blocked_accounts` (
	`email_hash` text PRIMARY KEY NOT NULL,
	`removed_at` integer NOT NULL,
	`removed_by` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `patient_profiles` ADD `age` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `patient_profiles` ADD `diagnoses` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
UPDATE `site_story` SET `text` = 'GPS Autism began with a search for a better way. As we started our journey, we saw how much a family may have to figure out—evaluations, services, school, paperwork, deadlines, and the people who make up a care team. Finding the next step can feel overwhelming when help and information are scattered. Families need a clear place to begin, and a way to keep moving forward together.

Our life has had difficult chapters. We know what it means to face setbacks, keep rebuilding, and hold on to a bigger goal. Denise and I want to build a future where our children can thrive—and where other families don’t have to feel alone while they’re searching for support.

That’s why we’re creating GPS Autism: to help families find relevant resources, organize what matters, and bring the people supporting a child into one connected journey. We want parents to be able to start with questions, learn about evaluations and services, and build a support team around the person they love.

This is personal work for us. It comes from our family’s hopes and the belief that every person deserves to be understood, supported, and given room to grow.

GPS Autism: Ability for disability.' WHERE `id`='founder';
