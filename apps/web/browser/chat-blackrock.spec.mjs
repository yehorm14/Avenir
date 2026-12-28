import { expect, test } from "@playwright/test";

const ask = (page) => page.getByRole("textbox", { name: "Ask a question" });
const log = (page) => page.getByRole("log", { name: "Chatbot conversation" });
const pageWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth);

test("a question asked from the keyboard gets an answer with its sources", async ({
  page,
}) => {
  await page.goto("/#/guides/2134");
  await ask(page).fill("How much does it pay?");
  await ask(page).press("Enter");
  await expect(log(page).getByText("How much does it pay?")).toBeInViewport();
  const sources = log(page)
    .locator(".guide-part")
    .filter({ hasText: "Sources for this answer" });
  await expect(sources.getByRole("link").first()).toHaveAttribute(
    "href",
    /^https:/,
  );
  await expect(log(page)).toContainText("Prepared guide (no model connected)");
  await expect(ask(page)).toBeFocused();
  await expect(ask(page)).toHaveValue("");

  await ask(page).fill("line one");
  await ask(page).press("Shift+Enter");
  await expect(ask(page)).toHaveValue("line one\n");
  await expect(log(page).getByText("line one")).toHaveCount(0);
});

test("a suggested question shows that it waits, then the path, and keeps the keyboard's place", async ({
  page,
}) => {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route("**/api/guide", async (route) => {
    await released;
    await route.continue();
  });
  await page.goto("/#/guides/2134");
  await page
    .getByRole("button", { name: "What are the routes into this career?" })
    .press("Enter");
  await expect(log(page)).toContainText("Looking through the career evidence");
  await expect(log(page)).toBeFocused();
  await expect(
    page.getByRole("list", { name: "Suggested questions" }),
  ).toHaveCount(0);
  release();
  await expect(
    log(page).getByRole("region", { name: "Your path" }),
  ).toContainText("First step this month.");
  await expect(log(page)).toHaveAttribute("aria-busy", "false");
});

test("a failed question says so, stays on the page and can be asked again", async ({
  page,
}) => {
  const bodies = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/guide")) bodies.push(request.postData());
  });
  await page.route("**/api/guide", (route) => route.abort(), { times: 1 });
  await page.goto("/#/guides/2134");
  await ask(page).fill("What does the work involve?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Check your connection and try again. Your question is kept above.",
  );
  await page.getByRole("button", { name: "Retry question" }).press("Enter");
  await expect(log(page).getByText("Prepared guide").first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(log(page).getByRole("heading", { name: "You" })).toHaveCount(1);
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toBe(bodies[0]);
});

test("too many questions gets its own message", async ({ page }) => {
  await page.route("**/api/guide", (route) =>
    route.fulfill({ status: 429, json: {} }),
  );
  await page.goto("/#/guides/2134");
  await ask(page).fill("Pay?");
  await ask(page).press("Enter");
  await expect(page.getByRole("alert")).toContainText(
    "The guide is getting a lot of questions. Try again in a minute.",
  );
});

test("a written answer shows its figures, quiz answers and only safe links, as text", async ({
  page,
}) => {
  await page.route("**/api/guide", (route) =>
    route.fulfill({
      json: {
        ok: true,
        data: {
          text: "Pay is £56,914 <img src=x onerror=alert(1)>",
          mode: "llm_grounded",
          model: "test-model",
          checks: "passed",
          claims: [{ text: "£56,914 median pay" }],
          note: "One check note",
          profile_used: true,
          based_on: ["ONS ASHE 2025"],
          links: [{ label: "Bad", href: "javascript:alert(1)" }],
          sources: [
            { name: "ONS", url: "https://www.ons.gov.uk/", coverage: "UK" },
            { name: "Unsafe", url: "javascript:alert(1)" },
          ],
        },
      },
    }),
  );
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("avenir.v1", JSON.stringify({ selected: ["2422"] })),
  );
  await page.reload();
  await page.goto("/#/guides");
  await expect(
    page.getByRole("heading", { name: "Finance and investment analyst" }),
  ).toBeVisible();
  const sent = page.waitForRequest("**/api/guide");
  await ask(page).fill("Pay?");
  await ask(page).press("Enter");
  expect((await sent).postDataJSON().profile.selected).toEqual(["2422"]);
  const answer = log(page);
  await expect(answer).toContainText("<img src=x onerror=alert(1)>");
  await expect(answer.locator("img")).toHaveCount(0);
  await expect(answer).toContainText("Written by the model");
  await expect(answer).toContainText("test-model");
  await expect(answer).toContainText("Figures matched to evidence");
  await expect(answer).toContainText("£56,914 median pay");
  await expect(answer).toContainText("One check note");
  await expect(answer.getByRole("link")).toHaveCount(1);
  await answer.getByText("Based on (1)").click();
  await expect(answer.getByText("ONS ASHE 2025")).toBeVisible();
});

