CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`type` text NOT NULL,
	`actor` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `purchase_requests`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "audit_events_type_check" CHECK("audit_events"."type" IN ('CREATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'))
);
--> statement-breakpoint
CREATE INDEX `audit_events_request_id_idx` ON `audit_events` (`request_id`);