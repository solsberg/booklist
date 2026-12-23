import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "./client";
import { books, categories, userBookCategories, userBooks, users } from "./schema";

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

describe("categories", () => {
  let db: ReturnType<typeof createDb>;
  let categoryId: string;
  const ann = "ann";
  const bob = "bob";

  beforeEach(() => {
    db = createDb(":memory:");
    migrate(db, { migrationsFolder: "drizzle" });
    db.insert(users)
      .values([
        { id: ann, name: "Ann", email: "ann@example.com" },
        { id: bob, name: "Bob", email: "bob@example.com" },
      ])
      .run();
    db.insert(books).values({ id: "dune", title: "Dune" }).run();
    db.insert(userBooks)
      .values([
        { userId: ann, bookId: "dune" },
        { userId: bob, bookId: "dune" },
      ])
      .run();
    categoryId = db
      .insert(categories)
      .values({ userId: ann, name: "Sci-fi", nameKey: "sci-fi" })
      .returning()
      .get().id;
    db.insert(userBookCategories).values({ userId: ann, bookId: "dune", categoryId }).run();
  });

  const links = () => db.select().from(userBookCategories).all();

  it("rejects a second category with the same name key for one user", () => {
    const again = { userId: ann, name: "SCI-FI", nameKey: "sci-fi" };
    expect(() => db.insert(categories).values(again).run()).toThrow();
    db.insert(categories).values({ ...again, userId: bob }).run();
  });

  it("removes a category's links when it is deleted", () => {
    db.delete(categories).where(eq(categories.id, categoryId)).run();
    expect(links()).toEqual([]);
    expect(db.select().from(userBooks).all()).toHaveLength(2);
  });

  it("removes a book's links when the user's book is removed", () => {
    db.delete(userBooks)
      .where(and(eq(userBooks.userId, ann), eq(userBooks.bookId, "dune")))
      .run();
    expect(links()).toEqual([]);
  });

  it("rejects a link to another user's category", () => {
    expect(() =>
      db.insert(userBookCategories).values({ userId: bob, bookId: "dune", categoryId }).run(),
    ).toThrow();
  });

  it("rejects a link to a book the user doesn't have", () => {
    db.delete(userBooks)
      .where(and(eq(userBooks.userId, ann), eq(userBooks.bookId, "dune")))
      .run();
    expect(() =>
      db.insert(userBookCategories).values({ userId: ann, bookId: "dune", categoryId }).run(),
    ).toThrow();
  });
});
