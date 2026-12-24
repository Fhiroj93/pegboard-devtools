import { scan } from "@/lib/json/scan";
import type { Trouble } from "@/lib/outcome";
import { pascal } from "@/lib/text/names";
import { writeGo } from "./go";
import { inferShape, type Shape } from "./infer";
import { writePython, type PythonStyle } from "./python";
import { writeSchema } from "./schema";
import { writeTypeScript, writeZod } from "./typescript";

export const targets = { typescript: "TypeScript", zod: "Zod", python: "Python", go: "Go", schema: "JSON Schema" } as const;
export type Target = keyof typeof targets;

export interface TypesQuestion {
  text: string;
  target: Target;
  python: PythonStyle;
  root: string;
  formats: boolean;
  choices: boolean;
}

export interface TypesAnswer {
  output: string;
  trouble?: Trouble;
}

const writers: Record<Exclude<Target, "python">, (shape: Shape, root: string) => string> = { typescript: writeTypeScript, zod: writeZod, go: writeGo, schema: writeSchema };

export function writeTypes({ text, target, python, root, formats, choices }: TypesQuestion): TypesAnswer {
  if (!text.trim()) return { output: "" };
  const { value: doc, trouble } = scan(text);
  if (!doc) return { output: "", trouble };
  const name = pascal(root).replace(/^(?=\d)/, "N") || "Root";
  const shape = inferShape(doc, { root: name, formats, choices });
  return { output: target === "python" ? writePython(shape, name, python) : writers[target](shape, name) };
}
