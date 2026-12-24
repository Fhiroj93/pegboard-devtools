import { listWords, plural } from "@/lib/words";

const units = [
  ["year", 31_557_600_000],
  ["month", 2_629_800_000],
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
  ["second", 1000],
] as const;

/** A length of time in the two biggest units that fit: "2 days and 4 hours". Years and months are average ones. */
export function spanWords(ms: number, parts = 2): string {
  const words: string[] = [];
  let rest = Math.abs(ms);
  for (const [name, size] of units) {
    const count = Math.floor(rest / size);
    if (!count) {
      if (words.length) break;
      continue;
    }
    words.push(plural(count, name));
    rest -= count * size;
    if (words.length === parts) break;
  }
  return words.length ? listWords(words) : rest >= 1 ? plural(Math.floor(rest), "millisecond") : "0 seconds";
}

/** "in 3 days" or "2 hours and 5 minutes ago" */
export function fromNow(ms: number, now: number, parts = 1): string {
  const distance = ms - now;
  if (Math.abs(distance) < 1000) return "now";
  return distance > 0 ? `in ${spanWords(distance, parts)}` : `${spanWords(distance, parts)} ago`;
}

const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** "Thursday 24 December 2026, 14:05:09 UTC" */
export function utcWords(ms: number): string {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "outside of what a calendar can show";
  return `${day.format(date).replace(",", "")}, ${date.toISOString().slice(11, 19)} UTC`;
}
