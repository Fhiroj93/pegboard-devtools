"use client";

import { useEffect, useState } from "react";
import { formatBytes } from "@/lib/words";
import "./panes.css";

/** Size of a text after the compression that web servers use. */
async function gzipSize(text: string): Promise<number> {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return (await new Response(packed).arrayBuffer()).byteLength;
}

/** Compares two sizes as two bars of the same rule, so the difference can be seen before it is read. */
export function Savings({ before, after }: { before: string; after: string }) {
  const [packed, setPacked] = useState<{ text: string; size: number } | null>(null);
  useEffect(() => {
    if (!after) return;
    let gone = false;
    void gzipSize(after).then((size) => !gone && setPacked({ text: after, size }));
    return () => {
      gone = true;
    };
  }, [after]);
  if (!after) return null;
  const [from, to] = [new Blob([before]).size, new Blob([after]).size];
  const change = Math.round((1 - to / from) * 100);
  return (
    <div className="savings" role="status">
      <span style={{ "--part": 1 } as React.CSSProperties}>Before {formatBytes(from)}</span>
      <span style={{ "--part": Math.min(1, to / from) } as React.CSSProperties}>After {formatBytes(to)}</span>
      <p>
        {change > 0 ? `${change}% smaller.` : change < 0 ? `${-change}% bigger.` : "The same size."} {packed?.text === after && `Web servers send it packed, as ${formatBytes(packed.size)}.`}
      </p>
    </div>
  );
}
