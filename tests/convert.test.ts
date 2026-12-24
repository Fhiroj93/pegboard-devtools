import { describe, expect, test } from "vitest";
import { convertCsv, guessCsvSide, type CsvQuestion } from "@/lib/tools/json-csv/logic";
import { convertToml, guessTomlSide } from "@/lib/tools/json-toml/logic";
import { convertXml, type XmlSide } from "@/lib/tools/json-xml/logic";
import { convertYaml, guessYamlSide, type YamlSide } from "@/lib/tools/json-yaml/logic";

const yaml = (text: string, from: YamlSide, more = {}) => convertYaml({ text, from, indent: 2, sort: false, quotes: false, ...more });
const small = (json: string) => JSON.stringify(JSON.parse(json));

describe("JSON and YAML", () => {
  test("writes YAML that old parsers read the same way", () => {
    expect(yaml('{"a":1,"list":["x",{"y":null}],"country":"no","zip":"0123","v":"1.10"}', "json").output).toBe('a: 1\nlist:\n  - x\n  - "y": null\ncountry: "no"\nzip: "0123"\nv: "1.10"');
  });

  test("long numbers survive in both directions", () => {
    expect(yaml('{"id":90071992547409931}', "json").output).toBe("id: 90071992547409931");
    expect(yaml("id: 90071992547409931", "yaml").output).toBe('{\n  "id": 90071992547409931\n}');
  });

  test("text with line breaks becomes a block", () => {
    expect(yaml('{"a":"one\\ntwo\\n"}', "json").output).toBe("a: |\n  one\n  two");
  });

  test("reads anchors, merges and several documents", () => {
    expect(small(yaml("base: &b {x: 1}\nc:\n  <<: *b\n  y: 2", "yaml").output)).toBe('{"base":{"x":1},"c":{"x":1,"y":2}}');
    expect(small(yaml("a: 1\n---\nb: 2", "yaml").output)).toBe('[{"a":1},{"b":2}]');
    expect(small(yaml("1: one\ntrue: two", "yaml").output)).toBe('{"1":"one","true":"two"}');
  });

  test.each([
    ["a:\n\tb: 1", 2, /tab/],
    ["a: 1\na: 2", 2, /twice/],
    ["title: Tea: the basics", 1, /second colon/],
    ["a: 1\nb", 2, /no value/],
    ["a: *nope", 1, /anchor that does not exist/],
    ['a: "x', 1, /quote/],
  ])("%j says what to do", (text, line, message) => {
    expect(yaml(text, "yaml").trouble).toMatchObject({ line, message: expect.stringMatching(message) });
  });

  test("points out values that surprise people", () => {
    const found = yaml("python: 3.10\ncountry: no\nmode: 0755\nat: 12:30\nok: 3.5", "yaml").remarks;
    expect(found.map(({ line }) => line)).toEqual([1, 2, 3, 4]);
    expect(found[0].text).toMatch(/3\.10 became the number 3\.1\./);
  });

  test("a file that is made to explode is stopped", () => {
    const bomb = `a: &a [x,x,x,x,x,x,x,x,x]\n${"bcdefgh".split("").map((name, i) => `${name}: &${name} [${Array(9).fill(`*${"abcdefg"[i]}`).join(",")}]`).join("\n")}`;
    expect(yaml(bomb, "yaml").trouble?.message).toMatch(/too many times/);
  });

  test("guesses the direction only when it is clear", () => {
    expect([guessYamlSide('{"a":1}'), guessYamlSide("a: 1"), guessYamlSide("- x"), guessYamlSide('{"a":'), guessYamlSide("hello")]).toEqual(["json", "yaml", "yaml", null, null]);
  });
});

const csv = (text: string, more: Partial<CsvQuestion> = {}) => convertCsv({ text, from: guessCsvSide(text) ?? "json", delimiter: "", header: true, types: true, empty: "text", lists: "join", ...more });

