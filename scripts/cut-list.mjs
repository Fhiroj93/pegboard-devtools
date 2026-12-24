// What to cut for every tool: the letters, and how tall the finished piece is in board units.
// Add a line for a new tool and run `pnpm cut`. Everything else is worked out for you.
//
// Numbers inside `parts` are font units: the baseline is 0 and capitals reach up to -1600.

/** A closed piece with straight sides, listed clockwise. */
const plate = (...points) => [...points.map(([x, y], i) => ({ type: i ? "L" : "M", x, y })), { type: "Z" }];
/** The Markdown mark needs a heavy arrow. The one in the font is too thin to hang. */
const arrow = plate([250, -1600], [650, -1600], [650, -800], [900, -800], [450, 0], [0, -800], [250, -800]);

export const tools = [
  // Format
  { id: "json", text: "{}", height: 12, gap: -0.06 },
  { id: "xml", text: "xml", height: 2.8 },
  { id: "sql", text: "SQL", height: 3.2 },
  { id: "html-css", parts: [{ text: "<", scale: [0.72, 1.7], y: 430 }, { text: ">", scale: [0.72, 1.7], y: 430 }], height: 3.4, gap: 0.5 },
  { id: "markdown", parts: [{ text: "M" }, { path: arrow }], height: 3.1 },
  // Convert
  { id: "json-to-types", parts: [{ text: "<", scale: [0.6, 1.7], y: 430 }, { text: "T" }, { text: ">", scale: [0.6, 1.7], y: 430 }], height: 3.6 },
  { id: "json-yaml", text: "yml", height: 3.5 },
  { id: "json-csv", text: "CSV", height: 2.9 },
  { id: "json-xml", parts: [{ text: "{" }, { text: ">", scale: [0.7, 1.7], y: 630 }], height: 4.2 },
  { id: "json-toml", text: "[T]", height: 3.6 },
  { id: "curl", text: "curl", height: 3.0 },
  { id: "number-bases", text: "0xF", height: 3.0 },
  { id: "image-data-uri", text: "img", height: 3.6 },
  { id: "svg-jsx", text: "JSX", height: 2.9 },
  // Encode
  { id: "base64", text: "64", height: 6.4 },
  { id: "url", text: "%20", height: 4.4 },
  { id: "html-entities", text: "&", height: 4.4 },
  { id: "jwt", text: "JWT", height: 6 },
  { id: "unicode", text: "U+", height: 3.0 },
  { id: "text-binary", text: "01", height: 3.1 },
  // Make
  { id: "ids", text: "ID", height: 3.2 },
  { id: "password", text: "Pa$$", height: 3.3 },
  { id: "hash", text: "#", height: 5.6 },
  { id: "qr", text: "QR", height: 3.6 },
  { id: "mock-data", text: "fake", height: 2.8 },
  { id: "lorem", text: "¶", height: 4.5 },
  // Time
  { id: "timestamp", text: "1970", height: 4.4 },
  { id: "cron", parts: [{ text: "*", scale: 1.9, y: 1455 }, { text: "/5" }], height: 5 },
  { id: "date-difference", text: "31", height: 3.3 },
  // Text
  { id: "compare", text: "≠", height: 5.2 },
  { id: "regex", parts: [{ text: ".", scale: 1.7 }, { text: "*", scale: 3.3, x: 330, y: 3500 }], height: 6 },
  { id: "case", text: "Aa", height: 3.5 },
  { id: "lines", text: "\\n", height: 3.6 },
  { id: "text-statistics", text: "∑", height: 4.2 },
  // Design
  { id: "colour", text: "RGB", height: 3.2 },
  { id: "easing", text: "∫", height: 6.2, hooks: [[2.8, 0.36], [3.8, 0.36]], slot: 0.12 },
  { id: "shadow", text: "px", height: 3.2 },
  { id: "image", text: "2x", height: 3.3 },
  // Network
  { id: "subnet", text: "/24", height: 4.6 },
  { id: "http-status", text: "404", height: 4.1 },
  { id: "chmod", text: "rwx", height: 2.6 },
  { id: "user-agent", text: "UA", height: 3.0 },
  { id: "env", text: ".env", height: 2.6 },
];

/** Group names, painted on the board with a stencil. */
export const stencils = ["Format", "Convert", "Encode", "Make", "Time", "Text", "Design", "Network"].map((name) => ({ id: name.toLowerCase(), text: name.toUpperCase(), height: 1.5 }));
