import { objectsIn, splitNull, type Shape } from "./infer";

const isName = (key: string) => /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key);
const keyText = (key: string) => (isName(key) ? key : JSON.stringify(key));
const comments: Partial<Record<Shape["kind"], string>> = { moment: "date and time", day: "date", uuid: "UUID", email: "email", link: "address" };

function typeOf(shape: Shape): string {
  switch (shape.kind) {
    case "object":
      return shape.name;
    case "list": {
      const item = typeOf(shape.item);
      return /[ |]/.test(item) ? `(${item})[]` : `${item}[]`;
    }
    case "map":
      return `Record<string, ${typeOf(shape.item)}>`;
    case "union":
      return shape.options.map(typeOf).join(" | ");
    case "choice":
      return shape.values.map((value) => JSON.stringify(value)).join(" | ");
    case "whole":
    case "number":
      return "number";
    case "flag":
      return "boolean";
    case "null":
    case "unknown":
      return shape.kind;
    default:
      return "string";
  }
}

/** The root itself is not always an object. Then it needs a name of its own. */
const rootAlias = (shape: Shape, root: string) => (shape.kind === "object" ? "" : root);

export function writeTypeScript(shape: Shape, root: string): string {
  const parts = objectsIn(shape)
    .reverse()
    .map(({ name, fields }) => {
      const lines = fields.map(({ key, shape: field, optional }) => {
        const inner = splitNull(field).shape;
        const comment = comments[inner.kind === "list" ? inner.item.kind : inner.kind];
        return `  ${keyText(key)}${optional ? "?" : ""}: ${typeOf(field)};${comment ? ` // ${comment}` : ""}`;
      });
      return `export interface ${name} {\n${lines.join("\n")}${lines.length ? "\n" : ""}}`;
    });
  const alias = rootAlias(shape, root);
  if (alias) parts.unshift(`export type ${alias} = ${typeOf(shape)};`);
  return parts.join("\n\n");
}

const zodPlain: Partial<Record<Shape["kind"], string>> = {
  text: "z.string()",
  whole: "z.int()",
  number: "z.number()",
  flag: "z.boolean()",
  null: "z.null()",
  unknown: "z.unknown()",
  moment: "z.iso.datetime({ offset: true })",
  day: "z.iso.date()",
  uuid: "z.uuid()",
  email: "z.email()",
  link: "z.url()",
};

function zodOf(whole: Shape): string {
  const { shape, nullable } = splitNull(whole);
  const suffix = nullable ? ".nullable()" : "";
  switch (shape.kind) {
    case "object":
      return shape.name + suffix;
    case "list":
      return `z.array(${zodOf(shape.item)})${suffix}`;
    case "map":
      return `z.record(z.string(), ${zodOf(shape.item)})${suffix}`;
    case "union":
      return `z.union([${shape.options.map(zodOf).join(", ")}])${suffix}`;
    case "choice":
      return `z.enum([${shape.values.map((value) => JSON.stringify(value)).join(", ")}])${suffix}`;
    default:
      return whole.kind === "null" ? "z.null()" : zodPlain[shape.kind]! + suffix;
  }
}

export function writeZod(shape: Shape, root: string): string {
  const parts = objectsIn(shape).map(({ name, fields }) => {
    const lines = fields.map(({ key, shape: field, optional }) => `  ${keyText(key)}: ${zodOf(field)}${optional ? ".optional()" : ""},`);
    return `export const ${name} = z.object({\n${lines.join("\n")}${lines.length ? "\n" : ""}});\nexport type ${name} = z.infer<typeof ${name}>;`;
  });
  const alias = rootAlias(shape, root);
  if (alias) parts.push(`export const ${alias} = ${zodOf(shape)};\nexport type ${alias} = z.infer<typeof ${alias}>;`);
  return `import { z } from "zod";\n\n${parts.join("\n\n")}`;
}
