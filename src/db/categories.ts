import { and, asc, count, eq } from "drizzle-orm";
import type { Db } from "./client";
import { categoryKey } from "../lib/category-fields";
import { isConstraintError } from "./errors";
import { categories, userBookCategories } from "./schema";

type Saved = { id: string } | { error: "duplicate" };

export type ListedCategory = ReturnType<typeof listCategories>[number];

/** The user's categories, sorted by name ignoring case, with book counts. */
export function listCategories(db: Db, userId: string) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      bookCount: count(userBookCategories.bookId),
    })
    .from(categories)
    .leftJoin(userBookCategories, eq(userBookCategories.categoryId, categories.id))
    .where(eq(categories.userId, userId))
    .groupBy(categories.id)
    .orderBy(asc(categories.nameKey), asc(categories.name))
    .all();
}

/** One of the user's categories, or undefined if they don't have it. */
export function findCategory(db: Db, userId: string, id: string) {
  return db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .get();
}

/** Creates a category. Takes a trimmed name that passed checkCategoryName. */
export function createCategory(db: Db, userId: string, name: string): Saved {
  try {
    const { id } = db
      .insert(categories)
      .values({ userId, name, nameKey: categoryKey(name) })
      .returning({ id: categories.id })
      .get();
    return { id };
  } catch (error) {
    if (isConstraintError(error, "SQLITE_CONSTRAINT_UNIQUE")) return { error: "duplicate" };
    throw error;
  }
}

/** Renames a category. Returns false if the user doesn't have it. */
export function renameCategory(
  db: Db,
  userId: string,
  id: string,
  name: string,
): Saved | false {
  try {
    const result = db
      .update(categories)
      .set({ name, nameKey: categoryKey(name) })
      .where(and(eq(categories.userId, userId), eq(categories.id, id)))
      .run();
    return result.changes > 0 ? { id } : false;
  } catch (error) {
    if (isConstraintError(error, "SQLITE_CONSTRAINT_UNIQUE")) return { error: "duplicate" };
    throw error;
  }
}

/** Deletes a category; its books stay. Returns false if the user doesn't have it. */
export function deleteCategory(db: Db, userId: string, id: string) {
  const result = db
    .delete(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, id)))
    .run();
  return result.changes > 0;
}
