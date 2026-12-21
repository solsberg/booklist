import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const READING_STATUSES = ["want_to_read", "reading", "read"] as const;
export type ReadingStatus = (typeof READING_STATUSES)[number];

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
