// Usage: node .claude/skills/verify/print-pdf.mjs <out-dir> [A4|Letter] [base-url]
import { chromium } from "@playwright/test";

const [out, format = "A4", base = "http://localhost:4323"] =
  process.argv.slice(2);
if (!out)
  throw new Error("Usage: print-pdf.mjs <out-dir> [A4|Letter] [base-url]");

const resumePages = { en: "/", fr: "/fr/" };
const otherPages = {
  amcis: "/amcis/",
  privacy: "/privacy/",
  "privacy-fr": "/fr/privacy/",
  404: "/404.html",
};
// The resume sets its own @page margin, which a margin passed here would replace.
// The other pages set none and get about what Chrome's print dialog adds by default.
const margin = { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" };

const browser = await chromium.launch();
const context = await browser.newContext();
// The deferred analytics script can hang and block the load event.
await context.route(
  (url) => url.hostname !== "localhost",
  (route) => route.abort(),
);
for (const [name, path] of Object.entries({ ...resumePages, ...otherPages })) {
  const page = await context.newPage();
  await page.goto(base + path);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: `${out}/${name}.pdf`,
    format,
    margin: name in resumePages ? undefined : margin,
    printBackground: true,
  });
  await page.close();
}
await browser.close();
