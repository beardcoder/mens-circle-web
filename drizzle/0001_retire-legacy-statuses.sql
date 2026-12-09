-- The first back office's statuses: an attended seat stays a seat, a waiting list place is none.
UPDATE registrations SET status = 'registered' WHERE status = 'attended';
--> statement-breakpoint
UPDATE registrations SET status = 'cancelled' WHERE status = 'waitlist';
