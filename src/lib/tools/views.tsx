"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { BuiltId } from "./registry";

/** One small program per tool. The browser loads only the one that is open. */
const views: Record<BuiltId, ComponentType> = {
  json: dynamic(() => import("./json/view")),
  xml: dynamic(() => import("./xml/view")),
  sql: dynamic(() => import("./sql/view")),
  "html-css": dynamic(() => import("./html-css/view")),
  markdown: dynamic(() => import("./markdown/view")),
  "json-yaml": dynamic(() => import("./json-yaml/view")),
  "json-csv": dynamic(() => import("./json-csv/view")),
  "json-xml": dynamic(() => import("./json-xml/view")),
  "json-toml": dynamic(() => import("./json-toml/view")),
  "json-to-types": dynamic(() => import("./json-to-types/view")),
  curl: dynamic(() => import("./curl/view")),
  "number-bases": dynamic(() => import("./number-bases/view")),
  "image-data-uri": dynamic(() => import("./image-data-uri/view")),
  "svg-jsx": dynamic(() => import("./svg-jsx/view")),
  base64: dynamic(() => import("./base64/view")),
  url: dynamic(() => import("./url/view")),
  "html-entities": dynamic(() => import("./html-entities/view")),
  jwt: dynamic(() => import("./jwt/view")),
  ids: dynamic(() => import("./ids/view")),
  password: dynamic(() => import("./password/view")),
  hash: dynamic(() => import("./hash/view")),
  qr: dynamic(() => import("./qr/view")),
  "mock-data": dynamic(() => import("./mock-data/view")),
  timestamp: dynamic(() => import("./timestamp/view")),
  cron: dynamic(() => import("./cron/view")),
  compare: dynamic(() => import("./compare/view")),
  regex: dynamic(() => import("./regex/view")),
  case: dynamic(() => import("./case/view")),
  lines: dynamic(() => import("./lines/view")),
  colour: dynamic(() => import("./colour/view")),
  chmod: dynamic(() => import("./chmod/view")),
};

export function ToolView({ id }: { id: BuiltId }) {
  const View = views[id];
  return <View />;
}
