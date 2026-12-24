import type { HttpRequest } from "./parse";
import { textOf, toPieces } from "./values";

type Secrets = ReadonlyMap<string, string>;

const single = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;
const text = (value: string, secrets: Secrets) => {
  const pieces = toPieces(value, secrets);
  return pieces.some((piece) => "env" in piece) ? `"${pieces.map((piece) => ("env" in piece ? `$${piece.env}` : piece.text.replace(/["\\$`]/g, "\\$&"))).join("")}"` : single(value);
};

/** The same command again, with one option per line and only the options that matter. */
export function writeCurl(request: HttpRequest, secrets: Secrets): string {
  const { body } = request;
  const usual = body ? "POST" : "GET";
  const lines = [`curl ${request.method === "HEAD" ? "--head " : request.method === usual ? "" : `--request ${request.method} `}${text(request.url, secrets)}`];
  if (request.follow) lines.push("--location");
  if (request.insecure) lines.push("--insecure");
  if (request.login) lines.push(`--user ${text(request.login.join(":"), secrets)}`);
  if (request.timeout) lines.push(`--max-time ${request.timeout}`);
  if (request.proxy) lines.push(`--proxy ${single(request.proxy)}`);
  for (const [name, value] of request.headers) if (!(body?.kind === "form" && name === "Content-Type" && value === "application/x-www-form-urlencoded")) lines.push(`--header ${text(`${name}: ${value}`, secrets)}`);
  if (body?.kind === "parts") for (const { name, value, isFile } of body.parts) lines.push(`--form ${single(`${name}=${isFile ? "@" : ""}${value}`)}`);
  else if (body?.kind === "file") lines.push(`--data-binary ${single(`@${body.path}`)}`);
  else if (body) lines.push(`--data-raw ${single(textOf(body)!)}`);
  return lines.join(" \\\n  ");
}
