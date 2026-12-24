/** The cheat sheet: a click puts the sign into the pattern. */
export const cheats: readonly { title: string; signs: readonly (readonly [string, string])[] }[] = [
  { title: "Signs", signs: [[".", "any character"], ["\\d", "a digit"], ["\\w", "a letter, digit or _"], ["\\s", "a space or line break"], ["[abc]", "a, b or c"], ["[^abc]", "anything else"], ["[a-z]", "from a to z"], ["\\p{L}", "a letter of any language (flag u)"]] },
  { title: "How often", signs: [["*", "never or often"], ["+", "once or more"], ["?", "maybe"], ["{3}", "three times"], ["{2,5}", "two to five times"], ["+?", "as few as possible"]] },
  { title: "Where", signs: [["^", "the start"], ["$", "the end"], ["\\b", "the edge of a word"], ["(?=…)", "followed by"], ["(?!…)", "not followed by"], ["(?<=…)", "after"]] },
  { title: "Groups", signs: [["(…)", "keep it"], ["(?<name>…)", "keep it with a name"], ["(?:…)", "only together"], ["a|b", "a or b"], ["\\1", "the same as group 1"]] },
];

export const flagWords: Readonly<Record<string, string>> = {
  g: "Find all",
  i: "Big and small letters are the same",
  m: "^ and $ work on each line",
  s: "The dot also takes line breaks",
  u: "Full Unicode",
};
