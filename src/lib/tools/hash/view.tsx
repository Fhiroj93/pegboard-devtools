"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button } from "@/components/bench/buttons";
import { Peg, TextField } from "@/components/bench/controls";
import { FileDrop } from "@/components/bench/file-drop";
import { InputPane, Pane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Rows } from "@/components/bench/rows";
import { useField, useFlag, useToolFile } from "@/components/bench/tool-context";
import { formatBytes } from "@/lib/words";
import type { FileNews, FileOrder } from "./hash.worker";
import { hashText, methods, methodsByLength, readSum, sumOf, type Hashes, type Method } from "./logic";
import "./hash.css";

const samples: Sample[] = [
  { label: "a text with its sum", fields: { input: "hello world", expected: "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9", keyed: "no" } },
  { label: "a signed message (HMAC)", fields: { input: "The quick brown fox jumps over the lazy dog", key: "key", keyed: "yes", expected: "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8" } },
];

export default function HashTool() {
  const [text] = useField("input");
  const [file, setFile] = useToolFile();
  const [keyed, setKeyed] = useFlag("keyed");
  const [key, setKey] = useField("key");
  const [expected, setExpected] = useField("expected");
  const [upper, setUpper] = useFlag("upper");
  const later = useDeferredValue(text);
  const usedKey = keyed ? key : null;
  const fromText = useMemo(() => (file ? null : hashText(later, usedKey)), [file, later, usedKey]);
  const fromFile = useFileHashes(file, usedKey);
  const hashes = file ? fromFile.hashes : fromText;

  const sum = readSum(expected);
  const match = sum && hashes ? sumOf(hashes, sum) : null;
  const show = (value: string) => (upper ? value.toUpperCase() : value);
  const names: Record<keyof Hashes, string> = { crc32: "CRC-32", ...(Object.fromEntries((Object.keys(methods) as Method[]).map((id) => [id, methods[id].name])) as Record<Method, string>) };

  return (
    <>
      <Bench
        samples={samples}
        secret={["key"]}
        controls={
          <>
            <Peg label="Capital letters" checked={upper} onChange={setUpper} />
            <Peg label="With a secret key (HMAC)" checked={keyed} onChange={setKeyed} />
            {keyed && <TextField label="Key" mono value={key} onChange={setKey} />}
          </>
        }
      >
        <Panes>
          {file ? (
            <Pane title={file.name} actions={<Button onClick={() => setFile(null)}>Take it away</Button>} foot={<span>{formatBytes(file.size)}</span>}>
              <FileDrop title={fromFile.failed ? "The file could not be read" : hashes ? "Done" : `Reading, ${Math.round(fromFile.done * 100)}%`} hint={<progress className="hash-progress" value={hashes ? 1 : fromFile.done} aria-label="Reading the file" />} onFiles={([next]) => setFile(next)} />
            </Pane>
          ) : (
            <InputPane title="Text or a file" wrapped className="short-pane" placeholder="Type or paste text, or drop a file of any size. An empty field has a hash too." onFile={setFile} />
          )}
          <section className="grid content-start gap-4" aria-label="Check">
            <TextField label="Check a sum" mono value={expected} onChange={setExpected} placeholder="Paste the sum from the download page" hint={sum ? undefined : "We find out by its length which method it is."} wrong={expected.trim() && !sum ? "This is not a sum. It has only 0 to 9 and a to f, and 8, 32, 40, 64, 96 or 128 of them." : null} />
            {sum && hashes && (
              <p className="sum-check" data-right={match !== null || undefined} role="status">
                {match ? "It fits." : "It does not fit."}
                <small>{match ? `The ${names[match]} sum is the same, so nothing was changed.` : `By its length it is ${methodsByLength[sum.length]}. The content is a different one, or it was damaged on the way.`}</small>
              </p>
            )}
          </section>
        </Panes>
        {hashes && (
          <Rows
            className="mt-6"
            label="Sums"
            rows={(Object.keys(names) as (keyof Hashes)[])
              .filter((id) => hashes[id])
              .sort((a, b) => Number(a === "crc32") - Number(b === "crc32"))
              .map((id) => ({ name: names[id], value: show(hashes[id]), shown: match === id ? <mark className="sum-found">{show(hashes[id])}</mark> : undefined, note: (id !== "crc32" && !keyed && methods[id].note) || undefined }))}
          />
        )}
      </Bench>
      <PassTo kind="hash" text={hashes?.sha256 ?? ""} first={["base64", "compare", "ids"]} />
    </>
  );
}

interface FileRound {
  file: File;
  key: string | null;
  done: number;
  hashes?: Hashes;
  failed?: boolean;
}

/** Sums of a file, made in a worker. A new file or key throws the old work away. */
function useFileHashes(file: File | null, key: string | null): Omit<FileRound, "file" | "key"> {
  const [round, setRound] = useState<FileRound | null>(null);
  useEffect(() => {
    if (!file) return;
    const worker = new Worker(new URL("./hash.worker.ts", import.meta.url));
    worker.onmessage = ({ data }: MessageEvent<FileNews>) => setRound("done" in data ? { file, key, done: data.done } : "hashes" in data ? { file, key, done: 1, hashes: data.hashes } : { file, key, done: 0, failed: true });
    worker.postMessage({ file, key } satisfies FileOrder);
    return () => worker.terminate();
  }, [file, key]);
  return round && round.file === file && round.key === key ? round : { done: 0 };
}
