// Rule checks and puzzle checks. Run: node tests/check.js
// 1. Hand-worked barks (including every diagram on the written pages).
// 2. Every stored puzzle: dates and numbers run without gaps, the par route
//    replays to an empty paddock in exactly par barks.
// 3. Every stored puzzle: par really is the minimum (no shorter route exists).
const fs = require("fs");
const path = require("path");
const M = require("../src/assets/muster.js");

let failed = 0, passed = 0;
function check(name, ok, detail) {
  if (ok) passed++;
  else { failed++; console.log("FAIL " + name + (detail ? ": " + detail : "")); }
}

// Bark from a picture: 'D' marks the dog. Returns the rows after the bark.
function after(rows) {
  let dog = -1;
  rows.forEach((r, y) => { const x = r.indexOf("D"); if (x >= 0) dog = y * r.length + x; });
  const b = M.parse(rows.map((r) => r.replace("D", ".")));
  const res = M.bark(b, b.sheep, dog);
  return { rows: M.format(b, res.sheep, dog), moves: res.moves };
}
function same(name, rows, want) {
  const got = after(rows).rows;
  check(name, got.join("/") === want.join("/"), "\n got  " + got.join("/") + "\n want " + want.join("/"));
}

// --- rules ---
same("runs to fence; diagonal ignored", [".....", "..S..", ".SD..", ".....", "....S"],
  ["..S..", ".....", "S.D..", ".....", "....S"]);
same("rock stops and hides", ["S....", "#....", "D.S.#", ".....", "....."],
  ["S....", "#....", "D..S#", ".....", "....."]);
same("line moves nose to tail", [".....", "DS.S.", ".....", ".....", "....."],
  [".....", "D..SS", ".....", ".....", "....."]);
same("yard pens at once", [".....", "D.SY.", ".....", ".....", "....."],
  [".....", "D..Y.", ".....", ".....", "....."]);
same("tips: lands under yard", ["....Y", ".....", ".....", "D.S..", "....."],
  ["....Y", ".....", ".....", "D...S", "....."]);
same("tips: rock shields", [".S...", ".#...", ".D.S.", ".....", "....."],
  [".S...", ".#...", ".D..S", ".....", "....."]);
same("already against a rock: stays", ["D.S#S"], ["D.S#S"]);
same("sheep next to dog runs", ["DS..."], ["D...S"]);
const yb = M.parse([".SY.S."]);
check("dog in yard pushes away", M.bark(yb, yb.sheep, 2).sheep.join() === "0,5");
check("penned flag", after([".....", "D.SY."]).moves[0].penned === true);
check("no move when nothing seen", after(["S#D.."]).moves.length === 0);
const lb = M.parse(["S.#", "..Y"]);
check("can't stand on rock", !M.canStand(lb, lb.sheep, 2));
check("can't stand on sheep", !M.canStand(lb, lb.sheep, 0));
check("can stand in yard", M.canStand(lb, lb.sheep, 5));
check("solver: one bark", (M.solve(M.parse([".S.Y"]), [1], 5) || {}).par === 1);
check("solver: no cell behind the sheep", M.solve(M.parse(["S.Y"]), [0], 5) === null);
check("solver: impossible", M.solve(M.parse(["S#Y"]), [0], 5) === null);

// --- stored puzzles ---
const dir = path.join(__dirname, "..", "src", "assets", "days");
const site = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "site.json"), "utf8"));
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const all = files.flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
check("first day", all.length && all[0].d === site.first_day && all[0].n === 1);
const DAY = 86400000, utc = (iso) => Date.parse(iso + "T00:00:00Z");
all.forEach((p, i) => {
  if (i) check("no gap at " + p.d, utc(p.d) - utc(all[i - 1].d) === DAY && p.n === all[i - 1].n + 1);
  const b = M.parse(p.rows);
  const spec = M.SPECS[new Date(utc(p.d)).getUTCDay()];
  check("size " + p.d, b.w === spec.size && b.sheep.length === spec.sheep);
  check("par in range " + p.d, p.par >= spec.par[0] && p.par <= spec.par[1]);
  check("route length " + p.d, p.route.length === p.par);
  let sheep = b.sheep;
  for (const dog of p.route) {
    if (!M.canStand(b, sheep, dog)) { check("route legal " + p.d, false); break; }
    sheep = M.bark(b, sheep, dog).sheep;
  }
  check("route pens all " + p.d, sheep.length === 0);
});

// All of them: about 20 s for two years.
const sample = all;
sample.forEach((p) => {
  const b = M.parse(p.rows);
  check("par is minimum " + p.d, M.solve(b, b.sheep, p.par - 1) === null);
});

const last = all.length ? all[all.length - 1].d : "none";
console.log(`${passed} passed, ${failed} failed. ${all.length} puzzles stored, last ${last}; ${sample.length} re-solved.`);
const ahead = (utc(last) - Date.now()) / DAY;
if (ahead < 60) console.log(`WARNING: only ${Math.floor(ahead)} days of puzzles left. Run: node tools/generate.js --months <more>`);
process.exit(failed ? 1 : 0);
