import { expect, test } from "@playwright/test";

const names = (page) =>
  page.getByRole("heading", { level: 1 }).getByRole("link");
const pick = async (page, side, text) => {
  const box = page.getByRole("combobox", { name: `Change ${side} job` });
  await box.fill(text);
  await box.press("Enter");
};
const lead = (page) =>
  page.getByRole("region", { name: "What the figures show" });
const shown = (page) => lead(page).locator("[aria-live]");
const radio = (page, name) => page.getByRole("radio", { name });
const centre = async (page, name) => {
  const box = await page
    .locator(".glass-row label", { hasText: name })
    .boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const savedPair = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("avenir.v1")).compare);
const ready = (page) => expect(page.locator(".pay-chart svg")).toBeVisible();

test("both jobs can be changed, link to their pages and survive a reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(names(page)).toHaveText([
    "Software developer",
    "Finance and investment analyst",
  ]);
  await pick(page, "orange", "plumb");
  await pick(page, "blue", "dental nurses");
  await expect(names(page).nth(0)).toHaveAttribute("href", "#/jobs/5315");
  await expect(names(page).nth(1)).toHaveText("Dental nurses");
  await expect(page.getByText("no study guide yet")).toHaveCount(2);
  const pair = await savedPair(page);
  await page.reload();
  await expect(names(page).nth(1)).toHaveText("Dental nurses");
  expect(await savedPair(page)).toEqual(pair);

  await pick(page, "orange", "dental nurses");
  await expect(names(page).nth(0)).toHaveText("Dental nurses");
  await expect(names(page).nth(1)).toHaveAttribute("href", "#/jobs/5315");
});

test("the glass slides by mouse and nothing below it moves", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  const height = () =>
    page.evaluate(() => document.documentElement.scrollHeight);
  const before = await height();
  await page.locator(".glass-row").scrollIntoViewIfNeeded();
  await page.mouse.move(...(await centre(page, "People")));
  await page.mouse.down();
  for (const name of ["Pay", "Growth", "AI"]) {
    await page.mouse.move(...(await centre(page, name)), { steps: 8 });
    await expect(shown(page)).toContainText(
      { Pay: "Middle pay", Growth: "Growth was", AI: "AI could" }[name],
    );
    expect(await height()).toBe(before);
  }
  await page.mouse.up();
  await expect(radio(page, "AI")).toBeChecked();
});

test("the questions work from the keyboard and keep every note, source, year and status", async ({
  page,
}) => {
  await page.goto("/");
  await radio(page, "People").focus();
  const facts = [
    ["ONS, 2025, provisional.", "not vacancies", "indicative"],
    ["ONS, 2025, provisional.", "full-time employees", "not starting pay"],
    ["ONS, 2022 to 2025, provisional.", "typical job", "not a forecast"],
    ["ILO Working Paper 140, 2025, estimate.", "not the chance of losing"],
  ];
  for (const [i, expected] of facts.entries()) {
    if (i) await page.keyboard.press("ArrowRight");
    for (const fact of expected) await expect(shown(page)).toContainText(fact);
  }
  await expect(radio(page, "AI")).toBeChecked();
});

test("pay history names its source and reads as a table", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const history = page.locator(".pay-history");
  for (const fact of [
    "ONS, 2007 to 2025, partly provisional.",
    "2024/25 prices",
    "not self-employed",
    "estimates from older job codes",
    "COVID distorted 2020",
  ])
    await expect(history).toContainText(fact);
  await history.getByText("Read the chart as a table").click();
  await expect(history.getByRole("row", { name: /^2025/ })).toContainText(
    "£56,914",
  );
  await expect(history.getByRole("row", { name: /^2007/ })).toContainText(
    "estimate",
  );
});

test("the page shows figures before the details and can load the details again", async ({
  page,
}) => {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    "**/api/careers/*",
    async (route) => {
      await held;
      await route.abort();
    },
    { times: 2 },
  );
  await page.goto("/");
  await expect(page.getByText("Loading the pay history…")).toBeVisible();
  await expect(names(page)).toHaveCount(2);
  await expect(page.locator(".compare-shown .num").first()).toHaveText(
    "343,000",
  );
  release();
  await page
    .getByRole("button", { name: "Load the pay history again" })
    .click();
  await ready(page);
});

