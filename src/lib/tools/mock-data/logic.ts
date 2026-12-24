import { writeCsv } from "@/lib/text/csv";
import { seeded } from "@/lib/random";
import { adjectives, companies, jobs, nouns, people, products, verbs } from "./lists";

export const columnKinds = {
  id: { name: "Row number", field: "id" },
  uuid: { name: "UUID", field: "uuid" },
  name: { name: "Full name", field: "name" },
  first: { name: "First name", field: "first_name" },
  last: { name: "Last name", field: "last_name" },
  email: { name: "E-mail", field: "email" },
  phone: { name: "Phone", field: "phone" },
  city: { name: "City", field: "city" },
  country: { name: "Country", field: "country" },
  company: { name: "Company", field: "company" },
  job: { name: "Job", field: "job" },
  product: { name: "Product", field: "product" },
  price: { name: "Price", field: "price" },
  number: { name: "Whole number", field: "count", asks: "From and to", start: "1-100" },
  bool: { name: "True or false", field: "active" },
  date: { name: "Date", field: "created", asks: "Years", start: "2024-2026" },
  time: { name: "Date and time", field: "updated_at", asks: "Years", start: "2024-2026" },
  text: { name: "Sentence", field: "note" },
  list: { name: "One of a list", field: "status", asks: "Values, with commas", start: "new, open, done" },
} as const;
export type ColumnKind = keyof typeof columnKinds;
export interface Column {
  kind: ColumnKind;
  name: string;
  value: string;
  /** Percent of rows where this column is empty. */
  gaps: number;
}
export type Region = "indian" | "world" | "mixed";

type Value = string | number | boolean | null;
type Below = (limit: number) => number;

const rangeOf = (text: string, low: number, high: number): [number, number] => {
  const [, a, b] = /(-?\d+)\D+?(-?\d+)/.exec(text) ?? [];
  const [from, to] = a === undefined ? [low, high] : [Number(a), Number(b)];
  return from <= to ? [from, to] : [to, from];
};
const plain = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

