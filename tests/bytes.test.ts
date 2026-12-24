import { describe, expect, test } from "vitest";
import { fromBase64, toBase64 } from "@/lib/bytes/base64";
import { findDataUri, readDataUri, svgUri } from "@/lib/bytes/data-uri";
import { sniffBytes } from "@/lib/bytes/sniff";
import { bitsNeeded, factsAbout, group, readNumber, store, writeNumber } from "@/lib/tools/number-bases/logic";
import { convertSvg, type SvgQuestion } from "@/lib/tools/svg-jsx/logic";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("Base64", () => {
  test("round trip for any length", () => {
    for (const size of [0, 1, 2, 3, 40_000]) {
      const data = Uint8Array.from({ length: size }, (_, i) => (i * 7) % 256);
      expect(fromBase64(toBase64(data)).value).toEqual(data);
      expect(fromBase64(toBase64(data, true)).value).toEqual(data);
    }
  });

  test("takes line breaks and missing = signs, reports the rest", () => {
    expect(fromBase64("aGVs\nbG8").value).toEqual(bytes("hello"));
    expect(fromBase64("aGVs bG8!").trouble).toMatchObject({ column: 9 });
    expect(fromBase64("aGk=aGk=").trouble?.message).toMatch(/very end/);
    expect(fromBase64("aGVsb").trouble?.message).toMatch(/missing/);
  });
});

