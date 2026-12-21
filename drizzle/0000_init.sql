CREATE TABLE `books` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`cover_url` text,
	`open_library_key` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `books_openLibraryKey_unique` ON `books` (`open_library_key`);--> statement-breakpoint
CREATE TABLE `user_books` (
	`user_id` text NOT NULL,
	`book_id` text NOT NULL,
	`status` text DEFAULT 'want_to_read' NOT NULL,
	`rating` integer,
	`notes` text,
	`started_at` integer,
	`finished_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`user_id`, `book_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_books_status_check" CHECK("user_books"."status" in ('want_to_read', 'reading', 'read')),
	CONSTRAINT "user_books_rating_check" CHECK("user_books"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE INDEX `user_books_user_status_idx` ON `user_books` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);