import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const rows = (page) =>
  page.getByRole("list", { name: "Jobs", exact: true }).getByRole("listitem");
const firstJob = (page) => rows(page).first().getByRole("link");
const glass = (page, name) => page.getByRole("radio", { name });
const pressGlass = (page, name) =>
  page.locator(".glass-row label", { hasText: name }).click();
const crowds = (page) => page.locator(".stage-slot");
const storedPlan = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("avenir.v1") || "null"));

test("the glass orders the list, with missing figures last and the source below", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  await expect(rows(page)).toHaveCount(412);
  await expect(firstJob(page)).toHaveText("Other nursing professionals");
  await expect(rows(page).last()).toContainText("Not published");

  await pressGlass(page, "Pay");
  await expect(page.getByText("Highest pay first.")).toBeVisible();
  const pay = (await rows(page).locator(".jobs-figure").allTextContents()).map(
    (text) =>
      text === "Not published" ? -1 : Number(text.replace(/[£,]/g, "")),
  );
  expect(pay).toEqual([...pay].sort((a, b) => b - a));
  expect(pay.at(-1)).toBe(-1);
  await expect(page.locator(".jobs-sources")).toContainText(
    "ONS, 2025, provisional. Middle pay for full-time employees",
  );

  await glass(page, "Pay").press("ArrowRight");
  await expect(page.getByText("Fastest growth first.")).toBeVisible();
  await glass(page, "Growth").press("ArrowRight");
  await expect(page.getByText("Most open to AI first.")).toBeVisible();
  await expect(crowds(page)).toHaveAttribute("aria-label", /54 AI exposure/);
});

test("the list can go by UK priorities and by name, and shows the UK demand of each job", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  await page.getByRole("button", { name: "UK priorities first" }).click();
  await expect(firstJob(page)).toHaveText("Electrician");
  await expect(rows(page).nth(1)).toContainText("Plumber");
  await expect(rows(page).first()).toContainText(
    "UK demand: Shortage evidence",
  );
  await page.getByRole("button", { name: "A to Z" }).click();
  await expect(firstJob(page)).toHaveText("Accountant");
  await pressGlass(page, "Pay");
  await expect(firstJob(page)).not.toHaveText("Accountant");
});

test("the search box filters by name, sector and code, and opens a job", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  const box = page.getByRole("combobox");
  await box.fill("plumb");
  await expect(rows(page)).toHaveCount(1);
  await box.fill("elementary");
  await expect(rows(page)).toHaveCount(34);
  await expect(page.getByText("34 of 412 jobs match")).toBeVisible();
  await box.fill("2134");
  await expect(firstJob(page)).toHaveText("Software developer");
  await box.fill("zzz");
  await expect(rows(page)).toHaveCount(0);
  await box.press("Escape");
  await page.getByRole("button", { name: "Show all jobs" }).click();
  await expect(rows(page)).toHaveCount(412);
  await box.fill("plumb");
  await box.press("Enter");
  await expect(page).toHaveURL(/#\/jobs\/5315$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plumber");
  await expect(
    page.getByRole("link", { name: "See training routes" }),
  ).toBeVisible();
});

test("a piece puts a job on its side, the other side's piece swaps them, and both are kept", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  const put = (job, side) =>
    page.getByRole("button", { name: `Put ${job} on the ${side} side` });
  await expect(put("Software developer", "orange")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await put("Warehouse operatives", "blue").click();
  await expect(crowds(page)).toHaveAttribute(
    "aria-label",
    /^Software developer: .*Warehouse operatives: /,
  );
  expect((await storedPlan(page)).compare[0]).toBe("2134");
  await put("Warehouse operatives", "orange").click();
  await expect(put("Software developer", "blue")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(crowds(page)).toHaveAttribute(
    "aria-label",
    /^Warehouse operatives: .*Software developer: /,
  );
});

test("Back from a job returns to its row in the same list", async ({
  page,
}) => {
  await page.goto("/#/jobs");
  await pressGlass(page, "Pay");
  await page.getByRole("combobox").fill("engineer");
  await page.getByRole("combobox").press("Escape");
  const link = rows(page).nth(9).getByRole("link");
  const name = await link.textContent();
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(glass(page, "Pay")).toBeChecked();
  await page.goBack();
  await expect(rows(page).getByRole("link", { name })).toBeFocused();
  await expect(rows(page).getByRole("link", { name })).toBeInViewport();
  await expect(page.getByRole("combobox")).toHaveValue("engineer");
});

test("a job opened by its address shows its figures, evidence and ways on", async ({
  page,
}) => {
  await page.goto("/#/jobs/2134");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Software developer",
  );
  await expect(page.locator(".job-fact")).toContainText("343,000");
  await expect(page.locator(".job-fact")).toContainText(
    "ONS, 2025, provisional.",
  );
  await expect(
    page.getByRole("heading", { name: "Pay and people since 2007" }),
  ).toBeVisible();
  await page.getByText("Read the chart as a table").click();
  for (const [measure, text] of [
    ["Pay at the time", "2024£54,615"],
    ["People", "2024324,000"],
  ]) {
    await page.getByRole("button", { name: measure, exact: true }).click();
    await expect(page.getByRole("row", { name: /^2024/ })).toHaveText(text);
  }
  await expect(
    page.getByText(/numbers before and after that year cannot be compared/),
  ).toBeVisible();
  for (const [summary, text] of [
    ["Sector outlook", "What is uncertain"],
    ["Statistics for this role", "ONS ASHE · 2025"],
    ["Hedge careers", "Shares 226 skills"],
    ["Historical rule checks", "not a personalised forecast"],
    ["Crisis checks", "Failed placebo check: excluded"],
    ["Interest fit", "Computers and coding"],
    ["What to be careful about", "ONS provisional estimate"],
    ["Every measure (14)", "Earlier growth against the typical job"],
    ["Sources (9)", "Open Government Licence"],
  ]) {
    const details = page
      .getByRole("group")
      .filter({ has: page.getByText(summary, { exact: true }) });
    await details.getByText(summary, { exact: true }).click();
    await expect(details).toContainText(text);
  }
  for (const heading of ["Starting pay", "UK demand", "Try the work"])
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Ask the chatbot/ }),
  ).toHaveAttribute("href", "#/guides/2134");

  await page
    .getByRole("button", { name: /^Save / })
    .first()
    .click();
  expect((await storedPlan(page)).saved).toHaveLength(1);
  await page.getByRole("button", { name: /^Remove / }).click();
  expect((await storedPlan(page)).saved).toHaveLength(0);

  await page.getByRole("button", { name: "Plan this career" }).click();
  await expect(page).toHaveURL(/#\/overview$/);
  expect((await storedPlan(page)).selected).toEqual(["2134"]);
});

