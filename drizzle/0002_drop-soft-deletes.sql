-- The first back office only marked rows deleted; nothing reads or writes them now. They go
-- for good (an event takes its list and messages along), then whoever is on no list.
DELETE FROM `registrations` WHERE `deleted` IS NOT NULL;--> statement-breakpoint
DELETE FROM `events` WHERE `deleted` IS NOT NULL;--> statement-breakpoint
DELETE FROM `testimonials` WHERE `deleted` IS NOT NULL;--> statement-breakpoint
DELETE FROM `participants` WHERE `id` NOT IN (SELECT `participant_id` FROM `registrations`);--> statement-breakpoint
ALTER TABLE `events` DROP COLUMN `deleted`;--> statement-breakpoint
ALTER TABLE `registrations` DROP COLUMN `deleted`;--> statement-breakpoint
ALTER TABLE `testimonials` DROP COLUMN `email`;--> statement-breakpoint
ALTER TABLE `testimonials` DROP COLUMN `deleted`;
