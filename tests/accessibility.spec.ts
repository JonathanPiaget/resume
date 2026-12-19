import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const pages = [
  "/",
  "/fr/",
  "/amcis/",
  "/privacy/",
  "/fr/privacy/",
  "/missing-page",
];
const widths = [375, 1280];
const colorSchemes = ["light", "dark"] as const;
const colorThemes = ["blue", "orange", "red", "green", "cyber", "pink"];
const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violationsOf(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(wcagTags)
    .analyze();
  return violations.map(({ id, nodes }) => ({
    id,
    targets: nodes.map((node) => node.target.join(" ")),
  }));
}

for (const colorScheme of colorSchemes) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const path of pages) {
      for (const width of widths) {
        test(`${path} at ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(path);
          expect(await violationsOf(page)).toEqual([]);
        });
      }
    }

    for (const colorTheme of colorThemes) {
      test(`home in the ${colorTheme} theme`, async ({ page }) => {
        await page.addInitScript(
          (theme) => localStorage.setItem("data-theme", theme),
          colorTheme,
        );
        await page.goto("/");
        await expect(page.locator("body")).toHaveAttribute(
          "data-theme",
          colorTheme,
        );
        expect(await violationsOf(page)).toEqual([]);
      });
    }
  });
}
