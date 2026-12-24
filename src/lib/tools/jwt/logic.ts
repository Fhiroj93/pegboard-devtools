import { fromBase64 } from "@/lib/bytes/base64";
import { scan } from "@/lib/json/scan";
import { bad, good, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";

export type Claims = Readonly<Record<string, unknown>>;

export interface Token {
  header: Claims;
  payload: Claims;
  /** The two readable parts exactly as signed. */
  signed: string;
  signature: Uint8Array<ArrayBuffer>;
  /** The three pieces of the token as text. */
  parts: readonly [string, string, string];
}

const NAMES = ["header", "payload", "signature"] as const;

/** People copy tokens together with what stands around them. */
export const cleanToken = (text: string) =>
  text
    .trim()
    .replace(/^(?:authorization\s*:)?\s*bearer\s+/i, "")
    .replace(/^["'`]|["'`,;]$/g, "")
    .replace(/\s+/g, "");

function readPart(part: string, name: string): Outcome<Claims> {
  const bytes = fromBase64(part);
  if (bytes.trouble) return bad(`The ${name} is damaged: ${bytes.trouble.message}`, { hint: "Copy the token again. Often the first or last letters are missing." });
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.value);
  } catch {
    return bad(`The ${name} is not text.`, { hint: "It is Base64, but there is no JSON in it. Is a letter missing?" });
  }
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return good(value as Claims);
    return bad(`The ${name} is JSON, but not an object.`, { hint: `It says: ${text.slice(0, 60)}` });
  } catch {
    return bad(`The ${name} is not valid JSON. ${scan(text).trouble?.message ?? ""}`.trim(), { hint: `It says: ${text.slice(0, 80)}` });
  }
}

export function readToken(text: string): Outcome<Token> {
  const token = cleanToken(text);
  const parts = token.split(".");
  if (parts.length === 5) return bad("This token is encrypted (JWE).", { hint: "It has five parts. Only the server with the key can read it. The first part says which method was used." });
  if (parts.length !== 3) {
    const found = parts.length === 1 ? "There is no dot in this text." : `This text has ${parts.length} parts.`;
    return bad(`${found} A token has three parts with dots between them.`, { hint: "It looks like eyJhbGciOi… . eyJzdWIiOi… . and a third part that is the signature." });
  }
  const header = readPart(parts[0], NAMES[0]);
  if (header.trouble) return { trouble: header.trouble };
  const payload = readPart(parts[1], NAMES[1]);
  if (payload.trouble) return { trouble: payload.trouble };
  const signature = fromBase64(parts[2]);
  if (signature.trouble) return bad(`The signature is damaged: ${signature.trouble.message}`, { hint: "Copy the token again. Often the last letters are missing." });
  return good({ header: header.value, payload: payload.value, signed: `${parts[0]}.${parts[1]}`, signature: signature.value, parts: [parts[0], parts[1], parts[2]] });
}


/** Times in a token are seconds. Some programs write milliseconds by mistake. */
export function timeOf(claims: Claims, name: string): number | null {
  const value = claims[name];
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value > 1e11 ? value : value * 1000;
}

export type Phase = "open" | "early" | "over" | "endless";

export interface Span {
  phase: Phase;
  start: number | null;
  end: number | null;
}

export function spanOf(payload: Claims, now: number): Span {
  const start = timeOf(payload, "nbf") ?? timeOf(payload, "iat");
  const end = timeOf(payload, "exp");
  const early = timeOf(payload, "nbf");
  return { start, end, phase: end !== null && now >= end ? "over" : early !== null && now < early ? "early" : end === null ? "endless" : "open" };
}

const SECRET_NAMES = /pass(?:word|wd)?|secret|api_?key|credit|card|cvv|ssn|aadhaar|private/i;

export function remarksAbout({ header, payload, signature }: Token): Remark[] {
  const remarks: Remark[] = [];
  const say = (text: string) => remarks.push({ text });
  const alg = String(header.alg ?? "");
  if (/^none$/i.test(alg)) say("The method is “none”: nobody signed this token, so anyone could have written it. A server must refuse it.");
  else if (!signature.length) say("The signature is missing. Without it nobody can tell whether the token was changed.");
  if (!alg) say("The header does not say which method was used to sign the token (alg).");
  const hidden = Object.keys(payload).filter((name) => SECRET_NAMES.test(name));
  if (hidden.length) say(`${hidden.join(", ")}: a token is signed, not locked. Everyone who has it can read this.`);
  if (["exp", "iat", "nbf"].some((name) => typeof payload[name] === "number" && (payload[name] as number) > 1e11)) say("A time in this token is in milliseconds. The standard says seconds, so many servers will think the token is valid for thousands of years.");
  if (["exp", "iat", "nbf"].some((name) => name in payload && typeof payload[name] !== "number")) say("A time in this token is not a number. Servers may ignore it or refuse the token.");
  const [start, end] = [timeOf(payload, "iat"), timeOf(payload, "exp")];
  if (end === null) say("It has no expiry (exp). If it is stolen, it works until the server changes its key.");
  else if (start !== null && end - start > 90 * 86_400_000) say("It is valid for more than three months. Short tokens do less harm when they are stolen.");
  if (header.jku || header.x5u || header.jwk) say("The header brings its own key or tells the server where to get one. A server must only use keys it knows already.");
  return remarks;
}
