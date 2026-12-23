# CLAUDE.md

This is a web application to help people keep track of books that they want to read, or have read or are currently reading. The main reason for writing it is as an example application for learning Agentic AI Engineering.

@AGENTS.md

## Commands
- `npm run dev`: dev server
- `npm run build`: production build
- `npm run lint` and `npm run typecheck`: static checks
- `npm test`: Vitest unit tests (`src/**/*.test.ts`)
- `npm run test:e2e`: Playwright tests (`e2e/`). Builds the app and serves it on port 3100 with its own database; needs Google Chrome installed
- `npm run db:generate`: create a migration after changing `src/db/schema.ts`
- `npm run db:migrate`: apply migrations to `data/booklist.db` (set `DATABASE_PATH` to use another file)

## Stack
- **Framework:** Next.js (App Router), with UI and backend in this one project
- **Language:** TypeScript in strict mode
- **Database:** SQLite, accessed through Drizzle ORM
- **Styling:** Tailwind CSS and shadcn/ui
- **Auth:** Better Auth, with user data stored in our own database
- **Testing:** Vitest for unit tests, Playwright for browser tests
- **Book data:** Open Library API for search, covers and authors (no API key needed)

## Data model
- `users`, `books`, and `user_books`, which links a user to a book.
- `user_books` holds the status (want to read, reading, read), plus optional rating, notes and dates.
- The three reading lists are filters on status, not separate tables.
- `categories` belong to a user; `user_book_categories` links a user's book (`user_books`) to any number of that user's categories. Composite foreign keys stop a link to another user's category or book.

## Conventions
- Get the database with `getDb()` from `src/db`. In server components, call `await connection()` before querying, or the result is fixed at build time.
- Put queries in plain functions that take `db` and `userId` (see `src/db/user-books.ts`) so they can be unit tested. Server actions validate input, then call them.
- Get the user from `getCurrentUserId()` in `src/lib/current-user.ts`. It returns one shared test user until sign-in is added.
- Keep `better-sqlite3` on 12.x: 13.2.0 crashes on Node 22.13.1.
- Better Auth and Open Library search are planned but not set up yet.
