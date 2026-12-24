import { capital, wordsOf } from "@/lib/text/names";

const low = (word: string) => word.toLowerCase();
/** Small words stay small in a title, unless they are the first or the last. */
const SMALL = new Set("a an and as at but by for from if in into nor of on or per so the to via vs with yet".split(" "));

const title = (text: string) => {
  const words = text.toLowerCase().split(/(\s+|-)/);
  const real = words.filter((word) => /\p{L}/u.test(word));
  let at = 0;
  return words
    .map((word) => {
      if (!/\p{L}/u.test(word)) return word;
      at++;
      const letter = word.search(/\p{L}/u);
      return SMALL.has(word) && at > 1 && at < real.length ? word : word.slice(0, letter) + capital(word.slice(letter));
    })
    .join("");
};

const sentence = (text: string) => text.toLowerCase().replace(/(^|[.!?]\s+|\n)(\P{L}*)(\p{L})/gu, (_, before: string, between: string, letter: string) => before + between + letter.toUpperCase());

/** Letters that do not fall apart into a base letter and an accent. */
const letters: Readonly<Record<string, string>> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ð: "d", þ: "th", ł: "l", ı: "i", "&": " and ", "@": " at ", "%": " percent ", "₹": " rupees ", "€": " euro " };
const german: Readonly<Record<string, string>> = { ä: "ae", ö: "oe", ü: "ue" };

/** Text for an address: small letters without accents, with one sign between the words. Other alphabets stay readable. */
export function slugOf(text: string, between = "-", umlauts = false): string {
  return text
    .toLowerCase()
    .replace(/[äöü]/g, (letter) => (umlauts ? german[letter] : letter))
    .replace(/[^\x00-\x7f]|[&@%]/gu, (letter) => letters[letter] ?? letter)
    .normalize("NFD")
    .replace(/(?<=[a-z])\p{M}+/gu, "")
    .normalize("NFC")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, between)
    .replace(new RegExp(`^\\${between}+|\\${between}+$`, "g"), "");
}

/** Every way of writing, for one line. */
export const cases = {
  camel: { name: "camelCase", write: (text: string) => wordsOf(text).map((word, i) => (i ? capital(low(word)) : low(word))).join("") },
  pascal: { name: "PascalCase", write: (text: string) => wordsOf(text).map((word) => capital(low(word))).join("") },
  snake: { name: "snake_case", write: (text: string) => wordsOf(text).map(low).join("_") },
  constant: { name: "CONSTANT_CASE", write: (text: string) => wordsOf(text).join("_").toUpperCase() },
  kebab: { name: "kebab-case", write: (text: string) => wordsOf(text).map(low).join("-") },
  slug: { name: "slug-for-an-address", write: (text: string) => slugOf(text) },
  dot: { name: "dot.case", write: (text: string) => wordsOf(text).map(low).join(".") },
  path: { name: "path/case", write: (text: string) => wordsOf(text).map(low).join("/") },
  title: { name: "Title Case", write: title },
  sentence: { name: "Sentence case", write: sentence },
  lower: { name: "lower case", write: (text: string) => text.toLowerCase() },
  upper: { name: "UPPER CASE", write: (text: string) => text.toUpperCase() },
} as const;
export type CaseId = keyof typeof cases;

/** Each line is its own name. Empty lines stay empty. */
export const convertLines = (text: string, id: CaseId) =>
  id === "sentence"
    ? cases.sentence.write(text)
    : text
        .split("\n")
        .map((line) => (line.trim() ? cases[id].write(line) : ""))
        .join("\n");
