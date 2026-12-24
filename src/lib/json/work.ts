import type { Trouble } from "@/lib/outcome";
import { plural } from "@/lib/words";
import { print, printAll, type PrintOptions } from "./print";
import { query } from "./query";
import { scan, type FlatJson } from "./scan";

export interface JsonQuestion extends PrintOptions {
  text: string;
  /** Look only at what this path points to. Empty means everything. */
  path: string;
}

export interface JsonAnswer {
  doc: FlatJson | null;
  output: string;
  trouble?: Trouble;
  pathTrouble?: Trouble;
  /** Nodes that the path found, or null without a path. */
  matches: number[] | null;
  summary: string;
}

const NOTHING: JsonAnswer = { doc: null, output: "", matches: null, summary: "" };

/** Everything the JSON page shows. Runs on the page for normal texts and in a worker for big ones. */
export function workOn({ text, path, ...options }: JsonQuestion): JsonAnswer {
  if (!text.trim()) return NOTHING;
  const { value: doc, trouble } = scan(text);
  if (!doc) return { ...NOTHING, trouble };
  const summary = describe(doc);
  if (!path.trim()) return { doc, output: printAll(doc, options), matches: null, summary };
  const found = query(doc, path);
  if (!found.value) return { doc, output: "", matches: null, pathTrouble: found.trouble, summary };
  return { doc, output: printMatches(doc, found.value, options), matches: found.value, summary };
}

/** One match is written as it is, several become a list. */
function printMatches(doc: FlatJson, matches: number[], options: PrintOptions): string {
  if (matches.length === 1) return print(doc, matches[0], options);
  const parts = matches.map((node) => print(doc, node, options));
  if (options.indent === null) return `[${parts.join(",")}]`;
  return parts.length ? `[\n${parts.map((part) => options.indent + part.replaceAll("\n", `\n${options.indent}`)).join(",\n")}\n]` : "[]";
}

function describe(doc: FlatJson): string {
  let deepest = 0;
  for (const depth of doc.depth) if (depth > deepest) deepest = depth;
  const start = doc.roots > 1 ? `JSON Lines, ${plural(doc.roots, "document")}` : plural(doc.count, "value");
  return `${start}, ${plural(deepest + 1, "level")} deep`;
}
