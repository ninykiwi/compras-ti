CREATE TABLE `approval_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`min_cents` integer NOT NULL,
	`max_cents` integer,
	`required_role` text NOT NULL,
	CONSTRAINT "approval_rules_min_cents_check" CHECK("approval_rules"."min_cents" >= 0),
	CONSTRAINT "approval_rules_max_cents_check" CHECK("approval_rules"."max_cents" IS NULL OR "approval_rules"."max_cents" >= "approval_rules"."min_cents"),
	CONSTRAINT "approval_rules_required_role_check" CHECK("approval_rules"."required_role" IN ('MANAGER', 'DIRECTOR'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `approval_rules_min_cents_unique` ON `approval_rules` (`min_cents`);--> statement-breakpoint
CREATE TABLE `budget_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`cost_center_id` text NOT NULL,
	`request_id` text NOT NULL,
	`type` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`cost_center_id`) REFERENCES `cost_centers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`request_id`) REFERENCES `purchase_requests`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "budget_entries_type_check" CHECK("budget_entries"."type" IN ('RESERVE', 'RELEASE', 'SPEND')),
	CONSTRAINT "budget_entries_amount_cents_check" CHECK("budget_entries"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE INDEX `budget_entries_cost_center_id_idx` ON `budget_entries` (`cost_center_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `budget_entries_request_type_unique` ON `budget_entries` (`request_id`,`type`);--> statement-breakpoint
CREATE UNIQUE INDEX `budget_entries_request_settlement_unique` ON `budget_entries` (`request_id`) WHERE "budget_entries"."type" IN ('RELEASE', 'SPEND');--> statement-breakpoint
CREATE TABLE `purchase_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`cost_center_id` text NOT NULL,
	`requester_name` text NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`total_cents` integer NOT NULL,
	`required_role` text,
	`submitted_at` integer,
	`decided_by` text,
	`decided_at` integer,
	`rejection_reason` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`cost_center_id`) REFERENCES `cost_centers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "purchase_requests_status_check" CHECK("purchase_requests"."status" IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED')),
	CONSTRAINT "purchase_requests_total_cents_check" CHECK("purchase_requests"."total_cents" > 0),
	CONSTRAINT "purchase_requests_required_role_check" CHECK("purchase_requests"."required_role" IN ('MANAGER', 'DIRECTOR'))
);
--> statement-breakpoint
CREATE INDEX `purchase_requests_status_cost_center_idx` ON `purchase_requests` (`status`,`cost_center_id`);--> statement-breakpoint
CREATE TABLE `request_items` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`description` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price_cents` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `purchase_requests`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "request_items_quantity_check" CHECK("request_items"."quantity" > 0),
	CONSTRAINT "request_items_unit_price_cents_check" CHECK("request_items"."unit_price_cents" > 0)
);
--> statement-breakpoint
CREATE INDEX `request_items_request_id_idx` ON `request_items` (`request_id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_cost_centers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`budget_cents` integer NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "cost_centers_budget_cents_check" CHECK("__new_cost_centers"."budget_cents" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_cost_centers`("id", "name", "budget_cents", "created_at") SELECT "id", "name", "budget_cents", "created_at" FROM `cost_centers`;--> statement-breakpoint
DROP TABLE `cost_centers`;--> statement-breakpoint
ALTER TABLE `__new_cost_centers` RENAME TO `cost_centers`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `cost_centers_name_unique` ON `cost_centers` (`name`);