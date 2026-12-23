# Implementation plan: Book categories

See [spec.md](spec.md) for the feature description and requirements.

## Approach

Categories are a new table owned by a user, and a join table links a category to a user's entry for a book (`user_books`), so a book can be in any number of categories. The home page reads the selected category from the URL (`?category=<id>`, or `?category=none` for books with no category) and filters every reading-status list by it. A row of links above the lists switches between All books, each category and No category, with counts.

Categories are created, renamed and deleted on a new `/categories` page. A book's categories are chosen with checkboxes when adding it, and changed later from a "Categories" disclosure on its row. The CSV import gets an optional category select.

Everything follows the existing pattern: plain query functions that take `db` and `userId` in `src/db/`, server actions in `src/app/actions.ts` that validate input and call them, and `useActionState` client forms only where an error has to be shown.

## Decisions

These fill gaps in the spec. The first three were confirmed with the user.

1. **Managing categories on its own page (confirmed).** `/categories`, linked from a "Manage categories" link beside the category selector.
2. **Editing a book's categories from its row (confirmed).** A `<details>` "Categories" disclosure on each book row holds a checkbox per category and a Save button. No client state is needed.
3. **Delete asks first (confirmed).** The Delete button links to `/categories?delete=<id>`, which shows "Delete *Sci-fi*? Its 3 books stay in your collection." with Delete and Cancel. This needs no client JavaScript.
4. **Name rules.** Trimmed, required, at most 50 characters, unique per user ignoring case. Uniqueness is enforced in the database with a stored `name_key` (the trimmed, lower-cased name, computed in JS like `bookKey`), since SQLite's `lower()` only handles ASCII.
5. **Ownership is enforced in the database.** The join table's category link is a composite foreign key on `(category_id, user_id)` to `categories (id, user_id)`, and its book link is a composite key to `user_books (user_id, book_id)`. A user can't link another user's category or book even if a query has a bug. Both cascade on delete, which also covers "removing a book removes it from its categories" once removing books exists.
6. **URL values.** No parameter means all books; `none` means books with no category; anything else is a category id. An unknown id, or one belonging to another user, shows all books. The selector marks the current choice with `aria-current="page"`.
7. **Counts.** The selector shows a count for All books, each category and No category.
8. **Empty state.** When the selected category (or No category) has no books, one message replaces the three lists: "No books in Sci-fi yet." The lists still show "No books here yet." individually when only some are empty.
9. **Adding a book.** The add form shows a checkbox per category, with only the selected category ticked (none on All books or No category). The form is keyed on the selected category, so switching categories resets the defaults. If the user has no categories, the checkboxes are not shown.
10. **CSV import.** The import page has a "Category" select with "No category" plus each category. The home page's "Import books" link carries `?category=<id>`, which pre-selects it. A row that matches a book the user already has is still reported as skipped, with the reason "already on your lists, added to Sci-fi" when a category was chosen, and the existing book is added to the category (once; adding it again is a no-op).

## Steps

### 1. Schema and migration

In `src/db/schema.ts`:

- `categories`: `id`, `userId` (FK to `users`, cascade), `name`, `nameKey`, `createdAt`. Unique index on `(userId, nameKey)` and on `(id, userId)` (the target of the composite foreign key).
- `userBookCategories`: `userId`, `bookId`, `categoryId`, `createdAt`. Primary key `(userId, bookId, categoryId)`. Composite foreign keys to `user_books (user_id, book_id)` and `categories (id, user_id)`, both cascade on delete. Index on `(userId, categoryId)` for filtering.
- Run `npm run db:generate` and commit the new file under `drizzle/`.
- Tests in `src/db/schema.test.ts`: the unique name rule, deleting a category or a user's book removes its links, and a link to another user's category is rejected.

### 2. Name rules

New file `src/lib/category-fields.ts`, with no database imports so forms can use it:

- `MAX_CATEGORY_NAME_LENGTH = 50` and `categoryKey(name)` (trim and lower-case).
- `checkCategoryName(name)` returns an error message or `null`: "Enter a name." / "Keep the name under 50 characters."

### 3. Category queries

New file `src/db/categories.ts`, each function taking `db` and `userId`:

- `listCategories(db, userId)` returns `{ id, name, bookCount }[]`, sorted by name ignoring case (use `nameKey`).
- `createCategory(db, userId, name)` and `renameCategory(db, userId, id, name)` return `{ id }` or `{ error: "duplicate" }` (catch the unique constraint). Rename returns `false` if the user doesn't own the category.
- `deleteCategory(db, userId, id)` returns whether it deleted anything.
- `findCategory(db, userId, id)` for resolving the URL value.

Tests in `src/db/categories.test.ts`: sorted listing with counts, duplicate names in another case, renaming to its own name in another case is allowed, another user's category can't be renamed or deleted, deleting keeps the books.

### 4. Books and categories

In `src/db/user-books.ts`:

