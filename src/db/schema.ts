import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { READING_STATUSES } from "../lib/reading-status";

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const createdAt = () =>
  integer({ mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable("users", {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  createdAt: createdAt(),
});

export const books = sqliteTable("books", {
  id: id(),
  title: text().notNull(),
  author: text(),
  coverUrl: text(),
  // Set when the book came from Open Library, null when added by hand.
  openLibraryKey: text().unique(),
  createdAt: createdAt(),
});

export const userBooks = sqliteTable(
  "user_books",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: text()
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    status: text({ enum: READING_STATUSES }).notNull().default("want_to_read"),
    rating: integer(),
    notes: text(),
    startedAt: integer({ mode: "timestamp" }),
    finishedAt: integer({ mode: "timestamp" }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.bookId] }),
    index("user_books_user_status_idx").on(table.userId, table.status),
    check(
      "user_books_status_check",
      sql`${table.status} in ('want_to_read', 'reading', 'read')`,
    ),
    check("user_books_rating_check", sql`${table.rating} between 1 and 5`),
  ],
);

export const categories = sqliteTable(
  "categories",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    // The trimmed, lower-cased name, so names are unique ignoring case.
    // Computed in JS because SQLite's lower() only handles ASCII.
    nameKey: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("categories_user_name_key_idx").on(table.userId, table.nameKey),
    // The target of user_book_categories' foreign key, which ties a link to
    // a category of the same user.
    uniqueIndex("categories_id_user_idx").on(table.id, table.userId),
  ],
);

export const userBookCategories = sqliteTable(
  "user_book_categories",
  {
    userId: text().notNull(),
    bookId: text().notNull(),
    categoryId: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.bookId, table.categoryId] }),
    index("user_book_categories_user_category_idx").on(table.userId, table.categoryId),
    // Both keys include the user, so a user's book can only be linked to
    // that user's own categories.
    foreignKey({
      columns: [table.userId, table.bookId],
      foreignColumns: [userBooks.userId, userBooks.bookId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.categoryId, table.userId],
      foreignColumns: [categories.id, categories.userId],
    }).onDelete("cascade"),
  ],
);
