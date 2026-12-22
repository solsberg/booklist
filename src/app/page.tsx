import { Suspense } from "react";
import Link from "next/link";
import { cn } from "cn";
import { connection } from "next/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { getDb } from "@/db";
import { listBooks, type ListedBook } from "@/db/user-books";
import { getCurrentUserId } from "@/lib/current-user";
import { READING_STATUSES, STATUS_LABELS } from "@/lib/reading-status";
import { moveBookAction } from "./actions";
import { AddBookForm } from "./add-book-form";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Booklist</h1>
      <p className="mt-2 text-muted-foreground">
        Keep track of books you want to read, are reading, or have read.
      </p>
      <AddBookForm />
      <div className="mt-3 flex justify-end">
        {/* cn resolves clashing classes, as Button does. */}
        <Link href="/import" className={cn(buttonVariants({ variant: "outline" }))}>
          Import books
        </Link>
      </div>
      <Suspense
        fallback={<p className="mt-10 text-muted-foreground">Loading…</p>}
      >
        <ReadingLists />
      </Suspense>
    </main>
  );
}

async function ReadingLists() {
  // better-sqlite3 is synchronous, so without this the lists would be
  // fixed at build time.
  await connection();
  const all = listBooks(getDb(), await getCurrentUserId());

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
              <BookRow key={book.id} book={book} />
            ))}
          </ul>
        )}
      </section>
    );
  });
}

function BookRow({ book }: { book: ListedBook }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">{book.title}</p>
        {book.author && (
          <p className="text-sm text-muted-foreground">{book.author}</p>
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
    </li>
  );
}
