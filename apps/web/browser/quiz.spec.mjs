import { expect, test } from "@playwright/test";

const allAnswers = {
  curiosity: 0,
  challenge: 0,
  impact: 2,
  team: 1,
  environment: 0,
  learn: 1,
  uncertainty: 0,
  industry: 0,
};
const finished = { answers: allAnswers, step: 8, completed: true };

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

async function open(page, address, plan) {
  await page.goto("/#/evidence");
  if (plan) {
    await page.evaluate(
      (saved) => localStorage.setItem("avenir.v1", JSON.stringify(saved)),
      plan,
    );
    await page.reload();
  }
  await page.goto(`/#/${address}`);
}
const saved = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("avenir.v1")));
const answers = (page) => page.locator(".opts");
const glass = (page) => page.getByRole("radiogroup", { name: "Question" });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const names = (page) => page.locator(".job-names p");

async function closestByApi(page, tags, weights) {
  const response = await page.request.post("/api/matches", {
    data: { tags, weights },
  });
  const { data } = await response.json();
  return data.results.map((job) => job.title);
}

test("the quiz works by mouse, shows the app's own closest two and ends at the result", async ({
  page,
}) => {
  await open(page, "quiz");
  await expect(page.locator("main h1")).toBeFocused();
  await expect(names(page)).toHaveCount(0);
  await expect(button(page, "Continue")).toBeDisabled();
  await page.getByText("Work out how something works").click();
  const expected = await closestByApi(
    page,
    ["computers_coding", "engineering_making", "security_puzzles"],
    { pay: 30, interest: 45, need: 25 },
  );
  await expect(names(page)).toHaveText(expected.slice(0, 2));
  await expect(page.getByText("Question 1 of 8.")).toBeVisible();

  await button(page, "Continue").click();
  await expect(page.locator("main h1")).toBeFocused();
  for (let i = 1; i < 8; i += 1) {
    await expect(page.getByText(`Question ${i + 1} of 8.`)).toBeVisible();
    await answers(page).locator("label").first().click();
    await button(page, i < 7 ? "Continue" : "Finish quiz").click();
  }
  await expect(page).toHaveURL(/#\/matches$/);
  await expect(
    page.getByRole("heading", { name: "These two fit you best" }),
  ).toBeVisible();
});

test("the quiz works from the keyboard", async ({ page }) => {
  await open(page, "quiz");
  await expect(page.locator("main h1")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(answers(page).getByRole("radio").nth(1)).toBeChecked();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(answers(page).getByRole("radio").nth(3)).toBeChecked();
  expect((await saved(page)).answers).toEqual({ curiosity: 3 });
  await page.keyboard.press("Tab");
  await expect(button(page, "Continue")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main h1")).toBeFocused();
  expect((await saved(page)).step).toBe(1);
});

test("the glass goes back by hand and by arrow keys, and an answer can change", async ({
  page,
}) => {
  await open(page, "quiz", {
    answers: { curiosity: 0, challenge: 2, impact: 2 },
    step: 3,
  });
  await expect(page.getByText("Question 4 of 8.")).toBeVisible();
  await expect(page.locator(".glass-picture canvas")).toHaveCount(3);

  const pane = await page.locator(".glass-pane").boundingBox();
  const first = await glass(page).locator("label").first().boundingBox();
  const y = pane.y + pane.height / 2;
  await page.mouse.move(pane.x + pane.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2, y, { steps: 12 });
  await expect(page.getByText("Question 1 of 8.")).toBeVisible();
  expect((await saved(page)).step).toBe(3);
  await page.mouse.up();
  await expect.poll(async () => (await saved(page)).step).toBe(0);
  await expect(answers(page).getByRole("radio").first()).toBeChecked();
  await page.getByText("Spot a pattern others missed").click();
  expect((await saved(page)).answers.curiosity).toBe(3);

  await glass(page).getByRole("radio", { name: "1" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Question 3 of 8.")).toBeVisible();
  await expect(glass(page).getByRole("radio", { name: "3" })).toBeFocused();
  await button(page, "Previous question").click();
  await expect(page.getByText("Question 2 of 8.")).toBeVisible();
  await expect(glass(page).getByRole("radio", { name: "2" })).toBeChecked();
});

test("a question skipped with the glass is asked before the quiz can end", async ({
  page,
}) => {
  const { team, ...rest } = allAnswers;
  await open(page, "quiz", { answers: rest, step: 7 });
  await button(page, "Answer question 4").click();
  await expect(page.getByText("Question 4 of 8.")).toBeVisible();
  await answers(page).getByRole("radio").nth(team).check({ force: true });
  await glass(page).locator("label").last().click();
  await button(page, "Finish quiz").click();
  await expect(page).toHaveURL(/#\/matches$/);
});

test("a reload in the middle keeps the answers and the place", async ({
  page,
}) => {
  await open(page, "quiz");
  await answers(page).locator("label").nth(2).click();
  await button(page, "Continue").click();
  await expect(page.getByText("Question 2 of 8.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Question 2 of 8.")).toBeVisible();
  await expect(names(page)).toHaveCount(2);
  await button(page, "Previous question").click();
  await expect(answers(page).getByRole("radio").nth(2)).toBeChecked();
});

test("the quiz goes on when the closest jobs cannot load", async ({ page }) => {
  await page.route("**/api/matches", (route) => route.abort());
  await open(page, "quiz");
  const asked = page.waitForRequest("**/api/matches");
  await answers(page).locator("label").first().click();
  await asked;
  await expect(page.getByText("This is you.")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(button(page, "Continue")).toBeEnabled();
});

for (const width of [320, 390, 820])
  test(`the last question and the result do not scroll sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const address of ["quiz", "matches"]) {
      await open(page, address, {
        ...finished,
        step: address === "quiz" ? 7 : 8,
        selected: ["2134", "2422", "2433"],
      });
      await expect(names(page)).toHaveCount(2);
      if (address === "matches")
        await page.locator(".glass-row label").last().click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  });

test("three jobs can be chosen, put in order, removed and built into a pathway", async ({
  page,
}) => {
  await open(page, "matches", finished);
  await expect(names(page)).toHaveCount(2);
  await expect(names(page)).toHaveText(
    await page.locator(".fits h2").allTextContents(),
  );
  await expect(button(page, "Build my pathway")).toBeDisabled();
  for (let i = 0; i < 3; i += 1)
    await page
      .getByRole("button", { name: /^Choose / })
      .last()
      .click();
  const chosen = (await saved(page)).selected;
  expect(chosen).toHaveLength(3);
  const list = page.locator(".ranked-choices li");
  const titles = await list.locator("b:nth-of-type(2)").allTextContents();
  await expect(names(page)).toHaveText(titles.slice(0, 2));

  // A fourth is refused with a reason.
  await page
    .getByRole("button", { name: /^Choose / })
    .first()
    .click();
  await expect(page.locator(".toast")).toContainText("choices are full");
  expect((await saved(page)).selected).toEqual(chosen);

  const up = page.getByRole("button", { name: `Move ${titles[2]} up` });
  await up.focus();
  await page.keyboard.press("Enter");
  await expect(up).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(up).toBeFocused();
  await expect(up).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: `Move ${titles[0]} down` }).click();
  expect((await saved(page)).selected).toEqual([
    chosen[2],
    chosen[1],
    chosen[0],
  ]);
  await expect(names(page)).toHaveText([titles[2], titles[1]]);

  await page
    .getByRole("button", { name: `Remove ${titles[1]} from your choices` })
    .click();
  await expect(page.getByText("Choose 1 more job to continue.")).toBeVisible();
  await page.getByRole("button", { name: `Choose ${titles[1]}` }).click();
  await button(page, "Build my pathway").click();
  await expect(page).toHaveURL(/#\/path$/);
});

test("the weights change the order and can be reset", async ({ page }) => {
  await open(page, "matches", finished);
  const top = page.locator(".fits h2");
  await expect(top).toHaveCount(2);
  const before = await top.allTextContents();
  await page.getByRole("slider", { name: "Interest weight" }).fill("0");
  await page.getByRole("slider", { name: "Expected need weight" }).fill("0");
  const tags = [
    "computers_coding",
    "engineering_making",
    "security_puzzles",
    "maths",
    "design",
    "data",
    "fixing_hands_on",
  ];
  const byPay = await closestByApi(page, tags, {
    pay: 30,
    interest: 0,
    need: 0,
  });
  await expect(top).toHaveText(byPay.slice(0, 2));
  expect(byPay.slice(0, 2)).not.toEqual(before);
  await button(page, "Reset balance").click();
  await expect(top).toHaveText(before);
});

test("the crowds answer four questions and the pair goes to Compare", async ({
  page,
}) => {
  await open(page, "matches", finished);
  await expect(names(page)).toHaveCount(2);
  const source = page.locator(".result-more .src").first();
  await expect(source).toContainText("ONS, 2025, provisional.");
  await page.locator(".glass-row label").last().click();
  await expect(source).toContainText("ILO Working Paper 140, 2025, estimate.");
  await button(page, "Compare these two").click();
  await expect(page).toHaveURL(/#\/discover$/);
  expect((await saved(page)).compare).toHaveLength(2);
});

test("the reasons open in a dialog with sources and give the focus back", async ({
  page,
}) => {
  await open(page, "matches", finished);
  const why = page.getByRole("button", { name: /^Why this could fit/ }).first();
  await why.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Connected to your interest in");
  await expect(dialog).toContainText("ONS, 2025, provisional.");
  await expect(dialog).toContainText("Confidence: ");
  await expect(dialog.getByRole("link", { name: "ONS" }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(why).toBeFocused();
  await why.click();
  await button(dialog, "Add to my choices").click();
  await expect(dialog).toHaveCount(0);
  expect((await saved(page)).selected).toHaveLength(1);
});

test("the result says when it cannot load and tries again", async ({
  page,
}) => {
  await page.route(
    "**/api/matches",
    (route) => route.fulfill({ status: 503, json: { detail: "Not now." } }),
    { times: 1 },
  );
  await open(page, "matches", finished);
  await expect(page.getByRole("alert")).toContainText("Not now.");
  await button(page, "Try again").click();
  await expect(page.locator(".fits h2")).toHaveCount(2);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a new order that does not load says so beside the sliders", async ({
  page,
}) => {
  await open(page, "matches", finished);
  await expect(page.locator(".fits h2")).toHaveCount(2);
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    "**/api/matches",
    async (route) => {
      await held;
      await route.fulfill({ status: 503, json: { detail: "Not now." } });
    },
    { times: 1 },
  );
  const slider = page.getByRole("slider", { name: "Pay weight" });
  await slider.scrollIntoViewIfNeeded();
  await slider.press("ArrowRight");
  const follows = page.getByText(/The order above follows these three/);
  await expect(page.getByText("Updating the order above…")).toBeVisible();
  await expect(page.getByText(/^Updating the result…/)).toBeAttached();
  await expect(follows).toHaveCount(0);
  release();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Not now.");
  await expect(alert).toBeInViewport();
  await expect(
    page.getByText("The order above does not follow these yet."),
  ).toBeVisible();
  await expect(follows).toHaveCount(0);
  await button(alert, "Try again").click();
  await expect(follows).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("the crowds say when they show your own choices", async ({ page }) => {
  await open(page, "matches", finished);
  await expect(names(page)).toHaveCount(2);
  await expect(page.locator(".whose")).toHaveCount(0);
  await open(page, "matches", { ...finished, selected: ["2422", "2421"] });
  await expect(page.locator(".whose")).toHaveText("Your first two choices");
  await expect(names(page)).toHaveText([
    "Finance and investment analyst",
    /accountant/i,
  ]);
});

test("the reasons close when the page changes", async ({ page }) => {
  await open(page, "matches", finished);
  await page
    .getByRole("button", { name: /^Why this could fit/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => (location.hash = "#/jobs"));
  await expect(
    page.getByRole("heading", { name: "All 412 jobs" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the own quiz goes on where it was while the example is open", async ({
  page,
}) => {
  const own = { curiosity: 1, challenge: 2, impact: 0 };
  await open(page, "discover", { answers: own, step: 3 });
  await page.getByRole("button", { name: /Use Amira.s example/ }).click();
  await expect(page).toHaveURL(/#\/matches$/);
  await page.goto("/#/quiz");
  await expect(page.getByText("Question 4 of 8.")).toBeVisible();
  expect((await saved(page)).selected.length).toBeGreaterThan(0);
  await answers(page).getByRole("radio").nth(1).click();
  await expect(page.getByText("Question 4 of 8.")).toBeVisible();
  const plan = await saved(page);
  expect(plan.answers).toEqual({ ...own, team: 1 });
  expect(plan.selected).toEqual([]);
});

test("starting again clears the answers and keeps the choices", async ({
  page,
}) => {
  await open(page, "matches", { ...finished, selected: ["2134"] });
  await button(page, "Start again").click();
  await expect(page.getByText("Question 1 of 8.")).toBeVisible();
  const plan = await saved(page);
  expect(plan.answers).toEqual({});
  expect(plan.selected).toEqual(["2134"]);
});

test("the conversation leads from the empty result to a result", async ({
  page,
}) => {
  await open(page, "matches");
  await expect(
    page.getByRole("heading", { name: "No matches yet" }),
  ).toBeVisible();
  await button(page, "Answer in your own words").click();
  const box = page.getByRole("textbox", { name: "Your answer" });
  await expect(box).toBeFocused();
  await expect(button(page, "Send answer")).toBeDisabled();
  await button(page, "Solving a tricky problem").click();
  await button(page, "Working with numbers").click();
  await expect(box).toHaveValue(
    "Solving a tricky problem; Working with numbers",
  );
  await button(page, "Working with numbers").click();
  await expect(box).toHaveValue("Solving a tricky problem");
  await button(page, "Send answer").click();

  await expect(box).toBeFocused();
  await box.fill("Maths and computing");
  await box.press("Control+Enter");
  await expect(page.getByText("Question 3 of 4")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Question 3 of 4")).toBeVisible();
  await button(page, "Edit previous answer").click();
  await expect(box).toHaveValue("Maths and computing");
  await button(page, "Send answer").click();
  for (let i = 0; i < 2; i += 1) {
    await button(page, "I'm not sure yet").click();
    await button(page, "Send answer").click();
  }
  await page.route(
    "**/api/discovery",
    (route) => route.fulfill({ status: 503, json: { detail: "Not now." } }),
    { times: 1 },
  );
  await button(page, "Show careers").click();
  await expect(page.getByRole("alert")).toHaveText(
    "Not now. Your answers are saved here.",
  );
  await button(page, "Try again").click();
  await expect(page).toHaveURL(/#\/matches$/);
  await expect(page.getByText(/^Your answers connect with/)).toBeVisible();
  await button(page, "Edit your answers").click();
  await expect(page.getByText("Maths and computing")).toBeVisible();
});
