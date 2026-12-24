"use client";

import { useMemo } from "react";
import { plural } from "@/lib/words";
import { groupAt } from "./logic";
import "./groups.css";

const bitsOf = (byte: number) => byte.toString(2).padStart(8, "0");
const nameOf = (byte: number) => (byte > 32 && byte < 127 ? String.fromCharCode(byte) : byte === 32 ? "space" : byte.toString(16).toUpperCase().padStart(2, "0"));

/** How it works, with the visitor's own first letters: 3 bytes of 8 bits are cut into 4 letters of 6 bits. */
export function Groups({ text }: { text: string }) {
  const bytes = useMemo(() => new TextEncoder().encode(text.slice(0, 8)), [text]);
  if (!bytes.length) return null;
  const { bytes: group, letters } = groupAt(bytes, 0);
  const bits = group.map(bitsOf).join("").padEnd(group.length * 8, "0");
  return (
    <section className="groups" aria-labelledby="groups-title">
      <h2 id="groups-title">What happens to the first {plural(group.length, "byte")}</h2>
      <div className="groups-table" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="groups-byte" data-odd={i % 2 || undefined}>
            {group[i] === undefined ? "" : nameOf(group[i])}
          </span>
        ))}
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} data-odd={Math.floor(i / 6) % 2 || undefined}>
            {bits[i] ?? "·"}
          </i>
        ))}
        {letters.map((letter, i) => (
          <b key={i} data-odd={i % 2 || undefined}>
            {letter}
          </b>
        ))}
      </div>
      <p>Three bytes are 24 bits. Cut into four pieces of 6 bits, each piece is one of 64 letters. That is why the result is a third longer.</p>
    </section>
  );
}
