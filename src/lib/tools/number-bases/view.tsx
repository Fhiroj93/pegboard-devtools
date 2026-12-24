"use client";

import { Bench, type Sample } from "@/components/bench/bench";
import { CopyButton } from "@/components/bench/buttons";
import { Choice, Peg, Pick } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { BitBoard } from "@/components/bench/pegs";
import { Rows } from "@/components/bench/rows";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { baseName, bitsNeeded, digitsOf, factsAbout, group, readNumber, store, widths, writeNumber } from "./logic";
import "./number-bases.css";

const samples: Sample[] = [
  { label: "a colour as a number", fields: { input: "0xff5a1f", base: "16", width: "32" } },
  { label: "a negative number", fields: { input: "-42", base: "10", width: "8", signed: "yes" } },
  { label: "a very long one", fields: { input: "340282366920938463463374607431768211455", base: "10", width: "any" } },
];

/** Bigger numbers still convert, but nobody clicks 128 pegs. */
const MOST_PEGS = 64;

export default function BasesTool() {
  const [text, setText] = useField("input");
  const [typed, setTyped] = useField("base", "10");
  const [other, setOther] = useField("other", "36");
  const [width, setWidth] = useChoice("width", ["any", ...widths.map(String)], "any");
  const [signed, setSigned] = useFlag("signed", true);
  const base = Number(typed) || 10;
  const { value: read, trouble } = readNumber(text, base);
  const real = read?.base ?? base;

  const bits = width === "any" ? bitsNeeded(read?.value ?? 0n) : Number(width);
  const stored = read && (width === "any" && read.value >= 0n ? { pattern: read.value, value: read.value, cut: false } : store(read.value, bits, signed || read.value < 0n));
  // Decimal shows what the number means, the others show its bits. Without a fixed size there is only a minus sign.
  const show = (target: number) => (!stored ? "" : group(writeNumber(target === 10 || width === "any" ? stored.value : stored.pattern, target), target));

  const type = (next: string, target: number) => {
    setText(next);
    setTyped(String(target));
  };
  const flip = (bit: number) => {
    const pattern = (stored?.pattern ?? 0n) ^ (1n << BigInt(bit));
    const next = store(pattern, bits, signed && width !== "any");
    type(writeNumber(real === 10 ? next.value : next.pattern, real), real);
  };

  const fields = [2, 8, 10, 16, Number(other)];
  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice label="Size" value={width} onChange={setWidth} options={[{ value: "any", label: "Any" }, ...widths.map((size) => ({ value: String(size), label: `${size} bits` }))]} />
            {width !== "any" && <Peg label="The first bit means minus" checked={signed} onChange={setSigned} />}
          </>
        }
      >
        <div className="bases">
          {fields.map((target, i) => {
            const isTyped = real === target && (i < 4 || base === target);
            const wrong = base === target && text.trim() && trouble && trouble.message !== "There is no number yet." ? trouble : null;
            return (
              <div key={i === 4 ? "other" : target} className="base-row" data-typed={(isTyped && text !== "") || undefined}>
                {i === 4 ? (
                  <Pick label={<span className="sr-only">Another base</span>} value={other} onChange={setOther}>
                    {Array.from({ length: 35 }, (_, step) => step + 2)
                      .filter((option) => ![2, 8, 10, 16].includes(option))
                      .map((option) => (
                        <option key={option} value={option}>
                          Base {option}
                        </option>
                      ))}
                  </Pick>
                ) : (
                  <label htmlFor={`base-${target}`}>{baseName(target)}</label>
                )}
                <textarea
                  id={i === 4 ? undefined : `base-${target}`}
                  aria-label={i === 4 ? baseName(target) : undefined}
                  className="base-field"
                  rows={1}
                  inputMode={target <= 10 ? "numeric" : "text"}
                  value={isTyped || (wrong && base === target) ? text : show(target)}
                  placeholder={i === 2 ? "Type a number in any row" : digitsOf(target)}
                  aria-invalid={wrong ? true : undefined}
                  onChange={(event) => type(event.target.value.replace(/\n/g, ""), target)}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
                <CopyButton text={show(target).replaceAll(" ", "")} disabled={!stored} label={`Copy ${baseName(target)}`} />
                {wrong && (
                  <p className="base-wrong" role="alert">
                    <b>{wrong.message}</b> {wrong.hint}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <section className="base-bits" aria-labelledby="bits-title">
          <h2 id="bits-title">{bits <= MOST_PEGS ? "Click a bit to flip it" : `${bits} bits`}</h2>
          {bits <= MOST_PEGS ? <BitBoard bits={(stored?.pattern ?? 0n).toString(2).padStart(bits, "0")} onFlip={flip} /> : <p>Up to {MOST_PEGS} bits can be flipped by hand. This number needs more.</p>}
          {stored?.cut && (
            <p className="mt-3 font-semibold" role="status">
              This number does not fit into {bits} bits. Only its last {bits} bits are left, as it happens in a program.
            </p>
          )}
        </section>
        {stored && <Rows label="About this number" rows={factsAbout(stored.value, stored.pattern, bits)} className="mt-6" />}
      </Bench>
      <PassTo kind="number" text={stored ? writeNumber(stored.value, 10) : ""} first={["text-binary", "timestamp", "colour"]} />
    </>
  );
}
