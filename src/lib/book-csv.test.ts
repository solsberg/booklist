import { describe, expect, it } from "vitest";
import { MAX_IMPORT_ROWS, readBookCsv } from "./book-csv";

describe("readBookCsv", () => {
  it("reads title and author, ignoring other columns", () => {
    expect(
      readBookCsv("Book Id,Title,Author,My Rating\n1,Dune,Frank Herbert,5\n2,Emma,,4\n"),
    ).toEqual({
      books: [
        { line: 2, title: "Dune", author: "Frank Herbert" },
        { line: 3, title: "Emma", author: null },
      ],
      skipped: [],
    });
  });

  it("matches header names ignoring case and spaces", () => {
    expect(readBookCsv(" AUTHOR , title \nFrank Herbert,  Dune  \n")).toEqual({
      books: [{ line: 2, title: "Dune", author: "Frank Herbert" }],
      skipped: [],
    });
  });

  it("works without an author column", () => {
    expect(readBookCsv("title\nDune\n")).toEqual({
      books: [{ line: 2, title: "Dune", author: null }],
      skipped: [],
    });
  });

  it("rejects a file with no title column", () => {
    expect(readBookCsv("name,author\nDune,Frank Herbert\n")).toEqual({
      error: "The first line must be a header row with a title column.",
    });
  });

  it("rejects an empty file or one with only a header", () => {
    expect(readBookCsv("")).toEqual({ error: "The file is empty." });
    expect(readBookCsv("title,author\n")).toEqual({
      error: "The file has no books in it.",
    });
  });

  it("rejects a file that can't be parsed", () => {
    expect(readBookCsv('title\n"Dune\n')).toEqual({
      error: "A quoted value starting on line 2 is never closed.",
    });
  });

  it("skips rows with no title or with values that are too long", () => {
    const long = "x".repeat(301);
    expect(
      readBookCsv(`title,author\n  ,Anon\nDune,Frank Herbert\n${long},A\nB,${long}\n`),
    ).toEqual({
      books: [{ line: 3, title: "Dune", author: "Frank Herbert" }],
      skipped: [
        { line: 2, reason: "no title" },
        { line: 4, reason: "title is over 300 characters" },
        { line: 5, reason: "author is over 300 characters" },
      ],
    });
  });

  it("skips a row missing the title field altogether", () => {
    expect(readBookCsv("author,title\nFrank Herbert\n")).toMatchObject({
      skipped: [{ line: 2, reason: "no title" }],
    });
  });

  it("skips books repeated in the file, ignoring case", () => {
    expect(
      readBookCsv("title,author\nDune,Frank Herbert\nDUNE, frank herbert \nDune,\n"),
    ).toEqual({
      books: [
        { line: 2, title: "Dune", author: "Frank Herbert" },
        { line: 4, title: "Dune", author: null },
      ],
      skipped: [{ line: 3, reason: "same book as line 2" }],
    });
  });

  it("limits how many rows can be imported at once", () => {
    const rows = (count: number) =>
      "title\n" + Array.from({ length: count }, (_, i) => `Book ${i}`).join("\n");
    expect(readBookCsv(rows(MAX_IMPORT_ROWS))).toHaveProperty("books");
    expect(readBookCsv(rows(MAX_IMPORT_ROWS + 1))).toEqual({
      error: `The file has ${MAX_IMPORT_ROWS + 1} books. Import at most ${MAX_IMPORT_ROWS} at a time.`,
    });
  });
});
