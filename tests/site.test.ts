import { expect, test } from "vitest";
import { contactLinks, site } from "@/config/site";

test("every contact link is a real address", () => {
  for (const { href } of contactLinks) expect(href).toMatch(/^(https:\/\/|mailto:)/);
  expect(site.url).toMatch(/^https:\/\//);
});
