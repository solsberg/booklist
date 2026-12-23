import { Suspense } from "react";
import Link from "next/link";
import { cn } from "cn";
import { connection } from "next/server";
import { CategoryCheckboxes } from "@/components/category-checkboxes";
import { Button, buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { listCategories, type ListedCategory } from "@/db/categories";
import {
  countUncategorized,
  listBooks,
  type CategoryFilter,
  type ListedBook,
} from "@/db/user-books";
import { getCurrentUserId } from "@/lib/current-user";
import { READING_STATUSES, STATUS_LABELS } from "@/lib/reading-status";
import { moveBookAction, setBookCategoriesAction } from "./actions";
import { AddBookForm } from "./add-book-form";
import { CategoryNav } from "./category-nav";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Booklist</h1>
      <p className="mt-2 text-muted-foreground">
        Keep track of books you want to read, are reading, or have read.
      </p>
      <Suspense
        fallback={<p className="mt-10 text-muted-foreground">Loading…</p>}
      >
        <Books searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/**
 * Turns the ?category= value into a filter. Anything that isn't "none" or
 * one of the user's categories shows all books.
 */
function resolveCategory(
  value: string | string[] | undefined,
  categories: ListedCategory[],
): { selected: string; filter: CategoryFilter; category?: ListedCategory } {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "none") return { selected: "none", filter: "none" };
  const category = categories.find((c) => c.id === raw);
  if (category) {
    return { selected: category.id, filter: { categoryId: category.id }, category };
  }
  return { selected: "all", filter: "all" };
}

async function Books({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  // better-sqlite3 is synchronous, so without this the lists would be
  // fixed at build time.
  await connection();
  const db = getDb();
  const userId = await getCurrentUserId();
  const categories = listCategories(db, userId);
  const { selected, filter, category } = resolveCategory(
    (await searchParams).category,
    categories,
  );
  const all = listBooks(db, userId);
  const books = filter === "all" ? all : listBooks(db, userId, filter);
  const importHref = category
    ? `/import?category=${encodeURIComponent(category.id)}`
    : "/import";

  return (
    <>
      <CategoryNav
        categories={categories}
        selected={selected}
        totalCount={all.length}
        uncategorizedCount={countUncategorized(db, userId)}
      />
      <AddBookForm
        // Remount on switching category, so the default boxes are ticked.
        key={selected}
        categories={categories}
        defaultCategoryIds={category ? [category.id] : []}
      />
      <div className="mt-3 flex justify-end">
        {/* cn resolves clashing classes, as Button does. */}
        <Link href={importHref} className={cn(buttonVariants({ variant: "outline" }))}>
          Import books
        </Link>
      </div>
      {books.length === 0 && filter !== "all" ? (
        <p className="mt-10 text-muted-foreground">
          {category ? `No books in ${category.name} yet.` : "No books without a category."}
        </p>
      ) : (
        <ReadingLists books={books} categories={categories} />
      )}
    </>
  );
}

function ReadingLists({
  books: all,
  categories,
}: {
  books: ListedBook[];
  categories: ListedCategory[];
}) {
  return READING_STATUSES.map((status) => {
    const books = all.filter((book) => book.status === status);
    return (
      <section key={status} aria-labelledby={`list-${status}`} className="mt-10">
        <h2 id={`list-${status}`} className="text-xl font-semibold">
          {STATUS_LABELS[status]}
        </h2>
        {books.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No books here yet.</p>
        ) : (
          <ul className="mt-3 divide-y rounded-xl border">
            {books.map((book) => (
              <BookRow key={book.id} book={book} categories={categories} />
            ))}
          </ul>
        )}
      </section>
    );
  });
}

function BookRow({ book, categories }: { book: ListedBook; categories: ListedCategory[] }) {
  const names = categories
    .filter((category) => book.categoryIds.includes(category.id))
    .map((category) => category.name);

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 wrap-anywhere">
          <p className="font-medium">{book.title}</p>
          {book.author && (
            <p className="text-sm text-muted-foreground">{book.author}</p>
          )}
          {names.length > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">{names.join(", ")}</p>
          )}
        </div>
        <form action={moveBookAction.bind(null, book.id)} className="flex gap-2">
          {READING_STATUSES.filter((status) => status !== book.status).map(
            (status) => (
              <Button
                key={status}
                type="submit"
                name="status"
                value={status}
                variant="outline"
                size="sm"
                aria-label={`Move ${book.title} to ${STATUS_LABELS[status]}`}
              >
                {STATUS_LABELS[status]}
              </Button>
            ),
          )}
        </form>
      </div>
      {categories.length > 0 && (
        <details className="mt-2">
          <summary
            className="cursor-pointer text-sm text-muted-foreground"
            aria-label={`Categories for ${book.title}`}
          >
            Categories
          </summary>
          <form
            // Remount when the saved categories change, so the boxes match them.
            key={book.categoryIds.join()}
            action={setBookCategoriesAction.bind(null, book.id)}
            className="mt-2 flex flex-wrap items-center gap-4"
          >
            <CategoryCheckboxes categories={categories} defaultCheckedIds={book.categoryIds} />
            <Button type="submit" variant="outline" size="sm">
              Save categories
            </Button>
          </form>
        </details>
      )}
    </li>
  );
}