test("a job with missing figures says so and never shows a zero", async ({
  page,
}) => {
  await page.goto("/#/jobs/3311");
  const fact = page.locator(".job-fact");
  await expect(fact).toContainText("This figure is not published");
  await expect(crowds(page)).toContainText("Crowd size not published");
  await pressGlass(page, "Pay");
  await expect(fact).toContainText("Not published");
  await expect(fact).toContainText("ONS, 2025, not published");
  await expect(page.getByText(/No pay history is published for/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText("£0");
  await expect(
    page.getByRole("button", { name: "Plan this career" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Compare this job" }).click();
  await expect(page).toHaveURL(/#\/discover$/);
  expect((await storedPlan(page)).compare).toEqual(["3311", "2422"]);
});

test("an unknown job code says so and links to the list", async ({ page }) => {
  await page.goto("/#/jobs/9999");
  await expect(page.getByText("no job with the code “9999”")).toBeVisible();
  await page.getByRole("link", { name: "See all jobs" }).click();
  await expect(rows(page)).toHaveCount(412);
});

test("the figures stay when the rest of a job cannot load, and it can be tried again", async ({
  page,
}) => {
  await page.route("**/api/careers/2134", (route) => route.abort(), {
    times: 1,
  });
  await page.goto("/#/jobs/2134");
  await expect(page.locator(".job-fact")).toContainText("343,000");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "UK demand" })).toBeVisible();
});

test("statistics and trade-offs that never answer do not wait for ever", async ({
  page,
}) => {
  await page.clock.install();
  await page.route("**/api/careers/*/evidence-pack", () => {});
  await page.goto("/#/jobs/2134");
  const waiting = page.getByText("Loading the statistics…");
  await expect(waiting).toBeVisible();
  await page.clock.fastForward(21_000);
  await expect(waiting).toHaveCount(0);
  await expect(page.getByText("Statistics for this role")).toHaveCount(0);
  await expect(page.getByText("Every measure (14)")).toBeVisible();

  await page.route("**/api/v1/recommendations", () => {}, { times: 1 });
  await page.goto("/#/finance");
  await expect(page.getByText("Comparing the evidence…")).toBeVisible();
  await page.clock.fastForward(21_000);
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("That took too long");
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("region", { name: /Trade-offs/ })).toBeVisible();
});

test("a job without statistics keeps the rest of its page", async ({
  page,
}) => {
  await page.route("**/api/careers/*/evidence-pack", (route) =>
    route.fulfill({
      status: 200,
      json: { ok: false, error: { message: "Not now." } },
    }),
  );
  await page.goto("/#/jobs/2134");
  await expect(page.getByText("Every measure (14)")).toBeVisible();
  await expect(page.getByText("Loading the statistics…")).toHaveCount(0);
  await expect(page.getByText("Statistics for this role")).toHaveCount(0);
});

test("a subject page orders its jobs by what matters and plans the first with those weights", async ({
  page,
}) => {
  await page.goto("/#/finance");
  await expect(page.getByTestId("source-period")).toContainText(
    "ILO Working Paper 140, 2025, estimate.",
  );
  const ranked = page.locator(".subject-result");
  await expect(ranked.getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: "Only pay" }).click();
  await expect(page.getByRole("slider")).toHaveValue("100");
  await expect(ranked).toContainText("Look at this first:");
  const first = await ranked.getByRole("link").first().textContent();
  await expect(ranked.getByRole("heading")).toContainText(first);
  const trades = page.getByRole("region", { name: /Trade-offs/ });
  await expect(trades).toContainText("Lower risk");
  await expect(trades).not.toContainText("Interest fit");
  await ranked.getByRole("button", { name: "Plan this career" }).click();
  await expect(page).toHaveURL(/#\/overview$/);
  expect((await storedPlan(page)).weights).toEqual({
    pay: 100,
    interest: 0,
    need: 0,
  });
});

test("old subject addresses with a detail still open the right place", async ({
  page,
}) => {
  const comparison = page.getByRole("heading", {
    name: "What matters more to you?",
  });
  for (const address of [
    "computer-science/compare",
    "computer-science/2134/compare",
  ]) {
    await page.goto("/#/jobs");
    await page.goto(`/#/${address}`);
    await expect(comparison).toBeInViewport();
  }
  await page.goto("/#/finance/2421");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Accountant",
  );
});
