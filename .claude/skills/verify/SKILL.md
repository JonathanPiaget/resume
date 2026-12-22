---
name: verify
description: Check how the site prints (page count, blank pages, blocks cut between pages). Use after any change to layout, spacing, print classes or resume content.
---

# Verify the printed pages

The resume doubles as a PDF, and only Chromium can print to PDF headlessly, so the check runs there.

## Recipe

Run from the repo root. `$OUT` is a scratch directory outside the repo.

1. `pnpm build`
2. Start a preview in the background: `pnpm preview --port 4323 --ignore-lock`. Restart it after every rebuild: a preview started before the build stops answering the browser.
3. `node .claude/skills/verify/print-pdf.mjs "$OUT" A4`, then again with `Letter` into another directory.
4. Count pages and text per page; a page with 0 characters is blank:

   ```sh
   for f in "$OUT"/*.pdf; do
     n=$(pdfinfo "$f" | awk '/Pages/{print $2}')
     for i in $(seq 1 "$n"); do
       echo "$f p$i: $(pdftotext -f "$i" -l "$i" "$f" - | tr -d '[:space:]' | wc -c)"
     done
   done
   ```

5. Render the pages and read them: `pdftoppm -r 110 -png "$OUT/fr.pdf" "$OUT/fr"`. Look at the bottom of each page and the top of the next for a cut block or a heading left alone.
6. Stop the preview: `kill $(lsof -tiTCP:4323 -sTCP:LISTEN)`.

## Expected

- `en` and `fr`: 2 pages each, in A4 and in Letter.
- `amcis`, `privacy`, `privacy-fr`, `404`: 1 page each.

## Gotchas

- A `<style>` block in an `.astro` file is scoped to that file's own elements: print rules meant for every section go in `src/globals.css`.
- The resume's `@page` margin is in `src/components/BaseIndex.astro`. A margin forced from outside (the `margin` option of `page.pdf`, or anything but "Default" in Chrome's print dialog) replaces it and the resume spills onto a third page.
- French text is longer than English: a layout that fits in English can spill in French.
- Firefox and Safari are not covered: ask the user to print there by hand when it matters.
