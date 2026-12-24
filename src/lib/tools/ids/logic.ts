import { bad, good, type Outcome } from "@/lib/outcome";

export const idKinds = {
  v4: { label: "UUID v4", note: "All random. The usual choice." },
  v7: { label: "UUID v7", note: "Starts with the time, so new rows go to the end of a database index." },
  ulid: { label: "ULID", note: "The time and chance in 26 letters. Sorts by time." },
  nano: { label: "Nano ID", note: "21 letters that fit into an address." },
} as const;
export type IdKind = keyof typeof idKinds;

/** Letters without I, L, O and U, so nobody reads them wrong. */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const NANO = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const withDashes = (text: string) => text.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");

/** Stamps version and variant into sixteen bytes. */
function stamp(bytes: Uint8Array, version: number): string {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return withDashes(hex(bytes));
}

const writeTime = (bytes: Uint8Array, ms: number) => {
  for (let i = 5, rest = ms; i >= 0; i--, rest = Math.floor(rest / 256)) bytes[i] = rest % 256;
};

function crockford(bytes: Uint8Array): string {
  let value = BigInt(`0x${hex(bytes)}`);
  let text = "";
  for (let i = 0; i < 26; i++, value >>= 5n) text = CROCKFORD[Number(value & 31n)] + text;
  return text;
}

/** Makes ids of one kind. Ids with a time in them always go up, also within one millisecond. */
export function makeIds(kind: IdKind, count: number, now = Date.now()): string[] {
  const ids: string[] = [];
  let ms = now;
  let step = 0;
  for (let i = 0; i < count; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(kind === "nano" ? 21 : 16));
    if (kind === "v4") ids.push(stamp(bytes, 4));
    else if (kind === "nano") ids.push(Array.from(bytes, (byte) => NANO[byte & 63]).join(""));
    else {
      // Twelve bits after the time count up. When they are used up, the next millisecond begins.
      if (step === 4096) {
        ms++;
        step = 0;
      }
      writeTime(bytes, ms);
      bytes[6] = step >> 8;
      bytes[7] = step++ & 255;
      if (kind === "ulid") {
        bytes[6] = (bytes[6] << 4) | (bytes[7] >> 4);
        bytes[7] = ((bytes[7] & 15) << 4) | (bytes[8] & 15);
      }
      ids.push(kind === "v7" ? stamp(bytes, 7) : crockford(bytes));
    }
  }
  return ids;
}

export type ListForm = "lines" | "json" | "sql";
export const writeList = (ids: readonly string[], form: ListForm) => (form === "json" ? JSON.stringify(ids, null, 2) : form === "sql" ? `(${ids.map((id) => `'${id}'`).join(",\n ")})` : ids.join("\n"));

export interface IdFacts {
  name: string;
  /** What it was made from, in one sentence. */
  words: string;
  ms: number | null;
  /** The same id in other ways of writing. */
  forms: { name: string; value: string }[];
}

const uuidWords: Readonly<Record<string, string>> = {
  "1": "Made from the time and the network card of a computer. The address of the card can be read from it.",
  "2": "A rare kind for old security systems.",
  "3": "Made from a name with MD5. The same name always gives the same id.",
  "4": "Made by chance. It says nothing about when or where it was made.",
  "5": "Made from a name with SHA-1. The same name always gives the same id.",
  "6": "Like version 1, with the time in front so that it sorts.",
  "7": "Made from the time in milliseconds and chance.",
  "8": "Its content is up to the program that made it.",
};

/** Versions 1 and 6 count steps of 100 nanoseconds since the calendar reform of 1582. */
const REFORM = 122_192_928_000_000_000n;

function timeIn(plain: string, version: string): number | null {
  if (version === "7") return parseInt(plain.slice(0, 12), 16);
  if (version !== "1" && version !== "6") return null;
  const steps = version === "1" ? `${plain.slice(13, 16)}${plain.slice(8, 12)}${plain.slice(0, 8)}` : `${plain.slice(0, 12)}${plain.slice(13, 16)}`;
  return Number((BigInt(`0x${steps}`) - REFORM) / 10_000n);
}

/** Says what an id is and when it was made. */
export function readId(text: string): Outcome<IdFacts> {
  const id = text.trim().replace(/^(?:urn:uuid:|\{|["'`])|[}"'`,;]+$/gi, "");
  const plain = id.replaceAll("-", "").toLowerCase();
  if (/^[\da-f]{32}$/.test(plain)) {
    const uuid = withDashes(plain);
    const forms = [
      { name: "Normal", value: uuid },
      { name: "Without dashes", value: plain },
      { name: "As a number", value: BigInt(`0x${plain}`).toString() },
      { name: "As a ULID", value: crockford(Uint8Array.from(plain.match(/../g)!, (pair) => parseInt(pair, 16))) },
    ];
    if (/^0+$/.test(plain)) return good({ name: "The empty UUID", words: "All zeros. Programs use it for “no id yet”.", ms: null, forms });
    if (/^f+$/.test(plain)) return good({ name: "The highest UUID", words: "All ones. Used as the end of a range.", ms: null, forms });
    const version = plain[12];
    const words = /[89ab]/.test(plain[16]) ? uuidWords[version] : undefined;
    if (!words) return good({ name: "128 bits in hex", words: "It has the length of a UUID, but not the marks of one. It may be an MD5 hash.", ms: null, forms });
    return good({ name: `UUID version ${version}`, words, ms: timeIn(plain, version), forms });
  }
  if (/^[0-7][0-9a-hjkmnp-tv-z]{25}$/i.test(id)) {
    const value = [...id.toUpperCase()].reduce((sum, letter) => sum * 32n + BigInt(CROCKFORD.indexOf(letter)), 0n);
    const whole = value.toString(16).padStart(32, "0");
    return good({ name: "ULID", words: "Made from the time in milliseconds and chance.", ms: parseInt(whole.slice(0, 12), 16), forms: [{ name: "Normal", value: id.toUpperCase() }, { name: "As a UUID", value: withDashes(whole) }] });
  }
  if (/^[\da-f]{24}$/i.test(id)) return good({ name: "MongoDB ObjectId", words: "Made from the time in seconds, five bytes of chance and a counter.", ms: parseInt(id.slice(0, 8), 16) * 1000, forms: [{ name: "Normal", value: id.toLowerCase() }] });
  if (/^\d{17,20}$/.test(id)) {
    const number = BigInt(id);
    const discord = Number(number >> 22n) + 1_420_070_400_000;
    const twitter = Number(number >> 22n) + 1_288_834_974_657;
    return good({ name: "Snowflake", words: `Made from the time in milliseconds and a counter. Read as an id from X it is from ${new Date(twitter).toISOString().slice(0, 16).replace("T", " ")} UTC, below it is read as one from Discord.`, ms: discord, forms: [{ name: "In hex", value: number.toString(16) }] });
  }
  if (/^[\w-]{21}$/.test(id)) return good({ name: "Probably a Nano ID", words: "21 letters made by chance. There is no time in it.", ms: null, forms: [{ name: "Normal", value: id }] });
  const short = plain.length;
  return bad("This is not an id we know.", { hint: /^[\da-f]+$/.test(plain) && short > 24 && short < 40 ? `A UUID has 32 hex digits, this has ${short}.` : "We can read UUIDs, ULIDs, ObjectIds, Snowflakes and Nano IDs." });
}
