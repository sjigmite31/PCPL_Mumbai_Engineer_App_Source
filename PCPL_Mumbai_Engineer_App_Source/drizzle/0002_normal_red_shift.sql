CREATE TABLE `pcpl_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`case_id` text NOT NULL,
	`engineer_id` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pcpl_assignments_case_id_unique` ON `pcpl_assignments` (`case_id`);