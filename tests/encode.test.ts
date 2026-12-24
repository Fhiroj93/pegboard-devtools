import { describe, expect, test } from "vitest";
import { toBase64 } from "@/lib/bytes/base64";
import { guessBase64, workBase64, type Base64Question } from "@/lib/tools/base64/logic";
import { decodeEntities, encodeEntities, guessEntities } from "@/lib/tools/html-entities/logic";
import { readToken, remarksAbout, spanOf } from "@/lib/tools/jwt/logic";
import { verifyToken } from "@/lib/tools/jwt/verify";
import { joinUrl, looksLikeUrl, nestedUrl, readQuery, remarksAbout as urlRemarks, splitUrl, withParams } from "@/lib/tools/url/logic";
import { percentDecode, percentEncode } from "@/lib/tools/url/percent";

const base64 = (text: string, more: Partial<Base64Question> = {}) => workBase64({ text, mode: "encode", urlSafe: false, wrap: false, each: false, ...more });

describe("Base64 tool", () => {
  test("both ways, with every option", () => {
    expect(base64("नमस्ते?>").output).toBe("4KSo4KSu4KS44KWN4KSk4KWHPz4=");
    expect(base64("??>>", { urlSafe: true }).output).toBe("Pz8-Pg");
    expect(base64("x".repeat(60), { wrap: true }).output.split("\n").map((line) => line.length)).toEqual([76, 4]);
    expect(base64("Zm9v\nYmFy", { mode: "decode", each: true }).output).toBe("foo\nbar");
    expect(base64("Zm9v\nY!", { mode: "decode", each: true }).trouble?.line).toBe(2);
  });
  test("strips what stands around it and recognises files", () => {
    expect(base64("Authorization: Basic YXNoYTpjaGFp", { mode: "decode" })).toMatchObject({ output: "asha:chai", remarks: [{ text: expect.stringMatching(/not a lock/) }] });
    expect(base64("iVBORw0KGgoAAAANSUhEUg==", { mode: "decode" }).kind?.ending).toBe("png");
  });
  test("only says decode when it is sure", () => {
    expect(guessBase64("eyJhIjoxfQ==")).toBe("decode");
    expect(guessBase64("internationalisation")).not.toBe("decode");
    expect(guessBase64("Hello, world")).toBe("encode");
    expect(guessBase64("password")).not.toBe("decode");
  });
});

describe("addresses", () => {
  const address = "https://asha:pw@shop.example:8443/tea%20house?q=a+b&utm_source=x&next=https%3A%2F%2Fb.example%2F%3Fp%3D1#top";
  test("come apart and go back together unchanged", () => {
    expect(splitUrl(address)).toMatchObject({ scheme: "https", login: "asha:pw", host: "shop.example", port: "8443", path: "/tea%20house", fragment: "top" });
    for (const text of [address, "mailto:a@b.example?subject=Hi", "example.com:8080/x", "/path?x=1", "http://[::1]:3000/", "https://a.example?", ""]) expect(joinUrl(splitUrl(text))).toBe(text);
  });
  test("untouched parameters keep their spelling", () => {
    const params = readQuery(splitUrl(address).query);
    expect(params.map(({ name, value }) => [name, value])).toEqual([["q", "a b"], ["utm_source", "x"], ["next", "https://b.example/?p=1"]]);
    expect(withParams(address, params.slice(0, 1))).toBe("https://asha:pw@shop.example:8443/tea%20house?q=a+b#top");
    expect(nestedUrl(params[2].value)).toBe("https://b.example/?p=1");
  });
  test("remarks", () => {
    const text = urlRemarks(address, readQuery(splitUrl(address).query)).map((remark) => remark.text).join(" ");
    expect(text).toMatch(/password/);
    expect(text).toMatch(/1 parameter only follows/);
    expect(urlRemarks("https://bücher.example/", [])[0].text).toMatch(/xn--bcher-kva/);
  });
  test("are told apart from text", () => {
    for (const text of ["https://a.example/x y?z", "example.com/a", "a=1&b=2", "localhost:3000"]) expect(looksLikeUrl(text)).toBe(text !== "https://a.example/x y?z" && text !== "localhost:3000");
    expect(looksLikeUrl("Tea & biscuits")).toBe(false);
  });
  test("percent signs", () => {
    expect(percentEncode("a b&ü(1)", "value")).toBe("a%20b%26%C3%BC%281%29");
    expect(percentEncode("a b", "form")).toBe("a+b");
    expect(percentEncode("https://a.example/x y", "address")).toBe("https://a.example/x%20y");
    expect(percentEncode("\ud83d", "value")).toBe("%EF%BF%BD");
    expect(percentDecode("100% a%20b").trouble).toMatchObject({ column: 4 });
    expect(percentDecode("caf%E9")).toMatchObject({ text: "café", old: true });
  });
});

