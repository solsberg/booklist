# Import books from a CSV file

## Description

Add the ability for the user to import a CSV file of books.

## Goals

An easy way for the user to bulk import books into their collection from some external source.

## Requirements

The CSV file should contain the necessary information for each book, such as title and author. It should contain a header row with column names corresponding to the book attributes.
The user should be presented with a list of the reading statuses which will be assigned to all the imported books. It should default to "want to read".
Books should be added to the user's collection based on the information in the CSV file.
The import process should handle errors gracefully, such as missing required fields or invalid data, and provide feedback to the user.

### Details

- **Where:** an "Import books" button on the home page opens a separate import page. After an import, that page shows the result, with a link back to the user's books.
- **Columns:** the header row is required. A `title` column is required and an `author` column is optional. Header names are matched ignoring case and surrounding spaces, so an export such as Goodreads' (`Title`, `Author`) works as is. Other columns are ignored.
- **Bad rows:** a row with no title, or with a title or author over 300 characters (the same limit as adding a book by hand), is skipped. The other rows are still imported.
- **Duplicates:** a row is skipped if the user already has a book with the same title and author, or if it repeats an earlier row in the file. Title and author are compared ignoring case and surrounding spaces.
- **Feedback:** the user is told how many books were imported, and each skipped row is listed with its line number and the reason.
- **Whole-file errors:** nothing is imported, and one error message is shown, if no file is chosen, the file is empty or has only a header, there is no `title` column, the file is over 1 MB, the file has more than 1,000 books, or a quoted value is never closed.
- **CSV format:** quoted values may contain commas, line breaks and doubled quotes. Both CRLF and LF line endings are accepted, as is a UTF-8 byte order mark. Blank lines are ignored.

## Out of scope

- Looking up imported books in Open Library to add covers or keys.
- Importing ratings, notes, dates or a reading status per row.
- Exporting books to CSV.
- Undoing an import.

## Open questions

None.
