import { bad, good, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { momentOf, wallAt } from "@/lib/time/zones";
import { listWords, plural } from "@/lib/words";

export const fields = [
  { id: "minute", name: "Minute", min: 0, max: 59 },
  { id: "hour", name: "Hour", min: 0, max: 23 },
  { id: "day", name: "Day of the month", min: 1, max: 31 },
  { id: "month", name: "Month", min: 1, max: 12 },
  { id: "weekday", name: "Weekday", min: 0, max: 6 },
] as const;

export const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The allowed values of the five fields, in order. */
export interface Schedule {
  sets: readonly (readonly number[])[];
  /** True for fields that start with a star. Cron treats days differently then. */
  stars: readonly boolean[];
  source: readonly string[];
}

const nicknames: Readonly<Record<string, string>> = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" };

function numberOf(text: string, field: number): number | null {
  if (/^\d+$/.test(text)) return Number(text);
  const names = field === 3 ? monthNames : field === 4 ? dayNames : [];
  const at = text.length === 3 ? names.findIndex((name) => name.slice(0, 3).toLowerCase() === text.toLowerCase()) : -1;
  return at < 0 ? null : at + (field === 3 ? 1 : 0);
}

function readField(source: string, index: number): Outcome<number[]> {
  const { name, min, max } = fields[index];
  // Sunday is 0, and 7 as well.
  const top = index === 4 ? 7 : max;
  const wrong = (text: string, hint?: string) => bad<number[]>(`${name}: ${text}`, { hint: hint ?? `It takes ${min} to ${max}, lists like 1,3 and ranges like 1-5.` });
  const values = new Set<number>();
  for (const part of source.split(",")) {
    const [range, step, more] = part.split("/");
    if (!range || more !== undefined || step === "") return wrong(`“${source}” is not complete.`);
    if (/^(?:L|LW|\?)$|^\d+[LW]$|#/i.test(range)) return wrong(`“${range}” is only known by Quartz and some cloud services, not by normal cron.`, "L means last, W the nearest weekday, # the n-th weekday, ? means any.");
    const [from, to] = range === "*" ? [min, max] : range.split("-").map((text) => numberOf(text, index));
    if (from === null || to === null || range.split("-").length > 2) return wrong(`“${range}” is not a value.`);
    const size = step === undefined ? 1 : Number(step);
    if (!/^\d+$/.test(step ?? "1") || size === 0) return wrong(`the step “/${step}” has to be a number from 1.`);
    const last = to ?? (step === undefined ? from : max);
    if (from < min || from > top || last > top) return wrong(`${from < min || from > top ? from : last} does not exist.`);
    if (last < from) return wrong(`the range ${range} runs backwards.`, `Write two ranges: ${from}-${max},${min}-${last}.`);
    for (let value = from; value <= last; value += size) values.add(index === 4 ? value % 7 : value);
  }
  return good([...values].sort((a, b) => a - b));
}

export function readCron(text: string): Outcome<Schedule> {
  // People paste whole lines of a crontab or of a YAML file.
  const clean = text.trim().replace(/^-?\s*(?:cron|schedule)\s*:\s*/i, "").replace(/^["'`]|["'`]$/g, "").trim();
  if (/^@reboot\b/i.test(clean)) return bad("@reboot runs once when the computer starts.", { hint: "It has no times, so there is nothing to draw." });
  const words = (nicknames[clean.toLowerCase().split(/\s/)[0]] ?? clean).split(/\s+/);
  if (words.length < 5) return bad(`There are ${words.length} fields, cron needs 5.`, { hint: "Minute, hour, day of the month, month, weekday. A star means every." });
  if ((words.length === 6 || words.length === 7) && words.every((word) => /^[\d*/,?LW#-]+$|^[a-z]{3}(?:[-,][a-z]{3})*$/i.test(word)))
    return bad(`There are ${words.length} fields. Normal cron has 5.`, { hint: `Spring and Quartz put the seconds first. Without them it is: ${words.slice(1, 6).join(" ").replaceAll("?", "*")}` });
  const source = words.slice(0, 5);
  const sets: number[][] = [];
  for (const [i, part] of source.entries()) {
    const read = readField(part, i);
    if (read.trouble) return { trouble: read.trouble };
    sets.push(read.value);
  }
  return good({ sets, stars: source.map((part) => part.startsWith("*")), source });
}

/** The shortest way to write these values: a star, a step, ranges, or a list. */
export function writeField(values: readonly number[], index: number): string {
  const { min, max } = fields[index];
  const all = max - min + 1;
  if (!values.length || values.length === all) return "*";
  const step = values[1] - values[0];
  if (values.length > 2 && values[0] === min && values.every((value, i) => value === min + i * step) && values[values.length - 1] + step > max && step > 1) return `*/${step}`;
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) {
    let end = i;
    while (values[end + 1] === values[end] + 1) end++;
    parts.push(end - i >= 2 ? `${values[i]}-${values[end]}` : values.slice(i, end + 1).join(","));
    i = end;
  }
  return parts.join(",");
}

/** Cron fits a day when both day fields fit. If neither is a star, one of them is enough. */
const fits = ({ sets, stars }: Schedule, day: number, weekday: number) => {
  const inMonth = sets[2].includes(day);
  const inWeek = sets[4].includes(weekday);
  return stars[2] || stars[4] ? inMonth && inWeek : inMonth || inWeek;
};

/** Looks this far ahead. The 29th of February can be eight years away. */
const DAYS = 366 * 9;

export function nextRuns(schedule: Schedule, from: number, zone: string, count = 10): number[] {
  const runs: number[] = [];
  const start = wallAt(from, zone);
  const date = new Date(Date.UTC(start.year, start.month - 1, start.day));
  for (let i = 0; i < DAYS && runs.length < count; i++, date.setUTCDate(date.getUTCDate() + 1)) {
    const [year, month, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    if (!schedule.sets[3].includes(month) || !fits(schedule, day, date.getUTCDay())) continue;
    for (const hour of schedule.sets[1]) {
      for (const minute of schedule.sets[0]) {
        if (runs.length >= count) break;
        // Null when the clocks jump over this time in spring.
        const ms = momentOf({ year, month, day, hour, minute, second: 0 }, zone);
        if (ms !== null && ms > from) runs.push(ms);
      }
    }
  }
  return runs;
}

const two = (value: number) => String(value).padStart(2, "0");
const stepOf = (source: string) => Number(/^\*\/(\d+)$/.exec(source)?.[1] ?? 0);

function spans(values: readonly number[], name: (value: number) => string): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) {
    let end = i;
    while (values[end + 1] === values[end] + 1) end++;
    if (end - i >= 2) parts.push(`${name(values[i])} to ${name(values[end])}`);
    else for (let at = i; at <= end; at++) parts.push(name(values[at]));
    i = end;
  }
  return listWords(parts);
}

function timeWords({ sets: [minutes, hours], source }: Schedule): string {
  const everyHour = hours.length === 24;
  if (minutes.length * hours.length <= 6) return `At ${listWords(hours.flatMap((hour) => minutes.map((minute) => `${two(hour)}:${two(minute)}`)))}`;
  const hourPart = everyHour ? "" : stepOf(source[1]) ? ` of every ${stepOf(source[1])}${stepOf(source[1]) === 2 ? "nd" : stepOf(source[1]) === 3 ? "rd" : "th"} hour` : ` from ${spans(hours, (hour) => `${two(hour)}:00`).replaceAll(":00 to ", " to ").replace(/ to (\d\d):00/g, " to $1")} o’clock`;
  if (minutes.length === 60) return `Every minute${hourPart}`;
  if (stepOf(source[0])) return `Every ${stepOf(source[0])} minutes${hourPart}`;
  if (minutes.length === 1 && everyHour) return minutes[0] === 0 ? "Every hour, on the hour" : `Every hour, ${plural(minutes[0], "minute")} past`;
  if (minutes.length === 1 && stepOf(source[1])) return `Every ${stepOf(source[1])} hours, at minute ${minutes[0]}`;
  return `At minute ${spans(minutes, String)}${hourPart || " of every hour"}`;
}

/** "At 09:30 on Monday to Friday." */
export function describe(schedule: Schedule): string {
  const { sets, stars } = schedule;
  const days = sets[2].length < 31 || !stars[2] ? `on day ${spans(sets[2], String)} of the month` : "";
  const week = sets[4].length < 7 ? `on ${spans(sets[4], (day) => dayNames[day])}` : "";
  const months = sets[3].length < 12 ? `in ${spans(sets[3], (month) => monthNames[month - 1])}` : "";
  const day = days && week ? `${days} ${stars[2] || stars[4] ? "if it is" : "and also"} ${week}` : days || week || (sets[0].length * sets[1].length <= 6 ? "every day" : "");
  return `${[timeWords(schedule), day, months].filter(Boolean).join(" ")}.`;
}

export function remarksAbout({ sets, stars, source }: Schedule): Remark[] {
  const remarks: Remark[] = [];
  const say = (text: string) => remarks.push({ text });
  if (!stars[2] && !stars[4]) say("Both a day of the month and a weekday are set. Cron then runs when either of them fits, not only when both do.");
  const longest = (month: number) => new Date(Date.UTC(2028, month, 0)).getUTCDate();
  if (stars[4] && sets[3].every((month) => sets[2][0] > longest(month))) say("This date does not exist, so the job never runs.");
  else if (sets[2][0] > 28 && sets[3].some((month) => sets[2][0] > longest(month) || month === 2)) say(`Months without a day ${sets[2][0]} are skipped.`);
  for (const i of [0, 1]) {
    const step = stepOf(source[i]);
    const size = i === 0 ? 60 : 24;
    if (step && size % step) say(`*/${step} starts again at 0 in every ${i === 0 ? "hour" : "day"}, so the last gap is only ${size - sets[i][sets[i].length - 1]} ${i === 0 ? "minutes" : "hours"}.`);
  }
  if (sets[0].length === 60 && sets[1].length < 24 && sets[1].length === 1) say("The star in front means every minute of that hour, 60 runs. For one run, put a 0 there.");
  return remarks;
}

/** Runs on a normal day that fits. */
export const runsPerDay = ({ sets }: Schedule) => sets[0].length * sets[1].length;
