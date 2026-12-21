import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "./client";
import { books, userBooks, users } from "./schema";

describe("user_books", () => {
  let db: ReturnType<typeof createDb>;
  let userId: string;
  let bookId: string;

  beforeEach(() => {
    db = createDb(":memory:");
    migrate(db, { migrationsFolder: "drizzle" });
    userId = db
      .insert(users)
      .values({ name: "Reader", email: "reader@example.com" })
      .returning()
      .get().id;
    bookId = db.insert(books).values({ title: "Dune" }).returning().get().id;
  });

  it("starts a book as want_to_read", () => {
    const row = db.insert(userBooks).values({ userId, bookId }).returning().get();
    expect(row.status).toBe("want_to_read");
  });

  it("moves a book between lists by changing its status", () => {
    db.insert(userBooks).values({ userId, bookId }).run();
    db.update(userBooks)
      .set({ status: "reading" })
      .where(and(eq(userBooks.userId, userId), eq(userBooks.bookId, bookId)))
      .run();
    const reading = db
      .select()
      .from(userBooks)
      .where(eq(userBooks.status, "reading"))
      .all();
    expect(reading).toHaveLength(1);
  });

  it("rejects the same book twice for one user", () => {
    db.insert(userBooks).values({ userId, bookId }).run();
    expect(() => db.insert(userBooks).values({ userId, bookId }).run()).toThrow();
  });

  it("rejects ratings outside 1 to 5", () => {
    expect(() =>
      db.insert(userBooks).values({ userId, bookId, rating: 6 }).run(),
    ).toThrow();
  });

  it("rejects a book that does not exist", () => {
    expect(() =>
      db.insert(userBooks).values({ userId, bookId: "missing" }).run(),
    ).toThrow();
  });
});
