import type { GlyphMetrics } from "@/lib/board/glyph-metrics";
import { maxAngle, pivotOf, push, STILL, swingOnHooks, type Plate, type Swing } from "./plate";
import { pull, rest, settled, spring, type SpringFeel } from "./spring";

export interface Point {
  x: number;
  y: number;
}
export interface Pose extends Point {
  scale: number;
}

type Mode = "hung" | "travelling" | "held";

const TRAVEL: SpringFeel = { pull: 185, drag: 21 };
const GROW: SpringFeel = { pull: 150, drag: 17 };
const FOLLOW: SpringFeel = { pull: 620, drag: 42 };
const GRAVITY = 150;
/** Speed of the little hop that takes a tool off its hooks, in units per second. */
const HOP = -13;

/**
 * One tool on the board. While it hangs it rattles on its hooks (plate.ts). Once it is lifted it hangs
 * from a single point that travels on springs, and leans the way a held object does when the hand moves.
 */
export class ToolBody {
  readonly plate: Plate;
  private mode: Mode = "hung";
  private swing: Swing = STILL;
  private x = spring(0);
  private y = spring(0);
  private size = spring(1);
  private lean = spring(0);
  /** The point it hangs from while lifted, seen from the left hook, in board units. */
  private grip: [number, number];
  /** Where the grip is going, or null when it is going back to its hooks. */
  private target: Pose | null = null;
  private delay = 0;

  constructor(
    readonly element: HTMLElement,
    readonly metrics: GlyphMetrics,
  ) {
    this.plate = { span: metrics.span[0], mass: metrics.mass, gyration: metrics.gyration, travel: metrics.travel };
    this.grip = this.middle();
  }

  get hanging() {
    return this.mode === "hung";
  }

  private middle(): [number, number] {
    return [this.metrics.span[0] / 2, this.metrics.span[1] / 2];
  }

  /** A push from the pointer. `point` and `speed` are in board units. */
  nudge(point: Point, speed: Point) {
    if (this.mode === "hung") this.swing = push(this.plate, this.swing, [point.x, point.y], [speed.x, speed.y]);
  }

  /** Turns a hanging tool a little, for example when the page opens or something heavy lands. */
  shake(spin: number) {
    if (this.mode === "hung") this.swing = { angle: this.swing.angle, spin: this.swing.spin + spin };
  }

  /** Takes the tool off its hooks and sends it to a place. `delay` is in seconds. */
  sendTo(target: Pose, pitch: number, delay = 0) {
    if (this.mode === "hung") this.leave(pitch);
    this.mode = "travelling";
    this.setGrip(this.middle(), pitch);
    this.target = target;
    this.delay = delay;
    this.element.dataset.flying = "";
  }

  /** Puts the tool at a place at once, without moving there. */
  placeAt(target: Pose, pitch: number) {
    this.mode = "travelling";
    this.setGrip(this.middle(), pitch);
    this.target = target;
    this.delay = 0;
    rest(this.x, target.x);
    rest(this.y, target.y);
    rest(this.size, target.scale);
    rest(this.lean, 0);
    this.element.dataset.lifted = "";
    this.draw(pitch);
  }

  sendHome(pitch: number, delay = 0) {
    if (this.mode === "hung") return;
    this.setGrip(this.middle(), pitch);
    this.mode = "travelling";
    this.target = null;
    this.delay = delay;
    this.element.dataset.flying = "";
  }

  /** Picks the tool up at a point. The point is in pixels from the left hook of its own spot. */
  hold(at: Point, pitch: number) {
    if (this.mode === "hung") this.leave(pitch, 0);
    const local = this.toLocal(at, pitch);
    this.mode = "held";
    this.setGrip(local, pitch);
    this.target = { ...at, scale: 1.07 };
    this.delay = 0;
  }

  drag(to: Point) {
    if (this.mode === "held") this.target = { ...to, scale: 1.07 };
  }

  /** Its spot moved under it (the visitor hung it somewhere else), so keep it where the eye sees it. */
  rebase(dx: number, dy: number) {
    if (this.mode === "hung") return;
    this.x.value -= dx;
    this.y.value -= dy;
  }

  /** Hangs still on its hooks from now on. */
  settle(pitch: number) {
    if (this.target && this.mode === "travelling") return this.placeAt(this.target, pitch);
    this.land(0);
    this.swing = STILL;
    this.draw(pitch);
  }

  /** Moves forward in time and draws. Returns false when nothing moves any more. */
  step(seconds: number, pitch: number): boolean {
    if (this.mode === "hung") {
      if (this.swing === STILL) return false;
      this.swing = swingOnHooks(this.plate, this.swing, seconds);
      this.draw(pitch);
      return this.swing !== STILL;
    }
    if (this.delay > 0) {
      this.delay -= seconds;
      return true;
    }
    const feel = this.mode === "held" ? FOLLOW : TRAVEL;
    const goal = this.target ?? { x: this.grip[0] * pitch, y: this.grip[1] * pitch, scale: 1 };
    const pushX = pull(this.x, goal.x, feel, seconds) / pitch;
    pull(this.y, goal.y, feel, seconds);
    pull(this.size, goal.scale, GROW, seconds);
    this.swingFree(pushX, seconds);
    const arrived = settled(this.x, goal.x, 0.4) && settled(this.y, goal.y, 0.4) && settled(this.size, goal.scale, 0.004);
    if (arrived && !this.target) {
      this.land(this.lean.speed);
    } else if (arrived && this.mode === "travelling" && Math.abs(this.lean.value) < 0.002 && Math.abs(this.lean.speed) < 0.02) {
      rest(this.lean, 0);
      delete this.element.dataset.flying;
      this.draw(pitch);
      return false;
    }
    this.draw(pitch);
    return true;
  }

