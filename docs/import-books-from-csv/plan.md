# Implementation plan: Import books from a CSV file

See [spec.md](spec.md) for the feature description and requirements.

## Approach

The user clicks on a button on the home page to import books which takes them to a separate page where they pick a CSV file and a reading list and submit. A server action reads the file, parses and checks each row, and adds the good rows to the chosen list in one transaction. It then reports how many books were imported and which rows were skipped and why.

This follows the existing "add a book by hand" flow: a client form using `useActionState`, a server action in `src/app/actions.ts` that validates input, and plain query functions in `src/db/user-books.ts` that take `db` and `userId`.

## Decisions

These fill gaps in the spec. Each is a default that can be changed; the ones marked **(confirm)** are worth settling in the spec's open questions before building.

1. **Columns.** The header row is required. Recognised columns are `title` (required) and `author` (optional). Header names are matched ignoring case and surrounding spaces, so a Goodreads export (`Title`, `Author`) works as is. Other columns are ignored.
2. **Bad rows are skipped, good rows are imported (confirm).** A row with no title, or with a title or author over 300 characters (the same limit as the add form), is skipped and reported with its line number. The alternative is all-or-nothing: reject the whole file if any row is bad.
3. **Duplicates are skipped (confirm).** A row is a duplicate if the user already has a book with the same title and author, or if it repeats an earlier row in the file. Comparison ignores case and surrounding spaces. Duplicates are reported as skipped.
4. **Whole-file errors stop the import.** No file chosen, an empty file, no `title` column in the header, a file over 1 MB, or more than 1,000 data rows: nothing is imported and the form shows one error message.
5. **Size limit.** Keep Next.js's default 1 MB body limit for server actions (`experimental.serverActions.bodySizeLimit`), and also check `file.size` in the action so the user gets a clear message.
6. **CSV parsing.** Write a small parser in the project rather than adding a dependency. It must handle quoted fields, commas and line breaks inside quotes, doubled quotes (`""`), CRLF and LF line endings, a UTF-8 byte order mark, and blank lines. If this proves fiddly, switch to `papaparse`.
7. **One list for the whole file**, defaulting to "Want to read", as the spec says. Rating, notes, dates and per-row status are not imported.

## Steps

### 1. CSV parser

New file `src/lib/csv.ts`:

- `parseCsv(text: string): string[][]` returns the rows as arrays of fields.
- Unit tests in `src/lib/csv.test.ts` cover each case listed in decision 6, plus a quote left open at the end of the file (treat as an error).

### 2. Turn rows into books

New file `src/lib/book-csv.ts`, with no database imports so it stays easy to test:

- `readBookCsv(text: string)` returns either `{ error: string }` for a whole-file problem, or `{ books: { line, title, author }[], skipped: { line, reason }[] }`.
- It finds the `title` and `author` columns from the header, trims values, turns an empty author into `null`, applies the length checks and the row limit, and drops repeats within the file.
- Line numbers count the header as line 1, so they match what the user sees in a spreadsheet.
- Unit tests in `src/lib/book-csv.test.ts`: header matching, missing `title` column, header-only file, blank titles, long values, extra columns, repeated rows, row limit.

### 3. Add many books at once

In `src/db/user-books.ts`:

- `importBooks(db, userId, books, status)` runs in one transaction. It loads the user's existing title and author pairs, skips matches as duplicates, inserts the rest into `books` and `user_books`, and returns `{ imported: number, duplicates: line[] }`.
- Reuse the insert logic from `addBook` by pulling it into a shared helper that takes the transaction.
- Unit tests in `src/db/user-books.test.ts`: imports onto the chosen list, skips a book the user already has, doesn't treat another user's book as a duplicate, and leaves nothing behind if the transaction fails.

### 4. Server action

In `src/app/actions.ts`, add `importBooksAction(previous, formData)`:

- Get the user with `getCurrentUserId()`.
- Check that `formData.get("file")` is a non-empty `File` under 1 MB, and that `status` passes `isReadingStatus`.
- Read the file with `await file.text()`, call `readBookCsv`, then `importBooks`, then `refresh()`.
- Return an `ImportBooksState`: either `{ error }`, or `{ imported, skipped: { line, reason }[] }` with the duplicates merged into `skipped` and sorted by line.

### 5. Import page and form

- Pull the reading list `<select>` out of `src/app/add-book-form.tsx` into a small shared component (for example `src/components/status-select.tsx`) so both forms use the same control and default.
- New client component `src/app/import/import-books-form.tsx`, using `useActionState(importBooksAction, {})`:
  - A file input labelled "CSV file" with `accept=".csv,text/csv"`.
  - The shared list select, labelled "List", defaulting to "Want to read".
  - An "Import books" submit button, disabled while pending.
  - A short hint: "Needs a header row with a title column; author is optional."
  - After a run: "Imported 12 books." and, if any rows were skipped, a list such as "Line 5: no title" and "Line 9: already on your lists". Errors use `role="alert"`, as the add form does.
- New page `src/app/import/page.tsx` at `/import`:
  - Heading "Import books", a sentence explaining the CSV format, then the form.
  - A "Back to your books" link to `/`.
  - The page shows the result after an import rather than redirecting, so the user can read which rows were skipped. They go back to their lists with the link.
- On the home page, `src/app/page.tsx`, add an "Import books" link to `/import` near the add form. Use `next/link` styled with `buttonVariants({ variant: "outline" })`, so it looks like a button but is a real link.
- Check that the home page shows the newly imported books when the user goes back, both with the link and with the browser's back button. If the client router shows a stale list, refresh the home page's data in the action as well.

### 6. Browser tests

In a new file `e2e/import-books.spec.ts`, using `setInputFiles` with an in-memory buffer and unique titles, since the test database is kept between runs:

- From the home page, click "Import books"; the import page opens with "Want to read" selected.
- Import a file of two books onto "Reading"; the message says 2 were imported. Follow "Back to your books"; both appear under Reading.
- Import a file with one good row, one row without a title and one duplicate; both skipped rows are reported with their line numbers, and only the good book appears on the home page.
- Import a file with no `title` column; the error is shown and no books are added.

The last three tests can open `/import` directly.

### 7. Check and tidy

- Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e`.
- Update the spec with the decisions confirmed above, under Requirements, Out of scope and Open questions.

## Files

| File | Change |
| --- | --- |
| `src/lib/csv.ts`, `src/lib/csv.test.ts` | New: CSV parser and tests |
| `src/lib/book-csv.ts`, `src/lib/book-csv.test.ts` | New: rows to books, with validation |
| `src/db/user-books.ts`, `src/db/user-books.test.ts` | Add `importBooks` and tests |
| `src/app/actions.ts` | Add `importBooksAction` |
| `src/components/status-select.tsx` | New: shared reading list select |
| `src/app/add-book-form.tsx` | Use the shared select |
| `src/app/import/page.tsx` | New: import page at `/import` |
| `src/app/import/import-books-form.tsx` | New: import form |
| `src/app/page.tsx` | Add an "Import books" link to `/import` |
| `e2e/import-books.spec.ts` | New: browser tests |

No schema change or migration is needed.

## Suggested for Out of scope

- Looking up imported books in Open Library to add covers or keys.
- Importing ratings, notes, dates or a status per row.
- Exporting books to CSV.
- Undoing an import.
