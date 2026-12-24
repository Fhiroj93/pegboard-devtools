import beautify from "js-beautify";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { readCss, squeezeCss } from "./css";
import { htmlRemarks, readHtml, squeezeHtml } from "./html";

export type Markup = "html" | "css";
export const markupOf = (text: string): Markup => (/^\s*</.test(text) ? "html" : "css");

export interface MarkupQuestion {
  text: string;
  /** One step of indentation, or null to make it as small as possible. */
  indent: string | null;
}

export interface MarkupAnswer {
  output: string;
  trouble?: Trouble;
  remarks: Remark[];
}

/** The last style of a block may stand without a semicolon. The next person who adds a line will thank you for it. */
const closeStyles = (css: string) => css.replace(/([^;{}/,\s])\n(\s*)\}/g, "$1;\n$2}");

const styleOf = (indent: string) => ({ indent_char: indent[0], indent_size: indent.length, end_with_newline: false, max_preserve_newlines: 2 });

export function formatMarkup({ text, indent }: MarkupQuestion): MarkupAnswer {
  if (!text.trim()) return { output: "", remarks: [] };
  if (markupOf(text) === "css") {
    const { value, trouble } = readCss(text);
    if (!value) return { output: "", trouble, remarks: [] };
    return { output: indent === null ? squeezeCss(value.parts) : closeStyles(beautify.css(text, { ...styleOf(indent), newline_between_rules: true, space_around_combinator: true })), remarks: value.remarks };
  }
  const { value, trouble } = readHtml(text);
  if (!value) return { output: "", trouble, remarks: [] };
  return { output: indent === null ? squeezeHtml(value) : beautify.html(text, { ...styleOf(indent), wrap_line_length: 120, extra_liners: [], indent_inner_html: true }), remarks: htmlRemarks(text, value) };
}
