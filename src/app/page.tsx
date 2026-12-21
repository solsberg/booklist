import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/db";
import { books } from "@/db/schema";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Booklist</h1>
      <p className="mt-2 text-muted-foreground">
        Keep track of books you want to read, are reading, or have read.
      </p>
      <Suspense
        fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}
      >
        <BookCount />
      </Suspense>
    </main>
  );
}

async function BookCount() {
  // better-sqlite3 is synchronous, so without this the count would be
  // fixed at build time.
  await connection();
  const count = await getDb().$count(books);
  return (
    <p className="mt-8">{`${count} ${count === 1 ? "book" : "books"} in the library`}</p>
  );
}
