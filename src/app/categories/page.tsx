import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { connection } from "next/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { listCategories, type ListedCategory } from "@/db/categories";
import { getCurrentUserId } from "@/lib/current-user";
import { deleteCategoryAction } from "../actions";
import { NewCategoryForm } from "./new-category-form";
import { RenameCategoryForm } from "./rename-category-form";

export const metadata: Metadata = { title: "Categories · Booklist" };

const books = (n: number) => `${n} book${n === 1 ? "" : "s"}`;

export default function CategoriesPage({ searchParams }: PageProps<"/categories">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        <span aria-hidden>←</span> Back to your books
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Categories</h1>
      <p className="mt-2 text-muted-foreground">
        Group your books into categories, such as genres or book clubs. A book can be
        in more than one.
      </p>
      <NewCategoryForm />
      <Suspense fallback={<p className="mt-10 text-muted-foreground">Loading…</p>}>
        <CategoryList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CategoryList({ searchParams }: Pick<PageProps<"/categories">, "searchParams">) {
  await connection();
  const categories = listCategories(getDb(), await getCurrentUserId());
  const { delete: deleteId } = await searchParams;
  const deleting = categories.find((category) => category.id === deleteId);

  if (categories.length === 0) {
    return <p className="mt-10 text-muted-foreground">You have no categories yet.</p>;
  }

  return (
    <>
      {deleting && <ConfirmDelete category={deleting} />}
      <ul className="mt-10 divide-y rounded-xl border">
        {categories.map((category) => (
          <li key={category.id} className="flex flex-wrap items-start gap-3 p-4">
            <RenameCategoryForm
              // Remount after a rename, so the field shows the saved name.
              key={category.name}
              id={category.id}
              name={category.name}
            />
            <span className="h-8 w-16 content-center text-right text-sm text-muted-foreground tabular-nums">
              {books(category.bookCount)}
            </span>
            <Link
              href={`/categories?delete=${encodeURIComponent(category.id)}`}
              aria-label={`Delete ${category.name}`}
              className={cn(buttonVariants({ variant: "destructive" }))}
            >
              Delete
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function ConfirmDelete({ category }: { category: ListedCategory }) {
  return (
    <section
      aria-label={`Delete ${category.name}?`}
      className="mt-10 rounded-xl border border-destructive/40 p-4"
    >
      <p className="font-medium wrap-anywhere">Delete {category.name}?</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {category.bookCount === 0
          ? "It has no books."
          : `Its ${books(category.bookCount)} ${category.bookCount === 1 ? "stays" : "stay"} in your collection.`}
      </p>
      <form
        action={deleteCategoryAction.bind(null, category.id)}
        className="mt-4 flex gap-2"
      >
        <Button type="submit" variant="destructive">
          Delete category
        </Button>
        <Link href="/categories" className={cn(buttonVariants({ variant: "outline" }))}>
          Cancel
        </Link>
      </form>
    </section>
  );
}
