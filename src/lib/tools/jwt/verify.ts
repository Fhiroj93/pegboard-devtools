import { fromBase64 } from "@/lib/bytes/base64";
import { keyFromCertificate, wrapRsaKey } from "@/lib/bytes/der";
import type { Token } from "./logic";

type Bytes = Uint8Array<ArrayBuffer>;

interface Method {
  /** What the browser needs to load the key. */
  load: RsaHashedImportParams | EcKeyImportParams | HmacImportParams | { name: string };
  /** What it needs to check a signature. */
  check: AlgorithmIdentifier | RsaPssParams | EcdsaParams;
}

const hash = (bits: string) => `SHA-${bits}`;
const curves: Readonly<Record<string, string>> = { "256": "P-256", "384": "P-384", "512": "P-521" };

export function methodOf(alg: string): Method | null {
  const [, family, bits] = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg) ?? [];
  if (alg === "EdDSA" || alg === "Ed25519") return { load: { name: "Ed25519" }, check: { name: "Ed25519" } };
  if (family === "HS") return { load: { name: "HMAC", hash: hash(bits) }, check: "HMAC" };
  if (family === "RS") return { load: { name: "RSASSA-PKCS1-v1_5", hash: hash(bits) }, check: "RSASSA-PKCS1-v1_5" };
  if (family === "PS") return { load: { name: "RSA-PSS", hash: hash(bits) }, check: { name: "RSA-PSS", saltLength: Number(bits) / 8 } };
  if (family === "ES") return { load: { name: "ECDSA", namedCurve: curves[bits] }, check: { name: "ECDSA", hash: hash(bits) } };
  return null;
}

export const usesSecret = (alg: string) => /^HS/.test(alg);

/** A reason to stop that the visitor can read. */
class Stop extends Error {}

type Jwk = JsonWebKey & { kid?: string; k?: string };

function jwkFrom(text: string, header: Token["header"]): Jwk {
  let value: { keys?: Jwk[] } & Jwk;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Stop("This key starts like JSON but is not valid JSON.");
  }
  if (!value.keys) return value;
  const key = value.keys.find(({ kid }) => kid !== undefined && kid === header.kid) ?? (value.keys.length === 1 ? value.keys[0] : undefined);
  if (!key) throw new Stop(`None of these ${value.keys.length} keys has the name that the token asks for (kid: ${String(header.kid ?? "none")}).`);
  return key;
}

function spkiFrom(text: string): Bytes {
  const [, name, body] = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]+?)-----END/.exec(text) ?? [];
  if (!name) throw new Stop("Paste the public key as PEM (-----BEGIN PUBLIC KEY-----), as a certificate, or as JWK or JWKS in JSON.");
  if (name.includes("PRIVATE")) throw new Stop("This is a private key. To check a signature you only need the public one. Never paste a private key into a website, not even this one.");
  const { value: bytes, trouble } = fromBase64(body);
  if (trouble) throw new Stop(`The key is damaged. ${trouble.message}`);
  if (name === "PUBLIC KEY") return bytes;
  if (name === "RSA PUBLIC KEY") return wrapRsaKey(bytes);
  const key = name === "CERTIFICATE" ? keyFromCertificate(bytes) : null;
  if (!key) throw new Stop(`There is no public key in this ${name.toLowerCase()}.`);
  return key;
}

function secretBytes(alg: string, secret: string, base64: boolean, header: Token["header"]): Bytes {
  if (secret.includes("-----BEGIN ")) throw new Stop(`${alg} works with a shared secret, not with a key pair. A server that accepts this mix can be tricked.`);
  const coded = secret.trim().startsWith("{") ? jwkFrom(secret, header).k : base64 ? secret : undefined;
  if (coded === undefined) return new TextEncoder().encode(secret);
  const read = fromBase64(coded);
  if (read.trouble) throw new Stop(`The secret is not Base64. ${read.trouble.message}`);
  return read.value;
}

function loadKey(alg: string, method: Method, key: string, base64: boolean, header: Token["header"]): Promise<CryptoKey> {
  if (usesSecret(alg)) return crypto.subtle.importKey("raw", secretBytes(alg, key, base64, header), method.load, false, ["verify"]);
  if (!key.trim().startsWith("{")) return crypto.subtle.importKey("spki", spkiFrom(key), method.load, false, ["verify"]);
  // Browsers refuse a key whose "use" does not say "verify", although the numbers in it are fine.
  const { kty, n, e, crv, x, y } = jwkFrom(key, header);
  return crypto.subtle.importKey("jwk", { kty, n, e, crv, x, y }, method.load, false, ["verify"]);
}

export type Verdict = { state: "right" | "wrong" | "cannot"; message: string };

/** Checks a signature with the browser's own cryptography. The key never leaves this function. */
export async function verifyToken({ header, signed, signature }: Token, key: string, base64 = false): Promise<Verdict> {
  const alg = String(header.alg ?? "");
  const method = methodOf(alg);
  if (/^none$/i.test(alg)) return { state: "cannot", message: "There is no signature to check. Anyone could have written this token." };
  if (!method) return { state: "cannot", message: `We cannot check the method “${alg}” here.` };
  try {
    const right = await crypto.subtle.verify(method.check, await loadKey(alg, method, key, base64, header), signature, new TextEncoder().encode(signed));
    if (right) return { state: "right", message: "The signature is right. Nobody changed this token." };
    return { state: "wrong", message: `The signature does not fit. The ${usesSecret(alg) ? "secret" : "key"} is another one, or the token was changed.` };
  } catch (error) {
    if (error instanceof Stop) return { state: "cannot", message: error.message };
    return { state: "cannot", message: `This key does not work for ${alg}. Check that it is the right kind of key and that all of it was copied.` };
  }
}
