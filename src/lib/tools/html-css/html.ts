import { bad, good, placeOf, type Outcome } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { readCss, squeezeCss } from "./css";

const set = (words: string) => new Set(words.split(" "));
/** Tags that never have an end tag. */
const EMPTY = set("area base br col embed hr img input link meta param source track wbr");
/** Tags whose end tag may be left out. Browsers know where they end. */
const LOOSE = set("html head body p li dt dd option optgroup thead tbody tfoot tr td th colgroup caption rp rt");
/** Tags whose content is not HTML. */
const RAW = set("script style textarea title pre");
/** Space around these is never visible. */
const BLOCK = set("html head body title meta link script style address article aside blockquote dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li main nav ol p section summary table tbody td tfoot th thead tr ul option optgroup select br template noscript svg video audio");

interface HtmlPiece {
  type: "open" | "close" | "text" | "comment" | "doctype" | "raw";
  raw: string;
  /** Name of the tag in small letters. */
  name: string;
  start: number;
}

const TAG = /<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/y;

/** Cuts HTML into tags and the text between them. Only things that no browser could guess are errors. */
export function readHtml(text: string): Outcome<HtmlPiece[]> {
  const pieces: HtmlPiece[] = [];
  let at = 0;
  const add = (type: HtmlPiece["type"], end: number, name = "") => {
    if (end > at) pieces.push({ type, raw: text.slice(at, end), name, start: at });
    at = end;
  };
  const fail = (message: string, hint?: string) => bad<HtmlPiece[]>(message, { hint, ...placeOf(text, at) });
  while (at < text.length) {
    if (text.startsWith("<!--", at)) {
      const end = text.indexOf("-->", at + 4);
      if (end < 0) return fail("This comment is never closed.", "It ends with -->. Until then the browser hides everything.");
      add("comment", end + 3);
    } else if (/^<[!?]/.test(text.slice(at, at + 2))) {
      const end = text.indexOf(">", at);
      if (end < 0) return fail("This tag has no > at its end.");
      add("doctype", end + 1);
    } else if (/^<\/?[a-zA-Z]/.test(text.slice(at, at + 3))) {
      TAG.lastIndex = at;
      const tag = TAG.exec(text);
      if (!tag) return fail("This tag has no > at its end, or a quote in it is never closed.");
      const name = tag[2].toLowerCase();
      add(tag[1] ? "close" : "open", at + tag[0].length, name);
      if (tag[1] || !RAW.has(name)) continue;
      const end = text.toLowerCase().indexOf(`</${name}`, at);
      if (end < 0) {
        at -= tag[0].length;
        return fail(`<${name}> is never closed.`, "The browser takes everything after it as its content.");
      }
      add("raw", end, name);
    } else {
      const next = text.slice(at + 1).search(/<[/!?a-zA-Z]/);
      add("text", next < 0 ? text.length : at + 1 + next);
    }
  }
  return good(pieces);
}

/** Mistakes that browsers repair in silence, so nobody notices them until the page looks wrong. */
export function htmlRemarks(text: string, pieces: readonly HtmlPiece[]): Remark[] {
  const remarks: Remark[] = [];
  const open: HtmlPiece[] = [];
  const ids = new Map<string, number>();
  const line = (piece: HtmlPiece) => placeOf(text, piece.start).line;
  for (const piece of pieces) {
    if (piece.type === "open") {
      const id = /\sid\s*=\s*["']?([^"'\s>]+)/i.exec(piece.raw)?.[1];
      if (id && ids.has(id)) remarks.push({ text: `The id "${id}" is used twice. The first one is on line ${ids.get(id)}.`, line: line(piece) });
      else if (id) ids.set(id, line(piece));
      if (piece.name === "img" && !/\salt\b/i.test(piece.raw)) remarks.push({ text: "This picture has no alt text. Screen readers read its file name instead. For decoration write alt=\"\".", line: line(piece) });
      if (!EMPTY.has(piece.name) && !piece.raw.endsWith("/>")) open.push(piece);
    } else if (piece.type === "close") {
      if (EMPTY.has(piece.name)) {
        remarks.push({ text: `</${piece.name}> does not exist. <${piece.name}> is complete without it.`, line: line(piece) });
        continue;
      }
      const from = open.findLastIndex((other) => other.name === piece.name);
      if (from < 0) {
        remarks.push({ text: `</${piece.name}> closes a tag that is not open.`, line: line(piece) });
        continue;
      }
      for (const left of open.splice(from).slice(1)) if (!LOOSE.has(left.name)) remarks.push({ text: `<${left.name}> is still open when </${piece.name}> comes on line ${line(piece)}.`, line: line(left) });
    }
  }
  for (const left of open) if (!LOOSE.has(left.name)) remarks.push({ text: `<${left.name}> is never closed.`, line: line(left) });
  return remarks.sort((a, b) => a.line! - b.line!);
}

const squeezeTag = (raw: string) => raw.replace(/("[^"]*"|'[^']*')|\s+/g, (_, quoted?: string) => quoted ?? " ").replace(/ ?(\/?)>$/, "$1>").replace(/ = |= | =/g, "=");

/** Takes out comments and the space that nobody can see. Words never move together. */
export function squeezeHtml(pieces: readonly HtmlPiece[]): string {
  const shown = pieces.filter(({ type, raw }) => type !== "comment" || /^<!--\[if/i.test(raw));
  let out = "";
  shown.forEach((piece, i) => {
    if (piece.type === "raw") {
      const styles = piece.name === "style" ? readCss(piece.raw).value : null;
      out += styles ? squeezeCss(styles.parts) : piece.name === "script" ? piece.raw.trim() : piece.raw;
    } else if (piece.type === "text") {
      let text = piece.raw.replace(/\s+/g, " ");
      const atBlock = (other: HtmlPiece | undefined) => !other || other.type === "doctype" || (other.type !== "text" && BLOCK.has(other.name));
      if (atBlock(shown[i - 1]) || out.endsWith(" ")) text = text.trimStart();
      if (atBlock(shown[i + 1])) text = text.trimEnd();
      out += text;
    } else out += piece.type === "comment" ? piece.raw : squeezeTag(piece.raw);
  });
  return out;
}
