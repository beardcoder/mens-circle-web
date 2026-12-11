-- Tables of the first back office's mail queue and job log; nothing reads them, and
-- databases started at the baseline never had them.
DROP TABLE IF EXISTS `delivery_jobs`;--> statement-breakpoint
DROP TABLE IF EXISTS `operation_status`;
