/** Clock time in any zone, with nothing but what the browser knows. */

export interface Wall {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const clocks = new Map<string, Intl.DateTimeFormat>();

function clockOf(zone: string) {
  const known = clocks.get(zone);
  if (known) return known;
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", era: "short", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  clocks.set(zone, clock);
  return clock;
}

export function isZone(zone: string): boolean {
  try {
    clockOf(zone);
    return true;
  } catch {
    return false;
  }
}

/** What a clock on the wall shows in this zone. */
export function wallAt(ms: number, zone: string): Wall {
  const parts = Object.fromEntries(clockOf(zone).formatToParts(ms).map(({ type, value }) => [type, value]));
  const year = Number(parts.year);
  return { year: parts.era === "BC" ? 1 - year : year, month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second) };
}

const asUtc = ({ year, month, day, hour, minute, second }: Wall) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second);
  return date.getTime();
};

/** How far the zone is ahead of UTC at this moment, in milliseconds. */
export const offsetAt = (ms: number, zone: string) => asUtc(wallAt(ms, zone)) - Math.floor(ms / 1000) * 1000;

/** The moment when the clocks of this zone show this time. Null when they jump over it in spring. */
export function momentOf(wall: Wall, zone: string): number | null {
  const goal = asUtc(wall);
  const first = goal - offsetAt(goal, zone);
  const guess = goal - offsetAt(first, zone);
  for (const ms of [first, guess]) if (asUtc(wallAt(ms, zone)) === goal) return ms;
  return null;
}

/** +05:30 */
export function offsetWords(ms: number, zone: string): string {
  const minutes = Math.round(offsetAt(ms, zone) / 60_000);
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** Browsers still report some cities by the name they had decades ago. */
const RENAMED: Readonly<Record<string, string>> = {
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "America/Godthab": "America/Nuuk",
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Europe/Kiev": "Europe/Kyiv",
};
export const nameToday = (zone: string) => (zone in RENAMED && isZone(RENAMED[zone]) ? RENAMED[zone] : zone);

export const allZones = (): string[] => [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone").map(nameToday).sort()])];
export const localZone = () => nameToday(Intl.DateTimeFormat().resolvedOptions().timeZone);
export const zoneName = (zone: string) => zone.replace(/^.*\//, "").replaceAll("_", " ");
