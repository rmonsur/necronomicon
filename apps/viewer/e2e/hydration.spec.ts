import { expect, test } from "@playwright/test";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const TABS = ["/", "/stuck/", "/tribunal/", "/replay/", "/prover/", "/specs/", "/drift/"];

// A hydration mismatch (React error #418) shows up only as a page error in the static export.
test("every tab hydrates without a page error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  for (const tab of TABS) {
    await page.goto(`${BASE}${tab}`);
    await page.waitForLoadState("networkidle");
  }
  expect(errors).toEqual([]);
});
