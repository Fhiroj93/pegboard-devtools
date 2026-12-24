import { childrenOf, keyOf, print, readString, rootsOf } from "@/lib/json/print";
import { Kind, scan, type FlatJson } from "@/lib/json/scan";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { parseCsv, sniffDelimiter, writeCsv } from "@/lib/text/csv";
import { plural } from "@/lib/words";

export type CsvSide = "json" | "csv";
export type ListStyle = "join" | "columns" | "rows";
export type EmptyStyle = "text" | "null" | "skip";

export interface CsvQuestion {
  text: string;
  from: CsvSide;
  /** Empty means: find out. */
  delimiter: string;
  /** The first row has the names. */
  header: boolean;
  /** Numbers and true or false become values. */
  types: boolean;
  empty: EmptyStyle;
  /** What happens with lists inside a row of JSON. */
  lists: ListStyle;
}

export interface CsvAnswer {
  output: string;
  columns: string[];
  rows: string[][];
  /** Rows with too many or too few cells. */
  odd: number[];
  delimiter: string;
  trouble?: Trouble;
  remarks: Remark[];
}

const NOTHING: CsvAnswer = { output: "", columns: [], rows: [], odd: [], delimiter: ",", remarks: [] };

export function guessCsvSide(text: string): CsvSide | null {
  const start = text.trimStart()[0];
  if (start === "{" || start === "[") return "json";
  return text.includes("\n") || sniffDelimiter(text) ? "csv" : null;
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
/** Longer numbers are ids or phone numbers. Programs would round them. */
const isLong = (cell: string) => cell.length > 15 && NUMBER.test(cell) && cell.replace(/\D/g, "").length > 15;
const isValue = (cell: string) => cell === "true" || cell === "false" || (NUMBER.test(cell) && !isLong(cell));

function headerNames(first: readonly string[], remarks: Remark[]): string[] {
  const used = new Map<string, number>();
  return first.map((raw, i) => {
    const name = raw.trim() || `column_${i + 1}`;
    const count = (used.get(name) ?? 0) + 1;
    used.set(name, count);
    if (count === 1) return name;
    remarks.push({ text: `The column ${name} is there twice. The second one became ${name}_${count}.`, line: 1 });
    return `${name}_${count}`;
  });
}

type Tree = Map<string, Tree | string>;

/** Puts a value under a name such as customer.city. When a part of it is already a plain value, the name stays whole. */
function place(tree: Tree, name: string, steps: readonly string[], value: string) {
  if (steps.length === 1 && !(tree.get(name) instanceof Map)) return void tree.set(name, value);
  let level = tree;
  for (const step of steps.slice(0, -1)) {
    const next = level.get(step) ?? new Map<string, Tree | string>();
    if (typeof next === "string") return void tree.set(name, value);
    level.set(step, next);
    level = next;
  }
  const last = steps[steps.length - 1];
  if (level.get(last) instanceof Map) tree.set(name, value);
  else level.set(last, value);
}

function writeTree(tree: Tree, pad: string): string {
  if (!tree.size) return "{}";
  const isList = tree.has("0") && [...tree.keys()].every((key, i) => key === String(i));
  const inner = `${pad}  `;
  let out = isList ? "[" : "{";
  let gap = "\n";
  for (const [key, item] of tree) {
    out += `${gap}${inner}${isList ? "" : `${JSON.stringify(key)}: `}${typeof item === "string" ? item : writeTree(item, inner)}`;
    gap = ",\n";
  }
  return `${out}\n${pad}${isList ? "]" : "}"}`;
}

function toJson({ text, delimiter, header, types, empty }: CsvQuestion): CsvAnswer {
  const sign = delimiter || (sniffDelimiter(text)?.delimiter ?? ",");
  const { value: table, trouble } = parseCsv(text, sign);
  if (!table) return { ...NOTHING, delimiter: sign, trouble };
  const remarks: Remark[] = [];
  const width = table.rows.reduce((most, row) => Math.max(most, row.length), 0);
  const columns = header ? headerNames(table.rows[0] ?? [], remarks) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
  const rows = header ? table.rows.slice(1) : table.rows;
  const lines = header ? table.lines.slice(1) : table.lines;
  const odd = rows.flatMap((row, i) => (row.length === columns.length ? [] : [i]));
  for (const i of odd) remarks.push({ text: `This row has ${plural(rows[i].length, "cell")}, ${header ? `but there are ${plural(columns.length, "name")}` : `others have ${columns.length}`}.`, line: lines[i] });
  const long = columns.filter((_, column) => rows.some((row) => isLong(row[column] ?? "")));
  if (types && long.length) remarks.push({ text: `Numbers in ${long.join(", ")} have more than 15 digits, so they stay text. Programs would round them.` });

  const value = (cell: string) => (types && isValue(cell) ? cell : JSON.stringify(cell));
  const steps = columns.map((name) => name.split("."));
  const output = rows.map((row) => {
    if (!header) return `  [${row.map((cell) => (cell === "" && empty === "null" ? "null" : value(cell))).join(", ")}]`;
    const tree: Tree = new Map();
    row.forEach((cell, i) => {
      if (cell === "" && empty === "skip") return;
      const name = columns[i] ?? `extra_${i - columns.length + 1}`;
      place(tree, name, steps[i] ?? [name], cell === "" && empty === "null" ? "null" : value(cell));
    });
    return `  ${writeTree(tree, "  ")}`;
  });
  return { output: rows.length ? `[\n${output.join(",\n")}\n]` : "[]", columns, rows, odd, delimiter: sign, remarks };
}

/** Finds the rows: the outer list, the documents of JSON Lines, or the one list inside an object. */
function rowsOf(doc: FlatJson, remarks: Remark[]): number[] {
  if (doc.roots > 1) return rootsOf(doc);
  if (doc.kind[0] === Kind.Array) return childrenOf(doc, 0);
  if (doc.kind[0] !== Kind.Object) return [0];
  const lists = childrenOf(doc, 0).filter((child) => doc.kind[child] === Kind.Array && doc.size[child] && doc.kind[child + 1] === Kind.Object);
  if (lists.length !== 1) return [0];
  remarks.push({ text: `The rows come from the list "${keyOf(doc, lists[0])}". What stands next to it is not in the table.` });
  return childrenOf(doc, lists[0]);
}

function flatten(doc: FlatJson, node: number, name: string, lists: ListStyle, row: Map<string, string>) {
  const kind = doc.kind[node];
  if (kind === Kind.Object && doc.size[node]) {
    for (const child of childrenOf(doc, node)) flatten(doc, child, name ? `${name}.${keyOf(doc, child)}` : keyOf(doc, child), lists, row);
  } else if (kind === Kind.Array && lists === "columns" && doc.size[node]) {
    childrenOf(doc, node).forEach((child, i) => flatten(doc, child, name ? `${name}.${i}` : String(i), lists, row));
  } else if (kind === Kind.Array && childrenOf(doc, node).every((child) => doc.kind[child] > Kind.Array)) {
    row.set(name || "value", childrenOf(doc, node).map((child) => plain(doc, child)).join("; "));
  } else row.set(name || "value", plain(doc, node));
}

const plain = (doc: FlatJson, node: number) => (doc.kind[node] === Kind.String ? readString(doc, doc.start[node], doc.end[node]) : doc.kind[node] === Kind.Null ? "" : doc.kind[node] <= Kind.Array ? print(doc, node, { indent: null }) : doc.text.slice(doc.start[node], doc.end[node]));

/** One row per item of the first list with objects in it. The other fields repeat, as in a joined table. */
function spread(doc: FlatJson, node: number): Map<string, string>[] {
  const list = doc.kind[node] === Kind.Object ? childrenOf(doc, node).find((child) => doc.kind[child] === Kind.Array && doc.size[child] && doc.kind[child + 1] === Kind.Object) : undefined;
  const base = new Map<string, string>();
  if (list === undefined) {
    flatten(doc, node, "", "join", base);
    return [base];
  }
  for (const child of childrenOf(doc, node)) if (child !== list) flatten(doc, child, keyOf(doc, child), "join", base);
  return childrenOf(doc, list).map((item) => {
    const row = new Map(base);
    flatten(doc, item, keyOf(doc, list), "join", row);
    return row;
  });
}

function toCsv({ text, delimiter, header, lists }: CsvQuestion): CsvAnswer {
  const sign = delimiter || ",";
  const { value: doc, trouble } = scan(text);
  if (!doc) return { ...NOTHING, delimiter: sign, trouble };
  const remarks: Remark[] = [];
  const records = rowsOf(doc, remarks).flatMap((node) => {
    if (lists === "rows") return spread(doc, node);
    const row = new Map<string, string>();
    flatten(doc, node, "", doc.kind[node] === Kind.Array ? "columns" : lists, row);
    return [row];
  });
  const columns = [...new Set(records.flatMap((record) => [...record.keys()]))];
  const rows = records.map((record) => columns.map((name) => record.get(name) ?? ""));
  const formulas = rows.reduce((count, row) => count + row.filter((cell) => /^[=@]|^[+-](?![\d.])/.test(cell)).length, 0);
  if (formulas) remarks.push({ text: `${plural(formulas, "cell")} start${formulas === 1 ? "s" : ""} with =, +, - or @. Excel runs those as formulas, so be careful with data from strangers.` });
  return { output: writeCsv(header ? [columns, ...rows] : rows, sign), columns, rows, odd: [], delimiter: sign, remarks };
}

export function convertCsv(question: CsvQuestion): CsvAnswer {
  if (!question.text.trim()) return NOTHING;
  return question.from === "json" ? toCsv(question) : toJson(question);
}
