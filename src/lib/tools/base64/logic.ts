import { fromBase64, toBase64 } from "@/lib/bytes/base64";
import { hexDump } from "@/lib/bytes/hex";
import { isText, sniffBytes, type FileKind } from "@/lib/bytes/sniff";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

export interface Base64Question {
  text: string;
  mode: "encode" | "decode";
  /** - and _ instead of + and /, no = at the end. */
  urlSafe: boolean;
  /** A new line after 76 letters, as e-mail and certificates have it. */
  wrap: boolean;
  /** Every line is its own piece. */
  each: boolean;
}

export interface Base64Answer {
  output: string;
  /** What came out of the decoder, when it is not text. */
  bytes?: Uint8Array<ArrayBuffer>;
  kind?: FileKind | null;
  trouble?: Trouble;
  remarks: Remark[];
}

const PER_LINE = 76;
export const wrapLines = (text: string, length = PER_LINE) => text.replace(new RegExp(`.{${length}}(?=.)`, "g"), "$&\n");

export function encodeBytes(bytes: Uint8Array, { urlSafe, wrap }: { urlSafe: boolean; wrap: boolean }): string {
  const text = toBase64(bytes, urlSafe);
  return wrap ? wrapLines(text) : text;
}

/** Things that often stand in front of Base64 and are not part of it. */
const AROUND = /^\s*(?:(?:Authorization:\s*)?Basic\s+|data:[^,]*;base64,|-----BEGIN [^-]+-----)|-----END [^-]+-----\s*$/gi;
const SHOWN_BYTES = 4096;

function decodeOne(text: string): Base64Answer {
  const remarks: Remark[] = [];
  const body = text.replace(AROUND, (part) => " ".repeat(part.length));
  const read = fromBase64(body);
  if (read.trouble) return { output: "", trouble: read.trouble, remarks };
  const bytes = read.value;
  if (/^\s*(?:Authorization:\s*)?Basic\s/i.test(text)) remarks.push({ text: "This is a login for HTTP Basic: name, colon, password. Base64 is not a lock. Anyone who sees it can read it, so it needs HTTPS." });
  if (/-----BEGIN/.test(text)) remarks.push({ text: "This is a key or certificate in PEM form. What is inside is not text." });
  if (isText(bytes)) return { output: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes), remarks };
  const kind = sniffBytes(bytes);
  if (!kind) remarks.push({ text: "The bytes are not text in UTF-8, and not a kind of file we know. You see them in hex. Is a piece missing at the start?" });
  return { output: hexDump(bytes.subarray(0, SHOWN_BYTES)), bytes, kind, remarks };
}

function encodeOne(text: string, question: Base64Question) {
  return encodeBytes(new TextEncoder().encode(text), question);
}

export function workBase64(question: Base64Question): Base64Answer {
  const { text, mode, each } = question;
  if (!text || (mode === "decode" && !text.trim())) return { output: "", remarks: [] };
  if (!each) return mode === "encode" ? { output: encodeOne(text, question), remarks: [] } : decodeOne(text);
  const output: string[] = [];
  for (const [i, line] of text.split("\n").entries()) {
    if (mode === "encode") {
      output.push(encodeOne(line, { ...question, wrap: false }));
      continue;
    }
    const one = decodeOne(line);
    if (one.trouble) return { output: "", trouble: { ...one.trouble, line: i + 1 }, remarks: [] };
    output.push(one.bytes ? `(${one.kind?.name ?? "no text"}, ${one.bytes.length} bytes)` : one.output);
  }
  return { output: output.join("\n"), remarks: [] };
}

/** Says "decode" only when it is Base64 beyond doubt: it has to turn into readable text or a known file. */
export function guessBase64(text: string): "encode" | "decode" | null {
  const start = text.slice(0, 8000).trim();
  if (!start) return null;
  if (/^(?:(?:Authorization:\s*)?Basic\s+[\w+/=-]+$|data:[^,]*;base64,|-----BEGIN )/i.test(start)) return "decode";
  if (!/^[A-Za-z\d+/\-_\s]+={0,2}$/.test(start) || start.replace(/\s/g, "").length < 8) return "encode";
  return looksBase64(start) ? "decode" : null;
}

/** True when these letters decode to something that makes sense. Normal words never do. */
export function looksBase64(text: string): boolean {
  const letters = text.replace(/[\s=]/g, "");
  if (letters.length < 8) return false;
  // Whole groups only, because the text may be cut off after a few thousand letters.
  const { value } = fromBase64(letters.slice(0, letters.length - (letters.length > 4000 ? letters.length % 4 : 0)));
  if (!value) return false;
  if (sniffBytes(value)) return true;
  return isText(value) && /[A-Z]/.test(letters) && /[a-z\d]/.test(letters);
}

export interface Group {
  /** One to three bytes of the input. */
  bytes: number[];
  /** Four letters of Base64. The last ones can be "=". */
  letters: string[];
}

/** One group of the input, to show how three bytes become four letters. */
export function groupAt(bytes: Uint8Array, index: number): Group {
  const part = bytes.subarray(index * 3, index * 3 + 3);
  return { bytes: [...part], letters: [...toBase64(part)] };
}
