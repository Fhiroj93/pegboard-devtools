"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLineWindow, LINE } from "@/components/bench/use-line-window";
import { keyOf } from "@/lib/json/print";
import { Kind, type FlatJson } from "@/lib/json/scan";
import { plural } from "@/lib/words";

interface TreeProps {
  doc: FlatJson;
  /** Nodes to point out because a path found them. */
  matches: readonly number[] | null;
  selected: number | null;
  onSelect: (node: number) => void;
}

/** Bigger documents start folded, so there is something to see at once. */
const OPEN_LIMIT = 400;

const startFolded = (doc: FlatJson) => {
  const folded = new Set<number>();
  if (doc.count > OPEN_LIMIT) for (let node = 0; node < doc.count; node++) if (doc.size[node] && doc.depth[node] === 1) folded.add(node);
  return folded;
};

/** The document as a tree that folds. Only the rows on screen are drawn, however big it is. */
export function JsonTree({ doc, matches, selected, onSelect }: TreeProps) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [folding, setFolding] = useState(() => ({ doc, folded: startFolded(doc) }));
  const folded = folding.doc === doc ? folding.folded : startFolded(doc);
  const rows = useMemo(() => {
    const list: number[] = [];
    for (let node = 0; node < doc.count; node = folded.has(node) ? doc.next[node] : node + 1) list.push(node);
    return list;
  }, [doc, folded]);
  const found = useMemo(() => new Set(matches), [matches]);
  const { first, last } = useLineWindow(box, rows.length);

  const fold = (node: number, close = !folded.has(node)) => {
    const next = new Set(folded);
    if (close) next.add(node);
    else next.delete(node);
    setFolding({ doc, folded: next });
  };
  const show = (row: number) => {
    const node = rows[Math.max(0, Math.min(rows.length - 1, row))];
    onSelect(node);
    const top = rows.indexOf(node) * LINE;
    const element = box.current!;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (top > element.scrollTop + element.clientHeight - LINE * 2) element.scrollTop = top - element.clientHeight + LINE * 2;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const node = selected ?? rows[0];
    const row = rows.indexOf(node);
    if (event.key === "ArrowDown") show(row + 1);
    else if (event.key === "ArrowUp") show(row - 1);
    else if (event.key === "Home") show(0);
    else if (event.key === "End") show(rows.length - 1);
    else if (event.key === "ArrowRight") {
      if (folded.has(node)) fold(node, false);
      else show(row + 1);
    } else if (event.key === "ArrowLeft") {
      if (doc.size[node] && !folded.has(node)) fold(node, true);
      else if (doc.parent[node] >= 0) show(rows.indexOf(doc.parent[node]));
    } else return;
    event.preventDefault();
  };

  return (
    <div ref={box} className="code tree tray-deep" role="tree" aria-label="JSON as a tree" tabIndex={0} aria-activedescendant={selected === null ? undefined : `${id}-${selected}`} onKeyDown={onKeyDown}>
      <div style={{ height: rows.length * LINE, position: "relative" }}>
        <div style={{ transform: `translateY(${first * LINE}px)` }}>
          {rows.slice(first, last).map((node) => {
            const size = doc.size[node];
            return (
              <div
                key={node}
                id={`${id}-${node}`}
                role="treeitem"
                aria-level={doc.depth[node] + 1}
                aria-expanded={size ? !folded.has(node) : undefined}
                aria-selected={node === selected}
                className="tree-row"
                data-found={found.has(node) || undefined}
                style={{ paddingLeft: 10 + doc.depth[node] * 20 }}
                onClick={() => onSelect(node)}
                onDoubleClick={() => size && fold(node)}
              >
                {size > 0 && (
                  <span
                    className="tree-fold"
                    data-folded={folded.has(node) || undefined}
                    onClick={(event) => {
                      event.stopPropagation();
                      fold(node);
                    }}
                  />
                )}
                <Label doc={doc} node={node} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Label({ doc, node }: { doc: FlatJson; node: number }) {
  const { kind, size, start, end, keyStart, text } = doc;
  const isObject = kind[node] === Kind.Object;
  const value = kind[node] <= Kind.Array ? (isObject ? `{ ${plural(size[node], "key")} }` : `[ ${plural(size[node], "item")} ]`) : text.slice(start[node], Math.min(end[node], start[node] + 300));
  return (
    <>
      <b className="tree-key">{keyStart[node] >= 0 ? keyOf(doc, node) : <IndexOf doc={doc} node={node} />}</b>
      <span className={kind[node] <= Kind.Array ? "code-soft" : kind[node] === Kind.String ? "code-string" : ""}>{value}</span>
    </>
  );
}

/** Items of a list have no name, so they show their position. */
function IndexOf({ doc, node }: { doc: FlatJson; node: number }) {
  const parent = doc.parent[node];
  if (parent < 0) return doc.roots > 1 ? "document" : "$";
  // Children of the same size follow at equal distances, which makes this a short walk in most lists.
  let index = 0;
  for (let at = parent + 1; at < node; at = doc.next[at]) index++;
  return index;
}
