import { pascal } from "@/lib/text/names";
import { objectsIn, splitNull, type ObjectShape, type Shape } from "./infer";

/** Go writes these in capitals. Its linter complains about Id and Url. */
const INITIALS = /(?<![A-Z])(?:Api|Css|Db|Dns|Html|Http|Https|Id|Ip|Json|Jwt|Os|Sku|Sql|Ssh|Tcp|Tls|Udp|Ui|Uri|Url|Utf8|Uuid|Vm|Xml)(?![a-z])/g;
const goName = (key: string) => {
  const name = pascal(key).replace(INITIALS, (word) => word.toUpperCase());
  return /^\p{Lu}/u.test(name) ? name : `F${name}`;
};

const plain: Partial<Record<Shape["kind"], string>> = { text: "string", choice: "string", whole: "int64", number: "float64", flag: "bool", null: "any", unknown: "any", moment: "time.Time", day: "string", uuid: "string", email: "string", link: "string", union: "any" };

function typeOf(whole: Shape, optional = false): string {
  const { shape, nullable } = splitNull(whole);
  if (shape.kind === "list") return `[]${typeOf(shape.item)}`;
  if (shape.kind === "map") return `map[string]${typeOf(shape.item)}`;
  const type = shape.kind === "object" ? goName(shape.name) : plain[shape.kind]!;
  return (nullable || (optional && shape.kind === "object")) && type !== "any" ? `*${type}` : type;
}

/** Columns lined up in the way gofmt does it, so nothing changes when the file is saved. */
function writeStruct({ name, fields }: ObjectShape): string {
  const rows = fields.map(({ key, shape, optional }) => [goName(key), typeOf(shape, optional), `\`json:"${key}${optional ? ",omitempty" : ""}"\``]);
  const widths = [0, 1].map((column) => Math.max(0, ...rows.map((row) => row[column].length)));
  const lines = rows.map(([field, type, tag]) => `\t${field.padEnd(widths[0])} ${type.padEnd(widths[1])} ${tag}`);
  return `type ${goName(name)} struct {\n${lines.join("\n")}${lines.length ? "\n" : ""}}`;
}

export function writeGo(shape: Shape, root: string): string {
  const parts = objectsIn(shape).reverse().map(writeStruct);
  if (shape.kind !== "object") parts.unshift(`type ${goName(root)} ${typeOf(shape)}`);
  const body = parts.join("\n\n");
  return `package main\n\n${body.includes("time.Time") ? 'import "time"\n\n' : ""}${body}`;
}
