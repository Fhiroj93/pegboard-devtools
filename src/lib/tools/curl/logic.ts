import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { listWords, plural } from "@/lib/words";
import { writeGo } from "./go";
import { writeAxios, writeFetch } from "./javascript";
import { parseCurl, type HttpRequest } from "./parse";
import { writePython } from "./python";
import { dropNoise, hideSecrets, secretsIn } from "./secrets";
import { writeCurl } from "./tidy";

export const targets = { fetch: "fetch", axios: "axios", python: "Python", go: "Go", curl: "Tidy cURL" } as const;
export type Target = keyof typeof targets;

const writers: Record<Target, (request: HttpRequest, secrets: ReadonlyMap<string, string>) => string> = { fetch: writeFetch, axios: writeAxios, python: writePython, go: writeGo, curl: writeCurl };

export interface CurlQuestion {
  text: string;
  target: Target;
  /** Leaves out the headers that browsers add by themselves. */
  lean: boolean;
  /** Writes names of environment variables in place of keys and passwords. */
  hide: boolean;
}

export interface CurlAnswer {
  output: string;
  request: HttpRequest | null;
  trouble?: Trouble;
  remarks: Remark[];
}

export function convertCurl({ text, target, lean, hide }: CurlQuestion): CurlAnswer {
  if (!text.trim()) return { output: "", request: null, remarks: [] };
  const { value, trouble } = parseCurl(text);
  if (!value) return { output: "", request: null, trouble, remarks: [] };
  const remarks = [...value.remarks];
  const { request, dropped } = lean ? dropNoise(value.request) : { request: value.request, dropped: 0 };
  if (dropped) remarks.push({ text: `Left out ${plural(dropped, "header")} that a browser adds by itself.` });
  const secrets = secretsIn(request);
  const { names } = hide ? hideSecrets(request) : { names: new Map<string, string>() };
  if (secrets.length && !hide) remarks.push({ text: `This request carries a secret (${listWords(secrets)}). Take it out before you share or save the code.` });
  if (names.size) remarks.push({ text: `Set ${listWords([...names.values()])} in your environment before you run this.` });
  if (request.insecure && target !== "python" && target !== "curl") remarks.push({ text: "curl was told not to check the certificate (-k). This code does check it, which is what you want." });
  if (request.proxy && target !== "python" && target !== "curl") remarks.push({ text: `curl goes through the proxy ${request.proxy}. This code does not.` });
  return { output: writers[target](request, names), request, remarks };
}
