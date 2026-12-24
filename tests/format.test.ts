import { describe, expect, test } from "vitest";
import { formatMarkup } from "@/lib/tools/html-css/logic";
import { commands } from "@/lib/tools/markdown/edit";
import { contentsOf, markdownRemarks, toBlocks, toHtml } from "@/lib/tools/markdown/logic";
import { readSql, remarksOn, squeezeSql } from "@/lib/tools/sql/check";
import { formatSql } from "@/lib/tools/sql/logic";
import { formatXml } from "@/lib/tools/xml/logic";

const xml = (text: string, more = {}) => formatXml({ text, indent: "  ", bare: false, breakAttributes: true, ...more });

describe("XML", () => {
  test("indents tags and keeps text on one line", () => {
    expect(xml('<?xml version="1.0"?><a><b x="1">hi</b><c/><d></d></a>').output).toBe('<?xml version="1.0"?>\n<a>\n  <b x="1">hi</b>\n  <c/>\n  <d></d>\n</a>');
  });

  test("never touches space that may be content", () => {
    expect(xml("<p>Has <b>120</b> pages. </p>").output).toBe("<p>Has <b>120</b> pages. </p>");
    expect(xml('<code xml:space="preserve">  <a/>  </code>').output).toBe('<code xml:space="preserve">  <a/>  </code>');
    expect(xml("<a> spaced </a>").output).toBe("<a> spaced </a>");
  });

  test("one line, without comments", () => {
    expect(xml("<a>\n  <!-- note -->\n  <b/>\n</a>", { indent: null, bare: true }).output).toBe("<a><b/></a>");
  });

  test("long tags get one attribute per line", () => {
    const long = `<a first="${"x".repeat(60)}" second="${"y".repeat(60)}"/>`;
    expect(xml(long).output.split("\n")).toHaveLength(3);
    expect(xml(long, { breakAttributes: false }).output).toBe(long);
  });

  test.each([
    ["<a><b></a>", 1, 7, /<b> from line 1 is still open/],
    ["<a>\n  <B></b>\n</a>", 2, 6, /does not fit/],
    ["<a>\n<b>", 2, 1, /<b> is never closed/],
    ["<a x=1/>", 1, 6, /needs quotes/],
    ["<a x/>", 1, 4, /has no value/],
    ['<a x="1" x="2"/>', 1, 10, /is there twice/],
    ["<a>Tom & Jerry</a>", 1, 8, /& on its own/],
    ["<a>&nbsp;</a>", 1, 4, /does not know &nbsp;/],
    ["<a/><b/>", 1, 5, /second outer tag/],
    ["<a/> text", 1, 6, /after the end of <a>/],
    ["<a>5 < 6</a>", 1, 6, /no name follows/],
    [' <?xml version="1.0"?><a/>', 1, 2, /very first thing/],
    ["<a><!-- x -- y --></a>", 1, 11, /Two dashes/],
    ["hello", 1, 1, /starts with text/],
    ['<a b="1>\n<c/></a>', 1, 6, /no closing quote/],
    ["</a>", 1, 1, /never opened/],
  ])("%s says where it breaks", (text, line, column, message) => {
    const { trouble } = xml(text);
    expect(trouble?.message).toMatch(message);
    expect([trouble?.line, trouble?.column]).toEqual([line, column]);
  });

  test("entities that the document declares are fine", () => {
    expect(xml('<!DOCTYPE a [<!ENTITY shop "Pens">]><a>&shop;</a>').trouble).toBeUndefined();
  });

  test("depth and size are no problem", () => {
    const deep = "<a>".repeat(30_000) + "</a>".repeat(30_000);
    expect(xml(deep, { indent: null }).output).toHaveLength(deep.length);
    const wide = `<l>${'<i n="1">text &amp; more</i>'.repeat(40_000)}</l>`;
    const start = performance.now();
    expect(xml(wide).output.split("\n")).toHaveLength(40_002);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

const sql = (text: string, more = {}) => formatSql({ text, dialect: "postgresql", keywords: "upper", indent: 2, values: "", ...more });
const plain = { backslash: false, brackets: false, hash: false };
const remarks = (text: string) => remarksOn(text, readSql(text, plain).value!).map((remark) => remark.text);

describe("SQL", () => {
  test("formats and writes keywords in capitals", () => {
    expect(sql("select a, b from t where x = 1").output).toBe("SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1");
    expect(sql("SELECT a FROM t", { keywords: "lower" }).output).toBe("select\n  a\nfrom\n  t");
  });

  test("one line drops comments but not what looks like one inside text", () => {
    expect(squeezeSql(readSql("select '-- no', a -- yes\n  from t /* x */ where b = '/*'", plain).value!)).toBe("select '-- no', a from t where b = '/*'");
  });

  test.each([
    ["select 'abc from t", 8, /no closing '/],
    ["select (a from t", 8, /\( is never closed/],
    ["select a) from t", 9, /never opened/],
    ["select a /* b", 10, /comment is never closed/],
    ["select $$ body", 8, /no closing \$\$/],
  ])("%s", (text, column, message) => {
    expect(sql(text).trouble).toMatchObject({ line: 1, column, message: expect.stringMatching(message) });
  });

  test("knows the usual mistakes", () => {
    expect(remarks("select a, from t")[0]).toMatch(/comma right before FROM/);
    expect(remarks("select * from t where a = null")[0]).toMatch(/IS NULL/);
    expect(remarks("delete from t")[0]).toMatch(/changes every row/);
    expect(remarks("delete from t where id = 1")).toEqual([]);
    expect(remarks("update t set a = null where id = 1")).toEqual([]);
    expect(remarks("select a from t where b not in (select c from d)")[0]).toMatch(/NOT EXISTS/);
  });

  test("fills placeholders in order, by number and by name", () => {
    expect(sql("select * from t where a = ? and b = ?", { indent: null, values: "42, 'it''s, ok'" })).toMatchObject({ output: "select * from t where a = 42 and b = 'it''s, ok'", holes: 2, open: 0 });
    expect(sql("select $2, $1", { indent: null, values: "1, Ravi" }).output).toBe("select 'Ravi', 1");
    expect(sql("select * from t where id = :id and x = :x", { indent: null, values: "id=7" })).toMatchObject({ output: "select * from t where id = 7 and x = :x", open: 1 });
    expect(sql("select a::int from t").holes).toBe(0);
  });

  test("MySQL text may hide a quote with a backslash", () => {
    expect(sql("select 'it\\'s'", { dialect: "mysql" }).trouble).toBeUndefined();
  });
});

const markup = (text: string, indent: string | null = "  ") => formatMarkup({ text, indent });

describe("HTML and CSS", () => {
  test("tidies both", () => {
    expect(markup("<div><p>Hi <b>you</b></p></div>").output).toBe("<div>\n  <p>Hi <b>you</b></p>\n</div>");
    expect(markup("a{color:red;margin:0}").output).toBe("a {\n  color: red;\n  margin: 0;\n}");
  });

  test("small CSS keeps its meaning", () => {
    expect(markup("a :hover , b > c { color : #ffffff ; margin: 0.50em calc( 1px + 2px ) ; }\n/* x */", null).output).toBe("a :hover,b>c{color:#fff;margin:.50em calc(1px + 2px)}");
    expect(markup('@media (min-width: 600px) and (max-width: 900px) { a { content: "a  ;  b" } }', null).output).toBe('@media (min-width:600px) and (max-width:900px){a{content:"a  ;  b"}}');
    expect(markup(":root { --x:  a  b ; }", null).output).toBe(":root{--x:a  b}");
    expect(markup("a{background:url(data:image/png;base64,AA==)}", null).output).toBe("a{background:url(data:image/png;base64,AA==)}");
  });

  test("small HTML never glues words together", () => {
    expect(markup("<p>\n  one <b>two</b>\n  three\n</p>\n<!-- c -->\n<p>four</p>", null).output).toBe("<p>one <b>two</b> three</p><p>four</p>");
    expect(markup("<pre>  a\n  b</pre> <i>x</i> <i>y</i>", null).output).toBe("<pre>  a\n  b</pre> <i>x</i> <i>y</i>");
  });

  test.each([
    ["a{color:red", 1, 2, /never closed/],
    ["a{color:red}}", 1, 13, /never opened/],
    ['a{content:"x}', 1, 11, /no closing "/],
    ["a{width:calc(1px + 2px;}", 1, 13, /\( is never closed/],
    ["color: red;\nb", 2, 1, /not inside a block/],
    ["<p>hi</p><!-- x", 1, 10, /comment is never closed/],
    ['<a href="x>hi</a>', 1, 1, /no > at its end/],
    ["<script>let a", 1, 1, /<script> is never closed/],
  ])("%s", (text, line, column, message) => {
    expect(markup(text).trouble).toMatchObject({ line, column, message: expect.stringMatching(message) });
  });

  test("finds what browsers repair in silence", () => {
    const found = markup('<div>\n<span>\n<img src="a.jpg">\n</div>\n<p id="x"><p id="x"></b>').remarks.map(({ text, line }) => `${line}: ${text}`);
    expect(found).toEqual([expect.stringMatching(/^2: <span> is still open/), expect.stringMatching(/^3: .*alt/), expect.stringMatching(/^5: .*used twice/), expect.stringMatching(/^5: <\/b> closes/)]);
    expect(markup("a {\n  color: red\n  margin: 0;\n}").remarks).toMatchObject([{ line: 2, text: expect.stringMatching(/semicolon/) }]);
    expect(markup("a {\n  background:\n    url(x.png);\n}").remarks).toEqual([]);
  });
});

describe("Markdown", () => {
  const html = (text: string) => toHtml(text);

  test("covers what GitHub shows", () => {
    expect(html("# A & B\n\n- [x] done\n\n| a | b |\n|---|--:|\n| 1 | 2 |")).toMatch(/<h1 id="a--b">A &amp; B<\/h1>[\s\S]*<input checked="" disabled="" type="checkbox">[\s\S]*<td align="right">2<\/td>/);
    expect(html("> [!NOTE]\n> Read this.")).toBe('<blockquote class="alert"><p><strong>Note</strong></p>\n<p>Read this.</p>\n</blockquote>');
    expect(html("---\ntitle: x\n---\nText")).toBe("<p>Text</p>");
    expect(html("```js\na < b\n```")).toBe('<pre><code class="language-js">a &lt; b\n</code></pre>');
  });

  test("pieces know their line", () => {
    expect(toBlocks("---\na: 1\n---\n# One\n\ntext\nmore\n\n\n## Two").map(({ line }) => line)).toEqual([1, 4, 6, 10]);
  });

  test("headings with the same name get different addresses", () => {
    expect(contentsOf("# T\n## Same\n### Same\n## Ünï cödé!")).toBe("- [Same](#same)\n  - [Same](#same-1)\n- [Ünï cödé!](#ünï-cödé)");
  });

  test("finds links that lead nowhere, silent pictures and jumps", () => {
    expect(markdownRemarks("# A\n\n[x](#b) ![](p.png)\n\n### C").map(({ line, text }) => `${line} ${text}`)).toEqual([expect.stringMatching(/^3 The link to #b/), expect.stringMatching(/^3 This picture/), expect.stringMatching(/^5 "C" jumps/)]);
  });

  test("buttons add their signs and take them away again", () => {
    const run = (name: keyof typeof commands, text: string, start: number, end: number) => {
      const edit = commands[name](text, start, end);
      return [text.slice(0, edit.from) + edit.text + text.slice(edit.to), edit.select] as const;
    };
    expect(run("bold", "a word b", 2, 6)).toEqual(["a **word** b", [4, 8]]);
    expect(run("bold", "a **word** b", 4, 8)).toEqual(["a word b", [2, 6]]);
    expect(run("list", "one\ntwo", 0, 7)[0]).toBe("- one\n- two");
    expect(run("list", "- one\n- two", 0, 11)[0]).toBe("one\ntwo");
    expect(run("numbers", "- one\n- two", 0, 11)[0]).toBe("1. one\n2. two");
    expect(run("link", "see https://a.b", 4, 15)[0]).toBe("see [a link](https://a.b)");
    expect(run("table", "text", 4, 4)[0]).toMatch(/^text\n\n\| Name/);
  });
});
