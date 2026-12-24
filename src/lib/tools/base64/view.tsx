"use client";

import { useEffect, useState } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, DownloadButton } from "@/components/bench/buttons";
import { Peg } from "@/components/bench/controls";
import { ModeChoice, SwapButton, useMode } from "@/components/bench/direction";
import { FileDrop } from "@/components/bench/file-drop";
import { InputPane, OutputPane, Pane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useField, useFlag, useToolFile } from "@/components/bench/tool-context";
import { bytesUri } from "@/lib/bytes/data-uri";
import { sniffBytes } from "@/lib/bytes/sniff";
import { useWork } from "@/lib/worker/use-work";
import { formatBytes } from "@/lib/words";
import { Groups } from "./groups";
import { encodeBytes, guessBase64, workBase64 } from "./logic";

const samples: Sample[] = [
  { label: "a text", fields: { input: "Namaste, नमस्ते, hello 👋", mode: "encode" } },
  { label: "a login header", fields: { input: "Authorization: Basic YXNoYTpjaGFpLWF0LWZvdXI=", mode: "decode" } },
  { label: "a picture", fields: { input: "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAM0lEQVR42mP8z4AHMDHgBQwk6f4fJf8Zyf8zEiWNbDpW3dgkCboclzTx/iYiQEkMc2QAAMe9Dx0Mv2VKAAAAAElFTkSuQmCC", mode: "decode" } },
];

export default function Base64Tool() {
  const [text, setText] = useField("input");
  const [file, setFile] = useToolFile();
  const mode = useMode(guessBase64);
  const [urlSafe, setUrlSafe] = useFlag("url-safe");
  const [wrap, setWrap] = useFlag("wrap");
  const [each, setEach] = useFlag("each");
  const [bytes, setBytes] = useState<{ file: File; bytes: Uint8Array<ArrayBuffer> } | null>(null);
  const { answer, busy } = useWork("base64", workBase64, { text, mode, urlSafe, wrap, each });

  useEffect(() => {
    if (!file) return;
    let gone = false;
    void file.arrayBuffer().then((buffer) => !gone && setBytes({ file, bytes: new Uint8Array(buffer) }));
    return () => {
      gone = true;
    };
  }, [file]);

  const loaded = file && bytes?.file === file ? bytes.bytes : null;
  const output = file ? (loaded ? encodeBytes(loaded, { urlSafe, wrap }) : "") : (answer?.output ?? "");
  const found = answer?.bytes;
  const kind = answer?.kind;

  return (
    <>
      <Bench
        samples={file ? [] : samples}
        controls={
          <>
            {!file && <ModeChoice mode={mode} />}
            {(file || mode === "encode") && <Peg label="For addresses (- and _)" checked={urlSafe} onChange={setUrlSafe} />}
            {(file || (mode === "encode" && !each)) && <Peg label="New line after 76 letters" checked={wrap} onChange={setWrap} />}
            {!file && <Peg label="Each line on its own" checked={each} onChange={setEach} />}
          </>
        }
      >
        <Panes>
          {file ? (
            <Pane title="Your file" actions={<Button onClick={() => setFile(null)}>Take it away</Button>} foot={<span>{[loaded && sniffBytes(loaded)?.name, formatBytes(file.size)].filter(Boolean).join(", ")}</span>}>
              <FileDrop title={file.name} onFiles={([next]) => setFile(next)} />
            </Pane>
          ) : (
            <InputPane title={mode === "encode" ? "Text or a file" : "Base64"} wrapped trouble={answer?.trouble} placeholder={mode === "encode" ? "Type or paste text, or drop any file here." : "Paste Base64 of any kind. Line breaks and missing = signs are fine."} onFile={mode === "encode" ? setFile : (next) => void next.text().then(setText)} />
          )}
          <OutputPane
            wrapped
            title={mode === "encode" || file ? "Base64" : found ? (kind ? `A ${kind.name}` : "Bytes") : "Text"}
            text={output}
            file={mode === "encode" ? "base64.txt" : "decoded.txt"}
            trouble={file ? null : answer?.trouble}
            input={text}
            empty={busy ? "Working…" : "The result appears here."}
            actions={
              found ? (
                <DownloadButton name={`decoded.${kind?.ending ?? "bin"}`} content={() => new Blob([found], { type: kind?.type })}>
                  Save the file
                </DownloadButton>
              ) : (
                !file && <SwapButton mode={mode} result={output} />
              )
            }
          >
            {found && kind?.type.startsWith("image/") ? (
              <div className="picture-tray tray-deep">
                {/* The picture comes out of the text, so it has no address that next/image could work with. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bytesUri(found, kind.type)} alt="The picture that was inside the Base64" data-tiny={found.length < 2000 || undefined} />
              </div>
            ) : undefined}
          </OutputPane>
        </Panes>
        {!file && <Remarks items={answer?.remarks ?? []} />}
        {!file && !each && !found && <Groups text={mode === "encode" ? text : output} />}
      </Bench>
      <PassTo kind={found ? "image" : mode === "encode" ? "base64" : "text"} text={output} first={mode === "decode" ? ["json", "url"] : ["url", "hash"]} />
    </>
  );
}