describe("data URIs", () => {
  test("are found inside other code", () => {
    expect(findDataUri("a{background:url(data:image/png;base64,iVBORw0KGgo=)}")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(findDataUri(`<img src="data:image/svg+xml,%3Csvg a='1'/%3E" alt="">`)).toBe("data:image/svg+xml,%3Csvg a='1'/%3E");
    expect(findDataUri("nothing: here, really")).toBeNull();
  });

  test("are read with their type, or by their first bytes", () => {
    expect(readDataUri("data:image/png;base64,iVBORw0KGgo=").value).toMatchObject({ type: "image/png", isBase64: true });
    expect(readDataUri("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAf").value?.type).toBe("image/png");
    expect(new TextDecoder().decode(readDataUri("data:,Hello%20you").value?.bytes)).toBe("Hello you");
    expect(readDataUri("data:image/png;base64,").trouble?.message).toMatch(/empty/);
    expect(readDataUri("hello").trouble?.message).toMatch(/no data URI/);
  });

  test("SVG stays readable", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg">\n  <path fill="#f00" d="M0 0"/>\n</svg>';
    const uri = svgUri(svg);
    expect(uri).toContain("fill='%23f00'");
    expect(new TextDecoder().decode(readDataUri(uri).value?.bytes)).toBe(svg.replace(/>\s+</g, "><").replaceAll('"', "'"));
  });

  test("first bytes say what a file is", () => {
    expect(sniffBytes(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ending).toBe("jpg");
    expect(sniffBytes(bytes('<?xml version="1.0"?>\n<svg xmlns="x"/>'))?.ending).toBe("svg");
    expect(sniffBytes(bytes("BMW is a car"))).toBeNull();
  });
});

describe("number bases", () => {
  const read = (text: string, base = 10) => readNumber(text, base).value?.value;

  test("reads prefixes, gaps and signs", () => {
    expect(read("0xFF")).toBe(255n);
    expect(read("-0b1010")).toBe(-10n);
    expect(read("1,000_000 000")).toBe(1_000_000_000n);
    expect(read("ff", 16)).toBe(255n);
    expect(read("0b1", 16)).toBe(177n);
    expect(read("zz", 36)).toBe(1295n);
  });

  test("points at the wrong digit", () => {
    expect(readNumber("128", 8).trouble).toMatchObject({ message: "8 is not a digit in octal.", column: 3 });
    expect(readNumber("3.5", 10).trouble).toMatchObject({ message: "Only whole numbers work here.", column: 2 });
    expect(readNumber("0x", 10).trouble?.message).toMatch(/no number/);
  });

  test("any size, exactly", () => {
    const big = "123456789012345678901234567890123456789012345678901234567890";
    expect(writeNumber(read(big)!, 10)).toBe(big);
    expect(read(writeNumber(read(big)!, 7), 7)).toBe(read(big));
  });

  test("a fixed number of bits", () => {
    expect(store(-1n, 8, true)).toEqual({ pattern: 255n, value: -1n, cut: false });
    expect(store(255n, 8, true)).toEqual({ pattern: 255n, value: -1n, cut: false });
    expect(store(300n, 8, false)).toEqual({ pattern: 44n, value: 44n, cut: true });
    expect([bitsNeeded(255n), bitsNeeded(256n), bitsNeeded(-128n), bitsNeeded(-129n)]).toEqual([8, 16, 16, 16]);
  });

  test("groups and facts", () => {
    expect(group("11111111", 2)).toBe("1111 1111");
    expect(group("-1234567", 10)).toBe("-1 234 567");
    const facts = Object.fromEntries(factsAbout(0x48656c6cn, 0x48656c6cn, 32).map(({ name, value }) => [name, value]));
    expect(facts).toMatchObject({ Bytes: "48 65 6c 6c", "Bytes, last one first": "6c 6c 65 48", "As letters": "Hell" });
    expect(factsAbout(1078530011n, 1078530011n, 32).find(({ name }) => name === "As a 32-bit float")?.value).toBe("3.1415927");
  });
});

const jsx = (text: string, more: Partial<SvgQuestion> = {}) => convertSvg({ text, output: "tsx", name: "bell icon", currentColour: true, fluid: true, round: true, ...more });

describe("SVG to JSX", () => {
  const messy = `<?xml version="1.0"?>
<!-- Made with a drawing program -->
<svg width="24" height="24" xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="x" inkscape:version="1" id="Layer_1">
  <metadata>x</metadata>
  <g><g></g></g>
  <path class="a" style="stroke-width:2;fill:#123456" stroke="#FF0000" stroke-linecap="round" d="M1.23456 2.5L10 3" onclick="x()"/>
</svg>`;

  test("writes a clean component", () => {
    expect(jsx(messy).output).toBe(`import type { SVGProps } from "react";

export function BellIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden {...props}>
      <path
        className="a"
        style={{ strokeWidth: "2", fill: "currentColor" }}
        stroke="currentColor"
        strokeLinecap="round"
        d="M1.23 2.5L10 3"
      />
    </svg>
  );
}`);
  });

  test("keeps ids that are used, in gradients for example", () => {
    const { output, remarks } = jsx('<svg viewBox="0 0 1 1"><defs><linearGradient id="g"/></defs><rect id="r" fill="url(#g)"/></svg>');
    expect(output).toContain('<linearGradient id="g" />');
    expect(output).toContain('<rect fill="url(#g)" />');
    expect(remarks).toHaveLength(1);
  });

  test("clean SVG, original colours and sizes", () => {
    expect(jsx(messy, { output: "svg", currentColour: false, fluid: false, round: false }).output).toBe('<svg width="24" height="24" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  <path class="a" style="stroke-width:2;fill:#123456" stroke="#FF0000" stroke-linecap="round" d="M1.23456 2.5L10 3"/>\n</svg>');
  });

  test("text, curly brackets and styles survive", () => {
    const { output } = jsx('<svg viewBox="0 0 1 1"><title>A &amp; B</title><style>.a{fill:red}</style><text>x {y}</text></svg>');
    expect(output).toContain("<title>A & B</title>");
    expect(output).toContain("<style>{`.a{fill:red}`}</style>");
    expect(output).toContain('<text>{"x {y}"}</text>');
    expect(output).not.toContain("aria-hidden");
  });

  test("anything else gets an answer", () => {
    expect(jsx("<div/>").trouble?.message).toMatch(/not a picture/);
    expect(jsx("<svg><path></svg>").trouble?.line).toBe(1);
  });
});
