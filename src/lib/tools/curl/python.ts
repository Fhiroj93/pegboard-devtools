import type { HttpRequest } from "./parse";
import { isUnique, jsonOf, literal, toPieces, typeOf, withoutType } from "./values";

type Secrets = ReadonlyMap<string, string>;

const quote = (text: string) => JSON.stringify(text);
const dialect = { key: quote, text: quote, words: ["True", "False", "None"], step: "    " } as const;

function text(value: string, secrets: Secrets): string {
  const pieces = toPieces(value, secrets);
  if (pieces.length === 1) return "env" in pieces[0] ? `os.environ["${pieces[0].env}"]` : quote(value);
  return `f"${pieces.map((piece) => ("env" in piece ? `{os.environ['${piece.env}']}` : quote(piece.text).slice(1, -1).replace(/[{}]/g, "$&$&"))).join("")}"`;
}

const dict = (pairs: readonly (readonly [string, string])[], secrets: Secrets) => `{\n${pairs.map(([name, value]) => `        ${quote(name)}: ${text(value, secrets)},`).join("\n")}\n    }`;
const known = new Set(["get", "post", "put", "patch", "delete", "head", "options"]);

export function writePython(request: HttpRequest, secrets: Secrets): string {
  const { body, login } = request;
  const json = jsonOf(request);
  let headers = request.headers;
  const options: string[] = [];
  if (json) {
    // `json=` sets the header as well.
    if (/^application\/json$/i.test(typeOf(request))) headers = withoutType(request);
    options.push(`json=${literal(json, 0, "    ", dialect)}`);
  } else if (body?.kind === "form") {
    if (typeOf(request) === "application/x-www-form-urlencoded") headers = withoutType(request);
    options.push(isUnique(body.pairs) ? `data=${dict(body.pairs, secrets)}` : `data=[\n${body.pairs.map(([name, value]) => `        (${quote(name)}, ${text(value, secrets)}),`).join("\n")}\n    ]`);
  } else if (body?.kind === "parts") {
    headers = withoutType(request);
    const files = body.parts.filter((part) => part.isFile);
    const fields = body.parts.filter((part) => !part.isFile);
    if (fields.length) options.push(`data=${dict(fields.map(({ name, value }) => [name, value]), secrets)}`);
    if (files.length) options.push(`files={\n${files.map(({ name, value }) => `        ${quote(name)}: open(${quote(value)}, "rb"),`).join("\n")}\n    }`);
  } else if (body?.kind === "file") options.push(`data=open(${quote(body.path)}, "rb")`);
  else if (body) options.push(`data=${quote(body.text)}${/[^\x00-\x7f]/.test(body.text) ? ".encode()" : ""}`);
  if (login) options.push(`auth=(${login.map((part) => text(part, secrets)).join(", ")})`);
  if (headers.length) options.unshift(`headers=${dict(headers, secrets)}`);
  if (request.insecure) options.push("verify=False");
  if (request.proxy) options.push(`proxies={"http": ${quote(request.proxy)}, "https": ${quote(request.proxy)}}`);
  // Without a limit, requests waits for ever when the server does not answer.
  options.push(`timeout=${request.timeout ?? 30}`);

  const method = request.method.toLowerCase();
  const call = known.has(method) ? `requests.${method}(` : `requests.request(\n    ${quote(request.method)},`;
  const code = `response = ${call}\n    ${[text(request.url, secrets), ...options].join(",\n    ")},\n)\nresponse.raise_for_status()\n${method === "head" ? "print(response.headers)" : "print(response.json())"}`;
  return `${code.includes("os.environ") ? "import os\n\n" : ""}import requests\n\n${code}`;
}
