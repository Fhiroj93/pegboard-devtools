/** Keys and certificates are DER: boxes inside boxes, each with a type, a length and its content. */
interface Box {
  type: number;
  /** Where the box starts, where its content starts, and where it ends. */
  from: number;
  start: number;
  end: number;
}

function boxAt(bytes: Uint8Array, from: number): Box | null {
  const type = bytes[from];
  const first = bytes[from + 1];
  if (first === undefined) return null;
  if (first < 0x80) return { type, from, start: from + 2, end: from + 2 + first };
  const count = first & 0x7f;
  if (count === 0 || count > 4) return null;
  let length = 0;
  for (let i = 0; i < count; i++) length = length * 256 + (bytes[from + 2 + i] ?? 0);
  return { type, from, start: from + 2 + count, end: from + 2 + count + length };
}

function boxesIn(bytes: Uint8Array, { start, end }: Box): Box[] {
  const boxes: Box[] = [];
  for (let at = start; at < end; ) {
    const box = boxAt(bytes, at);
    if (!box || box.end > end) break;
    boxes.push(box);
    at = box.end;
  }
  return boxes;
}

/** Takes the public key out of an X.509 certificate. It stands right after the owner's name. */
export function keyFromCertificate(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> | null {
  const whole = boxAt(bytes, 0);
  const body = whole && boxesIn(bytes, whole)[0];
  if (!body) return null;
  const fields = boxesIn(bytes, body);
  // The version is optional. Then come serial number, method, issuer, dates, owner, key.
  const key = fields[fields[0]?.type === 0xa0 ? 6 : 5];
  return key?.type === 0x30 ? bytes.slice(key.from, key.end) : null;
}

const lengthOf = (length: number) => (length < 128 ? [length] : length < 256 ? [0x81, length] : [0x82, length >> 8, length & 255]);
const RSA_NAME = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];

/** Old programs write a bare RSA key. Browsers want it in a box that says "this is RSA". */
export function wrapRsaKey(key: Uint8Array): Uint8Array<ArrayBuffer> {
  const bits = [0x03, ...lengthOf(key.length + 1), 0x00];
  return Uint8Array.from([0x30, ...lengthOf(RSA_NAME.length + bits.length + key.length), ...RSA_NAME, ...bits, ...key]);
}