test("without the figures the other ways in still work, and Try again loads them", async ({
  page,
}) => {
  await page.route("**/api/catalogue", (route) => route.abort(), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Take the quiz" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(names(page)).toHaveCount(2);
});

test("Plan this career starts a plan and the home page offers to continue it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plan this career" }).nth(1).click();
  await expect(page).toHaveURL(/#\/overview$/);
  await page.goto("/#/discover");
  await expect(
    page.getByRole("heading", {
      name: "Your plan: Finance and investment analyst",
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "See BlackRock" }).click();
  await expect(page).toHaveURL(/#\/blackrock$/);
});

test("the pair outlives Amira's example", async ({ page }) => {
  await page.goto("/");
  await pick(page, "orange", "plumb");
  await page.getByRole("button", { name: /Use Amira.s example/ }).click();
  await page.getByRole("button", { name: "Start a fresh session" }).click();
  await expect(names(page).nth(0)).toHaveAttribute("href", "#/jobs/5315");
});

test("nation and city can be chosen and are kept", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Nation").selectOption("Wales");
  await expect(page.getByLabel("City")).toHaveValue("Cardiff");
  await page.getByLabel("City").selectOption("Swansea");
  await page.reload();
  await expect(page.getByLabel("City")).toHaveValue("Swansea");
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [820, 1100],
  [1440, 700],
])
  test(`the job list is never cut off at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await ready(page);
    for (const side of ["orange", "blue"]) {
      const box = page.getByRole("combobox", { name: `Change ${side} job` });
      for (const near of ["top", "middle", "bottom"]) {
        await box.evaluate((element, where) => {
          element.blur();
          const { top } = element.getBoundingClientRect();
          const goal = {
            top: 100,
            middle: innerHeight / 2,
            bottom: innerHeight - 60,
          };
          scrollBy(0, top - goal[where]);
        }, near);
        await box.evaluate((element) => element.focus({ preventScroll: true }));
        const list = page.getByRole("listbox");
        await expect(list).toBeVisible();
        const place = await list.boundingBox();
        expect(place.y).toBeGreaterThanOrEqual(width < 375 ? 88 : 56);
        expect(place.y + place.height).toBeLessThanOrEqual(height);
        expect(place.x).toBeGreaterThanOrEqual(0);
        expect(place.x + place.width).toBeLessThanOrEqual(width);
        expect(place.height).toBeGreaterThan(130);
      }
    }
  });

/** Words that end past their own column or past the screen, where nothing can scroll to them. */
const cutOff = (page) =>
  page.evaluate(() => {
    const words = document.createTreeWalker(
      document.querySelector("main"),
      NodeFilter.SHOW_TEXT,
    );
    const found = [];
    while (words.nextNode()) {
      const box = words.currentNode.parentElement;
      const unseen = ".sr-only, option, details:not([open]) > :not(summary)";
      if (!words.currentNode.data.trim() || box.closest(unseen)) continue;
      const range = document.createRange();
      range.selectNodeContents(words.currentNode);
      const column = box.closest(".compare-two > div, .compare-pair > *");
      const edge = Math.min(
        innerWidth,
        (column?.getBoundingClientRect().right ?? innerWidth) + 1,
      );
      for (const { left, right } of range.getClientRects())
        if (left < 0 || right > edge) found.push(words.currentNode.data);
    }
    return [...new Set(found)];
  });

for (const width of [320, 390])
  test(`jobs with the longest words are never cut off at ${width} px`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { data } = await (await page.request.get("/api/catalogue")).json();
    const longest = (title) =>
      Math.max(...title.split(/[\s,/()-]+/).map((word) => word.length));
    const socs = data
      .sort((a, b) => longest(b.title) - longest(a.title))
      .slice(0, 10)
      .map((job) => job.soc);
    await page.goto("/");
    for (const soc of [...socs, "2435", "2224"])
      for (const pair of [
        [soc, "2134"],
        [soc === "2224" ? "2435" : "2224", soc],
      ]) {
        if (pair[0] === pair[1]) continue;
        await page.evaluate((compare) => {
          localStorage.setItem("avenir.v1", JSON.stringify({ compare }));
        }, pair);
        await page.reload();
        await ready(page);
        expect(await cutOff(page), pair.join(" ")).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
  });

for (const width of [320, 390, 820])
  test(`the glass on the last choice keeps the page ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const address of ["discover", "jobs", "jobs/2134"]) {
      await page.goto(`/#/${address}`);
      await radio(page, "AI").press(" ");
      await expect(radio(page, "AI")).toBeChecked();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        address,
      ).toBe(width);
    }
  });

test("the words in the job boxes fit at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/");
  for (const side of ["orange", "blue"])
    expect(
      await page
        .getByRole("combobox", { name: `Change ${side} job` })
        .evaluate((box) => {
          const style = getComputedStyle(box, "::placeholder");
          const pen = document.createElement("canvas").getContext("2d");
          pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const { paddingLeft } = getComputedStyle(box);
          const room = box.offsetWidth - 2 - 2 * parseFloat(paddingLeft);
          return room - pen.measureText(box.placeholder).width;
        }),
    ).toBeGreaterThanOrEqual(0);
});

test("a details request that never answers ends in a retry", async ({
  page,
}) => {
  await page.clock.install();
  await page.route("**/api/careers/*", () => {}, { times: 2 });
  await page.goto("/");
  await expect(page.getByText("Loading the pay history…")).toBeVisible();
  await page.clock.fastForward(21_000);
  await expect(page.getByRole("alert")).toContainText("That took too long");
  await page
    .getByRole("button", { name: "Load the pay history again" })
    .click();
  await ready(page);
});

test("the home page says that Amira's plan is the example", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Use Amira.s example/ }).click();
  await expect(page).toHaveURL(/#\/matches$/);
  await page.goto("/#/discover");
  await expect(
    page.getByRole("heading", { name: /^Amira’s example plan: / }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Your plan/ })).toHaveCount(
    0,
  );
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("a finger slides the glass", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await page.locator(".glass-row").scrollIntoViewIfNeeded();
    const [x, y] = await centre(page, "People");
    const [goal] = await centre(page, "Growth");
    const client = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [{ x, y }]);
    for (let step = 1; step <= 10; step += 1)
      await touch("touchMove", [{ x: x + ((goal - x) * step) / 10, y }]);
    await page.waitForTimeout(200);
    await touch("touchEnd", []);
    await expect(radio(page, "Growth")).toBeChecked();
    await expect(shown(page)).toContainText("Growth was");
  });
});
