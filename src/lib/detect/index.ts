import { formatBytes } from "@/lib/words";
import type { Guess } from "./guess";
import { rules } from "./rules";

export type { Guess } from "./guess";

/** More than this does not fit on the board next to each other. */
const MOST = 4;
const START = 12_000;

/** Says what a piece of content is, best guess first. Every tool appears at most once. */
export function detect(content: string, now: Date): Guess[] {
  const text = content.trim();
  if (!text) return [];
  // A line that was cut in half would only confuse the rules.
  const start = text.length > START ? text.slice(0, Math.max(text.lastIndexOf("\n", START), 2000)) : text;
  const clue = { text, start, lines: start.split(/\r?\n/), now: now.getTime() };
  const best = new Map<string, Guess>();
  for (const guess of rules.flatMap((rule) => rule(clue))) {
    const known = best.get(guess.tool);
    if (!known || known.score < guess.score) best.set(guess.tool, guess);
  }
  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  // When something is certain, a wild guess next to it looks silly.
  return ranked.filter(({ score }) => score > ranked[0].score * 0.38).slice(0, MOST);
}

export function detectFile(file: File, text: string): Guess[] {
  const size = formatBytes(file.size);
  if (file.type.startsWith("image/") && file.type !== "image/svg+xml")
    return [
      { tool: "image-data-uri", kind: "image", score: 0.9, reason: `A picture, ${size}. Turn it into text for CSS or HTML.` },
      { tool: "base64", kind: "image", score: 0.5, reason: "Or take plain Base64." },
      { tool: "hash", kind: "image", score: 0.4, reason: "Or check it with a hash." },
    ];
  const found = text ? detect(text, new Date()) : [];
  if (found.length && found[0].score > 0.4) return found;
  return [{ tool: "hash", kind: "text", score: 0.6, reason: `A file, ${size}. Make a hash to check it.` }, { tool: "base64", kind: "text", score: 0.5, reason: "Or turn it into Base64." }, ...found.filter(({ tool }) => tool !== "hash" && tool !== "base64").slice(0, 2)];
}
