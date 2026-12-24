"use client";

import { percentDecode } from "./percent";
import type { UrlParts } from "./logic";

/** The address sawn into its pieces, each with its name below. */
export function Pieces({ parts }: { parts: UrlParts }) {
  const { scheme, slashes, login, host, port, path, query, fragment } = parts;
  const pieces: [text: string, name: string, note?: string][] = [];
  if (scheme) pieces.push([`${scheme}:${slashes ? "//" : ""}`, "Scheme"]);
  if (login) pieces.push([`${login.replace(/:.*/, ":••••")}@`, "Login"]);
  if (host) pieces.push([host, "Host"]);
  if (port) pieces.push([`:${port}`, "Port"]);
  if (path) pieces.push([percentDecode(path).text, "Path"]);
  if (query !== null) pieces.push([`?${percentDecode(query.replaceAll("+", " ")).text}`, "Query"]);
  if (fragment !== null) pieces.push([`#${percentDecode(fragment).text}`, "Fragment", "stays in the browser"]);
  return (
    <dl className="pieces">
      {pieces.map(([text, name, note]) => (
        <div key={name} className="piece" data-part={name.toLowerCase()}>
          <dt>
            {name}
            {note && <small>, {note}</small>}
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
