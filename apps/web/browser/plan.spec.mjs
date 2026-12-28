import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const plan = {
  completed: false,
  selected: ["2134", "2422"],
  saved: ["ncsc-cyber-skills"],
  checked: ["2134-0"],
  routes: {},
  notes: { 2134: "Ask my aunt about her job" },
  nation: "Scotland",
  location: "Glasgow",
};
const open = async (page, address, saved = plan) => {
  await page.goto("/");
  await page.evaluate(
    (value) => localStorage.setItem("avenir.v1", JSON.stringify(value)),
    saved,
  );
  await page.goto("about:blank");
  await page.goto(`/#/${address}`);
};
const stored = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("avenir.v1")));
const steps = (page) =>
  page.locator(".plan-steps").getByRole("checkbox", { disabled: false });

/** How far down the floor the lowest dark pixel stands, from 0 at the top to 1, and the crowd's colour. */
async function look(page) {
  const shot = await page.locator(".stage-slot").screenshot();
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const { width, height } = image;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height).data;
    let dark = null;
    const seen = { orange: 0, blue: 0 };
    for (let i = 0; i < pixels.length; i += 4) {
      const [red, green, blue] = pixels.subarray(i, i + 3);
      if (Math.max(red, green, blue) < 50)
        dark = Math.floor(i / 4 / width) / height;
      if (red - blue > 100) seen.orange += 1;
      if (blue - red > 80) seen.blue += 1;
    }
    return { dark, crowd: seen.orange > seen.blue ? "orange" : "blue" };
  }, shot.toString("base64"));
}
const darkPiece = async (page) => (await look(page)).dark;

test.describe("my plan", () => {
  test.use({ reducedMotion: "reduce" });

  test("each tick moves the dark piece closer and survives a reload", async ({
    page,
  }) => {
    await open(page, "overview", { ...plan, checked: [] });
    await expect(page.getByText("0 of 3 done")).toBeVisible();
    await expect.poll(() => darkPiece(page)).toBeGreaterThan(0.8);
    let before = await darkPiece(page);
    for (const [i, count] of ["1 of 3", "2 of 3", "3 of 3"].entries()) {
      await steps(page).nth(i).focus();
      await page.keyboard.press("Space");
      await expect(
        page.getByRole("img", { name: `${count} steps done` }),
      ).toBeVisible();
      await expect.poll(() => darkPiece(page)).toBeLessThan(before - 0.05);
      before = await darkPiece(page);
    }
    expect((await stored(page)).checked).toEqual([
      "2134-0",
      "2134-1",
      "2134-2",
    ]);
    await page.reload();
    await expect(page.getByText("3 of 3 done")).toBeVisible();
    await expect.poll(() => darkPiece(page)).toBeCloseTo(before, 2);
    await steps(page).nth(1).uncheck();
    expect((await stored(page)).checked).toEqual(["2134-0", "2134-2"]);
  });

  test("notes are kept and stand in the download", async ({ page }) => {
    await open(page, "overview");
    const note = page.getByRole("textbox", { name: "Your notes" });
    await expect(note).toHaveValue("Ask my aunt about her job");
    await note.fill("Do I like <b>testing</b>?");
    await page.reload();
    await expect(note).toHaveValue("Do I like <b>testing</b>?");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download plan" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("my-avenir-plan.html");
    const html = await readFile(await file.path(), "utf8");
    expect(html).toContain("Do I like &lt;b&gt;testing&lt;/b&gt;?");
    expect(html).toContain("Finance and investment analyst");
    expect(html).toContain("NCSC Cyber Skills");
  });

  test("clearing asks first, then leaves an empty plan", async ({ page }) => {
    await open(page, "overview");
    const clear = page.getByRole("button", { name: "Clear saved plan" });
    await clear.click();
    await expect(page.getByRole("button", { name: "Keep plan" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect((await stored(page)).selected).toEqual(plan.selected);
    await clear.click();
    await page.getByRole("button", { name: "Clear this plan" }).click();
    expect(await stored(page)).toMatchObject({
      selected: [],
      checked: [],
      saved: [],
      notes: {},
    });
    await page.goto("/#/overview");
    await expect(
      page.getByRole("heading", { name: "No plan yet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See all jobs" }),
    ).toHaveAttribute("href", "#/jobs");
  });

  test("the example has its own ticks and notes, and the own plan comes back", async ({
    page,
  }) => {
    await open(page, "discover");
    await page
      .getByRole("button", { name: /Use Amira.s example profile/ })
      .click();
    const example = page.locator(".guided-example");
    await example.getByRole("button", { name: "Your plan" }).click();
    await expect(page.getByText("0 of 3 done")).toBeVisible();
    await steps(page).first().check();
    await page.getByRole("textbox", { name: "Your notes" }).fill("Sample");
    await example.getByRole("button", { name: "Back to my own plan" }).click();
    await expect(example).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Software developer" }),
    ).toBeVisible();
    await expect(page.getByText("1 of 3 done")).toBeVisible();
    expect(await stored(page)).toMatchObject(plan);
  });

  test("a job on the blue side of Compare is blue here too", async ({
    page,
  }) => {
    await open(page, "overview", { ...plan, selected: ["2422"] });
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Finance and investment analyst",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("You have not chosen another job"),
    ).toBeVisible();
    await expect.poll(async () => (await look(page)).crowd).toBe("blue");
    await open(page, "overview", { ...plan, compare: ["2422", "2134"] });
    await expect.poll(async () => (await look(page)).crowd).toBe("blue");
    await open(page, "overview", { ...plan, compare: ["2134", "2422"] });
    await expect.poll(async () => (await look(page)).crowd).toBe("orange");
  });

  test("every job with a guide has a plan that fits a small phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/");
    const socs = await page.evaluate(async () =>
      (await (await fetch("/api/bootstrap")).json()).data.careers.map(
        (career) => career.soc,
      ),
    );
    for (const soc of socs) {
      await open(page, "overview", { ...plan, selected: [soc] });
      await expect(steps(page)).toHaveCount(3);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        soc,
      ).toBe(320);
    }
  });

  test("an old or damaged saved plan still opens", async ({ page }) => {
    await open(page, "overview", {
      selected: ["2134", "bad", 7],
      checked: ["2134-1", "2134-9", null],
      saved: ["gone-from-the-list", "ncsc-cyber-skills"],
      notes: { 2134: "Old note", x: 1 },
      weights: { pay: "a lot" },
    });
    await expect(page.getByText("1 of 3 done")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your notes" })).toHaveValue(
      "Old note",
    );
    await expect(
      page.getByRole("button", { name: /^Remove saved/ }),
    ).toHaveCount(1);
  });
});

