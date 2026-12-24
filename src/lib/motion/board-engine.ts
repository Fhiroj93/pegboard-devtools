import { frontPlaces } from "@/lib/board/front";
import type { BoardLayout, Spot } from "@/lib/board/layouts";
import { metricsOf, nearestFree, toUnits, type Arrangement } from "@/lib/board/placement";
import type { ToolId } from "@/lib/tools/registry";
import { FrontTag } from "./front-tag";
import { ToolBody, type Point } from "./tool-body";

export interface BoardEvents {
  /** A tool was picked up, or it moved over another free spot. */
  hover(id: ToolId, spot: Spot | null): void;
  /** A tool was let go. `spot` is null when it goes back to where it was. */
  drop(id: ToolId, spot: Spot | null): void;
}

interface Grab {
  id: ToolId;
  pointer: number;
  start: Point;
  /** Set once the tool is off its hooks. Before that it is still just a press on a link. */
  held: boolean;
  spot: Spot | null;
  timer?: number;
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A mouse has to travel this far before a press becomes a drag. */
const SLIP = 6;
/** How long a finger has to rest on a tool to pick it up. Shorter presses scroll or open. */
const PRESS_MS = 320;

/**
 * Moves everything on the board. React draws the board once and then stays out of the way: this class owns
 * the plates' transforms, runs one animation loop while something moves, and sleeps when nothing does.
 */
export class BoardEngine {
  private bodies = new Map<ToolId, ToolBody>();
  private tags: FrontTag[] = [];
  private front: ToolId[] = [];
  private pitch = 32;
  private request = 0;
  private last = 0;
  private onScreen = true;
  private grab: Grab | null = null;
  private pointer: (Point & { time: number }) | null = null;
  private touching = new Set<ToolId>();
  private suppressClick = false;
  private listeners = new AbortController();
  private watchers: { disconnect(): void }[] = [];

  constructor(
    private frame: HTMLElement,
    private layout: BoardLayout,
    private arrangement: Arrangement,
    private events: BoardEvents,
  ) {
    for (const element of frame.querySelectorAll<HTMLElement>("[data-plate]")) {
      const id = element.dataset.plate as ToolId;
      this.bodies.set(id, new ToolBody(element, metricsOf(id)));
    }
    this.measure();
    this.listen();
  }

  destroy() {
    cancelAnimationFrame(this.request);
    this.listeners.abort();
    this.watchers.forEach((watcher) => watcher.disconnect());
    clearTimeout(this.grab?.timer);
    this.bodies.forEach((body) => body.settle(this.pitch));
  }

  /** A short rattle through the whole board, from the top left, as if the door had just closed. */
  greet() {
    if (calm()) return;
    for (const [id, body] of this.bodies) {
      const [column, row] = this.arrangement[id];
      setTimeout(() => this.shake(body, (column % 2 ? 1 : -1) * (0.8 + ((column * 7 + row * 3) % 5) * 0.16)), 60 + (column + row) * 14);
    }
  }

  /** Tells the engine about a new arrangement. Tools that are in the air stay where the eye sees them. */
  setBoard(layout: BoardLayout, arrangement: Arrangement) {
    for (const [id, body] of this.bodies) {
      const [oldX, oldY] = this.arrangement[id];
      const [x, y] = arrangement[id];
      if (layout === this.layout && (oldX !== x || oldY !== y)) body.rebase((x - oldX) * this.pitch, (y - oldY) * this.pitch);
    }
    this.layout = layout;
    this.arrangement = arrangement;
    this.measure();
    this.wake();
  }

  /** Hangs these tools from the rail, best match first, and puts all others back. */
  present(ids: ToolId[]) {
    const still = calm();
    // Mark them before anything is measured, or the browser would start to fade them out.
    for (const id of ids) this.body(id).element.dataset.lifted = "";
    const rect = this.frame.getBoundingClientRect();
    const seen = Math.max(250, Math.min(780, (window.visualViewport?.height ?? innerHeight) - Math.max(0, rect.top)));
    const sizes = ids.map((id) => {
      const { box, span } = metricsOf(id);
      return { width: box[2] * this.pitch, height: box[3] * this.pitch, hookX: (span[0] / 2 - box[0]) * this.pitch, hookY: -box[1] * this.pitch };
    });
    const places = frontPlaces(sizes, { width: rect.width, height: seen });
    for (const id of this.front) if (!ids.includes(id)) this.body(id).sendHome(this.pitch);

    this.tags = ids.flatMap((id, i) => {
      const slot = this.frame.querySelector<HTMLElement>(`[data-slot="${id}"]`);
      const place = places[i];
      const body = this.body(id);
      const [homeX, homeY] = this.home(id);
      const target = { x: place.x - homeX, y: place.y - homeY, scale: place.scale };
      if (still) body.placeAt(target, this.pitch);
      else body.sendTo(target, this.pitch, this.front.includes(id) ? 0 : i * 0.07);
      if (!slot) return [];
      const known = this.tags.find((tag) => tag.slot === slot);
      const tag = known ?? new FrontTag(slot, body);
      tag.hang(place, this.pitch, still);
      return [tag];
    });
    if (ids.length) this.sink(ids[0]);
    else if (this.front.length && !still) this.comeBack();
    this.front = ids;
    if (still) this.tags.forEach((tag) => tag.step(0, (id) => this.homeOf(id), this.pitch));
    this.wake();
  }

