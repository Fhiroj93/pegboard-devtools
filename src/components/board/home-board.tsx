"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { site } from "@/config/site";
import { loadDetection, rail, useRail } from "@/lib/store/rail";
import type { ToolId } from "@/lib/tools/registry";
import { Board } from "./board";
import { Rail } from "./rail";
import { useClearHoles } from "./use-clear-holes";

const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

/** Text and files can be read from a paste and from a drop in the same way. */
async function takeFrom(data: DataTransfer | null) {
  const file = data?.files[0];
  if (file) return rail.takeFile(file);
  const text = data?.getData("text/plain");
  if (text) rail.take({ text, file: null });
}

/** The first screen: the rail with its paste line, and the board that answers it. */
export function HomeBoard() {
  const state = useRail();
  const router = useRouter();
  const note = useRef<HTMLDivElement>(null);
  useClearHoles(note);

  // Paste and drop work anywhere on the page, without looking for the line first.
  useEffect(() => {
    void loadDetection();
    const onPaste = (event: ClipboardEvent) => {
      if (isField(event.target)) return;
      event.preventDefault();
      scrollTo({ top: 0, behavior: "smooth" });
      void takeFrom(event.clipboardData);
    };
    const onDragOver = (event: DragEvent) => event.dataTransfer?.types.includes("Files") && event.preventDefault();
    const onDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      event.preventDefault();
      scrollTo({ top: 0, behavior: "smooth" });
      void takeFrom(event.dataTransfer);
    };
    document.addEventListener("paste", onPaste);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop);
    };
  }, []);

  const open = (id: ToolId) => {
    rail.passTo(id);
    router.push(`/${id}`);
  };

  return (
    <section className="board" aria-label="The board">
      <div className="board-inner">
        <div className="board-top">
          <div className="holes" />
        </div>
        <Rail state={state} onOpen={open} />
        <Board front={state.guesses} chosen={state.chosen} />
        <div className="board-end" ref={note}>
          <div className="holes" />
          <p data-clear="">
            An empty outline is a tool that nobody has built yet. <a href={site.contributing}>Build one</a>
          </p>
        </div>
      </div>
    </section>
  );
}
