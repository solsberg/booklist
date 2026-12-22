"use server";

import { refresh, revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { addBook, importBooks, setBookStatus } from "@/db/user-books";
import { readBookCsv, type SkippedRow } from "@/lib/book-csv";
import { MAX_FIELD_LENGTH } from "@/lib/book-fields";
import { getCurrentUserId } from "@/lib/current-user";
import { isReadingStatus } from "@/lib/reading-status";

const MAX_IMPORT_BYTES = 1024 * 1024; // Next.js caps action bodies at 1 MB too.

export type AddBookState = {
  error?: string;
  // What was typed, so the form can keep it after an error.
  title?: string;
  author?: string;
  status?: string;
};

export async function addBookAction(
  _previous: AddBookState,
  formData: FormData,
): Promise<AddBookState> {
  const userId = await getCurrentUserId();
  const title = String(formData.get("title") ?? "").trim();
  const author = String(formData.get("author") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!title) return { error: "Enter a title.", title, author, status };
  if (title.length > MAX_FIELD_LENGTH || author.length > MAX_FIELD_LENGTH) {
    return {
      error: `Keep the title and author under ${MAX_FIELD_LENGTH} characters.`,
      title,
      author,
      status,
    };
  }
  if (!isReadingStatus(status)) {
    return { error: "Choose a list.", title, author, status };
  }

  addBook(getDb(), userId, { title, author: author || null, status });
  refresh();
  return {};
}

export async function moveBookAction(bookId: string, formData: FormData) {
  const userId = await getCurrentUserId();
  const status = formData.get("status");
  // Actions can be called directly, so don't trust the arguments.
  if (typeof bookId !== "string" || !isReadingStatus(status)) {
    throw new Error("Invalid request");
  }

  setBookStatus(getDb(), userId, bookId, status);
  refresh();
}

export type ImportBooksState = {
  error?: string;
  // Set after an import, even if no books were added.
  imported?: number;
  skipped?: SkippedRow[];
  // The list chosen, so the form can keep it.
  status?: string;
};

export async function importBooksAction(
  _previous: ImportBooksState,
  formData: FormData,
): Promise<ImportBooksState> {
  const userId = await getCurrentUserId();
  const file = formData.get("file");
  const status = String(formData.get("status") ?? "");
  const fail = (error: string) => ({ error, status });

  if (!(file instanceof File) || file.size === 0) {
    return fail("Choose a CSV file to import.");
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return fail("The file is too big. Import files of 1 MB or less.");
  }
  if (!isReadingStatus(status)) return fail("Choose a list.");

  const result = readBookCsv(await file.text());
  if ("error" in result) return fail(result.error);

  const { imported, duplicates } = importBooks(getDb(), userId, result.books, status);
  const skipped = [
    ...result.skipped,
    ...duplicates.map((line) => ({ line, reason: "already on your lists" })),
  ].sort((a, b) => a.line - b.line);

  // refresh() would only rerun this page. This also drops any copy of the
  // home page the browser has prefetched, so the lists show the new books.
  revalidatePath("/");
  return { imported, skipped, status };
}