  /** The others leave one after the other, starting beside the best match. The fading itself is CSS. */
  private sink(best: ToolId) {
    const [x, y] = this.arrangement[best];
    for (const [id, { element }] of this.bodies) {
      const [ox, oy] = this.arrangement[id];
      element.style.transitionDelay = `${Math.min(170, Math.hypot(ox - x, oy - y) * 9).toFixed(0)}ms`;
    }
  }

  /** Tools that were away click back onto their hooks, which makes them rattle. */
  private comeBack() {
    for (const [id, body] of this.bodies) body.shake((this.arrangement[id][0] % 2 ? 1 : -1) * 0.7);
  }

  /** Starts a tool at a place on the screen and lets it fly back to its hooks. Used when you return to the board. */
  flyHome(id: ToolId, from: DOMRect) {
    const body = this.bodies.get(id);
    if (!body || calm()) return;
    const { box, span } = metricsOf(id);
    const frame = this.frame.getBoundingClientRect();
    const [homeX, homeY] = this.home(id);
    const scale = from.width / (box[2] * this.pitch);
    body.placeAt({ x: from.left - frame.left + (span[0] / 2 - box[0]) * this.pitch * scale - homeX, y: from.top - frame.top - box[1] * this.pitch * scale - homeY, scale }, this.pitch);
    body.sendHome(this.pitch, 0.05);
    this.wake();
  }

  /** A knock on one tool, for example after it was moved with the keyboard. */
  knock(id: ToolId) {
    if (!calm()) this.shake(this.body(id), 1.4);
  }

  private body = (id: ToolId) => this.bodies.get(id)!;
  private homeOf = (body: ToolBody) => this.home(body.element.dataset.plate as ToolId);

  private home(id: ToolId): [number, number] {
    const [x, y] = toUnits(this.arrangement[id]);
    return [x * this.pitch, y * this.pitch];
  }

  private shake(body: ToolBody, spin: number) {
    body.shake(spin);
    this.wake();
  }

  private measure() {
    const width = this.frame.clientWidth;
    if (width) this.pitch = width / this.layout.columns;
  }

  private wake() {
    if (this.request || !this.onScreen || document.hidden) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const seconds = Math.min(1 / 30, this.last ? (now - this.last) / 1000 : 1 / 60);
    this.last = now;
    let moving = false;
    for (const [id, body] of this.bodies) {
      const flying = !body.hanging;
      if (body.step(seconds, this.pitch)) moving = true;
      if (flying && body.hanging) this.feelLanding(id);
    }
    for (const tag of this.tags) if (tag.step(seconds, this.homeOf, this.pitch)) moving = true;
    this.request = moving ? requestAnimationFrame(this.tick) : 0;
  };

  /** Hanging something heavy on a board makes its neighbours rattle a little. */
  private feelLanding(id: ToolId) {
    const [x, y] = this.arrangement[id];
    for (const [other, body] of this.bodies) {
      if (other === id) continue;
      const [ox, oy] = this.arrangement[other];
      const distance = Math.hypot(ox - x, oy - y);
      if (distance < 12) body.shake((ox < x ? 1 : -1) * 0.55 * (1 - distance / 12));
    }
  }

