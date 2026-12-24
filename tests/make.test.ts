import { describe, expect, test } from "vitest";
import { contrast, nearestName, readable, readColour, scaleOf, toHex, toOklch, writeHsl, writeOklch } from "@/lib/colour/colour";
import { seeded, shuffle } from "@/lib/random";
import { convertLines, slugOf } from "@/lib/tools/case/logic";
import { readMode, toLetters, toOctal, toSymbols } from "@/lib/tools/chmod/logic";
import { hashText, readSum, sumOf } from "@/lib/tools/hash/logic";
import { makeIds, readId } from "@/lib/tools/ids/logic";
import { runSteps, type StepId } from "@/lib/tools/lines/logic";
import { makeData, newColumn, writeColumns, type MockQuestion } from "@/lib/tools/mock-data/logic";
import { makePassword, passwordBits, timeToGuess, type PasswordRules } from "@/lib/tools/password/logic";
import { contentOf, pathOf, type QrFields } from "@/lib/tools/qr/logic";

describe("ids", () => {
  test("have the right form, are all different and sort by time", () => {
    const now = Date.UTC(2026, 11, 24);
    expect(makeIds("v4", 1, now)[0]).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
    expect(makeIds("nano", 1, now)[0]).toMatch(/^[\w-]{21}$/);
    for (const kind of ["v7", "ulid"] as const) {
      const ids = makeIds(kind, 10_000, now);
      expect(new Set(ids).size).toBe(10_000);
      expect([...ids].sort()).toEqual(ids);
      expect(readId(ids[0]).value?.ms).toBe(now);
    }
  });
  test("are read back", () => {
    expect(readId("c232ab00-9414-11ec-b3c8-9f6bdeced846").value).toMatchObject({ name: "UUID version 1", ms: Date.UTC(2022, 1, 22, 19, 22, 22) });
    expect(readId("507f1f77bcf86cd799439011").value?.ms).toBe(Date.UTC(2012, 9, 17, 21, 13, 27));
    expect(readId("01ARZ3NDEKTSV4RRFFQ69G5FAV").value?.ms).toBe(1469922850259);
    expect(readId("hello").trouble).toBeDefined();
  });
});

describe("passwords", () => {
  const rules: PasswordRules = { length: 12, use: ["lower", "upper", "digits", "special"], clear: true };
  test("have every kind and no signs that look alike", () => {
    for (let i = 0; i < 300; i++) {
      const word = makePassword(rules);
      expect(word).toHaveLength(12);
      expect(word).toMatch(/[a-z]/);
      expect(word).toMatch(/[A-Z]/);
      expect(word).toMatch(/\d/);
      expect(word).toMatch(/[^A-Za-z\d]/);
      expect(word).not.toMatch(/[Il1|O0]/);
    }
  });
  test("strength is counted, not guessed", () => {
    // 10 digits, 4 places: exactly 10,000 possibilities.
    expect(2 ** passwordBits({ length: 4, use: ["digits"], clear: false })).toBeCloseTo(10_000, 5);
    // Two letters that must hold one of each kind: 26 * 10 * 2.
    expect(2 ** passwordBits({ length: 2, use: ["lower", "digits"], clear: false })).toBeCloseTo(520, 6);
    expect(timeToGuess(20, 1e11)).toBe("less than a second");
  });
});

describe("hashes", () => {
  test("known answers", () => {
    const empty = hashText("", null);
    expect(empty.md5).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(empty.sha256).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(hashText("123456789", null).crc32).toBe("cbf43926");
    expect(hashText("what do ya want for nothing?", "Jefe")).toMatchObject({ sha256: "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843", crc32: "" });
  });
  test("finds the sum in what people paste", () => {
    const sums = hashText("hello world", null);
    expect(sumOf(sums, readSum(`${sums.sha256.toUpperCase()}  hello.txt`)!)).toBe("sha256");
    expect(readSum("sha1:2aae6c35c94fcfb415dbe95f408b9ce91ee846ed")).toHaveLength(40);
    expect(readSum("hello")).toBeNull();
  });
});

