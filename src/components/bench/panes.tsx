"use client";

import { useDeferredValue, useRef, useState, type DragEvent, type ReactNode } from "react";
import { readTextFile } from "@/lib/files";
import type { Trouble } from "@/lib/outcome";
import type { Language } from "@/lib/text/highlight";
import { formatBytes, plural } from "@/lib/words";
import { Button, CopyButton, DownloadButton } from "./buttons";
import { CodeEditor, EDIT_WRAP_LIMIT } from "./code-editor";
import { CodeView, WRAP_LIMIT } from "./code-view";
import { Peg } from "./controls";
import { useField, useFlag, useMainField } from "./tool-context";
import { TroubleBox } from "./trouble-box";
import "./panes.css";

/** A tray on the bench: a title, some buttons, and what lies in it. */
export function Pane({ title, actions, children, foot, className = "" }: { title: ReactNode; actions?: ReactNode; children: ReactNode; foot?: ReactNode; className?: string }) {
  return (
    <section className={`pane ${className}`}>
      <header className="pane-head">
        <h2>{title}</h2>
        {actions && <div className="pane-actions">{actions}</div>}
      </header>
      {children}
      {foot && <div className="pane-foot">{foot}</div>}
    </section>
  );
}

const lineCount = (text: string) => (text ? text.split("\n").length : 0);

/** "12 lines, 4.1 KB" */
export function TextSize({ text }: { text: string }) {
  const later = useDeferredValue(text);
  if (!later) return null;
  return (
    <span>
      {plural(lineCount(later), "line")}, {formatBytes(new Blob([later]).size)}
    </span>
  );
}

interface InputPaneProps {
  title: ReactNode;
  /** Name of the field that this pane fills. */
  name?: string;
  label?: string;
  placeholder?: string;
  trouble?: Trouble | null;
  /** File types for the open button, for example ".json". */
  accept?: string;
  actions?: ReactNode;
  /** Decides what happens with a file. Without it the file is read as text. */
  onFile?: (file: File) => void;
  /** Starts with long lines wrapped. Right for prose, wrong for code. */
  wrapped?: boolean;
  /** Stands between the title and the text. */
  children?: ReactNode;
  className?: string;
}

/** The place where content comes in: by typing, pasting, dropping a file, or from another tool. */
export function InputPane({ title, name = "input", label, placeholder, trouble, accept, actions, onFile, wrapped, children, className }: InputPaneProps) {
  const [text, setText] = useField(name);
  const [wrap, setWrap] = useFlag(`${name}-wrap`, wrapped);
  const [removed, setRemoved] = useState("");
  const [note, setNote] = useState<Trouble | null>(null);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const main = useMainField();
  const tooLong = lineCount(text) > EDIT_WRAP_LIMIT;

  const write = (next: string) => {
    setNote(null);
    setRemoved("");
    setText(next);
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (onFile) return onFile(file);
    const read = await readTextFile(file);
    if (read.trouble) setNote(read.trouble);
    else write(read.value);
  };
  const onDrop = (event: DragEvent) => {
    setOver(false);
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    void open(event.dataTransfer.files[0]);
  };

  return (
    <Pane
      title={title}
      className={className}
      actions={
        <>
          {actions}
          <Button onClick={() => picker.current?.click()}>Open file</Button>
          {removed && !text ? (
            <Button onClick={() => write(removed)}>Undo clear</Button>
          ) : (
            <Button
              disabled={!text}
              onClick={() => {
                setNote(null);
                setRemoved(text);
                setText("");
              }}
            >
              Clear
            </Button>
          )}
          <input ref={picker} type="file" accept={accept} className="hidden" aria-label="Open file" onChange={(event) => void open(event.target.files?.[0])} />
        </>
      }
      foot={
        <>
          <TextSize text={text} />
          <Peg label="Wrap lines" checked={wrap && !tooLong} disabled={tooLong} onChange={setWrap} />
        </>
      }
    >
      {children}
      <div className="pane-drop" data-over={over || undefined} onDragOver={(event) => event.dataTransfer.types.includes("Files") && (event.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={onDrop}>
        <CodeEditor field={name === "input" ? main : undefined} label={label ?? (typeof title === "string" ? title : "Input")} value={text} onChange={write} wrap={wrap ? "on" : "off"} wrongLine={trouble?.line} placeholder={placeholder} />
      </div>
      {note && <TroubleBox trouble={note} />}
    </Pane>
  );
}

interface OutputPaneProps {
  title: ReactNode;
  text: string;
  language?: Language;
  /** Name of the file that Download saves. */
  file: string;
  type?: string;
  trouble?: Trouble | null;
  /** The text that caused the trouble, to show the exact spot. */
  input?: string;
  /** Shown while there is nothing yet. */
  empty?: ReactNode;
  actions?: ReactNode;
  /** Starts with long lines wrapped. Right for results that are one long line. */
  wrapped?: boolean;
  className?: string;
  children?: ReactNode;
}

/** The place where the result lies. When there is no result it says why. */
export function OutputPane({ title, text, language, file, type, trouble, input, empty = "The result appears here.", actions, wrapped, className, children }: OutputPaneProps) {
  const [wrap, setWrap] = useFlag("result-wrap", wrapped);
  const tooLong = lineCount(text) > WRAP_LIMIT;
  return (
    <Pane
      title={title}
      className={className}
      actions={
        <>
          {actions}
          <DownloadButton name={file} content={text} type={type} disabled={!text} />
          <CopyButton text={text} disabled={!text} main />
        </>
      }
      foot={
        <>
          <TextSize text={text} />
          <Peg label="Wrap lines" checked={wrap && !tooLong} disabled={tooLong} onChange={setWrap} />
        </>
      }
    >
      {trouble ? <TroubleBox trouble={trouble} input={input} /> : text ? (children ?? <CodeView text={text} language={language} label={typeof title === "string" ? title : "Result"} wrap={wrap} />) : <p className="pane-empty tray-deep">{empty}</p>}
    </Pane>
  );
}
