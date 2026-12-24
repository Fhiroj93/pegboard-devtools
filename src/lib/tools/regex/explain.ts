import { plural } from "@/lib/words";

/** One piece of a pattern and what it does, in plain words. */
export interface Step {
  source: string;
  words: string;
  /** How many groups it stands in. */
  depth: number;
}

const signs: Readonly<Record<string, string>> = {
  "\\d": "a digit",
  "\\D": "anything but a digit",
  "\\w": "a letter, digit or _",
  "\\W": "anything but a letter, digit or _",
  "\\s": "a space, tab or line break",
  "\\S": "anything but a space",
  "\\b": "the edge of a word",
  "\\B": "not the edge of a word",
  "\\n": "a line break",
  "\\r": "a carriage return",
  "\\t": "a tab",
  "\\0": "a zero character",
  ".": "any character except a line break",
  "^": "the start",
  $: "the end",
  "|": "or",
};

const openings: readonly (readonly [RegExp, (match: RegExpExecArray, count: number) => string])[] = [
  [/^\(\?:/, () => "a group that is not kept"],
  [/^\(\?=/, () => "only if this comes next (it is not taken)"],
  [/^\(\?!/, () => "only if this does not come next"],
  [/^\(\?<=/, () => "only if this stands before (it is not taken)"],
  [/^\(\?<!/, () => "only if this does not stand before"],
  [/^\(\?<([^>]+)>/, ([, name]) => `keep this as “${name}”`],
  [/^\(/, (_, count) => `keep this as group ${count}`],
];

const how = (sign: string) => {
  const lazy = sign.endsWith("?") && sign.length > 1;
  const body = lazy ? sign.slice(0, -1) : sign;
  const [, low, comma, high] = /^\{(\d+)(,)?(\d*)\}$/.exec(body) ?? [];
  const words = body === "*" ? "any number of times, also never" : body === "+" ? "once or more" : body === "?" ? "maybe" : !comma ? (low === "1" ? "once" : `exactly ${low} times`) : high ? `${low} to ${high} times` : `${low} times or more`;
  return `${words}${lazy ? ", as few as possible" : ""}`;
};

/** The inside of [...] in words. */
function setWords(body: string): string {
  const negative = body.startsWith("^");
  const parts: string[] = [];
  const letters: string[] = [];
  for (const [part] of body.slice(negative ? 1 : 0).matchAll(/\\[pP]\{[^}]+\}|\\u\{[\da-f]+\}|\\u[\da-f]{4}|\\x[\da-f]{2}|(?:\\.|[^\\])-(?:\\.|[^\]\\])|\\.|./gisu)) {
    if (part.length >= 3 && part.includes("-") && !part.startsWith("\\p")) parts.push(`${part[0]} to ${part.slice(part.indexOf("-", 1) + 1)}`);
    else if (signs[part]) parts.push(signs[part].replace(/^an? /, ""));
    else letters.push(part.replace(/^\\(?=[^a-z\d])/i, "").replace(" ", "space"));
  }
  if (letters.length) parts.push(letters.join(" "));
  return `${negative ? "any character except" : "one of"}: ${parts.join(", ")}`;
}

const TOKEN = /\\(?:u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|[pP]\{[^}]+\}|k<[^>]+>|c[a-z]|\d+|.)|\[(?:\\.|[^\]\\])*\]|\((?:\?(?:[:=!]|<[=!]|<[^>]+>))?|\)|[*+?]\??|\{\d+(?:,\d*)?\}\??|[.^$|]|[^\\[\](){}*+?.^$|]+|./gisu;

/** Takes a valid pattern apart. Letters that stand together stay together: "chai" is one step, not four. */
export function explainPattern(pattern: string, flags: string): Step[] {
  const steps: Step[] = [];
  let depth = 0;
  let groups = 0;
  const add = (source: string, words: string) => steps.push({ source, words, depth });
  const many = flags.includes("m");
  for (const [part] of pattern.matchAll(TOKEN)) {
    if (part[0] === "(") {
      if (!/^\(\?(?:[:=!]|<[=!])/.test(part)) groups++;
      const [rule, words] = openings.find(([pattern]) => pattern.test(part))!;
      add(part, words(rule.exec(part)!, groups));
      depth++;
    } else if (part === ")") {
      depth = Math.max(0, depth - 1);
      add(part, "end of the group");
    } else if (/^(?:[*+?]\??|\{\d+(?:,\d*)?\}\??)$/.test(part)) {
      const last = steps[steps.length - 1];
      // In "chai+" the plus belongs to the last letter only.
      if (last && /^“.{2,}”$/su.test(last.words)) {
        const letters = [...last.source];
        const final = letters.pop()!;
        last.source = letters.join("");
        last.words = `“${last.source}”`;
        add(final + part, `“${final}” ${how(part)}`);
      } else if (last) {
        last.source += part;
        last.words = last.source === `)${part}` ? `end of the group, all of it ${how(part)}` : `${last.words}, ${how(part)}`;
      }
    } else if (part[0] === "[") add(part, setWords(part.slice(1, -1)));
    else if (part === "^" || part === "$") add(part, `${signs[part]} of ${many ? "a line" : "the text"}`);
    else if (part === "." && flags.includes("s")) add(part, "any character");
    else if (signs[part]) add(part, signs[part]);
    else if (/^\\[1-9]/.test(part)) add(part, `the same text as group ${part.slice(1)}`);
    else if (/^\\k</.test(part)) add(part, `the same text as “${part.slice(3, -1)}”`);
    else if (/^\\p/i.test(part)) add(part, `${part[1] === "P" ? "anything but" : "a character of the kind"} ${part.slice(3, -1)}`);
    else if (/^\\(?:u|x)/.test(part)) add(part, `the character ${String.fromCodePoint(parseInt(part.replace(/^\\[ux]\{?|\}$/g, ""), 16))}`);
    else add(part, `“${part.replace(/^\\(?=.$)/s, "")}”`);
  }
  return steps;
}

/** The message of the browser in better words. */
export function troubleOf(pattern: string, flags: string): { message: string; hint?: string } | null {
  try {
    new RegExp(pattern, flags);
    return null;
  } catch (error) {
    const text = (error as Error).message;
    const count = (sign: string) => [...pattern.replace(/\\.|\[(?:\\.|[^\]\\])*\]/gs, "")].filter((letter) => letter === sign).length;
    if (/group|parenthes/i.test(text) && /unterminated|unmatched|missing/i.test(text)) return { message: count("(") > count(")") ? `${plural(count("(") - count(")"), "bracket is", "brackets are")} still open.` : "There is a ) without its (.", hint: "To find a real bracket, write \\( or \\)." };
    if (/character class|bracket/i.test(text) && !/range/i.test(text)) return { message: "A [ is still open.", hint: "Close it with ], or write \\[ to find a real one." };
    if (/nothing to repeat/i.test(text)) return { message: "There is nothing in front of *, + or ? that could be repeated.", hint: "To find the sign itself, write \\*, \\+ or \\?." };
    if (/range out of order/i.test(text)) return { message: "A range runs backwards, for example [z-a].", hint: "The smaller sign comes first. A real minus stands at the end: [a-z-]." };
    if (/invalid escape|escape/i.test(text)) return { message: "With the flag u or v, a \\ only stands before signs that need it.", hint: "Remove the \\ or switch the flag off." };
    if (/\\ at end/i.test(text)) return { message: "The pattern ends with a single \\.", hint: "Write \\\\ to find a real one." };
    if (/numbers out of order/i.test(text)) return { message: "In {a,b} the first number has to be the smaller one." };
    if (/flags/i.test(text)) return { message: "These flags do not work together.", hint: "u and v cannot be used at the same time." };
    return { message: text.replace(/^Invalid regular expression: (?:\/.*\/\w*: )?/s, "") };
  }
}
