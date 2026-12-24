import { bad, good, placeOf, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

/** A piece of a stylesheet: a rule with a block, or a single line such as `@import` or `color: red`. */
interface CssPart {
  /** Selector, at-rule or declaration, without comments. */
  head: string;
  start: number;
  /** Null when there is no block. */
  parts: CssPart[] | null;
}

/** Reads CSS into nested parts and says where a bracket, quote or comment stays open. Works for nested CSS too. */
export function readCss(text: string): Outcome<{ parts: CssPart[]; remarks: Remark[] }> {
  const top: CssPart[] = [];
  const open: { parts: CssPart[]; start: number; head: string }[] = [{ parts: top, start: 0, head: "" }];
  const remarks: Remark[] = [];
  const fail = (offset: number, message: string, hint?: string) => bad<{ parts: CssPart[]; remarks: Remark[] }>(message, { hint, ...placeOf(text, offset) });
  let head = "";
  let start = -1;
  const round: number[] = [];

  const finish = (parts: CssPart[] | null) => {
    const clean = head.trim();
    if (clean) open[open.length - 1].parts.push({ head: clean, start, parts });
    if (clean && !parts && open.length > 1) lookForLostSemicolon(text, clean, start, remarks);
    head = "";
    start = -1;
  };

  for (let at = 0; at < text.length; at++) {
    const sign = text[at];
    if (sign === "/" && text[at + 1] === "*") {
      const end = text.indexOf("*/", at + 2);
      if (end < 0) return fail(at, "This comment is never closed.", "It ends with */.");
      at = end + 1;
      if (head && !/\s$/.test(head)) head += " ";
      continue;
    }
    if (start < 0 && !/\s/.test(sign)) start = at;
    if (sign === '"' || sign === "'") {
      let end = at + 1;
      while (end < text.length && text[end] !== sign && text[end] !== "\n") end += text[end] === "\\" ? 2 : 1;
      if (text[end] !== sign) return fail(at, `This quote has no closing ${sign}.`, "Text in quotes has to end on the same line.");
      head += text.slice(at, end + 1);
      at = end;
    } else if (/^url\((?!\s*["'])/i.test(text.slice(at, at + 6))) {
      const end = text.indexOf(")", at);
      if (end < 0) return fail(at, "This url( is never closed.");
      head += text.slice(at, end + 1);
      at = end;
    } else if (sign === "(") {
      round.push(at);
      head += sign;
    } else if (sign === ")") {
      if (round.pop() === undefined) return fail(at, "This ) closes a bracket that was never opened.");
      head += sign;
    } else if (round.length && (sign === "{" || sign === "}")) {
      return fail(round[round.length - 1], "This ( is never closed.");
    } else if (sign === "{") {
      if (!head.trim()) return fail(at, "This block has no selector in front of it.", "Write what it is for, for example .button {");
      const rule: CssPart = { head: head.trim(), start, parts: [] };
      open[open.length - 1].parts.push(rule);
      open.push({ parts: rule.parts!, start: at, head: rule.head });
      head = "";
      start = -1;
    } else if (sign === "}") {
      if (open.length === 1) return fail(at, "This } closes a block that was never opened.", "There may be one } too many before it.");
      finish(null);
      const { parts, start: opened, head: selector } = open.pop()!;
      if (!parts.length) remarks.push({ text: `${selector} has no styles in it.`, line: placeOf(text, opened).line });
    } else if (sign === ";" && !round.length) finish(null);
    else head += sign;
  }
  if (round.length) return fail(round[0], "This ( is never closed.");
  if (open.length > 1) {
    const { start: opened, head: selector } = open[open.length - 1];
    return fail(opened, `The block of ${selector} is never closed.`, "Add a } at its end.");
  }
  if (head.trim()) {
    if (/^@/.test(head.trim())) finish(null);
    else return fail(start, `${head.trim().split("\n")[0].slice(0, 40)} is not inside a block.`, "Styles belong between { and }.");
  }
  return good({ parts: top, remarks });
}

/** `color: red` and on the next line `margin: 0`, without a semicolon between them: the most common mistake of all. */
function lookForLostSemicolon(text: string, declaration: string, start: number, remarks: Remark[]) {
  const lost = /:[^:]*?\n\s*[a-z-]+\s*:/i.exec(declaration.replace(/"[^"]*"|'[^']*'|\([^)]*\)/g, (part) => part.replaceAll(":", ".")));
  if (!lost) return;
  const line = placeOf(text, start).line + declaration.slice(0, lost.index + lost[0].lastIndexOf("\n")).split("\n").length - 1;
  remarks.push({ text: "A semicolon seems to be missing at the end of this line. The browser skips both styles.", line });
}

const shortColour = (value: string) => value.replace(/#([\da-f])\1([\da-f])\2([\da-f])\3(?:([\da-f])\4)?(?![\da-f])/gi, (_, r: string, g: string, b: string, a?: string) => `#${r}${g}${b}${a ?? ""}`);

/** Changes everything outside quotes and url(). */
const outsideQuotes = (text: string, change: (part: string) => string) =>
  text
    .split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)"']*\))/i)
    .map((part, i) => (i % 2 ? part : change(part)))
    .join("");

function squeezeHead(head: string, isDeclaration: boolean): string {
  if (/^--/.test(head)) return head.replace(/^(--[\w-]+)\s*:\s*/, "$1:");
  return outsideQuotes(head, (part) => {
    const spaced = part.replace(/\s+/g, " ").replace(/ ?, ?/g, ",").replace(/\( /g, "(").replace(/ \)/g, ")");
    if (isDeclaration) return shortColour(spaced.replace(/^([\w-]+) ?: ?/, "$1:").replace(/ ?!important/i, "!important").replace(/(?<![\w.])0+(\.\d)/g, "$1"));
    if (head.startsWith("@")) return spaced.replace(/ ?: ?/g, ":");
    return spaced.replace(/ ?([>~]) ?/g, "$1").replace(/ \+ /g, "+");
  });
}

/** Writes CSS as small as it gets without changing what it does. */
export function squeezeCss(parts: readonly CssPart[], inside = false): string {
  return parts
    .map(({ head, parts: inner }, i) => {
      const last = i === parts.length - 1;
      if (!inner) return squeezeHead(head, inside && !head.startsWith("@")) + (last && inside ? "" : ";");
      return inner.length ? `${squeezeHead(head, false)}{${squeezeCss(inner, true)}}` : "";
    })
    .join("");
}
