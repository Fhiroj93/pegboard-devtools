"use client";

import { useMemo, useRef, useState } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { CopyButton } from "@/components/bench/buttons";
import { Peg, TextField } from "@/components/bench/controls";
import { OutputPane, Pane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { useField, useFlag } from "@/components/bench/tool-context";
import { useEarlyText } from "@/components/bench/use-early-text";
import { TroubleBox } from "@/components/bench/trouble-box";
import { useAnswer } from "@/lib/worker/use-answer";
import { plural } from "@/lib/words";
import { cheats, flagWords } from "./cheats";
import { explainPattern, troubleOf } from "./explain";
import { MarkedText } from "./marked-text";
import type { RegexAnswer, RegexQuestion } from "./run";
import "./regex.css";

const samples: Sample[] = [
  { label: "e-mail addresses", fields: { pattern: "(?<name>[\\w.+-]+)@(?<host>[\\w-]+(?:\\.[\\w-]+)+)", flags: "gi", input: "Write to asha.verma@example.com or help@chai.example.\nNot an address: meera@, @kochi, ravi at example.com", replace: "yes", with: "$<name> at $<host>" } },
  { label: "dates in a log", fields: { pattern: "(\\d{4})-(\\d{2})-(\\d{2})", flags: "g", input: "2026-12-24 server started\n2026-12-25 backup done, next on 2027-01-01", replace: "yes", with: "$3.$2.$1" } },
  { label: "one that never ends", fields: { pattern: "^(a+)+$", flags: "", input: `${"a".repeat(34)}!`, replace: "no" } },
];

/** A pattern that needs longer than this is stopped. */
const LIMIT = 1500;
const SHOWN = 200;
const makeWorker = () => new Worker(new URL("./regex.worker.ts", import.meta.url));

/** "/chai+/gi" is a pattern with its flags. */
const literal = /^\/(.+)\/([dgimsuvy]*)$/s;

export default function RegexTool() {
  const [pattern, setPattern] = useField("pattern");
  const [flags, setFlags] = useField("flags", "g");
  const [text, setText] = useField("input");
  const [replaces, setReplaces] = useFlag("replace");
  const [replacement, setReplacement] = useField("with");
  const [chosen, choose] = useState<number | null>(null);
  const line = useRef<HTMLInputElement>(null);
  useEarlyText(line, pattern, setPattern);

  const trouble = useMemo(() => (pattern ? troubleOf(pattern, flags) : null), [pattern, flags]);
  const question = useMemo<RegexQuestion | null>(() => (pattern && !trouble ? { pattern, flags, text, replacement: replaces ? replacement : null } : null), [pattern, flags, text, replaces, replacement, trouble]);
  const { answer, failed } = useAnswer<RegexQuestion, RegexAnswer>(makeWorker, question, LIMIT);
  const steps = useMemo(() => (pattern && !trouble ? explainPattern(pattern, flags) : []), [pattern, flags, trouble]);
  const matches = failed || !answer ? [] : answer.matches.filter(({ end }) => end <= text.length);

  const type = (next: string) => {
    const [, body, marks] = literal.exec(next) ?? [];
    setPattern(body ?? next);
    if (body !== undefined) setFlags(marks);
  };
  /** Puts a sign from the cheat sheet where the cursor is. */
  const insert = (sign: string) => {
    const field = line.current!;
    const at = field.selectionStart ?? pattern.length;
    const clean = sign.replace("…", "");
    setPattern(pattern.slice(0, at) + clean + pattern.slice(field.selectionEnd ?? at));
    const cursor = at + (sign.includes("…") ? sign.indexOf("…") : clean.length);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <>
      <Bench
        samples={samples}
        controls={Object.entries(flagWords).map(([flag, words]) => (
          <Peg key={flag} label={`${words} (${flag})`} checked={flags.includes(flag)} onChange={(on) => setFlags(on ? flags + flag : flags.replace(flag, ""))} />
        ))}
      >
        <div className="pattern">
          <b aria-hidden>/</b>
          <input ref={line} value={pattern} onChange={(event) => type(event.target.value)} aria-label="Pattern" placeholder="Type a pattern" aria-invalid={trouble ? true : undefined} spellCheck={false} autoComplete="off" autoCapitalize="off" />
          <b aria-hidden>/{flags}</b>
        </div>
        <p className="mt-3 mb-5 min-h-6 font-semibold" role="status">
          {failed === "slow"
            ? `Stopped after ${LIMIT / 1000} seconds. This pattern tries more and more ways to fit. Look for a repeat inside a repeat, such as (a+)+.`
            : pattern && !trouble && answer
              ? matches.length
                ? `${plural(matches.length, "match", "matches")}${answer.more ? ", and more. We stop counting here." : "."}`
                : "No match."
              : ""}
        </p>
        {trouble && (
          <div className="mb-5">
            <TroubleBox trouble={trouble} />
          </div>
        )}
        <Panes>
          <Pane title="Text">
            <MarkedText text={text} onChange={setText} matches={matches} chosen={chosen} />
          </Pane>
          <Pane title="Matches" actions={<CopyButton text={() => matches.map(({ start, end }) => text.slice(start, end)).join("\n")} disabled={!matches.length} />}>
            {matches.length ? (
              <ol className="matches tray-deep" onMouseLeave={() => choose(null)}>
                {matches.slice(0, SHOWN).map(({ start, end, groups }, i) => (
                  <li key={i} onMouseEnter={() => choose(i)}>
                    <small>
                      {start} to {end}
                    </small>
                    {text.slice(start, end) || "(empty)"}
                    {groups.length > 0 && (
                      <dl>
                        {groups.map((group, at) => [<dt key={`${at}n`}>{group?.name ?? at + 1}</dt>, <dd key={`${at}v`}>{group ? group.text || "(empty)" : "took no part"}</dd>])}
                      </dl>
                    )}
                  </li>
                ))}
                {matches.length > SHOWN && <li>And {matches.length - SHOWN} more.</li>}
              </ol>
            ) : (
              <p className="pane-empty tray-deep">Each match appears here with its groups.</p>
            )}
          </Pane>
        </Panes>
        <div className="mt-5 grid gap-4">
          <Peg label="Replace the matches" checked={replaces} onChange={setReplaces} />
          {replaces && (
            <Panes>
              <TextField label="With" mono value={replacement} onChange={setReplacement} hint="$1 is the first group, $<name> a group with a name, $& the whole match." />
              <OutputPane title="Result" text={failed ? "" : (answer?.replaced ?? "")} file="replaced.txt" className="short-pane" />
            </Panes>
          )}
        </div>
        <Panes className="mt-8">
          <section aria-labelledby="steps-title">
            <h2 id="steps-title" className="mb-3 text-[1.75rem] font-extrabold">
              What the pattern says
            </h2>
            {steps.length ? (
              <ol className="steps">
                {steps.map(({ source, words, depth }, i) => (
                  <li key={i} style={{ "--depth": depth } as React.CSSProperties}>
                    <code>{source}</code>
                    <span>{words}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p>Type a pattern and read here what each part of it does.</p>
            )}
          </section>
          <section aria-labelledby="cheats-title">
            <h2 id="cheats-title" className="text-[1.75rem] font-extrabold">
              Cheat sheet
            </h2>
            <div className="cheats">
              {cheats.map(({ title, signs }) => (
                <div key={title}>
                  <h3>{title}</h3>
                  {signs.map(([sign, words]) => (
                    <button type="button" key={sign} onClick={() => insert(sign)}>
                      <code>{sign}</code>
                      {words}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </Panes>
      </Bench>
      <PassTo kind="text" text={answer?.replaced ?? matches.map(({ start, end }) => text.slice(start, end)).join("\n")} first={["lines", "case", "compare"]} />
    </>
  );
}
