import { isBlank, isElement, type XmlElement, type XmlNode } from "./parse";

export interface XmlPrintOptions {
  /** One step of indentation, or null for one single line. */
  indent: string | null;
  /** Drops the comments. */
  bare?: boolean;
  /** Puts each attribute on its own line when a tag gets long. */
  breakAttributes?: boolean;
}

const LONG = 100;

/** Space inside this element belongs to the content: it holds text next to tags, or says so itself. */
function isFixed(element: XmlElement) {
  if (element.attributes.some(({ name, raw }) => name === "xml:space" && raw === "preserve")) return true;
  return element.children.some((node) => (node.type === "text" && node.raw.trim()) || node.type === "cdata") && element.children.some(isElement);
}

const attributesOf = (element: XmlElement) => element.attributes.map(({ name, raw, quote }) => `${name}=${quote}${raw}${quote}`);
const openTag = (element: XmlElement) => `<${[element.name, ...attributesOf(element)].join(" ")}`;

/** Writes a node letter by letter as it was. */
function asItWas(node: XmlNode, bare: boolean): string {
  const parts: string[] = [];
  const work: (XmlNode | string)[] = [node];
  while (work.length) {
    const next = work.pop()!;
    if (typeof next === "string") parts.push(next);
    else if (!isElement(next)) {
      if (!bare || next.type !== "comment") parts.push(next.raw);
    } else if (next.short) parts.push(`${openTag(next)}/>`);
    else {
      parts.push(`${openTag(next)}>`);
      work.push(`</${next.name}>`);
      for (let i = next.children.length - 1; i >= 0; i--) work.push(next.children[i]);
    }
  }
  return parts.join("");
}

/** Text that only got line breaks around it for the looks loses them. Other spaces may matter, so they stay. */
const tidyText = (raw: string) => (/^\s*\n|\n\s*$/.test(raw) ? raw.trim() : raw);

/** Lays out a document. Space that may belong to the content is never touched. */
export function printXml(nodes: readonly XmlNode[], { indent, bare = false, breakAttributes = false }: XmlPrintOptions): string {
  const lines: string[] = [];
  const pad = (depth: number) => (indent === null ? "" : indent.repeat(depth));
  const work: { node: XmlNode | string; depth: number }[] = [];
  const plan = (list: readonly XmlNode[], depth: number) => {
    for (let i = list.length - 1; i >= 0; i--) if (!isBlank(list[i]) && !(bare && list[i].type === "comment")) work.push({ node: list[i], depth });
  };
  plan(nodes, 0);
  while (work.length) {
    const { node, depth } = work.pop()!;
    if (typeof node === "string") {
      lines.push(pad(depth) + node);
      continue;
    }
    if (!isElement(node)) {
      lines.push(pad(depth) + (node.type === "text" ? node.raw.trim() : node.raw));
      continue;
    }
    const start = longTag(node, pad(depth), breakAttributes && indent !== null ? indent : null);
    const children = node.children.filter((child) => !(bare && child.type === "comment"));
    if (node.short || !node.children.length) lines.push(start + (node.short ? "/>" : `></${node.name}>`));
    else if (isFixed(node)) lines.push(pad(depth) + asItWas(node, bare));
    else if (children.every((child) => child.type === "text" || child.type === "cdata")) {
      lines.push(`${start}>${children.map((child) => (child.type === "text" ? tidyText(child.raw) : asItWas(child, bare))).join("")}</${node.name}>`);
    } else {
      lines.push(`${start}>`);
      work.push({ node: `</${node.name}>`, depth });
      plan(node.children, depth + 1);
    }
  }
  return lines.join(indent === null ? "" : "\n");
}

function longTag(element: XmlElement, pad: string, step: string | null): string {
  const oneLine = pad + openTag(element);
  if (step === null || oneLine.length <= LONG || element.attributes.length < 2) return oneLine;
  return `${pad}<${element.name}\n${attributesOf(element)
    .map((attribute) => pad + step + attribute)
    .join("\n")}`;
}