test("opportunities are saved, filtered and removed from the plan", async ({
  page,
}) => {
  await open(page, "opportunities", { ...plan, saved: [] });
  const count = page.getByText(/^\d+ links?$/);
  await expect(count).toBeVisible();
  const nearby = parseInt(await count.textContent(), 10);
  await page
    .getByRole("combobox", { name: "Opportunity location" })
    .selectOption("all");
  expect(parseInt(await count.textContent(), 10)).toBeGreaterThan(nearby);
  await page.getByRole("button", { name: "Programmes" }).click();
  const save = page.getByRole("button", {
    name: "Save Springpod virtual work experience",
  });
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("checkbox", { name: "Saved only (1)" }).check();
  await expect(count).toHaveText("1 link");
  await page.getByRole("button", { name: "Events" }).click();
  await expect(count).toHaveText("0 links");
  await page.getByRole("button", { name: "Show all opportunities" }).click();
  await expect(count).not.toHaveText("0 links");

  await page
    .getByRole("navigation", { name: "Plan navigation" })
    .getByRole("link", { name: "My plan" })
    .click();
  await page
    .getByRole("button", {
      name: "Remove saved Springpod virtual work experience",
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Saved opportunities" }),
  ).toHaveCount(0);
  expect((await stored(page)).saved).toEqual([]);
});

test("the pathway changes route, keeps it and opens every tab", async ({
  page,
}) => {
  await open(page, "path");
  await expect(page.getByText("Final year")).toBeVisible();
  await page.getByRole("button", { name: "Earn and learn" }).click();
  await expect(page.getByText("Learn on the job")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /official Scotland/ }),
  ).toHaveAttribute("href", "https://www.apprenticeships.scot/");
  await page.getByText("Make a first connection").click();
  await expect(page.getByText("Questions worth asking")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Earn and learn" }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const [tab, seen] of [
    ["Skills to build", "Human skills"],
    ["Universities and study", "Search UCAS"],
    ["Pay and employment", "AI exposure (research estimate)"],
  ]) {
    await page.getByRole("button", { name: tab }).click();
    await expect(page.getByText(seen)).toBeVisible();
  }
});

test("the pathway still shows a route when the detailed plan does not load", async ({
  page,
}) => {
  await page.route("**/api/path/**", (route) => route.abort());
  await open(page, "path");
  await expect(
    page.getByText("The detailed plan is unavailable."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Explore study routes" }).click();
  await expect(
    page.getByRole("heading", { name: "Course examples" }),
  ).toBeVisible();
});

test("the evidence chart works from the keyboard and has a table", async ({
  page,
}) => {
  await open(page, "evidence");
  const chart = page.getByRole("group", { name: /arrow keys/ });
  const key = page.locator(".pay-key");
  await expect(key).toContainText("2025");
  await expect(key).toContainText("£56,914");
  await chart.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(key).toContainText("2024");
  await page.getByRole("button", { name: "People" }).click();
  await expect(key).toContainText("324,000");
  await expect(page.getByText(/jobs people hold, not vacancies/)).toBeVisible();
  await page.getByText("Read the chart as a table").click();
  await expect(page.getByRole("row")).toHaveCount(20);
});

test("the historical test changes window and says what cannot be compared", async ({
  page,
}) => {
  await open(page, "evidence");
  const change = page.getByText(/shows pay only/);
  const windows = page.getByRole("combobox", {
    name: "Historical test window",
  });
  await expect(windows.locator(":checked")).toHaveText("2015 to 2020");
  await expect(change).toHaveCount(0);
  await windows.selectOption({ index: 3 });
  await expect(change).toBeVisible();
  await page.getByText("Read the method and limitations").click();
  await expect(page.getByText(/Windows overlap/)).toBeVisible();
  await page.getByText("Which historical disruption checks").click();
  await expect(
    page.getByText(/Failed the placebo threshold/).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Annual Survey of Hours/ }),
  ).toHaveAttribute("href", /ons\.gov\.uk/);
});
