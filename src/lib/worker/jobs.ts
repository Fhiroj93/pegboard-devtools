/**
 * Work that moves to another thread when the input is big. Each entry is a plain function from the tool's
 * own logic: it gets a question, returns an answer, and does not know where it runs.
 */
export const jobs = {
  xml: async () => (await import("@/lib/tools/xml/logic")).formatXml,
  sql: async () => (await import("@/lib/tools/sql/logic")).formatSql,
  "html-css": async () => (await import("@/lib/tools/html-css/logic")).formatMarkup,
  "json-yaml": async () => (await import("@/lib/tools/json-yaml/logic")).convertYaml,
  "json-csv": async () => (await import("@/lib/tools/json-csv/logic")).convertCsv,
  "json-xml": async () => (await import("@/lib/tools/json-xml/logic")).convertXml,
  "json-toml": async () => (await import("@/lib/tools/json-toml/logic")).convertToml,
};

export type JobName = keyof typeof jobs;
