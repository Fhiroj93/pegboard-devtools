import type { Trouble } from "@/lib/outcome";
import type { Remark } from "@/lib/remark";
import { camel, pascal } from "@/lib/text/names";
import { listWords, plural } from "@/lib/words";
import { isBlank, isElement, parseXml, unescapeXml, type XmlElement, type XmlNode } from "@/lib/xml/parse";
import { printXml } from "@/lib/xml/print";

export interface SvgQuestion {
  text: string;
  output: "tsx" | "jsx" | "svg";
  name: string;
  /** Takes the colour of the text around it. */
  currentColour: boolean;
  /** As big as the text around it, instead of a fixed size. */
  fluid: boolean;
  /** Cuts long decimals. */
  round: boolean;
}

export interface SvgAnswer {
  output: string;
  /** The cleaned picture, to look at. */
  svg: string;
  trouble?: Trouble;
  remarks: Remark[];
}

const DROP_TAGS = /^(?:metadata|script|(?:sodipodi|inkscape|sketch|adobe|figma|i|x|rdf|cc|dc):.*)$/i;
const DROP_ATTRIBUTES = /^(?:xmlns:.*|version|xml:space|data-name|enable-background|baseProfile|(?:sodipodi|inkscape|sketch|serif|figma|i|x):.*)$/i;
const COLOURS = new Set(["fill", "stroke", "stop-color", "flood-color", "lighting-color", "color"]);

const get = (element: XmlElement, name: string) => element.attributes.find((attribute) => attribute.name === name)?.raw;
function set(element: XmlElement, name: string, raw: string) {
  const known = element.attributes.find((attribute) => attribute.name === name);
  if (known) known.raw = raw;
  else element.attributes.push({ name, raw, quote: '"' });
}

function* elementsOf(element: XmlElement): Generator<XmlElement> {
  const work = [element];
  while (work.length) {
    const next = work.pop()!;
    yield next;
    for (const child of next.children) if (isElement(child)) work.push(child);
  }
}

/** Removes what drawing programs leave behind. The picture looks the same afterwards. */
function clean(root: XmlElement, remarks: Remark[]) {
  let scripts = 0;
  for (const element of elementsOf(root)) {
    element.children = element.children.filter((node) => {
      if (isElement(node)) {
        if (/^script$/i.test(node.name)) scripts++;
        return !DROP_TAGS.test(node.name);
      }
      return node.type !== "comment" && node.type !== "instruction" && !(isBlank(node) && element.name !== "text" && element.name !== "tspan");
    });
    const before = element.attributes.length;
    element.attributes = element.attributes.filter(({ name }) => !/^on/i.test(name));
    scripts += before - element.attributes.length;
    element.attributes = element.attributes.filter(({ name }) => !DROP_ATTRIBUTES.test(name));
    for (const attribute of element.attributes) {
      if (attribute.name === "xlink:href") attribute.name = "href";
      attribute.raw = attribute.raw.replace(/\s+/g, " ").trim();
    }
  }
  if (scripts) remarks.push({ text: `Took out ${plural(scripts, "script")}. A picture does not need any.` });

  const all = [...elementsOf(root)].map((element) => element.attributes.map(({ name, raw }) => (name === "id" ? "" : raw)).join(" ")).join(" ") + JSON.stringify(root.children.filter((node) => isElement(node) && node.name === "style"));
  for (const element of elementsOf(root)) {
    const id = get(element, "id");
    if (id && !all.includes(`#${id}`)) element.attributes = element.attributes.filter(({ name }) => name !== "id");
  }
  // Groups and definitions that are empty now. From the inside out, because one can hide in another.
  const prune = (element: XmlElement) => {
    element.children.filter(isElement).forEach(prune);
    element.children = element.children.filter((node) => !isElement(node) || !/^(?:g|defs)$/.test(node.name) || node.children.some((child) => !isBlank(child)));
  };
  prune(root);
}

const roundNumbers = (text: string) => text.replace(/-?\d*\.\d{3,}(?![\d.]*e)/gi, (number) => String(Number(Number(number).toFixed(2))));

function reshape(root: XmlElement, { currentColour, fluid, round }: SvgQuestion, remarks: Remark[]) {
  const size = [get(root, "width"), get(root, "height")].map((value) => parseFloat(value ?? ""));
  if (!get(root, "viewBox")) {
    if (size.every((value) => value > 0)) set(root, "viewBox", `0 0 ${size.join(" ")}`);
    else remarks.push({ text: "This picture has no viewBox and no size, so it cannot be scaled. Add a viewBox in your drawing program." });
  }
  if (fluid && get(root, "viewBox")) {
    set(root, "width", "1em");
    set(root, "height", "1em");
  }
  const colours = new Set<string>();
  for (const element of elementsOf(root)) {
    for (const attribute of element.attributes) {
      if (round && !/^(?:id|href|class|font-family)$/.test(attribute.name)) attribute.raw = roundNumbers(attribute.raw);
      if (!currentColour || !COLOURS.has(attribute.name) || /^(?:none|transparent|currentcolor|inherit|url\(.*)$/i.test(attribute.raw)) continue;
      colours.add(attribute.raw.toLowerCase());
      attribute.raw = "currentColor";
    }
    const style = element.attributes.find(({ name }) => name === "style");
    if (style && currentColour) style.raw = style.raw.replace(/(fill|stroke)\s*:\s*(?!none|transparent|currentcolor|url)([^;]+)/gi, (_, name: string, colour: string) => (colours.add(colour.trim().toLowerCase()), `${name}:currentColor`));
  }
  if (currentColour && !colours.size && !get(root, "fill")) set(root, "fill", "currentColor");
  if (colours.size > 1) remarks.push({ text: `This picture had ${colours.size} colours (${listWords([...colours].slice(0, 4))}). All of them take the colour of the text now.` });
}

const camelName = (name: string) => (/^(?:aria|data)-/.test(name) ? name : name === "class" ? "className" : name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase()));

