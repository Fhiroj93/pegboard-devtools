import type { Kind } from "@/lib/detect/kinds";

/** The areas of the board, in reading order. */
export const groups = {
  format: "Format",
  convert: "Convert",
  encode: "Encode",
  make: "Make",
  time: "Time",
  text: "Text",
  design: "Design",
  network: "Network",
} as const;

export type Group = keyof typeof groups;

interface ToolInfo {
  /** Short name, painted under the tool on the board. */
  name: string;
  /** Title of the tool's page and of its search result. */
  title: string;
  /** One sentence that says what it does for you. */
  line: string;
  group: Group;
  /** Other words people use when they look for this. Search uses them, visitors never see them. */
  words: string;
  /** Kinds of content that make sense in this tool. "Pass the result to" uses this. */
  accepts: readonly Kind[];
  /** Its outline is painted on the board, but nobody has built it yet. */
  planned?: true;
}

/**
 * Every tool in Pegboard. To add one:
 *
 * 1. Write its logic in `src/lib/tools/<id>/logic.ts`, with a test.
 * 2. Write its view in `src/lib/tools/<id>/view.tsx` and add it to `views.tsx`.
 * 3. Add one entry here, its letters to `scripts/cut-list.mjs`, and run `pnpm cut`.
 *
 * The board finds a free spot for it, and the page, search, sitemap and social image appear by themselves.
 */
