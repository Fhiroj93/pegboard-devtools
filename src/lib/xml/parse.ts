import { bad, good, placeOf, type Outcome } from "@/lib/outcome";

export interface XmlAttribute {
  name: string;
  /** As it was written, without the quotes. */
  raw: string;
  quote: '"' | "'";
}

export interface XmlElement {
  type: "element";
  name: string;
  attributes: XmlAttribute[];
  children: XmlNode[];
  /** Position of its `<` in the text. */
  start: number;
  /** Written as `<a/>`. */
  short: boolean;
}

export type XmlNode =
  | XmlElement
  /** `raw` still has its entities, such as `&amp;`. */
  | { type: "text"; raw: string }
  /** Everything that is copied as it is. */
  | { type: "cdata" | "comment" | "instruction" | "doctype"; raw: string };

const NAME = /[\p{L}_:][\p{L}\p{N}\p{M}_:.\-\u00b7]*/uy;
const SPACE = /[ \t\r\n]*/y;
const known: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Turns `&amp;` and `&#233;` back into characters. */
export const unescapeXml = (raw: string) =>
  raw.includes("&")
    ? raw.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string | undefined, decimal: string | undefined, name: string | undefined) => {
        if (name) return known[name] ?? whole;
        const code = hex ? parseInt(hex, 16) : Number(decimal);
        return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
      })
    : raw;

export const escapeXml = (text: string) => text.replace(/[&<>]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[sign]!);
export const escapeAttribute = (text: string) => escapeXml(text).replaceAll('"', "&quot;").replaceAll("\n", "&#10;");

/** Entities that HTML knows and XML does not, with what to write instead. */
const htmlOnly: Readonly<Record<string, string>> = { nbsp: "&#160;", copy: "&#169;", reg: "&#174;", euro: "&#8364;", mdash: "&#8212;", ndash: "&#8211;", hellip: "&#8230;", middot: "&#183;", laquo: "&#171;", raquo: "&#187;", rsquo: "&#8217;", lsquo: "&#8216;", rdquo: "&#8221;", ldquo: "&#8220;", times: "&#215;", eacute: "&#233;" };

class Reader {
  at = 0;
  constructor(readonly text: string) {}

  /** Reads what fits the pattern at this place, or returns an empty string. */
  take(pattern: RegExp): string {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text)?.[0] ?? "";
    this.at += found.length;
    return found;
  }

  /** Reads up to and including `end`. Returns null when it never comes. */
  until(end: string): string | null {
    const found = this.text.indexOf(end, this.at);
    if (found < 0) return null;
    const part = this.text.slice(this.at, found + end.length);
    this.at = found + end.length;
    return part;
  }
}

/** Something about the text that breaks the rules of XML. Caught inside this file only. */
class Fault extends Error {
  constructor(
    readonly offset: number,
    message: string,
    readonly hint?: string,
  ) {
    super(message);
  }
}

const lineOf = (text: string, offset: number) => placeOf(text, offset).line;

