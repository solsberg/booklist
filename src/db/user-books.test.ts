import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "./client";
import { users } from "./schema";
import { addBook, listBooks, setBookStatus } from "./user-books";

describe("user books", () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(":memory:");
    migrate(db, { migrationsFolder: "drizzle" });
    db.insert(users)
      .values([
        { id: "ann", name: "Ann", email: "ann@example.com" },
        { id: "bob", name: "Bob", email: "bob@example.com" },
      ])
      .run();
  });

  const dune = { title: "Dune", author: "Frank Herbert", status: "reading" } as const;

  it("adds a book to the chosen list", () => {
    const id = addBook(db, "ann", dune);
    expect(listBooks(db, "ann")).toEqual([{ id, ...dune }]);
  });

  it("only lists the user's own books", () => {
    addBook(db, "ann", dune);
    expect(listBooks(db, "bob")).toEqual([]);
  });

  it("leaves no book behind when it can't be put on a list", () => {
    expect(() => addBook(db, "nobody", dune)).toThrow();
    expect(db.query.books.findMany().sync()).toEqual([]);
  });

  it("moves a book to another list", () => {
    const id = addBook(db, "ann", dune);
    expect(setBookStatus(db, "ann", id, "read")).toBe(true);
    expect(listBooks(db, "ann")[0].status).toBe("read");
  });

  it("does not move another user's book", () => {
    const id = addBook(db, "ann", dune);
    expect(setBookStatus(db, "bob", id, "read")).toBe(false);
    expect(listBooks(db, "ann")[0].status).toBe("reading");
  });
});
