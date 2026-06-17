CREATE TABLE `alerts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`listing_fb_id` text NOT NULL,
	`telegram_message_id` integer,
	`status` text DEFAULT 'sent' NOT NULL,
	`sent_at` integer NOT NULL,
	FOREIGN KEY (`listing_fb_id`) REFERENCES `listings`(`fb_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_alerts_listing` ON `alerts` (`listing_fb_id`);--> statement-breakpoint
CREATE TABLE `feedback` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`listing_fb_id` text NOT NULL,
	`verdict` text NOT NULL,
	`text` text,
	`lesson_applied` text,
	`profile_version_before` integer,
	`profile_version_after` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`listing_fb_id`) REFERENCES `listings`(`fb_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_feedback_listing` ON `feedback` (`listing_fb_id`);--> statement-breakpoint
CREATE TABLE `listings` (
	`fb_id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`price` real,
	`currency` text DEFAULT 'CLP' NOT NULL,
	`city` text,
	`url` text NOT NULL,
	`category` text,
	`seller_id` text,
	`image_url` text,
	`search_id` integer,
	`raw_json` text,
	`first_seen` integer NOT NULL,
	`last_seen` integer NOT NULL,
	FOREIGN KEY (`seller_id`) REFERENCES `sellers`(`fb_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`search_id`) REFERENCES `searches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_listings_seller` ON `listings` (`seller_id`);--> statement-breakpoint
CREATE INDEX `idx_listings_category` ON `listings` (`category`);--> statement-breakpoint
CREATE INDEX `idx_listings_search` ON `listings` (`search_id`);--> statement-breakpoint
CREATE TABLE `preference_profiles` (
	`version` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`markdown` text NOT NULL,
	`diff` text,
	`feedback_origin_id` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `scores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`listing_fb_id` text NOT NULL,
	`score` integer NOT NULL,
	`estimated_margin` real,
	`reasons` text,
	`profile_version` integer,
	`model` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`listing_fb_id`) REFERENCES `listings`(`fb_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_scores_listing` ON `scores` (`listing_fb_id`);--> statement-breakpoint
CREATE TABLE `scrape_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`search_id` integer,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`pages_loaded` integer DEFAULT 0 NOT NULL,
	`new_listings` integer DEFAULT 0 NOT NULL,
	`error_count` integer DEFAULT 0 NOT NULL,
	`mb_used` real,
	`status` text DEFAULT 'ok' NOT NULL,
	`note` text,
	FOREIGN KEY (`search_id`) REFERENCES `searches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_runs_search` ON `scrape_runs` (`search_id`);--> statement-breakpoint
CREATE TABLE `searches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`query` text NOT NULL,
	`type` text DEFAULT 'resale' NOT NULL,
	`min_price` real,
	`max_price` real,
	`city` text NOT NULL,
	`radius_km` integer DEFAULT 60 NOT NULL,
	`category` text,
	`every_minutes` integer DEFAULT 120 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `seller_listings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`seller_id` text NOT NULL,
	`listing_fb_id` text NOT NULL,
	`title` text,
	`price` real,
	`url` text,
	`seen_at` integer NOT NULL,
	FOREIGN KEY (`seller_id`) REFERENCES `sellers`(`fb_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_seller_listings_seller` ON `seller_listings` (`seller_id`);--> statement-breakpoint
CREATE TABLE `sellers` (
	`fb_id` text PRIMARY KEY NOT NULL,
	`name` text,
	`url` text,
	`first_seen` integer NOT NULL,
	`last_seen` integer NOT NULL
);
