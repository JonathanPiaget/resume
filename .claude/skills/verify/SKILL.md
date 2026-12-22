---
name: verify
description: Check how the site prints (page count, blank pages, blocks cut between pages). Use after any change to layout, spacing, print classes or resume content.
---

# Verify the printed pages

The resume doubles as a PDF. Chromium is the reference check; Firefox and WebKit (Safari's engine) get a second pass, because they break pages differently.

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

## Firefox and WebKit

Run these after a change to the page structure or to the print break rules, with the preview from step 2 still up. Count and read the pages as in steps 4 and 5.

- Firefox, in a throwaway profile so the user's own Firefox is untouched:

  ```sh
  "/Applications/Firefox Developer Edition.app/Contents/MacOS/firefox" --headless --no-remote \
    --profile "$(mktemp -d)" --remote-debugging-port 9333 &
  sleep 8
  node .claude/skills/verify/firefox-print.mjs "$OUT/firefox" A4
  node .claude/skills/verify/firefox-print.mjs "$OUT/firefox-0" A4 0
  kill $(lsof -tiTCP:9333 -sTCP:LISTEN)
  ```

  Create the two directories first. The second run forces a 0 cm margin: without it Firefox lays the page out narrower, and each run has shown cuts the other did not.

- WebKit, macOS only, one page per call:

  ```sh
  swiftc -O .claude/skills/verify/webkit-print.swift -o "$OUT/webkit-print"
  "$OUT/webkit-print" http://localhost:4323/fr/ "$OUT/webkit-fr.pdf" A4
  ```

## Expected

- `en` and `fr`: 2 pages each, in A4 and in Letter.
- `amcis`, `privacy`, `privacy-fr`, `404`: 1 page each.
- In the three engines: no heading left alone at the bottom of a page, no line or list item cut between two pages. Where a section starts may differ from Chromium.

## Gotchas

- A `<style>` block in an `.astro` file is scoped to that file's own elements: print rules meant for every section go in `src/globals.css`.
- The resume's `@page` margin is in `src/components/BaseIndex.astro`. A margin forced from outside (the `margin` option of `page.pdf`, or anything but "Default" in Chrome's print dialog) replaces it and the resume spills onto a third page.
- French text is longer than English: a layout that fits in English can spill in French.
- Firefox and WebKit ignore `break-after: avoid`: a heading stays with its content only when both sit in one box with `break-inside: avoid` (every `section` has it in print).
- Firefox cuts through lines inside a grid: the print layout uses floated columns.
- The Firefox and WebKit scripts drive the engines, not the browsers' print dialogs: ask the user to print by hand in Firefox and Safari when it matters.