  /** Where a point of the plate is right now, in pixels from the left hook of its spot. */
  toBoard([gx, gy]: readonly [number, number], pitch: number): Point {
    if (this.mode === "hung") return { x: gx * pitch, y: gy * pitch };
    const scale = this.size.value * pitch;
    const cos = Math.cos(this.lean.value);
    const sin = Math.sin(this.lean.value);
    const x = (gx - this.grip[0]) * scale;
    const y = (gy - this.grip[1]) * scale;
    return { x: this.x.value + x * cos - y * sin, y: this.y.value + x * sin + y * cos };
  }

  private toLocal(at: Point, pitch: number): [number, number] {
    const scale = this.size.value * pitch;
    const cos = Math.cos(-this.lean.value);
    const sin = Math.sin(-this.lean.value);
    const x = at.x - this.x.value;
    const y = at.y - this.y.value;
    return [this.grip[0] + (x * cos - y * sin) / scale, this.grip[1] + (x * sin + y * cos) / scale];
  }

  /** Changes the point it hangs from without moving the plate on screen. */
  private setGrip(grip: [number, number], pitch: number) {
    const place = this.toBoard(grip, pitch);
    this.grip = grip;
    if (this.mode === "hung") return;
    this.x.value = place.x;
    this.y.value = place.y;
  }

  private leave(pitch: number, hop = HOP) {
    this.grip = this.middle();
    this.x = spring(this.grip[0] * pitch);
    this.y = spring(this.grip[1] * pitch);
    this.y.speed = hop * pitch;
    this.size = spring(1);
    this.lean = { value: this.swing.angle, speed: this.swing.spin };
    this.swing = STILL;
    this.mode = "travelling";
    this.element.dataset.lifted = "";
    this.element.dataset.flying = "";
  }

  private land(spin: number) {
    this.mode = "hung";
    const limit = maxAngle(this.plate) * 0.8;
    // It never lands perfectly straight. The knock is what makes it feel like metal.
    const knock = Math.max(-1.6, Math.min(1.6, spin * 0.5 + (spin < 0 ? -0.9 : 0.9)));
    this.swing = { angle: Math.max(-limit, Math.min(limit, this.lean.value)), spin: knock };
    delete this.element.dataset.lifted;
    delete this.element.dataset.flying;
  }

  /** A pendulum whose nail is moving. `pushX` is the sideways acceleration of that nail in units per second squared. */
  private swingFree(pushX: number, seconds: number) {
    const [mx, my] = this.metrics.mass;
    const dx = mx - this.grip[0];
    const dy = my - this.grip[1];
    const arm = Math.max(0.8, Math.hypot(dx, dy)) * this.size.value;
    const length = (arm * arm + (this.metrics.gyration * this.size.value) ** 2) / arm;
    // Held off centre it wants to hang with its weight under the hand, but it never turns upside down.
    const wanted = this.mode === "held" ? Math.max(-0.3, Math.min(0.3, dy > 0.4 ? Math.atan2(dx, dy) : dx * 0.05)) : 0;
    const drive = Math.max(-GRAVITY * 0.75, Math.min(GRAVITY * 0.75, pushX * 0.35));
    const steps = Math.max(1, Math.ceil(seconds / 0.004));
    const step = seconds / steps;
    for (let i = 0; i < steps; i++) {
      const turn = (-GRAVITY * 1.5 * Math.sin(this.lean.value - wanted) + drive * Math.cos(this.lean.value)) / length - 3.4 * this.lean.speed;
      this.lean.speed += turn * step;
      this.lean.value += this.lean.speed * step;
    }
  }

  private draw(pitch: number) {
    const { style } = this.element;
    if (this.mode === "hung") {
      const pivot = pivotOf(this.plate, this.swing.angle) * pitch;
      style.transform = this.swing === STILL ? "" : `translate3d(${pivot.toFixed(2)}px,0,0) rotate(${this.swing.angle.toFixed(5)}rad) translate(${(-pivot).toFixed(2)}px,0)`;
      return;
    }
    const [gx, gy] = this.grip;
    style.transform = `translate3d(${this.x.value.toFixed(2)}px,${this.y.value.toFixed(2)}px,0) rotate(${this.lean.value.toFixed(5)}rad) scale(${this.size.value.toFixed(4)}) translate(${(-gx * pitch).toFixed(2)}px,${(-gy * pitch).toFixed(2)}px)`;
  }
}
