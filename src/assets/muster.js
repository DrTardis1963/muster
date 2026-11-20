/* Muster: the rules, the solver and the puzzle maker.
   One file shared by the browser (window.Muster) and Node (require), so the
   game, the generator and the tests can never disagree about the rules.

   Board: w x h cells, row-major index i = y * w + x.
   Cell kinds: 0 grass, 1 rock, 2 yard.
   Sheep: array of cell indices (never on rock or yard; a sheep that reaches
   the yard is penned and leaves the board).

   A bark: the dog stands on any cell that isn't a rock or a sheep. In each of
   the four directions, every sheep the dog can see (up to the first rock)
   bolts straight away from the dog, farthest sheep first, until the next cell
   is the fence (edge), a rock or another sheep. A sheep that steps into the
   yard is penned at once. */
(function (root) {
  "use strict";
  var GRASS = 0, ROCK = 1, YARD = 2;
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // Puzzle text form: rows of '.', '#', 'Y', 'S' (sheep on grass).
  function parse(rows) {
    var h = rows.length, w = rows[0].length, cells = [], sheep = [];
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var c = rows[y][x];
        cells.push(c === "#" ? ROCK : c === "Y" ? YARD : GRASS);
        if (c === "S") sheep.push(y * w + x);
      }
    }
    return { w: w, h: h, cells: cells, sheep: sheep };
  }

  function format(board, sheep, dog) {
    var rows = [];
    for (var y = 0; y < board.h; y++) {
      var r = "";
      for (var x = 0; x < board.w; x++) {
        var i = y * board.w + x;
        r += i === dog ? "D" : sheep.indexOf(i) >= 0 ? "S" : ".#Y"[board.cells[i]];
      }
      rows.push(r);
    }
    return rows;
  }

  function canStand(board, sheep, dog) {
    return dog >= 0 && dog < board.cells.length && board.cells[dog] !== ROCK && sheep.indexOf(dog) < 0;
  }

  // Returns {sheep: new sorted positions, moves: [{from, to, penned, dir}]}.
  // moves lists only sheep that actually moved.
  function bark(board, sheep, dog) {
    var w = board.w, h = board.h, cells = board.cells;
    var occ = {};
    sheep.forEach(function (s) { occ[s] = true; });
    var moves = [];
    var dx0 = dog % w, dy0 = (dog - dx0) / w;
    for (var d = 0; d < 4; d++) {
      var dx = DIRS[d][0], dy = DIRS[d][1];
      var seen = [], x = dx0 + dx, y = dy0 + dy;
      while (x >= 0 && x < w && y >= 0 && y < h && cells[y * w + x] !== ROCK) {
        if (occ[y * w + x]) seen.push(y * w + x);
        x += dx; y += dy;
      }
      for (var k = seen.length - 1; k >= 0; k--) {
        var s = seen[k], sx = s % w, sy = (s - sx) / w, penned = false;
        delete occ[s];
        while (true) {
          var nx = sx + dx, ny = sy + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) break;
          var n = ny * w + nx;
          if (cells[n] === ROCK || occ[n]) break;
          sx = nx; sy = ny;
          if (cells[n] === YARD) { penned = true; break; }
        }
        var to = sy * w + sx;
        if (!penned) occ[to] = true;
        if (to !== s) moves.push({ from: s, to: to, penned: penned, dir: d });
      }
    }
    var out = Object.keys(occ).map(Number).sort(function (a, b) { return a - b; });
    return { sheep: out, moves: moves };
  }

  // Breadth-first search for the fewest barks. Returns {par, route} or null
  // if no solution within maxDepth. Same rules as bark(), written for speed:
  // a state is the sorted sheep cells packed into one number (6 bits each).
  function solve(board, sheep, maxDepth) {
    var w = board.w, h = board.h, n = w * h, cells = board.cells;
    var occ = new Uint8Array(n), seen = [], buf = [];
    var pack = function (s) { var k = 0; for (var i = s.length - 1; i >= 0; i--) k = k * 64 + s[i] + 1; return k; };
    var start = sheep.slice().sort(function (a, b) { return a - b; });
    if (!start.length) return { par: 0, route: [] };
    var prev = new Map(), frontier = [start];
    prev.set(pack(start), -1);
    var fast = function (cur, dog) {          // returns new sorted sheep, or null if nobody moved
      for (var i = 0; i < cur.length; i++) occ[cur[i]] = 1;
      var x0 = dog % w, y0 = (dog - x0) / w, moved = false;
      for (var d = 0; d < 4; d++) {
        var dx = DIRS[d][0], dy = DIRS[d][1], x = x0 + dx, y = y0 + dy;
        seen.length = 0;
        while (x >= 0 && x < w && y >= 0 && y < h && cells[y * w + x] !== ROCK) {
          if (occ[y * w + x]) seen.push(y * w + x);
          x += dx; y += dy;
        }
        for (var k = seen.length - 1; k >= 0; k--) {
          var s = seen[k], sx = s % w, sy = (s - sx) / w, penned = false;
          occ[s] = 0;
          for (;;) {
            var nx = sx + dx, ny = sy + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) break;
            var c = ny * w + nx;
            if (cells[c] === ROCK || occ[c]) break;
            sx = nx; sy = ny;
            if (cells[c] === YARD) { penned = true; break; }
          }
          var to = sy * w + sx;
          if (!penned) occ[to] = 1;
          if (to !== s) moved = true;
        }
      }
      buf.length = 0;
      for (var j = 0; j < n; j++) if (occ[j]) { buf.push(j); occ[j] = 0; }
      return moved ? buf.slice() : null;
    };
    for (var depth = 1; depth <= maxDepth; depth++) {
      var next = [];
      for (var f = 0; f < frontier.length; f++) {
        var cur = frontier[f], ck = pack(cur);
        for (var dog = 0; dog < n; dog++) {
          if (cells[dog] === ROCK || cur.indexOf(dog) >= 0) continue;
          var r = fast(cur, dog);
          if (!r) continue;
          var nk = pack(r);
          if (prev.has(nk)) continue;
          prev.set(nk, ck * 64 + dog);
          if (!r.length) {
            var route = [], k = nk;
            while (prev.get(k) !== -1) { var v = prev.get(k); route.unshift(v % 64); k = Math.floor(v / 64); }
            return { par: depth, route: route };
          }
          next.push(r);
        }
      }
      if (!next.length) return null;
      frontier = next;
    }
    return null;
  }

  // Small deterministic PRNG (integer maths only, same on every engine).
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Difficulty by weekday (0 = Sunday), like newspaper crosswords: Monday is
  // gentlest, the weekend is hardest.
  var SPECS = {
    1: { size: 6, sheep: 3, rocks: [4, 6], yard: [2, 4], par: [3, 4] },
    2: { size: 6, sheep: 3, rocks: [4, 7], yard: [1, 3], par: [4, 5] },
    3: { size: 6, sheep: 3, rocks: [5, 7], yard: [1, 3], par: [5, 6] },
    4: { size: 6, sheep: 4, rocks: [5, 7], yard: [2, 3], par: [5, 6] },
    5: { size: 7, sheep: 4, rocks: [6, 9], yard: [1, 3], par: [6, 7] },
    6: { size: 7, sheep: 4, rocks: [6, 9], yard: [1, 2], par: [7, 8] },
    0: { size: 7, sheep: 4, rocks: [7, 10], yard: [1, 2], par: [7, 9] }
  };

  function pick(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  function makeBoard(r, spec) {
    var w = spec.size, h = spec.size, n = w * h, cells = [];
    for (var i = 0; i < n; i++) cells.push(GRASS);
    // Yard: a small connected patch grown from one cell.
    var yard = [Math.floor(r() * n)], want = pick(r, spec.yard[0], spec.yard[1]);
    cells[yard[0]] = YARD;
    for (var tries = 0; yard.length < want && tries < 50; tries++) {
      var c = yard[Math.floor(r() * yard.length)], d = DIRS[Math.floor(r() * 4)];
      var x = c % w + d[0], y = Math.floor(c / w) + d[1];
      if (x < 0 || x >= w || y < 0 || y >= h || cells[y * w + x] === YARD) continue;
      cells[y * w + x] = YARD; yard.push(y * w + x);
    }
    var free = function () {
      for (var t = 0; t < 200; t++) { var k = Math.floor(r() * n); if (cells[k] === GRASS) return k; }
      return -1;
    };
    var rocks = pick(r, spec.rocks[0], spec.rocks[1]);
    for (var k = 0; k < rocks; k++) { var f = free(); if (f >= 0) cells[f] = ROCK; }
    var board = { w: w, h: h, cells: cells }, sheep = [];
    while (sheep.length < spec.sheep) {
      var s = free();
      if (s >= 0 && sheep.indexOf(s) < 0) sheep.push(s);
    }
    sheep.sort(function (a, b) { return a - b; });
    return { board: board, sheep: sheep };
  }

  // The puzzle for a day: tries layouts from the day's seed until one has a
  // par inside the weekday's range.
  function generate(seed, weekday) {
    var spec = SPECS[weekday], r = rng(seed);
    for (var attempt = 1; attempt < 5000; attempt++) {
      var g = makeBoard(r, spec);
      var sol = solve(g.board, g.sheep, spec.par[1]);
      if (!sol || sol.par < spec.par[0]) continue;
      return {
        w: g.board.w, h: g.board.h,
        rows: format(g.board, g.sheep, -1),
        par: sol.par, route: sol.route, attempts: attempt
      };
    }
    throw new Error("no puzzle for seed " + seed);
  }

  var api = {
    GRASS: GRASS, ROCK: ROCK, YARD: YARD, DIRS: DIRS, SPECS: SPECS,
    parse: parse, format: format, canStand: canStand, bark: bark, solve: solve,
    rng: rng, generate: generate
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Muster = api;
})(this);
