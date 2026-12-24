import { bad, good, type Outcome } from "@/lib/outcome";
import { fromBase64, toBase64 } from "./base64";
import { sniffBytes } from "./sniff";

export interface DataUri {
  type: string;
  bytes: Uint8Array<ArrayBuffer>;
  isBase64: boolean;
}

/** Finds the first data URI in a text. It may stand inside CSS, HTML or JSON. */
export function findDataUri(text: string): string | null {
  const start = /data:[\w.+-]*\/?[\w.+-]*(?:;[\w.+-]+(?:=[^;,"'\s]*)?)*,/i.exec(text);
  if (!start) return null;
  const quote = text[start.index - 1];
  const rest = text.slice(start.index);
  if (quote === '"' || quote === "'") return rest.slice(0, rest.indexOf(quote) < 0 ? undefined : rest.indexOf(quote));
  if (quote === "(") return /;base64,/i.test(start[0]) ? /^[^)\s"']*/.exec(rest)![0] : rest.slice(0, rest.lastIndexOf(")") < 0 ? undefined : rest.lastIndexOf(")"));
  return /;base64,/i.test(start[0]) ? /^data:[^,]*,[A-Za-z\d+/=\-_\s%]*/i.exec(rest)![0].trim() : rest.trim();
}

export function readDataUri(text: string): Outcome<DataUri> {
  const uri = findDataUri(text);
  const plain = uri ?? text.trim();
  const cut = uri ? uri.indexOf(",") : -1;
  const head = uri ? uri.slice(5, cut) : "";
  const isBase64 = !uri || /;base64$/i.test(head);
  if (!uri && !/^[A-Za-z\d+/=\-_\s]{24,}$/.test(plain)) return bad("There is no data URI in this text.", { hint: "It starts with data:image/ and a type, such as data:image/png;base64," });
  const body = plain.slice(cut + 1);
  let bytes: Uint8Array<ArrayBuffer>;
  if (isBase64) {
    const read = fromBase64(body.replaceAll("%2B", "+").replaceAll("%2F", "/").replaceAll("%3D", "="));
    if (read.trouble) return { trouble: { message: read.trouble.message, hint: read.trouble.hint } };
    bytes = read.value;
  } else {
    try {
      bytes = new TextEncoder().encode(decodeURIComponent(body));
    } catch {
      return bad("A % sign in this data URI is not followed by two hex digits.", { hint: "Write %25 to get the sign itself." });
    }
  }
  if (!bytes.length) return bad("This data URI is empty.", { hint: "Nothing comes after the comma." });
  const type = head.split(";")[0].toLowerCase() || sniffBytes(bytes)?.type || "text/plain";
  return good({ type, bytes, isBase64 });
}

/** SVG is text, so only the signs that would break a URI are encoded. That is shorter than Base64 and still readable. */
export const svgUri = (svg: string) =>
  `data:image/svg+xml,${svg
    .trim()
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .replaceAll('"', "'")
    .replace(/[%#<>{}|\\^`]/g, (sign) => encodeURIComponent(sign))
    .replace(/[^\x20-\x7e]/gu, (sign) => encodeURIComponent(sign))}`;

export const bytesUri = (bytes: Uint8Array, type: string) => `data:${type};base64,${toBase64(bytes)}`;
