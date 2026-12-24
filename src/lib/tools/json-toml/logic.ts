import { parse, stringify, TomlDate, TomlError } from "smol-toml";
import { printAll } from "@/lib/json/print";
import { Kind, scan } from "@/lib/json/scan";
import { exactNumber, toValue, writeJson } from "@/lib/json/value";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

export type TomlSide = "json" | "toml";

export interface TomlQuestion {
  text: string;
  from: TomlSide;
  sort: boolean;
}

export interface TomlAnswer {
  output: string;
  trouble?: Trouble;
  remarks: Remark[];
}

export function guessTomlSide(text: string): TomlSide | null {
  if (scan(text).value) return "json";
  return /^\s*(?:\[{1,2}[\w."' -]+\]{1,2}\s*(?:#.*)?$|[\w."'-]+\s*=\s*\S)/m.test(text) ? "toml" : null;
}

/** TOML has no word for "nothing", so empty values have to go. Remembers where they were. */
function withoutNull(value: unknown, path: string, gone: string[]): unknown {
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => {
      if (item !== null) return [withoutNull(item, `${path}[${i}]`, gone)];
      gone.push(`${path}[${i}]`);
      return [];
    });
  }
  if (!value || typeof value !== "object") return value;
  const pairs = Object.entries(value).filter(([key, item]) => {
    if (item === null) gone.push(path ? `${path}.${key}` : key);
    return item !== null;
  });
  return Object.fromEntries(pairs.map(([key, item]) => [key, withoutNull(item, path ? `${path}.${key}` : key, gone)]));
}

function toToml({ text, sort }: TomlQuestion): TomlAnswer {
  const { value: read, trouble } = scan(text);
  if (!read) return { output: "", trouble, remarks: [] };
  const doc = sort ? scan(printAll(read, { indent: null, sort })).value! : read;
  const remarks: Remark[] = [];
  const isTable = doc.kind[0] === Kind.Object;
  if (!isTable) remarks.push({ text: 'TOML always starts with names, so this went into one called "items".' });
  const gone: string[] = [];
  const value = withoutNull(isTable ? toValue(doc, 0, exactNumber) : { items: toValue(doc, 0, exactNumber) }, "", gone) as Record<string, unknown>;
  if (gone.length) remarks.push({ text: `TOML has no null. Left out: ${gone.slice(0, 6).join(", ")}${gone.length > 6 ? ` and ${gone.length - 6} more` : ""}.` });
  return { output: stringify(value).trimEnd(), remarks };
}

/** What the parser says, in a full sentence with a way out. */
function describeError({ message, line, column }: TomlError): Trouble {
  const short = message.split("\n")[0].replace(/^Invalid TOML document: /, "");
  const hint = /redefin|already/i.test(short)
    ? "Each name can be set once. Look for the same name, or the same [table], above."
    : /unexpected character|invalid value|incomplete key/i.test(short)
      ? "Text needs quotes: name = \"Asha\". Only numbers, true, false and dates stand without them."
      : undefined;
  return { message: `${short[0].toUpperCase()}${short.slice(1)}${/[.!?]$/.test(short) ? "" : "."}`, hint, line, column };
}

function toJson({ text, sort }: TomlQuestion): TomlAnswer {
  try {
    const value = parse(text, { integersAsBigInt: true });
    const compact = scan(writeJson(value)).value!;
    const remarks: Remark[] = hasDate(value) ? [{ text: "JSON has no dates, so they became text." }] : [];
    return { output: printAll(compact, { indent: "  ", sort }), remarks };
  } catch (error) {
    if (!(error instanceof TomlError)) throw error;
    return { output: "", trouble: describeError(error), remarks: [] };
  }
}

const hasDate = (value: unknown): boolean => value instanceof TomlDate || (typeof value === "object" && value !== null && Object.values(value).some(hasDate));

export function convertToml(question: TomlQuestion): TomlAnswer {
  if (!question.text.trim()) return { output: "", remarks: [] };
  return question.from === "json" ? toToml(question) : toJson(question);
}
