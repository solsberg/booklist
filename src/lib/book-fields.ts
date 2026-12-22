// Used in the browser too, so keep database imports out of this file.

/** The longest title or author a user can enter. */
export const MAX_FIELD_LENGTH = 300;

/** Compares books by title and author, ignoring case and outer spaces. */
export function bookKey(book: { title: string; author: string | null }) {
  return `${book.title.trim().toLowerCase()}\u0000${(book.author ?? "").trim().toLowerCase()}`;
}
