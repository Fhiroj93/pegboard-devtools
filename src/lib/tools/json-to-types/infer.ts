import { childrenOf, keyOf, readString, rootsOf } from "@/lib/json/print";
import { Kind, type FlatJson } from "@/lib/json/scan";
import { pascal, singular } from "@/lib/text/names";

export interface Field {
  key: string;
  shape: Shape;
  /** Missing in some of the examples. */
  optional: boolean;
}

export interface ObjectShape {
  kind: "object";
  name: string;
  fields: Field[];
}

export type PlainKind = "text" | "whole" | "number" | "flag" | "null" | "unknown" | "moment" | "day" | "uuid" | "email" | "link";

/** What the examples have in common, before it is written in any language. */
export type Shape = { kind: PlainKind } | { kind: "choice"; values: string[] } | { kind: "list"; item: Shape } | { kind: "map"; item: Shape } | { kind: "union"; options: Shape[] } | ObjectShape;

export interface InferOptions {
  root: string;
  /** Looks for dates, addresses and ids inside text. */
  formats: boolean;
  /** Turns a text field with a few repeating words into a choice of those words. */
  choices: boolean;
}

const formats: readonly (readonly [PlainKind, RegExp])[] = [
  ["moment", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/],
  ["day", /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/],
  ["uuid", /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i],
  ["email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/],
  ["link", /^https?:\/\/[^\s]+$/],
];

/** Keys that are data, not names: ids, dates, codes such as "2026-01-31" or "10428". */
const isDataKey = (key: string) => /^\d[\d-]*$/.test(key) || formats[2][1].test(key);

/** Too many different words are a text, not a choice. */
const MOST_CHOICES = 6;

class Inference {
  /** Finished objects by their fields, so the same shape in two places gets one name. */
  private readonly known = new Map<string, ObjectShape>();
  private readonly names = new Set<string>();

  constructor(
    private readonly doc: FlatJson,
    private readonly options: InferOptions,
  ) {}

  /** Looks at all values that were found in the same place. */
  look(nodes: readonly number[], name: string, parent = ""): Shape {
    const { doc } = this;
    const of = (...kinds: number[]) => nodes.filter((node) => kinds.includes(doc.kind[node]));
    const found: Shape[] = [];
    const objects = of(Kind.Object);
    const lists = of(Kind.Array);
    const numbers = of(Kind.Number);
    const texts = of(Kind.String);
    if (objects.length) found.push(this.lookAtObjects(objects, name, parent));
    if (lists.length) {
      const items = lists.flatMap((list) => childrenOf(doc, list));
      found.push({ kind: "list", item: items.length ? this.look(items, singular(name), parent) : { kind: "unknown" } });
    }
    if (texts.length) found.push(this.lookAtTexts(texts));
    if (numbers.length) found.push({ kind: numbers.every((node) => /^-?\d+$/.test(doc.text.slice(doc.start[node], doc.end[node]))) ? "whole" : "number" });
    if (of(Kind.True, Kind.False).length) found.push({ kind: "flag" });
    if (of(Kind.Null).length) found.push({ kind: "null" });
    return found.length === 1 ? found[0] : { kind: "union", options: found };
  }

  private lookAtTexts(nodes: readonly number[]): Shape {
    const { doc, options } = this;
    const values = nodes.map((node) => readString(doc, doc.start[node], doc.end[node]));
    if (options.formats) {
      const format = formats.find(([, pattern]) => values.every((value) => pattern.test(value)));
      if (format) return { kind: format[0] };
    }
    const different = [...new Set(values)];
    const isChoice = options.choices && different.length <= MOST_CHOICES && values.length >= different.length * 2 && values.length >= 4 && different.every((value) => /^[\p{L}][\p{L}\p{N}_ -]{0,23}$/u.test(value));
    return isChoice ? { kind: "choice", values: different.sort() } : { kind: "text" };
  }

  private lookAtObjects(nodes: readonly number[], name: string, parent: string): Shape {
    const { doc } = this;
    const byKey = new Map<string, number[]>();
    for (const node of nodes) {
      for (const child of childrenOf(doc, node)) {
        const key = keyOf(doc, child);
        const list = byKey.get(key);
        if (list) list.push(child);
        else byKey.set(key, [child]);
      }
    }
    if (byKey.size > 1 && [...byKey.keys()].every(isDataKey)) return { kind: "map", item: this.look([...byKey.values()].flat(), singular(name), parent) };
    const own = pascal(name) || "Thing";
    const fields = [...byKey].map(([key, children]) => ({ key, shape: this.look(children, key, own), optional: children.length < nodes.length }));
    const print = JSON.stringify(fields);
    const same = this.known.get(print);
    if (same) return same;
    const shape: ObjectShape = { kind: "object", name: this.freeName(own, parent), fields };
    this.known.set(print, shape);
    return shape;
  }

  private freeName(name: string, parent: string): string {
    const start = /^\d/.test(name) ? `N${name}` : name;
    const tries = [start, parent + start];
    let free = tries.find((candidate) => !this.names.has(candidate));
    for (let i = 2; !free; i++) if (!this.names.has(`${start}${i}`)) free = `${start}${i}`;
    this.names.add(free);
    return free;
  }
}

/** With JSON Lines every line counts as one more example of the same thing. */
export const inferShape = (doc: FlatJson, options: InferOptions): Shape => new Inference(doc, options).look(rootsOf(doc), options.root);

/** All objects inside a shape. Parts come before the things that use them. */
export function objectsIn(shape: Shape, found: ObjectShape[] = []): ObjectShape[] {
  if (shape.kind === "list" || shape.kind === "map") objectsIn(shape.item, found);
  else if (shape.kind === "union") for (const option of shape.options) objectsIn(option, found);
  else if (shape.kind === "object" && !found.includes(shape)) {
    for (const field of shape.fields) objectsIn(field.shape, found);
    if (!found.includes(shape)) found.push(shape);
  }
  return found;
}

/** Takes null out of a union, because every language has its own way to write "or nothing". */
export function splitNull(shape: Shape): { shape: Shape; nullable: boolean } {
  if (shape.kind === "null") return { shape: { kind: "unknown" }, nullable: true };
  if (shape.kind !== "union") return { shape, nullable: false };
  const options = shape.options.filter((option) => option.kind !== "null");
  return { shape: options.length === 1 ? options[0] : { kind: "union", options }, nullable: options.length < shape.options.length };
}
