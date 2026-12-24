import { bad, good, type Outcome } from "@/lib/outcome";

export const baseNames: Readonly<Record<number, string>> = { 2: "Binary", 8: "Octal", 10: "Decimal", 16: "Hexadecimal" };
export const baseName = (base: number) => baseNames[base] ?? `Base ${base}`;

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
const prefixes: Readonly<Record<string, number>> = { "0x": 16, "0b": 2, "0o": 8 };

export interface ReadNumber {
  value: bigint;
  base: number;
}

/** Which digits a base has, in words: "0 to 7", "0 to 9 and a to f". */
export function digitsOf(base: number): string {
  if (base <= 10) return `0 to ${base - 1}`;
  return `0 to 9 and a${base > 11 ? ` to ${DIGITS[base - 1]}` : ""}`;
}

/** Reads a whole number of any length. 0x, 0b and 0o at the start win over the given base. */
export function readNumber(text: string, base: number): Outcome<ReadNumber> {
  const lead = /^\s*([+-]?)\s*/.exec(text)!;
  let at = lead[0].length;
  const negative = lead[1] === "-";
  const prefix = prefixes[text.slice(at, at + 2).toLowerCase()];
  // In base 16 "0b1" is a normal number. Only a prefix that cannot be digits changes the base.
  const real = prefix && !(prefix === 2 && base > 11) ? prefix : base;
  if (real === prefix) at += 2;
  let value = 0n;
  let seen = false;
  const size = BigInt(real);
  const chunk: string[] = [];
  for (; at < text.length; at++) {
    const sign = text[at];
    if (/[\s_]/.test(sign) || (sign === "," && real === 10)) continue;
    const digit = DIGITS.indexOf(sign.toLowerCase());
    if (digit < 0 || digit >= real) {
      if (sign === "." || (sign === "," && real !== 10)) return bad("Only whole numbers work here.", { hint: "Leave out the part after the point.", line: 1, column: at + 1 });
      return bad(`${sign} is not a digit in ${baseName(real).toLowerCase()}.`, { hint: `It has the digits ${digitsOf(real)}.`, line: 1, column: at + 1 });
    }
    seen = true;
    chunk.push(sign);
  }
  if (!seen) return bad("There is no number yet.");
  const digits = chunk.join("");
  // BigInt can read these three itself, much faster than digit by digit.
  if (real === 10) value = BigInt(digits);
  else if (real === 16 || real === 2 || real === 8) value = BigInt(`${real === 16 ? "0x" : real === 2 ? "0b" : "0o"}${digits}`);
  else for (const sign of digits) value = value * size + BigInt(DIGITS.indexOf(sign.toLowerCase()));
  return good({ value: negative ? -value : value, base: real });
}

export const writeNumber = (value: bigint, base: number) => value.toString(base);

const groupSize = (base: number) => (base === 10 || base === 8 ? 3 : 4);
/** Puts small gaps between groups of digits, from the right. */
export function group(digits: string, base: number): string {
  const negative = digits.startsWith("-");
  const body = negative ? digits.slice(1) : digits;
  const size = groupSize(base);
  const first = body.length % size || size;
  const parts = [body.slice(0, first), ...(body.slice(first).match(new RegExp(`.{${size}}`, "g")) ?? [])];
  return (negative ? "-" : "") + parts.join(" ");
}

export const widths = [8, 16, 32, 64] as const;

export interface Stored {
  /** The bits as a positive number. */
  pattern: bigint;
  /** What the bits mean, with or without a sign. */
  value: bigint;
  /** The number was too big, so some of its bits are gone. */
  cut: boolean;
}

/** Puts a number into a fixed number of bits, as a processor does. Negative ones use two's complement. */
export function store(value: bigint, bits: number, signed: boolean): Stored {
  const pattern = BigInt.asUintN(bits, value);
  const kept = signed ? BigInt.asIntN(bits, pattern) : pattern;
  const fits = value >= -(1n << BigInt(bits - 1)) && value < 1n << BigInt(bits);
  return { pattern, value: kept, cut: !fits };
}

/** How many bits are needed, rounded up to whole bytes. */
export const bitsNeeded = (value: bigint) => Math.max(8, Math.ceil((value < 0n ? (-value).toString(2).length + 1 : value.toString(2).length) / 8) * 8);

export const bytesOf = (pattern: bigint, bits: number): number[] => Array.from({ length: bits / 8 }, (_, i) => Number((pattern >> BigInt(bits - 8 * (i + 1))) & 255n));

const limits: readonly (readonly [bigint, string])[] = [
  [2n ** 7n - 1n, "The largest signed 8-bit number."],
  [2n ** 15n - 1n, "The largest signed 16-bit number."],
  [2n ** 31n - 1n, "The largest signed 32-bit number. Clocks that count seconds in 32 bits stop here, in January 2038."],
  [2n ** 32n - 1n, "The largest unsigned 32-bit number."],
  [2n ** 53n - 1n, "The largest whole number that JavaScript keeps exactly."],
  [2n ** 63n - 1n, "The largest signed 64-bit number."],
  [2n ** 64n - 1n, "The largest unsigned 64-bit number."],
];

/** Things worth knowing about this one number. */
export function factsAbout(value: bigint, pattern: bigint, bits: number): { name: string; value: string }[] {
  const bytes = bytesOf(pattern, bits);
  const hex = bytes.map((byte) => byte.toString(16).padStart(2, "0"));
  const facts = [{ name: "Bytes", value: hex.join(" ") }];
  if (bytes.length > 1) facts.push({ name: "Bytes, last one first", value: [...hex].reverse().join(" ") });
  const shown = bytes.slice(bytes.findIndex(Boolean));
  if (pattern > 31n && shown.every((byte) => byte > 31 && byte < 127)) facts.push({ name: "As letters", value: String.fromCharCode(...shown) });
  if (bits === 32 || bits === 64) {
    const view = new DataView(new Uint8Array(bytes).buffer);
    const read = bits === 32 ? view.getFloat32(0) : view.getFloat64(0);
    facts.push({ name: `As a ${bits}-bit float`, value: String(bits === 32 ? Number(read.toPrecision(8)) : read) });
  }
  const ones = pattern.toString(2).replaceAll("0", "").length;
  const power = ones === 1 ? `, 2 to the power of ${pattern.toString(2).length - 1}` : "";
  facts.push({ name: "Bits that are on", value: `${ones} of ${bits}${power}` });
  const limit = limits.find(([number]) => number === value);
  if (limit) facts.push({ name: "Known as", value: limit[1] });
  return facts;
}
