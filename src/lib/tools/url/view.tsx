"use client";

import { useMemo, type ReactNode } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { CopyButton } from "@/components/bench/buttons";
import { Choice } from "@/components/bench/controls";
import { ModeChoice, SwapButton, useMode, type Mode } from "@/components/bench/direction";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField } from "@/components/bench/tool-context";
import { asAddress, looksLikeUrl, readQuery, remarksAbout, splitUrl, withParams } from "./logic";
import { Params } from "./params";
import { percentDecode, percentEncode, styles, type Style } from "./percent";
import { Pieces } from "./pieces";
import "./url.css";

const samples: Sample[] = [
  { label: "a link from a newsletter", fields: { as: "address", input: "https://shop.example/tea/masala%20chai?size=250g&colour=red&utm_source=newsletter&utm_campaign=diwali&fbclid=IwAR0x91&back=https%3A%2F%2Fblog.example%2Fchai%3Fpage%3D2#reviews" } },
  { label: "only a query", fields: { as: "address", input: "q=chai+near+me&lat=18.5204&lng=73.8567&open=true" } },
  { label: "text to encode", fields: { as: "text", mode: "encode", input: "Tea & biscuits: 50% off, नमस्ते?" } },
];

const guessMode = (text: string): Mode => (/%[\da-f]{2}/i.test(text) ? "decode" : "encode");

export default function UrlTool() {
  const [text] = useField("input");
  const [as, setAs] = useField("as");
  const isAddress = as ? as === "address" : !text.trim() || looksLikeUrl(text);
  const controls = (
    <Choice
      label="This is"
      value={isAddress ? "address" : "text"}
      onChange={setAs}
      options={[
        { value: "address", label: "An address" },
        { value: "text", label: "Any text" },
      ]}
    />
  );
  return isAddress ? <Address controls={controls} /> : <Coder controls={controls} />;
}

function Address({ controls }: { controls: ReactNode }) {
  const [text, setText] = useField("input");
  const address = asAddress(text);
  const parts = useMemo(() => splitUrl(address), [address]);
  const params = useMemo(() => readQuery(parts.query), [parts.query]);
  const filled = text.trim() !== "";
  return (
    <>
      <Bench samples={samples} controls={controls}>
        <InputPane title="Address" wrapped className="short-pane" placeholder="Paste a link. Change the table below and the link changes with it." actions={<CopyButton text={address} disabled={!filled} main />} />
        {filled && (
          <>
            <Pieces parts={parts} />
            <Params params={params} onChange={(next) => setText(withParams(address, next))} onOpen={setText} />
            <Remarks items={remarksAbout(address, params)} />
          </>
        )}
      </Bench>
      <PassTo kind="url" text={filled ? address : ""} first={["qr", "base64"]} />
    </>
  );
}

function Coder({ controls }: { controls: ReactNode }) {
  const [text] = useField("input");
  const mode = useMode(guessMode);
  const [style, setStyle] = useChoice<Style>("style", ["value", "address", "form", "all"]);
  const decoded = useMemo(() => (mode === "decode" ? percentDecode(text, style === "form") : null), [mode, text, style]);
  const output = decoded ? decoded.text : percentEncode(text, style);
  const remarks = decoded?.old ? [{ text: "Some bytes are not UTF-8, so we read them the old Western way (Windows 1252)." }] : [];
  if (decoded?.trouble) remarks.push({ text: `${decoded.trouble.message} ${decoded.trouble.hint}`, ...{ line: decoded.trouble.line } });
  return (
    <>
      <Bench samples={samples} controls={controls}>
        <div className="bench-controls mb-5">
          <ModeChoice mode={mode} />
          <Choice label="For" value={style} onChange={setStyle} options={(Object.keys(styles) as Style[]).map((value) => ({ value, label: styles[value] }))} />
        </div>
        <Panes>
          <InputPane title={mode === "encode" ? "Text" : "Encoded"} wrapped />
          <OutputPane wrapped title={mode === "encode" ? "Encoded" : "Text"} text={output} file="text.txt" actions={<SwapButton mode={mode} result={output} />} />
        </Panes>
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={mode === "encode" ? "percent-encoded" : "text"} text={output} first={["base64", "html-entities"]} />
    </>
  );
}
