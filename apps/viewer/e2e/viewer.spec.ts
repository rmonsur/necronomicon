import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

type Target = "optimist" | "jsonselect";

// Set when testing the GitHub Pages build (served under /necronomicon).
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const ORIGIN = `http://localhost:${process.env.PORT ?? "3100"}`;

async function open(page: Page, target: Target, path = "/prover/"): Promise<void> {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (
      !r.url().startsWith(ORIGIN) &&
      !r.url().startsWith("blob:") &&
      !r.url().startsWith("data:")
    ) {
      requests.push(r.url());
    }
  });
  await page.goto(`${BASE}${path}`);
  await page.getByTestId(`target-${target}`).click();
  expect(requests).toEqual([]);
}

async function run(page: Page): Promise<void> {
  await page.getByTestId("run-trials").click();
  await expect(page.getByTestId("banner")).not.toHaveText(/Running|No trials/, { timeout: 45_000 });
}

for (const target of ["optimist", "jsonselect"] as const) {
  test.describe(`${target}: Clean-Room Prover`, () => {
    test("R7.4 Draft 1 fails with a shrunk counterexample and a fractured sigil", async ({
      page,
    }) => {
      await open(page, target);
      await page.getByTestId("load-draft-1").click();
      await run(page);
      await expect(page.getByTestId("banner")).toContainText("FAILED AT TRIAL #");
      await expect(page.getByTestId("counterexample")).toBeVisible();
      await expect(page.getByTestId("sigil-failed")).toBeVisible();
      await expect(page.getByTestId("legacy-state")).toHaveText(/ORACLE ONLY/);
    });

    test("R7.5 Draft 2 proves 1,000 trials, disposes legacy, shows the receipt", async ({
      page,
    }) => {
      await open(page, target);
      await page.getByTestId("load-draft-2").click();
      await run(page);
      await expect(page.getByTestId("banner")).toContainText("1,000 / 1,000 PROVEN");
      await expect(page.getByTestId("legacy-state")).toHaveText(/DISPOSED/);
      await expect(page.getByTestId("sigil-proven")).toBeVisible();
      const receipt = (await page.getByTestId("receipt").textContent()) ?? "";
      expect(receipt.trimEnd().split("\n")).toHaveLength(15);
      await expect(page.getByTestId("firewall")).toContainText("0 legacy import");
    });

    test("R7.6/R7.7 injecting a historical bug causes a real failure and invalidates the result", async ({
      page,
    }) => {
      await open(page, target);
      await run(page);
      await expect(page.getByTestId("banner")).toContainText("PROVEN");
      const injectButtons = page.locator('[data-testid^="inject-"]');
      await injectButtons.first().click();
      await expect(page.getByTestId("banner")).toHaveText("No trials run yet");
      await run(page);
      await expect(page.getByTestId("banner")).toContainText("FAILED AT TRIAL #");
    });
  });
}

test("firewall rejects a rewrite that imports legacy code", async ({ page }) => {
  await open(page, "optimist");
  const editor = page.getByTestId("editor");
  const current = await editor.inputValue();
  await editor.fill(`import { x } from "../../legacy/src/optimist.js";\n${current}`);
  await run(page);
  await expect(page.getByTestId("banner")).toContainText("FIREWALL REJECTED");
});

test("R7.8 Specs: clicking a LOCKED clause draws the soul thread and shows scar provenance", async ({
  page,
}) => {
  await open(page, "optimist", "/specs/");
  await expect(page.getByTestId("spec-R-OPT-PROTO")).toContainText("LOCKED");
  await page.getByTestId("spec-R-OPT-PROTO").click();
  await expect(page.getByTestId("soul-thread")).toBeVisible();
  await expect(page.getByTestId("scar-card")).toContainText("CVE-2020-7598");
  await expect(page.getByTestId("symbol-inspector")).toContainText("BOUND");
  await expect(page.getByTestId("hash-setKey")).toContainText(/sha256 [0-9a-f]{16}/);
});

test("R7.9/R7.10 Drift gate: whitespace is invisible, soft drift quarantines, locked drift blocks", async ({
  page,
}) => {
  await open(page, "optimist", "/drift/");
  await page.getByTestId("edit-whitespace").click();
  await expect(page.getByTestId("quarantined")).toHaveCount(0);
  await expect(page.getByTestId("hard-gate")).toHaveCount(0);

  await page.getByTestId("reset").click();
  await page.getByTestId("edit-flexible").click();
  await expect(page.getByTestId("quarantined")).toHaveCount(1);
  await expect(page.getByTestId("trace-record")).toContainText("exit 0");
  await page.getByTestId("supersede-R-OPT-COERCE").click();
  await expect(page.getByTestId("quarantined")).toHaveCount(0);

  await page.getByTestId("reset").click();
  await page.getByTestId("edit-locked").click();
  await expect(page.getByTestId("hard-gate")).toContainText("HARD GATE — EXIT 2 BLOCKED");
});

