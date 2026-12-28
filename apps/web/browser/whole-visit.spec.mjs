import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("one visit on a phone goes from Compare to a downloaded plan", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  const menu = page.getByRole("navigation", { name: "Main navigation" });
  const goTo = (name) => menu.getByRole("link", { name, exact: true }).tap();
  const heading = (name) => page.getByRole("heading", { name });
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      page.url(),
    ).toBe(390);

  await page.goto("/");
  await page.getByRole("combobox", { name: "Change blue job" }).fill("nurse");
  await page.getByRole("option").first().tap();
  await page.locator(".glass-row label", { hasText: "Pay" }).tap();
  const shown = page.getByRole("region", { name: "What the figures show" });
  await expect(shown).toContainText(/Middle pay is £[\d,]+ higher for/);
  await expect(shown).toContainText("ONS, 2025, provisional.");
  await fits();

  await goTo("Jobs");
  await expect(heading("All 412 jobs")).toBeVisible();
  await fits();
  await page
    .getByRole("link", { name: "Cyber security", exact: false })
    .first()
    .tap();
  await expect(heading("UK demand")).toBeVisible();
  await expect(page.getByText("Statistics for this role")).toBeVisible();
  await fits();

  await goTo("Quiz");
  for (let i = 1; i <= 8; i += 1) {
    await expect(page.getByText(`Question ${i} of 8.`)).toBeVisible();
    await fits();
    await page.locator(".opts button").first().press("Enter");
  }
  await expect(heading("These two fit you best")).toBeVisible();
  for (let i = 0; i < 3; i += 1)
    await page
      .getByRole("button", { name: /^Choose / })
      .first()
      .tap();
  const choice = await page.locator(".ranked-choices b").nth(1).textContent();
  await fits();
  await page.getByRole("button", { name: "Build my pathway" }).tap();
  await expect(heading(choice)).toBeVisible();
  await expect(heading("Study and training routes")).toBeVisible();
  await fits();

  const planPages = page.getByRole("navigation", { name: "Plan navigation" });
  await planPages.getByRole("link", { name: "Opportunities" }).tap();
  await expect(heading("Learning and work experience")).toBeVisible();
  const save = page.getByRole("button", { name: /^Save / }).first();
  const opportunity = (await save.getAttribute("aria-label")).slice(5);
  await save.tap();
  await fits();

  await goTo("Chatbot");
  await page.locator(".guide-suggestions button").first().tap();
  await expect(page.locator(".guide-answer").first()).toBeVisible();
  await fits();

  await goTo("My plan");
  await expect(heading(choice)).toBeVisible();
  const step = page.locator(".steps label").first();
  await step.tap();
  await expect(step.getByRole("checkbox")).toBeChecked();
  await page
    .getByRole("textbox", { name: "Your notes" })
    .fill("I like finding out how things work");
  await fits();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download plan" }).tap();
  const plan = await readFile(await (await download).path(), "utf8");
  for (const words of [
    choice,
    opportunity,
    "Completed",
    "I like finding out how things work",
    "Growth against the typical job",
    "Provisional; may be revised.",
  ])
    expect(plan).toContain(words);

  await page.getByRole("link", { name: "See the evidence" }).tap();
  await expect(heading("Where the numbers come from")).toBeVisible();
  await fits();
  expect(problems).toEqual([]);
});
