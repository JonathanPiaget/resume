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

async function violationsOf(page: Page, selector = "body") {
  const { violations } = await new AxeBuilder({ page })
    .include(selector)
    .withTags(wcagTags)
    .analyze();
  return violations.map(({ id, nodes }) => ({
    id,
    targets: nodes.map((node) => node.target.join(" ")),
  }));
}

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.hostname !== "localhost",
    (route) => route.abort(),
  );
});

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
      test(`home and its command palette in the ${colorTheme} theme`, async ({
        page,
      }) => {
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

        await page.getByRole("button", { name: /command palette/i }).click();
        // axe cannot judge contrast while the palette fades in
        await expect(page.locator("#hotkeypad")).toHaveCSS("opacity", "1");
        expect(await violationsOf(page, "#hotkeypad")).toEqual([]);
      });
    }
  });
}

test("keyboard focus shows a ring on the home page", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator("a:focus")).not.toHaveCSS("outline-style", "none");
});

test("each shortcut key of the command palette fits in its box", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /command palette/i }).click();
  const overflowingKeys = await page
    .locator("#hotkeypad [data-hotkey] div span")
    .evaluateAll((keys) =>
      keys
        .filter((key) => key.scrollWidth > key.clientWidth)
        .map((key) => key.textContent),
    );
  expect(overflowingKeys).toEqual([]);
});

for (const width of widths) {
  test(`closing the command palette returns focus to its button at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const paletteButtons = await page
      .getByRole("button", { name: /command palette/i })
      .all();
    expect(paletteButtons).not.toHaveLength(0);
    for (const paletteButton of paletteButtons) {
      await paletteButton.click();
      await expect(page.getByRole("textbox")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(paletteButton).toBeFocused();
    }
  });
}

for (const [machine, modifierKey] of [
  ["Macintosh", "⌘"],
  ["Windows NT 10.0", "Ctrl"],
]) {
  test.describe(`on ${machine}`, () => {
    test.use({ userAgent: `Mozilla/5.0 (${machine})` });

    test(`the shortcuts name the ${modifierKey} key`, async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("#normal-footer kbd").first()).toHaveText(
        modifierKey,
      );
      await page.getByRole("button", { name: /command palette/i }).click();
      await expect(
        page.locator("#hotkeypad [data-hotkey] span").last(),
      ).toBeVisible();
      await expect(
        page.locator("#hotkeypad [data-hotkey] div span:first-child"),
      ).toHaveText(Array(5).fill(new RegExp(`^${modifierKey}$`, "i")));
    });
  });
}
