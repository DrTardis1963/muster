// Writes the daily puzzles to src/assets/days/YYYY-MM.json, one file per month.
// Puzzles are made once and committed, so a later change to the generator can
// never change a day people have already played.
//
//   node tools/generate.js                 fill every month up to 24 months from day 1
//   node tools/generate.js --months 36     go further
//
// Months that already have a complete file are skipped.
const fs = require("fs");
const path = require("path");
const M = require("../src/assets/muster.js");

const site = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "site.json"), "utf8"));
const FIRST = site.first_day;                       // puzzle #1
const DIR = path.join(__dirname, "..", "src", "assets", "days");
const months = Number((process.argv.find((a, i) => process.argv[i - 1] === "--months")) || 24);

const DAY = 86400000;
const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

// Seed from the puzzle number only, so the same day always gets the same puzzle.
const seedFor = (n) => (Math.imul(n, 2654435761) ^ 0x5eed5eed) >>> 0;

fs.mkdirSync(DIR, { recursive: true });
const start = utc(FIRST);
const startDate = new Date(start);
for (let m = 0; m < months; m++) {
  const first = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + m, 1);
  const next = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + m + 1, 1);
  const name = iso(first).slice(0, 7);
  const file = path.join(DIR, name + ".json");
  const from = Math.max(first, start);
  const want = Math.round((next - from) / DAY);
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, "utf8")).length === want) continue;
  const days = [];
  const t = Date.now();
  for (let ms = from; ms < next; ms += DAY) {
    const n = Math.round((ms - start) / DAY) + 1;
    const p = M.generate(seedFor(n), new Date(ms).getUTCDay());
    days.push({ d: iso(ms), n, rows: p.rows, par: p.par, route: p.route });
  }
  fs.writeFileSync(file, "[\n" + days.map((d) => JSON.stringify(d)).join(",\n") + "\n]\n");
  console.log(`${name}: ${days.length} puzzles in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
