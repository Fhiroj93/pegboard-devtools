import { bad, good, type Outcome } from "./outcome";
import { formatBytes } from "./words";

/** Browsers can hold more, but typing in a text field with more than this is no fun. */
export const TEXT_FILE_LIMIT = 20_000_000;

/** Reads a file as text. Understands the byte order marks that Windows programs put at the start. */
export async function readTextFile(file: File): Promise<Outcome<string>> {
  if (file.size > TEXT_FILE_LIMIT) return bad(`${file.name} is ${formatBytes(file.size)}. This tool can take up to ${formatBytes(TEXT_FILE_LIMIT)}.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return good(new TextDecoder("utf-16le").decode(bytes));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return good(new TextDecoder("utf-16be").decode(bytes));
  if (bytes.subarray(0, 8000).includes(0)) return bad(`${file.name} is not a text file.`, { hint: "Base64 and Hashes can work with any kind of file." });
  return good(new TextDecoder().decode(bytes));
}
