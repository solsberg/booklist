import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "./client";
import type { ReadingStatus } from "../lib/reading-status";
import { books, userBooks } from "./schema";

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
  book: { title: string; author: string | null; status: ReadingStatus },
) {
  return db.transaction((tx) => {
    const { id } = tx
      .insert(books)
      .values({ title: book.title, author: book.author })
      .returning({ id: books.id })
      .get();
    tx.insert(userBooks).values({ userId, bookId: id, status: book.status }).run();
    return id;
  });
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
