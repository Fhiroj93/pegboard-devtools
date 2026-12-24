"use client";

import { Bench, type Sample } from "@/components/bench/bench";
import { Peg, TextField } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { HolePeg } from "@/components/bench/pegs";
import { Remarks } from "@/components/bench/remarks";
import { Rows } from "@/components/bench/rows";
import { useField, useFlag } from "@/components/bench/tool-context";
import { listWords } from "@/lib/words";
import { bitOf, readMode, remarksAbout, special, toLetters, toOctal, toSymbols, usual, what, who } from "./logic";
import "./chmod.css";

const START = "755";
const samples: Sample[] = [
  { label: "a line of ls -l", fields: { input: "-rw-r--r--  1 asha staff  4096 Dec 24 14:05 notes.txt" } },
  { label: "a shared folder", fields: { input: "2775" } },
];

export default function ChmodTool() {
  const [typed, setText] = useField("input", START);
  const [file, setFile] = useField("file", "script.sh");
  const [deep, setDeep] = useFlag("deep");
  const { value, trouble } = readMode(typed || START, 0o644);
  const mode = value ?? 0o755;
  const flip = (bit: number) => setText(toOctal(mode ^ bit));
  const digits = toOctal(mode).padStart(mode > 0o777 ? 4 : 3, "0");
  const name = /\s/.test(file) ? `"${file}"` : file || "file";

  return (
    <>
      <Bench samples={samples}>
        <div className="mode">
          <p className="mode-number" role="status" aria-label={`Mode ${digits}`}>
            {digits}
          </p>
          <div className="mode-board" role="group" aria-label="Rights">
            <span />
            {what.map((right) => (
              <b key={right}>{right}</b>
            ))}
            {who.map((person, i) => (
              <div key={person} className="contents">
                <b className="mode-who">{person}</b>
                {what.map((right, at) => (
                  <HolePeg key={right} on={(mode & bitOf(i, at)) !== 0} label={`${person} may ${right.toLowerCase()}`} onFlip={() => flip(bitOf(i, at))} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="mode-words">
          {who
            .map((person, i) => {
              const rights = what.filter((_, at) => mode & bitOf(i, at)).map((right) => right.toLowerCase());
              return `${person}: ${rights.length ? listWords(rights) : "nothing"}.`;
            })
            .join(" ")}
        </p>
        <div className="mt-7 grid gap-4 md:grid-cols-2">
          <TextField label="Number, letters, or a line of ls -l" mono value={typed} onChange={setText} placeholder={START} wrong={trouble && `${trouble.message} ${trouble.hint ?? ""}`} />
          <TextField label="File or folder" mono value={file} onChange={setFile} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-7">
          <Peg label="Everything inside the folder too (-R)" checked={deep} onChange={setDeep} />
          {special.map(({ value: bit, name: label }) => (
            <Peg key={label} label={label} checked={(mode & (bit << 9)) !== 0} onChange={() => flip(bit << 9)} />
          ))}
        </div>
        {special
          .filter(({ value: bit }) => mode & (bit << 9))
          .map(({ name: label, words }) => (
            <p key={label} className="text-soft">
              {label}: {words}
            </p>
          ))}
        <Rows
          className="mt-5"
          label="Write it as"
          rows={[
            { name: "Command", value: `chmod ${deep ? "-R " : ""}${digits} ${name}`, note: deep ? "With -R every file gets the same mode, also the ones that should not be programs. Set files and folders on their own if you can." : undefined },
            { name: "With letters", value: `chmod ${deep ? "-R " : ""}${toSymbols(mode)} ${name}` },
            { name: "As ls shows it", value: toLetters(mode) },
          ]}
        />
        <Remarks items={remarksAbout(mode)} />
        <h2 className="mt-9 mb-3 text-[1.75rem] font-extrabold">What people use</h2>
        <ul className="usual-modes">
          {usual.map(({ mode: other, words }) => (
            <li key={other}>
              <button type="button" onClick={() => setText(toOctal(other))} aria-pressed={other === mode}>
                <b>{toOctal(other)}</b>
                {words}
              </button>
            </li>
          ))}
        </ul>
      </Bench>
      <PassTo kind="file-mode" text="" first={["cron", "regex", "hash"]} />
    </>
  );
}
