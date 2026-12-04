import { expect, test, type Page } from "@playwright/test";

// Home page (Try Any npm Package), fonts and the Exhume form layout.
// Set when testing the GitHub Pages build (served under /necronomicon).
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const ORIGIN = `http://localhost:${process.env.PORT ?? "3100"}`;

const TAB_ORDER = [
  "Try Any npm Package",
  "Stuck List",
  "The Tribunal",
  "Exploit Replay",
  "Clean-Room Prover",
  "Specs & Code Anchors",
  "Live Drift Gate",
];

test("home is Try Any npm Package; /exhume/ still renders it; nav order", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(ORIGIN) && !r.url().startsWith("data:")) external.push(r.url());
  });
  for (const path of ["/", "/exhume/"]) {
    await page.goto(`${BASE}${path}`);
    await expect(page.getByTestId("exhume-title")).toHaveText(/Try any npm package/i);
    await expect(page.getByTestId("exhume-input")).toBeVisible();
    await expect(page.getByRole("link", { name: "Try Any npm Package" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(await page.locator("nav.tabs a").allTextContents()).toEqual(TAB_ORDER);
    // The stub intro has no body, so nothing renders and no placeholder text shows.
    await expect(page.getByText("Intro pending")).toHaveCount(0);
  }
  await expect(page.locator(".exhume-lede")).toHaveCount(0);
  await expect(page.locator(".exhume-hero .tab-intro-headline")).toHaveCount(0);
  await expect(page.getByTestId("tab-intro-exhume")).toContainText(
    "An npm package is a bundle of JavaScript",
  );
  // Fonts are self-hosted: loading the page asks no other origin for anything.
  expect(external).toEqual([]);
});

/** True once the browser has downloaded a face of this family (not a fallback). */
async function loadedFace(page: Page, family: string): Promise<boolean> {
  return page.evaluate(async (name) => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (f) => f.family.replace(/["']/g, "") === name && f.status === "loaded",
    );
  }, family);
}

test("the logo and Exhume heading use Butcherman; Stuck List counts use Creepster", async ({
  page,
}) => {
  await page.goto(`${BASE}/`);
  const family = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await family(".wordmark")).toMatch(/^"?Butcherman"?/);
  expect(await family('[data-testid="exhume-title"]')).toMatch(/^"?Butcherman"?/);
  expect(await family('[data-testid="exhume-run"]')).toMatch(/^"?Butcherman"?/);
  expect(await loadedFace(page, "Butcherman")).toBe(true);
  await page.goto(`${BASE}/stuck/`);
  await expect(page.locator(".stuck-number").first()).toBeVisible();
  // Only judged pairs are listed (M1 to M3 and N2), so every row has a green rewrite count.
  await expect(page.locator(".stuck-row")).toHaveCount(4);
  await expect(page.locator(".stuck-number.num-green")).toHaveCount(4);
  expect(await family(".stuck-number")).toMatch(/^"?Creepster"?/);
  expect(await loadedFace(page, "Creepster")).toBe(true);
});

for (const width of [390, 1440]) {
  test(`Exhume input and button fit and are centred at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 640 ? 844 : 900 });
    await page.goto(`${BASE}/`);
    const input = await page.getByTestId("exhume-input").boundingBox();
    const button = await page.getByTestId("exhume-run").boundingBox();
    const hero = await page.locator(".exhume-hero").boundingBox();
    if (!input || !button || !hero) throw new Error("Exhume form not rendered");
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);
    for (const box of [input, button]) {
      expect(box.x).toBeGreaterThanOrEqual(hero.x);
      expect(box.x + box.width).toBeLessThanOrEqual(hero.x + hero.width + 0.5);
    }
    const left = Math.min(input.x, button.x);
    const right = Math.max(input.x + input.width, button.x + button.width);
    const heroCentre = hero.x + hero.width / 2;
    expect(Math.abs((left + right) / 2 - heroCentre)).toBeLessThanOrEqual(2);
    if (width < 640) {
      // Stacked: the button sits under the input at full width.
      expect(button.y).toBeGreaterThanOrEqual(input.y + input.height);
      expect(Math.abs(button.width - input.width)).toBeLessThanOrEqual(1);
    } else {
      // Side by side on one row.
      expect(Math.abs(button.y + button.height / 2 - (input.y + input.height / 2))).toBeLessThan(2);
      expect(button.x).toBeGreaterThan(input.x + input.width);
    }
  });
}

test("each feature page opens with a tarot-framed header: name, subheading, then the body", async ({
  page,
}) => {
  await page.goto(`${BASE}/tribunal/`);
  const header = page.getByTestId("tab-intro-tribunal");
  await expect(header).toHaveClass(/tarot-frame/);
  await expect(header.locator("h2")).toHaveText("The Tribunal");
  await expect(header.locator(".tab-intro-headline")).toHaveText(
    "Predictions sealed before the trial begins",
  );
  // The original description stays below the card, on top of the round chips.
  await expect(page.locator(".lede").first()).toContainText("Necronomicon rewrites abandoned npm");
});
