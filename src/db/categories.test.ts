import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "./client";
import {
  createCategory,
  deleteCategory,
  findCategory,
  listCategories,
  renameCategory,
} from "./categories";
import { users } from "./schema";
import { addBook, listBooks } from "./user-books";

describe("categories", () => {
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

  const create = (userId: string, name: string) => {
    const result = createCategory(db, userId, name);
    if (!("id" in result)) throw new Error("not created");
    return result.id;
  };

  it("lists the user's categories by name ignoring case, with book counts", () => {
    const sciFi = create("ann", "sci-fi");
    const classics = create("ann", "Classics");
    create("bob", "Bob's");
    addBook(db, "ann", { title: "Dune", author: null, status: "read", categoryIds: [sciFi] });
    addBook(db, "ann", { title: "Emma", author: null, status: "read", categoryIds: [sciFi, classics] });

    expect(listCategories(db, "ann")).toEqual([
      { id: classics, name: "Classics", bookCount: 1 },
      { id: sciFi, name: "sci-fi", bookCount: 2 },
    ]);
  });

  it("rejects a name the user already has, ignoring case", () => {
    create("ann", "Sci-fi");
    expect(createCategory(db, "ann", "SCI-FI")).toEqual({ error: "duplicate" });
    expect(createCategory(db, "bob", "Sci-fi")).toHaveProperty("id");
  });

  it("renames a category, including to its own name in another case", () => {
    const id = create("ann", "Sci-fi");
    expect(renameCategory(db, "ann", id, "SCI-FI")).toEqual({ id });
    expect(findCategory(db, "ann", id)).toEqual({ id, name: "SCI-FI" });
  });

  it("does not rename to another category's name", () => {
    create("ann", "Sci-fi");
    const id = create("ann", "Classics");
    expect(renameCategory(db, "ann", id, "sci-fi")).toEqual({ error: "duplicate" });
  });

  it("does not let another user find, rename or delete a category", () => {
    const id = create("ann", "Sci-fi");
    expect(findCategory(db, "bob", id)).toBeUndefined();
    expect(renameCategory(db, "bob", id, "Mine")).toBe(false);
    expect(deleteCategory(db, "bob", id)).toBe(false);
    expect(findCategory(db, "ann", id)).toEqual({ id, name: "Sci-fi" });
  });

  it("keeps the books when a category is deleted", () => {
    const id = create("ann", "Sci-fi");
    addBook(db, "ann", { title: "Dune", author: null, status: "read", categoryIds: [id] });
    expect(deleteCategory(db, "ann", id)).toBe(true);
    expect(listCategories(db, "ann")).toEqual([]);
    expect(listBooks(db, "ann")).toHaveLength(1);
  });
});
