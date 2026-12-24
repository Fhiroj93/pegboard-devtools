import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Opens a page with a chosen light, and notes everything that asks another server for something. */
async function visit(page: Page, path: string, theme: "light" | "dark" = "light") {
  const strangers: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.hostname !== "localhost") strangers.push(request.url());
  });
  await page.addInitScript((value) => localStorage.setItem("theme", localStorage.getItem("theme") ?? value), theme);
  await page.goto(path);
  return strangers;
}

test("a pasted token brings down the JWT tool, which opens with it", async ({ page }) => {
  const strangers = await visit(page, "/");
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ name: "Asha", exp: Math.floor(Date.now() / 1000) + 259_260 })}.c2lnbmF0dXJl`;
  await page.getByRole("textbox", { name: /paste/i }).fill(token);
  await expect(page.getByText("A JWT. It expires in 3 days.").first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/jwt$/);
  await expect(page.getByRole("heading", { level: 1, name: "JWT" })).toBeVisible();
  await expect(page.getByText('"Asha"').first()).toBeVisible();
  expect(strangers).toEqual([]);
});

test("the JSON tool shows where it breaks, and passes the result on", async ({ page }) => {
  await visit(page, "/json");
  const input = page.getByRole("textbox", { name: "Your JSON" });
  await input.fill('{\n  "city": "Pune",\n  "rain": true,\n}');
  await expect(page.getByText("Line 3, column 15")).toBeVisible();
  await input.fill('{"city":"Pune","rain":true}');
  await expect(page.getByRole("region", { name: "Formatted JSON" })).toContainText('"rain": true');
  await page.getByRole("region", { name: "Pass the result to" }).getByRole("link", { name: "JSON to types" }).click();
  await expect(page).toHaveURL(/\/json-to-types$/);
  await expect(page.getByRole("textbox", { name: "An example as JSON" })).toHaveValue(/Pune/);
});

test("the lamp cord switches the light, and the choice survives a reload", async ({ page }) => {
  await visit(page, "/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("switch", { name: "Workshop light" }).press("Enter");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

for (const theme of ["light", "dark"] as const) {
  test(`no accessibility problems, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const found: string[] = [];
    for (const path of ["/", "/json", "/colour", "/cron", "/privacy"]) {
      await visit(page, path, theme);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      found.push(...violations.map(({ id, nodes }) => `${path} ${id}: ${nodes[0].target}`));
    }
    expect(found).toEqual([]);
  });
}
