"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  createCategory,
  deleteCategory,
  findCategory,
  renameCategory,
} from "@/db/categories";
import { isConstraintError } from "@/db/errors";
import { addBook, importBooks, setBookCategories, setBookStatus } from "@/db/user-books";
import { readBookCsv, type SkippedRow } from "@/lib/book-csv";
import { MAX_FIELD_LENGTH } from "@/lib/book-fields";
import { checkCategoryName } from "@/lib/category-fields";
import { getCurrentUserId } from "@/lib/current-user";
import { isReadingStatus } from "@/lib/reading-status";

const MAX_IMPORT_BYTES = 1024 * 1024; // Next.js caps action bodies at 1 MB too.

export type AddBookState = {
  error?: string;
  // What was typed, so the form can keep it after an error.
  title?: string;
  author?: string;
  status?: string;
  categoryIds?: string[];
};

export async function addBookAction(
  _previous: AddBookState,
  formData: FormData,
): Promise<AddBookState> {
  const userId = await getCurrentUserId();
  const title = String(formData.get("title") ?? "").trim();
  const author = String(formData.get("author") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const categoryIds = formData.getAll("categoryId").map(String);
  const fail = (error: string) => ({ error, title, author, status, categoryIds });

  if (!title) return fail("Enter a title.");
  if (title.length > MAX_FIELD_LENGTH || author.length > MAX_FIELD_LENGTH) {
    return fail(`Keep the title and author under ${MAX_FIELD_LENGTH} characters.`);
  }
  if (!isReadingStatus(status)) return fail("Choose a list.");

  try {
    addBook(getDb(), userId, { title, author: author || null, status, categoryIds });
  } catch (error) {
    // A category that was deleted meanwhile, or isn't the user's.
    if (isConstraintError(error, "SQLITE_CONSTRAINT_FOREIGNKEY")) {
      return fail("One of the categories no longer exists. Reload the page and try again.");
    }
    throw error;
  }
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

export async function setBookCategoriesAction(bookId: string, formData: FormData) {
  const userId = await getCurrentUserId();
  const categoryIds = formData.getAll("categoryId");
  if (typeof bookId !== "string" || !categoryIds.every((id) => typeof id === "string")) {
    throw new Error("Invalid request");
  }

  try {
    setBookCategories(getDb(), userId, bookId, categoryIds as string[]);
  } catch (error) {
    if (isConstraintError(error, "SQLITE_CONSTRAINT_FOREIGNKEY")) {
      throw new Error("Invalid request");
    }
    throw error;
  }
  refresh();
}

export type CategoryState = {
  error?: string;
  // What was typed, so the form can keep it after an error.
  name?: string;
};

const duplicateName = (name: string) => ({
  error: `You already have a category called ${name}.`,
  name,
});

export async function createCategoryAction(
  _previous: CategoryState,
  formData: FormData,
): Promise<CategoryState> {
  const userId = await getCurrentUserId();
  const name = String(formData.get("name") ?? "").trim();
  const invalid = checkCategoryName(name);
  if (invalid) return { error: invalid, name };

  const result = createCategory(getDb(), userId, name);
  if ("error" in result) return duplicateName(name);
  revalidatePath("/");
  revalidatePath("/categories");
  return {};
}

export async function renameCategoryAction(
  id: string,
  _previous: CategoryState,
  formData: FormData,
): Promise<CategoryState> {
  const userId = await getCurrentUserId();
  if (typeof id !== "string") throw new Error("Invalid request");
  const name = String(formData.get("name") ?? "").trim();
  const invalid = checkCategoryName(name);
  if (invalid) return { error: invalid, name };

  const result = renameCategory(getDb(), userId, id, name);
  if (!result) return { error: "This category no longer exists.", name };
  if ("error" in result) return duplicateName(name);
  revalidatePath("/");
  revalidatePath("/categories");
  return {};
}

export async function deleteCategoryAction(id: string) {
  const userId = await getCurrentUserId();
  if (typeof id !== "string") throw new Error("Invalid request");

  deleteCategory(getDb(), userId, id);
  revalidatePath("/");
  redirect("/categories");
}

export type ImportBooksState = {
  error?: string;
  // Set after an import, even if no books were added.
  imported?: number;
  skipped?: SkippedRow[];
  // The list and category chosen, so the form can keep them.
  status?: string;
  categoryId?: string;
  // The chosen category's name, for the result message.
  categoryName?: string;
};

export async function importBooksAction(
  _previous: ImportBooksState,
  formData: FormData,
): Promise<ImportBooksState> {
  const userId = await getCurrentUserId();
  const file = formData.get("file");
  const status = String(formData.get("status") ?? "");
  const categoryId = String(formData.get("categoryId") ?? "");
  const fail = (error: string) => ({ error, status, categoryId });

  if (!(file instanceof File) || file.size === 0) {
    return fail("Choose a CSV file to import.");
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return fail("The file is too big. Import files of 1 MB or less.");
  }
  if (!isReadingStatus(status)) return fail("Choose a list.");
  const category = categoryId ? findCategory(getDb(), userId, categoryId) : undefined;
  if (categoryId && !category) {
    return fail("That category no longer exists. Choose another one.");
  }

  const result = readBookCsv(await file.text());
  if ("error" in result) return fail(result.error);

  const { imported, duplicates } = importBooks(
    getDb(),
    userId,
    result.books,
    status,
    category?.id,
  );
  const duplicateReason = category
    ? `already on your lists, added to ${category.name}`
    : "already on your lists";
  const skipped = [
    ...result.skipped,
    ...duplicates.map((line) => ({ line, reason: duplicateReason })),
  ].sort((a, b) => a.line - b.line);

  // refresh() would only rerun this page. This also drops any copy of the
  // home page the browser has prefetched, so the lists show the new books.
  revalidatePath("/");
  revalidatePath("/categories");
  return { imported, skipped, status, categoryId, categoryName: category?.name };
}
