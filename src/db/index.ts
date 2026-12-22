import { createDb, type Db } from "./client";

// Kept on globalThis so hot reloads in development reuse one connection.
const globalForDb = globalThis as unknown as { db?: Db };

export function getDb(): Db {
  return (globalForDb.db ??= createDb(
    process.env.DATABASE_PATH ?? "data/booklist.db",
  ));
}