describe("JSON and CSV", () => {
  test("quotes, line breaks and doubled quotes", () => {
    expect(small(csv('name,note\n"Rao, Meera","said ""hi""\nand left"\nRavi,5" pipe').output)).toBe('[{"name":"Rao, Meera","note":"said \\"hi\\"\\nand left"},{"name":"Ravi","note":"5\\" pipe"}]');
  });

  test("numbers become numbers, codes stay text", () => {
    expect(small(csv("a,b,c,d\n12.5,007,true,90071992547409931").output)).toBe('[{"a":12.5,"b":"007","c":true,"d":"90071992547409931"}]');
    expect(csv("a,b\n1,90071992547409931").remarks[0].text).toMatch(/more than 15 digits/);
  });

  test("finds the sign between the cells", () => {
    expect(csv("a;b\n1,5;2").delimiter).toBe(";");
    expect(csv("a\tb\n1\t2").delimiter).toBe("\t");
    expect(csv("a|b|c\n1|2|3").delimiter).toBe("|");
  });

  test("dots make objects, numbers make lists", () => {
    expect(small(csv("id,to.city,to.zip,tags.0,tags.1\n1,Pune,x,a,b").output)).toBe('[{"id":1,"to":{"city":"Pune","zip":"x"},"tags":["a","b"]}]');
    expect(small(csv("a,a.b\n1,2").output)).toBe('[{"a":1,"a.b":2}]');
  });

  test("points at rows that do not fit and at open quotes", () => {
    expect(csv("a,b\n1\n1,2\n1,2,3").remarks.map(({ line }) => line)).toEqual([2, 4]);
    expect(csv('a,b\n"x\ny').trouble).toMatchObject({ line: 2, column: 1 });
    expect(csv('a,b\n"x"y,2').trouble).toMatchObject({ line: 2, column: 4 });
  });

  test("names that repeat or are missing", () => {
    expect(csv("a,a,\n1,2,3").columns).toEqual(["a", "a_2", "column_3"]);
  });

  test("empty cells and tables without names", () => {
    expect(small(csv("a,b\n1,", { empty: "skip" }).output)).toBe('[{"a":1}]');
    expect(small(csv("a,b\n1,", { empty: "null", header: false }).output)).toBe('[["a","b"],[1,null]]');
  });

  test("JSON to CSV", () => {
    const orders = '{"page":1,"orders":[{"id":1,"to":{"city":"Pune, MH"},"tags":["a","b"],"items":[{"sku":"X"},{"sku":"Y"}]},{"id":2,"note":"=1+1"}]}';
    expect(csv(orders).output).toBe('id,to.city,tags,items,note\n1,"Pune, MH",a; b,"[{""sku"":""X""},{""sku"":""Y""}]",\n2,,,,=1+1');
    expect(csv(orders, { lists: "rows" }).output.split("\n").slice(0, 3)).toEqual(["id,to.city,tags,items.sku,note", '1,"Pune, MH",a; b,X,', '1,"Pune, MH",a; b,Y,']);
    expect(csv(orders, { lists: "columns" }).columns).toEqual(["id", "to.city", "tags.0", "tags.1", "items.0.sku", "items.1.sku", "note"]);
    expect(csv(orders).remarks.map(({ text }) => text)).toEqual([expect.stringMatching(/"orders"/), expect.stringMatching(/Excel/)]);
    expect(csv("[1,2]").output).toBe("value\n1\n2");
    expect(csv("[[1,2],[3]]", { header: false }).output).toBe("1,2\n3,");
  });

  test("a big table is quick", () => {
    const big = `id,name,price\n${Array.from({ length: 60_000 }, (_, i) => `${i},"Pen, ${i}",${i / 4}`).join("\n")}`;
    const start = performance.now();
    expect(csv(big).rows).toHaveLength(60_000);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

const xml = (text: string, from: XmlSide, more = {}) => convertXml({ text, from, types: true, root: "root", ...more });

describe("JSON and XML", () => {
  test("keeps attributes, repeats become lists", () => {
    expect(small(xml('<shop open="true"><i id="1">Pen</i><i id="2"/><n>5</n><e/></shop>', "xml").output)).toBe('{"shop":{"@open":true,"i":[{"@id":1,"#text":"Pen"},{"@id":2}],"n":5,"e":null}}');
    expect(small(xml("<a><b>007</b><c>&lt;1&gt;</c><![CDATA[ x ]]></a>", "xml", { types: false }).output)).toBe('{"a":{"b":"007","c":"<1>","#text":"x"}}');
  });

  test("and back again", () => {
    const text = '<?xml version="1.0" encoding="UTF-8"?>\n<shop open="true">\n  <i id="1">Pen &amp; ink</i>\n  <i id="2"/>\n  <n>5</n>\n</shop>';
    expect(xml(xml(text, "xml").output, "json").output).toBe(text);
  });

  test("lists, names that are not allowed, and long numbers", () => {
    const { output, remarks } = xml('[{"first name":"A","1st":90071992547409931,"x":[[1,2]]}]', "json");
    expect(output).toContain("<first_name>A</first_name>\n    <_1st>90071992547409931</_1st>");
    expect(output).toContain("<x>\n      <item>1</item>\n      <item>2</item>\n    </x>");
    expect(remarks).toHaveLength(2);
  });

  test("text between tags is mentioned", () => {
    expect(xml("<p>one <b>two</b> three</p>", "xml").remarks).toHaveLength(1);
  });
});

const toml = (text: string, from: "json" | "toml", more = {}) => convertToml({ text, from, sort: false, ...more });

describe("JSON and TOML", () => {
  test("both directions", () => {
    expect(toml('{"name":"app","port":8080,"db":{"host":"x","tags":["a"]},"jobs":[{"id":1},{"id":2}]}', "json").output).toBe('name = "app"\nport = 8080\n\n[db]\nhost = "x"\ntags = [ "a" ]\n\n[[jobs]]\nid = 1\n\n[[jobs]]\nid = 2');
    expect(small(toml('a = 90071992547409931\n[b]\nc = 1.5\nd = 2026-01-31', "toml").output.replace("90071992547409931", '"x"'))).toBe('{"a":"x","b":{"c":1.5,"d":"2026-01-31"}}');
  });

  test("says what TOML cannot hold", () => {
    const { output, remarks } = toml('{"a":null,"b":{"c":null,"d":1}}', "json");
    expect(output).toBe("[b]\nd = 1");
    expect(remarks[0].text).toBe("TOML has no null. Left out: a, b.c.");
    expect(toml("[1,2]", "json")).toMatchObject({ output: "items = [ 1, 2 ]", remarks: [{ text: expect.stringMatching(/items/) }] });
  });

  test("errors have a place", () => {
    expect(toml('a = 1\nb = hello', "toml").trouble).toMatchObject({ line: 2, column: 5 });
    expect(toml("a = 1\na = 2", "toml").trouble).toMatchObject({ line: 2, hint: expect.stringMatching(/once/) });
    expect(guessTomlSide("[package]\nname = \"x\"")).toBe("toml");
    expect(guessTomlSide("[1, 2]")).toBe("json");
  });
});
