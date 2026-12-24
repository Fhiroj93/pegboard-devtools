"use client";

import { useDeferredValue, useMemo, type KeyboardEvent, type ReactNode } from "react";
import { Bench, Panes, type Sample } from "@/components/bench/bench";
import { DownloadButton } from "@/components/bench/buttons";
import { Choice } from "@/components/bench/controls";
import { InputPane, OutputPane } from "@/components/bench/panes";
import { PassTo } from "@/components/bench/pass-to";
import { Remarks } from "@/components/bench/remarks";
import { useChoice, useField, useMainField } from "@/components/bench/tool-context";
import { applyEdit } from "@/lib/text/typing";
import { plural } from "@/lib/words";
import { block, commands, type Command } from "./edit";
import { contentsOf, markdownRemarks, nameOf, toBlocks, toHtml, toPage } from "./logic";
import { Preview } from "./preview";
import "./markdown.css";

const keys: readonly { command: Command; label: ReactNode; name: string }[] = [
  { command: "heading", label: "H", name: "Heading" },
  { command: "bold", label: <b>B</b>, name: "Bold, Ctrl B" },
  { command: "italic", label: <i>I</i>, name: "Italic, Ctrl I" },
  { command: "code", label: "<>", name: "Code, Ctrl E" },
  { command: "link", label: "Link", name: "Link, Ctrl K" },
  { command: "list", label: "List", name: "List" },
  { command: "numbers", label: "1. 2.", name: "Numbered list" },
  { command: "tasks", label: "To do", name: "To do list" },
  { command: "quote", label: "Quote", name: "Quote" },
  { command: "table", label: "Table", name: "Table" },
];
const shortcuts: Readonly<Record<string, Command>> = { b: "bold", i: "italic", e: "code", k: "link" };

const samples: Sample[] = [
  {
    label: "a readme",
    fields: {
      input: `# Rain gauge

Reads a rain sensor and writes one line per hour.

## Contents

- [Start](#start)
- [Settings](#settings)

## Start

\`\`\`js
import { gauge } from "./gauge.js";

const today = await gauge({ city: "Kochi", every: 60 });
console.log(today.millimetres); // 12.4
\`\`\`

> [!TIP]
> Put the sensor away from trees. Leaves keep dripping after the rain.

## Settings

| Name | Default | What it does |
| --- | ---: | --- |
| \`city\` | | Used for the time zone |
| \`every\` | 60 | Minutes between two lines |

## To do

- [x] Read the sensor
- [ ] Draw a chart
- [ ] ~~Sell it~~ Give it away
`,
    },
  },
];

export default function MarkdownTool() {
  const [text] = useField("input");
  const [view, setView] = useChoice("view", ["page", "html"]);
  const field = useMainField();
  const later = useDeferredValue(text);
  const blocks = useMemo(() => (later.trim() ? toBlocks(later) : []), [later]);
  const html = useMemo(() => (later.trim() ? toHtml(later) : ""), [later]);
  const remarks = useMemo(() => (later.trim() ? markdownRemarks(later) : []), [later]);
  const words = useMemo(() => later.replace(/```[\s\S]*?```/g, " ").match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0, [later]);
  const name = useMemo(() => (later.trim() ? nameOf(later) : "text"), [later]);

  const run = (command: Command) => {
    const element = field.current;
    if (element) applyEdit(element, commands[command](element.value, element.selectionStart, element.selectionEnd));
  };
  const addContents = () => {
    const element = field.current;
    if (element) applyEdit(element, block(element.value, element.selectionStart, contentsOf(element.value)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const command = shortcuts[event.key.toLowerCase()];
    if (!command || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.target !== field.current) return;
    event.preventDefault();
    event.stopPropagation();
    run(command);
  };

  return (
    <>
      <Bench samples={samples}>
        <div onKeyDown={onKeyDown}>
          <Panes>
            <InputPane title="Your text" wrapped accept=".md,.markdown,.mdx,.txt" placeholder="Write here, or paste Markdown." actions={<DownloadButton name={`${name}.md`} content={text} type="text/markdown" disabled={!text}>Save .md</DownloadButton>}>
              <div className="writing-keys" role="toolbar" aria-label="Formatting">
                {keys.map(({ command, label, name: title }) => (
                  <button type="button" key={command} title={title} aria-label={title} onClick={() => run(command)}>
                    {label}
                  </button>
                ))}
                <button type="button" title="List of all headings" onClick={addContents} disabled={!/^##/m.test(text)}>
                  Contents
                </button>
              </div>
            </InputPane>
            <OutputPane
              title={view === "page" ? "Page" : "HTML"}
              text={html}
              language="xml"
              file={`${name}.html`}
              type="text/html"
              empty="The finished page appears here."
              actions={
                <>
                  <Choice
                    quiet
                    label="Show"
                    value={view}
                    onChange={setView}
                    options={[
                      { value: "page", label: "Page" },
                      { value: "html", label: "HTML" },
                    ]}
                  />
                  <DownloadButton name={`${name}.html`} content={() => toPage(text)} type="text/html" disabled={!html}>
                    Save as a page
                  </DownloadButton>
                </>
              }
            >
              {view === "page" ? <Preview blocks={blocks} /> : null}
            </OutputPane>
          </Panes>
        </div>
        {words > 0 && (
          <p className="mt-2" role="status">
            {plural(words, "word")}, about {plural(Math.max(1, Math.round(words / 220)), "minute")} to read.
          </p>
        )}
        <Remarks items={remarks} />
      </Bench>
      <PassTo kind="html" text={html} first={["text-statistics", "html-css"]} />
    </>
  );
}
