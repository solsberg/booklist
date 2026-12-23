# Book categories

## Description

Allow the user to organize books into categories and view them accordingly.

## Goals

1. The user can create and manage multiple categories for books.
2. The user can assign a book to one or more categories.
3. The user can switch between categories to view the books in the selected category.

## Out of scope

- Nested categories.
- Colours or icons for categories.
- Sharing categories between users.
- Smart or automatic categories, such as by author or rating.
- Assigning many books to a category at once.
- Selecting more than one category at a time (AND/OR filters).
- Reordering categories by drag and drop.

## Non-goals

- Changing the order of categories manually.
- Assigning multiple categories to a book by default.
- Maximum number of categories per book.
- Maximum number of categories per user.
- Remembering the selected category between sessions.

## Requirements

- As well as viewing books in a selected category, the user should be able to choose to see all books regardless of category.
- There should also be an option to view books without any category.
- When viewing books in a selected category, by default when adding a new book, it should be assigned to the currently selected category.

### Details

- **Where:** categories are created, renamed and deleted on a separate categories page, reached from a "Manage categories" link beside the category selector.
- **Category names:** a name is required, is at most 50 characters, and must be unique for the user. Names are compared ignoring case and surrounding spaces.
- **Renaming:** the user can rename a category, under the same name rules.
- **Deleting:** the user can delete a category. The user confirms first, and is told how many books the category has. Its books stay in the collection and are only removed from that category. If the deleted category is the one selected, the view falls back to all books.
- **Order:** categories are listed in alphabetical order in the selector.
- **Assigning:** the user can choose a book's categories when adding it, and can later add or remove categories from a "Categories" disclosure on the book's row. A book may have no category, in which case it appears only under all books or uncategorized. Removing a book from a category never removes it from the collection.
- **Default when adding:** the pre-selected category can be cleared or changed, and other categories added, before the book is saved. When viewing all books, a new book has no category by default.
- **Filtering:** the selected category narrows every reading-status list (want to read, reading, read).
- **Selection in the URL:** the selected category is part of the page URL (`?category=<id>`, or `?category=none` for books without a category), so reloading, the back button and links keep it. An unknown or deleted category in the URL falls back to all books rather than showing an error.
- **Counts and empty state:** each category shows how many books it has, and an empty category shows a message instead of empty lists.
- **CSV import:** the user can optionally choose a single category for the imported books, alongside the reading status. When the import is started from a category view, that category is pre-selected. If there is a duplicate book during import, the existing book should be assigned to the selected category for this import. It is still reported as skipped, with the reason "already on your lists, added to <category>".
- **Ownership:** categories belong to a user, and a book's categories are stored on the user's entry for it, not on the shared book record, so one user's categories are never visible to another.
- **Removing a book:** when a book is removed from the collection, it is also removed from all its categories.

## Open questions

None.
