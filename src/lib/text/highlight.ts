/** Languages that the code views can colour in. Anything else is shown plain. */
export type Language = "json" | "yaml" | "toml" | "xml" | "css" | "sql" | "typescript" | "python" | "go" | "env" | "text";
type Paint = "" | "name" | "string" | "word" | "soft";
export type Token = readonly [text: string, paint: Paint];

type Rule = readonly [pattern: RegExp, paint: Paint];

const quoted = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/;
const number = /(?<![\w.])-?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\w.])/;
const words = (list: string, flags = "") => new RegExp(`\\b(?:${list.replaceAll(" ", "|")})\\b`, flags);

const rules: Record<Exclude<Language, "text">, readonly Rule[]> = {
  json: [
    [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "name"],
    [/"(?:[^"\\]|\\.)*"/, "string"],
    [words("true false null"), "word"],
    [/[{}[\],:]/, "soft"],
  ],
  yaml: [
    [/(?<=^|\s)#.*/, "soft"],
    [/(?<=^\s*(?:- +)*)(?:"[^"]*"|'[^']*'|[^\s:#"'-][^:#]*|-[^\s:][^:#]*)(?=:(?:\s|$))/, "name"],
    [quoted, "string"],
    [/(?<=^\s*(?:- +)*)-(?=\s)|[:|>[\]{},](?=\s|$)/, "soft"],
    [words("true false null"), "word"],
  ],
  toml: [
    [/(?<=^|\s)#.*/, "soft"],
    [/^\s*\[{1,2}[^\]]*\]{1,2}/, "word"],
    [/^\s*[\w."'-]+(?=\s*=)/, "name"],
    [quoted, "string"],
    [words("true false"), "word"],
  ],
  env: [
    [/^\s*#.*/, "soft"],
    [/^\s*(?:export\s+)?[\w.-]+(?==)/, "name"],
  ],
  xml: [
    [/<!--.*?(?:-->|$)/, "soft"],
    [/<\/?[\w:.-]+|\/?>/, "name"],
    [/(?<=\s)[\w:.@-]+(?==)/, ""],
    [/"[^"]*"|'[^']*'/, "string"],
    [/&[\w#]+;/, "word"],
  ],
  css: [
    [/\/\*.*?(?:\*\/|$)/, "soft"],
    [/@[\w-]+/, "word"],
    [/(?<=^\s*|[;{]\s*)--?[\w-]+(?=\s*:)|(?<=^\s*|[;{]\s*)[a-z-]+(?=\s*:\s)/, "name"],
    [quoted, "string"],
    [/#[\da-f]{3,8}\b|(?<![\w-])-?\d*\.?\d+(?:%|[a-z]+)?/i, "string"],
    [/[{};]/, "soft"],
  ],
  sql: [
    [/--.*|\/\*.*?(?:\*\/|$)/, "soft"],
    [/'(?:[^']|'')*'/, "string"],
    [
      words(
        "select from where and or not in is null as on join left right inner outer full cross natural group order by having limit offset insert into values update set delete create table alter drop index view primary key foreign references unique default constraint case when then else end distinct union all intersect except with recursive between like ilike exists asc desc returning cascade if begin commit rollback window over partition rows range",
        "i",
      ),
      "word",
    ],
    [number, "string"],
  ],
  typescript: [
    [/\/\/.*|\/\*.*?(?:\*\/|$)/, "soft"],
    [/`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/, "string"],
    [words("import export default from const let var function return async await if else for of in new type interface extends readonly string number boolean unknown null undefined true false throw try catch"), "word"],
    [number, "string"],
  ],
  python: [
    [/#.*/, "soft"],
    [quoted, "string"],
    [words("import from class def return if else elif for in while with as pass raise try except None True False str int float bool list dict lambda and or not"), "word"],
    [/@\w+/, "word"],
    [number, "string"],
  ],
  go: [
    [/\/\/.*/, "soft"],
    [/`[^`]*`|"(?:[^"\\]|\\.)*"/, "string"],
    [words("package import func return type struct var const if else for range map nil true false string int int64 float64 bool any interface defer panic err"), "word"],
    [number, "string"],
  ],
};

const ready = new Map<Language, { pattern: RegExp; paints: Paint[] }>();

/** Joins the rules of a language into one pattern, once. */
function patternOf(language: Exclude<Language, "text">) {
  const known = ready.get(language);
  if (known) return known;
  const list = rules[language];
  const flags = list.some(([rule]) => rule.flags.includes("i")) ? "gi" : "g";
  const made = { pattern: new RegExp(list.map(([rule]) => `(${rule.source})`).join("|"), flags), paints: list.map(([, paint]) => paint) };
  ready.set(language, made);
  return made;
}

/** Lines longer than this are shown plain. Colouring them would take longer than reading them. */
const LONGEST = 4000;

/** Splits one line into coloured parts. It only looks at that line, which is enough for reading. */
export function highlight(line: string, language: Language): readonly Token[] {
  if (language === "text" || line.length > LONGEST) return [[line, ""]];
  const { pattern, paints } = patternOf(language);
  const tokens: Token[] = [];
  let from = 0;
  for (const match of line.matchAll(pattern)) {
    if (match.index > from) tokens.push([line.slice(from, match.index), ""]);
    tokens.push([match[0], paints[match.slice(1).findIndex((group) => group !== undefined)]]);
    from = match.index + match[0].length;
  }
  if (from < line.length) tokens.push([line.slice(from), ""]);
  return tokens;
}
