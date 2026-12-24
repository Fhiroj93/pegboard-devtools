"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";

const Palette = dynamic(() => import("./palette").then(({ Palette }) => Palette), { ssr: false });

const never = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);
const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

/** Opens the list of tools, also with Ctrl K, or with / when no field has the focus. */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const mac = useSyncExternalStore(never, isMac, () => false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const command = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
      if (!command && (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isField(event.target))) return;
      event.preventDefault();
      setOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button type="button" data-clear="" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Find a tool <kbd>{mac ? "Cmd" : "Ctrl"} K</kbd>
      </button>
      {open && <Palette onClose={() => setOpen(false)} />}
    </>
  );
}
