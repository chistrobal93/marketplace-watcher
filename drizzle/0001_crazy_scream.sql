CREATE TABLE `alert_criteria` (
	`id` integer PRIMARY KEY NOT NULL,
	`min_score_to_alert` integer DEFAULT 50 NOT NULL,
	`max_alerts_per_run` integer DEFAULT 10 NOT NULL,
	`default_target_margin` real DEFAULT 0.25 NOT NULL,
	`target_margin_by_category` text NOT NULL,
	`block_seller_after_downs` integer DEFAULT 2 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `searches` ADD `exclude_keywords` text;