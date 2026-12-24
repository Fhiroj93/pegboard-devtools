/** What the worker does. A pattern can run for hours, so it never runs on the page itself. */
export interface RegexQuestion {
  pattern: string;
  flags: string;
  text: string;
  /** Null when nothing is replaced. */
  replacement: string | null;
}

export interface Match {
  start: number;
  end: number;
  /** Value and place of each group. Null when the group took no part. */
  groups: ({ name: string | null; text: string; start: number; end: number } | null)[];
}

export interface RegexAnswer {
  matches: Match[];
  /** True when there were more than we show. */
  more: boolean;
  replaced: string | null;
}

export const MOST = 2000;

export function runRegex({ pattern, flags, text, replacement }: RegexQuestion): RegexAnswer {
  const all = flags.includes("g");
  const found = new RegExp(pattern, `${flags.replace(/[gd]/g, "")}gd`);
  const names = Object.entries(found.exec("")?.groups ?? {}).map(([name]) => name);
  found.lastIndex = 0;
  const matches: Match[] = [];
  let more = false;
  for (const match of text.matchAll(found)) {
    if (matches.length === MOST) {
      more = true;
      break;
    }
    const places = match.indices!;
    const nameAt = new Map(Object.entries(places.groups ?? {}).map(([name, place]) => [place?.join(), name]));
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      groups: match.slice(1).map((value, i) => {
        const place = places[i + 1];
        return place ? { name: nameAt.get(place.join()) ?? names[i] ?? null, text: value, start: place[0], end: place[1] } : null;
      }),
    });
    if (!all) break;
  }
  return { matches, more, replaced: replacement === null ? null : text.replace(new RegExp(pattern, flags.replace("d", "")), replacement) };
}
