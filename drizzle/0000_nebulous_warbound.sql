CREATE TABLE `cost_centers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`budget_cents` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cost_centers_name_unique` ON `cost_centers` (`name`);