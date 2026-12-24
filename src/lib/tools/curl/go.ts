import type { HttpRequest } from "./parse";
import { fileName, textOf, toPieces } from "./values";

type Secrets = ReadonlyMap<string, string>;

const quote = (text: string) => (text.includes('"') && !/[`\r]/.test(text) ? `\`${text}\`` : JSON.stringify(text));
const text = (value: string, secrets: Secrets) =>
  toPieces(value, secrets)
    .map((piece) => ("env" in piece ? `os.Getenv("${piece.env}")` : quote(piece.text)))
    .join(" + ");
const stop = (pad = "\t") => `${pad}if err != nil {\n${pad}\tlog.Fatal(err)\n${pad}}`;

export function writeGo(request: HttpRequest, secrets: Secrets): string {
  const { body, login } = request;
  const uses = new Set(["fmt", "io", "log", "net/http", "time"]);
  const lines: string[] = [];
  let source = "nil";
  let headers = request.headers;
  const plain = textOf(body);
  if (plain !== null) {
    uses.add("strings");
    lines.push(`\tbody := strings.NewReader(${quote(plain)})`);
    source = "body";
  } else if (body?.kind === "file") {
    uses.add("os");
    lines.push(`\tbody, err := os.Open(${quote(body.path)})`, stop(), "\tdefer body.Close()", "");
    source = "body";
  } else if (body?.kind === "parts") {
    uses.add("bytes").add("mime/multipart");
    lines.push("\tbody := &bytes.Buffer{}", "\tform := multipart.NewWriter(body)");
    for (const { name, value, isFile } of body.parts) {
      if (!isFile) lines.push(`\tform.WriteField(${quote(name)}, ${text(value, secrets)})`);
      else {
        uses.add("os");
        lines.push("\t{", `\t\tfile, err := os.Open(${quote(value)})`, stop("\t\t"), "\t\tdefer file.Close()", `\t\tpart, err := form.CreateFormFile(${quote(name)}, ${quote(fileName(value))})`, stop("\t\t"), "\t\tio.Copy(part, file)", "\t}");
      }
    }
    lines.push("\tform.Close()", "");
    source = "body";
    headers = headers.filter(([name]) => name.toLowerCase() !== "content-type");
  }
  const call = `http.NewRequest(${quote(request.method)}, ${text(request.url, secrets)}, ${source})`;
  lines.push(`\trequest, err := ${call}`, stop());
  for (const [name, value] of headers) lines.push(name.toLowerCase() === "host" ? `\trequest.Host = ${text(value, secrets)}` : `\trequest.Header.Set(${quote(name)}, ${text(value, secrets)})`);
  if (body?.kind === "parts") lines.push('\trequest.Header.Set("Content-Type", form.FormDataContentType())');
  if (login) lines.push(`\trequest.SetBasicAuth(${login.map((part) => text(part, secrets)).join(", ")})`);
  lines.push("", `\tclient := &http.Client{Timeout: ${request.timeout ?? 30} * time.Second}`, "\tresponse, err := client.Do(request)", stop(), "\tdefer response.Body.Close()", "", "\tcontent, err := io.ReadAll(response.Body)", stop(), "\tfmt.Println(response.Status)", "\tfmt.Println(string(content))");
  const code = lines.join("\n");
  if (code.includes("os.Getenv")) uses.add("os");
  return `package main\n\nimport (\n${[...uses].sort().map((name) => `\t"${name}"`).join("\n")}\n)\n\nfunc main() {\n${code}\n}`;
}
