import type { Fields } from "@/lib/store/bench";

/** Longer addresses are cut off by some chat apps and servers. */
export const SHARE_LIMIT = 6000;
const PREFIX = "#in=";

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const result = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await result.arrayBuffer());
}

function toUrlSafe(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

const fromUrlSafe = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));

/**
 * Packs the fields of a tool into the part of the address after `#`. Browsers never send that part to a
 * server, so the content still goes only to the people who get the link. Returns null when it is too long.
 */
export async function toFragment(fields: Fields): Promise<string | null> {
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(fields)), new CompressionStream("deflate-raw"));
  const fragment = PREFIX + toUrlSafe(packed);
  return fragment.length > SHARE_LIMIT ? null : fragment;
}

export const isShared = (hash: string) => hash.startsWith(PREFIX);

export async function fromFragment(hash: string): Promise<Fields | null> {
  if (!isShared(hash)) return null;
  try {
    const text = new TextDecoder().decode(await pipe(fromUrlSafe(hash.slice(PREFIX.length)), new DecompressionStream("deflate-raw")));
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object") return null;
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return null;
  }
}
