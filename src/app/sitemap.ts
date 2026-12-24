import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { builtIds } from "@/lib/tools/registry";

const paths = ["/", ...builtIds.map((id) => `/${id}`), "/privacy"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: new URL(path, site.url).href }));
}
