import { pickOne, randomBelow, shuffle } from "@/lib/random";
import { spanWords } from "@/lib/time/words";

export const kinds = {
  lower: { label: "a to z", signs: "abcdefghijklmnopqrstuvwxyz" },
  upper: { label: "A to Z", signs: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  digits: { label: "0 to 9", signs: "0123456789" },
  special: { label: "! # $ % and so on", signs: "!#$%&*+-=?@^_~.:;,/()[]{}<>" },
} as const;
export type KindOf = keyof typeof kinds;

/** Signs that are mixed up when someone reads or types them. */
const ALIKE = /[Il1|O0oS5B8Z2]/g;

export interface PasswordRules {
  length: number;
  use: readonly KindOf[];
  /** Leaves out signs that look like each other. */
  clear: boolean;
}

export const poolsOf = ({ use, clear }: Pick<PasswordRules, "use" | "clear">) => use.map((kind) => (clear ? kinds[kind].signs.replace(ALIKE, "") : kinds[kind].signs));

/** Every chosen kind is there at least once, because most websites ask for that. */
export function makePassword(rules: PasswordRules): string {
  const pools = poolsOf(rules);
  const all = pools.join("");
  const signs = pools.slice(0, rules.length).map((pool) => pickOne(pool));
  while (signs.length < rules.length) signs.push(pickOne(all));
  return shuffle(signs).join("");
}

export interface PhraseRules {
  count: number;
  between: string;
  capital: boolean;
  /** Adds one digit after one of the words. */
  digit: boolean;
}

export function makePhrase({ count, between, capital, digit }: PhraseRules, words: readonly string[]): string {
  const chosen = Array.from({ length: count }, () => pickOne(words)).map((word) => (capital ? word[0].toUpperCase() + word.slice(1) : word));
  if (digit) chosen[randomBelow(count)] += randomBelow(10);
  return chosen.join(between);
}

export const makePin = (length: number) => Array.from({ length }, () => randomBelow(10)).join("");

/** How many equally likely results there are, as a power of two. That is all the strength a random secret has. */
export function passwordBits(rules: PasswordRules): number {
  const pools = poolsOf(rules);
  const size = pools.join("").length;
  if (rules.length < pools.length || !size) return 0;
  // Without the ones that miss a kind (inclusion and exclusion).
  let share = 0;
  for (let mask = 0; mask < 1 << pools.length; mask++) {
    const missing = pools.reduce((sum, pool, i) => sum + (mask & (1 << i) ? pool.length : 0), 0);
    const sign = [...mask.toString(2)].filter((bit) => bit === "1").length % 2 ? -1 : 1;
    share += sign * ((size - missing) / size) ** rules.length;
  }
  return rules.length * Math.log2(size) + Math.log2(share);
}

export const phraseBits = ({ count, digit }: PhraseRules, words: number) => count * Math.log2(words) + (digit ? Math.log2(10 * count) : 0);

/** Guesses per second in two very different situations. */
export const attackers = [
  { name: "Trying it on a website", note: "The site slows down after some wrong tries: about 10 guesses a minute.", speed: 10 / 60 },
  { name: "Stolen list, slow hash", note: "The site stored it well, with bcrypt: about 100,000 guesses a second.", speed: 1e5 },
  { name: "Stolen list, fast hash", note: "The site stored it badly, with plain SHA-256: about 100 billion guesses a second.", speed: 1e11 },
] as const;

const YEAR = 31_557_600;
const BIG: readonly (readonly [number, string])[] = [
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
];

/** On average half of all possible secrets have to be tried. */
export function timeToGuess(bits: number, speed: number): string {
  const seconds = 2 ** (bits - 1) / speed;
  if (seconds < 1) return "less than a second";
  const years = seconds / YEAR;
  if (years < 1000) return spanWords(seconds * 1000, 1);
  if (years > 1e15) return "longer than the universe exists, many times over";
  const [size, name] = BIG.find(([limit]) => years >= limit) ?? [1, ""];
  return `${Math.round(years / size).toLocaleString("en")} ${name ? `${name} ` : ""}years`;
}

export const strengthWord = (bits: number) => (bits < 40 ? "Weak" : bits < 60 ? "Fair" : bits < 80 ? "Strong" : "Very strong");