describe("colours", () => {
  test("all ways of writing are read", () => {
    for (const text of ["#ff6347", "FF6347", "rgb(255, 99, 71)", "rgb(100% 38.8% 27.8%)", "tomato", "hsl(9.13deg 100% 63.9%)", "255 99 71", "color: tomato;"]) expect(toHex(readColour(text)!)).toBe("#ff6347");
    expect(readColour("#f008")?.alpha).toBeCloseTo(0.533, 2);
    expect(readColour("chai")).toBeNull();
    expect(readColour("1 2")).toBeNull();
  });
  test("conversions", () => {
    const { l, c, h } = toOklch(readColour("#ff0000")!);
    expect([l, c, h].map((value) => Number(value.toFixed(3)))).toEqual([0.628, 0.258, 29.234]);
    expect(toHex(readColour(writeOklch(readColour("#3178c6")!))!)).toBe("#3178c6");
    expect(writeHsl(readColour("#336699")!)).toBe("hsl(210 50% 40%)");
    expect(toHex(readColour("oklch(70% 0.4 150)")!)).toMatch(/^#[\da-f]{6}$/);
  });
  test("contrast", () => {
    const [black, white] = [readColour("#000")!, readColour("#fff")!];
    expect(contrast(black, white)).toBeCloseTo(21, 5);
    expect(contrast(readColour("#767676")!, white)).toBeCloseTo(4.54, 2);
    expect(contrast(readable(readColour("#9a9a9a")!, white, 4.5)!, white)).toBeGreaterThanOrEqual(4.5);
    expect(nearestName(readColour("#ff6446")!).name).toBe("tomato");
    expect(scaleOf(readColour("#ff5a1f")!).filter(({ own }) => own)).toMatchObject([{ hex: "#ff5a1f" }]);
  });
});

describe("words and lines", () => {
  test("cases", () => {
    expect(convertLines("userID\nXMLHttpRequest", "snake")).toBe("user_id\nxml_http_request");
    expect(convertLines("hello big-world 2", "camel")).toBe("helloBigWorld2");
    expect(convertLines("the lord of the rings", "title")).toBe("The Lord of the Rings");
    expect(convertLines("HELLO. HOW ARE YOU?", "sentence")).toBe("Hello. How are you?");
    expect(slugOf("Crème brûlée & Straße, 100%!")).toBe("creme-brulee-and-strasse-100-percent");
    expect(slugOf("नमस्ते दुनिया")).toBe("नमस्ते-दुनिया");
  });
  test("steps run in order and count", () => {
    const steps = (...list: [StepId, string?][]) => list.map(([id, value = ""]) => ({ id, value, on: true }));
    expect(runSteps(" b\na\n\na\nfile10\nfile2", steps(["trim"], ["empty"], ["unique"], ["sort"]))).toEqual({ output: "a\nb\nfile2\nfile10", counts: [6, 5, 4, 4] });
    expect(runSteps("a,b", steps(["split", ","], ["before", "'"], ["after", "'"], ["join", "\\t"])).output).toBe("'a'\t'b'");
    expect(runSteps("x1\ny\nx2", steps(["keep", "/x\\d/"], ["number", ") "])).output).toBe("1) x1\n2) x2");
    expect(runSteps("a(\nb", steps(["drop", "/(/"])).output).toBe("a(\nb");
  });
  test("a seed always gives the same order", () => {
    const list = Array.from({ length: 50 }, (_, i) => i);
    expect(shuffle([...list], seeded(7))).toEqual(shuffle([...list], seeded(7)));
    expect(shuffle([...list], seeded(7))).not.toEqual(shuffle([...list], seeded(8)));
  });
});

describe("mock data", () => {
  const ask = (more: Partial<MockQuestion> = {}) => makeData({ columns: writeColumns([newColumn("id"), newColumn("name"), newColumn("email"), { ...newColumn("text"), gaps: 50 }]), rows: 40, seed: "chai", region: "indian", form: "json", table: "people", ...more });
  test("repeats with the same seed, and a row fits together", () => {
    expect(ask().output).toBe(ask().output);
    expect(ask({ seed: "tea" }).output).not.toBe(ask().output);
    const rows = JSON.parse(ask().output) as { id: number; name: string; email: string; note: string | null }[];
    expect(rows).toHaveLength(40);
    expect(rows.every(({ name, email }) => email.startsWith(name.toLowerCase().replace(" ", ".")))).toBe(true);
    expect(rows.some(({ note }) => note === null)).toBe(true);
  });
  test("SQL escapes and splits", () => {
    const { output } = ask({ form: "sql", columns: writeColumns([{ kind: "list", name: "my col", value: "it's", gaps: 0 }]), rows: 501 });
    expect(output).toContain(`"my col" VARCHAR(255)`);
    expect(output).toContain("('it''s')");
    expect(output.match(/INSERT INTO/g)).toHaveLength(2);
  });
});

describe("chmod and QR", () => {
  test("file modes in every form", () => {
    const mode = (text: string, start = 0) => toOctal(readMode(text, start).value ?? -1);
    expect(mode("0755")).toBe("755");
    expect(mode("-rwxr-sr-t 1 root")).toBe("3755");
    expect(mode("chmod -R u+x,go-w file", 0o666)).toBe("744");
    expect(mode("a=r", 0o777)).toBe("444");
    expect(toLetters(0o4644)).toBe("rwSr--r--");
    expect(toSymbols(0o640)).toBe("u=rw,g=r,o=");
    expect(readMode("789").trouble?.message).toMatch(/0 to 7/);
  });
  test("QR contents", () => {
    const fields: QrFields = { text: "", ssid: "Tea;Room", password: 'a"b', security: "WPA", hidden: true, name: "Asha Verma", phone: "+91 98765", email: "", company: "", web: "", subject: "", message: "" };
    expect(contentOf("wifi", fields)).toBe('WIFI:T:WPA;S:Tea\\;Room;P:a\\"b;H:true;;');
    expect(contentOf("contact", fields)).toBe("BEGIN:VCARD\nVERSION:3.0\nN:Verma;Asha;;;\nFN:Asha Verma\nTEL;TYPE=CELL:+9198765\nEND:VCARD");
    expect(pathOf([[true, true, false], [false, false, true]])).toBe("M0 0h2v1H0zM2 1h1v1H2z");
  });
});
