import type { Remark } from "@/lib/remark";
import { plural } from "@/lib/words";
import { percentDecode, percentEncode } from "./percent";
import { trackerNote } from "./trackers";

export interface UrlParts {
  scheme: string;
  /** True for https://, false for mailto: */
  slashes: boolean;
  login: string;
  host: string;
  port: string;
  path: string;
  /** Without the "?". Null means that there is no "?" at all. */
  query: string | null;
  fragment: string | null;
}

/** The pattern comes from the standard (RFC 3986, appendix B). It fits every text, so nothing is ever refused. */
const SHAPE = /^(?:([a-z][a-z\d+.-]*):)?(\/\/[^/?#]*)?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/is;

export function splitUrl(address: string): UrlParts {
  const text = address.trim();
  // "example.com:8080/x" is not the scheme "example.com".
  const bare = /^[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:[/?#]|$)|^localhost(?::\d+)?(?:[/?#]|$)/i.test(text);
  const [, scheme = "", authority, path = "", query, fragment] = SHAPE.exec(bare ? `//${text}` : text)!;
  const [, login = "", host = "", port = ""] = /^(?:([^@]*)@)?(\[[^\]]*\]|[^:]*)(?::(\d*))?$/s.exec(authority?.slice(2) ?? "") ?? ["", "", authority?.slice(2) ?? ""];
  return { scheme, slashes: authority !== undefined && !bare, login, host, port, path, query: query ?? null, fragment: fragment ?? null };
}

export const joinUrl = ({ scheme, slashes, login, host, port, path, query, fragment }: UrlParts) =>
  `${scheme && `${scheme}:`}${slashes ? "//" : ""}${login && `${login}@`}${host}${port && `:${port}`}${path}${query === null ? "" : `?${query}`}${fragment === null ? "" : `#${fragment}`}`;

export interface Param {
  name: string;
  value: string;
  /** As it stands in the address. Kept, so that rows nobody touched do not change. */
  raw: string;
}

export function readQuery(query: string | null): Param[] {
  if (!query) return [];
  return query.split("&").map((raw) => {
    const cut = raw.indexOf("=");
    const [name, value] = cut < 0 ? [raw, ""] : [raw.slice(0, cut), raw.slice(cut + 1)];
    return { name: percentDecode(name, true).text, value: percentDecode(value, true).text, raw };
  });
}

export const writeParam = (name: string, value: string): string => `${percentEncode(name, "value")}=${percentEncode(value, "value")}`;
export const writeQuery = (params: readonly Param[]) => (params.length ? params.map(({ raw }) => raw).join("&") : null);

/** An address with other parameters and everything else as it was. */
export const withParams = (address: string, params: readonly Param[]) => joinUrl({ ...splitUrl(address), query: writeQuery(params) });

/** Is this an address, or only text that somebody wants to encode? */
export function looksLikeUrl(text: string): boolean {
  const start = text.trim().slice(0, 4000);
  if (!start || /\s/.test(start.replace(/[?#].*$/s, ""))) return false;
  return /^[a-z][a-z\d+.-]*:\/\/\S/i.test(start) || /^(?:mailto|tel|sms|geo|magnet):/i.test(start) || /^(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(start) || /^\/?[\w./-]*\?[\w.[\]%-]+=/.test(start) || /^[\w.[\]%-]+=[^&\s]*(?:&[\w.[\]%-]+=[^&\s]*)+$/.test(start);
}

/** "a=1&b=2" alone is a query. It gets its "?" so that it can be read like an address. */
export const asAddress = (text: string) => (/^[\w.[\]%-]+=[^&\s?]*(?:&|$)/.test(text.trim()) && !/^[a-z][a-z\d+.-]*:\/\//i.test(text.trim()) ? `?${text.trim()}` : text.trim());

const nestedAt = (value: string) => /^https?:\/\/\S+$/i.test(value) || /^https?%3A%2F%2F/i.test(value);
/** An address inside a parameter, as login pages and trackers have it. */
export const nestedUrl = (value: string) => (nestedAt(value) ? percentDecode(value).text : null);

/** What happens to the letters of a host such as münchen.de. */
export function asciiHost(host: string): string | null {
  if (!/[^\x20-\x7e]/.test(host)) return null;
  try {
    return new URL(`https://${host}`).hostname;
  } catch {
    return null;
  }
}

const portOf: Readonly<Record<string, string>> = { http: "80", https: "443", ftp: "21", ws: "80", wss: "443", ssh: "22" };

export function remarksAbout(address: string, params: readonly Param[]): Remark[] {
  const parts = splitUrl(address);
  const remarks: Remark[] = [];
  const say = (text: string) => remarks.push({ text });
  if (parts.login.includes(":")) say("There is a password in this address. It ends up in the browser history and in the logs of servers. Never send it around.");
  else if (parts.login && parts.slashes) say(`Everything before the @ is only a user name. The page comes from ${parts.host}. Fake links use this trick.`);
  const ascii = asciiHost(parts.host);
  if (ascii) say(`On the wire the host is written ${ascii}. Some letters of other alphabets look exactly like English ones, so check who sent you this.`);
  if (parts.scheme === "http" && !/^(?:localhost|127\.|10\.|192\.168\.|\[::1\])/.test(parts.host)) say("http without the s: everybody between you and the server can read and change the page.");
  if (parts.port && portOf[parts.scheme] === parts.port) say(`:${parts.port} is not needed, it is the usual port for ${parts.scheme}.`);
  const trackers = params.filter(({ name }) => trackerNote(name)).length;
  if (trackers) say(`${plural(trackers, "parameter only follows", "parameters only follow")} people around. The page works without ${trackers === 1 ? "it" : "them"}.`);
  if (/%25[\da-f]{2}/i.test(address)) say("%25 followed by two digits often means that something was encoded twice.");
  const names = params.map(({ name }) => name);
  const double = names.find((name, i) => names.indexOf(name) !== i);
  if (double !== undefined) say(`${double || "An empty name"} is there more than once. Servers do not agree on what that means: some take the first, some the last, some make a list.`);
  const broken = percentDecode(address).trouble;
  if (broken) say(`Column ${broken.column}: ${broken.message} ${broken.hint}`);
  if (/\s/.test(address.trim())) say("There is a space in the address. It has to be %20, or + in the part after the question mark.");
  if (address.length > 2000) say(`${address.length.toLocaleString("en")} characters. Some servers and programs stop at 2,000.`);
  return remarks;
}