test("R12.2-R12.5 Tribunal matrix renders every witness with text labels and cell detail", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (
      !r.url().startsWith(ORIGIN) &&
      !r.url().startsWith("blob:") &&
      !r.url().startsWith("data:")
    ) {
      external.push(r.url());
    }
  });
  await page.goto(`${BASE}/tribunal/`);
  await expect(page.getByTestId("tribunal-matrix")).toBeVisible();
  for (const w of ["W0", "W1", "W2", "W3", "W4", "W5", "W6", "W7"]) {
    await expect(page.getByTestId(`cell-path-to-regexp-${w}`)).toHaveText(
      /PASS|RED|N\/A|REFUSED|PENDING/,
    );
  }
  await page.getByTestId("cell-path-to-regexp-W3").click();
  await expect(page.getByTestId("cell-detail")).toContainText("Pre-registered");
  await expect(page.getByTestId("verdict-node-uuid")).toContainText("REFUSED");
  expect(external).toEqual([]);
});

test("R12.8 Exploit Replay: the PoC lands on legacy and bounces off the rewrite", async ({
  page,
}) => {
  await page.goto(`${BASE}/replay/`);
  await page.getByTestId("replay-minimist").click();
  await page.getByTestId("fire").click();
  await expect(page.getByTestId("replay-rewrite")).toContainText("no pollution", {
    timeout: 20_000,
  });
  await expect(page.getByTestId("replay-legacy")).toContainText("POLLUTED");

  await page.getByTestId("replay-path-to-regexp").click();
  await page.getByTestId("fire").click();
  await expect(page.getByTestId("replay-rewrite")).toContainText(" ms", { timeout: 20_000 });
  await expect(page.getByTestId("replay-legacy")).toContainText(/over 3,000 ms|CPU stalled/);
});

test("R12.6 Try Any npm Package exhumes a real package (needs network)", async ({ page }) => {
  test.skip(process.env.OFFLINE === "1", "offline run");
  await page.goto(`${BASE}/`);
  await page.getByTestId("exhume-input").fill("minimist@1.2.5");
  await page.getByTestId("exhume-run").click();
  await expect(page.getByTestId("exhume-result")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("exhume-result")).toContainText("GHSA-xvch-5gv4-984h");
  await expect(page.getByTestId("purity")).toHaveText("PURE");
});

test("R12.10 Tribunal page is usable at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${BASE}/tribunal/`);
  await expect(page.getByTestId("headline")).toBeVisible();
  await page.getByTestId("cell-minimist-W5").click();
  await expect(page.getByTestId("cell-detail")).toBeVisible();
});

test("Tribunal guide opens the first missed external prediction; blind rows are labelled", async ({
  page,
}) => {
  await page.goto(`${BASE}/tribunal/`);
  await page.getByTestId("round-3").click();
  await expect(page.getByTestId("round-kind")).toContainText("Blind and headless");
  await expect(page.getByTestId("tribunal-matrix")).toContainText("blind");
  await page.getByTestId("guide-open").click();
  await expect(page.getByTestId("cell-detail")).toContainText("nth-check · W3");
  await expect(page.getByTestId("cell-detail")).toContainText("prediction missed");
  await expect(page.getByTestId("cell-nth-check-W3")).toHaveAttribute("aria-pressed", "true");
});

test("the demo-package switcher only appears on the screens that use it", async ({ page }) => {
  await page.goto(`${BASE}/stuck/`);
  await expect(page.getByTestId("target-optimist")).toHaveCount(0);
  await page.goto(`${BASE}/prover/`);
  await expect(page.getByTestId("target-optimist")).toBeVisible();
});

test("Exploit Replay loads a legacy package split across files (nth-check + boolbase)", async ({
  page,
}) => {
  await page.goto(`${BASE}/replay/`);
  await page.getByTestId("replay-nth-check").click();
  await page.getByTestId("fire").click();
  await expect(page.getByTestId("replay-rewrite")).toContainText(" ms", { timeout: 20_000 });
  await expect(page.getByTestId("replay-legacy")).not.toContainText("error");
  await expect(page.getByTestId("replay-legacy")).toContainText(/ms/);
});

