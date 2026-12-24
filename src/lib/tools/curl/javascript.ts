import type { HttpRequest } from "./parse";
import { fileName, hasLongNumbers, isUnique, jsonOf, literal, toPieces, typeOf, withoutType } from "./values";

type Secrets = ReadonlyMap<string, string>;

const quote = (text: string) => JSON.stringify(text);
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : quote(name));

function text(value: string, secrets: Secrets): string {
  const pieces = toPieces(value, secrets);
  if (pieces.length === 1) return "env" in pieces[0] ? `process.env.${pieces[0].env}` : quote(value);
  return `\`${pieces.map((piece) => ("env" in piece ? `\${process.env.${piece.env}}` : piece.text.replace(/[`\\$]/g, "\\$&"))).join("")}\``;
}

const dialect = { key, text: quote, words: ["true", "false", "null"], step: "  " } as const;

const object = (pairs: readonly (readonly [string, string])[], pad: string, secrets: Secrets) => `{\n${pairs.map(([name, value]) => `${pad}  ${key(name)}: ${text(value, secrets)},`).join("\n")}\n${pad}}`;

/** The body in code, with the lines that have to stand before the request and the headers that stay. */
function writeBody(request: HttpRequest, secrets: Secrets) {
  const { body } = request;
  const before: string[] = [];
  const imports: string[] = [];
  const json = jsonOf(request);
  if (!body) return { code: "", isJson: false, before, imports, headers: request.headers };
  if (body.kind === "file") {
    imports.push('import { readFile } from "node:fs/promises";');
    return { code: `await readFile(${quote(body.path)})`, isJson: false, before, imports, headers: request.headers };
  }
  if (body.kind === "parts") {
    before.push("const form = new FormData();");
    if (body.parts.some((part) => part.isFile)) imports.push('import { openAsBlob } from "node:fs";');
    for (const { name, value, isFile } of body.parts) before.push(isFile ? `form.append(${quote(name)}, await openAsBlob(${quote(value)}), ${quote(fileName(value))});` : `form.append(${quote(name)}, ${text(value, secrets)});`);
    // The browser and Node write this header themselves, with the border between the parts.
    return { code: "form", isJson: false, before, imports, headers: withoutType(request) };
  }
  if (body.kind === "form") {
    const pairs = isUnique(body.pairs) ? object(body.pairs, "  ", secrets) : `[\n${body.pairs.map(([name, value]) => `    [${quote(name)}, ${text(value, secrets)}],`).join("\n")}\n  ]`;
    return { code: `new URLSearchParams(${pairs})`, isJson: false, before, imports, headers: typeOf(request) === "application/x-www-form-urlencoded" ? withoutType(request) : request.headers };
  }
  if (json && !hasLongNumbers(json)) return { code: literal(json, 0, "  ", dialect), isJson: true, before, imports, headers: request.headers };
  return { code: quote(body.text), isJson: false, before, imports, headers: request.headers };
}

const join = (...parts: string[][]) =>
  parts
    .filter((part) => part.length)
    .map((part) => part.join("\n"))
    .join("\n\n");

export function writeFetch(request: HttpRequest, secrets: Secrets): string {
  const { code, isJson, before, imports, headers } = writeBody(request, secrets);
  const options: string[] = [];
  if (request.method !== "GET") options.push(`  method: ${quote(request.method)},`);
  const login = request.login && `  Authorization: \`Basic \${btoa(${request.login.some((part) => secrets.has(part)) ? `\`${request.login[0]}:\${process.env.${secrets.get(request.login[1])}}\`` : quote(request.login.join(":"))})}\`,`;
  if (headers.length || login) options.push(`  headers: {\n${[...headers.map(([name, value]) => `    ${key(name)}: ${text(value, secrets)},`), ...(login ? [`  ${login}`] : [])].join("\n")}\n  },`);
  if (code) options.push(`  body: ${isJson ? `JSON.stringify(${code})` : code},`);
  if (request.timeout) options.push(`  signal: AbortSignal.timeout(${request.timeout * 1000}),`);
  const call = `const response = await fetch(${text(request.url, secrets)}${options.length ? `, {\n${options.join("\n")}\n}` : ""});`;
  const check = "if (!response.ok) throw new Error(`The server answered with ${response.status}`);";
  return join(imports, before, [call, check, ...(request.method === "HEAD" ? [] : ["const data = await response.json();"])]);
}

export function writeAxios(request: HttpRequest, secrets: Secrets): string {
  const { code, before, imports, headers } = writeBody(request, secrets);
  const options = [`  method: ${quote(request.method.toLowerCase())},`, `  url: ${text(request.url, secrets)},`];
  if (headers.length) options.push(`  headers: ${object(headers, "  ", secrets)},`);
  if (request.login) options.push(`  auth: { username: ${text(request.login[0], secrets)}, password: ${text(request.login[1], secrets)} },`);
  if (code) options.push(`  data: ${code},`);
  if (request.timeout) options.push(`  timeout: ${request.timeout * 1000},`);
  return join(['import axios from "axios";', ...imports], before, [`const { data } = await axios({\n${options.join("\n")}\n});`]);
}
