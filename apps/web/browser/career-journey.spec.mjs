import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// A visitor's own plan with personal notes, progress and a saved opportunity.
const ownPlan = {
  completed: false,
  selected: ["2134"],
  saved: ["ncsc-cyber-skills"],
  checked: ["2134-0"],
  routes: { 2134: "apprenticeship" },
  notes: { 2134: "Private note: ask my aunt about her job" },
  nation: "Wales",
  location: "Cardiff",
};
const seedOwnPlan = async (page) => {
  await page.goto("/");
  await page.evaluate(
    (plan) => localStorage.setItem("avenir.v1", JSON.stringify(plan)),
    ownPlan,
  );
  await page.reload();
};
const storedPlan = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("avenir.v1") || "null"));

test.use({ viewport: { width: 390, height: 844 } });

test("a keyboard user can inspect evidence, save a plan and try the warned example", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Growth" }).press(" ");
  const lead = page.getByRole("region", { name: "What the figures show" });
  await expect(lead).toContainText(
    "Yearly change compared with the typical job",
  );
  await expect(lead).toContainText("ONS, 2022 to 2025, provisional.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );

  await page
    .getByRole("main")
    .getByRole("link", { name: "Computer Science" })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: "What matters more to you?" }),
  ).toBeInViewport();
  await page
    .getByRole("list")
    .getByRole("link", { name: "Software developer" })
    .first()
    .click();
  await page.getByRole("button", { name: "Plan this career" }).click();
  await page.goto("/#/discover");

  await expect(
    page.getByRole("article", { name: "Amira, 17, S6 in Glasgow" }),
  ).toContainText("This replaces your current career choices");
  await page.getByRole("link", { name: "Continue my plan" }).press("Enter");
  await expect(page).toHaveURL(/#\/overview$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Software developer$/ }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download plan" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.html$/);

  await page.goto("/#/discover");
  await page
    .getByRole("button", { name: /Use Amira.s example profile/ })
    .click();
  const guide = page.getByRole("complementary", { name: "Example profile" });
  await expect(guide).toContainText("Example profile: Amira");
  await guide.getByRole("button", { name: "Compare the evidence" }).click();
  await expect(
    guide.getByRole("button", { name: "Compare the evidence" }),
  ).toHaveAttribute("aria-current", "step");
  await guide.getByRole("button", { name: "Your plan" }).click();
  await expect(
    page.getByRole("heading", { name: "Do these first" }),
  ).toBeVisible();
  // Leaving the example brings back the plan the visitor had before it.
  await guide.getByRole("button", { name: "Back to my own plan" }).click();
  await expect(guide).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Software developer$/ }),
  ).toBeVisible();
});

test("a failed example request raises one alert and allows a retry", async ({
  page,
}) => {
  await page.route(
    "**/api/discovery",
    (route) =>
      route.fulfill({
        status: 503,
        json: { detail: "The example is temporarily unavailable." },
      }),
    { times: 1 },
  );
  await page.goto("/");
  const start = page.getByRole("button", {
    name: /Use Amira.s example profile/,
  });
  await start.click();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveText(
    "The example is temporarily unavailable.",
  );
  await expect(start).toBeEnabled();
  await start.click();
  await expect(
    page.getByRole("complementary", { name: "Example profile" }),
  ).toContainText("Example profile: Amira");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a job without its study guide keeps the figures and the jobs list at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/bootstrap", async (route) => {
    const response = await route.fetch();
    const result = await response.json();
    result.data.careers = result.data.careers.filter(
      (career) => career.soc !== "2134",
    );
    await route.fulfill({ response, json: result });
  });
  await page.goto("/");
  await expect(page.getByText("no study guide yet")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Plan this career" }),
  ).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("link", { name: "See the figures" }).click();
  await expect(page).toHaveURL(/#\/jobs\/2134$/);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Jobs" })
    .click();
  await expect(
    page.getByRole("heading", { name: "All 412 jobs" }),
  ).toBeVisible();
});

