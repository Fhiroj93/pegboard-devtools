"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PlateArt } from "@/components/board/plate-art";
import { findTools } from "@/lib/search";
import { useStore } from "@/lib/store/store";
import { visits } from "@/lib/store/visits";
import { builtIds, tools, type ToolId } from "@/lib/tools/registry";
import "./palette.css";

/** Every tool by name. Type a few letters, press Enter. Pinned and recent tools come first. */
export function Palette({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const { pinned, recent } = useStore(visits);
  const found: readonly ToolId[] = query.trim() ? findTools(query) : [...new Set([...pinned, ...recent, ...builtIds])];

  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  useEffect(() => {
    list.current?.children[at]?.scrollIntoView({ block: "nearest" });
  }, [at]);

  const open = (id: ToolId) => {
    dialog.current!.close();
    router.push(`/${id}`);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 }[event.key];
    if (step && found.length) setAt(Math.abs(step) === 1 ? (at + step + found.length) % found.length : Math.max(0, Math.min(found.length - 1, at + step)));
    else if (event.key === "Enter" && found[at]) open(found[at]);
    else return;
    event.preventDefault();
  };
  const noteOf = (id: ToolId) => (query.trim() ? null : pinned.includes(id) ? "Pinned" : recent.includes(id) ? "Used before" : null);

  return (
    <dialog ref={dialog} className="palette" aria-label="Find a tool" onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <input
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-list"
        aria-activedescendant={found[at] && `palette-${found[at]}`}
        aria-label="Name of the tool, or what you want to do"
        placeholder="Find a tool"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setAt(0);
        }}
        onKeyDown={onKeyDown}
        autoComplete="off"
        spellCheck={false}
      />
      <ul ref={list} id="palette-list" role="listbox" aria-label="Tools">
        {found.map((id, i) => (
          <li key={id} id={`palette-${id}`} role="option" aria-selected={i === at} onPointerMove={() => i !== at && setAt(i)} onClick={() => open(id)}>
            <PlateArt id={id} />
            <strong>{tools[id].name}</strong>
            <span>{noteOf(id) ?? tools[id].line}</span>
          </li>
        ))}
      </ul>
      {!found.length && <p>No tool for that. Try one word, such as “token”, “table” or “date”.</p>}
      <button type="button" onClick={() => dialog.current!.close()}>
        Close
      </button>
    </dialog>
  );
}
