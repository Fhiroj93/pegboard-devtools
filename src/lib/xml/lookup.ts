import { bad, good, type Outcome } from "@/lib/outcome";

/** Enough to read. Nobody scrolls through more. */
const MOST = 5000;

/** Finds parts of an XML document with an XPath, using the parser of the browser. */
export function lookUpXml(xml: string, path: string): Outcome<string[]> {
  // With a default namespace, //book finds nothing. That surprises everybody, so it is left out here.
  const doc = new DOMParser().parseFromString(xml.replace(/\sxmlns\s*=\s*(?:"[^"]*"|'[^']*')/g, ""), "application/xml");
  try {
    const result = doc.evaluate(path, doc, (prefix) => doc.documentElement.lookupNamespaceURI(prefix), XPathResult.ANY_TYPE, null);
    if (result.resultType === XPathResult.NUMBER_TYPE) return good([String(result.numberValue)]);
    if (result.resultType === XPathResult.STRING_TYPE) return good([result.stringValue]);
    if (result.resultType === XPathResult.BOOLEAN_TYPE) return good([String(result.booleanValue)]);
    const found: string[] = [];
    for (let node = result.iterateNext(); node && found.length < MOST; node = result.iterateNext()) {
      found.push(node instanceof Element ? new XMLSerializer().serializeToString(node) : (node.nodeValue ?? ""));
    }
    return good(found);
  } catch {
    return bad("This path is not complete yet, or has a typing mistake.");
  }
}
