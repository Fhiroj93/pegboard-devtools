import { snake } from "@/lib/text/names";
import { objectsIn, splitNull, type ObjectShape, type Shape } from "./infer";

export type PythonStyle = "pydantic" | "dataclass" | "typeddict";

const RESERVED = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match type".split(" "));
const isName = (key: string) => /^[A-Za-z_]\w*$/.test(key) && !RESERVED.has(key);
const safeName = (key: string) => {
  const name = snake(key) || "field";
  return /^\d/.test(name) ? `n_${name}` : RESERVED.has(name) ? `${name}_` : name;
};

const plain: Partial<Record<Shape["kind"], string>> = { text: "str", whole: "int", number: "float", flag: "bool", null: "None", unknown: "Any", moment: "datetime", day: "date", uuid: "UUID", email: "str", link: "str" };

/** TypedDict describes plain JSON, where a date is still a text. */
const asText = new Set<Shape["kind"]>(["moment", "day", "uuid"]);

function typeOf(shape: Shape, style: PythonStyle): string {
  switch (shape.kind) {
    case "object":
      return shape.name;
    case "list":
      return `list[${typeOf(shape.item, style)}]`;
    case "map":
      return `dict[str, ${typeOf(shape.item, style)}]`;
    case "union":
      return shape.options.map((option) => typeOf(option, style)).join(" | ");
    case "choice":
      return `Literal[${shape.values.map((value) => JSON.stringify(value)).join(", ")}]`;
    default:
      return style === "typeddict" && asText.has(shape.kind) ? "str" : plain[shape.kind]!;
  }
}

/** Python has no "maybe missing", so such a field gets None as its default. */
const withNone = (type: string) => (/(^|\| )None$/.test(type) || type === "Any" ? type : `${type} | None`);

function writeClass({ name, fields }: ObjectShape, style: PythonStyle): string {
  if (style === "typeddict") {
    const typed = fields.map(({ key, shape, optional }) => ({ key, type: optional ? `NotRequired[${typeOf(shape, style)}]` : typeOf(shape, style) }));
    // Keys that are not valid names only work in this older way of writing it.
    if (!fields.every(({ key }) => isName(key))) return `${name} = TypedDict(\n    "${name}",\n    {\n${typed.map(({ key, type }) => `        ${JSON.stringify(key)}: ${type},`).join("\n")}\n    },\n)`;
    return `class ${name}(TypedDict):\n${typed.map(({ key, type }) => `    ${key}: ${type}`).join("\n") || "    pass"}`;
  }
  // Fields with a default have to come after the ones without.
  const ordered = style === "dataclass" ? [...fields.filter(({ optional }) => !optional), ...fields.filter(({ optional }) => optional)] : fields;
  const lines = ordered.map(({ key, shape, optional }) => {
    const type = typeOf(shape, style);
    const written = optional ? withNone(type) : type;
    if (isName(key)) return `    ${key}: ${written}${optional ? " = None" : ""}`;
    if (style === "pydantic") return `    ${safeName(key)}: ${written} = Field(${optional ? "None, " : ""}alias=${JSON.stringify(key)})`;
    return `    ${safeName(key)}: ${written}${optional ? " = None" : ""}  # ${JSON.stringify(key)} in the JSON`;
  });
  const head = style === "pydantic" ? `class ${name}(BaseModel):` : `@dataclass\nclass ${name}:`;
  return `${head}\n${lines.join("\n") || "    pass"}`;
}

export function writePython(shape: Shape, root: string, style: PythonStyle): string {
  const objects = objectsIn(shape);
  const body = objects.map((object) => writeClass(object, style)).join("\n\n\n");
  const alias = shape.kind === "object" ? "" : `\n\n\n${root} = ${typeOf(splitNull(shape).nullable && shape.kind === "null" ? { kind: "unknown" } : shape, style)}`;
  const text = body + alias;
  const uses = (word: string) => new RegExp(`\\b${word}\\b`).test(text);
  const dates = ["date", "datetime"].filter((word) => new RegExp(`(?::|\\[|\\|) ?${word}\\b`).test(text));
  const typing = [uses("Any") && "Any", uses("Literal") && "Literal", uses("NotRequired") && "NotRequired", style === "typeddict" && "TypedDict"].filter(Boolean);
  const imports = [
    style === "dataclass" && "from dataclasses import dataclass",
    dates.length && `from datetime import ${dates.join(", ")}`,
    typing.length && `from typing import ${typing.join(", ")}`,
    /(?::|\[|\|) ?UUID\b/.test(text) && "from uuid import UUID",
  ].filter(Boolean);
  if (style === "pydantic") imports.push(`${imports.length ? "\n" : ""}from pydantic import BaseModel${uses("Field") ? ", Field" : ""}`);
  return `${imports.join("\n")}\n\n\n${text.trimStart()}`;
}
