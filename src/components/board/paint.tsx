import { stencilSizes } from "@/lib/board/glyph-metrics";
import { layouts, type LayoutName } from "@/lib/board/layouts";
import { groups, type Group } from "@/lib/tools/registry";

/** Group names and lines, painted on the bare board before anything was hung on it. */
export function Paint({ name }: { name: LayoutName }) {
  const { columns, rows, stencil, stencils, lines } = layouts[name];
  const scale = stencil / 1.5;
  return (
    <svg className={`paint paint-${name}`} viewBox={`0 0 ${columns} ${rows}`} aria-hidden focusable="false">
      {lines.map(([x1, y1, x2, y2]) => (
        <line key={`${x1} ${y1} ${x2}`} x1={x1} y1={y1} x2={x2} y2={y2} className="paint-line" />
      ))}
      {(Object.keys(groups) as Group[]).map((group) => {
        const [x, y] = stencils[group];
        const [width, height] = stencilSizes[group];
        return (
          <g key={group} transform={`translate(${x} ${y})`}>
            {/* The line stops before the word, as it would under a real stencil. */}
            <rect className="paint-mask" x={-0.35} y={0} width={width * scale + 0.7} height={height * scale} />
            <use href={`#stencil-${group}`} className="paint-word" transform={`scale(${scale / 100})`} />
          </g>
        );
      })}
    </svg>
  );
}
