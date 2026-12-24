import { scan } from "./scan";

/** What was changed, in the order of the first time it happened. */
export interface Repair {
  text: string;
  changes: string[];
}

const WORDS: Record<string, string> = { true: "true", false: "false", null: "null", True: "true", False: "false", None: "null", undefined: "null", NaN: "null", nil: "null", TRUE: "true", FALSE: "false", NULL: "null", Infinity: "null" };
const CLOSERS: Record<string, string> = { '"': '"', "'": "'", "`": "`", "“": "”", "”": "”", "„": "“", "‘": "’", "’": "’", "«": "»" };
const DEEPEST = 800;

class GiveUp extends Error {}

/** Reads text that is almost JSON the way a person would, and writes real JSON. */
class Mender {
  private at = 0;
  readonly changes = new Set<string>();
  constructor(private readonly text: string) {}

  mend(): string {
    this.unwrap();
    const parts: string[] = [];
    this.space();
    while (this.at < this.text.length) {
      parts.push(this.value(0));
      this.space();
      while (this.match(/[;),]/y)) this.space();
    }
    if (!parts.length) throw new GiveUp();
    return parts.join("\n");
  }

  /** `const data = {…};` and `callback({…})` are common around copied JSON. */
  private unwrap() {
    const before = /^\s*(?:(?:export\s+default|(?:const|let|var)\s+[\w$]+\s*=|module\.exports\s*=|[\w$.]+\s*=(?!=))\s*|[\w$.]+\()(?=\s*[[{])/.exec(this.text);
    if (!before) return;
    this.at = before[0].length;
    this.changes.add("removed the code around the data");
  }

  private space() {
    for (;;) {
      const space = this.match(/[\s\u00a0\u200b-\u200f\ufeff]+/y);
      if (space && /[\u00a0\u200b-\u200f\ufeff]/.test(space)) this.changes.add("removed invisible characters");
      if (this.match(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|#[^\n]*/y)) this.changes.add("removed comments");
      else if (!space) return;
    }
  }

  private value(depth: number): string {
    if (depth > DEEPEST) throw new GiveUp();
    this.space();
    const sign = this.text[this.at];
    if (sign === undefined) {
      this.changes.add("put null where a value was missing");
      return "null";
    }
    if (sign === "{") return this.object(depth);
    if (sign === "[") return this.array(depth);
    if (CLOSERS[sign]) return this.quoted();
    return this.bare();
  }

  private object(depth: number): string {
    this.at++;
    const parts: string[] = [];
    for (;;) {
      this.commas(parts.length > 0, "}");
      const sign = this.text[this.at];
      if (sign === "}") {
        this.at++;
        break;
      }
      if (sign === undefined || sign === "]") {
        this.changes.add("closed a bracket that was left open");
        break;
      }
      const key = this.key();
      this.space();
      if (this.match(/:|=>|=/y) !== ":") this.changes.add("added a colon");
      this.space();
      if (this.text[this.at] === "," || this.text[this.at] === "}") {
        this.changes.add("put null where a value was missing");
        parts.push(`${key}:null`);
      } else parts.push(`${key}:${this.value(depth + 1)}`);
    }
    return `{${parts.join(",")}}`;
  }

  private array(depth: number): string {
    this.at++;
    const parts: string[] = [];
    for (;;) {
      this.commas(parts.length > 0, "]");
      const sign = this.text[this.at];
      if (sign === "]") {
        this.at++;
        break;
      }
      if (sign === undefined || sign === "}") {
        this.changes.add("closed a bracket that was left open");
        break;
      }
      parts.push(this.value(depth + 1));
    }
    return `[${parts.join(",")}]`;
  }

  /** Steps over what stands between two items: one comma is right, none or several are not. */
  private commas(afterItem: boolean, closer: string): void {
    let count = 0;
    for (this.space(); this.match(/[,;]/y); this.space()) count++;
    if (this.match(/\.{3,}|…/y)) {
      this.changes.add("removed dots that stood for left out items");
      return this.commas(false, closer);
    }
    const sign = this.text[this.at];
    const ends = sign === closer || sign === undefined;
    if (ends ? count > 0 : count > 1) this.changes.add("removed commas that were too many");
    if (afterItem && !ends && count === 0 && sign !== "}" && sign !== "]") this.changes.add("added missing commas");
  }

  private key(): string {
    if (CLOSERS[this.text[this.at]]) return this.quoted();
    const name = this.match(/[^\s:=,{}[\]"']+/y);
    if (!name) throw new GiveUp();
    this.changes.add("put keys in double quotes");
    return JSON.stringify(name);
  }

  private quoted(): string {
    const opener = this.text[this.at++];
    const closer = CLOSERS[opener];
    if (opener !== '"') this.changes.add("turned other quotes into double quotes");
    let value = "";
    for (;;) {
      const sign = this.text[this.at];
      if (sign === undefined) {
        this.changes.add("closed text that was left open");
        break;
      }
      this.at++;
      if (sign === closer) break;
      if (sign === "\\") value += this.escape();
      else {
        if (sign === "\n") this.changes.add("wrote line breaks inside text as \\n");
        value += sign;
      }
    }
    return JSON.stringify(value);
  }

  private escape(): string {
    const letter = this.text[this.at++] ?? "";
    const plain: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", '"': '"', "'": "'", "`": "`", "/": "/", "\\": "\\", "\n": "" };
    if (letter in plain) return plain[letter];
    const code = letter === "u" ? this.match(/[\da-fA-F]{4}/y) : letter === "x" ? this.match(/[\da-fA-F]{2}/y) : undefined;
    if (code) return String.fromCharCode(parseInt(code, 16));
    this.changes.add("doubled single backslashes");
    return `\\${letter}`;
  }

  /** A number, a word like None, or text without quotes. */
  private bare(): string {
    const raw = this.match(/(?:(?!\s\/\/|\s*\/\*)[^,{}[\]\n"])+/y)?.trim();
    if (!raw) throw new GiveUp();
    const word = raw.replace(/[;)]+$/, "").trim();
    if (word !== raw) this.changes.add("removed the code around the data");
    if (!word) throw new GiveUp();
    if (word in WORDS) {
      if (WORDS[word] !== word) this.changes.add(`wrote ${word} as ${WORDS[word]}`);
      return WORDS[word];
    }
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(word)) return word;
    const number = Number(word.replaceAll("_", "").replace(/^\+/, "").replace(/n$/, ""));
    if (/^[+-]?[\d.]/.test(word) && !/^-?0\d/.test(word) && Number.isFinite(number) && !/\s/.test(word)) {
      this.changes.add("rewrote numbers that JSON does not know");
      return String(number);
    }
    this.changes.add("put text in double quotes");
    return JSON.stringify(word);
  }

  private match(pattern: RegExp): string | undefined {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text)?.[0];
    if (found) this.at += found.length;
    return found;
  }
}

/** Tries to turn broken JSON into real JSON. Returns null when guessing would do more harm than good. */
export function repair(text: string): Repair | null {
  // A whole document that was turned into text once too often: {\"a\":1}
  const source = /^\s*[[{]\s*\\"/.test(text) ? text.replaceAll('\\"', '"') : text;
  const mender = new Mender(source);
  if (source !== text) mender.changes.add("removed backslashes before the quotes");
  try {
    const mended = mender.mend();
    return scan(mended).trouble ? null : { text: mended, changes: [...mender.changes] };
  } catch (error) {
    if (error instanceof GiveUp) return null;
    throw error;
  }
}