test("Stuck List lives at /stuck/ and labels every census row with its source", async ({
  page,
}) => {
  test.skip(
    !existsSync(new URL("../public/stuck-list.json", import.meta.url)),
    "public/stuck-list.json comes from the census branch",
  );
  await page.goto(`${BASE}/stuck/`);
  await expect(page.getByRole("link", { name: "Stuck List" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // public/stuck-list.json is Lane B's generated file: M1 to M3 known, N1 to N7 blind.
  const ids = ["M1", "M2", "M3", "N1", "N2", "N3", "N4", "N5", "N6", "N7"];
  await expect(page.locator('[data-testid^="stuck-row-"]')).toHaveCount(ids.length);
  await expect(page.getByTestId("stuck-problem")).toHaveCount(0);
  await expect(page.getByTestId("stuck-fixture-note")).toHaveCount(0);
  for (const id of ids) {
    await expect(page.getByTestId(`stuck-row-${id}`)).toBeVisible();
    await expect(page.getByTestId(`stuck-source-${id}`)).toContainText(/CI run \d+/);
  }
  await expect(page.getByTestId("stuck-verdict-M1")).toContainText("STUCK");
  await expect(page.getByTestId("stuck-official-M1")).toContainText("20 red");
  await expect(page.getByTestId("stuck-necro-M1")).toContainText("155 green");
  await expect(page.getByTestId("stuck-row-M1")).toContainText("getNCheck is not a function");
  await expect(page.getByTestId("stuck-row-M1")).toContainText("5,720,000");
  await expect(page.getByTestId("stuck-verdict-M2")).toContainText("USE OFFICIAL FIX");
  await expect(page.getByTestId("stuck-verdict-M3")).toContainText("USE OFFICIAL FIX");
  await expect(page.getByTestId("stuck-row-M2")).toContainText("1,286");
  // No census totals exist yet, so none may be shown.
  await expect(page.locator("main, body")).not.toContainText(/\b\d+ (packages )?checked\b/i);
  await expect(page.getByTestId("stuck-official-N2")).toContainText("79 red");
  await expect(page.getByTestId("stuck-necro-N2")).toContainText("none yet");
  await expect(page.getByTestId("stuck-caveat-N2")).toContainText("only on Node 22.11");
  // The rerun command is present and runs the pre-registered pair.
  await expect(page.getByTestId("stuck-rerun-M1")).toContainText(
    "node tribunal/census/run-pair.mjs --pair M1",
  );
});

test("Exploit Replay: unlit candle, then live curse and seal timings", async ({ page }) => {
  await page.goto(`${BASE}/replay/`);
  await page.getByTestId("replay-nth-check").click();
  await expect(page.locator('[data-state="unlit"]').first()).toContainText("candle is unlit");
  await expect(page.getByTestId("replay-recorded")).toContainText("round 4 run");
  await expect(page.getByTestId("replay-recorded")).toContainText("2,054 ms");
  await page.getByTestId("fire").click();
  await expect(page.getByTestId("replay-legacy-title")).toHaveText(
    /^THE CURSE LANDED \((over 3,000|\d+(\.\d+)?) ms\)$/,
    { timeout: 20_000 },
  );
  await expect(page.getByTestId("replay-rewrite-title")).toHaveText(
    /^CURSE BROKEN \(\d+(\.\d+)? ms\)$/,
    { timeout: 20_000 },
  );
});

test("Tribunal defaults to Round 3, badged, with the sealed notary line", async ({ page }) => {
  await page.goto(`${BASE}/tribunal/`);
  await expect(page.getByTestId("round-3")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("round-3")).toContainText("the css-select catch");
  await expect(page.getByTestId("round-kind")).toContainText("Blind and headless");
  await expect(page.getByTestId("notary-sealed")).toContainText(
    "Sealed 18:17:42 UTC, before the rewrite existed",
  );
  await expect(page.getByTestId("notary-sealed").getByRole("link")).toHaveAttribute(
    "href",
    "https://search.sigstore.dev/?logIndex=4219452524",
  );
});

test("Tribunal card deals face up and turns over to evidence from the keyboard", async ({
  page,
}) => {
  await page.goto(`${BASE}/tribunal/`);
  await page.getByTestId("cell-nth-check-W3").click();
  const card = page.getByTestId("cell-detail");
  await expect(card.getByTestId("card-verdict")).toBeVisible();
  await expect(card.getByTestId("card-verdict")).toContainText("RED");
  await expect(card).toHaveAttribute("data-flipped", "false");
  await card.getByTestId("card-flip").focus();
  await page.keyboard.press("Enter");
  await expect(card).toHaveAttribute("data-flipped", "true");
  await expect(card.getByRole("link", { name: "Public Actions log" })).toBeVisible();
  await expect(card.getByTestId("card-unflip")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(card).toHaveAttribute("data-flipped", "false");
  await expect(page.getByTestId("ghost-line")).toHaveText(
    "Our 2,000 trials missed this. A stranger's tests didn't.",
  );
});

const INTERACTIVE = "a[href], button, input, select, textarea, summary, [tabindex]";

for (const width of [390, 1440]) {
  test(`Ghost Guide renders, never overlaps a control, and dismisses at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 640 ? 844 : 900 });
    for (const path of ["/stuck/", "/tribunal/", "/replay/"]) {
      await page.goto(`${BASE}${path}`);
      const ghost = page.getByTestId("ghost");
      await expect(ghost).toBeVisible();
      await expect(page.getByTestId("ghost-line")).not.toBeEmpty();
      // Check at the top and the bottom of the page: the desktop ghost is fixed.
      for (const scroll of [0, 1e6]) {
        await page.evaluate((y) => window.scrollTo(0, y), scroll);
        const overlaps = await page.evaluate((selector) => {
          const ghostEl = document.querySelector('[data-testid="ghost"]');
          if (!ghostEl) return ["no ghost"];
          const g = ghostEl.getBoundingClientRect();
          const hits: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>(selector)) {
            if (ghostEl.contains(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            const style = getComputedStyle(el);
            if (style.visibility === "hidden" || el.closest("[inert]")) continue;
            if (r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top)
              hits.push(el.outerHTML.slice(0, 80));
          }
          return hits;
        }, INTERACTIVE);
        expect(overlaps, `${path} at scroll ${scroll}`).toEqual([]);
      }
    }
    await page.goto(`${BASE}/stuck/`);
    await expect(page.getByTestId("ghost-line")).toHaveText(
      "The cure that kills: nth-check's fix breaks 20 of css-select's tests.",
    );
    await page.getByTestId("ghost-dismiss").click();
    await expect(page.getByTestId("ghost")).toHaveCount(0);
    await expect(page.getByTestId("ghost-restore")).toBeVisible();
    await page.goto(`${BASE}/tribunal/`);
    await expect(page.getByTestId("ghost")).toHaveCount(0);
  });
}

test("Stuck List says so plainly when stuck-list.json is broken", async ({ page }) => {
  await page.route("**/stuck-list.json", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: '[{"id":"X"}]' }),
  );
  await page.goto(`${BASE}/stuck/`);
  await expect(page.getByTestId("stuck-problem")).toContainText("was rejected");
  await expect(page.getByTestId("stuck-row-M1")).toBeVisible();
});

test("reduced motion: no flip transform, no shake, faces still swap", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/tribunal/`);
  await page.getByTestId("cell-nth-check-W3").click();
  await page.getByTestId("card-flip").click();
  const inner = page.locator(".flip-inner");
  expect(await inner.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await expect(page.getByRole("link", { name: "Public Actions log" })).toBeVisible();
  const anim = await page
    .locator(".candle-flicker .candle-flame")
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe("none");
});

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
  await expect(page.locator(".exhume-lede")).toHaveText(
    "Exhume a published package in your browser. The page fetches the manifest from registry.npmjs.org, advisories from api.osv.dev and the main file from cdn.jsdelivr.net, then runs Necronomicon's AST hasher and purity detector locally. No login, no API key, no backend.",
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

test("the logo and Exhume heading use Butcherman; Stuck List counts use Doto", async ({
  page,
}) => {
  await page.goto(`${BASE}/`);
  const family = (selector: string) =>
    page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await family(".wordmark")).toMatch(/^"?Butcherman"?/);
  expect(await family('[data-testid="exhume-title"]')).toMatch(/^"?Butcherman"?/);
  expect(await family('[data-testid="exhume-run"]')).toMatch(/^"?Butcherman"?/);
  expect(await loadedFace(page, "Butcherman")).toBe(true);
  await page.goto(`${BASE}/stuck/`);
  await expect(page.locator(".stuck-number").first()).toBeVisible();
  expect(await family(".stuck-number")).toMatch(/^"?Doto"?/);
  expect(await loadedFace(page, "Doto")).toBe(true);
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
