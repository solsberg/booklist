import { and, asc, count, desc, eq, exists, not, sql, type SQL } from "drizzle-orm";
import type { Db } from "./client";
import { bookKey } from "../lib/book-fields";
import type { ReadingStatus } from "../lib/reading-status";
import { books, userBookCategories, userBooks } from "./schema";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type NewBook = { title: string; author: string | null };

/** Which books to list: all, those with no category, or one category's. */
export type CategoryFilter = "all" | "none" | { categoryId: string };

export type ListedBook = ReturnType<typeof listBooks>[number];

export function listBooks(db: Db, userId: string, filter: CategoryFilter = "all") {
  const rows = db
    .select({
      id: books.id,
      title: books.title,
      author: books.author,
      status: userBooks.status,
    })
    .from(userBooks)
    .innerJoin(books, eq(userBooks.bookId, books.id))
    .where(and(eq(userBooks.userId, userId), categoryCondition(db, filter)))
    .orderBy(desc(userBooks.createdAt), asc(books.title))
    .all();

  const categoryIds = new Map<string, string[]>();
  for (const link of db
    .select({ bookId: userBookCategories.bookId, categoryId: userBookCategories.categoryId })
    .from(userBookCategories)
    .where(eq(userBookCategories.userId, userId))
    .all()) {
    const ids = categoryIds.get(link.bookId) ?? [];
    ids.push(link.categoryId);
    categoryIds.set(link.bookId, ids);
  }

  return rows.map((row) => ({ ...row, categoryIds: categoryIds.get(row.id) ?? [] }));
}

/** How many of the user's books have no category. */
export function countUncategorized(db: Db, userId: string) {
  return db
    .select({ count: count() })
    .from(userBooks)
    .where(and(eq(userBooks.userId, userId), categoryCondition(db, "none")))
    .get()!.count;
}

function categoryCondition(db: Db, filter: CategoryFilter): SQL | undefined {
  if (filter === "all") return undefined;
  const links = (categoryId?: string) =>
    db
      .select({ one: sql`1` })
      .from(userBookCategories)
      .where(
        and(
          eq(userBookCategories.userId, userBooks.userId),
          eq(userBookCategories.bookId, userBooks.bookId),
          categoryId === undefined ? undefined : eq(userBookCategories.categoryId, categoryId),
        ),
      );
  return filter === "none" ? not(exists(links())) : exists(links(filter.categoryId));
}

/**
 * Creates a book and puts it on one of the user's lists, in the given
 * categories. Throws if a category isn't the user's.
 */
export function addBook(
  db: Db,
  userId: string,
  book: NewBook & { status: ReadingStatus; categoryIds?: string[] },
) {
  return db.transaction((tx) => {
    const id = insertUserBook(tx, userId, book, book.status);
    linkCategories(tx, userId, id, book.categoryIds ?? []);
    return id;
  });
}

/**
 * Replaces the categories of one of the user's books. Returns false if the
 * user doesn't have the book; throws if a category isn't the user's.
 */
export function setBookCategories(
  db: Db,
  userId: string,
  bookId: string,
  categoryIds: string[],
) {
  return db.transaction((tx) => {
    const owned = tx
      .select({ bookId: userBooks.bookId })
      .from(userBooks)
      .where(and(eq(userBooks.userId, userId), eq(userBooks.bookId, bookId)))
      .get();
    if (!owned) return false;

    tx.delete(userBookCategories)
      .where(and(eq(userBookCategories.userId, userId), eq(userBookCategories.bookId, bookId)))
      .run();
    linkCategories(tx, userId, bookId, categoryIds);
    return true;
  });
}

/**
 * Adds books from an import to one of the user's lists, in one transaction.
 * Skips books the user already has, matching title and author ignoring case.
 * With a category, both the new books and the skipped ones the user already
 * has are put in it.
 * Returns how many were added and the lines of the ones skipped.
 */
export function importBooks(
  db: Db,
  userId: string,
  newBooks: (NewBook & { line: number })[],
  status: ReadingStatus,
  categoryId?: string,
) {
  return db.transaction((tx) => {
    const owned = new Map(
      tx
        .select({ id: books.id, title: books.title, author: books.author })
        .from(userBooks)
        .innerJoin(books, eq(userBooks.bookId, books.id))
        .where(eq(userBooks.userId, userId))
        .all()
        .map((book) => [bookKey(book), book.id]),
    );
    const categoryIds = categoryId ? [categoryId] : [];

    let imported = 0;
    const duplicates: number[] = [];
    for (const book of newBooks) {
      const ownedId = owned.get(bookKey(book));
      if (ownedId) {
        duplicates.push(book.line);
        linkCategories(tx, userId, ownedId, categoryIds);
      } else {
        const id = insertUserBook(tx, userId, book, status);
        linkCategories(tx, userId, id, categoryIds);
        imported++;
      }
    }
    return { imported, duplicates };
  });
}

function insertUserBook(tx: Tx, userId: string, book: NewBook, status: ReadingStatus) {
  const { id } = tx
    .insert(books)
    .values({ title: book.title, author: book.author })
    .returning({ id: books.id })
    .get();
  tx.insert(userBooks).values({ userId, bookId: id, status }).run();
  return id;
}

// Links that already exist are left as they are.
function linkCategories(tx: Tx, userId: string, bookId: string, categoryIds: string[]) {
  if (categoryIds.length === 0) return;
  tx.insert(userBookCategories)
    .values([...new Set(categoryIds)].map((categoryId) => ({ userId, bookId, categoryId })))
    .onConflictDoNothing()
    .run();
}

/** Moves a book to another list. Returns false if the user doesn't have it. */
export function setBookStatus(
  db: Db,
  userId: string,
  bookId: string,
  status: ReadingStatus,
) {
  const result = db
    .update(userBooks)
    .set({ status })
    .where(and(eq(userBooks.userId, userId), eq(userBooks.bookId, bookId)))
    .run();
  return result.changes > 0;
}
