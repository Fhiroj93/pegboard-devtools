import { nearestName, readColour } from "@/lib/colour/colour";
import { scan } from "@/lib/json/scan";
import { sniffDelimiter } from "@/lib/text/csv";
import { wordsOf } from "@/lib/text/names";
import { fromNow, utcWords } from "@/lib/time/words";
import { guessBase64, workBase64 } from "@/lib/tools/base64/logic";
import { readMode, toOctal } from "@/lib/tools/chmod/logic";
import { describe, readCron } from "@/lib/tools/cron/logic";
import { readId } from "@/lib/tools/ids/logic";
import { readToken, spanOf } from "@/lib/tools/jwt/logic";
import { readMoment, readNumber } from "@/lib/tools/timestamp/logic";
import { asAddress, looksLikeUrl, readQuery, splitUrl } from "@/lib/tools/url/logic";
import { trackerNote } from "@/lib/tools/url/trackers";
import { plural } from "@/lib/words";
import type { Guess } from "./guess";

export interface Clue {
  /** The whole content without spaces around it. */
  text: string;
  /** The first part of it. Most rules only need that, so big content stays quick. */
  start: string;
  lines: readonly string[];
  now: number;
}

/** Looks at the content and returns what it may be, or nothing. Rules do not know each other: the score decides. */
type Rule = (clue: Clue) => Guess[];

const one = (text: string) => !/\s/.test(text);
/** Bigger documents are not read as a whole here. The tool does that, in a worker. */
const BIG = 400_000;

