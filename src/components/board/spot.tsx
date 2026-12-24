import Link from "next/link";
import { memo, ViewTransition, type CSSProperties } from "react";
import { layouts, type LayoutName } from "@/lib/board/layouts";
import { labelOffset, type Arrangement } from "@/lib/board/placement";
import { rail } from "@/lib/store/rail";
import { site } from "@/config/site";
import { isPlanned, tools, type ToolId } from "@/lib/tools/registry";
import { glyphStyle, Hooks, OutlineArt, PlateArt } from "./plate-art";

const names = Object.keys(layouts) as LayoutName[];
const MISSING = "Not built yet. Want to build it?";

/** Its place on all three boards. CSS picks the board that is on screen. */
function placeStyle(id: ToolId, boards: Record<LayoutName, Arrangement>): CSSProperties {
  const style: Record<string, string | number> = { ...glyphStyle(id) };
  for (const name of names) {
    const [column, row] = boards[name][id];
    const label = labelOffset(id, layouts[name].columns, column);
    const key = `--${name[0]}`;
    Object.assign(style, { [`${key}x`]: column, [`${key}y`]: row, [`${key}l`]: label.x, [`${key}t`]: label.y, [`${key}e`]: label.end ? "-100%" : "0%", [`${key}r`]: column > layouts[name].columns / 2 ? 1 : 0 });
  }
  return style as CSSProperties;
}

interface SpotProps {
  id: ToolId;
  boards: Record<LayoutName, Arrangement>;
  /** Just hung here by the visitor, so its outline is painted while they watch. */
  fresh: boolean;
}

/** One tool on the board: painted outline, painted name, two hooks, and the plate that hangs on them. */
export const Spot = memo(function Spot({ id, boards, fresh }: SpotProps) {
  // As on a real workshop board: an empty outline says that a tool is missing.
  if (isPlanned(id)) {
    return (
      <li className="spot" data-spot={id} style={placeStyle(id, boards)} suppressHydrationWarning>
        <a href={site.contributing} className="spot-link" aria-label={`${tools[id].name}. ${MISSING}`} draggable={false}>
          <OutlineArt id={id} />
          <span className="spot-name">
            {tools[id].name}
            <span className="spot-missing">{MISSING}</span>
          </span>
        </a>
        <Hooks id={id} />
      </li>
    );
  }
  return (
    <li className="spot" data-spot={id} data-fresh={fresh || undefined} style={placeStyle(id, boards)} suppressHydrationWarning>
      <Link href={`/${id}`} prefetch={false} className="spot-link" data-tool={id} onClick={() => rail.passTo(id)} draggable={false}>
        <OutlineArt id={id} />
        <span className="spot-name">{tools[id].name}</span>
        <ViewTransition name={`tool-${id}`} share="fly" default="none">
          <span className="plate" data-plate={id}>
            <PlateArt id={id} />
          </span>
        </ViewTransition>
      </Link>
      <Hooks id={id} />
    </li>
  );
});
