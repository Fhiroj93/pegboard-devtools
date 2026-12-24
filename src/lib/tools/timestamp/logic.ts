import { bad, good, type Outcome } from "@/lib/outcome";
import { momentOf } from "@/lib/time/zones";

export interface Moment {
  ms: number;
  /** How the input was understood. */
  how: string;
}

const units = [
  { name: "seconds", factor: 1000, most: 1e11 },
  { name: "milliseconds", factor: 1, most: 1e14 },
  { name: "microseconds", factor: 1e-3, most: 1e17 },
  { name: "nanoseconds", factor: 1e-6, most: 1e20 },
] as const;
export type Unit = (typeof units)[number]["name"];

/** The biggest and smallest moment a browser can show: 275,760 years around 1970. */
const LIMIT = 8.64e15;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Which unit a number has can be seen from its length: today has 10, 13, 16 or 19 digits. */
export function readNumber(text: string, forced?: Unit): Moment | null {
  if (!/^[+-]?\d{1,20}(?:\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  const unit = units.find(({ name, most }) => (forced ? name === forced : Math.abs(value) < most)) ?? units[3];
  return { ms: value * unit.factor, how: `Read as ${unit.name}` };
}

interface Clock {
  hour: number;
  minute: number;
  second: number;
  ms: number;
}

function readClock(text: string): Clock | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?\s*([ap]\.?m\.?)?$/i.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const half = match[5]?.toLowerCase()[0];
  if (half && (hour < 1 || hour > 12)) return null;
  if (half === "p" && hour < 12) hour += 12;
  if (half === "a" && hour === 12) hour = 0;
  const clock = { hour, minute: Number(match[2]), second: Number(match[3] ?? 0), ms: Number(`0.${match[4] ?? 0}`) * 1000 };
  return clock.hour < 24 && clock.minute < 60 && clock.second < 60 ? clock : null;
}

function readDay(text: string): { year: number; month: number; day: number; note?: string } | null {
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
  const words = /^(?:[a-z]{3,9},?\s+)?(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{4})$/i.exec(text);
  const turned = /^(?:[a-z]{3,9},?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(text);
  const [day, name, year] = words ? words.slice(1) : turned ? [turned[2], turned[1], turned[3]] : [];
  if (name) {
    const month = MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
    return month ? { year: Number(year), month, day: Number(day) } : null;
  }
  const numbers = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  if (!numbers) return null;
  const [a, b, y] = numbers.slice(1).map(Number);
  // 13/02 can only be the day first. 02/03 can be both, and most of the world writes the day first.
  return b > 12 ? { year: y, month: a, day: b, note: "month first" } : { year: y, month: b, day: a, note: a > 12 ? undefined : "day first, as most of the world writes it" };
}

const daysIn = (year: number, month: number) => new Date(Date.UTC(year < 100 ? 2000 + year : year, month, 0)).getUTCDate();

/** Reads a number or a date in the usual ways of writing. `zone` counts for dates that do not say their own. */
export function readMoment(text: string, zone: string, unit?: Unit): Outcome<Moment> {
  const input = text.trim().replace(/^["']|["',;]$/g, "").replace(/(?<=\d)[_ ](?=\d{3}(?:\D|$))/g, "");
  const number = readNumber(input, unit);
  if (number) return Math.abs(number.ms) <= LIMIT ? good(number) : bad("This number is too big for a date.", { hint: "Is it a unit smaller than nanoseconds, or not a time at all?" });

  const zoned = /^(.*?\d.*?)\s*(Z|UTC|GMT|IST|(?:UTC|GMT)?[+-]\d{2}:?\d{2}|(?:UTC|GMT)[+-]\d{1,2})(?:\s*\([^)]*\))?$/i.exec(input);
  // "2026-12-24" ends like an offset. An offset only makes sense after a time of day.
  const [, rest, sign] = zoned && (/:/.test(zoned[1]) || /[a-z]/i.test(zoned[2])) ? zoned : ["", input, ""];
  const split = /^(.+?)(?:[T\s,]+(\d{1,2}:.*))?$/i.exec(rest.trim());
  const day = split && readDay(split[1].trim().replace(/,$/, ""));
  const clock = split?.[2] ? readClock(split[2].trim()) : { hour: 0, minute: 0, second: 0, ms: 0 };
  if (!day) return bad("This is not a time we can read.", { hint: "Try 1798099200, 2026-12-24 14:05, 24 Dec 2026, or 2026-12-24T14:05:00Z." });
  if (!clock) return bad("The date is fine, the time of day is not.", { hint: "Write it like 14:05, 14:05:30 or 2:05 pm." });
  if (day.month < 1 || day.month > 12) return bad(`There is no month ${day.month}.`);
  if (day.day < 1 || day.day > daysIn(day.year, day.month)) return bad(`This month has ${daysIn(day.year, day.month)} days, not ${day.day}.`);
  const how = day.note ? `Read with the ${day.note}` : "Read as a date";
  if (sign) {
    const [, plus, hours, minutes] = /([+-])(\d{1,2}):?(\d{2})?$/.exec(sign) ?? [];
    const offset = /^IST$/i.test(sign) ? 330 : plus ? (plus === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes ?? 0)) : 0;
    const utc = momentOf({ ...day, ...clock }, "UTC")!;
    return good({ ms: utc - offset * 60_000 + clock.ms, how });
  }
  const ms = momentOf({ ...day, ...clock }, zone);
  if (ms === null) return bad(`This time never happened in ${zone}.`, { hint: "The clocks were put forward and jumped over it." });
  return good({ ms: ms + clock.ms, how: `${how}, in the zone ${zone}` });
}

/** The week number that calendars in Europe and India print: weeks start on Monday, week 1 has the first Thursday. */
export function isoWeek(year: number, month: number, day: number): { year: number; week: number } {
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return { year: date.getUTCFullYear(), week: Math.ceil(((date.getTime() - start) / 86_400_000 + 1) / 7) };
}

export const dayOfYear = (year: number, month: number, day: number) => (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000;

/** How to get the current timestamp, in the languages people ask about most. */
export const snippets: readonly (readonly [string, string])[] = [
  ["JavaScript", "Math.floor(Date.now() / 1000)"],
  ["Python", "import time; int(time.time())"],
  ["Shell", "date +%s"],
  ["Go", "time.Now().Unix()"],
  ["Java", "Instant.now().getEpochSecond()"],
  ["PHP", "time()"],
  ["PostgreSQL", "extract(epoch from now())::bigint"],
  ["MySQL", "UNIX_TIMESTAMP()"],
];
