import { describe, expect, it } from "vitest";
import { CsvError, parseCsv } from "./csv";

const fields = (text: string) => parseCsv(text).map((row) => row.fields);

describe("parseCsv", () => {
  it("splits rows and fields", () => {
    expect(fields("title,author\nDune,Frank Herbert\n")).toEqual([
      ["title", "author"],
      ["Dune", "Frank Herbert"],
    ]);
  });

  it("reads the last row without a final line break", () => {
    expect(fields("a,b\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("keeps empty fields", () => {
    expect(fields("a,,c\n,\n")).toEqual([
      ["a", "", "c"],
      ["", ""],
    ]);
  });

  it("reads commas, line breaks and doubled quotes inside quotes", () => {
    expect(fields('"Hello, World","Line one\nline two","Say ""hi"""\n')).toEqual([
      ["Hello, World", "Line one\nline two", 'Say "hi"'],
    ]);
  });

  it("accepts CRLF line endings", () => {
    expect(fields("a,b\r\nc,d\r\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("drops a byte order mark", () => {
    expect(fields("\uFEFFtitle\nDune")).toEqual([["title"], ["Dune"]]);
  });

  it("drops blank lines but keeps line numbers", () => {
    expect(parseCsv("a\n\n\nb\r\n\r\nc\n")).toEqual([
      { line: 1, fields: ["a"] },
      { line: 4, fields: ["b"] },
      { line: 6, fields: ["c"] },
    ]);
  });

  it("gives the starting line of a row that spans lines", () => {
    expect(parseCsv('a\n"one\ntwo"\nb\n').map((row) => row.line)).toEqual([1, 2, 4]);
  });

  it("returns no rows for empty text", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("\n\n")).toEqual([]);
  });

  it("rejects a quote that is never closed", () => {
    expect(() => parseCsv('a\n"Dune,Frank Herbert\n')).toThrow(CsvError);
    expect(() => parseCsv('a\n"Dune,Frank Herbert\n')).toThrow("line 2");
  });
});
