CREATE TABLE `sync_outbox` (
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`user_id` text NOT NULL,
	`changed_at` text NOT NULL,
	PRIMARY KEY(`entity`, `entity_id`)
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`user_id` text PRIMARY KEY NOT NULL,
	`server_change` integer NOT NULL,
	`last_synced_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
