import type { HttpRequest } from "./parse";

/** Headers that a browser adds by itself. A program works without them. */
const NOISE = /^(?:sec-.*|accept-language|accept-encoding|cache-control|pragma|priority|user-agent|dnt|upgrade-insecure-requests|connection|content-length|host|te|origin|referer|accept|if-none-match|if-modified-since)$/i;
const SECRET = /^(?:authorization|cookie|proxy-authorization|x-.*(?:key|token|secret|auth).*|api-?key|token|x-csrf.*)$/i;

/** A word in curly brackets stands for a value from the environment. Each language writes that in its own way. */
export interface Hidden {
  request: HttpRequest;
  /** Name of the variable for each secret. */
  names: Map<string, string>;
}

const isNoise = ([name, value]: [string, string]) => NOISE.test(name) && !(name.toLowerCase() === "accept" && !/\*\/\*/.test(value));

export function dropNoise(request: HttpRequest): { request: HttpRequest; dropped: number } {
  const headers = request.headers.filter((header) => !isNoise(header));
  return { request: { ...request, headers }, dropped: request.headers.length - headers.length };
}

export const secretsIn = (request: HttpRequest) => [...request.headers.filter(([name]) => SECRET.test(name)).map(([name]) => name), ...(request.login?.[1] ? ["the password"] : [])];

/** Replaces keys, tokens and cookies by marks, so that the code can be shown to others. */
export function hideSecrets(request: HttpRequest): Hidden {
  const names = new Map<string, string>();
  const hide = (value: string, name: string) => {
    let free = name;
    for (let i = 2; [...names.values()].includes(free); i++) free = `${name}_${i}`;
    names.set(value, free);
  };
  for (const [name, value] of request.headers) {
    if (!SECRET.test(name)) continue;
    const scheme = /^(Bearer|Basic|Token|Bot)\s+(.+)$/i.exec(value);
    hide(scheme ? scheme[2] : value, name.toLowerCase() === "authorization" ? "API_TOKEN" : name.toLowerCase() === "cookie" ? "COOKIE" : name.toUpperCase().replace(/[^A-Z\d]+/g, "_").replace(/^X_/, ""));
  }
  if (request.login?.[1]) hide(request.login[1], "API_PASSWORD");
  return { request, names };
}
