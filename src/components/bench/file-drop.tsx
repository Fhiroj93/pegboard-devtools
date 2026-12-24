"use client";

import { useEffect, useEffectEvent, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button } from "./buttons";
import "./file-drop.css";

interface FileDropProps {
  /** What to do, in large letters: "Drop a picture here". */
  title: string;
  hint?: ReactNode;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  /** Stands in the tray instead of the invitation, for example the picture itself. */
  children?: ReactNode;
  className?: string;
}

/** A tray for files. They can be dropped, chosen, or pasted anywhere on the page. */
export function FileDrop({ title, hint, accept, multiple = false, onFiles, children, className = "" }: FileDropProps) {
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (list: FileList | null | undefined) => {
    const files = [...(list ?? [])];
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (!event.clipboardData?.files.length) return;
    event.preventDefault();
    take(event.clipboardData.files);
  });
  useEffect(() => {
    const listen = (event: ClipboardEvent) => onPaste(event);
    document.addEventListener("paste", listen);
    return () => document.removeEventListener("paste", listen);
  }, []);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files);
  };

  return (
    <div
      className={`file-drop tray-deep ${className}`}
      data-over={over || undefined}
      data-filled={children ? "" : undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      {children}
      <div className="file-drop-ask">
        <p className="file-drop-title">{over ? "Let go" : title}</p>
        {hint && <p>{hint}</p>}
        <Button onClick={() => picker.current?.click()}>{children ? "Choose another" : multiple ? "Choose files" : "Choose a file"}</Button>
      </div>
      <input
        ref={picker}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        aria-label={title}
        onChange={(event) => {
          take(event.target.files);
          // The same file can be chosen twice in a row.
          event.target.value = "";
        }}
      />
    </div>
  );
}
