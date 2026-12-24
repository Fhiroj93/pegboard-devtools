import type { Edit } from "@/lib/text/typing";

const TABLE = "| Name | Price |\n| --- | ---: |\n| Gel pen | 20 |\n| Notebook | 80 |";

/** Puts signs around the selection, or takes them away when they are there already. */
function wrap(text: string, start: number, end: number, sign: string, example: string): Edit {
  const size = sign.length;
  if (start !== end && text.slice(start - size, start) === sign && text.slice(end, end + size) === sign) {
    return { from: start - size, to: end + size, text: text.slice(start, end), select: [start - size, end - size] };
  }
  const inner = text.slice(start, end) || example;
  return { from: start, to: end, text: sign + inner + sign, select: [start + size, start + size + inner.length] };
}

/** Puts something in front of every chosen line, or takes it away when all of them have it. */
function prefix(text: string, start: number, end: number, make: (index: number) => string, pattern: RegExp): Edit {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const next = text.indexOf("\n", Math.max(start, end - 1));
  const to = next < 0 ? text.length : next;
  const lines = text.slice(from, to).split("\n");
  const has = lines.every((line) => pattern.test(line));
  const changed = lines.map((line, i) => (has ? line.replace(pattern, "") : make(i) + line.replace(/^(?:[-*] \[[ x]\] |[-*] |\d+\. |> |#{1,6} )/, ""))).join("\n");
  return { from, to, text: changed, select: lines.length > 1 ? [from, from + changed.length] : [from + changed.length, from + changed.length] };
}

/** A block on its own, with an empty line before and after it. */
export function block(text: string, at: number, content: string): Edit {
  const before = text.slice(0, at);
  const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const tail = text.slice(at).startsWith("\n\n") ? "" : text.slice(at).startsWith("\n") ? "\n" : "\n\n";
  const from = at + lead.length;
  return { from: at, to: at, text: lead + content + tail, select: [from, from + content.length] };
}

export const commands = {
  heading: (text: string, start: number, end: number) => prefix(text, start, end, () => "## ", /^## /),
  bold: (text: string, start: number, end: number) => wrap(text, start, end, "**", "bold words"),
  italic: (text: string, start: number, end: number) => wrap(text, start, end, "_", "slanted words"),
  code: (text: string, start: number, end: number): Edit => {
    const inner = text.slice(start, end);
    if (!inner.includes("\n")) return wrap(text, start, end, "`", "code");
    const fenced = "```\n" + inner.replace(/\n$/, "") + "\n```";
    return { from: start, to: end, text: fenced, select: [start + 3, start + 3] };
  },
  link: (text: string, start: number, end: number): Edit => {
    const inner = text.slice(start, end) || "a link";
    const isAddress = /^https?:\/\/\S+$/.test(inner);
    const made = isAddress ? `[a link](${inner})` : `[${inner}](https://)`;
    return { from: start, to: end, text: made, select: isAddress ? [start + 1, start + 7] : [start + inner.length + 3, start + made.length - 1] };
  },
  list: (text: string, start: number, end: number) => prefix(text, start, end, () => "- ", /^[-*] (?!\[[ x]\])/),
  numbers: (text: string, start: number, end: number) => prefix(text, start, end, (i) => `${i + 1}. `, /^\d+\. /),
  tasks: (text: string, start: number, end: number) => prefix(text, start, end, () => "- [ ] ", /^[-*] \[[ x]\] /),
  quote: (text: string, start: number, end: number) => prefix(text, start, end, () => "> ", /^> ?/),
  table: (text: string, _start: number, end: number) => block(text, end, TABLE),
} as const satisfies Record<string, (text: string, start: number, end: number) => Edit>;

export type Command = keyof typeof commands;
