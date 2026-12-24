export interface FileKind {
  name: string;
  type: string;
  ending: string;
}

const kind = (name: string, type: string, ending: string): FileKind => ({ name, type, ending });

/** The first bytes of common files, in hex. A dot stands for any half byte. */
const signatures: readonly (readonly [string, FileKind])[] = [
  ["89504e470d0a1a0a", kind("PNG picture", "image/png", "png")],
  ["ffd8ff", kind("JPEG picture", "image/jpeg", "jpg")],
  ["47494638", kind("GIF picture", "image/gif", "gif")],
  ["52494646........57454250", kind("WebP picture", "image/webp", "webp")],
  ["........6674797061766966", kind("AVIF picture", "image/avif", "avif")],
  ["........66747970686569", kind("HEIC picture", "image/heic", "heic")],
  ["00000100", kind("icon file", "image/x-icon", "ico")],
  ["424d", kind("BMP picture", "image/bmp", "bmp")],
  ["255044462d", kind("PDF", "application/pdf", "pdf")],
  ["504b0304", kind("ZIP file (also Word, Excel and apps)", "application/zip", "zip")],
  ["1f8b08", kind("gzip file", "application/gzip", "gz")],
  ["52494646........57415645", kind("WAV sound", "audio/wav", "wav")],
  ["494433", kind("MP3 sound", "audio/mpeg", "mp3")],
  ["fffb", kind("MP3 sound", "audio/mpeg", "mp3")],
  ["4f676753", kind("Ogg sound", "audio/ogg", "ogg")],
  ["........66747970", kind("MP4 video", "video/mp4", "mp4")],
  ["1a45dfa3", kind("WebM video", "video/webm", "webm")],
  ["774f4632", kind("WOFF2 font", "font/woff2", "woff2")],
  ["774f4646", kind("WOFF font", "font/woff", "woff")],
  ["00010000", kind("TrueType font", "font/ttf", "ttf")],
  ["0061736d", kind("WebAssembly program", "application/wasm", "wasm")],
  ["7f454c46", kind("Linux program", "application/octet-stream", "bin")],
  ["4d5a", kind("Windows program", "application/octet-stream", "exe")],
];

const matches = (hex: string, pattern: string) => hex.length >= pattern.length && [...pattern].every((sign, i) => sign === "." || sign === hex[i]);

/** Says what a file is by its first bytes. Its name can lie, they cannot. */
export function sniffBytes(bytes: Uint8Array): FileKind | null {
  const hex = Array.from(bytes.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const found = signatures.find(([pattern]) => matches(hex, pattern));
  // Short signatures also fit normal text by accident.
  if (found && (found[0].length > 6 || !isText(bytes))) return found[1];
  const start = new TextDecoder().decode(bytes.subarray(0, 600));
  return /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)?(?:<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(start) ? kind("SVG picture", "image/svg+xml", "svg") : null;
}

/** Readable text, by the rules of UTF-8 and without control characters. */
export function isText(bytes: Uint8Array): boolean {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return !/[\x00-\x08\x0e-\x1a\x1c-\x1f]/.test(text);
  } catch {
    return false;
  }
}
