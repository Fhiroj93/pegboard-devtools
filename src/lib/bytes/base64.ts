import { bad, good, placeOf, type Outcome } from "@/lib/outcome";

const STEP = 0x8000;

/** Bytes to Base64. In steps, because a function cannot take millions of arguments. */
export function toBase64(bytes: Uint8Array, urlSafe = false): string {
  let text = "";
  // A step is a multiple of 3, so each piece ends on a whole group of four letters.
  const step = STEP - (STEP % 3);
  for (let at = 0; at < bytes.length; at += step) text += btoa(String.fromCharCode(...bytes.subarray(at, at + step)));
  return urlSafe ? text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") : text;
}

/** Base64 of any kind back to bytes: normal or URL-safe, with or without line breaks and = signs. */
export function fromBase64(text: string): Outcome<Uint8Array<ArrayBuffer>> {
  const wrong = /[^A-Za-z\d+/\-_=\s]/.exec(text);
  if (wrong) return bad(`Base64 never contains this character: ${wrong[0]}`, { hint: "It uses only letters, digits, + and /, or - and _ in addresses.", ...placeOf(text, wrong.index) });
  const early = /=(?=[^=\s])/.exec(text);
  if (early) return bad("A = only stands at the very end.", { hint: "Maybe two pieces of Base64 were joined. Decode them one by one.", ...placeOf(text, early.index) });
  const clean = text.replace(/[\s=]/g, "").replaceAll("-", "+").replaceAll("_", "/");
  if (clean.length % 4 === 1) return bad("Something is missing at the end.", { hint: `These are ${clean.length} characters. A group of 4 cannot have only 1.`, ...placeOf(text, text.trimEnd().length) });
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return good(bytes);
}
