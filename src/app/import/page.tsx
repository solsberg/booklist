import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getDb } from "@/db";
import { listCategories } from "@/db/categories";
import { getCurrentUserId } from "@/lib/current-user";
import { ImportBooksForm } from "./import-books-form";

export const metadata: Metadata = { title: "Import books · Booklist" };

export default function ImportPage({ searchParams }: PageProps<"/import">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        <span aria-hidden>←</span> Back to your books
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Import books</h1>
      <p className="mt-2 text-muted-foreground">
        Add many books at once from a CSV file, such as an export from another
        app. The first line must name the columns: a <code>title</code> column is
        needed, <code>author</code> is optional, and other columns are ignored.
        Books you already have are skipped.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <ImportForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ImportForm({ searchParams }: Pick<PageProps<"/import">, "searchParams">) {
  await connection();
  const categories = listCategories(getDb(), await getCurrentUserId()).map(
    ({ id, name }) => ({ id, name }),
  );
  const { category } = await searchParams;
  // Pre-select the category the user came from, if it is still theirs.
  const defaultCategoryId = categories.some(({ id }) => id === category)
    ? (category as string)
    : "";
  return <ImportBooksForm categories={categories} defaultCategoryId={defaultCategoryId} />;
}