  private listen() {
    const { signal } = this.listeners;
    const { frame } = this;
    frame.addEventListener("pointermove", this.onMove, { signal });
    frame.addEventListener("pointerleave", () => (this.pointer = null), { signal });
    frame.addEventListener("pointerdown", this.onDown, { signal });
    window.addEventListener("pointerup", this.onUp, { signal });
    window.addEventListener("pointercancel", () => this.release(false), { signal });
    window.addEventListener("keydown", (event) => event.key === "Escape" && this.release(false), { signal });
    // While a tool is in the hand the page must not scroll, and the press must not open the link's menu.
    frame.addEventListener("touchmove", (event) => this.grab?.held && event.preventDefault(), { signal, passive: false });
    frame.addEventListener("contextmenu", (event) => this.grab && this.grab.timer && event.preventDefault(), { signal });
    frame.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
    frame.addEventListener("click", this.onClick, { signal, capture: true });
    document.addEventListener("visibilitychange", () => this.wake(), { signal });

    const screen = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      if (this.onScreen) this.wake();
    });
    screen.observe(frame);
    const size = new ResizeObserver(() => {
      const before = this.pitch;
      this.measure();
      if (before === this.pitch) return;
      this.bodies.forEach((body) => body.settle(this.pitch));
      if (this.front.length) this.present(this.front);
    });
    size.observe(frame);
    this.watchers = [screen, size];
  }

  private at(event: PointerEvent): Point {
    const rect = this.frame.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onMove = (event: PointerEvent) => {
    const point = this.at(event);
    if (this.grab && event.pointerId === this.grab.pointer) this.moveGrab(event, point);
    else if (event.pointerType !== "touch" && !this.front.length) this.brush(point, event.timeStamp);
  };

  /** The pointer passes through the board like a hand through wind chimes. */
  private brush(point: Point, time: number) {
    const before = this.pointer;
    this.pointer = { ...point, time };
    if (!before || calm()) return;
    const elapsed = Math.max(0.004, (time - before.time) / 1000);
    if (elapsed > 0.12) return;
    const speed = { x: (point.x - before.x) / elapsed / this.pitch, y: (point.y - before.y) / elapsed / this.pitch };
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - before.x, point.y - before.y) / (this.pitch / 2)));
    const struck = new Set<ToolId>();
    for (let i = 1; i <= steps; i++) {
      const x = (before.x + ((point.x - before.x) * i) / steps) / this.pitch;
      const y = (before.y + ((point.y - before.y) * i) / steps) / this.pitch;
      for (const [id, body] of this.bodies) {
        const [hookX, hookY] = toUnits(this.arrangement[id]);
        const local = { x: x - hookX, y: y - hookY };
        if (struck.has(id) || !this.covers(id, local)) continue;
        struck.add(id);
        // Hitting an edge gives a real push. Moving along inside the metal only drags a little.
        const grip = this.touching.has(id) ? 0.12 : 1;
        body.nudge(local, { x: speed.x * grip, y: speed.y * grip * 0.6 });
      }
    }
    this.touching = struck;
    if (struck.size) this.wake();
  }

  private covers(id: ToolId, { x, y }: Point) {
    const { cells } = metricsOf(id);
    return cells.rows[Math.floor(y * 2) - cells.top]?.[Math.floor(x * 2) - cells.left] === "1";
  }

  private onDown = (event: PointerEvent) => {
    this.suppressClick = false;
    const plate = (event.target as Element).closest<HTMLElement>("[data-plate]");
    if (!plate || event.button !== 0 || !event.isPrimary || this.front.length) return;
    const id = plate.dataset.plate as ToolId;
    this.grab = { id, pointer: event.pointerId, start: this.at(event), held: false, spot: null };
    if (event.pointerType === "touch") this.grab.timer = window.setTimeout(() => this.pickUp(), PRESS_MS);
  };

  private moveGrab(event: PointerEvent, point: Point) {
    const grab = this.grab!;
    if (!grab.held) {
      const slipped = Math.hypot(point.x - grab.start.x, point.y - grab.start.y) > SLIP;
      if (!slipped) return;
      // A finger that moves before the press is long enough wants to scroll.
      if (event.pointerType === "touch") return this.release(false);
      this.pickUp();
    }
    const [homeX, homeY] = this.home(grab.id);
    const body = this.body(grab.id);
    body.drag({ x: point.x - homeX, y: point.y - homeY });
    this.wake();
    const hook = body.toBoard([0, 0], this.pitch);
    const wanted: Spot = [Math.round((homeX + hook.x) / this.pitch - 0.5), Math.round((homeY + hook.y) / this.pitch - 0.5)];
    const spot = nearestFree(this.layout, this.arrangement, grab.id, wanted, 4);
    if (spot?.[0] === grab.spot?.[0] && spot?.[1] === grab.spot?.[1]) return;
    grab.spot = spot;
    this.events.hover(grab.id, spot);
  }

  private pickUp() {
    const { grab } = this;
    if (!grab || grab.held) return;
    grab.held = true;
    this.suppressClick = true;
    navigator.vibrate?.(8);
    const [homeX, homeY] = this.home(grab.id);
    this.body(grab.id).hold({ x: grab.start.x - homeX, y: grab.start.y - homeY }, this.pitch);
    this.frame.dataset.holding = "";
    this.events.hover(grab.id, this.arrangement[grab.id]);
    this.wake();
  }

  private onUp = (event: PointerEvent) => {
    if (this.grab && event.pointerId === this.grab.pointer) this.release(true);
  };

  private release(keep: boolean) {
    const { grab } = this;
    if (!grab) return;
    clearTimeout(grab.timer);
    this.grab = null;
    if (!grab.held) return;
    delete this.frame.dataset.holding;
    this.body(grab.id).sendHome(this.pitch);
    this.events.drop(grab.id, keep ? grab.spot : null);
    this.wake();
  }

  private onClick = (event: MouseEvent) => {
    if (!this.suppressClick) return;
    this.suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  };
}
