/** Cuts a name into its words: HTTPServer_id2 becomes HTTP, Server, id2. */
export const wordsOf = (name: string): string[] => name.normalize("NFC").match(/\p{Lu}+(?=\p{Lu}\p{Ll})|\p{Lu}?[\p{Ll}\p{Lo}\p{M}\d]+|\p{Lu}+\d*|[\p{L}\d]+/gu) ?? [];

export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
export const pascal = (name: string) => wordsOf(name).map((word) => capital(word === word.toUpperCase() && word.length > 1 ? word.toLowerCase() : word)).join("");
export const snake = (name: string) => wordsOf(name).join("_").toLowerCase();
export const camel = (name: string) => {
  const joined = pascal(name);
  return joined.charAt(0).toLowerCase() + joined.slice(1);
};

/** Name for one thing out of a list: items becomes item, categories becomes category. */
export function singular(name: string): string {
  if (/[^aeiou]ies$/i.test(name)) return `${name.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x|z)es$/i.test(name)) return name.slice(0, -2);
  if (/[^sui]s$/i.test(name)) return name.slice(0, -1);
  return `${name}Item`;
}
