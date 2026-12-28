import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";

// No page shows the stage yet, so the test lays it over the built app by itself.
const bundle = await build({
  stdin: {
    contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import { jobFigures } from "./src/jobFigures";
      import Floor from "./src/stage/Floor";
      import GlassRow, { useCrowdPictures } from "./src/stage/GlassRow";
      import Source from "./src/stage/Source";
      import { questions } from "./src/stage/questions";
      import { useCatalogue } from "./src/useCatalogue";

      function Demo({ jobs }) {
        const [socs, setSocs] = useState(["2134", "2422"]);
        const [index, setIndex] = useState(0);
        window.setSocs = setSocs;
        const chosen = socs.map((soc) => jobs.find((job) => job.soc === soc));
        const two = chosen.map(jobFigures);
        const question = questions[index];
        const picture = useCrowdPictures(two);
        return <>
          <div style={{ height: 560 }}>
            <Floor topic={question.topic} two={two}><p className="note">{question.note(two)}</p></Floor>
          </div>
          <GlassRow label="What the crowds show" choices={questions.map((q) => q.word)}
            index={index} picture={picture} onChoose={setIndex} />
          <Source line={question.source(chosen)} />
        </>;
      }
      function Loader() {
        const { jobs } = useCatalogue();
        return jobs && <Demo jobs={jobs} />;
      }
      document.body.innerHTML = "<main></main>";
      createRoot(document.querySelector("main")).render(<Loader />);`,
    resolveDir: fileURLToPath(new URL("..", import.meta.url)),
    loader: "tsx",
  },
  bundle: true,
  write: false,
  outdir: "out",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});
const textOf = (end) =>
  bundle.outputFiles.find((file) => file.path.endsWith(end)).text;

async function openStage(page) {
  await page.goto("/");
  await page.addStyleTag({ content: textOf(".css") });
  await page.addScriptTag({ content: textOf(".js") });
  await expect(page.getByRole("radio")).toHaveCount(4);
}

const labels = (page) => page.locator(".stage-labels");

test("the questions work from the keyboard and each names its source, year and status", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStage(page);
  const source = page.locator(".src");
  await expect(source).toContainText("ONS, 2025, provisional.");
  await page.getByRole("radio", { name: "People" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Pay" })).toBeChecked();
  await expect(labels(page)).toContainText("£56,914");
  await page.keyboard.press("ArrowRight");
  await expect(source).toContainText("ONS, 2022 to 2025, provisional.");
  await page.keyboard.press("ArrowRight");
  await expect(source).toContainText("ILO Working Paper 140, 2025, estimate.");
});

test("jobs without a crowd or with an old count say so", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStage(page);
  await page.evaluate(() => window.setSocs(["1112", "1225"]));
  await expect(labels(page)).toContainText("Crowd size not published");
  await expect(page.locator(".note")).toContainText("no crowd is shown");
  await expect(page.getByRole("img")).toHaveAttribute(
    "aria-label",
    /people in the job in 2012/,
  );
  await expect(page.locator(".src")).toContainText("ONS, 2012, last available");
});

test("with forced colours the chosen button has a visible border", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await openStage(page);
  const pane = page.locator(".glass-pane");
  await expect(pane).toHaveCSS("border-top-width", "3px");
  await expect(pane).toHaveCSS("border-top-style", "solid");
  const colour = await pane.evaluate(
    (element) => getComputedStyle(element).borderTopColor,
  );
  const behind = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(colour).not.toBe(behind);
});

test("crowds of unpublished size keep their words apart at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await openStage(page);
  await page.evaluate(() => window.setSocs(["1161", "2252"]));
  const words = labels(page).locator("span");
  await expect(words).toHaveCount(2);
  const [first, second] = [
    await words.nth(0).boundingBox(),
    await words.nth(1).boundingBox(),
  ];
  expect(first.x).toBeGreaterThanOrEqual(4);
  expect(second.x - first.x - first.width).toBeGreaterThanOrEqual(8);
  expect(second.x + second.width).toBeLessThanOrEqual(316);
});

for (const width of [320, 390, 820, 1440])
  test(`pay labels stay on a floor without side space at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openStage(page);
    await page.locator("label", { hasText: "Pay" }).click();
    for (const socs of [
      ["1111", "1112"],
      ["2134", "2422"],
      ["1111", "9221"],
      ["5443", "5413"],
    ]) {
      await page.evaluate((next) => window.setSocs(next), socs);
      await page.waitForTimeout(100);
      const [floor, ...boxes] = await page.evaluate(() =>
        [
          document.querySelector(".stage-floor"),
          ...document.querySelectorAll(".stage-labels span, .stage-labels b"),
        ].map((element) => {
          const { left, right } = element.getBoundingClientRect();
          return { left, right, text: element.textContent };
        }),
      );
      expect(boxes.length).toBeGreaterThan(3);
      for (const { left, right, text } of boxes) {
        expect(left, text).toBeGreaterThanOrEqual(floor.left);
        expect(right, text).toBeLessThanOrEqual(floor.right);
      }
    }
  });
