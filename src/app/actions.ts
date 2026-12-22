"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db";
import { addBook, setBookStatus } from "@/db/user-books";
import { getCurrentUserId } from "@/lib/current-user";
import { isReadingStatus } from "@/lib/reading-status";

const MAX_LENGTH = 300;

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
  if (title.length > MAX_LENGTH || author.length > MAX_LENGTH) {
    return {
      error: `Keep the title and author under ${MAX_LENGTH} characters.`,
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
