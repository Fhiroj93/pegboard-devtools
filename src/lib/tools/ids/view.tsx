"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Bench, type Sample } from "@/components/bench/bench";
import { Button } from "@/components/bench/buttons";
import { Choice, Peg, Ruler, TextField } from "@/components/bench/controls";
import { OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Rows } from "@/components/bench/rows";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import { useNow } from "@/lib/store/now";
import { fromNow, utcWords } from "@/lib/time/words";
import { plural } from "@/lib/words";
import { idKinds, makeIds, readId, writeList, type IdKind, type ListForm } from "./logic";
import "./ids.css";

const samples: Sample[] = [
  { label: "a UUID with a time in it", fields: { input: "019a5f3c-8a40-7c21-9d3e-5b2f0a6c1e77" } },
  { label: "one from MongoDB", fields: { input: "507f1f77bcf86cd799439011" } },
];
const counts = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000];
const nothing = () => () => {};

export default function IdsTool() {
  const [kind, setKind] = useChoice<IdKind>("kind", ["v4", "v7", "ulid", "nano"]);
  const [at, setAt] = useField("count", "1");
  const [form, setForm] = useChoice<ListForm>("form", ["lines", "json", "sql"]);
  const [upper, setUpper] = useFlag("upper");
  const [plain, setPlain] = useFlag("plain");
  const [text, setText] = useField("input");
  const [round, setRound] = useState(0);
  const now = useNow(1000);
  const inBrowser = useSyncExternalStore(nothing, () => true, () => false);
  const count = counts[Number(at)] ?? 1;
  const isUuid = kind === "v4" || kind === "v7";

  // New ids for every change of kind or number, and for every press of the button.
  const order = `${kind} ${count} ${round} ${inBrowser}`;
  const [made, setMade] = useState<{ order: string; ids: string[] }>({ order: "", ids: [] });
  if (made.order !== order && inBrowser) setMade({ order, ids: makeIds(kind, count) });

  const ids = useMemo(() => made.ids.map((id) => (isUuid ? (plain ? id.replaceAll("-", "") : id) : id)).map((id) => (isUuid && upper ? id.toUpperCase() : id)), [made.ids, isUuid, plain, upper]);
  const output = useMemo(() => writeList(ids, form), [ids, form]);
  const read = useMemo(() => (text.trim() ? readId(text) : null), [text]);
  const facts = read?.value;

  return (
    <>
      <Bench
        controls={
          <>
            <Choice label="Kind" value={kind} onChange={setKind} options={(Object.keys(idKinds) as IdKind[]).map((value) => ({ value, label: idKinds[value].label }))} />
            <Choice
              label="Write as"
              value={form}
              onChange={setForm}
              options={[
                { value: "lines", label: "Lines" },
                { value: "json", label: "JSON" },
                { value: "sql", label: "SQL list" },
              ]}
            />
            {isUuid && <Peg label="Capital letters" checked={upper} onChange={setUpper} />}
            {isUuid && <Peg label="No dashes" checked={plain} onChange={setPlain} />}
          </>
        }
      >
        <p className="big-id" aria-label="The newest id">
          {ids[0] ?? "\u00a0"}
        </p>
        <div className="mt-6 mb-6 grid items-end gap-4 md:grid-cols-[1fr_auto]">
          <Ruler label="How many" value={Number(at)} min={0} max={counts.length - 1} onChange={(next) => setAt(String(next))} show={(value) => counts[value].toLocaleString("en")} />
          <Button main className="mb-1 ml-1" onClick={() => setRound(round + 1)}>
            Make new ones
          </Button>
        </div>
        <OutputPane title={plural(count, "id")} text={output} file={`ids.${form === "json" ? "json" : form === "sql" ? "sql" : "txt"}`} className="short-pane" />
        <p className="text-soft">{idKinds[kind].note}</p>
        <section className="mt-9 grid gap-4" aria-labelledby="read-title">
          <h2 id="read-title" className="text-[2.2rem] font-black">
            What is this id?
          </h2>
          <div className="flex flex-wrap items-center gap-x-4">
            <span>Paste any id, or try</span>
            {samples.map(({ label, fields }) => (
              <button type="button" className="word" key={label} onClick={() => setText(fields.input)}>
                {label}
              </button>
            ))}
          </div>
          <TextField label="An id" mono value={text} onChange={setText} placeholder="UUID, ULID, ObjectId, Snowflake" wrong={read?.trouble && `${read.trouble.message} ${read.trouble.hint}`} />
          {facts && (
            <div role="status">
              <p className="mb-3 text-[1.15rem]">
                <b>{facts.name}.</b> {facts.words}
              </p>
              <Rows label="About this id" rows={[...(facts.ms !== null ? [{ name: "Made", value: utcWords(facts.ms), note: now === null ? undefined : fromNow(facts.ms, now, 2) }] : []), ...facts.forms]} />
            </div>
          )}
        </section>
      </Bench>
      <PassTo kind="id" text={output} first={["lines", "json"]} />
    </>
  );
}
