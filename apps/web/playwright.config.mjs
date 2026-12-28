import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// The browser journey runs against the production build, so fail early with a clear message on a clean checkout.
if (!existsSync(new URL("./dist/index.html", import.meta.url))) {
  throw new Error(
    "apps/web/dist is missing. Build the frontend first: npm --prefix apps/web run build",
  );
}

const baseURL = "http://127.0.0.1:4275";

export default defineConfig({
  testDir: "./browser",
  workers: 1,
  // GitHub's machines draw the crowds without a graphics card and can stall for seconds.
  expect: { timeout: 15_000 },
  use: { baseURL },
  webServer: {
    command: "node ../../scripts/run-app.mjs --production",
    url: `${baseURL}/health`,
    env: {
      AVENIR_PORT: "4275",
      LLM_BASE_URL: "",
      LLM_API_KEY: "",
      LLM_MODEL: "",
      ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "",
    },
  },
});