test("switching career starts a new conversation and a late answer stays out of it", async ({
  page,
}) => {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route("**/api/guide", async (route) => {
    await released;
    await route.continue().catch(() => {});
  });
  await page.goto("/#/guides/2134");
  await ask(page).fill("Late question");
  await ask(page).press("Enter");
  const choices = page.getByRole("navigation", { name: "Choose a career" });
  const accountant = choices.getByRole("link", { name: "Accountant" });
  await accountant.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Accountant", exact: true }),
  ).toBeVisible();
  await expect(accountant).toHaveAttribute("aria-current", "page");
  await expect(accountant).toBeFocused();
  release();
  await page.waitForTimeout(500);
  await expect(log(page).getByRole("article")).toHaveCount(0);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Software developer", exact: true }),
  ).toBeVisible();
});

test("a phone chooses the career from a select", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#/guides");
  await expect(
    page.getByRole("navigation", { name: "Choose a career" }),
  ).toBeHidden();
  await page
    .getByRole("combobox", { name: "Choose a career" })
    .selectOption("Web designer");
  await expect(
    page.getByRole("heading", { name: "Web designer" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "What are the routes into this career?" })
    .click();
  await expect(log(page)).toContainText("Links for this answer");
  expect(await pageWidth(page)).toBe(320);
});

test("the chatbot opens for a job outside the short list and refuses an unknown one", async ({
  page,
}) => {
  await page.goto("/#/guides/5231");
  await expect(page.getByRole("heading", { name: /mechanic/i })).toBeVisible();
  await ask(page).fill("How much does it pay?");
  await ask(page).press("Enter");
  await expect(log(page)).toContainText("£37,458");
  await page.goto("/#/guides/9999");
  await expect(page.getByRole("alert")).toContainText("No such job");
});

test("the BlackRock page keeps its ladder and occupation switch at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/#/blackrock");
  const section = (name) =>
    page.locator(".rest > section").filter({
      has: page.getByRole("heading", { level: 2, name }),
    });
  const steps = section("Career ladder at BlackRock (UK)").locator("ol > li");
  await expect(steps).toHaveCount(7);
  await expect(steps.nth(1)).toContainText(/Analyst.*389 reports.*£43k–£66k/);
  await expect(steps.last()).toContainText("no UK salary data");
  const bars = await steps
    .locator("i")
    .evaluateAll((all) =>
      all.map((bar) => bar.getBoundingClientRect().toJSON()),
    );
  expect(bars).toHaveLength(6);
  bars.forEach(({ left, right, width }) => {
    expect(width).toBeGreaterThan(5);
    expect(left).toBeGreaterThanOrEqual(16);
    expect(right).toBeLessThanOrEqual(304);
  });

  const pay = section("Pay by occupation, UK");
  await expect(pay).toContainText("£50,330");
  await pay.getByRole("button", { name: "Technology" }).press("Enter");
  await expect(pay.getByRole("button", { name: "Technology" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(pay).toContainText("£56,914");
  await expect(pay).toContainText("ONS ASHE · 2025 · provisional");
  await expect(
    pay.getByRole("group", {
      name: /^Middle pay in 2024\/25 prices, 2007 to 2025/,
    }),
  ).toBeVisible();

  await expect(page.getByText("Share price, not pay")).toBeVisible();
  await page.locator("summary", { hasText: "Pay fairness" }).click();
  await expect(page.getByText("30% women, 70% men")).toBeVisible();
  for (const fold of ["How pay works", "The company", "Benefits"])
    await page.locator("summary", { hasText: fold }).click();
  expect(await pageWidth(page)).toBe(320);

  await section("Roles they hire")
    .getByRole("link", { name: "Data analyst" })
    .click();
  await expect(page).toHaveURL(/#\/jobs\/3544$/);
});

test("without the employer file the BlackRock page keeps the ONS figures and says so", async ({
  page,
}) => {
  await page.route("**/employers/blackrock.json", (route) => route.abort());
  await page.goto("/#/blackrock");
  await expect(page.getByRole("status").first()).toHaveText(
    "Employer figures unavailable.",
  );
  await expect(page.getByText("£50,330").first()).toBeVisible();
});
