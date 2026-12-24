import { objectsIn, type Shape } from "./infer";

const plain: Partial<Record<Shape["kind"], object>> = {
  text: { type: "string" },
  whole: { type: "integer" },
  number: { type: "number" },
  flag: { type: "boolean" },
  null: { type: "null" },
  unknown: {},
  moment: { type: "string", format: "date-time" },
  day: { type: "string", format: "date" },
  uuid: { type: "string", format: "uuid" },
  email: { type: "string", format: "email" },
  link: { type: "string", format: "uri" },
};

function schemaOf(shape: Shape): object {
  switch (shape.kind) {
    case "object":
      return { $ref: `#/$defs/${shape.name}` };
    case "list":
      return { type: "array", items: schemaOf(shape.item) };
    case "map":
      return { type: "object", additionalProperties: schemaOf(shape.item) };
    case "choice":
      return { enum: shape.values };
    case "union": {
      const options = shape.options.map(schemaOf);
      const types = options.map((option) => ("type" in option && Object.keys(option).length === 1 ? option.type : null));
      return types.every(Boolean) ? { type: types } : { anyOf: options };
    }
    default:
      return plain[shape.kind]!;
  }
}

/** JSON Schema, draft 2020-12: the rules in a form that programs in any language can check. */
export function writeSchema(shape: Shape, root: string): string {
  const defs = Object.fromEntries(
    objectsIn(shape).map(({ name, fields }) => [
      name,
      { type: "object", properties: Object.fromEntries(fields.map((field) => [field.key, schemaOf(field.shape)])), required: fields.filter((field) => !field.optional).map((field) => field.key) },
    ]),
  );
  return JSON.stringify({ $schema: "https://json-schema.org/draft/2020-12/schema", title: root, ...schemaOf(shape), ...(Object.keys(defs).length ? { $defs: defs } : {}) }, null, 2);
}
