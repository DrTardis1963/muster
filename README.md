# Muster

A daily sheepdog puzzle, funded by AdSense. One paddock a day, the same for everyone
(Sydney date). Pen every sheep in the yard in as few barks as possible.
Live address (once DNS is set): https://muster.primemoverindustries.com

Static site, same stack as AusCalc: no server, no database, no npm packages. Node makes and
checks the puzzles, Python builds the pages, GitHub Pages hosts it.

## Run it

```bash
node tests/check.js     # rule checks, replays every stored par route, re-solves every puzzle to prove par (about 20 s)
py build.py             # src/ -> dist/
py -m http.server 8065 --directory dist
```

## The rules (one copy)

`src/assets/muster.js` holds the rules, the solver and the generator, and is loaded by the
browser, `tools/generate.js` and `tests/check.js` alike. A bark: every sheep the dog can see in
a straight line (rocks block the view) runs directly away, farthest first, until the next cell
is the fence, a rock or a sheep. A sheep that steps onto a yard cell is penned and leaves.

## Puzzles

- Made ahead by `node tools/generate.js` into `src/assets/days/YYYY-MM.json` and committed, so a
  generator change can never alter a day already played. Months already complete are skipped.
- Puzzle #1 is `first_day` in `site.json` (2026-11-01). The seed is the puzzle number.
- Difficulty by weekday (`SPECS` in muster.js): Monday 6x6 par 3-4 up to Sunday 7x7 par 7-9.
- Stored through 2028-10. `tests/check.js` warns when fewer than 60 days are left; then run
  `node tools/generate.js --months 36` (about 15 s a month) and commit the new files.

## Layout

- `site.json`: name, address, contact, first day, AdSense switch.
- `src/assets/app.js`: the game page, saved results (localStorage key `muster.v1`), stats,
  share text, archive calendar, and the rule diagrams (`<div class="demo" data-rows="...">`,
  drawn with the real rules, so pictures can't disagree with the game).
- `src/pages/*.html`: one file per page, JSON header comment for title and description.
  `{{ad}}` marks an ad spot; keep them away from the board.
- `build.py`: writes `dist/` plus `sitemap.xml`, `robots.txt`, `ads.txt`, `CNAME`.
- `.github/workflows/deploy.yml`: on push to `main`, checks, builds and deploys to Pages.

## Going live

1. Create the GitHub repo and push.
2. DNS at Namecheap (primemoverindustries.com): CNAME `muster` -> `drtardis1963.github.io`.
3. Repo Settings -> Pages -> Source: GitHub Actions. Custom domain `muster.primemoverindustries.com`,
   tick Enforce HTTPS.
4. Google Search Console: add the subdomain, submit `/sitemap.xml`.

## AdSense

Same publisher as AusCalc (pub-3886111503622765); approval of the root domain covers subdomains.
See AusCalc's README for the root `ads.txt` and consent-message steps. Then set
`"enabled": true` in `site.json` and push.
