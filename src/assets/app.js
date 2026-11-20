/* Muster: the page side. The game board, saved results and stats, sharing,
   the archive calendar and the rule diagrams on the written pages.
   Rules live in muster.js; nothing here decides where a sheep goes. */
(function () {
  "use strict";
  var M = window.Muster;
  var cfg = JSON.parse(document.body.getAttribute("data-config") || "{}");
  var TZ = "Australia/Sydney", DAY = 86400000, KEY = "muster.v1";

  // ---------- dates (puzzle days follow the Sydney calendar) ----------
  function sydneyParts() {
    var p = {};
    new Intl.DateTimeFormat("en-AU", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return p;
  }
  function today() { var p = sydneyParts(); return p.year + "-" + p.month + "-" + p.day; }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function isoOf(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function addDays(iso, n) { return isoOf(utc(iso) + n * DAY); }
  function dayNumber(iso) { return Math.round((utc(iso) - utc(cfg.first)) / DAY) + 1; }
  function nice(iso, long) {
    return new Date(utc(iso)).toLocaleDateString("en-AU", long
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
      : { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  }

  // ---------- saved data (this browser only) ----------
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.results) return d; } catch (e) { /* private mode */ }
    return { results: {}, play: {} };
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage blocked */ } }

  function stats(d) {
    var t = today(), dates = Object.keys(d.results).sort(), s = { played: dates.length, par: 0, streak: 0, best: 0, dist: [0, 0, 0, 0] };
    dates.forEach(function (k) {
      var over = d.results[k].b - d.results[k].p;
      if (over <= 0) s.par++;
      s.dist[Math.min(3, Math.max(0, over))]++;
    });
    var onDay = function (k) { return d.results[k] && d.results[k].on === "day"; };
    var k = onDay(t) ? t : addDays(t, -1);
    while (onDay(k)) { s.streak++; k = addDays(k, -1); }
    var run = 0, last = null;
    dates.forEach(function (k2) {
      if (!onDay(k2)) { run = 0; last = null; return; }
      run = last && addDays(last, 1) === k2 ? run + 1 : 1;
      last = k2;
      if (run > s.best) s.best = run;
    });
    return s;
  }

  function stars(b, par) { return b <= par ? 3 : b <= par + 2 ? 2 : 1; }

  function shareText(iso, r, sheepCount) {
    var sq = "";
    for (var i = 0; i < Math.min(r.b, 14); i++) sq += i < r.p ? "🟩" : "🟨";
    if (r.b > 14) sq += " +" + (r.b - 14);
    var st = new Array(stars(r.b, r.p) + 1).join("⭐");
    return "Muster #" + dayNumber(iso) + " · " + nice(iso) + "\n" +
      "🐕 " + r.b + " barks (par " + r.p + ") " + st + "\n" +
      sq + "\n" + cfg.host;
  }

  // ---------- pictures ----------
  var SHEEP = '<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#3b3b3b" stroke-width="2.2" stroke-linecap="round"><path d="M13 29v6M18 30v6M24 30v6M29 29v6"/></g>' +
    '<g fill="#3b3b3b"><circle cx="12" cy="20" r="8.2"/><circle cx="19" cy="14" r="8.7"/><circle cx="26" cy="19" r="8.2"/><circle cx="20" cy="25" r="9.2"/><circle cx="12" cy="26" r="7.2"/></g>' +
    '<g fill="#fbfbf5"><circle cx="12" cy="20" r="7"/><circle cx="19" cy="14" r="7.5"/><circle cx="26" cy="19" r="7"/><circle cx="20" cy="25" r="8"/><circle cx="12" cy="26" r="6"/></g>' +
    '<ellipse cx="32.5" cy="15" rx="5" ry="6.3" fill="#3b3b3b"/><circle cx="34" cy="13.5" r="1.3" fill="#fff"/></svg>';
  var DOG = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 21c-4-2-5-6-4-9" stroke="#7a3f1c" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<g fill="#7a3f1c"><rect x="9" y="25" width="3.4" height="10" rx="1.5"/><rect x="14.5" y="26" width="3.4" height="9" rx="1.5"/><rect x="22" y="26" width="3.4" height="9" rx="1.5"/><rect x="27" y="25" width="3.4" height="10" rx="1.5"/></g>' +
    '<ellipse cx="19" cy="23" rx="13" ry="6.5" fill="#9a5326"/><ellipse cx="20" cy="26" rx="8" ry="3" fill="#d9a066"/>' +
    '<path d="M27 12l1-8 5 6z" fill="#7a3f1c"/><circle cx="31" cy="15" r="6.5" fill="#9a5326"/><path d="M33 9l4-6 2 8z" fill="#7a3f1c"/>' +
    '<ellipse cx="36" cy="18" rx="4.5" ry="2.8" fill="#d9a066"/><circle cx="39.3" cy="17" r="1.4" fill="#222"/><circle cx="32.5" cy="13.5" r="1.3" fill="#222"/></svg>';
  var ROCK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 33l4-14 9-9 11 2 7 12-2 9z" fill="#7d7a72"/><path d="M18 10l11 2 7 12-12-3z" fill="#a19d93"/><path d="M5 33l4-14 15 2 10 12z" fill="#66635c"/></svg>';

  // ---------- board drawing (game and diagrams) ----------
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

  function drawBoard(host, board, interactive) {
    host.innerHTML = "";
    host.style.setProperty("--n", board.w);
    var cells = [];
    for (var i = 0; i < board.cells.length; i++) {
      var x = i % board.w, y = Math.floor(i / board.w), kind = board.cells[i];
      var c = el(interactive ? "button" : "div", "cell" + ((x + y) % 2 ? " alt" : "") + (kind === M.YARD ? " yard" : "") + (kind === M.ROCK ? " rock" : ""));
      if (kind === M.ROCK) c.innerHTML = ROCK;
      if (interactive) { c.type = "button"; c.dataset.i = i; c.tabIndex = i === 0 ? 0 : -1; }
      host.appendChild(c); cells.push(c);
    }
    return cells;
  }
  function place(piece, board, i) {
    var x = i % board.w, y = Math.floor(i / board.w);
    piece.style.transform = "translate(" + x * 100 + "%," + y * 100 + "%)";
  }
  function addPiece(host, board, i, cls, svg) {
    var p = el("div", "piece " + cls, svg);
    place(p, board, i); host.appendChild(p); return p;
  }

  // Diagrams on the written pages: <div class="demo" data-rows="..S../.D.Y." data-cap="..."></div>
  // Draws the paddock before a bark (with the dog) and after it, using the real rules.
  function drawDemos() {
    Array.prototype.forEach.call(document.querySelectorAll(".demo"), function (d) {
      var rows = d.getAttribute("data-rows").split("/"), dog = -1;
      rows.forEach(function (r, y) { var x = r.indexOf("D"); if (x >= 0) dog = y * r.length + x; });
      var board = M.parse(rows.map(function (r) { return r.replace("D", "."); }));
      var res = M.bark(board, board.sheep, dog);
      var fig = el("figure", "pair");
      [board.sheep, res.sheep].forEach(function (sheep, k) {
        var b = el("div", "board mini");
        b.setAttribute("role", "img");
        b.setAttribute("aria-label", k ? "After the bark" : "Before the bark");
        drawBoard(b, board, false);
        sheep.forEach(function (s) { addPiece(b, board, s, "sheep", SHEEP); });
        if (k) res.moves.forEach(function (m) { if (m.penned) addPiece(b, board, m.to, "sheep ghost pen", SHEEP); });
        addPiece(b, board, dog, "dog", DOG);
        fig.appendChild(b);
        if (!k) fig.appendChild(el("span", "arrow", "→"));
      });
      var cap = d.getAttribute("data-cap");
      if (cap) { var fc = el("figcaption"); fc.textContent = cap; fig.appendChild(fc); }
      d.replaceWith(fig);
    });
  }

  // ---------- the game ----------
  function fetchDay(iso) {
    return fetch("/assets/days/" + iso.slice(0, 7) + ".json").then(function (r) {
      if (!r.ok) throw new Error("missing");
      return r.json();
    }).then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].d === iso) return list[i];
      throw new Error("missing");
    });
  }

  function startGame(root) {
    var t = today(), want = new URLSearchParams(location.search).get("d");
    var iso = want && /^\d{4}-\d{2}-\d{2}$/.test(want) && want <= t && want >= cfg.first ? want : t;
    var $ = function (id) { return document.getElementById(id); };
    $("g-num").textContent = "#" + dayNumber(iso);
    $("g-day").textContent = nice(iso, true);
    if (iso !== t) $("g-late").hidden = false;
    fetchDay(iso).then(function (p) { play(root, iso, p); }, function () {
      $("g-status").textContent = "There's no paddock for this date yet. Try the archive.";
    });
  }

  function play(root, iso, puzzle) {
    var $ = function (id) { return document.getElementById(id); };
    var boardEl = $("g-board"), status = $("g-status"), barkBtn = $("g-bark"), restartBtn = $("g-restart");
    var board = M.parse(puzzle.rows), start = board.sheep.slice(), total = start.length;
    var data = load(), result = data.results[iso] || null;
    var st = { sheep: start.slice(), barks: 0, dog: -1, pending: -1, busy: false, practice: !!result };
    var cells = drawBoard(boardEl, board, true), pieces = [], dogPiece = null, ghosts = [];

    $("g-par").textContent = puzzle.par;
    $("g-sheep").textContent = total;

    function say(html) { status.innerHTML = html; }
    function pens() {
      var html = "";
      for (var i = 0; i < total; i++) html += '<span class="' + (i < total - st.sheep.length ? "in" : "out") + '">' + SHEEP + "</span>";
      $("g-pens").innerHTML = html;
      $("g-pens").setAttribute("aria-label", (total - st.sheep.length) + " of " + total + " sheep penned");
      $("g-barks").textContent = st.barks;
    }
    function drawPieces() {
      pieces.forEach(function (p) { p.el.remove(); });
      pieces = st.sheep.map(function (s) { return { pos: s, el: addPiece(boardEl, board, s, "sheep", SHEEP) }; });
      if (dogPiece) dogPiece.remove();
      dogPiece = null;
      if (st.dog >= 0) dogPiece = addPiece(boardEl, board, st.dog, "dog", DOG);
      labelCells(); pens();
    }
    function labelCells() {
      cells.forEach(function (c, i) {
        var what = board.cells[i] === M.ROCK ? "rock" : st.sheep.indexOf(i) >= 0 ? "sheep" : i === st.dog ? "dog" : board.cells[i] === M.YARD ? "yard" : "grass";
        c.setAttribute("aria-label", "Row " + (Math.floor(i / board.w) + 1) + ", column " + (i % board.w + 1) + ": " + what);
      });
    }
    function clearGhosts() {
      ghosts.forEach(function (g) { g.remove(); }); ghosts = [];
      cells.forEach(function (c) { c.classList.remove("target"); });
    }
    function persist() {
      if (st.practice) return;
      data = load();
      data.play[iso] = { s: st.sheep, b: st.barks, dog: st.dog };
      save(data);
    }
    function reset(practice) {
      st = { sheep: start.slice(), barks: 0, dog: -1, pending: -1, busy: false, practice: practice };
      clearGhosts(); drawPieces(); barkBtn.disabled = true;
    }

    // Resume a game left half-way.
    var saved = !result && data.play && data.play[iso];
    if (saved && saved.s && saved.s.length) { st.sheep = saved.s.slice(); st.barks = saved.b; st.dog = saved.dog; }
    drawPieces();
    barkBtn.disabled = true;
    if (result) {
      say("You penned this mob in <strong>" + result.b + "</strong> barks (par " + result.p + "). Play it again for fun: it won't change your score.");
      showDone(false);
    } else if (st.barks) {
      say("Welcome back: " + st.barks + (st.barks === 1 ? " bark" : " barks") + " so far. Tap a cell to move the dog.");
    } else {
      say("Tap a cell to send the dog there. You'll see where the sheep would run, then tap again to bark.");
    }

    function choose(i) {
      if (st.busy) return;
      if (board.cells[i] === M.ROCK) { say("Too steep: the dog can't stand on a rock. Pick grass or the yard."); return; }
      if (st.sheep.indexOf(i) >= 0) { say("That's a sheep. Pick an empty cell for the dog."); return; }
      if (i === st.pending) { doBark(); return; }
      st.pending = i;
      clearGhosts();
      if (!dogPiece) dogPiece = addPiece(boardEl, board, i, "dog", DOG);
      place(dogPiece, board, i);
      cells[i].classList.add("target");
      var r = M.bark(board, st.sheep, i);
      r.moves.forEach(function (m) { ghosts.push(addPiece(boardEl, board, m.to, "sheep ghost" + (m.penned ? " pen" : ""), SHEEP)); });
      var penned = r.moves.filter(function (m) { return m.penned; }).length;
      barkBtn.disabled = !r.moves.length;
      if (!r.moves.length) say("No sheep would move from here. Sheep only run from a dog they can see in a straight line, and rocks block the view.");
      else say("From here, <strong>" + r.moves.length + "</strong> sheep would run" + (penned ? ", and <strong>" + penned + "</strong> into the yard" : "") + ". Tap the dog again, or press Bark.");
    }

    function doBark() {
      var i = st.pending;
      if (i < 0 || st.busy) return;
      var r = M.bark(board, st.sheep, i);
      if (!r.moves.length) return;
      clearGhosts();
      st.busy = true; st.barks++; st.dog = i; st.pending = -1; barkBtn.disabled = true;
      var woof = el("div", "woof", "Woof!");
      woof.style.left = ((i % board.w) + 0.5) * 100 / board.w + "%";
      woof.style.top = Math.floor(i / board.w) * 100 / board.w + "%";
      boardEl.appendChild(woof);
      setTimeout(function () { woof.remove(); }, 750);
      var byPos = {};
      pieces.forEach(function (p) { byPos[p.pos] = p; });
      r.moves.forEach(function (m) {
        var p = byPos[m.from];
        p.pos = m.to;
        p.el.classList.remove("flee"); void p.el.offsetWidth; p.el.classList.add("flee");
        place(p.el, board, m.to);
        if (m.penned) {
          p.penned = true;
          setTimeout(function () { p.el.classList.add("gone"); }, 230);
          setTimeout(function () { p.el.remove(); }, 600);
        }
      });
      pieces = pieces.filter(function (p) { return !p.penned; });
      st.sheep = r.sheep;
      labelCells(); pens(); persist();
      setTimeout(function () {
        st.busy = false;
        if (!st.sheep.length) finish();
        else say(st.barks + (st.barks === 1 ? " bark" : " barks") + ", " + st.sheep.length + " sheep still out. Par is " + puzzle.par + ".");
      }, 320);
    }

    function finish() {
      var first = !st.practice;
      if (first) {
        data = load();
        result = { b: st.barks, p: puzzle.par, on: iso === today() ? "day" : "late" };
        data.results[iso] = result;
        delete data.play[iso];
        save(data);
      }
      var over = st.barks - puzzle.par;
      say(over <= 0 ? "<strong>Par!</strong> Every sheep in the yard in " + st.barks + " barks. That's as few as it can be done."
        : "All in! " + st.barks + " barks, " + over + " over par." + (first ? "" : " (Practice run: your saved score stays " + result.b + ".)"));
      st.practice = true;
      showDone(first);
    }

    function showDone(fresh) {
      var box = $("g-done"), s = stats(load());
      box.hidden = false;
      $("d-title").textContent = result.b <= result.p ? "Par! All " + total + " sheep penned" : "All " + total + " sheep penned";
      $("d-score").textContent = result.b + " barks · par " + result.p;
      $("d-stars").textContent = new Array(stars(result.b, result.p) + 1).join("★") + new Array(4 - stars(result.b, result.p)).join("☆");
      $("d-stars").setAttribute("aria-label", stars(result.b, result.p) + " stars out of 3");
      $("d-late").hidden = result.on === "day";
      $("s-played").textContent = s.played;
      $("s-par").textContent = s.played ? Math.round(100 * s.par / s.played) + "%" : "0%";
      $("s-streak").textContent = s.streak;
      $("s-best").textContent = s.best;
      var labels = ["Par", "+1", "+2", "+3 or more"], max = Math.max.apply(null, s.dist.concat(1)), html = "";
      s.dist.forEach(function (v, k) { html += "<span>" + labels[k] + '</span><span class="bar"><i style="width:' + (100 * v / max) + '%"></i><em>' + v + "</em></span>"; });
      $("s-dist").innerHTML = html;
      if (fresh) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    boardEl.addEventListener("click", function (e) {
      var c = e.target.closest(".cell");
      if (c) choose(+c.dataset.i);
    });
    boardEl.addEventListener("keydown", function (e) {
      var c = e.target.closest(".cell"); if (!c) return;
      var i = +c.dataset.i, x = i % board.w, y = Math.floor(i / board.w);
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k) return;
      e.preventDefault();
      x = Math.max(0, Math.min(board.w - 1, x + k[0])); y = Math.max(0, Math.min(board.h - 1, y + k[1]));
      c.tabIndex = -1; var n = cells[y * board.w + x]; n.tabIndex = 0; n.focus();
    });
    barkBtn.addEventListener("click", doBark);
    restartBtn.addEventListener("click", function () {
      if (st.busy) return;
      reset(!!result);
      if (!result) { data = load(); delete data.play[iso]; save(data); }
      say(result ? "Fresh paddock. This run is just for fun." : "Fresh paddock. Barks back to 0.");
    });
    $("d-share").addEventListener("click", function () {
      var text = shareText(iso, result, total), msg = $("d-copied");
      var done = function () { msg.textContent = "Copied. Paste it anywhere."; };
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        navigator.share({ text: text }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(done, function () { msg.textContent = text; });
      } else msg.textContent = text;
    });
    $("d-watch").addEventListener("click", function () {
      if (st.busy) return;
      reset(true);
      say("Watching a par route: " + puzzle.par + " barks.");
      var k = 0;
      (function step() {
        if (k >= puzzle.route.length) { st.practice = true; return; }
        choose(puzzle.route[k++]);
        setTimeout(function () { doBark(); setTimeout(step, 700); }, 650);
      })();
    });
    $("d-again").addEventListener("click", function () {
      reset(true);
      say("Fresh paddock. This run is just for fun: your saved score stays " + result.b + ".");
      boardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    if (iso !== cfg.first) $("d-prev").href = "/?d=" + addDays(iso, -1);
    else $("d-prev").hidden = true;

    // Countdown to the next paddock (today's game only).
    if (iso === today()) {
      var cd = $("d-next");
      cd.parentNode.hidden = false;
      var tick = function () {
        if (today() !== iso) { cd.innerHTML = '<a href="/">ready now</a>'; return; }
        var p = sydneyParts(), left = 86400 - (+p.hour * 3600 + +p.minute * 60 + +p.second);
        var hh = Math.floor(left / 3600), mm = Math.floor(left / 60) % 60, ss = left % 60;
        cd.textContent = hh + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
        setTimeout(tick, 1000);
      };
      tick();
    }
  }

  // ---------- archive calendar ----------
  function drawArchive(host) {
    var t = today(), d = load(), html = "";
    var m = t.slice(0, 7);
    while (m >= cfg.first.slice(0, 7)) {
      var first = m + "-01", lead = (new Date(utc(first)).getUTCDay() + 6) % 7;
      var title = new Date(utc(first)).toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
      html += "<section><h2>" + title + '</h2><div class="cal">';
      ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(function (w) { html += '<span class="wd">' + w + "</span>"; });
      for (var b = 0; b < lead; b++) html += '<span class="blank"></span>';
      for (var day = first; day.slice(0, 7) === m; day = addDays(day, 1)) {
        if (day < cfg.first || day > t) { html += '<span class="blank"></span>'; continue; }
        var r = d.results[day], cls = (r ? " won" : "") + (r && r.b <= r.p ? " par" : "") + (day === t ? " today" : "");
        var label = nice(day, true) + ", puzzle " + dayNumber(day) + (r ? ", penned in " + r.b + " barks, par " + r.p : ", not played");
        html += '<a class="' + cls.trim() + '" href="/?d=' + day + '" aria-label="' + label + '">' + (+day.slice(8)) +
          "<small>" + (r ? r.b + "/" + r.p + (r.b <= r.p ? " ★" : "") : "#" + dayNumber(day)) + "</small></a>";
      }
      html += "</div></section>";
      var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1;
      m = mo === 0 ? (y - 1) + "-12" : y + "-" + (mo < 10 ? "0" : "") + mo;
    }
    host.innerHTML = html;
  }

  drawDemos();
  var g = document.getElementById("game");
  if (g) startGame(g);
  var a = document.getElementById("archive");
  if (a) drawArchive(a);
  window.MusterApp = { today: today, stats: stats, shareText: shareText, dayNumber: dayNumber };
})();
