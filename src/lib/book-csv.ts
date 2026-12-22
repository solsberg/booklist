// Kept free of database imports so it can be unit tested on its own.
import { bookKey, MAX_FIELD_LENGTH } from "./book-fields";
import { CsvError, parseCsv } from "./csv";

export const MAX_IMPORT_ROWS = 1000;

export type CsvBook = { line: number; title: string; author: string | null };
export type SkippedRow = { line: number; reason: string };

export type BookCsvResult =
  | { error: string }
  | { books: CsvBook[]; skipped: SkippedRow[] };

/**
 * Reads books from CSV text with a header row. The header must have a
 * `title` column; `author` is optional and other columns are ignored.
 * Rows that can't be used are returned in `skipped`, with the reason.
 * Problems with the file as a whole are returned as `error`.
 */
export function readBookCsv(text: string): BookCsvResult {
  let rows;
  try {
    rows = parseCsv(text);
  } catch (error) {
    if (error instanceof CsvError) return { error: error.message };
    throw error;
  }

  const [header, ...data] = rows;
  if (!header) return { error: "The file is empty." };

  const names = header.fields.map((name) => name.trim().toLowerCase());
  const titleColumn = names.indexOf("title");
  const authorColumn = names.indexOf("author");
  if (titleColumn === -1) {
    return { error: "The first line must be a header row with a title column." };
  }
  if (data.length === 0) return { error: "The file has no books in it." };
  if (data.length > MAX_IMPORT_ROWS) {
    return {
      error: `The file has ${data.length} books. Import at most ${MAX_IMPORT_ROWS} at a time.`,
    };
  }

  const books: CsvBook[] = [];
  const skipped: SkippedRow[] = [];
  const seen = new Map<string, number>(); // Book key to the line it's on.

  for (const { line, fields } of data) {
    const title = (fields[titleColumn] ?? "").trim();
    const author =
      authorColumn === -1 ? null : (fields[authorColumn] ?? "").trim() || null;

    const reason = !title
      ? "no title"
      : title.length > MAX_FIELD_LENGTH
        ? `title is over ${MAX_FIELD_LENGTH} characters`
        : author && author.length > MAX_FIELD_LENGTH
          ? `author is over ${MAX_FIELD_LENGTH} characters`
          : undefined;
    if (reason) {
      skipped.push({ line, reason });
      continue;
    }

    const key = bookKey({ title, author });
    const earlier = seen.get(key);
    if (earlier !== undefined) {
      skipped.push({ line, reason: `same book as line ${earlier}` });
      continue;
    }
    seen.set(key, line);
    books.push({ line, title, author });
  }

  return { books, skipped };
}
