"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ToolId } from "./registry";

/** One small program per tool. The browser loads only the one that is open. */
const views: Partial<Record<ToolId, ComponentType>> = {
  json: dynamic(() => import("./json/view")),
  xml: dynamic(() => import("./xml/view")),
  sql: dynamic(() => import("./sql/view")),
  "html-css": dynamic(() => import("./html-css/view")),
  markdown: dynamic(() => import("./markdown/view")),
  "json-yaml": dynamic(() => import("./json-yaml/view")),
  "json-csv": dynamic(() => import("./json-csv/view")),
  "json-xml": dynamic(() => import("./json-xml/view")),
  "json-toml": dynamic(() => import("./json-toml/view")),
};

export function ToolView({ id }: { id: ToolId }) {
  const View = views[id];
  return View ? <View /> : null;
}
