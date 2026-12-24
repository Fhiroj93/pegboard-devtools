"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bench, Panes } from "@/components/bench/bench";
import { Button, CopyButton } from "@/components/bench/buttons";
import { Choice, Peg, Pick, Ruler } from "@/components/bench/controls";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { plural } from "@/lib/words";
import { attackers, kinds, makePassword, makePhrase, makePin, passwordBits, phraseBits, strengthWord, timeToGuess, type KindOf, type PasswordRules, type PhraseRules } from "./logic";
import "./password.css";

const ALL = Object.keys(kinds) as KindOf[];
const nothing = () => () => {};

export default function PasswordTool() {
  const [form, setForm] = useChoice("form", ["password", "phrase", "pin"]);
  const [length, setLength] = useField("length", "20");
  const [use, setUse] = useField("use", ALL.join());
  const [clear, setClear] = useFlag("clear", true);
  const [count, setCount] = useField("count", "6");
  const [between, setBetween] = useField("between", "-");
  const [capital, setCapital] = useFlag("capital");
  const [digit, setDigit] = useFlag("digit");
  const [pin, setPin] = useField("pin", "6");
  const [words, setWords] = useState<readonly string[]>([]);
  const [many, setMany] = useState(false);
  const [round, setRound] = useState(0);
  // Nothing random is made on the server, or every visitor would get the same first password.
  const inBrowser = useSyncExternalStore(nothing, () => true, () => false);

  useEffect(() => {
    if (form === "phrase") void import("./words").then((list) => setWords(list.words));
  }, [form]);

  const rules: PasswordRules = { length: Number(length), use: ALL.filter((kind) => use.split(",").includes(kind)), clear };
  const phrase: PhraseRules = { count: Number(count), between, capital, digit };
  const make = () => (form === "password" ? makePassword(rules) : form === "pin" ? makePin(Number(pin)) : words.length ? makePhrase(phrase, words) : "");
  const bits = form === "password" ? passwordBits(rules) : form === "pin" ? Number(pin) * Math.log2(10) : phraseBits(phrase, 1296);
  // A new secret for every change of the rules and every press of the button, and not for any other redraw.
  const order = JSON.stringify([form, rules, phrase, pin, words.length, round, many, inBrowser]);
  const [made, setMade] = useState({ order: "", secrets: [""] });
  if (made.order !== order && inBrowser) setMade({ order, secrets: Array.from({ length: many ? 20 : 1 }, make) });
  const [secret] = made.secrets;

  return (
    <Bench
      share={false}
      controls={
        <Choice
          label="Make a"
          value={form}
          onChange={setForm}
          options={[
            { value: "password", label: "Password" },
            { value: "phrase", label: "Passphrase" },
            { value: "pin", label: "PIN" },
          ]}
        />
      }
    >
      <output className={`secret ${many ? "secret-more" : ""}`} style={{ "--fit": Math.min(6.4, 118 / Math.max(10, secret.length)) } as React.CSSProperties} aria-label={many ? "Twenty new ones" : "Your new secret"}>
        {many ? <span className="whitespace-pre-wrap">{made.secrets.join("\n")}</span> : <span>{secret.split(/([^A-Za-z]+)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</span>}
      </output>
      <div className="mt-6 flex flex-wrap items-center gap-4 pl-1">
        <CopyButton text={made.secrets.join("\n")} main>
          Copy
        </CopyButton>
        <Button onClick={() => setRound(round + 1)}>Make another</Button>
        <Peg label="Twenty at once" checked={many} onChange={setMany} />
      </div>
      <Panes className="mt-8">
        <section className="grid content-start gap-4" aria-label="Rules">
          {form === "password" && (
            <>
              <Ruler label="Length" value={rules.length} min={6} max={64} onChange={(next) => setLength(String(next))} show={(value) => plural(value, "sign")} />
              <div className="flex flex-wrap gap-x-7">
                {ALL.map((kind) => (
                  <Peg key={kind} label={kinds[kind].label} checked={rules.use.includes(kind)} disabled={rules.use.length === 1 && rules.use[0] === kind} onChange={(on) => setUse(ALL.filter((other) => (other === kind ? on : rules.use.includes(other))).join())} />
                ))}
              </div>
              <Peg label="Leave out signs that look alike (0 O, 1 l I, 5 S)" checked={clear} onChange={setClear} />
            </>
          )}
          {form === "phrase" && (
            <>
              <Ruler label="Words" value={phrase.count} min={3} max={12} onChange={(next) => setCount(String(next))} show={(value) => plural(value, "word")} />
              <Pick label="Between the words" value={between} onChange={setBetween} className="max-w-56">
                <option value="-">Minus</option>
                <option value=" ">Space</option>
                <option value=".">Dot</option>
                <option value="_">Underscore</option>
              </Pick>
              <Peg label="Start words with a capital letter" checked={capital} onChange={setCapital} />
              <Peg label="Add a digit" checked={digit} onChange={setDigit} />
            </>
          )}
          {form === "pin" && <Ruler label="Length" value={Number(pin)} min={4} max={12} onChange={(next) => setPin(String(next))} show={(value) => plural(value, "digit")} />}
        </section>
        <section aria-labelledby="strength-title">
          <h2 id="strength-title" className="mb-3 text-[2.4rem] font-black">
            {strengthWord(bits)}, {Math.floor(bits)} bits
          </h2>
          <ul className="guess-times tray-deep">
            {attackers.map(({ name, note, speed }) => (
              <li key={name}>
                <b>{name}</b>
                <strong>{timeToGuess(bits, speed)}</strong>
                <small>{note}</small>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-soft">These are estimates for the average case. They are only true because chance made the secret, not a person.</p>
        </section>
      </Panes>
    </Bench>
  );
}
