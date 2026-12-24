import type { Remark } from "@/lib/remark";
import { nameOf, signOf } from "@/lib/text/entities";
import { windowsSign } from "@/lib/text/windows";
import { plural } from "@/lib/words";

/** Which characters are replaced: the five that break HTML, everything a plain ASCII file cannot hold, or all. */
export type Reach = "needed" | "foreign" | "all";
export type Form = "names" | "decimal" | "hex";

export interface EntityQuestion {
  text: string;
  mode: "encode" | "decode";
  reach: Reach;
  form: Form;
}

const NEEDED = /[&<>"']/gu;
const FOREIGN = /[&<>"']|[^\x00-\x7f]/gu;
const ALL = /[^\r\n]/gu;

function write(sign: string, form: Form): string {
  const code = sign.codePointAt(0)!;
  const name = form === "names" && nameOf.get(sign);
  if (name) return `&${name};`;
  // HTML has the name &apos; only since version 5, so the number is the safe choice.
  return form === "hex" ? `&#x${code.toString(16).toUpperCase()};` : `&#${code};`;
}

export function encodeEntities(text: string, reach: Reach, form: Form): string {
  return text.replace(reach === "needed" ? NEEDED : reach === "foreign" ? FOREIGN : ALL, (sign) => write(sign, form));
}

function fromNumber(code: number): string | null {
  if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "\ufffd";
  // Browsers read these numbers as the signs of an old Windows character set.
  if (code >= 0x80 && code <= 0x9f) return windowsSign(code);
  return Number.isNaN(code) ? null : String.fromCodePoint(code);
}

export interface EntityAnswer {
  output: string;
  /** Names that nobody knows, for example &foo; */
  unknown: string[];
  /** How many were replaced. */
  count: number;
}

const ENTITY = /&(?:#(\d+)|#[xX]([\da-fA-F]+)|([A-Za-z][A-Za-z\d]*));?/g;

/** `lookUp` knows the names that are not in our own list. In the browser that is the HTML parser itself. */
export function decodeEntities(text: string, lookUp: (name: string) => string | null = () => null): EntityAnswer {
  const unknown = new Set<string>();
  let count = 0;
  const output = text.replace(ENTITY, (whole: string, decimal?: string, hex?: string, name?: string) => {
    const closed = whole.endsWith(";");
    if (!name) {
      const sign = fromNumber(decimal ? parseInt(decimal, 10) : parseInt(hex!, 16));
      if (sign !== null) count++;
      return sign ?? whole;
    }
    // Only names that end with ";" are certain. "&copy=1" in an address is a parameter, not a sign.
    const sign = closed ? (signOf.get(name) ?? lookUp(name)) : null;
    if (sign !== null) count++;
    else if (closed) unknown.add(whole);
    return sign ?? whole;
  });
  return { output, unknown: [...unknown], count };
}

/** Says "decode" when there is at least one entity and no naked sign that would have needed one. */
export function guessEntities(text: string): "encode" | "decode" | null {
  const start = text.slice(0, 20_000);
  if (!start.trim()) return null;
  return /&(?:#\d+|#[xX][\da-fA-F]+|[A-Za-z][A-Za-z\d]*);/.test(start) ? "decode" : "encode";
}

export function remarksAbout(text: string, { output, unknown }: EntityAnswer): Remark[] {
  const remarks: Remark[] = [];
  if (/&(?:amp|lt|gt|quot|#\d+|#x[\da-f]+);/i.test(output)) remarks.push({ text: "There are still entities in the result, so the text was encoded twice. Press Swap and decode it again." });
  if (unknown.length) remarks.push({ text: `${plural(unknown.length, "name is", "names are")} not part of HTML and stay as they are: ${unknown.slice(0, 5).join(" ")}` });
  if (/&(?:nbsp|#160|#xa0);/i.test(text)) remarks.push({ text: "&nbsp; becomes a space that never breaks a line. It looks like a normal space, but code sees a different character." });
  return remarks;
}
