import { colourNames } from "./names";

/** Red, green, blue from 0 to 1 as a screen gets them. Values outside of that are colours sRGB cannot show. */
export interface Colour {
  r: number;
  g: number;
  b: number;
  alpha: number;
}

/** Lightness 0 to 1, chroma from 0 (grey) to about 0.37, hue in degrees. Equal steps look equal. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const toLinear = (value: number) => (Math.abs(value) <= 0.04045 ? value / 12.92 : Math.sign(value) * ((Math.abs(value) + 0.055) / 1.055) ** 2.4);
const toScreen = (value: number) => (Math.abs(value) <= 0.0031308 ? value * 12.92 : Math.sign(value) * (1.055 * Math.abs(value) ** (1 / 2.4) - 0.055));

/** Björn Ottosson's Oklab, the space behind oklch() in CSS. */
export function toOklch({ r, g, b }: Colour): Oklch {
  const [x, y, z] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const c = Math.hypot(a, bb);
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c, h: c < 1e-4 ? 0 : ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

function rawFrom({ l, c, h }: Oklch, alpha: number): Colour {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return { r: toScreen(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z), g: toScreen(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z), b: toScreen(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z), alpha };
}

const NEAR = 5e-4;
export const isShown = ({ r, g, b }: Colour) => [r, g, b].every((value) => value >= -NEAR && value <= 1 + NEAR);

/** Colours a screen cannot show lose chroma until they fit. Lightness and hue stay. */
export function fromOklch(colour: Oklch, alpha = 1): Colour {
  let found = rawFrom(colour, alpha);
  if (!isShown(found)) {
    let [low, high] = [0, colour.c];
    for (let i = 0; i < 18; i++) {
      const c = (low + high) / 2;
      if (isShown(rawFrom({ ...colour, c }, alpha))) low = c;
      else high = c;
    }
    found = rawFrom({ ...colour, c: low }, alpha);
  }
  return { r: clamp(found.r), g: clamp(found.g), b: clamp(found.b), alpha };
}

export function toHsl({ r, g, b }: Colour) {
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const spread = high - low;
  const l = (high + low) / 2;
  const s = spread === 0 ? 0 : spread / (1 - Math.abs(2 * l - 1));
  const h = spread === 0 ? 0 : high === r ? ((g - b) / spread + 6) % 6 : high === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return { h: h * 60, s, l };
}

function fromHsl(h: number, s: number, l: number, alpha: number): Colour {
  const at = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return { r: at(0), g: at(8), b: at(4), alpha };
}

const angle = (text: string) => {
  const value = parseFloat(text) * (text.endsWith("rad") ? 180 / Math.PI : text.endsWith("turn") ? 360 : 1);
  return ((value % 360) + 360) % 360;
};
/** 50% and 0.5 of `whole`. */
const share = (text: string, whole: number) => (text === "none" ? 0 : parseFloat(text) / (text.endsWith("%") ? 100 : whole));

/** Reads every way of writing a colour that people paste: hex, rgb(), hsl(), oklch(), names, and bare numbers. */
export function readColour(text: string): Colour | null {
  const input = text.trim().toLowerCase().replace(/^[\w-]+\s*:\s*(?=[#a-z])/, "").replace(/;$/, "").trim();
  const hex = /^(?:#|0x)?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(input)?.[1] ?? colourNames.get(input);
  if (hex) {
    const long = hex.length < 6 ? [...hex].map((digit) => digit + digit).join("") : hex;
    const [r, g, b, a = 255] = long.match(/../g)!.map((pair) => parseInt(pair, 16));
    return { r: r / 255, g: g / 255, b: b / 255, alpha: a / 255 };
  }
  const [, name, body] = /^(rgba?|hsla?|oklch)?\s*\(?([^()]*)\)?$/.exec(input) ?? [];
  const parts = body?.split(/[\s,/]+/).filter(Boolean) ?? [];
  if (parts.length < 3 || parts.length > 4 || !parts.every((part) => /^(?:none|[+-]?(?:\d+\.?\d*|\.\d+)(?:%|deg|g?rad|turn)?)$/.test(part))) return null;
  const alpha = parts[3] ? clamp(share(parts[3], 1)) : 1;
  if (!name || name.startsWith("rgb")) {
    const [r, g, b] = parts.map((part) => share(part, 255));
    return !name && [r, g, b].some((value) => value > 1) ? null : { r: clamp(r), g: clamp(g), b: clamp(b), alpha };
  }
  if (name.startsWith("hsl")) return fromHsl(angle(parts[0]), clamp(share(parts[1], 100)), clamp(share(parts[2], 100)), alpha);
  const chroma = parts[1].endsWith("%") ? share(parts[1], 1) * 0.4 : share(parts[1], 1);
  return fromOklch({ l: clamp(share(parts[0], 1)), c: Math.max(0, chroma), h: angle(parts[2]) }, alpha);
}

const byte = (value: number) => Math.round(clamp(value) * 255);
export const toHex = ({ r, g, b, alpha }: Colour) => `#${[r, g, b, ...(alpha < 1 ? [alpha] : [])].map((value) => byte(value).toString(16).padStart(2, "0")).join("")}`;
const short = (value: number, digits: number) => String(Number(value.toFixed(digits)));
const tail = (alpha: number) => (alpha < 1 ? ` / ${short(alpha * 100, 0)}%` : "");
export const writeRgb = (colour: Colour) => `rgb(${byte(colour.r)} ${byte(colour.g)} ${byte(colour.b)}${tail(colour.alpha)})`;
export function writeHsl(colour: Colour): string {
  const { h, s, l } = toHsl(colour);
  return `hsl(${short(h, 1)} ${short(s * 100, 1)}% ${short(l * 100, 1)}%${tail(colour.alpha)})`;
}
export function writeOklch(colour: Colour): string {
  const { l, c, h } = toOklch(colour);
  return `oklch(${short(l * 100, 2)}% ${short(c, 4)} ${short(h, 2)}${tail(colour.alpha)})`;
}

const luminance = ({ r, g, b }: Colour) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
/** A see-through colour is mixed with what lies under it. */
export const over = (top: Colour, ground: Colour): Colour => {
  const mix = (a: number, b: number) => a * top.alpha + b * (1 - top.alpha);
  return { r: mix(top.r, ground.r), g: mix(top.g, ground.g), b: mix(top.b, ground.b), alpha: 1 };
};
/** From 1 (the same) to 21 (black on white), as the WCAG rules count it. */
export function contrast(text: Colour, ground: Colour): number {
  const [a, b] = [luminance(over(text, ground)), luminance(ground)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** The nearest colour with the same hue that can be read on this ground. Null when even black and white cannot. */
export function readable(text: Colour, ground: Colour, goal: number): Colour | null {
  const start = toOklch(text);
  for (let step = 0; step <= 100; step++) {
    for (const l of [start.l - step / 100, start.l + step / 100]) {
      if (l < 0 || l > 1) continue;
      const next = fromOklch({ ...start, l });
      // Rounded to a real hex colour first, because that is what people copy.
      const real = readColour(toHex(next))!;
      if (contrast(real, ground) >= goal) return real;
    }
  }
  return null;
}

export function nearestName(colour: Colour): { name: string; exact: boolean } {
  const hex = toHex({ ...colour, alpha: 1 }).slice(1);
  const goal = toOklch(colour);
  let best = { name: "", distance: Infinity };
  for (const [name, value] of colourNames) {
    if (value === hex) return { name, exact: true };
    const { l, c, h } = toOklch(readColour(value)!);
    const [a, b] = [(goal.h * Math.PI) / 180, (h * Math.PI) / 180];
    const distance = Math.hypot(goal.l - l, goal.c * Math.cos(a) - c * Math.cos(b), goal.c * Math.sin(a) - c * Math.sin(b));
    if (distance < best.distance) best = { name, distance };
  }
  return { name: best.name, exact: false };
}

/** Eleven steps from nearly white to nearly black with the same hue. The colour itself is one of them. */
export function scaleOf(colour: Colour): { step: number; hex: string; own: boolean }[] {
  const { l, c, h } = toOklch(colour);
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const lights = [0.975, 0.94, 0.885, 0.81, 0.725, 0.64, 0.555, 0.47, 0.39, 0.31, 0.235];
  const own = lights.reduce((best, light, i) => (Math.abs(light - l) < Math.abs(lights[best] - l) ? i : best), 0);
  return steps.map((step, i) => ({ step, own: i === own, hex: i === own ? toHex({ ...colour, alpha: 1 }) : toHex(fromOklch({ l: lights[i], h, c: c * Math.min(1, 1.15 - Math.abs(lights[i] - l) * 1.1) })) }));
}
