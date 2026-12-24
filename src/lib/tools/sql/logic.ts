import { format, type SqlLanguage } from "sql-formatter";
import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { fillHoles, readSql, remarksOn, squeezeSql, type SqlHabits } from "./check";

export const dialects = {
  sql: "Standard SQL",
  mysql: "MySQL",
  mariadb: "MariaDB",
  postgresql: "PostgreSQL",
  sqlite: "SQLite",
  transactsql: "SQL Server",
  plsql: "Oracle",
  bigquery: "BigQuery",
  snowflake: "Snowflake",
  redshift: "Redshift",
  spark: "Spark",
  duckdb: "DuckDB",
} as const satisfies Partial<Record<SqlLanguage, string>>;
export type Dialect = keyof typeof dialects;

export interface SqlQuestion {
  text: string;
  dialect: Dialect;
  keywords: "upper" | "lower" | "preserve";
  /** Spaces per step, or null for one line. */
  indent: number | null;
  /** Values for the placeholders. */
  values: string;
}

export interface SqlAnswer {
  output: string;
  trouble?: Trouble;
  remarks: Remark[];
  /** Number of placeholders in the query, and how many of them have no value yet. */
  holes: number;
  open: number;
}

const habitsOf = (dialect: Dialect): SqlHabits => ({
  backslash: dialect === "mysql" || dialect === "mariadb" || dialect === "bigquery" || dialect === "spark" || dialect === "snowflake",
  brackets: dialect === "transactsql" || dialect === "sqlite",
  hash: dialect === "mysql" || dialect === "mariadb" || dialect === "bigquery",
});

/** The formatter's own messages are written for its authors. Only the place in them is useful. */
function translate(error: unknown): Trouble {
  const message = error instanceof Error ? error.message : "";
  const place = /at line (\d+) column (\d+)/.exec(message);
  const token = /Unexpected "([^"\n]{1,40})|at token: (\S{1,40})/.exec(message);
  const found = token?.[1] ?? token?.[2];
  return {
    message: found && found !== "«EOF»" ? `The formatter does not understand this part: ${found}` : "The query stops before it is finished.",
    hint: "Check that the right database is chosen above. Each one has its own extra words.",
    ...(place && { line: Number(place[1]), column: Number(place[2]) }),
  };
}

export function formatSql({ text, dialect, keywords, indent, values }: SqlQuestion): SqlAnswer {
  const empty: SqlAnswer = { output: "", remarks: [], holes: 0, open: 0 };
  if (!text.trim()) return empty;
  const { value: tokens, trouble } = readSql(text, habitsOf(dialect));
  if (!tokens) return { ...empty, trouble };
  const holes = tokens.filter(({ type }) => type === "hole").length;
  const filled = holes && values.trim() ? fillHoles(tokens, values) : { text, open: holes };
  const named = tokens.some(({ type, raw }) => type === "hole" && raw[0] === ":");
  const about = { remarks: remarksOn(text, tokens), holes, open: filled.open };
  try {
    if (indent === null) return { ...about, output: squeezeSql(readSql(filled.text, habitsOf(dialect)).value ?? tokens) };
    return { ...about, output: format(filled.text, { language: dialect, keywordCase: keywords, dataTypeCase: keywords, functionCase: "preserve", tabWidth: indent, linesBetweenQueries: 1, paramTypes: { positional: true, numbered: ["$"], named: named ? [":"] : [] } }) };
  } catch (error) {
    return { ...empty, ...about, trouble: translate(error) };
  }
}
