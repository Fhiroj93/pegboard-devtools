import type { FrontPlace } from "@/lib/board/front";
import type { ToolBody } from "./tool-body";

/**
 * The two rods that carry a tool from the rail, and the paper tag on a string under it. The tag swings
 * on its own, a little later than the tool, which is what makes the pair look loose.
 */
export class FrontTag {
  private angle = 0;
  private spin = 0;
  private lastX: number | null = null;
  private lastSpeed = 0;
  private readonly paper: HTMLElement;
  private readonly rods: HTMLElement[];
  private readonly knot: [number, number];

  constructor(
    readonly slot: HTMLElement,
    private readonly body: ToolBody,
  ) {
    this.paper = slot.querySelector<HTMLElement>("[data-tag]")!;
    this.rods = [...slot.querySelectorAll<HTMLElement>("[data-rod]")];
    this.knot = lowestPoint(body);
  }

  hang(place: FrontPlace, pitch: number, still: boolean) {
    const reach = (this.body.metrics.span[0] / 2) * place.scale * pitch;
    this.rods.forEach((rod, i) => {
      rod.style.left = `${place.x + (i ? reach : -reach)}px`;
      rod.style.height = `${place.y}px`;
    });
    const string = place.x - reach + this.knot[0] * place.scale * pitch;
    const left = Math.max(place.from, Math.min(place.to - place.tagWidth, string - place.tagWidth / 2));
    // The string may leave the middle of the tag, but not its upper edge between the two cut corners.
    const before = Math.max(26, Math.min(place.tagWidth - 26, string - left));
    this.paper.style.setProperty("--tag-width", `${Math.round(place.tagWidth)}px`);
    this.paper.style.setProperty("--tag-hole", `${Math.round(before)}px`);
    if (!still && this.lastX === null) this.spin = place.x % 2 > 1 ? 2.2 : -2.2;
  }

  step(seconds: number, home: (body: ToolBody) => [number, number], pitch: number): boolean {
    const [homeX, homeY] = home(this.body);
    const at = this.body.toBoard(this.knot, pitch);
    const x = homeX + at.x;
    if (seconds > 0) {
      const speed = this.lastX === null ? 0 : (x - this.lastX) / seconds;
      const push = Math.max(-26000, Math.min(26000, (speed - this.lastSpeed) / seconds));
      this.lastSpeed = speed;
      for (let i = 0; i < 4; i++) {
        this.spin += ((-Math.sin(this.angle) * 74 + push * 0.0022 * Math.cos(this.angle) - this.spin * 3.4) * seconds) / 4;
        this.angle = Math.max(-0.9, Math.min(0.9, this.angle + (this.spin * seconds) / 4));
      }
    }
    this.lastX = x;
    this.paper.style.transform = `translate3d(${x.toFixed(1)}px,${(homeY + at.y).toFixed(1)}px,0) rotate(${this.angle.toFixed(4)}rad)`;
    if (Math.abs(this.angle) > 0.002 || Math.abs(this.spin) > 0.02) return true;
    this.angle = 0;
    this.spin = 0;
    return false;
  }
}

/** The string is tied round the lowest part of the letters that is closest to the middle. */
function lowestPoint({ metrics }: ToolBody): [number, number] {
  const { cells, box, mass } = metrics;
  const row = cells.rows[cells.rows.length - 1];
  let best = mass[0];
  let distance = Infinity;
  for (let i = 0; i < row.length; i++) {
    const x = (cells.left + i + 0.5) / 2;
    if (row[i] === "1" && Math.abs(x - mass[0]) < distance) {
      best = x;
      distance = Math.abs(x - mass[0]);
    }
  }
  return [best, box[1] + box[3] - 0.15];
}
