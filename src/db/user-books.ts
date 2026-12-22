import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "./client";
import { bookKey } from "../lib/book-fields";
import type { ReadingStatus } from "../lib/reading-status";
import { books, userBooks } from "./schema";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type NewBook = { title: string; author: string | null };

export type ListedBook = ReturnType<typeof listBooks>[number];

export function listBooks(db: Db, userId: string) {
  return db
    .select({
      id: books.id,
      title: books.title,
      author: books.author,
      status: userBooks.status,
    })
    .from(userBooks)
    .innerJoin(books, eq(userBooks.bookId, books.id))
    .where(eq(userBooks.userId, userId))
    .orderBy(desc(userBooks.createdAt), asc(books.title))
    .all();
}

/** Creates a book and puts it on one of the user's lists. */
export function addBook(
  db: Db,
  userId: string,
  book: NewBook & { status: ReadingStatus },
) {
  return db.transaction((tx) => insertUserBook(tx, userId, book, book.status));
}

/**
 * Adds books from an import to one of the user's lists, in one transaction.
 * Skips books the user already has, matching title and author ignoring case.
 * Returns how many were added and the lines of the ones skipped.
 */
export function importBooks(
  db: Db,
  userId: string,
  newBooks: (NewBook & { line: number })[],
  status: ReadingStatus,
) {
  return db.transaction((tx) => {
    const owned = new Set(
      tx
        .select({ title: books.title, author: books.author })
        .from(userBooks)
        .innerJoin(books, eq(userBooks.bookId, books.id))
        .where(eq(userBooks.userId, userId))
        .all()
        .map(bookKey),
    );

    let imported = 0;
    const duplicates: number[] = [];
    for (const book of newBooks) {
      if (owned.has(bookKey(book))) {
        duplicates.push(book.line);
      } else {
        insertUserBook(tx, userId, book, status);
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
