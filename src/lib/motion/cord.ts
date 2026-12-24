interface Knot {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
}

const KNOTS = 9;
const GRAVITY = 2600;
/** Speed kept per step. A little less than 1, or it would swing all day. */
const AIR = 0.988;
/** How far the cord has to be pulled down before the light switches. */
const CLICK_AT = 24;
const MAX_STRETCH = 74;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The pull cord of the workshop lamp: a chain of knots that keep their distance (Verlet integration), with
 * a handle at the end. It hangs from the top edge of the window, swings when touched, and stretches a
 * little when pulled.
 */
export class Cord {
  private knots: Knot[] = [];
  private request = 0;
  private last = 0;
  private hand: { id: number; x: number; y: number; moved: boolean } | null = null;
  private armed = false;
  private skipClick = false;
  private listeners = new AbortController();

  constructor(
    private readonly root: HTMLElement,
    private readonly handle: HTMLElement,
    private readonly rope: SVGPathElement,
    private readonly length: number,
    private readonly onPull: () => void,
  ) {
    for (let i = 0; i < KNOTS; i++) this.knots.push({ x: 0, y: this.rest(i), lastX: 0, lastY: this.rest(i) });
    this.draw();
    const { signal } = this.listeners;
    handle.addEventListener("pointerdown", this.onDown, { signal });
    window.addEventListener("pointermove", this.onMove, { signal });
    window.addEventListener("pointerup", this.onUp, { signal });
    window.addEventListener("pointercancel", this.onUp, { signal });
    handle.addEventListener("click", this.onClick, { signal });
    if (!calm()) this.shove(-1.6);
  }

  destroy() {
    cancelAnimationFrame(this.request);
    this.listeners.abort();
  }

  /** The point where the lamp is, for the circle of light. */
  get end() {
    return this.knots[KNOTS - 1];
  }

  /** Pushes the cord sideways, for example when the page scrolls or the pointer brushes past. */
  shove(speed: number) {
    if (calm()) return;
    this.knots.forEach((knot, i) => (knot.lastX -= (speed * i) / KNOTS));
    this.wake();
  }

  private rest = (i: number) => (this.length * i) / (KNOTS - 1);

  private wake() {
    if (this.request) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const seconds = Math.min(1 / 30, this.last ? (now - this.last) / 1000 : 1 / 60);
    this.last = now;
    const steps = Math.max(1, Math.round(seconds / 0.004));
    for (let i = 0; i < steps; i++) this.move(seconds / steps);
    this.draw();
    const moving = this.hand !== null || this.knots.some((knot, i) => Math.abs(knot.x) > 0.15 || Math.abs(knot.x - knot.lastX) > 0.004 || Math.abs(knot.y - this.rest(i)) > 0.4);
    this.request = moving ? requestAnimationFrame(this.tick) : 0;
    if (!moving) this.settle();
  };

  private settle() {
    this.knots.forEach((knot, i) => Object.assign(knot, { x: 0, y: this.rest(i), lastX: 0, lastY: this.rest(i) }));
    this.draw();
  }

  private move(step: number) {
    const { knots, hand } = this;
    for (const knot of knots.slice(1)) {
      const x = knot.x + (knot.x - knot.lastX) * AIR;
      const y = knot.y + (knot.y - knot.lastY) * AIR + GRAVITY * step * step;
      knot.lastX = knot.x;
      knot.lastY = knot.y;
      knot.x = x;
      knot.y = y;
    }
    const link = this.length / (KNOTS - 1);
    for (let round = 0; round < 10; round++) {
      if (hand) this.follow(hand);
      for (let i = 1; i < KNOTS; i++) {
        const above = knots[i - 1];
        const below = knots[i];
        const dx = below.x - above.x;
        const dy = below.y - above.y;
        const distance = Math.hypot(dx, dy) || 1;
        const share = ((distance - link) / distance) * (hand ? 0.35 : 0.5);
        if (i > 1) {
          above.x += dx * share;
          above.y += dy * share;
        }
        if (i < KNOTS - 1 || !hand) {
          const pull = i > 1 ? share : share * 2;
          below.x -= dx * pull;
          below.y -= dy * pull;
        }
      }
    }
  }

  /** The end of the cord goes where the hand is, but it only stretches so far. */
  private follow(hand: { x: number; y: number }) {
    const distance = Math.hypot(hand.x, hand.y) || 1;
    const reach = this.length + MAX_STRETCH * (1 - Math.exp(-Math.max(0, distance - this.length) / 90));
    const scale = Math.min(1, reach / distance);
    this.end.x = hand.x * scale;
    this.end.y = hand.y * scale;
  }

  private draw() {
    const { knots, end } = this;
    let path = "M0 -4";
    for (let i = 1; i < KNOTS - 1; i++) {
      const next = knots[i + 1];
      path += `Q${knots[i].x.toFixed(1)} ${knots[i].y.toFixed(1)} ${((knots[i].x + next.x) / 2).toFixed(1)} ${((knots[i].y + next.y) / 2).toFixed(1)}`;
    }
    this.rope.setAttribute("d", `${path}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`);
    const before = knots[KNOTS - 3];
    const angle = Math.atan2(before.x - end.x, end.y - before.y);
    this.handle.style.transform = `translate3d(${end.x.toFixed(1)}px,${end.y.toFixed(1)}px,0) rotate(${angle.toFixed(3)}rad)`;
  }

  private at(event: PointerEvent) {
    const rect = this.root.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onDown = (event: PointerEvent) => {
    if (event.button !== 0 || calm()) return;
    this.hand = { id: event.pointerId, ...this.at(event), moved: false };
    this.skipClick = false;
    this.wake();
  };

  private onMove = (event: PointerEvent) => {
    const { hand } = this;
    if (!hand) return this.brush(event);
    if (hand.id !== event.pointerId) return;
    const to = this.at(event);
    if (Math.hypot(to.x - hand.x, to.y - hand.y) > 3) hand.moved = true;
    hand.x = to.x;
    hand.y = to.y;
    const armed = Math.hypot(to.x, to.y) - this.length > CLICK_AT;
    if (armed && !this.armed) navigator.vibrate?.(6);
    this.armed = armed;
  };

  /** Passing the pointer across the cord sets it swinging. */
  private brush(event: PointerEvent) {
    if (event.pointerType === "touch" || Math.abs(event.movementX) < 3) return;
    const { x, y } = this.at(event);
    if (y < this.length + 20 && (x - event.movementX) * x <= 0) this.shove(Math.max(-3, Math.min(3, event.movementX * 0.16)));
  }

  private onUp = (event: PointerEvent) => {
    const { hand } = this;
    if (!hand || hand.id !== event.pointerId) return;
    this.hand = null;
    if (!hand.moved) return;
    this.skipClick = true;
    if (this.armed) this.onPull();
    this.armed = false;
  };

  private onClick = () => {
    if (this.skipClick) {
      this.skipClick = false;
      return;
    }
    if (!calm()) {
      // A quick tug, as if somebody had pulled it.
      this.knots.forEach((knot, i) => (knot.lastY -= (5 * i) / KNOTS));
      this.wake();
    }
    this.onPull();
  };
}
