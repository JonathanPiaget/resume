import { defineConfig } from "@playwright/test";

const port = 4323;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    reducedMotion: "reduce",
  },
  // Serves dist/: run `pnpm build` first.
  webServer: {
    // --ignore-lock keeps astro in the foreground when a coding agent runs the tests.
    command: `pnpm preview --port ${port} --ignore-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
});
