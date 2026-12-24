import type { CSSProperties } from "react";
import { hangIn } from "@/lib/board/hang";
import type { ToolId } from "@/lib/tools/registry";
import { glyphStyle, Hooks, OutlineArt, PlateArt } from "./plate-art";

interface HungPlateProps {
  id: ToolId;
  /** The tool is scaled to fit into this many rows, as far as its hooks allow. */
  rows: number;
  maxColumns: number;
  /** Takes up only the rows it needs, so that something can stand right below it. */
  tight?: boolean;
  /** Wraps the plate itself, for example in a ViewTransition. */
  around?: (plate: React.ReactNode) => React.ReactNode;
}

/** One tool on a small piece of board, with its outline and hooks. Its size is a whole number of holes. */
export function HungPlate({ id, rows, maxColumns, tight = false, around = (plate) => plate }: HungPlateProps) {
  const { scale, columns, column, row, rows: needed } = hangIn(id, rows, maxColumns);
  const box = { "--w": columns, "--h": tight ? needed : rows } as CSSProperties;
  // Inside, one unit of the letterform is `scale` holes long, so everything the board uses still fits.
  const inner = { ...glyphStyle(id), "--p": `calc(var(--pitch) * ${scale})`, left: `calc(${column + 0.5} * var(--pitch))`, top: `calc(${row + 0.5} * var(--pitch))` } as CSSProperties;
  return (
    <span className="hung" style={box}>
      <span className="hung-origin" style={inner} data-hung={id}>
        <OutlineArt id={id} />
        {around(
          <span className="plate" data-plate={id}>
            <PlateArt id={id} />
          </span>,
        )}
        <Hooks id={id} />
      </span>
    </span>
  );
}
