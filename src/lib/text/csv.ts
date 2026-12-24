import { bad, good, placeOf, type Outcome } from "@/lib/outcome";

export const delimiters = [",", ";", "\t", "|"] as const;
export type Delimiter = (typeof delimiters)[number];

export interface CsvTable {
  rows: string[][];
  /** Line of the text where each row starts, counted from 1. */
  lines: number[];
}

/**
 * Cuts CSV into cells. Quoted cells may hold line breaks and doubled quotes. A quote in the middle of an
 * unquoted cell is just a character, because real files are full of 5" pipes.
 */
export function parseCsv(text: string, delimiter: string): Outcome<CsvTable> {
  const rows: string[][] = [];
  const lines: number[] = [];
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1;
  while (at < text.length) {
    const row: string[] = [];
    lines.push(line);
    for (;;) {
      if (text[at] === '"') {
        const start = at++;
        let cell = "";
        for (;;) {
          const end = text.indexOf('"', at);
          if (end < 0) return bad("This quote is never closed.", { hint: 'A quote inside a quoted cell is written twice: "5"" pipe".', ...placeOf(text, start) });
          cell += text.slice(at, end);
          at = end + 1;
          if (text[at] !== '"') break;
          cell += '"';
          at++;
        }
        for (let i = start; i < at; i++) if (text.charCodeAt(i) === 10) line++;
        if (at < text.length && text[at] !== delimiter && text[at] !== "\n" && text[at] !== "\r") {
          return bad("There is text right after a closing quote.", { hint: 'A quote inside a quoted cell is written twice: "5"" pipe".', ...placeOf(text, at) });
        }
        row.push(cell);
      } else {
        let end = at;
        while (end < text.length && text[end] !== delimiter && text[end] !== "\n" && text[end] !== "\r") end++;
        row.push(text.slice(at, end));
        at = end;
      }
      if (text[at] !== delimiter) break;
      at++;
    }
    if (text[at] === "\r") at++;
    if (text[at] === "\n") at++;
    line++;
    if (row.length === 1 && row[0] === "") lines.pop();
    else rows.push(row);
  }
  return good({ rows, lines });
}

/** Finds the sign between the cells: the one that cuts the first rows into the same number of pieces. */
export function sniffDelimiter(text: string): { delimiter: Delimiter; columns: number; steady: boolean } | null {
  const start = text.slice(0, 20_000);
  let best: { delimiter: Delimiter; columns: number; steady: boolean; score: number } | null = null;
  for (const delimiter of delimiters) {
    const rows = parseCsv(start, delimiter).value?.rows.slice(0, 40);
    if (!rows?.length) continue;
    // The text may have been cut in the middle of the last row.
    const whole = start.length < text.length ? rows.slice(0, -1) : rows;
    const columns = whole[0]?.length ?? 0;
    if (columns < 2) continue;
    const same = whole.filter((row) => row.length === columns).length / whole.length;
    const score = same * 10 + Math.min(columns, 8);
    if (!best || score > best.score) best = { delimiter, columns, steady: same === 1, score };
  }
  return best;
}

export const writeCell = (cell: string, delimiter: string) => (cell.includes(delimiter) || /["\r\n]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);

export const writeCsv = (rows: readonly (readonly string[])[], delimiter: string) => rows.map((row) => row.map((cell) => writeCell(cell, delimiter)).join(delimiter)).join("\n");
