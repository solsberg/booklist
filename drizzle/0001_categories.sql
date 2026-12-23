CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_user_name_key_idx` ON `categories` (`user_id`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_id_user_idx` ON `categories` (`id`,`user_id`);--> statement-breakpoint
CREATE TABLE `user_book_categories` (
	`user_id` text NOT NULL,
	`book_id` text NOT NULL,
	`category_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`user_id`, `book_id`, `category_id`),
	FOREIGN KEY (`user_id`,`book_id`) REFERENCES `user_books`(`user_id`,`book_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`,`user_id`) REFERENCES `categories`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `user_book_categories_user_category_idx` ON `user_book_categories` (`user_id`,`category_id`);