import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "./client";
import { createCategory } from "./categories";
import { users } from "./schema";
import {
  addBook,
  countUncategorized,
  importBooks,
  listBooks,
  setBookCategories,
  setBookStatus,
} from "./user-books";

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
    expect(listBooks(db, "ann")).toEqual([{ id, ...dune, categoryIds: [] }]);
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

  const category = (userId: string, name: string) => {
    const result = createCategory(db, userId, name);
    if (!("id" in result)) throw new Error("not created");
    return result.id;
  };
  const titles = (userId: string, filter?: Parameters<typeof listBooks>[2]) =>
    listBooks(db, userId, filter)
      .map((book) => book.title)
      .sort();

  describe("categories", () => {
    let sciFi: string;
    let classics: string;

    beforeEach(() => {
      sciFi = category("ann", "Sci-fi");
      classics = category("ann", "Classics");
      addBook(db, "ann", { ...dune, categoryIds: [sciFi] });
      addBook(db, "ann", { title: "Emma", author: null, status: "read", categoryIds: [sciFi, classics] });
      addBook(db, "ann", { title: "Ulysses", author: null, status: "read" });
    });

    it("lists all books, one category's, or those with none", () => {
      expect(titles("ann")).toEqual(["Dune", "Emma", "Ulysses"]);
      expect(titles("ann", { categoryId: sciFi })).toEqual(["Dune", "Emma"]);
      expect(titles("ann", { categoryId: classics })).toEqual(["Emma"]);
      expect(titles("ann", "none")).toEqual(["Ulysses"]);
      expect(countUncategorized(db, "ann")).toBe(1);
    });

    it("returns each book's categories", () => {
      const emma = listBooks(db, "ann").find((book) => book.title === "Emma")!;
      expect(emma.categoryIds.sort()).toEqual([sciFi, classics].sort());
    });

    it("does not add a book in another user's category", () => {
      const bobs = category("bob", "Bob's");
      expect(() => addBook(db, "ann", { ...dune, title: "Mine", categoryIds: [bobs] })).toThrow();
      expect(titles("ann")).not.toContain("Mine");
    });

    it("replaces a book's categories", () => {
      const id = listBooks(db, "ann").find((book) => book.title === "Dune")!.id;
      expect(setBookCategories(db, "ann", id, [classics])).toBe(true);
      expect(titles("ann", { categoryId: classics })).toEqual(["Dune", "Emma"]);
      expect(titles("ann", { categoryId: sciFi })).toEqual(["Emma"]);
      expect(setBookCategories(db, "ann", id, [])).toBe(true);
      expect(titles("ann", "none")).toEqual(["Dune", "Ulysses"]);
    });

    it("does not change another user's book or use another user's category", () => {
      const id = listBooks(db, "ann").find((book) => book.title === "Dune")!.id;
      expect(setBookCategories(db, "bob", id, [])).toBe(false);
      const bobs = category("bob", "Bob's");
      expect(() => setBookCategories(db, "ann", id, [bobs])).toThrow();
      expect(titles("ann", { categoryId: sciFi })).toEqual(["Dune", "Emma"]);
    });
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

    it("puts new books and ones the user has in the chosen category", () => {
      const sciFi = category("ann", "Sci-fi");
      addBook(db, "ann", { title: "Dune", author: "Frank Herbert", status: "reading" });
      expect(importBooks(db, "ann", rows, "read", sciFi)).toEqual({
        imported: 1,
        duplicates: [2],
      });
      expect(titles("ann", { categoryId: sciFi })).toEqual(["Dune", "Emma"]);
      // A second import of the same file links nothing twice.
      importBooks(db, "ann", rows, "read", sciFi);
      expect(titles("ann", { categoryId: sciFi })).toEqual(["Dune", "Emma"]);
    });

    it("puts the books in no category when none is chosen", () => {
      importBooks(db, "ann", rows, "read");
      expect(titles("ann", "none")).toEqual(["Dune", "Emma"]);
    });

    it("adds nothing if any book can't be added", () => {
      expect(() =>
        importBooks(db, "ann", [...rows, { line: 4, title: null as never, author: null }], "read"),
      ).toThrow();
      expect(db.query.books.findMany().sync()).toEqual([]);
    });
  });
});
