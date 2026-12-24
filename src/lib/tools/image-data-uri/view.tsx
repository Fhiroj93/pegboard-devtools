"use client";

import { useEffect, useMemo, useState } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { Button, DownloadButton } from "@/components/bench/buttons";
import { Choice, Peg } from "@/components/bench/controls";
import { FileDrop } from "@/components/bench/file-drop";
import { InputPane, OutputPane, Pane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField, useFlag, useToolFile } from "@/components/bench/tool-context";
import { bytesUri, readDataUri, svgUri } from "@/lib/bytes/data-uri";
import { isText, sniffBytes } from "@/lib/bytes/sniff";
import { good } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { formatBytes } from "@/lib/words";

interface Loaded {
  file: File;
  bytes: Uint8Array<ArrayBuffer>;
}

const wrap = {
  uri: (uri: string) => uri,
  css: (uri: string) => `background-image: url("${uri}");`,
  html: (uri: string, size: string) => `<img src="${uri}"${size} alt="">`,
  json: (uri: string) => JSON.stringify({ image: uri }),
  markdown: (uri: string) => `![](${uri.replaceAll("(", "%28").replaceAll(")", "%29")})`,
} as const;
type Wrap = keyof typeof wrap;

const samples: Sample[] = [{ label: "a data URI", fields: { input: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 80'%3E%3Cpath fill='%23ff5a1f' d='M0 0h120v80H0z'/%3E%3Cpath d='M60 12c22 0 38 16 38 36H22c0-20 16-36 38-36zm0 36v14a6 6 0 0 1-12 0' fill='none' stroke='%231c1a17' stroke-width='6'/%3E%3C/svg%3E" } }];

/** Above this size a separate file is the better choice, because browsers can keep it for the next page. */
const TOO_BIG = 8_000;

export default function DataUriTool() {
  const [file, setFile] = useToolFile();
  const [text, setText] = useField("input");
  const [form, setForm] = useChoice<Wrap>("form", ["uri", "css", "html", "json", "markdown"]);
  const [plainSvg, setPlainSvg] = useFlag("plain-svg", true);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (!file) return;
    let gone = false;
    void file.arrayBuffer().then((buffer) => !gone && setLoaded({ file, bytes: new Uint8Array(buffer) }));
    return () => {
      gone = true;
    };
  }, [file]);

  // Without a file, the text itself may hold a picture: a data URI, bare Base64, or the code of an SVG.
  const fromText = useMemo(() => {
    if (file || !text.trim()) return null;
    return /^\s*(?:<\?xml|<svg|<!--)/.test(text) ? good({ type: "image/svg+xml", bytes: new TextEncoder().encode(text), isBase64: false }) : readDataUri(text);
  }, [file, text]);
  const bytes = file ? (loaded?.file === file ? loaded.bytes : null) : (fromText?.value?.bytes ?? null);
  const kind = useMemo(() => (bytes ? sniffBytes(bytes) : null), [bytes]);
  const type = kind?.type || file?.type || fromText?.value?.type || "application/octet-stream";
  const isSvg = type === "image/svg+xml";
  const uri = useMemo(() => (!bytes ? "" : isSvg && plainSvg && isText(bytes) ? svgUri(new TextDecoder().decode(bytes)) : bytesUri(bytes, type)), [bytes, isSvg, plainSvg, type]);
  const result = uri && wrap[form](uri, size ? ` width="${size.width}" height="${size.height}"` : "");
  const isPicture = type.startsWith("image/");

  const remarks: Remark[] = [];
  if (bytes && bytes.length > TOO_BIG) remarks.push({ text: `${formatBytes(bytes.length)} is a lot for a data URI. The page has to load all of it before it shows anything. As a file of its own the picture loads next to the page.` });
  if (kind && fromText?.value && fromText.value.type !== kind.type && fromText.value.type !== "text/plain") remarks.push({ text: `The data URI says ${fromText.value.type}, but the first bytes say it is a ${kind.name}.` });

  return (
    <>
      <Bench
        samples={samples}
        controls={
          <>
            <Choice
              label="Write it for"
              value={form}
              onChange={setForm}
              options={[
                { value: "uri", label: "Only the URI" },
                { value: "css", label: "CSS" },
                { value: "html", label: "HTML" },
                { value: "json", label: "JSON" },
                { value: "markdown", label: "Markdown" },
              ]}
            />
            {isSvg && <Peg label="Keep SVG readable (shorter)" checked={plainSvg} onChange={setPlainSvg} />}
          </>
        }
      >
        <Panes>
          <Pane
            title="Picture"
            actions={
              uri && (
                <>
                  <DownloadButton name={file?.name ?? `picture.${kind?.ending ?? "bin"}`} content={() => new Blob([bytes!], { type })}>
                    Save the picture
                  </DownloadButton>
                  {file && <Button onClick={() => setFile(null)}>Take it away</Button>}
                </>
              )
            }
            foot={bytes && <span>{[kind?.name ?? type, size && `${size.width} by ${size.height} pixels`, `${formatBytes(bytes.length)} as a file`, `${formatBytes(new Blob([uri]).size)} as text`].filter(Boolean).join(", ")}</span>}
          >
            <FileDrop
              title={uri ? "Drop another one" : "Drop a picture here"}
              hint={!uri && "PNG, JPEG, WebP, SVG, GIF. Or press Ctrl+V to paste one."}
              accept="image/*"
              onFiles={([next]) => {
                setSize(null);
                setText("");
                setFile(next);
              }}
            >
              {uri && isPicture && (
                <div className="picture-tray">
                  {/* A picture that is made in the browser has no address that next/image could work with. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={uri} alt="Your picture" data-tiny={(size && size.width < 64) || undefined} onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) => setSize({ width, height })} />
                </div>
              )}
            </FileDrop>
          </Pane>
          {file ? (
            <OutputPane title="Text" text={result} file="picture.txt" empty="Reading the picture…" />
          ) : (
            <div className="grid content-start gap-5">
              <InputPane title="Or paste text" wrapped trouble={fromText?.trouble} placeholder="Paste a data URI, or CSS or HTML with one in it. The picture appears on the left." className="short-pane" />
              {uri && <OutputPane title="Written new" text={result} file="picture.txt" className="short-pane" />}
            </div>
          )}
        </Panes>
        {fromText?.trouble && (
          <p className="mt-4 font-semibold" role="alert">
            {fromText.trouble.message} {fromText.trouble.hint}
          </p>
        )}
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind={file || uri ? "image" : "data-uri"} text={uri} file={file} first={["image", "base64"]} />
    </>
  );
}
