"use client";

import { useDeferredValue, useState } from "react";
import { useMoment } from "@/components/bench/buttons";
import { TextField } from "@/components/bench/controls";
import { copyText } from "@/lib/browser";
import { entities } from "@/lib/text/entities";
import { plural } from "@/lib/words";
import "./table.css";

/** Signs people look for most, shown before anyone searches. */
const usual = new Set("nbsp copy reg trade euro pound yen cent sect para deg plusmn times divide frac12 frac14 hellip mdash ndash lsquo rsquo ldquo rdquo laquo raquo bull middot larr rarr uarr darr harr infin ne le ge asymp".split(" "));

/** All names that every browser knows. A click copies one. */
export function EntityTable() {
  const [asked, ask] = useState("");
  const [copied, say] = useMoment();
  const query = useDeferredValue(asked.trim().toLowerCase());
  const shown = entities.filter(({ name, sign, words, code }) => (query ? name.toLowerCase().includes(query) || words.includes(query) || sign === asked.trim() || String(code) === query || code.toString(16) === query : usual.has(name)));
  return (
    <section className="entities" aria-labelledby="entities-title">
      <h2 id="entities-title">Find a sign</h2>
      <TextField label="Name, sign or number" type="search" placeholder="arrow, €, 8364" value={asked} onChange={ask} hint={query ? plural(shown.length, "sign") : `The usual ones. Search to see all ${entities.length}.`} />
      <ul>
        {shown.map(({ name, sign, words }) => (
          <li key={name}>
            <button type="button" title={words} onClick={async () => (await copyText(`&${name};`)) && say(name)} data-done={copied === name || undefined}>
              <b>{sign.trim() ? sign : "␣"}</b>
              <span>{copied === name ? "Copied" : `&${name};`}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">
        {copied && `Copied &${copied};`}
      </p>
    </section>
  );
}