- `export type CategoryFilter = "all" | "none" | { categoryId: string }`.
- `listBooks(db, userId, filter = "all")` filters with `exists` / `not exists` on `user_book_categories`, and returns each book's `categoryIds` too (one extra query grouped by book, merged in JS, so `listBooks` stays simple).
- `countUncategorized(db, userId)`.
- `addBook` takes `categoryIds: string[]` and inserts the links in the same transaction.
- `setBookCategories(db, userId, bookId, categoryIds)` replaces a book's links in one transaction. Returns `false` if the user doesn't have the book.
- `importBooks(db, userId, books, status, categoryId?)` links new books to the category, and also links the user's existing matching books (with `onConflictDoNothing`). The owned-books lookup needs `bookId` as well as title and author for this.
- Ids not owned by the user are rejected by the foreign keys, so the actions turn that into an error rather than checking ids twice.

Tests in `src/db/user-books.test.ts`: each filter, a book in two categories appears in both, adding with categories, replacing categories, another user's book or category is refused, import links new and duplicate books, import with no category links nothing.

### 5. Server actions

In `src/app/actions.ts`:

- `createCategoryAction`, `renameCategoryAction(id, ...)` with `useActionState` states that keep the typed name and show "You already have a category called Sci-fi." for duplicates.
- `deleteCategoryAction(id)` redirects to `/categories` afterwards.
- `setBookCategoriesAction(bookId, formData)` reads `formData.getAll("categoryId")`.
- `addBookAction` and `importBooksAction` read the category fields; `importBooksAction` keeps the chosen category in its state, like `status`.
- All of them check that ids are strings, as `moveBookAction` does, and `revalidatePath("/")` (plus `/categories` where counts change).

### 6. Home page

In `src/app/page.tsx`:

- `Home` takes `searchParams` (a promise in this Next.js version; see `node_modules/next/dist/docs/app/api-reference/file-conventions/page.md`) and passes it into the `Suspense` child, which awaits it after `connection()`.
- Resolve the filter (decision 6), then load categories, counts and books.
- New `src/app/category-nav.tsx`: a row of `next/link` links (All books, each category, No category) with counts and `aria-current`, plus "Manage categories" linking to `/categories`. A `nav` labelled "Categories".
- `AddBookForm` gets `categories` and `defaultCategoryIds` props and shows the checkboxes (decision 9).
- `BookRow` gets a "Categories" `<details>` with checkboxes and Save, bound to `setBookCategoriesAction`, and lists the book's category names under the author. Hide it when the user has no categories.
- The "Import books" link carries the selected category.
- The empty state from decision 8.

### 7. Categories page

New `src/app/categories/page.tsx` at `/categories`, styled like the import page with a "Back to your books" link:

- A "New category" form (client component `new-category-form.tsx`, using `createCategoryAction`).
- A list of categories with their book counts. Each has a rename form (client component `rename-category-form.tsx`) and a Delete link to `?delete=<id>`.
- With `?delete=<id>` for a category the user owns, a confirm panel above the list (decision 3). Cancel links back to `/categories`.
- An empty state when the user has no categories yet.

### 8. Import page

- `src/app/import/page.tsx` takes `searchParams`, loads the user's categories and passes them and the pre-selected id to the form.
- `import-books-form.tsx` gets a "Category" select (hidden when there are no categories), and the result message names the category if one was chosen.

### 9. Browser tests

New `e2e/categories.spec.ts`, with unique names and titles since the test database is kept between runs. Extend `e2e/helpers.ts` if a helper for picking a category from the nav helps.

- Create a category, rename it, and see a duplicate name rejected.
- Add a book while a category is selected; it is ticked by default and the book shows in that category and in All books, but not in No category.
- Put a book in two categories from its row; it appears under both. Untick both; it appears under No category.
- Delete a category after confirming; its book is still under All books, and a stale `?category=` URL shows all books.
- Import a CSV from a category view; the category is pre-selected and both a new book and a duplicate end up in it.

Check the existing `e2e/home.spec.ts` and `e2e/import-books.spec.ts` still pass, since the home page and add form change.

### 10. Check and tidy

- Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e`.
- Update the spec with the decisions above, fix the sentence in decision 11, and fill in Open questions.
- Update the data model in `CLAUDE.md` to mention categories.

## Files

| File | Change |
| --- | --- |
| `src/db/schema.ts`, `src/db/schema.test.ts`, `drizzle/` | New tables, tests and migration |
| `src/lib/category-fields.ts` | New: name rules |
| `src/db/categories.ts`, `src/db/categories.test.ts` | New: category queries and tests |
| `src/db/user-books.ts`, `src/db/user-books.test.ts` | Filtering, assigning, import with a category |
| `src/app/actions.ts` | New category actions; add and import take categories |
| `src/app/page.tsx`, `src/app/category-nav.tsx` | URL filter, selector, row disclosure, empty state |
| `src/app/add-book-form.tsx` | Category checkboxes |
| `src/app/categories/` | New: manage page and its forms |
| `src/app/import/page.tsx`, `src/app/import/import-books-form.tsx` | Category select |
| `e2e/categories.spec.ts`, `e2e/helpers.ts` | New browser tests |
| `CLAUDE.md` | Data model note |
