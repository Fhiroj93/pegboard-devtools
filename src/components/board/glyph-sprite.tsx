import { glyphShapes, stencilShapes } from "@/lib/board/glyph-shapes";

/**
 * All letterforms, once per page and out of sight. Everything that shows a tool points here with <use>,
 * so the outline on the board, the plate, its side and its shadow are always the same shape.
 */
export function GlyphSprite() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        {Object.entries(glyphShapes).map(([id, { face, side }]) => (
          <g key={id}>
            <path id={`face-${id}`} d={face} pathLength={100} />
            <path id={`side-${id}`} d={side} />
          </g>
        ))}
        {Object.entries(stencilShapes).map(([group, shape]) => (
          <path key={group} id={`stencil-${group}`} d={shape} />
        ))}
      </defs>
    </svg>
  );
}
