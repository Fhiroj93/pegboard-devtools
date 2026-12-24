import { childrenOf, keyOf, readString } from "./print";
import { Kind, type FlatJson } from "./scan";

/**
 * Turns a node into JavaScript values. Numbers go through `readNumber` as they were written, because
 * JavaScript itself would round the long ones.
 */
export function toValue(doc: FlatJson, node: number, readNumber: (raw: string) => unknown): unknown {
  const kind = doc.kind[node];
  if (kind === Kind.Object) {
    const result: Record<string, unknown> = {};
    // Defined instead of assigned, so a key called __proto__ is only a key.
    for (const child of childrenOf(doc, node)) Object.defineProperty(result, keyOf(doc, child), { value: toValue(doc, child, readNumber), enumerable: true, configurable: true, writable: true });
    return result;
  }
  if (kind === Kind.Array) return childrenOf(doc, node).map((child) => toValue(doc, child, readNumber));
  if (kind === Kind.String) return readString(doc, doc.start[node], doc.end[node]);
  if (kind === Kind.Number) return readNumber(doc.text.slice(doc.start[node], doc.end[node]));
  return kind === Kind.Null ? null : kind === Kind.True;
}

/** Whole numbers that JavaScript cannot hold exactly become a BigInt. */
export const exactNumber = (raw: string): number | bigint => {
  const value = Number(raw);
  return Number.isSafeInteger(value) || !/^-?\d+$/.test(raw) ? value : BigInt(raw);
};

/** Writes values as JSON on one line. Unlike JSON.stringify it knows BigInt and Map, and it never drops a key. */
export function writeJson(value: unknown): string {
  if (typeof value === "bigint") return String(value);
  if (typeof value === "number") return Number.isFinite(value) ? (Object.is(value, -0) ? "-0" : JSON.stringify(value)) : "null";
  if (Array.isArray(value)) return `[${value.map(writeJson).join(",")}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value instanceof Map) return writePairs([...value].map(([key, item]) => [keyText(key), item]));
  if (value instanceof Set) return writeJson([...value]);
  if (value && typeof value === "object") return writePairs(Object.entries(value));
  return JSON.stringify(value) ?? "null";
}

const keyText = (key: unknown) => (typeof key === "string" ? key : key !== null && typeof key === "object" ? writeJson(key) : String(key));
const writePairs = (pairs: readonly [string, unknown][]) => `{${pairs.map(([key, item]) => `${JSON.stringify(key)}:${writeJson(item)}`).join(",")}}`;
