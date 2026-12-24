import { metricsOf } from "@/lib/board/placement";
import type { ToolId } from "@/lib/tools/registry";

const hundred = (value: number) => Math.round(value * 100);

/** The part of the drawing that a tool covers, in the hundredths of a unit that the paths use. */
export function viewBoxOf(id: ToolId) {
  return metricsOf(id).box.map(hundred).join(" ");
}

/** Size of the letterform around its left hook, in board units. board.css turns it into pixels. */
export function glyphStyle(id: ToolId): Record<string, number> {
  const [left, top, width, height] = metricsOf(id).box;
  return { "--gl": left, "--gt": top, "--gw": width, "--gh": height };
}

/** A tool cut from thick plate: its shadow on the board, its side, and its face. */
export function PlateArt({ id, className = "" }: { id: ToolId; className?: string }) {
  return (
    <svg className={`plate-art ${className}`} viewBox={viewBoxOf(id)} aria-hidden focusable="false">
      <use href={`#side-${id}`} className="plate-cast" />
      <use href={`#side-${id}`} className="plate-side" />
      <use href={`#face-${id}`} className="plate-face" />
    </svg>
  );
}

/** The outline that is painted on the board behind a tool. */
export function OutlineArt({ id, className = "" }: { id: ToolId; className?: string }) {
  return (
    <svg className={`outline-art ${className}`} viewBox={viewBoxOf(id)} aria-hidden focusable="false">
      <use href={`#face-${id}`} className="outline-line" />
      <use href={`#face-${id}`} className="outline-gap" />
    </svg>
  );
}

/** Two steel hooks. They stay on the board when the tool is away. */
export function Hooks({ id }: { id: ToolId }) {
  const { span, slot } = metricsOf(id);
  const width = hundred(slot) * 1.25;
  return (
    <svg className="hooks" viewBox="0 0 100 100" aria-hidden focusable="false">
      {[0, hundred(span[0])].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect className="hook-wall" x={-width / 2 - 5} y={-38} width={width} height={52} rx={width / 2} />
          <rect className="hook-face" x={-width / 2} y={-44} width={width} height={52} rx={width / 2} />
        </g>
      ))}
    </svg>
  );
}
