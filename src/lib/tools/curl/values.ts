import { childrenOf, keyOf, readString } from "@/lib/json/print";
import { Kind, scan, type FlatJson } from "@/lib/json/scan";
import type { Body, HttpRequest } from "./parse";

/** A text cut into parts that are written out and parts that come from the environment. */
export type Piece = { text: string } | { env: string };

export function toPieces(text: string, secrets: ReadonlyMap<string, string>): Piece[] {
  for (const [secret, env] of secrets) {
    const at = text.indexOf(secret);
    if (at < 0) continue;
    return [{ text: text.slice(0, at) }, { env }, { text: text.slice(at + secret.length) }].filter((piece) => "env" in piece || piece.text);
  }
  return [{ text }];
}

const TYPE = "content-type";
export const typeOf = ({ headers }: HttpRequest) => headers.find(([name]) => name.toLowerCase() === TYPE)?.[1] ?? "";
export const withoutType = ({ headers }: HttpRequest) => headers.filter(([name]) => name.toLowerCase() !== TYPE);

/** The body as JSON, when it is JSON and the headers say so. */
export function jsonOf(request: HttpRequest): FlatJson | null {
  if (request.body?.kind !== "text" || !/json/i.test(typeOf(request))) return null;
  const doc = scan(request.body.text).value;
  return doc?.roots === 1 && doc.kind[0] <= Kind.Array ? doc : null;
}

/** Numbers that JavaScript would round. Such a body is better sent as the text it is. */
export const hasLongNumbers = (doc: FlatJson) => doc.kind.some((kind, node) => kind === Kind.Number && !Number.isSafeInteger(Number(doc.text.slice(doc.start[node], doc.end[node]))) && /^-?\d+$/.test(doc.text.slice(doc.start[node], doc.end[node])));

interface Dialect {
  key: (key: string) => string;
  text: (text: string) => string;
  words: readonly [yes: string, no: string, none: string];
  step: string;
}

/** Writes JSON as a value in the source code of another language. */
export function literal(doc: FlatJson, node: number, pad: string, dialect: Dialect): string {
  const kind = doc.kind[node];
  const { words, step } = dialect;
  if (kind === Kind.String) return dialect.text(readString(doc, doc.start[node], doc.end[node]));
  if (kind === Kind.True) return words[0];
  if (kind === Kind.False) return words[1];
  if (kind === Kind.Null) return words[2];
  if (kind === Kind.Number) return doc.text.slice(doc.start[node], doc.end[node]);
  const [open, close] = kind === Kind.Object ? "{}" : "[]";
  const inner = pad + step;
  const items = childrenOf(doc, node).map((child) => `${inner}${kind === Kind.Object ? `${dialect.key(keyOf(doc, child))}: ` : ""}${literal(doc, child, inner, dialect)},`);
  return items.length ? `${open}\n${items.join("\n")}\n${pad}${close}` : open + close;
}

export const isUnique = (pairs: readonly (readonly [string, string])[]) => new Set(pairs.map(([name]) => name)).size === pairs.length;
export const fileName = (path: string) => path.split(/[\\/]/).pop() || path;
/** A form as it is sent. */
export const encodeForm = (pairs: readonly (readonly [string, string])[]) => new URLSearchParams(pairs.map(([name, value]) => [name, value])).toString();
/** The body as plain text, for languages where that is the usual way. */
export const textOf = (body: Body | null) => (body?.kind === "text" ? body.text : body?.kind === "form" ? encodeForm(body.pairs) : null);
