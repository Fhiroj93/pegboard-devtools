"use client";

import { useMemo } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Choice, Peg } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { Rows, type Row } from "@/components/bench/rows";
import { useChoice, useField, useFlag } from "@/components/bench/tool-context";
import type { Language } from "@/lib/text/highlight";
import { convertCurl, targets, type Target } from "./logic";
import type { HttpRequest } from "./parse";
import { textOf } from "./values";

const files: Record<Target, { language: Language; name: string }> = {
  fetch: { language: "typescript", name: "request.js" },
  axios: { language: "typescript", name: "request.js" },
  python: { language: "python", name: "request.py" },
  go: { language: "go", name: "main.go" },
  curl: { language: "text", name: "request.sh" },
};

const samples: Sample[] = [
  {
    label: "a copy from the browser",
    fields: {
      input: `curl 'https://api.example.com/v2/rooms?city=Pune&beds=2' \\
  -X 'POST' \\
  -H 'accept: application/json' \\
  -H 'accept-language: en-IN,en;q=0.9' \\
  -H 'authorization: Bearer rk_test_4f9a1c77e0b2' \\
  -H 'content-type: application/json' \\
  -H 'origin: https://rooms.example.com' \\
  -H 'sec-ch-ua: "Chromium";v="142"' \\
  -H 'sec-fetch-mode: cors' \\
  -H 'user-agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)' \\
  --data-raw '{"from":"2026-04-01","to":"2026-04-05","guests":[{"name":"Asha","child":false}],"note":null}' \\
  --compressed`,
    },
  },
  { label: "a file upload", fields: { input: "curl -u asha:kite-paper-42 -F title='First rain' -F photo=@rain.jpg https://photos.example.com/upload" } },
];

/** The request in plain sight, before it became code. */
function rowsOf(request: HttpRequest): Row[] {
  const [address, query = ""] = request.url.split("?");
  const { body } = request;
  return [
    { name: "Method", value: request.method },
    { name: "Address", value: address },
    ...(query ? [{ name: "Parameters", value: [...new URLSearchParams(query)].map(([key, value]) => `${key} = ${value}`).join("\n") }] : []),
    ...(request.headers.length ? [{ name: "Headers", value: request.headers.map(([key, value]) => `${key}: ${value}`).join("\n") }] : []),
    ...(request.login ? [{ name: "Login", value: request.login.join(":") }] : []),
    ...(body ? [{ name: "Body", value: body.kind === "parts" ? body.parts.map((part) => `${part.name} = ${part.isFile ? `the file ${part.value}` : part.value}`).join("\n") : body.kind === "file" ? `The file ${body.path}` : textOf(body)! }] : []),
  ];
}

export default function CurlTool() {
  const [text] = useField("input");
  const [target, setTarget] = useChoice<Target>("target", ["fetch", "axios", "python", "go", "curl"]);
  const [lean, setLean] = useFlag("lean", true);
  const [hide, setHide] = useFlag("hide");
  const { output, request, trouble, remarks } = useMemo(() => convertCurl({ text, target, lean, hide }), [text, target, lean, hide]);

  return (
    <>
      <Bench
        samples={samples}
        share={false}
        controls={
          <>
            <Choice label="Write it with" value={target} onChange={setTarget} options={(Object.keys(targets) as Target[]).map((value) => ({ value, label: targets[value] }))} />
            <Peg label="Leave out browser headers" checked={lean} onChange={setLean} />
            <Peg label="Take secrets out" checked={hide} onChange={setHide} />
          </>
        }
      >
        <Panes>
          <InputPane title="Your cURL command" trouble={trouble} placeholder="In the browser tools, open Network, right-click a request and choose Copy as cURL. Then paste it here." />
          <OutputPane title={targets[target]} text={output} language={files[target].language} file={files[target].name} trouble={trouble} input={text} empty="The code appears here." />
        </Panes>
        <Remarks items={remarks} title="Good to check" />
        {request && (
          <section className="mt-8">
            <h2 className="mb-3 text-[1.75rem] font-extrabold">What it sends</h2>
            <Rows label="Parts of the request" rows={rowsOf(request)} />
          </section>
        )}
      </Bench>
      <PassTo kind="text" text={output} first={["jwt", "url", "json"]} />
    </>
  );
}
