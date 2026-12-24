import { hmac } from "@noble/hashes/hmac.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { sha3_256, sha3_512 } from "@noble/hashes/sha3.js";

export const methods = {
  md5: { name: "MD5", make: md5, note: "Broken. Only good to notice accidents." },
  sha1: { name: "SHA-1", make: sha1, note: "Broken. Git still uses it." },
  sha256: { name: "SHA-256", make: sha256, note: "The usual choice for downloads." },
  sha384: { name: "SHA-384", make: sha384, note: "" },
  sha512: { name: "SHA-512", make: sha512, note: "" },
  sha3_256: { name: "SHA3-256", make: sha3_256, note: "" },
  sha3_512: { name: "SHA3-512", make: sha3_512, note: "" },
} as const;
export type Method = keyof typeof methods;
export type Hashes = Record<Method | "crc32", string>;

const table = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

/** Takes the content piece by piece, so a file of any size fits, and gives all sums at the end. */
export class HashDesk {
  private crc = 0xffffffff;
  private readonly running;

  constructor(private readonly key: Uint8Array | null = null) {
    this.running = (Object.keys(methods) as Method[]).map((id) => ({ id, sum: key ? hmac.create(methods[id].make, key) : methods[id].make.create() }));
  }

  add(bytes: Uint8Array) {
    for (const { sum } of this.running) sum.update(bytes);
    for (const byte of bytes) this.crc = (this.crc >>> 8) ^ table[(this.crc ^ byte) & 255];
  }

  finish(): Hashes {
    const sums = Object.fromEntries(this.running.map(({ id, sum }) => [id, toHex(sum.digest())])) as Record<Method, string>;
    // CRC-32 has no key. It is a sum against accidents, not a lock.
    return { ...sums, crc32: this.key ? "" : ((this.crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0") };
  }
}

export function hashText(text: string, key: string | null): Hashes {
  const desk = new HashDesk(key === null ? null : new TextEncoder().encode(key));
  desk.add(new TextEncoder().encode(text));
  return desk.finish();
}

/** Hex of any case, with or without spaces, a file name behind it, or a name such as "sha256:" in front. */
export function readSum(text: string): string | null {
  return /(?:^|[\s:=])([\da-f]{8}|[\da-f]{32}|[\da-f]{40}|[\da-f]{64}|[\da-f]{96}|[\da-f]{128})(?=$|[\s*])/i.exec(text.trim())?.[1].toLowerCase() ?? null;
}

export const sumOf = (hashes: Hashes, sum: string) => (Object.keys(hashes) as (keyof Hashes)[]).find((id) => hashes[id] === sum) ?? null;

export const methodsByLength: Readonly<Record<number, string>> = { 8: "CRC-32", 32: "MD5", 40: "SHA-1", 64: "SHA-256 or SHA3-256", 96: "SHA-384", 128: "SHA-512 or SHA3-512" };