export const tools = {
  json: {
    name: "JSON",
    title: "JSON formatter and checker",
    line: "Format it, shrink it, search it, and find the exact spot where it breaks.",
    group: "format",
    words: "prettify beautify pretty print minify validate validator lint parse tree viewer jsonpath query sort keys",
    accepts: ["json"],
  },
  xml: {
    name: "XML",
    title: "XML formatter and checker",
    line: "Indent it, shrink it, and see which tag was left open.",
    group: "format",
    words: "prettify beautify pretty print minify validate rss sitemap soap svg tags",
    accepts: ["xml", "svg"],
  },
  sql: {
    name: "SQL",
    title: "SQL formatter",
    line: "Turn one endless line into a query you can read.",
    group: "format",
    words: "prettify beautify query select database mysql postgres postgresql sqlite oracle bigquery",
    accepts: ["sql"],
  },
  "html-css": {
    name: "HTML and CSS",
    title: "HTML and CSS formatter",
    line: "Tidy up markup and styles, or squeeze them small.",
    group: "format",
    words: "prettify beautify minify markup stylesheet indent webpage",
    accepts: ["html", "css"],
  },
  markdown: {
    name: "Markdown",
    title: "Markdown editor with preview",
    line: "Write on one side, read the page on the other, take the HTML with you.",
    group: "format",
    words: "md readme preview render html export github editor",
    accepts: ["markdown", "text"],
  },
  "json-to-types": {
    name: "JSON to types",
    title: "JSON to TypeScript, Zod, Python and Go",
    line: "Paste an answer from an API and get types that fit it.",
    group: "convert",
    words: "typescript interface type schema zod python dataclass golang struct generate code",
    accepts: ["json"],
  },
  "json-yaml": {
    name: "JSON and YAML",
    title: "JSON to YAML and back",
    line: "Both directions, with a clear message when the indentation is off.",
    group: "convert",
    words: "yml convert kubernetes docker compose openapi config",
    accepts: ["json", "yaml"],
  },
  "json-csv": {
    name: "JSON and CSV",
    title: "JSON to CSV and back",
    line: "Both directions, with a table so you can check the columns first.",
    group: "convert",
    words: "excel spreadsheet table tsv comma separated export sheet convert",
    accepts: ["json", "csv"],
  },
  "json-xml": {
    name: "JSON and XML",
    title: "JSON to XML and back",
    line: "Both directions, with attributes kept.",
    group: "convert",
    words: "convert soap rss attributes",
    accepts: ["json", "xml"],
  },
  "json-toml": {
    name: "JSON and TOML",
    title: "JSON to TOML and back",
    line: "Both directions, for the config files of Rust, Python and friends.",
    group: "convert",
    words: "cargo pyproject config convert",
    accepts: ["json", "toml"],
  },
  curl: {
    name: "cURL to code",
    title: "cURL to fetch, axios, Python and Go",
    line: "Copy a request from your browser, paste it here, get code that sends it.",
    group: "convert",
    words: "http request api fetch axios requests golang postman terminal command devtools",
    accepts: ["curl"],
  },
  "number-bases": {
    name: "Number bases",
    title: "Number base converter",
    line: "Binary, octal, decimal, hex and the rest. Click the bits to flip them.",
    group: "convert",
    words: "binary decimal hexadecimal octal hex radix bits bigint convert twos complement",
    accepts: ["number", "hex", "binary"],
  },
  "image-data-uri": {
    name: "Image to data URI",
    title: "Image to Base64 data URI",
    line: "Drop a picture, get a string for CSS, HTML or JSON. It works backwards too.",
    group: "convert",
    words: "base64 inline picture png jpg svg embed css background datauri encode",
    accepts: ["image", "data-uri", "svg"],
  },
  "svg-jsx": {
    name: "SVG to JSX",
    title: "SVG to a React component",
    line: "Clean the export from your drawing program and get a component you can use.",
    group: "convert",
    words: "react component tsx icon convert svgr attributes camelcase",
    accepts: ["svg"],
  },
  base64: {
    name: "Base64",
    title: "Base64 encoder and decoder",
    line: "Text and files, both directions, with the URL-safe kind too.",
    group: "encode",
    words: "b64 encode decode btoa atob basic auth attachment base64url",
    accepts: ["base64", "data-uri", "text"],
  },
  url: {
    name: "URLs",
    title: "URL encoder and parser",
    line: "Take an address apart, edit its parameters in a table, put it back together.",
    group: "encode",
    words: "link percent encode decode encodeuricomponent query string parameters utm querystring address",
    accepts: ["url", "percent-encoded", "text"],
  },
  "html-entities": {
    name: "HTML entities",
    title: "HTML entity encoder and decoder",
    line: "Make text safe to put in a page, or turn &amp; back into something readable.",
    group: "encode",
    words: "escape unescape ampersand nbsp special characters symbols encode decode",
    accepts: ["html-entities", "html", "text"],
  },
  jwt: {
    name: "JWT decoder",
    title: "JWT decoder and signature check",
    line: "See what a token says, when it runs out and whether its signature is real.",
    group: "encode",
    words: "json web token bearer auth login claims expiry verify decode hs256 rs256 es256",
    accepts: ["jwt"],
  },
  unicode: {
    name: "Unicode",
    title: "Unicode inspector",
    line: "Every character by its number and kind, including the ones you cannot see.",
    group: "encode",
    words: "invisible characters zero width emoji codepoint utf-8 utf8 hidden homoglyph bom inspect",
    accepts: ["text"],
    planned: true,
  },
  "text-binary": {
    name: "Hex and binary",
    title: "Text to hex and binary",
    line: "See the bytes behind the letters, and read bytes back as text.",
    group: "encode",
    words: "ascii bytes utf-8 octal decimal hexdump encode decode convert",
    accepts: ["hex", "binary", "text"],
    planned: true,
  },
  ids: {
    name: "UUID and more",
    title: "UUID, ULID and Nano ID maker",
    line: "One or ten thousand at once. Paste an old one to see when it was made.",
    group: "make",
    words: "guid uuidv4 uuidv7 v4 v7 unique identifier random generate bulk nanoid",
    accepts: ["id"],
  },
  password: {
    name: "Passwords",
    title: "Password and passphrase maker",
    line: "Made in your browser, with an honest guess at how long it would hold.",
    group: "make",
    words: "generate secure random strong strength entropy secret key diceware",
    accepts: [],
  },
  hash: {
    name: "Hashes",
    title: "Hash maker: MD5, SHA and HMAC",
    line: "For text and for files of any size, with a box to check a download.",
    group: "make",
    words: "md5 sha1 sha256 sha512 checksum digest hmac fingerprint verify file sha-256",
    accepts: ["hash", "text"],
  },
  qr: {
    name: "QR codes",
    title: "QR code maker",
    line: "Links, text and Wi-Fi, as a sharp SVG or PNG.",
    group: "make",
    words: "qrcode barcode scan wifi generate link print",
    accepts: ["url", "text"],
  },
  "mock-data": {
    name: "Mock data",
    title: "Mock data maker",
    line: "Rows that look real and are not, as JSON, CSV or SQL. The same seed gives the same rows.",
    group: "make",
    words: "fake random test dummy sample seed people names generate faker database",
    accepts: [],
  },
  lorem: {
    name: "Lorem ipsum",
    title: "Lorem ipsum maker",
    line: "Filler text by the word, sentence or paragraph.",
    group: "make",
    words: "placeholder dummy text filler generate latin words",
    accepts: [],
    planned: true,
  },
  timestamp: {
    name: "Timestamps",
    title: "Unix timestamp converter",
    line: "Seconds, milliseconds and dates, in every time zone you care about.",
    group: "time",
    words: "epoch unix time date iso 8601 convert now seconds milliseconds timezone utc ist",
    accepts: ["timestamp", "date"],
  },
  cron: {
    name: "Cron",
    title: "Cron expression reader and builder",
    line: "Read a schedule in plain words, change it by hand, see the next runs.",
    group: "time",
    words: "crontab schedule job every minutes hourly daily explain next run github actions",
    accepts: ["cron"],
  },
  "date-difference": {
    name: "Date difference",
    title: "Days between two dates",
    line: "Days, working days, weeks and months between two dates, or a date plus some time.",
    group: "time",
    words: "calculator days between age duration countdown working business add subtract",
    accepts: ["date"],
    planned: true,
  },
  compare: {
    name: "Compare texts",
    title: "Compare two texts",
    line: "See what changed, line by line and word by word.",
    group: "text",
    words: "diff difference merge changes side by side versions check",
    accepts: ["text", "json", "yaml", "xml", "html", "css", "sql", "csv", "markdown", "env", "toml"],
  },
  regex: {
    name: "Regex tester",
    title: "Regex tester that explains",
    line: "Matches light up as you type, and the pattern is explained in plain words.",
    group: "text",
    words: "regular expression regexp match pattern replace groups cheat sheet test",
    accepts: ["regex", "text"],
  },
  case: {
    name: "Case converter",
    title: "Case converter and slug maker",
    line: "camelCase, snake_case, Title Case, slugs and the rest, all at once.",
    group: "text",
    words: "camel snake kebab pascal title upper lower uppercase lowercase constant slug slugify rename variable",
    accepts: ["text"],
  },
  lines: {
    name: "Line tools",
    title: "Sort, clean and number lines",
    line: "Stack up steps such as sort, trim and remove doubles, and watch the list change.",
    group: "text",
    words: "sort unique duplicates dedupe trim shuffle join split reverse number list newline",
    accepts: ["text", "csv"],
  },
  "text-statistics": {
    name: "Text stats",
    title: "Word and character counter",
    line: "Words, reading time, the size in bytes, and the words you repeat too often.",
    group: "text",
    words: "count counter length words characters reading time bytes letters keyword density tweet",
    accepts: ["text", "markdown"],
    planned: true,
  },
  colour: {
    name: "Colours",
    title: "Colour converter and contrast checker",
    line: "Hex, RGB, HSL and OKLCH together, with tints and a check that people can read it.",
    group: "design",
    words: "color hex rgb hsl oklch picker palette shades tints contrast wcag accessibility convert",
    accepts: ["colour"],
  },
  easing: {
    name: "Easing curves",
    title: "CSS easing curve editor",
    line: "Pull the handles, watch it move, copy the CSS.",
    group: "design",
    words: "cubic bezier animation transition timing function ease spring motion css",
    accepts: [],
    planned: true,
  },
  shadow: {
    name: "Box shadow",
    title: "Box shadow and border radius builder",
    line: "Layer shadows and shape corners by hand, then copy the CSS.",
    group: "design",
    words: "css border-radius corners rounded blur generator elevation",
    accepts: [],
    planned: true,
  },
  image: {
    name: "Image resize",
    title: "Image resizer and converter",
    line: "Smaller, or another format, with the size before and after.",
    group: "design",
    words: "compress shrink png jpeg jpg webp convert quality photo picture scale optimise optimize",
    accepts: ["image"],
    planned: true,
  },
  subnet: {
    name: "Subnets",
    title: "IPv4 subnet calculator",
    line: "Range, mask and number of hosts, with the bits that decide them.",
    group: "network",
    words: "cidr ip address netmask network mask broadcast hosts range ipv4 vpc split",
    accepts: ["ip"],
    planned: true,
  },
  "http-status": {
    name: "HTTP status",
    title: "HTTP status codes",
    line: "What each code means, why you see it and what to do about it.",
    group: "network",
    words: "404 500 301 302 401 403 502 error code response server redirect meaning",
    accepts: ["http-status"],
    planned: true,
  },
  chmod: {
    name: "chmod",
    title: "chmod calculator",
    line: "Tick who may read, write and run a file. Get the number and the command.",
    group: "network",
    words: "linux unix file permissions 755 644 777 rwx umask octal",
    accepts: ["file-mode"],
  },
  "user-agent": {
    name: "User agent",
    title: "User agent reader",
    line: "Which browser, system and device a user agent string talks about.",
    group: "network",
    words: "browser ua parser mozilla chrome device bot crawler detect",
    accepts: ["user-agent"],
    planned: true,
  },
  env: {
    name: ".env compare",
    title: "Compare two .env files",
    line: "Find missing and extra keys between two files. The values stay hidden.",
    group: "network",
    words: "dotenv environment variables config secrets missing keys diff example",
    accepts: ["env"],
    planned: true,
  },
} as const satisfies Record<string, ToolInfo>;

/** Every letterform on the board, built or not. */
export type ToolId = keyof typeof tools;
/** The ones that have a page. */
export type BuiltId = { [Id in ToolId]: (typeof tools)[Id] extends { planned: true } ? never : Id }[ToolId];

export const toolIds = Object.keys(tools) as ToolId[];
export const isPlanned = (id: ToolId) => "planned" in tools[id];
export const builtIds = toolIds.filter((id): id is BuiltId => !isPlanned(id));
/** Is this the name of a tool that has a page? */
export const isBuilt = (value: string): value is BuiltId => Object.hasOwn(tools, value) && !isPlanned(value as ToolId);
export const toolsIn = (group: Group) => toolIds.filter((id) => tools[id].group === group);
/** Tools that can continue with this kind of content. */
export const toolsFor = (kind: Kind) => builtIds.filter((id) => (tools[id].accepts as readonly Kind[]).includes(kind));
