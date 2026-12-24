import { Marked, type Token, type Tokens } from "marked";
import { highlight, type Language } from "@/lib/text/highlight";
import type { Remark } from "@/lib/remark";

/** One piece of the page, with the line where it starts, so both sides can scroll together. */
export interface Block {
  line: number;
  html: string;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[sign]!);

/** Address of a heading, made in the same way as on GitHub. */
export function slugger() {
  const used = new Map<string, number>();
  return (title: string) => {
    const slug = title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M} _-]/gu, "")
      .replace(/ /g, "-");
    const count = used.get(slug) ?? 0;
    used.set(slug, count + 1);
    return count ? `${slug}-${count}` : slug;
  };
}

const languages: Record<string, Language> = { js: "typescript", jsx: "typescript", ts: "typescript", tsx: "typescript", javascript: "typescript", typescript: "typescript", py: "python", python: "python", go: "go", golang: "go", json: "json", jsonc: "json", yaml: "yaml", yml: "yaml", toml: "toml", html: "xml", xml: "xml", svg: "xml", css: "css", sql: "sql", env: "env" };

const paint = (code: string, language: Language) =>
  code
    .split("\n")
    .map((line) => highlight(line, language).map(([part, colour]) => (colour ? `<span class="code-${colour}">${escape(part)}</span>` : escape(part))).join(""))
    .join("\n");

const plainText = (tokens: readonly Token[] = []): string => tokens.map((token) => ("tokens" in token && token.tokens ? plainText(token.tokens) : "text" in token ? String(token.text) : "")).join("");

const signs: Readonly<Record<string, string>> = { NOTE: "Note", TIP: "Tip", IMPORTANT: "Important", WARNING: "Warning", CAUTION: "Caution" };

/** `preview` paints code. The HTML that people take with them stays plain. */
function makeMarked(preview: boolean) {
  const slug = slugger();
  return new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }) {
        return `<h${depth} id="${slug(plainText(tokens))}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const name = lang?.split(/\s/)[0] ?? "";
        const language = languages[name.toLowerCase()];
        return `<pre><code${name ? ` class="language-${escape(name)}"` : ""}>${preview && language ? paint(text, language) : escape(text)}\n</code></pre>\n`;
      },
      blockquote({ tokens }) {
        const body = this.parser.parse(tokens);
        const sign = /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:<br>)?\s*/.exec(body);
        return sign ? `<blockquote class="alert"><p><strong>${signs[sign[1]]}</strong></p>\n<p>${body.slice(sign[0].length)}</blockquote>\n` : `<blockquote>\n${body}</blockquote>\n`;
      },
    },
  });
}

/** Settings between two lines of dashes at the top. They belong to the website that shows the text, not to the text. */
const FRONT = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** The page in pieces, so that only the pieces that changed have to be drawn again. */
export function toBlocks(source: string): Block[] {
  const text = source.replace(/\r\n?/g, "\n");
  const front = FRONT.exec(text);
  const blocks: Block[] = front ? [{ line: 1, html: `<pre class="front"><code>${paint(front[1], "yaml")}</code></pre>` }] : [];
  const marked = makeMarked(true);
  let line = front ? front[0].split("\n").length : 1;
  for (const token of marked.lexer(front ? text.slice(front[0].length) : text)) {
    if (token.type !== "space" && token.type !== "def") blocks.push({ line, html: marked.parser([token]) });
    line += token.raw.split("\n").length - 1;
  }
  return blocks;
}

export const toHtml = (text: string) => (makeMarked(false).parse(text.replace(FRONT, "")) as string).trim();

export interface Heading {
  depth: number;
  title: string;
  slug: string;
  line: number;
}

function outline(text: string): { headings: Heading[]; links: { target: string; line: number }[]; pictures: { line: number }[] } {
  const slug = slugger();
  const headings: Heading[] = [];
  const links: { target: string; line: number }[] = [];
  const pictures: { line: number }[] = [];
  const marked = makeMarked(false);
  let line = 1;
  for (const token of marked.lexer(text)) {
    const at = line;
    if (token.type === "heading") {
      const title = plainText(token.tokens);
      headings.push({ depth: (token as Tokens.Heading).depth, title, slug: slug(title), line: at });
    }
    marked.walkTokens([token], (inner) => {
      if (inner.type === "link" && inner.href.startsWith("#")) links.push({ target: inner.href.slice(1), line: at });
      if (inner.type === "image" && !inner.text) pictures.push({ line: at });
    });
    line += token.raw.split("\n").length - 1;
  }
  return { headings, links, pictures };
}

/** A list of links to all headings below the title. */
export function contentsOf(text: string): string {
  const { headings } = outline(text);
  const list = headings.filter(({ depth }) => depth > 1);
  const top = Math.min(...list.map(({ depth }) => depth));
  return list.map(({ depth, title, slug }) => `${"  ".repeat(depth - top)}- [${title}](#${slug})`).join("\n");
}

export function markdownRemarks(text: string): Remark[] {
  const { headings, links, pictures } = outline(text);
  const targets = new Set(headings.map(({ slug }) => slug));
  const remarks: Remark[] = links.filter(({ target }) => target && !targets.has(decodeURIComponent(target))).map(({ target, line }) => ({ text: `The link to #${target} leads nowhere. No heading here has that address.`, line }));
  for (const { line } of pictures) remarks.push({ text: "This picture has no description. Put one between [ and ].", line });
  headings.forEach(({ depth, title, line }, i) => {
    const before = headings[i - 1]?.depth ?? depth;
    if (depth > before + 1) remarks.push({ text: `"${title}" jumps from level ${before} to level ${depth}. Screen readers announce that as a gap.`, line });
  });
  return remarks.sort((a, b) => a.line! - b.line!);
}

const PAGE_STYLE = "body{max-width:44rem;margin:3rem auto;padding:0 1rem;font:1.05rem/1.6 system-ui,sans-serif}img{max-width:100%}pre{overflow:auto;padding:1rem;background:#eee}code{font-family:ui-monospace,monospace}table{border-collapse:collapse}td,th{padding:.4rem .8rem;border:1px solid #999}blockquote{margin-left:0;padding-left:1rem;border-left:4px solid #999}";

/** A complete file that opens in any browser. */
export function toPage(text: string): string {
  const title = outline(text).headings[0]?.title ?? "Untitled";
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escape(title)}</title>\n<style>${PAGE_STYLE}</style>\n</head>\n<body>\n${toHtml(text)}\n</body>\n</html>\n`;
}

/** For the file name: the first heading, or something neutral. */
export const nameOf = (text: string) => outline(text).headings[0]?.slug.slice(0, 60) || "text";
