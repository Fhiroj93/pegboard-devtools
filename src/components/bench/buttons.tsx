"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { copyText, download } from "@/lib/browser";

/** A small plate that goes down when you press it. */
export function Button({ children, main = false, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { main?: boolean }) {
  return (
    <button type="button" className={`press ${main ? "press-main" : ""} ${className}`} {...rest}>
      {children}
    </button>
  );
}

/** Remembers for a moment that something just worked, so a button can say so. */
export function useMoment(ms = 1700): [string | null, (word: string) => void] {
  const [word, setWord] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!word) return;
    const timer = setTimeout(() => setWord(null), ms);
    return () => clearTimeout(timer);
  }, [word, ms]);
  return [word?.text ?? null, (text) => setWord({ text })];
}

interface CopyProps {
  /** What to copy, or a function when it is expensive to make. */
  text: string | (() => string);
  children?: ReactNode;
  main?: boolean;
  disabled?: boolean;
  /** Says what is copied, for screen readers, when the button only says "Copy". */
  label?: string;
}

export function CopyButton({ text, children = "Copy", main, disabled, label }: CopyProps) {
  const [word, say] = useMoment();
  const copy = async () => {
    const done = await copyText(typeof text === "string" ? text : text());
    if (done) navigator.vibrate?.(8);
    say(done ? "Copied" : "Your browser said no");
  };
  return (
    <Button onClick={copy} main={main} disabled={disabled} aria-label={word ?? label} data-done={word ? "" : undefined}>
      {word ?? children}
      <span className="sr-only" role="status">
        {word}
      </span>
    </Button>
  );
}

export function DownloadButton({ name, content, type, children = "Download", disabled }: { name: string; content: string | (() => string | Blob); type?: string; children?: ReactNode; disabled?: boolean }) {
  const [word, say] = useMoment();
  return (
    <Button
      disabled={disabled}
      data-done={word ? "" : undefined}
      onClick={() => {
        download(name, typeof content === "string" ? content : content(), type);
        say("Saved");
      }}
    >
      {word ?? children}
    </Button>
  );
}
