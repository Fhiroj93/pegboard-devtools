import Link from "next/link";
import type { Guess } from "@/lib/detect";
import { rail } from "@/lib/store/rail";
import { tools } from "@/lib/tools/registry";

interface FrontProps {
  guesses: readonly Guess[];
  chosen: number;
}

/**
 * The rods and paper tags of the tools that were called to the rail. The plates themselves are the ones
 * from the board: the engine brings them here and hangs these tags on them.
 */
export function Front({ guesses, chosen }: FrontProps) {
  return (
    <ol className="front" aria-label="Tools that fit">
      {guesses.map(({ tool, reason }, i) => (
        <li key={tool} data-slot={tool}>
          <i className="rod" data-rod />
          <i className="rod" data-rod />
          <div className="tag" data-tag data-chosen={i === chosen || undefined} data-best={i === 0 || undefined}>
            <Link href={`/${tool}`} prefetch={i === 0} className="tag-paper" onClick={() => rail.passTo(tool)}>
              <b className="tag-name">{tools[tool].name}</b>
              <span className="tag-reason">{reason}</span>
              {i === chosen && <span className="tag-key" aria-hidden />}
            </Link>
          </div>
        </li>
      ))}
    </ol>
  );
}
