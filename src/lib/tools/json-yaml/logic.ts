import { Document, isAlias, isScalar, LineCounter, parseAllDocuments, visit, type YAMLError } from "yaml";
import { printAll, rootsOf } from "@/lib/json/print";
import { scan } from "@/lib/json/scan";
import { exactNumber, toValue, writeJson } from "@/lib/json/value";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { plural } from "@/lib/words";

export type YamlSide = "json" | "yaml";

export interface YamlQuestion {
  text: string;
  from: YamlSide;
  indent: number;
  sort: boolean;
  /** Puts every text in quotes, also where YAML does not need them. */
  quotes: boolean;
}

export interface YamlAnswer {
  output: string;
  trouble?: Trouble;
  remarks: Remark[];
}

/** Clear cases only. Anything else is up to the visitor. */
export function guessYamlSide(text: string): YamlSide | null {
  const start = text.trimStart()[0];
  if (start === "{" || start === "[") return scan(text).value ? "json" : null;
  return /^\s*(?:---|#|- |[\w"'.-]+\s*:(?:\s|$))/m.test(text) ? "yaml" : null;
}

function toYaml({ text, indent, sort, quotes }: YamlQuestion): YamlAnswer {
  const { value: doc, trouble } = scan(text);
  if (!doc) return { output: "", trouble, remarks: [] };
  const parts = rootsOf(doc).map((root) =>
    // The 1.1 rules decide what gets quotes, so that old parsers do not turn "no" into false.
    new Document(toValue(doc, root, exactNumber), { compat: "yaml-1.1", sortMapEntries: sort, aliasDuplicateObjects: false }).toString({ indent, lineWidth: 0, defaultStringType: quotes ? "QUOTE_DOUBLE" : "PLAIN", defaultKeyType: "PLAIN" }),
  );
  return { output: parts.join("---\n").trimEnd(), remarks: [] };
}

/** The parser's messages are exact but short. These say what to do. */
const noValue = { message: "This line has no value.", hint: "Maybe the colon is missing, or the space after it. Write name: value." };
const explained: Partial<Record<YAMLError["code"], { message: string; hint?: string }>> = {
  TAB_AS_INDENT: { message: "This line is indented with a tab.", hint: "YAML only takes spaces. Two per step are usual." },
  BAD_INDENT: { message: "The indentation of this line does not fit the lines above it.", hint: "Things on the same level need exactly the same number of spaces in front." },
  DUPLICATE_KEY: { message: "This key is there twice in the same block.", hint: "Remove one of them, or give it another name." },
  MULTILINE_IMPLICIT_KEY: noValue,
  BLOCK_AS_IMPLICIT_KEY: { message: "There is a second colon on this line.", hint: "Put quotes around the value: title: \"Tea: the basics\"." },
  BAD_DQ_ESCAPE: { message: "This backslash code does not exist.", hint: "In double quotes, \\ starts a code such as \\n. Write \\\\ or use single quotes." },
  BAD_SCALAR_START: { message: "A plain text cannot start with this character.", hint: "Put quotes around the text." },
};

function describeError(error: YAMLError): Trouble {
  const place = error.linePos?.[0];
  const known = /^Implicit map keys/.test(error.message) ? noValue : explained[error.code];
  const missing = /^Missing closing (.)quote/.exec(error.message);
  const message = known?.message ?? (missing ? "This quote is never closed." : error.message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "").replace(/\.?$/, "."));
  return { message, hint: known?.hint, line: place?.line, column: place?.col };
}

const OLD_BOOLEAN = /^(?:y|yes|n|no|on|off)$/i;

/** Values that mean something else to another parser, or to the person who wrote them. */
function remarkOnScalar(source: string, value: unknown): string | null {
  if (typeof value === "string") {
    if (OLD_BOOLEAN.test(source)) return `${source} is text here. Older parsers, for example in Python, read it as ${/^(y|on)/i.test(source) ? "true" : "false"}. Quotes make it clear.`;
    if (/^\d{1,2}(?::[0-5]\d){1,2}$/.test(source)) return `${source} is text here. Older parsers read it as a number of minutes or seconds. Quotes make it clear.`;
    return null;
  }
  if (typeof value !== "number" && typeof value !== "bigint") return null;
  if (/^0\d+$/.test(source)) return `${source} became the number ${value}. Older parsers read it as an octal number. Put it in quotes if it is a code.`;
  if (/^\d+\.\d*0$/.test(source)) return `${source} became the number ${value}. If it is a version, put it in quotes.`;
  return null;
}

function toJson({ text, indent, sort }: YamlQuestion): YamlAnswer {
  const lines = new LineCounter();
  const found = parseAllDocuments(text, { lineCounter: lines, intAsBigInt: true, merge: true });
  const documents = "empty" in found ? [] : found;
  const error = documents.flatMap((document) => document.errors)[0];
  if (error) return { output: "", trouble: describeError(error), remarks: [] };
  const remarks: Remark[] = [];
  let lost: Trouble | undefined;
  for (const document of documents) {
    visit(document, (_, node) => {
      if (isAlias(node) && !node.resolve(document)) {
        const place = lines.linePos(node.range![0]);
        lost ??= { message: `*${node.source} points to an anchor that does not exist.`, hint: `It only works after &${node.source} somewhere above. For a text that starts with *, use quotes.`, line: place.line, column: place.col };
      }
      if (!isScalar(node) || node.type !== "PLAIN" || !node.source || !node.range) return;
      const remark = remarkOnScalar(node.source, node.value);
      if (remark) remarks.push({ text: remark, line: lines.linePos(node.range[0]).line });
    });
  }
  if (lost) return { output: "", trouble: lost, remarks: [] };
  try {
    const values = documents.map((document) => document.toJS({ mapAsMap: true, maxAliasCount: 1000 }) as unknown);
    if (values.length > 1) remarks.unshift({ text: `The ${plural(values.length, "document")} became one list.` });
    const compact = scan(writeJson(values.length > 1 ? values : (values[0] ?? null))).value!;
    return { output: printAll(compact, { indent: " ".repeat(indent), sort }), remarks };
  } catch {
    return { output: "", trouble: { message: "The aliases in this file repeat each other too many times.", hint: "Files like this are sometimes made to crash programs. Pegboard stopped reading it." }, remarks: [] };
  }
}

export function convertYaml(question: YamlQuestion): YamlAnswer {
  if (!question.text.trim()) return { output: "", remarks: [] };
  return question.from === "json" ? toYaml(question) : toJson(question);
}
