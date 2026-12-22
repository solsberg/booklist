import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "./client";
import { users } from "./schema";
import { addBook, importBooks, listBooks, setBookStatus } from "./user-books";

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

  describe("importBooks", () => {
    const rows = [
      { line: 2, title: "Dune", author: "Frank Herbert" },
      { line: 3, title: "Emma", author: null },
    ];
    const titlesAndStatus = (userId: string) =>
      listBooks(db, userId)
        .map(({ title, author, status }) => ({ title, author, status }))
        .sort((a, b) => a.title.localeCompare(b.title));

    it("adds the books to the chosen list", () => {
      expect(importBooks(db, "ann", rows, "read")).toEqual({
        imported: 2,
        duplicates: [],
      });
      expect(titlesAndStatus("ann")).toEqual([
        { title: "Dune", author: "Frank Herbert", status: "read" },
        { title: "Emma", author: null, status: "read" },
      ]);
    });

    it("skips books the user already has, ignoring case", () => {
      addBook(db, "ann", { title: "dune", author: "FRANK HERBERT", status: "reading" });
      expect(importBooks(db, "ann", rows, "want_to_read")).toEqual({
        imported: 1,
        duplicates: [2],
      });
      expect(titlesAndStatus("ann")).toEqual([
        { title: "dune", author: "FRANK HERBERT", status: "reading" },
        { title: "Emma", author: null, status: "want_to_read" },
      ]);
    });

    it("treats a different author, or none, as a different book", () => {
      addBook(db, "ann", { title: "Dune", author: null, status: "reading" });
      expect(importBooks(db, "ann", rows, "read").duplicates).toEqual([]);
    });

    it("does not count another user's books as duplicates", () => {
      importBooks(db, "bob", rows, "read");
      expect(importBooks(db, "ann", rows, "read").imported).toBe(2);
      expect(titlesAndStatus("bob")).toHaveLength(2);
    });

    it("adds nothing if any book can't be added", () => {
      expect(() =>
        importBooks(db, "ann", [...rows, { line: 4, title: null as never, author: null }], "read"),
      ).toThrow();
      expect(db.query.books.findMany().sync()).toEqual([]);
    });
  });
});