describe("HTML entities", () => {
  test("both ways", () => {
    expect(encodeEntities("<a b='1'>é & ₹", "needed", "names")).toBe("&lt;a b=&#39;1&#39;&gt;é &amp; ₹");
    expect(encodeEntities("é👋", "foreign", "hex")).toBe("&#xE9;&#x1F44B;");
    expect(decodeEntities("&eacute;&#128;&#x1F44B;&lt &foo; &#0;")).toMatchObject({ output: "é€👋&lt &foo; \ufffd", unknown: ["&foo;"] });
    expect(decodeEntities("?a=1&copy=2").output).toBe("?a=1&copy=2");
    expect(guessEntities("a &amp; b")).toBe("decode");
    expect(guessEntities("a & b")).toBe("encode");
  });
});

describe("JWT", () => {
  const part = (value: unknown) => toBase64(new TextEncoder().encode(JSON.stringify(value)), true);
  const signed = async (header: object, payload: object, algorithm: AlgorithmIdentifier | EcdsaParams, key: CryptoKey) => {
    const body = `${part(header)}.${part(payload)}`;
    return `${body}.${toBase64(new Uint8Array(await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(body))), true)}`;
  };
  test("reads tokens and says what is wrong", () => {
    const token = `Bearer ${part({ alg: "none" })}.${part({ exp: 1700000000000, password: "x" })}.`;
    const { value } = readToken(token);
    expect(spanOf(value!.payload, 0).end).toBe(1700000000000);
    expect(remarksAbout(value!).map(({ text }) => text).join(" ")).toMatch(/anyone could have written.*password.*milliseconds/);
    expect(readToken("a.b").trouble?.message).toMatch(/2 parts/);
    expect(readToken("a.b.c.d.e").trouble?.message).toMatch(/encrypted/);
    expect(readToken(`${toBase64(new TextEncoder().encode("{alg:1}"), true)}.e30.`).trouble?.message).toMatch(/header is not valid JSON/);
  });
  test("checks a shared secret", async () => {
    const sample = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    const { value } = readToken(sample);
    expect((await verifyToken(value!, "your-256-bit-secret")).state).toBe("right");
    expect((await verifyToken(value!, "other")).state).toBe("wrong");
    expect((await verifyToken(value!, "-----BEGIN PUBLIC KEY-----")).message).toMatch(/tricked/);
  });
  test("checks key pairs in PEM and JWKS form", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const token = readToken(await signed({ alg: "ES256", kid: "a" }, { sub: "1" }, { name: "ECDSA", hash: "SHA-256" }, pair.privateKey)).value!;
    const pem = `-----BEGIN PUBLIC KEY-----\n${toBase64(new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)))}\n-----END PUBLIC KEY-----`;
    const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "a", use: "sig" };
    expect((await verifyToken(token, pem)).state).toBe("right");
    expect((await verifyToken(token, JSON.stringify({ keys: [{ kid: "b" }, jwk] }))).state).toBe("right");
    expect((await verifyToken(token, JSON.stringify({ keys: [{ kid: "b" }, { kid: "c" }] }))).message).toMatch(/None of these 2 keys/);
    expect((await verifyToken(token, "-----BEGIN PRIVATE KEY-----\nAA==\n-----END PRIVATE KEY-----")).message).toMatch(/private key/);
  });
});
