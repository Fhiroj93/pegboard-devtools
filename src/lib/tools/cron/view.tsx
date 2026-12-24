"use client";

import { useMemo, useRef } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { CopyButton } from "@/components/bench/buttons";
import { Pick } from "@/components/bench/controls";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { Rows } from "@/components/bench/rows";
import { useField } from "@/components/bench/tool-context";
import { TroubleBox } from "@/components/bench/trouble-box";
import { useNow } from "@/lib/store/now";
import { fromNow } from "@/lib/time/words";
import { allZones, localZone, zoneName } from "@/lib/time/zones";
import { plural } from "@/lib/words";
import { useEarlyText } from "@/components/bench/use-early-text";
import { FieldBoard } from "./field-board";
import { describe, fields, nextRuns, readCron, remarksAbout, runsPerDay, writeField } from "./logic";
import "./cron.css";

const START = "30 9 * * 1-5";
const samples: Sample[] = [
  { label: "every 15 minutes", fields: { input: "*/15 * * * *" } },
  { label: "a nightly backup", fields: { input: "15 2 * * *" } },
  { label: "the first Monday trap", fields: { input: "0 9 1-7 * 1" } },
];

export default function CronTool() {
  const [typed, setText] = useField("input", START);
  const lineRef = useRef<HTMLInputElement>(null);
  useEarlyText(lineRef, typed === START ? "" : typed, setText);
  const [asked, setZone] = useField("zone");
  const now = useNow(60_000);
  const text = typed || START;
  const inBrowser = now !== null;
  const zone = asked || (inBrowser ? localZone() : "UTC");
  const zones = useMemo(() => (inBrowser ? allZones() : []), [inBrowser]);
  const { value: schedule, trouble } = useMemo(() => readCron(text), [text]);
  const runs = useMemo(() => (schedule && now !== null ? nextRuns(schedule, now, zone) : []), [schedule, now, zone]);
  const line = schedule?.source.join(" ") ?? "";

  const change = (index: number, values: number[]) => setText(schedule!.source.map((part, i) => (i === index ? writeField(values, index) : part)).join(" "));
  const write = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <Pick label="Time zone of the server" value={asked} onChange={setZone}>
            <option value="">Same as here ({zoneName(zone)})</option>
            {zones.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Pick>
        }
      >
        <input ref={lineRef} className="cron-line" value={typed} onChange={(event) => setText(event.target.value)} placeholder={START} aria-label="Cron expression" aria-invalid={trouble ? true : undefined} spellCheck={false} autoComplete="off" autoCapitalize="off" />
        {trouble ? (
          <div className="mt-4">
            <TroubleBox trouble={trouble} />
          </div>
        ) : (
          schedule && (
            <>
              <p className="cron-words" role="status">
                {describe(schedule)}
              </p>
              <p className="text-soft">{plural(runsPerDay(schedule), "run")} on each day that fits. Click the holes to change it.</p>
              <div className="cron-boards">
                {fields.map(({ id }, i) => (
                  <FieldBoard key={id} index={i} values={schedule.sets[i]} source={schedule.source[i]} onChange={(values) => change(i, values)} />
                ))}
              </div>
              <Remarks items={remarksAbout(schedule)} />
              <Panes className="cron-runs">
                <section aria-labelledby="runs-title">
                  <h2 id="runs-title" className="mb-3 text-[1.75rem] font-extrabold">
                    {runs.length ? `The next ${runs.length} runs` : "No runs in the next nine years"}
                  </h2>
                  {runs.length > 0 && (
                    <ol className="tray-deep">
                      {runs.map((ms) => (
                        <li key={ms}>
                          {write.format(ms)}
                          <span>{now !== null && fromNow(ms, now, 2)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
                <section aria-labelledby="use-title">
                  <h2 id="use-title" className="mb-3 text-[1.75rem] font-extrabold">
                    Use it
                  </h2>
                  <Rows
                    label="Ready to paste"
                    rows={[
                      { name: "Crontab", value: `${line} /path/to/job.sh` },
                      { name: "GitHub Actions", value: `on:\n  schedule:\n    - cron: "${line}"`, note: "GitHub always counts in UTC and may start some minutes late." },
                      { name: "Vercel", value: `{ "crons": [{ "path": "/api/job", "schedule": "${line}" }] }`, note: "Vercel counts in UTC as well." },
                    ]}
                  />
                  <p className="mt-3">
                    <CopyButton text={line} main>
                      Copy {line}
                    </CopyButton>
                  </p>
                </section>
              </Panes>
            </>
          )
        )}
      </Bench>
      <PassTo kind="cron" text="" first={["timestamp", "regex"]} />
    </>
  );
}
