export class CsvError extends Error {}

/**
 * Splits CSV text into rows of fields, following RFC 4180: fields may be
 * quoted, quoted fields may hold commas, line breaks and doubled quotes.
 * Accepts CRLF or LF line endings and a leading byte order mark. Blank lines
 * are dropped. Each row comes with the line it starts on, counting from 1.
 */
export function parseCsv(text: string): { line: number; fields: string[] }[] {
  const rows: { line: number; fields: string[] }[] = [];
  let fields: string[] = [];
  let field = "";
  let quoted = false; // Inside a quoted field.
  let line = 1;
  let rowLine = 1;
  let i = text.startsWith("\uFEFF") ? 1 : 0;

  const endRow = () => {
    fields.push(field);
    // A blank line is one empty, unquoted field.
    if (fields.length > 1 || fields[0] !== "") {
      rows.push({ line: rowLine, fields });
    }
    fields = [];
    field = "";
  };

  for (; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        if (char === "\n") line++;
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      fields.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRow();
      line++;
      rowLine = line;
    } else {
      field += char;
    }
  }

  if (quoted) {
    throw new CsvError(`A quoted value starting on line ${rowLine} is never closed.`);
  }
  endRow();
  return rows;
}
