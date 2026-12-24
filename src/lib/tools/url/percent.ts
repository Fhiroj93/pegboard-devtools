import { placeOf, type Trouble } from "@/lib/outcome";
import { windowsSign } from "@/lib/text/windows";

/** Who is going to read the encoded text. */
export type Style = "value" | "address" | "form" | "all";

export const styles: Readonly<Record<Style, string>> = {
  value: "One value",
  address: "A whole address",
  form: "Form (+ for spaces)",
  all: "Every sign",
};

const sign = (byte: number) => `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
/** Half of a character pair, for example a cut emoji, has no bytes. The browser's own function throws there. */
const whole = (text: string) => text.toWellFormed();

export function percentEncode(text: string, style: Style): string {
  const clean = whole(text);
  if (style === "address") return encodeURI(clean).replace(/%5B/g, "[").replace(/%5D/g, "]");
  // The browser leaves these five alone, but the standard says they are reserved.
  const strict = encodeURIComponent(clean).replace(/[!'()*]/g, (letter) => sign(letter.charCodeAt(0)));
  if (style === "form") return strict.replaceAll("%20", "+");
  if (style === "all") return Array.from(new TextEncoder().encode(clean), sign).join("");
  return strict;
}

export interface Decoded {
  text: string;
  /** The first % that is not followed by two hex digits. It is left as it is. */
  trouble?: Trouble;
  /** The bytes were not UTF-8, so they were read the old Western way. */
  old?: boolean;
}

/** Never gives up: what cannot be decoded stays as it is, and the answer says where that happened. */
export function percentDecode(text: string, plus = false): Decoded {
  let old = false;
  const source = plus ? text.replaceAll("+", " ") : text;
  const decoded = source.replace(/(?:%[\da-f]{2})+/gi, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      old = true;
      return run.replace(/%(..)/g, (_, hex: string) => windowsSign(parseInt(hex, 16)));
    }
  });
  const broken = /%(?![\da-f]{2})/i.exec(text);
  const trouble = broken ? { message: "This % is not followed by two hex digits, so it stays as it is.", hint: "A real percent sign is written %25.", ...placeOf(text, broken.index) } : undefined;
  return { text: decoded, trouble, old };
}
