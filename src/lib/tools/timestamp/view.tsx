"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, CopyButton } from "@/components/bench/buttons";
import { Pick, TextField } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { Rows, type Row } from "@/components/bench/rows";
import { useField } from "@/components/bench/tool-context";
import { useNow } from "@/lib/store/now";
import { fromNow, utcWords } from "@/lib/time/words";
import { allZones, localZone, offsetWords, wallAt, zoneName } from "@/lib/time/zones";
import { dayOfYear, isoWeek, readMoment, snippets, type Unit } from "./logic";
import "./timestamp.css";

const samples: Sample[] = [
  { label: "a number from a log", fields: { input: "1798099200", unit: "" } },
  { label: "milliseconds", fields: { input: "1798099200123", unit: "" } },
  { label: "a date", fields: { input: "24 Dec 2026, 6:30 pm", unit: "" } },
];

const USUAL = "UTC,Asia/Kolkata,Europe/London,America/New_York";
const two = (value: number) => String(value).padStart(2, "0");

export default function TimestampTool() {
  const [text, setText] = useField("input");
  const [unit, setUnit] = useField("unit");
  const [home, setHome] = useField("zone");
  const [list, setList] = useField("zones", USUAL);
  const now = useNow();
  // The page is made on a server that does not know where the visitor is, so zones wait for the first second.
  const here = now === null ? "UTC" : localZone();
  const zone = home || here;
  const read = useMemo(() => (text.trim() ? readMoment(text, zone, (unit || undefined) as Unit | undefined) : null), [text, zone, unit]);
  const ms = read?.value?.ms ?? null;
  const inBrowser = now !== null;
  const zones = useMemo(() => (inBrowser ? allZones() : []), [inBrowser]);
  const shown = [...new Set([zone, ...list.split(",")])].filter(Boolean);
  const seconds = now === null ? "0000000000" : String(now / 1000);

  return (
    <>
      <Bench samples={samples}>
        <section className="moment-now" aria-label="Right now">
          <p>Right now it is</p>
          <span className="moment-digits" aria-hidden>
            {seconds.slice(0, -3)}
            <span>{seconds.slice(-3)}</span>
          </span>
          <span className="flex gap-3 pb-1 pl-1">
            <Button onClick={() => setText(String(Math.floor(Date.now() / 1000)))}>Take this one</Button>
            <CopyButton text={() => String(Math.floor(Date.now() / 1000))} />
          </span>
        </section>
        <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
          <TextField label="A timestamp or a date" value={text} onChange={setText} mono placeholder="1798099200 or 2026-12-24 14:05" wrong={read?.trouble && `${read.trouble.message} ${read.trouble.hint ?? ""}`} hint={read?.value && `${read.value.how}.`} inputMode="text" />
          <Pick label="Numbers are" value={unit} onChange={setUnit}>
            <option value="">Find out by length</option>
            <option value="seconds">Seconds</option>
            <option value="milliseconds">Milliseconds</option>
            <option value="microseconds">Microseconds</option>
            <option value="nanoseconds">Nanoseconds</option>
          </Pick>
          <Pick label="Dates without a zone are from" value={home} onChange={setHome}>
            <option value="">Here ({zoneName(here)})</option>
            {zones.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Pick>
        </div>
        {ms !== null && (
          <>
            <p className="moment-day" role="status">
              {utcWords(ms)}
              <small>{now !== null && fromNow(ms, now, 2)}</small>
            </p>
            <Panes>
              <Rows label="The same moment" rows={rowsFor(ms, zone)} />
              <section aria-label="Clocks around the world">
                <ul className="zones tray-deep">
                  {shown.map((name) => (
                    <Clock key={name} ms={ms} zone={name} onRemove={name === zone ? undefined : () => setList(shown.filter((other) => other !== name && other !== zone).join())} />
                  ))}
                </ul>
                <Pick label="Add a place" value="" onChange={(next) => setList([...shown, next].join())} className="mt-3">
                  <option value="">Choose a zone</option>
                  {zones.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Pick>
              </section>
            </Panes>
          </>
        )}
        <h2 className="mt-9 mb-3 text-[1.75rem] font-extrabold">Get the current timestamp in your code</h2>
        <Rows label="Code" rows={snippets.map(([name, value]) => ({ name, value }))} />
      </Bench>
      <PassTo kind="timestamp" text={ms === null ? "" : String(Math.floor(ms / 1000))} first={["cron", "number-bases", "ids"]} />
    </>
  );
}

function rowsFor(ms: number, zone: string): Row[] {
  const { year, month, day } = wallAt(ms, zone);
  const week = isoWeek(year, month, day);
  const date = new Date(ms);
  return [
    { name: "Seconds", value: String(Math.floor(ms / 1000)) },
    { name: "Milliseconds", value: String(Math.floor(ms)) },
    { name: "ISO 8601", value: date.toISOString() },
    { name: "With offset", value: `${year}-${two(month)}-${two(day)}T${clockAt(ms, zone)}${offsetWords(ms, zone)}` },
    { name: "HTTP and e-mail", value: date.toUTCString() },
    { name: "Week", value: `${week.year}-W${two(week.week)}`, note: `Day ${dayOfYear(year, month, day)} of ${year}` },
  ];
}

function clockAt(ms: number, zone: string) {
  const { hour, minute, second } = wallAt(ms, zone);
  return `${two(hour)}:${two(minute)}:${two(second)}`;
}

function Clock({ ms, zone, onRemove }: { ms: number; zone: string; onRemove?: () => void }) {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(ms);
  return (
    <li>
      <span>
        <b>{zoneName(zone)}</b>
        <small>
          {day}, UTC{offsetWords(ms, zone)}
        </small>
      </span>
      <time dateTime={new Date(ms).toISOString()}>{clockAt(ms, zone)}</time>
      {onRemove ? (
        <Button aria-label={`Remove ${zoneName(zone)}`} onClick={onRemove}>
          ×
        </Button>
      ) : (
        <span className="w-[42px]" />
      )}
    </li>
  );
}
