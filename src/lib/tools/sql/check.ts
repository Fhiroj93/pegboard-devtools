import { bad, good, placeOf, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

export interface SqlToken {
  type: "space" | "comment" | "text" | "name" | "word" | "number" | "sign" | "hole";
  raw: string;
  start: number;
}

/** What differs between databases when text is cut into pieces. */
export interface SqlHabits {
  /** A backslash hides the next quote, as in MySQL and BigQuery. */
  backslash: boolean;
  /** [name] is a name, as in SQL Server and SQLite. */
  brackets: boolean;
  /** # starts a comment, as in MySQL and BigQuery. */
  hash: boolean;
}

const patterns = {
  space: /\s+/y,
  word: /[\p{L}_@$][\p{L}\p{N}_@$#]*/uy,
  number: /\d[\w.]*/y,
  dollar: /\$(\w*)\$/y,
  hole: /\?|\$\d+|(?<![\p{L}\p{N}_"\])]):[\p{L}_][\p{L}\p{N}_]*/uy,
  sign: /::|<=>|<>|<=|>=|!=|\|\||->>|->|[^\s]/y,
};

const quoteNames: Record<string, string> = { "'": "text", '"': "name in double quotes", "`": "name in backticks", "[": "name in brackets" };

/** Cuts SQL into pieces. Anything that is opened and not closed is reported with its place. */
export function readSql(text: string, habits: SqlHabits): Outcome<SqlToken[]> {
  const tokens: SqlToken[] = [];
  const brackets: { sign: string; start: number }[] = [];
  let at = 0;
  const fail = (offset: number, message: string, hint?: string) => bad<SqlToken[]>(message, { hint, ...placeOf(text, offset) });
  const add = (type: SqlToken["type"], end: number) => {
    tokens.push({ type, raw: text.slice(at, end), start: at });
    at = end;
  };
  const match = (pattern: RegExp) => {
    pattern.lastIndex = at;
    return pattern.exec(text);
  };

  while (at < text.length) {
    const sign = text[at];
    const pair = text.slice(at, at + 2);
    const space = match(patterns.space);
    if (space) {
      add("space", at + space[0].length);
      continue;
    }
    if (pair === "--" || (sign === "#" && habits.hash)) {
      const end = text.indexOf("\n", at);
      add("comment", end < 0 ? text.length : end);
      continue;
    }
    if (pair === "/*") {
      const end = text.indexOf("*/", at + 2);
      if (end < 0) return fail(at, "This comment is never closed.", "It ends with */.");
      add("comment", end + 2);
      continue;
    }
    if (sign === "'" || sign === '"' || sign === "`" || (sign === "[" && habits.brackets)) {
      const close = sign === "[" ? "]" : sign;
      let end = at + 1;
      for (; end < text.length; end++) {
        if (habits.backslash && text[end] === "\\") end++;
        else if (text[end] === close) {
          if (text[end + 1] !== close) break;
          end++;
        }
      }
      if (end >= text.length) return fail(at, `This ${quoteNames[sign]} has no closing ${close}.`, sign === "'" ? "A quote inside text is written twice: 'it''s'." : undefined);
      add(sign === "'" ? "text" : "name", end + 1);
      continue;
    }
    const dollar = match(patterns.dollar);
    if (dollar) {
      const end = text.indexOf(dollar[0], at + dollar[0].length);
      if (end < 0) return fail(at, `This block has no closing ${dollar[0]}.`);
      add("text", end + dollar[0].length);
      continue;
    }
    const hole = match(patterns.hole);
    if (hole && !(hole[0] === "?" && /[|&]/.test(text[at + 1] ?? ""))) {
      add("hole", at + hole[0].length);
      continue;
    }
    const number = match(patterns.number);
    const word = number ? null : match(patterns.word);
    if (number || word) {
      add(number ? "number" : "word", at + (number ?? word)![0].length);
      continue;
    }
    if (sign === "(") brackets.push({ sign, start: at });
    if (sign === ")" && !brackets.pop()) return fail(at, "This ) closes a bracket that was never opened.");
    add("sign", at + match(patterns.sign)![0].length);
  }
  const left = brackets.pop();
  return left ? fail(left.start, "This ( is never closed.", "Add a ) where the list or the subquery ends.") : good(tokens);
}

const upper = (token: SqlToken | undefined) => (token?.type === "word" ? token.raw.toUpperCase() : (token?.raw ?? ""));
const AFTER_LIST = new Set(["FROM", "WHERE", "GROUP", "ORDER", "HAVING", "LIMIT", "UNION", ")", ";", ""]);

/** Mistakes that a database only reports with "syntax error near", and habits that end badly. */
export function remarksOn(text: string, tokens: readonly SqlToken[]): Remark[] {
  const solid = tokens.filter(({ type }) => type !== "space" && type !== "comment");
  const remarks: Remark[] = [];
  const say = (message: string, token: SqlToken) => remarks.push({ text: message, line: placeOf(text, token.start).line });
  let first = "";
  let start = solid[0];
  let hasWhere = false;
  let depth = 0;
  const endStatement = () => {
    if ((first === "UPDATE" || first === "DELETE") && !hasWhere) say(`This ${first} has no WHERE, so it changes every row of the table.`, start);
    first = "";
    hasWhere = false;
  };
  solid.forEach((token, i) => {
    const word = upper(token);
    const next = upper(solid[i + 1]);
    if (!first) {
      first = word;
      start = token;
    }
    if (word === "(") depth++;
    if (word === ")") depth--;
    if (word === "WHERE" && depth === 0) hasWhere = true;
    if (word === ";") endStatement();
    if (word === "," && AFTER_LIST.has(next)) say(next ? `There is a comma right before ${next}. Most databases stop there.` : "The query ends with a comma.", token);
    if (word === "," && next === ",") say("Two commas follow each other.", token);
    if ((word === "=" || word === "<>" || word === "!=") && next === "NULL" && upper(solid[i - 2]) !== "SET" && first !== "UPDATE") {
      say(`Nothing is ever equal to NULL, so this finds no rows. Write IS ${word === "=" ? "" : "NOT "}NULL.`, token);
    }
    if (word === "LIKE" && solid[i + 1]?.type === "text" && !/[%_]/.test(solid[i + 1].raw)) say("LIKE without % or _ compares the whole text, the same as =.", token);
    if (word === "NOT" && next === "IN" && upper(solid[i + 2]) === "(" && upper(solid[i + 3]) === "SELECT") say("NOT IN with a subquery finds nothing as soon as that subquery returns one NULL. NOT EXISTS is safer.", token);
  });
  if (first) endStatement();
  return remarks;
}

/** The whole query on one line, without comments. Text and names are not touched. */
export function squeezeSql(tokens: readonly SqlToken[]): string {
  let out = "";
  let gap = false;
  for (const { type, raw } of tokens) {
    if (type === "space" || type === "comment") {
      gap = true;
      continue;
    }
    if (gap && out && !/[(\s]$/.test(out) && !/^[),;]/.test(raw)) out += " ";
    out += raw;
    gap = false;
  }
  return out;
}

/** Puts values where the query has ?, $1 or :name. Returns the query and how many places stay open. */
export function fillHoles(tokens: readonly SqlToken[], values: string): { text: string; open: number } {
  const list = splitValues(values);
  const named = new Map<string, string>();
  for (const part of list) {
    const pair = /^:?(\w+)\s*[=:]\s*([\s\S]+)$/.exec(part);
    if (pair) named.set(pair[1], pair[2]);
  }
  let next = 0;
  let open = 0;
  const text = tokens
    .map(({ type, raw }) => {
      if (type !== "hole") return raw;
      const value = raw === "?" ? list[next++] : raw[0] === "$" ? list[Number(raw.slice(1)) - 1] : named.get(raw.slice(1));
      if (value === undefined) open++;
      return value === undefined ? raw : asValue(value);
    })
    .join("");
  return { text, open };
}

const splitValues = (values: string) => (values.trim().replace(/^\[([\s\S]*)\]$/, "$1").match(/(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,"'])+/g) ?? []).map((part) => part.trim());

function asValue(value: string): string {
  if (/^(?:-?\d+(?:\.\d+)?|true|false|null|'(?:[^']|'')*')$/i.test(value)) return value;
  const bare = /^"[\s\S]*"$/.test(value) ? value.slice(1, -1) : value;
  return `'${bare.replaceAll("'", "''")}'`;
}