function makeRow(columns: readonly Column[], index: number, region: Region, below: Below): Value[] {
  const pick = <T,>(list: readonly T[]) => list[below(list.length)];
  const home = people[region === "mixed" ? pick(["indian", "world"] as const) : region];
  // All columns of a row talk about the same person, so the e-mail fits the name.
  const [first, last] = [pick(home.first), pick(home.last)];
  const dateIn = (text: string) => {
    const [from, to] = rangeOf(text, 2024, 2026);
    const start = Date.UTC(from, 0, 1);
    return new Date(start + below(Math.max(1, Math.floor((Date.UTC(to + 1, 0, 1) - start) / 1000))) * 1000).toISOString();
  };
  const hex = (length: number) => Array.from({ length }, () => below(16).toString(16)).join("");
  return columns.map(({ kind, value, gaps }) => {
    if (gaps > 0 && below(100) < gaps) return null;
    switch (kind) {
      case "id":
        return index + 1;
      case "uuid":
        return `${hex(8)}-${hex(4)}-4${hex(3)}-${pick(["8", "9", "a", "b"])}${hex(3)}-${hex(12)}`;
      case "name":
        return `${first} ${last}`;
      case "first":
        return first;
      case "last":
        return last;
      case "email":
        // These domains are reserved for examples, so no real person ever gets a mail.
        return `${plain(first)}.${plain(last)}${below(90) + 10}@example.${pick(["com", "org", "net"])}`;
      case "phone":
        return home.phone.replace(/#/g, () => String(below(10)));
      case "city":
        return pick(home.cities);
      case "country":
        return home.country || pick(["Brazil", "Canada", "France", "Germany", "Ghana", "Italy", "Japan", "Kenya", "Mexico", "Norway", "Poland", "Spain", "Vietnam"]);
      case "company":
        return `${pick(companies.first)} ${pick(companies.last)}`;
      case "job":
        return pick(jobs);
      case "product":
        return pick(products);
      case "price":
        return (below(490) * 10 + pick([9, 5, 0]) + 10 + pick([0, 0.5, 0.99])) as number;
      case "number": {
        const [from, to] = rangeOf(value, 1, 100);
        return from + below(to - from + 1);
      }
      case "bool":
        return below(2) === 1;
      case "date":
        return dateIn(value).slice(0, 10);
      case "time":
        return dateIn(value).replace(".000", "");
      case "text":
        return `The ${pick(adjectives)} ${pick(nouns)} ${pick(verbs)} the ${pick(adjectives)} ${pick(nouns)}.`;
      case "list":
        return pick(value.split(",").map((item) => item.trim()).filter(Boolean)) ?? null;
    }
  });
}

export interface MockQuestion {
  columns: string;
  rows: number;
  seed: string;
  region: Region;
  form: "json" | "csv" | "sql";
  table: string;
}

/** Any text can be a seed. */
const seedOf = (text: string) => [...text].reduce((sum, letter) => Math.imul(sum ^ letter.codePointAt(0)!, 16_777_619) >>> 0, 2_166_136_261);
const quoteName = (name: string) => (/^[a-z_][\w]*$/i.test(name) ? name : `"${name.replaceAll('"', '""')}"`);
const sqlValue = (value: Value) => (value === null ? "NULL" : typeof value === "string" ? `'${value.replaceAll("'", "''")}'` : String(value).toUpperCase());
const sqlType: Readonly<Partial<Record<ColumnKind, string>>> = { id: "INTEGER PRIMARY KEY", number: "INTEGER", price: "DECIMAL(10, 2)", bool: "BOOLEAN", date: "DATE", time: "TIMESTAMP" };
/** Databases refuse one statement with too many rows. */
const PER_INSERT = 500;

export function makeData(question: MockQuestion): { output: string; names: string[]; preview: string[][] } {
  const columns = readColumns(question.columns);
  const below = seeded(seedOf(question.seed));
  const names = columns.map(({ name }, i) => name.trim() || `column_${i + 1}`);
  const rows = Array.from({ length: columns.length ? question.rows : 0 }, (_, i) => makeRow(columns, i, question.region, below));
  const preview = rows.map((row) => row.map((value) => (value === null ? "" : String(value))));
  if (question.form === "csv") return { output: writeCsv([names, ...preview], ","), names, preview };
  if (question.form === "json") return { output: rows.length ? JSON.stringify(rows.map((row) => Object.fromEntries(row.map((value, i) => [names[i], value]))), null, 2) : "", names, preview };
  const table = quoteName(question.table.trim() || "people");
  const head = `CREATE TABLE ${table} (\n${columns.map(({ kind }, i) => `  ${quoteName(names[i])} ${sqlType[kind] ?? "VARCHAR(255)"}`).join(",\n")}\n);\n`;
  const inserts: string[] = [];
  for (let at = 0; at < rows.length; at += PER_INSERT) inserts.push(`INSERT INTO ${table} (${names.map(quoteName).join(", ")}) VALUES\n${rows.slice(at, at + PER_INSERT).map((row) => `  (${row.map(sqlValue).join(", ")})`).join(",\n")};\n`);
  return { output: rows.length ? `${head}\n${inserts.join("\n")}` : "", names, preview };
}

export const newColumn = (kind: ColumnKind, taken: readonly string[] = []): Column => {
  const { field } = columnKinds[kind];
  let name: string = field;
  for (let i = 2; taken.includes(name); i++) name = `${field}_${i}`;
  return { kind, name, value: "start" in columnKinds[kind] ? (columnKinds[kind] as { start: string }).start : "", gaps: 0 };
};

export const writeColumns = (columns: readonly Column[]) => JSON.stringify(columns.map(({ kind, name, value, gaps }) => [kind, name, value, gaps]));
export function readColumns(text: string): Column[] {
  try {
    return (JSON.parse(text) as [string, string, string, number][]).filter(([kind]) => Object.hasOwn(columnKinds, kind)).map(([kind, name, value, gaps]) => ({ kind: kind as ColumnKind, name: String(name), value: String(value), gaps: Number(gaps) || 0 }));
  } catch {
    return [];
  }
}
