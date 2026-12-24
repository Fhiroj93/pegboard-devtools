import type { Trouble } from "@/lib/outcome";
import { plural } from "@/lib/words";
import { isElement, parseXml, type XmlNode } from "@/lib/xml/parse";
import { printXml } from "@/lib/xml/print";

export interface XmlQuestion {
  text: string;
  indent: string | null;
  bare: boolean;
  breakAttributes: boolean;
}

export interface XmlAnswer {
  output: string;
  trouble?: Trouble;
  summary: string;
}

function describe(nodes: readonly XmlNode[]): string {
  let tags = 0;
  let deepest = 0;
  const work = nodes.map((node) => ({ node, depth: 1 }));
  while (work.length) {
    const { node, depth } = work.pop()!;
    if (!isElement(node)) continue;
    tags++;
    deepest = Math.max(deepest, depth);
    for (const child of node.children) work.push({ node: child, depth: depth + 1 });
  }
  return `${plural(tags, "tag")}, ${plural(deepest, "level")} deep`;
}

export function formatXml({ text, ...options }: XmlQuestion): XmlAnswer {
  if (!text.trim()) return { output: "", summary: "" };
  const { value, trouble } = parseXml(text);
  return value ? { output: printXml(value, options), summary: describe(value) } : { output: "", trouble, summary: "" };
}
