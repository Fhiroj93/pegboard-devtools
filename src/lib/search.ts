import { builtIds, tools, type BuiltId } from "@/lib/tools/registry";

/** Words that say nothing about which tool is meant. */
const FILLER = new Set(["to", "and", "or", "in", "from", "a", "an", "the", "for", "into", "with", "online", "free", "tool", "my"]);

const split = (text: string) => text.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);

const index = builtIds.map((id) => {
  const { name, title, words } = tools[id];
  return { id, name: split(name), title: split(title), words: split(words) };
});

/** All letters of the query appear in the word, in the same order: "yml" finds "yaml". */
function inOrder(query: string, word: string) {
  let at = 0;
  for (const letter of word) if (letter === query[at]) at++;
  return at === query.length;
}

function points(query: string, { name, title, words }: (typeof index)[number]): number {
  if (name.includes(query)) return 12;
  if (name.some((word) => word.startsWith(query))) return 10;
  if (words.includes(query)) return 7;
  if (title.some((word) => word.startsWith(query))) return 6;
  if (words.some((word) => word.startsWith(query))) return 5;
  if (query.length > 2 && [...name, ...title, ...words].some((word) => word.includes(query))) return 3;
  return query.length > 1 && name.some((word) => word[0] === query[0] && inOrder(query, word)) ? 2 : 0;
}

/** Tools that fit every word of the query, best first. */
export function findTools(query: string): BuiltId[] {
  const all = split(query);
  const asked = all.filter((word) => !FILLER.has(word));
  if (!asked.length) return all.length ? [] : [...builtIds];
  return index
    .map((entry) => {
      const each = asked.map((word) => points(word, entry));
      return { id: entry.id, total: each.includes(0) ? 0 : each.reduce((sum, one) => sum + one, 0) - entry.name.length * 0.1 };
    })
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total)
    .map(({ id }) => id);
}
