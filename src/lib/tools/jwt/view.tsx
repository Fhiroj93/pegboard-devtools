"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { Rows, type Row } from "@/components/bench/rows";
import { useField } from "@/components/bench/tool-context";
import { fromBase64 } from "@/lib/bytes/base64";
import { useNow } from "@/lib/store/now";
import { fromNow, utcWords } from "@/lib/time/words";
import { claimWords, timeClaims } from "./claims";
import { readToken, remarksAbout, spanOf, timeOf, type Token } from "./logic";
import { Signature } from "./signature";
import { TimeBar } from "./time-bar";
import "./jwt.css";

const samples: Sample[] = [
  {
    label: "a token from a login",
    fields: {
      input: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguY2hhaS5leGFtcGxlIiwic3ViIjoidXNlcl8xMDQyIiwibmFtZSI6IkFzaGEgVmVybWEiLCJyb2xlIjoiYWRtaW4iLCJzY29wZSI6Im9yZGVyczpyZWFkIG9yZGVyczp3cml0ZSIsImlhdCI6MTc5ODA5OTIwMCwiZXhwIjoxOTI0OTA1NjAwfQ.gnrBl0KLFIbNd0lIqJRDPG80Dc41hNbezukp560JbnI",
      key: "pegboard-sample-secret",
    },
  },
  { label: "one that nobody signed", fields: { input: "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c2VyXzciLCJwYXNzd29yZCI6ImNoYWkxMjMiLCJpYXQiOjE3MDA0NjcyMDAsImV4cCI6MTcwMDQ3MDgwMH0.", key: "" } },
];

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

function rowsOf(token: Token, now: number | null): Row[] {
  return [token.payload, token.header].flatMap((claims) =>
    Object.entries(claims).map(([name, value]) => {
      const time = timeClaims.has(name) ? timeOf(claims, name) : null;
      const words = claimWords[name];
      return { name: words ? `${words} (${name})` : name, value: show(value), note: time !== null ? `${utcWords(time)}${now === null ? "" : `, ${fromNow(time, now)}`}` : undefined };
    }),
  );
}

export default function JwtTool() {
  const [text] = useField("input");
  const now = useNow();
  const { value: token, trouble } = useMemo(() => (text.trim() ? readToken(text) : { value: undefined, trouble: undefined }), [text]);
  const json = useMemo(() => (token ? JSON.stringify({ header: token.header, payload: token.payload }, null, 2) : ""), [token]);
  const rows = token ? rowsOf(token, now) : [];
  const parts = token?.parts ?? [];
  return (
    <>
      <Bench samples={samples} secret={["key"]}>
        <Panes>
          <InputPane title="Token" wrapped placeholder="Paste a token. It starts with ey and has two dots in it." className="short-pane" />
          <OutputPane title="What it says" text={json} language="json" file="token.json" type="application/json" trouble={trouble} className="short-pane" />
        </Panes>
        {token && (
          <>
            {now !== null && <TimeBar span={spanOf(token.payload, now)} now={now} />}
            <Panes className="mt-8">
              <Rows label="Everything in the token" rows={rows} className="self-start" />
              <div className="grid content-start gap-8">
                <Signature token={token} />
                <div className="token" aria-label="The three parts of the token">
                  {(["Header", "Payload", "Signature"] as const).map((name, i) => (
                    <p key={name}>
                      <b>{name}</b> {parts[i] || "missing"}
                    </p>
                  ))}
                </div>
              </div>
            </Panes>
            <Remarks items={remarksAbout(token)} />
          </>
        )}
      </Bench>
      <PassTo kind="json" text={token ? new TextDecoder().decode(fromBase64(token.parts[1]).value) : ""} first={["json", "json-to-types", "timestamp"]} />
    </>
  );
}