function styleObject(raw: string): string {
  const pairs = unescapeXml(raw)
    .split(/;(?![^(]*\))/)
    .map((part) => part.split(/:(.*)/s))
    .filter(([name, value]) => name?.trim() && value?.trim())
    .map(([name, value]) => {
      const key = name.trim().startsWith("--") ? JSON.stringify(name.trim()) : camel(name.trim());
      return `${key}: ${JSON.stringify(value.trim())}`;
    });
  return `{{ ${pairs.join(", ")} }}`;
}

function jsxAttribute(name: string, raw: string): string {
  if (name === "style") return `style=${styleObject(raw)}`;
  const value = unescapeXml(raw);
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) && name !== "id") return `${camelName(name)}={${value}}`;
  return `${camelName(name)}=${/["\\{}]/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`}`;
}

/** Text in JSX: curly brackets and tags need a disguise. */
const jsxText = (raw: string) => (/[{}<>]/.test(unescapeXml(raw)) ? `{${JSON.stringify(unescapeXml(raw))}}` : unescapeXml(raw));

function writeJsx(node: XmlNode, pad: string, extra = ""): string {
  if (!isElement(node)) return node.type === "text" ? pad + jsxText(node.raw) : node.type === "cdata" ? `${pad}{${JSON.stringify(node.raw.slice(9, -3))}}` : "";
  const attributes = node.attributes.map(({ name, raw }) => jsxAttribute(name, raw));
  if (extra) attributes.push(extra);
  const oneLine = `${pad}<${[node.name, ...attributes].join(" ")}`;
  const open = oneLine.length > 110 && attributes.length > 1 ? `${pad}<${node.name}\n${attributes.map((attribute) => `${pad}  ${attribute}`).join("\n")}\n${pad}` : oneLine;
  const children = node.children.filter((child) => !isBlank(child));
  if (!children.length) return `${open}${open === oneLine ? " " : ""}/>`;
  if (node.name === "style") return `${open}>{\`${children.map((child) => ("raw" in child ? child.raw.replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : "")).join("")}\`}</style>`;
  if (children.every((child) => !isElement(child))) return `${open}>${children.map((child) => writeJsx(child, "")).join("")}</${node.name}>`;
  return `${open}>\n${children.map((child) => writeJsx(child, `${pad}  `)).join("\n")}\n${pad}</${node.name}>`;
}

export function convertSvg(question: SvgQuestion): SvgAnswer {
  const { text, output, name } = question;
  const nothing: SvgAnswer = { output: "", svg: "", remarks: [] };
  if (!text.trim()) return nothing;
  // Pages leave out this line, files need it. A copy from a page would not open without it.
  const start = text.indexOf("<svg");
  const { value: nodes, trouble } = parseXml(start > 0 && !/^\s*</.test(text) ? text.slice(start) : text);
  if (!nodes) return { ...nothing, trouble };
  const root = nodes.find(isElement)!;
  if (root.name !== "svg") return { ...nothing, trouble: { message: `This is <${root.name}>, not a picture.`, hint: "SVG starts with <svg. In a drawing program, choose Export as SVG." } };
  const remarks: Remark[] = [];
  clean(root, remarks);
  reshape(root, question, remarks);
  if ([...elementsOf(root)].some((element) => element.name === "style")) remarks.push({ text: "The <style> block counts for the whole page once this is in it. Class names from other pictures can clash with it." });
  else if ([...elementsOf(root)].some((element) => get(element, "id"))) remarks.push({ text: "The ids in this picture have to be different from all other ids on the page. Watch out when you use several exports." });

  if (!get(root, "xmlns")) root.attributes.unshift({ name: "xmlns", raw: "http://www.w3.org/2000/svg", quote: '"' });
  const svg = printXml([root], { indent: "  " });
  if (output === "svg") return { output: svg, svg, remarks };
  root.attributes = root.attributes.filter((attribute) => attribute.name !== "xmlns");
  const component = (pascal(name) || "Icon").replace(/^(?=\d)/, "Icon");
  const isPlain = !root.children.some((node) => isElement(node) && node.name === "title");
  const jsx = writeJsx(root, "    ", `${isPlain && !get(root, "aria-label") && !get(root, "aria-hidden") ? "aria-hidden " : ""}{...props}`);
  const head = output === "tsx" ? `import type { SVGProps } from "react";\n\nexport function ${component}(props: SVGProps<SVGSVGElement>) {` : `export function ${component}(props) {`;
  return { output: `${head}\n  return (\n${jsx}\n  );\n}`, svg, remarks };
}