test("the example plan and its download hold none of the visitor's own data, and leaving restores it", async ({
  page,
}) => {
  await seedOwnPlan(page);
  await page
    .getByRole("button", { name: /Use Amira.s example profile/ })
    .click();
  const guide = page.getByRole("complementary", { name: "Example profile" });
  await expect(guide).toContainText("Example profile: Amira");
  const sample = await storedPlan(page);
  expect(sample.saved).toEqual([]);
  expect(sample.checked).toEqual([]);
  expect(sample.notes).toEqual({});
  expect(sample.routes).toEqual({});

  await guide.getByRole("button", { name: "Your plan" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download plan" }).click();
  const html = await readFile(await (await download).path(), "utf8");
  expect(html).not.toContain("Private note");
  expect(html).not.toContain("Cardiff");
  expect(html).not.toContain("Saved opportunities");

  await guide.getByRole("button", { name: "Back to my own plan" }).click();
  await expect(guide).toHaveCount(0);
  const restored = await storedPlan(page);
  expect(restored.saved).toEqual(ownPlan.saved);
  expect(restored.checked).toEqual(ownPlan.checked);
  expect(restored.notes).toEqual(ownPlan.notes);
  expect(restored.selected).toEqual(ownPlan.selected);
  expect(restored.location).toBe("Cardiff");
});

test("a late example response after leaving the home page is ignored", async ({
  page,
}) => {
  await seedOwnPlan(page);
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route("**/api/discovery", async (route) => {
    await released;
    await route.continue().catch(() => {});
  });
  await page
    .getByRole("button", { name: /Use Amira.s example profile/ })
    .click();
  await page.getByRole("link", { name: "Continue my plan" }).click();
  await expect(page).toHaveURL(/#\/overview$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Software developer$/ }),
  ).toBeVisible();
  release();
  await page.waitForTimeout(1000);
  await expect(
    page.getByRole("heading", { level: 1, name: /^Software developer$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Example profile" }),
  ).toHaveCount(0);
  const plan = await storedPlan(page);
  expect(plan.selected).toEqual(ownPlan.selected);
  expect(plan.saved).toEqual(ownPlan.saved);
  expect(plan.notes).toEqual(ownPlan.notes);
});

test("starting the visitor's own quiz from inside the example brings back their plan without sample choices", async ({
  page,
}) => {
  await seedOwnPlan(page);
  await page
    .getByRole("button", { name: /Use Amira.s example profile/ })
    .click();
  await expect(
    page.getByRole("complementary", { name: "Example profile" }),
  ).toContainText("Example profile: Amira");
  await page.goto("/#/discover");
  await page.getByRole("button", { name: "Find careers" }).click();
  const plan = await storedPlan(page);
  expect(plan.selected).toEqual(ownPlan.selected);
  expect(plan.saved).toEqual(ownPlan.saved);
  expect(plan.notes).toEqual(ownPlan.notes);
  expect(
    await page.evaluate(() => localStorage.getItem("avenir.v1.beforeExample")),
  ).toBeNull();
});

for (const [name, leave] of [
  [
    "exploring a career from Jobs",
    async (page) => {
      await page.goto("/#/jobs/2134");
      await page
        .getByRole("button", { name: /Explore this career/ })
        .first()
        .click();
    },
  ],
  [
    "answering the quiz",
    async (page) => {
      await page.goto("/#/quiz");
      await page.locator(".opts button").first().click();
    },
  ],
  [
    "clearing the example",
    async (page) => {
      await page.goto("/#/overview");
      await page.getByRole("button", { name: "Clear saved plan" }).click();
      await expect(page.getByRole("alert")).toContainText(
        "your own plan, it comes back",
      );
      await page.getByRole("button", { name: "Clear this plan" }).click();
    },
  ],
]) {
  test(`${name} from inside the example brings back the visitor's plan without sample choices`, async ({
    page,
  }) => {
    await seedOwnPlan(page);
    await page
      .getByRole("button", { name: /Use Amira.s example profile/ })
      .click();
    await expect(
      page.getByRole("complementary", { name: "Example profile" }),
    ).toContainText("Example profile: Amira");
    await leave(page);
    const plan = await storedPlan(page);
    expect(plan.selected).toEqual(ownPlan.selected);
    expect(plan.saved).toEqual(ownPlan.saved);
    expect(plan.location).toBe("Cardiff");
    expect(
      await page.evaluate(() =>
        localStorage.getItem("avenir.v1.beforeExample"),
      ),
    ).toBeNull();
  });
}