/** Checks the `&` signs of a piece of text. `declared` holds the entities that the document defines itself. */
function checkEntities(raw: string, offset: number, declared: ReadonlySet<string>) {
  for (let at = raw.indexOf("&"); at >= 0; at = raw.indexOf("&", at + 1)) {
    const entity = /^&(#x[\da-f]+|#\d+|[\p{L}_][\p{L}\p{N}_.\-]*);/iu.exec(raw.slice(at, at + 60));
    if (!entity) throw new Fault(offset + at, "An & on its own is not allowed in XML.", "Write &amp; to get the sign itself.");
    const name = entity[1];
    if (name[0] === "#" || name in known || declared.has(name)) continue;
    throw new Fault(offset + at, `XML does not know ${entity[0]}`, name in htmlOnly ? `That name only works in HTML. Write ${htmlOnly[name]} here.` : "It knows only &amp;, &lt;, &gt;, &quot;, &apos; and numbers such as &#169;.");
  }
}

function readAttributes(reader: Reader, tag: string, declared: ReadonlySet<string>): XmlAttribute[] {
  const { text } = reader;
  const list: XmlAttribute[] = [];
  for (;;) {
    const gap = reader.take(SPACE);
    const start = reader.at;
    if (start >= text.length || text[start] === ">" || text.startsWith("/>", start) || text.startsWith("?>", start)) return list;
    const name = reader.take(NAME);
    if (!name) throw new Fault(start, `This character does not belong inside the tag <${tag}>.`, text[start] === "<" ? `Maybe the > at the end of <${tag}> is missing.` : undefined);
    if (!gap) throw new Fault(start, `There has to be a space before ${name}.`);
    reader.take(SPACE);
    if (text[reader.at] !== "=") throw new Fault(start, `The attribute ${name} has no value.`, `XML always wants one, for example ${name}="${name}".`);
    reader.at++;
    reader.take(SPACE);
    const quote = text[reader.at];
    if (quote !== '"' && quote !== "'") throw new Fault(reader.at, `The value of ${name} needs quotes around it.`, `Write ${name}="${/^[^\s>/"']*/.exec(text.slice(reader.at, reader.at + 40))![0]}".`);
    const from = ++reader.at;
    const end = text.indexOf(quote, from);
    const raw = end < 0 ? text.slice(from) : text.slice(from, end);
    const angle = raw.indexOf("<");
    if (end < 0 || (angle >= 0 && /[\n>]/.test(raw.slice(0, angle)))) throw new Fault(from - 1, `The value of ${name} has no closing quote.`);
    if (angle >= 0) throw new Fault(from + angle, "A < is not allowed inside an attribute.", "Write &lt; instead.");
    checkEntities(raw, from, declared);
    if (list.some((other) => other.name === name)) throw new Fault(start, `The attribute ${name} is there twice.`, "One tag can have each attribute only once.");
    list.push({ name, raw, quote });
    reader.at = end + 1;
  }
}

function read(text: string): XmlNode[] {
  const reader = new Reader(text);
  if (text.charCodeAt(0) === 0xfeff) reader.at = 1;
  const top: XmlNode[] = [];
  const open: XmlElement[] = [];
  const declared = new Set<string>();
  let rooted = false;

  while (reader.at < text.length) {
    const inside = open[open.length - 1];
    const siblings = inside ? inside.children : top;
    const start = reader.at;
    if (text[start] !== "<") {
      const next = text.indexOf("<", start);
      const raw = text.slice(start, next < 0 ? undefined : next);
      reader.at += raw.length;
      if (!inside) {
        const letter = raw.search(/\S/);
        if (letter < 0) continue;
        throw new Fault(start + letter, rooted ? `There is text after the end of <${(top.find((node) => node.type === "element") as XmlElement).name}>.` : "XML has to start with a tag, but this starts with text.", rooted ? "Everything has to be inside that one outer tag." : undefined);
      }
      checkEntities(raw, start, declared);
      const end = raw.indexOf("]]>");
      if (end >= 0) throw new Fault(start + end, "]]> closes a CDATA block, but none is open here.", "Write ]]&gt; to get these characters.");
      siblings.push({ type: "text", raw });
    } else if (text.startsWith("<!--", start)) {
      const raw = reader.until("-->");
      if (raw === null) throw new Fault(start, "This comment is never closed.", "Comments end with -->.");
      if (raw.slice(4, -3).includes("--")) throw new Fault(start + 4 + raw.slice(4).indexOf("--"), "Two dashes are not allowed inside a comment.", "Use a single dash, or an equals sign for lines.");
      siblings.push({ type: "comment", raw });
    } else if (text.startsWith("<![CDATA[", start)) {
      if (!inside) throw new Fault(start, "A CDATA block has to be inside a tag.");
      const raw = reader.until("]]>");
      if (raw === null) throw new Fault(start, "This CDATA block is never closed.", "It ends with ]]>.");
      siblings.push({ type: "cdata", raw });
    } else if (text.startsWith("<?", start)) {
      const raw = reader.until("?>");
      if (raw === null) throw new Fault(start, "This instruction is never closed.", "It ends with ?>.");
      if (/^<\?xml\s/i.test(raw) && start > (text.charCodeAt(0) === 0xfeff ? 1 : 0)) throw new Fault(start, "The <?xml line has to be the very first thing in the file.", text.slice(0, start).trim() ? "Two files joined into one often cause this." : "Remove the empty space before it.");
      siblings.push({ type: "instruction", raw });
    } else if (/^<!doctype/i.test(text.slice(start, start + 9))) {
      const raw = readDoctype(reader);
      if (raw === null) throw new Fault(start, "This DOCTYPE is never closed.");
      for (const [, name] of raw.matchAll(/<!ENTITY\s+([\w.:-]+)/g)) declared.add(name);
      siblings.push({ type: "doctype", raw });
    } else if (text[start + 1] === "/") {
      closeTag(reader, open);
    } else {
      reader.at++;
      const name = reader.take(NAME);
      if (!name) throw new Fault(start, "A < starts a tag, but no name follows.", "Write &lt; to get the sign itself.");
      if (!inside && rooted) throw new Fault(start, `<${name}> is a second outer tag. XML allows only one.`, "Put a tag around both of them.");
      const element: XmlElement = { type: "element", name, attributes: [], children: [], start, short: false };
      element.attributes = readAttributes(reader, name, declared);
      if (reader.at >= text.length) throw new Fault(start, `The tag <${name}> has no > at its end.`);
      element.short = text[reader.at] === "/";
      reader.at += element.short ? 2 : 1;
      siblings.push(element);
      rooted = true;
      if (!element.short) open.push(element);
    }
  }
  const left = open[open.length - 1];
  if (left) throw new Fault(left.start, `<${left.name}> is never closed.`, open.length > 1 ? `The text ends while ${open.length} tags are still open. Add </${left.name}>, then close the others.` : `Add </${left.name}> at the end.`);
  if (!rooted) throw new Fault(0, "There is no tag in this text.");
  return top;
}

/** A DOCTYPE can hold declarations between [ and ], and those contain > signs of their own. */
function readDoctype(reader: Reader): string | null {
  const start = reader.at;
  const bracket = reader.text.indexOf("[", start);
  const angle = reader.text.indexOf(">", start);
  if (bracket >= 0 && bracket < angle) {
    if (reader.until("]") === null) return null;
  }
  return reader.until(">") === null ? null : reader.text.slice(start, reader.at);
}

function closeTag(reader: Reader, open: XmlElement[]) {
  const start = reader.at;
  reader.at += 2;
  const name = reader.take(NAME);
  reader.take(SPACE);
  if (reader.text[reader.at] !== ">") throw new Fault(reader.at, `The closing tag </${name}> has something extra in it.`, "Only the name belongs there.");
  reader.at++;
  const last = open.pop();
  if (!last) throw new Fault(start, `</${name}> closes a tag that was never opened.`);
  if (last.name === name) return;
  const line = lineOf(reader.text, last.start);
  const isOpen = open.some((element) => element.name === name);
  const close = name.toLowerCase() === last.name.toLowerCase() ? "Capital and small letters count as different names." : isOpen ? `Add </${last.name}> before it.` : undefined;
  throw new Fault(start, `</${name}> does not fit: <${last.name}> from line ${line} is still open.`, close);
}

/** Reads XML and says exactly where it breaks the rules. Does not recurse, so depth does not matter. */
export function parseXml(text: string): Outcome<XmlNode[]> {
  try {
    return good(read(text));
  } catch (error) {
    if (!(error instanceof Fault)) throw error;
    return bad(error.message, { hint: error.hint, ...placeOf(text, error.offset) });
  }
}

export const isElement = (node: XmlNode): node is XmlElement => node.type === "element";
export const isBlank = (node: XmlNode) => node.type === "text" && !node.raw.trim();
