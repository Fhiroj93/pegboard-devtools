import type { Group, ToolId } from "@/lib/tools/registry";

export type LayoutName = "wide" | "medium" | "narrow";
/** Column and row of a hole. The tool's left hook goes in there. */
export type Spot = readonly [column: number, row: number];

export interface BoardLayout {
  columns: number;
  rows: number;
  tools: Readonly<Partial<Record<ToolId, Spot>>>;
  /** Height of the stencilled group names, and the place of their top left corner. */
  stencil: number;
  stencils: Readonly<Record<Group, readonly [x: number, y: number]>>;
  /** Lines painted between the areas: x1, y1, x2, y2. */
  lines: readonly (readonly [number, number, number, number])[];
}

/**
 * Three hand-made arrangements of the same tools at the same size, for three widths of board. A tool that
 * is missing here still gets a place: see `arrange` in placement.ts.
 */
export const layouts: Readonly<Record<LayoutName, BoardLayout>> = {
  /** From 1024 pixels: laptops and desktops. */
  wide: {
    columns: 44,
    rows: 46,
    tools: {
      json: [3, 1], sql: [1, 15], "html-css": [6, 13], xml: [2, 21], markdown: [6, 19], "json-to-types": [18, 29],
      "json-yaml": [13, 33], "json-csv": [13, 26], "json-xml": [12, 40], "json-toml": [22, 29], curl: [17, 36],
      "number-bases": [21, 35], "image-data-uri": [16, 41], "svg-jsx": [21, 41], jwt: [15, 1], "base64": [13, 17],
      url: [20, 7], "html-entities": [21, 13], unicode: [12, 9], "text-binary": [21, 20], hash: [37, 1],
      password: [36, 9], ids: [36, 14], qr: [40, 14], "mock-data": [37, 20], lorem: [41, 1], timestamp: [3, 28],
      cron: [7, 38], "date-difference": [2, 38], regex: [28, 2], compare: [30, 9], case: [31, 17], lines: [27, 17],
      "text-statistics": [27, 10], colour: [33, 38], easing: [38, 38], shadow: [40, 41], image: [28, 39],
      "http-status": [29, 26], subnet: [38, 28], chmod: [35, 25], "user-agent": [41, 32], env: [32, 31],
    },
    stencil: 1.9,
    stencils: {
      format: [3, 24.5], convert: [17.5, 26], encode: [12.5, 14], make: [39, 22.9], time: [5.5, 34.5], text: [29, 22.5],
      design: [27.5, 43.7], network: [27.5, 35.2],
    },
    lines: [
      [10.8, 0, 10.8, 46], [25.8, 0, 25.8, 25], [35, 0, 35, 25], [10.8, 25, 44, 25], [0, 27, 10.8, 27],
      [26.4, 25, 26.4, 46], [26.4, 37.5, 44, 37.5],
    ],
  },
  /** Tablets. */
  medium: {
    columns: 30,
    rows: 70,
    tools: {
      json: [3, 1], sql: [9, 7], "html-css": [2, 15], xml: [10, 13], markdown: [9, 1], "json-to-types": [20, 47],
      "json-yaml": [26, 44], "json-csv": [25, 54], "json-xml": [16, 47], "json-toml": [20, 41], curl: [25, 49],
      "number-bases": [15, 41], "image-data-uri": [18, 53], "svg-jsx": [25, 39], jwt: [19, 1], "base64": [16, 9],
      url: [24, 17], "html-entities": [23, 10], unicode: [26, 11], "text-binary": [15, 18], hash: [17, 24],
      password: [18, 32], ids: [16, 33], qr: [26, 29], "mock-data": [25, 24], lorem: [21, 24], timestamp: [7, 42],
      cron: [4, 36], "date-difference": [10, 36], regex: [7, 22], compare: [2, 22], case: [11, 27], lines: [5, 30],
      "text-statistics": [1, 29], colour: [26, 62], easing: [19, 60], shadow: [15, 60], image: [22, 59],
      "http-status": [7, 50], subnet: [9, 57], chmod: [1, 62], "user-agent": [2, 51], env: [3, 57],
    },
    stencil: 1.8,
    stencils: {
      format: [6.5, 17.5], convert: [15.5, 38.5], encode: [23, 8], make: [24, 35.5], time: [0.5, 44.5], text: [9.5, 32.5],
      design: [23, 67.3], network: [4.5, 65],
    },
    lines: [
      [14.4, 0, 14.4, 70], [0, 20.5, 14.4, 20.5], [14.4, 23, 30, 23], [0, 35.5, 14.4, 35.5], [14.4, 38, 30, 38],
      [0, 49.5, 14.4, 49.5], [14.4, 58, 30, 58],
    ],
  },
  /** Phones. */
  narrow: {
    columns: 18,
    rows: 120,
    tools: {
      json: [3, 1], sql: [10, 1], "html-css": [13, 5], xml: [6, 14], markdown: [11, 13], "json-to-types": [2, 82],
      "json-yaml": [14, 90], "json-csv": [14, 79], "json-xml": [7, 78], "json-toml": [1, 89], curl: [13, 85],
      "number-bases": [1, 77], "image-data-uri": [8, 90], "svg-jsx": [7, 84], jwt: [4, 19], "base64": [11, 27],
      url: [4, 27], "html-entities": [6, 32], unicode: [1, 34], "text-binary": [13, 21], hash: [2, 52],
      password: [11, 57], ids: [1, 60], qr: [7, 59], "mock-data": [12, 52], lorem: [7, 52], timestamp: [11, 66],
      cron: [3, 66], "date-difference": [5, 71], regex: [8, 40], compare: [2, 45], case: [13, 46], lines: [1, 40],
      "text-statistics": [14, 39], colour: [3, 115], easing: [15, 111], shadow: [8, 114], image: [3, 110],
      "http-status": [3, 96], subnet: [2, 102], chmod: [10, 101], "user-agent": [14, 104], env: [12, 96],
    },
    stencil: 1.7,
    stencils: {
      format: [9.5, 10], convert: [10.5, 76.5], encode: [11, 35.5], make: [11.5, 62.5], time: [13, 73], text: [7.5, 48],
      design: [7.5, 110.5], network: [4, 106.5],
    },
    lines: [
      [0, 18, 18, 18], [0, 38.5, 18, 38.5], [0, 51, 18, 51], [0, 65, 18, 65], [0, 76, 18, 76], [0, 95.5, 18, 95.5],
      [0, 109.5, 18, 109.5],
    ],
  },
};

/** The same widths as the media queries in board.css. */
export const breakpoints = { medium: 600, wide: 1024 } as const;
