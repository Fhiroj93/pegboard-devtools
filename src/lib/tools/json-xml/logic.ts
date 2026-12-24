import { childrenOf, keyOf, printAll, readString } from "@/lib/json/print";
import { Kind, scan, type FlatJson } from "@/lib/json/scan";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { escapeAttribute, escapeXml, isBlank, isElement, parseXml, unescapeXml, type XmlElement } from "@/lib/xml/parse";

export type XmlSide = "json" | "xml";

export interface JsonXmlQuestion {
  text: string;
  from: XmlSide;
  /** Turns 42 and true into values. Off keeps everything as text. */
  types: boolean;
  /** Name of the outer tag when the JSON has none. */
  root: string;
}

export interface JsonXmlAnswer {
  output: string;
  trouble?: Trouble;
  remarks: Remark[];
}

export function guessXmlSide(text: string): XmlSide | null {
  const start = text.trimStart()[0];
  return start === "<" ? "xml" : start === "{" || start === "[" ? "json" : null;
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const asJson = (text: string, types: boolean) => (types && (text === "true" || text === "false" || NUMBER.test(text)) ? text : JSON.stringify(text));

/** One tag as JSON: attributes get an @, text next to other things is called #text. */
function elementToJson(element: XmlElement, types: boolean, note: (text: string) => void): string {
  const groups = new Map<string, string[]>();
  for (const { name, raw } of element.attributes) groups.set(`@${name}`, [asJson(unescapeXml(raw), types)]);
  let text = "";
  let hasTags = false;
  for (const child of element.children) {
    if (isElement(child)) {
      hasTags = true;
      const list = groups.get(child.name) ?? [];
      list.push(elementToJson(child, types, note));
      groups.set(child.name, list);
    } else if (child.type === "cdata") text += child.raw.slice(9, -3);
    else if (child.type === "text" && !(isBlank(child) && element.children.length > 1)) text += unescapeXml(child.raw);
  }
  if (hasTags && text.trim()) note("Some text stands between tags. JSON has no order for that, so it was collected in #text.");
  if (!groups.size) return text ? asJson(text, types) : types ? "null" : '""';
  if (text.trim()) groups.set("#text", [asJson(text.trim(), types)]);
  return `{${[...groups].map(([name, list]) => `${JSON.stringify(name)}:${list.length > 1 ? `[${list.join(",")}]` : list[0]}`).join(",")}}`;
}

function toJson({ text, types }: JsonXmlQuestion): JsonXmlAnswer {
  const { value: nodes, trouble } = parseXml(text);
  if (!nodes) return { output: "", trouble, remarks: [] };
  const remarks = new Set<string>();
  const root = nodes.find(isElement)!;
  const compact = `{${JSON.stringify(root.name)}:${elementToJson(root, types, (note) => remarks.add(note))}}`;
  return { output: printAll(scan(compact).value!, { indent: "  " }), remarks: [...remarks].map((note) => ({ text: note })) };
}

/** Tags cannot have spaces in their name or start with a digit. */
function cleanName(name: string, renamed: Map<string, string>): string {
  if (/^[\p{L}_][\p{L}\p{N}_.\-]*(?::[\p{L}_][\p{L}\p{N}_.\-]*)?$/u.test(name)) return name;
  const clean = name.trim().replace(/[^\p{L}\p{N}_.\-]+/gu, "_").replace(/^(?=[^\p{L}_])/u, "_") || "_";
  renamed.set(name, clean);
  return clean;
}

function toXml({ text, root }: JsonXmlQuestion): JsonXmlAnswer {
  const { value: doc, trouble } = scan(text);
  if (!doc) return { output: "", trouble, remarks: [] };
  const renamed = new Map<string, string>();
  const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>'];
  const plain = (node: number) => (doc.kind[node] === Kind.String ? readString(doc, doc.start[node], doc.end[node]) : doc.kind[node] === Kind.Null ? "" : doc.text.slice(doc.start[node], doc.end[node]));

  const write = (name: string, node: number, depth: number) => {
    const pad = "  ".repeat(depth);
    const tag = cleanName(name, renamed);
    if (doc.kind[node] === Kind.Array) {
      const items = childrenOf(doc, node);
      // Lists inside lists have no name of their own.
      for (const item of items) {
        if (doc.kind[item] === Kind.Array) {
          lines.push(`${pad}<${tag}>`);
          write("item", item, depth + 1);
          lines.push(`${pad}</${tag}>`);
        } else write(name, item, depth);
      }
      return;
    }
    if (doc.kind[node] !== Kind.Object) {
      const value = escapeXml(plain(node));
      lines.push(value ? `${pad}<${tag}>${value}</${tag}>` : `${pad}<${tag}/>`);
      return;
    }
    const { attributes, content, children } = sortFields(doc, node);
    const open = `${pad}<${[tag, ...attributes.map(([key, child]) => `${cleanName(key, renamed)}="${escapeAttribute(plain(child))}"`)].join(" ")}`;
    if (!children.length) {
      lines.push(content === null ? `${open}/>` : `${open}>${escapeXml(plain(content))}</${tag}>`);
      return;
    }
    lines.push(`${open}>`);
    if (content !== null) lines.push(`${pad}  ${escapeXml(plain(content))}`);
    for (const [key, child] of children) write(key, child, depth + 1);
    lines.push(`${pad}</${tag}>`);
  };

  const top = doc.kind[0] === Kind.Object && doc.roots === 1 ? childrenOf(doc, 0) : [];
  const only = top.length === 1 && doc.kind[top[0]] !== Kind.Array && !/^[@#]/.test(keyOf(doc, top[0]));
  if (only) write(keyOf(doc, top[0]), top[0], 0);
  else if (doc.kind[0] === Kind.Array || doc.roots > 1) {
    const outer = cleanName(root || "root", renamed);
    lines.push(`<${outer}>`);
    for (let node = doc.roots > 1 ? 0 : 1; node < doc.count; node = doc.next[node]) write("item", node, 1);
    lines.push(`</${outer}>`);
  } else write(root || "root", 0, 0);
  const remarks = [...renamed].slice(0, 5).map(([from, to]) => ({ text: `"${from}" cannot be the name of a tag, so it became ${to}.` }));
  return { output: lines.join("\n"), remarks };
}

function sortFields(doc: FlatJson, node: number) {
  const attributes: [string, number][] = [];
  const children: [string, number][] = [];
  let content: number | null = null;
  for (const child of childrenOf(doc, node)) {
    const key = keyOf(doc, child);
    if (key === "#text") content = child;
    else if (key.startsWith("@") && doc.kind[child] > Kind.Array) attributes.push([key.slice(1), child]);
    else children.push([key, child]);
  }
  return { attributes, content, children };
}

export function convertXml(question: JsonXmlQuestion): JsonXmlAnswer {
  if (!question.text.trim()) return { output: "", remarks: [] };
  return question.from === "json" ? toXml(question) : toJson(question);
}
