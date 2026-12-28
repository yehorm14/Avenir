import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";

const pages = [
  "discover",
  "jobs",
  "jobs/2134",
  "computer-science",
  "finance",
  "quiz",
  "conversation",
  "matches",
  "overview",
  "path",
  "opportunities",
  "guides",
  "evidence",
  "blackrock",
];

for (const width of [320, 360, 375, 390, 820, 1440])
  test(`the menu fits and no page scrolls sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const name of pages) {
      await page.goto(`/#/${name}`);
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name,
      ).toBe(width);
    }
    const boxes = await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          const { left, right } = range.getBoundingClientRect();
          return { left, right, height: link.offsetHeight };
        }),
      );
    expect(boxes).toHaveLength(5);
    boxes.forEach((box, i) => {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThan(i ? boxes[i - 1].right + 4 : 0);
      expect(box.right).toBeLessThanOrEqual(width);
    });
  });

test("menu links work from the keyboard, move focus to the page and work with Back", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("banner")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const menu = page.getByRole("navigation", { name: "Main navigation" });
  await menu.getByRole("link", { name: "Jobs" }).press("Enter");
  await expect(page).toHaveURL(/#\/jobs$/);
  await expect(menu.getByRole("link", { name: "Jobs" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator("main")).toBeFocused();
  await page.goBack();
  await expect(menu.getByRole("link", { name: "Compare" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("the menu link of the open page goes back to the top", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  await expect(
    page.getByRole("heading", { name: "All 412 jobs" }),
  ).toBeVisible();
  for (const act of ["click", "Enter"]) {
    await page.evaluate(() => window.scrollTo(0, 1500));
    const link = page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Jobs" });
    if (act === "click") await link.evaluate((element) => element.click());
    else {
      await link.evaluate((element) => element.focus({ preventScroll: true }));
      await page.keyboard.press(act);
    }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("main")).toBeFocused();
  }
});

test("the font comes from this site and nothing is asked of another", async ({
  page,
  baseURL,
}) => {
  const outside = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/^http/.test(url) && !url.startsWith(baseURL)) outside.push(url);
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() =>
      [...document.fonts].some(
        (font) =>
          font.family.includes("Schibsted Grotesk") && font.status === "loaded",
      ),
    ),
  ).toBe(true);
  expect(outside).toEqual([]);
});

test("the jobs list says when it cannot load and tries again", async ({
  page,
}) => {
  await page.route("**/api/catalogue", (route) => route.abort(), { times: 1 });
  await page.goto("/#/jobs");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "All 412 jobs" }),
  ).toBeVisible();
});

test.describe("job finder", () => {
  let script;
  test.beforeAll(async () => {
    const result = await build({
      stdin: {
        contents: `
          import { createElement } from "react";
          import { createRoot } from "react-dom/client";
          import Finder from "./src/Finder";
          import { useCatalogue } from "./src/useCatalogue";
          const Demo = () => createElement(Finder, {
            label: "Find a job",
            jobs: useCatalogue().jobs ?? [],
            onPick: (soc) => (window.picked = soc),
          });
          document.body.innerHTML = "<main></main>";
          createRoot(document.querySelector("main")).render(createElement(Demo));`,
        resolveDir: fileURLToPath(new URL("..", import.meta.url)),
      },
      bundle: true,
      write: false,
      jsx: "automatic",
      loader: { ".css": "empty" },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    script = result.outputFiles[0].text;
  });
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.addScriptTag({ content: script });
  });

  test("works from the keyboard and tells a screen reader where it is", async ({
    page,
  }) => {
    const box = page.getByRole("combobox", { name: "Find a job" });
    await box.focus();
    await expect(page.getByRole("option")).toHaveCount(20);
    await expect(box).toHaveAttribute("aria-expanded", "true");
    await box.fill("nurs");
    const chosen = page.getByRole("option", { selected: true });
    await expect(chosen).toHaveCount(1);
    const first = await chosen.textContent();
    await box.press("ArrowDown");
    await expect(chosen).not.toHaveText(first);
    await expect(box).toHaveAttribute(
      "aria-activedescendant",
      await chosen.getAttribute("id"),
    );
    await expect(page.getByRole("status")).toHaveText(/^\d+ jobs found$/);
    await box.press("Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    await expect(box).toHaveAttribute("aria-expanded", "false");
    await box.fill("software developer");
    await box.press("Enter");
    expect(await page.evaluate(() => window.picked)).toBe("2134");
    await expect(box).toHaveValue("");
    await expect(box).toBeFocused();
  });

  test("works with a mouse and says when nothing matches", async ({ page }) => {
    const box = page.getByRole("combobox", { name: "Find a job" });
    await box.fill("zzz");
    await expect(page.getByRole("status")).toHaveText(
      "No job matches that. Try a shorter word.",
    );
    await box.press("Enter");
    expect(await page.evaluate(() => window.picked)).toBeUndefined();
    await box.fill("plumb");
    await page.getByRole("option", { name: /Plumber/ }).click();
    expect(await page.evaluate(() => window.picked)).toBe("5315");
    await expect(page.getByRole("option")).toHaveCount(0);
  });
});

test("a page whose code does not load can be tried again", async ({ page }) => {
  let fail = true;
  await page.route("**/assets/Evidence-*.js", (route) =>
    fail ? route.abort() : route.continue(),
  );
  await page.goto("/#/evidence");
  await expect(page.getByRole("alert")).toContainText("This page did not load");
  await page.goto("/#/jobs");
  await expect(
    page.getByRole("heading", { name: "All 412 jobs" }),
  ).toBeVisible();
  await page.goto("/#/evidence");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Where the numbers come from" }),
  ).toBeVisible();
});