const jwt: Rule = ({ text, now }) => {
  if (!/^(?:authorization:\s*)?(?:bearer\s+)?["']?ey[\w-]+={0,2}\.ey[\w-]+={0,2}\.[\w-]*/i.test(text)) return [];
  const { value } = readToken(text);
  if (!value) return [{ tool: "jwt", kind: "jwt", score: 0.9, reason: "Looks like a JWT, but it is damaged." }];
  const { phase, end } = spanOf(value.payload, now);
  const when = end === null ? "It never expires." : phase === "over" ? `It ran out ${fromNow(end, now)}.` : `It expires ${fromNow(end, now)}.`;
  return [
    { tool: "jwt", kind: "jwt", score: 1, reason: `A JWT. ${when}` },
    { tool: "base64", kind: "base64", score: 0.4, reason: "Its parts are Base64." },
  ];
};

const curl: Rule = ({ start }) => {
  if (!/^\$?\s*curl(?:\.exe)?\s/.test(start)) return [];
  const host = /https?:\/\/([^/'"\s?]+)/.exec(start)?.[1];
  return [{ tool: "curl", kind: "curl", score: 1, reason: host ? `A request to ${host}. Turn it into code.` : "A cURL command. Turn it into code." }];
};

const json: Rule = ({ text, start }) => {
  if (!/^[[{]/.test(start) || (start[0] === "[" && /^\[[\w.\- "]+\]\s*\n/.test(start))) return [];
  if (text.length > BIG) return [{ tool: "json", kind: "json", score: 0.95, reason: "A big JSON document." }, { tool: "json-csv", kind: "json", score: 0.4, reason: "Or make a table of it." }];
  const { value, trouble } = scan(text);
  if (!value) {
    if (!/["':]/.test(start) || /^\{%|^\{\{/.test(start)) return [];
    return [{ tool: "json", kind: "json", score: 0.85, reason: `JSON that breaks in line ${trouble?.line ?? 1}.` }];
  }
  const size = value.size[0];
  const isList = value.kind[0] === 1;
  const table = isList && size > 1 && value.kind[1] === 0;
  const words = value.roots > 1 ? `${plural(value.roots, "JSON document")}, one per line` : isList ? `Valid JSON, a list of ${plural(size, "thing")}` : `Valid JSON, an object with ${plural(size, "key")}`;
  return [
    { tool: "json", kind: "json", score: 0.95, reason: `${words}.` },
    { tool: "json-to-types", kind: "json", score: table ? 0.5 : 0.6, reason: "Or make types from it." },
    { tool: "json-csv", kind: "json", score: table ? 0.6 : 0.4, reason: "Or make a table of it." },
    { tool: "json-yaml", kind: "json", score: 0.45, reason: "Or turn it into YAML." },
  ];
};

const markup: Rule = ({ start, text }) => {
  if (/^data:[\w/+.-]*[;,]/i.test(start)) return [{ tool: "image-data-uri", kind: "data-uri", score: 1, reason: /^data:image/i.test(start) ? "A picture inside a data URI." : "A data URI. See what is inside." }, { tool: "base64", kind: "data-uri", score: 0.4, reason: "Or decode only the Base64." }];
  if (!/^\s*</.test(start)) return [];
  if (/^(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>]*>\s*)*<svg[\s>]/i.test(start))
    return [
      { tool: "svg-jsx", kind: "svg", score: 0.95, reason: "An SVG. Make a React component from it." },
      { tool: "image-data-uri", kind: "svg", score: 0.6, reason: "Or a picture for your CSS." },
      { tool: "xml", kind: "svg", score: 0.5, reason: "Or tidy up its code." },
    ];
  const isHtml = /^(?:<!doctype html|<html)/i.test(start) || /<(?:div|span|p|a|ul|ol|li|table|h[1-6]|img|br|body|head|section|main|form|input|button|script|style)\b/i.test(start);
  if (/^<\?xml/i.test(start) || (!isHtml && /^<([\w:.-]+)[\s\S]*<\/\1>\s*$/.test(text.length > BIG ? "" : text)))
    return [{ tool: "xml", kind: "xml", score: 0.9, reason: /<rss|<feed/i.test(start) ? "A feed in XML." : "XML. Tidy it up and check its tags." }, { tool: "json-xml", kind: "xml", score: 0.6, reason: "Or turn it into JSON." }];
  return isHtml ? [{ tool: "html-css", kind: "html", score: 0.9, reason: "HTML. Tidy it up or make it small." }, { tool: "html-entities", kind: "html", score: 0.4, reason: "Or make it safe to show as text." }] : [];
};

const address: Rule = ({ text, start }) => {
  if (text.length > 20_000 || !looksLikeUrl(text)) {
    const signs = start.match(/%[\da-f]{2}/gi)?.length ?? 0;
    return signs > 1 && one(start) ? [{ tool: "url", kind: "percent-encoded", score: 0.8, reason: "Percent-encoded text." }] : [];
  }
  const params = readQuery(splitUrl(asAddress(text)).query);
  const trackers = params.filter(({ name }) => trackerNote(name)).length;
  const words = params.length ? `with ${plural(params.length, "parameter")}${trackers ? `, ${trackers} of them only for tracking` : ""}` : "without parameters";
  return [
    { tool: "url", kind: "url", score: /^[a-z]+:\/\//i.test(text) || params.length ? 0.95 : 0.7, reason: `An address ${words}.` },
    { tool: "qr", kind: "url", score: 0.55, reason: "Or make a QR code from it." },
  ];
};

const cron: Rule = ({ text }) => {
  if (text.includes("\n") || text.length > 100) return [];
  const { value } = readCron(text);
  if (!value) return [];
  // Five plain numbers may be anything.
  const sure = /[*/@]|[a-z]{3}/i.test(text);
  return [{ tool: "cron", kind: "cron", score: sure ? 0.95 : 0.35, reason: `A schedule. ${describe(value)}` }];
};

const time: Rule = ({ text, now }) => {
  if (text.length > 60 || text.includes("\n")) return [];
  if (/^-?\d{10}(?:\d{3}|\d{6}|\d{9})?(?:\.\d+)?$/.test(text)) {
    const { ms } = readNumber(text)!;
    const near = Math.abs(ms - now) < 40 * 31_557_600_000;
    return [
      { tool: "timestamp", kind: "timestamp", score: near ? 0.92 : 0.5, reason: `${utcWords(ms).replace(/,.*/, "")}, ${fromNow(ms, now)}.` },
      { tool: "number-bases", kind: "number", score: 0.45, reason: "Or see its bits." },
    ];
  }
  if (!/\d/.test(text) || !/[-/:. a-z]/i.test(text)) return [];
  const { value } = /^\d+$/.test(text) ? { value: undefined } : readMoment(text, "UTC");
  return value ? [{ tool: "timestamp", kind: "date", score: 0.88, reason: `A date, ${fromNow(value.ms, now)}.` }] : [];
};

const numbers: Rule = ({ text }) => {
  if (/^0x[\da-f]+$|^0b[01]+$|^0o[0-7]+$/i.test(text)) return [{ tool: "number-bases", kind: "number", score: 0.9, reason: `A number in ${text[1].toLowerCase() === "x" ? "hex" : text[1].toLowerCase() === "b" ? "binary" : "octal"}.` }];
  if (/^[01]{8}(?:[\s,]+[01]{8})*$/.test(text)) return [{ tool: "number-bases", kind: "binary", score: 0.7, reason: "Bits. See the number they make." }];
  if (/^-?\d{1,60}$/.test(text)) return [{ tool: "number-bases", kind: "number", score: 0.4, reason: "A number. See it in hex and binary." }];
  return [];
};

const colour: Rule = ({ text }) => {
  const found = text.length < 60 ? readColour(text) : null;
  if (!found) return [];
  const sure = /^#|\(|^[\w-]+\s*:/.test(text) || /^[a-z]{3,}$/i.test(text);
  const { name, exact } = nearestName(found);
  return [{ tool: "colour", kind: "colour", score: sure ? 0.95 : /[a-f]/i.test(text) && text.length === 6 ? 0.45 : 0.1, reason: exact ? `The colour ${name}.` : `A colour close to ${name}.` }];
};

const HASHES: Readonly<Record<number, string>> = { 32: "MD5 sum", 40: "SHA-1 sum or a Git commit", 64: "SHA-256 sum", 96: "SHA-384 sum", 128: "SHA-512 sum" };

const ids: Rule = ({ text, now }) => {
  if (!one(text) || text.length > 130) return [];
  if (/^[\da-f]+$/i.test(text) && HASHES[text.length] && !/^\d+$/.test(text)) return [{ tool: "hash", kind: "hash", score: 0.85, reason: `As long as an ${HASHES[text.length]}.`.replace("an MD5", "an MD5").replace("an SHA", "a SHA") }, ...(text.length === 32 ? [{ tool: "ids", kind: "id", score: 0.5, reason: "Or a UUID without its dashes." } as const] : [])];
  const { value } = readId(text);
  if (!value) return [];
  const score = value.name === "Snowflake" ? 0.6 : value.name.startsWith("Probably") ? (/\d/.test(text) && /[A-Z]/.test(text) && /[a-z]/.test(text) ? 0.55 : 0.1) : 0.96;
  return [{ tool: "ids", kind: "id", score, reason: `${value.name}${value.ms === null ? "" : `, made ${fromNow(value.ms, now)}`}.` }];
};

const mode: Rule = ({ text }) => {
  if (text.length > 300 || text.includes("\n")) return [];
  const sure = /^(?:sudo\s+)?chmod\s|^[-dl]?(?:[r-][w-][xsS-]){2}[r-][w-][xtT-]/.test(text);
  if (!sure && !/^0?[0-7]{3}$/.test(text)) return [];
  const { value } = readMode(text);
  return value === undefined ? [] : [{ tool: "chmod", kind: "file-mode", score: sure ? 0.96 : 0.5, reason: `A file mode, ${toOctal(value)}.` }];
};

const base64: Rule = ({ start }) => {
  if (start.length < 8 || guessBase64(start) !== "decode") return [];
  const whole = start.replace(/\s/g, "");
  const { output, kind, bytes } = workBase64({ text: whole.slice(0, whole.length > 4000 ? 4000 : undefined), mode: "decode", urlSafe: false, wrap: false, each: false });
  if (!output) return [];
  const inside = kind ? `a ${kind.name}` : bytes ? "bytes" : /^\s*[[{]/.test(output) ? "JSON" : `“${output.slice(0, 24).replace(/\s+/g, " ")}${output.length > 24 ? "…" : ""}”`;
  return [{ tool: "base64", kind: "base64", score: /^[a-z]+$/i.test(whole) ? 0.5 : 0.86, reason: `Base64. Inside is ${inside}.` }];
};

const code: Rule = ({ start }) => {
  const table = /\b(?:from|into|update|table)\s+["`[]?([\w.]+)/i.exec(start)?.[1];
  if (/^(?:--.*\n\s*)*(?:select\s[\s\S]+?\sfrom\s|insert\s+into\s|update\s+\S+\s+set\s|delete\s+from\s|create\s+(?:or\s+replace\s+|unique\s+|temp(?:orary)?\s+)?(?:table|index|view)\s|alter\s+table\s|with\s+(?:recursive\s+)?\w+(?:\s*\([^)]*\))?\s+as\s*\()/i.test(start)) return [{ tool: "sql", kind: "sql", score: 0.93, reason: table ? `SQL for the table ${table}.` : "An SQL query." }];
  if (/^(?:@[\w-]+[^{;]*[{;]|[.#:*\w[][^{}<>;]*\{\s*(?:[\w-]+\s*:|\/\*|\}))/.test(start) && /[\w-]+\s*:\s*[^{};]+[;}]/.test(start)) return [{ tool: "html-css", kind: "css", score: 0.82, reason: "CSS. Tidy it up or make it small." }];
  const slashed = /^\/((?:[^/\\\n]|\\.|\[[^\]\n]*\])+)\/[dgimsuvy]*$/.exec(start);
  if ((slashed && /[\\[\](){}*+?|^$]/.test(slashed[1])) || (!start.includes("\n") && start.length < 400 && /\\[dwsb]|\(\?[:=!<]|\[\^?[\w]-[\w]|^\^.*\$$/.test(start) && /[+*?{)\]$]/.test(start))) return [{ tool: "regex", kind: "regex", score: 0.86, reason: "A pattern. Read in plain words what it finds." }];
  return [];
};

const config: Rule = ({ lines, start }) => {
  const real = lines.map((line) => line.trimEnd()).filter((line) => line.trim() && !/^\s*#/.test(line));
  if (real.length < 2) return [];
  const share = (pattern: RegExp) => real.filter((line) => pattern.test(line)).length / real.length;
  if (/^\s*\[{1,2}[\w."-]+\]{1,2}\s*(?:#.*)?$/m.test(start) && share(/^\s*[\w."-]+\s*=\s*\S|^\s*\[|^\s*[\]"'\w]/) > 0.9 && /^\s*[\w."-]+\s*=/m.test(start)) return [{ tool: "json-toml", kind: "toml", score: 0.88, reason: "TOML. Check it or turn it into JSON." }];
  if (share(/^(?:export\s+)?[A-Z][A-Z\d_]*=/) > 0.8) return [{ tool: "compare", kind: "env", score: 0.6, reason: "A .env file. Compare it with another one." }, { tool: "lines", kind: "text", score: 0.4, reason: "Or sort its lines." }];
  const keys = share(/^\s*(?:-\s+)*(?:"[^"]+"|'[^']+'|[\w./$-]+)\s*:(?:\s|$)/);
  if ((keys > 0.55 && share(/^\s*(?:-\s|[\w"'./$-]+\s*:|[|>]|\s{2,}\S)/) > 0.85) || (/^---\s*\n/.test(start) && keys > 0.4)) return [{ tool: "json-yaml", kind: "yaml", score: 0.84, reason: "YAML. Check it or turn it into JSON." }];
  return [];
};

const table: Rule = ({ start, lines }) => {
  const found = lines.length > 1 ? sniffDelimiter(start) : null;
  if (!found || found.columns < 2 || !found.steady) return [];
  // Sentences have commas too, but then a space nearly always follows.
  const prose = found.delimiter === "," && lines.filter((line) => /, \w/.test(line)).length > lines.length / 2 && !/"/.test(start);
  return [{ tool: "json-csv", kind: "csv", score: prose ? 0.3 : 0.83, reason: `A table with ${plural(found.columns, "column")}.` }];
};

const markdown: Rule = ({ start }) => {
  const signs = [/^#{1,6} \S/m, /\*\*[^*\n]+\*\*/, /\[[^\]\n]+\]\([^)\s]+\)/, /^```/m, /^\s*[-*] \S.*\n\s*[-*] \S/m, /^> /m, /^\|.+\|\s*\n\|[\s:|-]+\|/m, /(?<!`)`[^`\n]+`/].filter((sign) => sign.test(start)).length;
  return signs > 1 || /^#{1,3} \S.*\n\s*\n/.test(start) ? [{ tool: "markdown", kind: "markdown", score: Math.min(0.88, 0.62 + signs * 0.08), reason: "Markdown. See it as a page." }] : [];
};

const words: Rule = ({ text, start, lines }) => {
  const list: Guess[] = [];
  const entities = start.match(/&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]{1,30});/gi)?.length ?? 0;
  if (entities) list.push({ tool: "html-entities", kind: "html-entities", score: 0.7, reason: `Text with ${plural(entities, "HTML entity", "HTML entities")}.` });
  if (one(text) && text.length < 80 && /^[A-Za-z_$][\w$-]*$/.test(text) && wordsOf(text).length > 1) list.push({ tool: "case", kind: "text", score: 0.62, reason: `A name with ${wordsOf(text).length} words. Write it another way.` });
  if (lines.length > 1) {
    list.push({ tool: "lines", kind: "text", score: 0.36, reason: `${plural(lines.length, "line")} of text. Sort and clean them.` }, { tool: "compare", kind: "text", score: 0.32, reason: "Or compare it with another text." }, { tool: "hash", kind: "text", score: 0.15, reason: "Or make a hash of it." });
  } else {
    list.push({ tool: "case", kind: "text", score: 0.34, reason: `Plain text, ${plural(text.split(/\s+/).length, "word")}. Change its case.` }, { tool: "base64", kind: "text", score: 0.22, reason: "Or turn it into Base64." }, { tool: "hash", kind: "text", score: 0.2, reason: "Or make a hash of it." }, { tool: "qr", kind: "text", score: 0.18, reason: "Or make a QR code." });
  }
  return list;
};

export const rules: readonly Rule[] = [jwt, curl, json, markup, address, cron, time, numbers, colour, ids, mode, base64, code, config, table, markdown, words];
