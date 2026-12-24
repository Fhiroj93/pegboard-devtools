import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { glyphShapes } from "@/lib/board/glyph-shapes";
import { metricsOf } from "@/lib/board/placement";
import type { ToolId } from "@/lib/tools/registry";

export const size = { width: 1200, height: 630 };

/** Distance between two holes. The first hole of each column is half of it below the edge. */
const PITCH = 30;

/** One letterform: how many pixels one board unit is, and where its left hook goes. */
interface Hung {
  id: ToolId;
  x: number;
  y: number;
  unit: number;
}

/** Hangs a letterform as large as it fits, but so that both of its hooks sit in holes. */
export function hangFrom(id: ToolId, left: number, room: { width: number; height: number }): Hung & { right: number } {
  const { box, span } = metricsOf(id);
  const largest = Math.min(room.width / box[2], room.height / box[3]);
  const unit = (Math.max(1, Math.floor((span[0] * largest) / PITCH)) * PITCH) / span[0];
  const x = Math.round((left - box[0] * unit) / PITCH) * PITCH;
  const y = Math.ceil((-box[1] * unit - PITCH / 2 + 10) / PITCH) * PITCH + PITCH / 2;
  return { id, unit, x, y, right: x + (box[0] + box[2]) * unit };
}

function drawPlate({ id, x, y, unit }: Hung) {
  const { face, side } = glyphShapes[id];
  const { span, slot } = metricsOf(id);
  const width = slot * 125;
  const hooks = [0, span[0] * 100].map((at) => `<rect x="${at - width / 2 - 5}" y="-38" width="${width}" height="52" rx="${width / 2}" fill="#a9aba3"/><rect x="${at - width / 2}" y="-44" width="${width}" height="52" rx="${width / 2}" fill="#f2f3f0"/>`);
  return `<g transform="translate(${x} ${y}) scale(${unit / 100})"><path d="${side}" transform="translate(-14 18)" fill="#c8430c"/><path d="${side}" fill="#7a2604"/><path d="${face}" fill="#1c1a17"/>${hooks.join("")}</g>`;
}

function drawBoard(plates: readonly Hung[]) {
  const holes = Array.from({ length: 41 * 22 }, (_, i) => `<circle cx="${(i % 41) * PITCH}" cy="${Math.floor(i / 41) * PITCH + PITCH / 2}" r="4"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#ff5a1f"/><g fill="#8c2a06">${holes}</g>${plates.map(drawPlate).join("")}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Cached, so every picture is made while the site is built. The server never needs the font files. */
async function font(file: string) {
  "use cache";
  cacheLife("max");
  return new Uint8Array(await readFile(join(process.cwd(), "scripts/fonts", file)));
}

/** What comes out of the cache may be a window on a larger buffer. The picture needs exactly the font. */
const exactly = (bytes: Uint8Array) => new Uint8Array(bytes).buffer;

/** The picture that apps show next to a link: a piece of the board with a few words on it. */
export async function socialImage({ title, line, plates }: { title: string; line: string; plates: readonly Hung[] }) {
  const [shoulders, hanken] = await Promise.all([font("BigShoulders-Black.ttf"), font("HankenGrotesk-Medium.ttf")]);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- this is drawn into a picture, not shown on a page */}
        <img src={drawBoard(plates)} width={1200} height={630} alt="" style={{ position: "absolute", inset: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 0, right: 0, bottom: 0, padding: "22px 56px 34px", color: "#1c1a17", background: "#f2f3f0", borderTop: "4px solid #ffffff" }}>
          <div style={{ fontFamily: "Shoulders", fontSize: title.length > 24 ? 84 : 104, lineHeight: 0.95 }}>{title}</div>
          <div style={{ marginTop: 10, fontFamily: "Hanken", fontSize: 32, lineHeight: 1.25 }}>{line}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Shoulders", data: exactly(shoulders), weight: 900 }, { name: "Hanken", data: exactly(hanken), weight: 500 }] },
  );
}
