/* Station rotation engine. Runs fully in the browser; no network calls.
 * Every student visits a different station each round, group sizes stay balanced,
 * and pairs of students are spread out so nobody keeps landing with the same people.
 */
(function (root) {
  'use strict';

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }


  // Finite fields for prime-power station counts (2,3,4,5,7,8,9,11).
  var IRR = { 4: [2, 2, [1, 1]], 8: [2, 3, [1, 1, 0]], 9: [3, 2, [1, 0]] };
  function isPrime(q) { if (q < 2) return false; for (var d = 2; d * d <= q; d++) if (q % d === 0) return false; return true; }
  function field(q) {
    var add = [], mul = [], i, j;
    if (isPrime(q)) {
      for (i = 0; i < q; i++) { add.push([]); mul.push([]); for (j = 0; j < q; j++) { add[i].push((i + j) % q); mul[i].push((i * j) % q); } }
      return { add: add, mul: mul };
    }
    var spec = IRR[q]; if (!spec) return null;
    var p = spec[0], k = spec[1], m = spec[2];
    function digits(x) { var d = []; for (var t = 0; t < k; t++) { d.push(x % p); x = Math.floor(x / p); } return d; }
    function num(d) { var x = 0; for (var t = k - 1; t >= 0; t--) x = x * p + d[t]; return x; }
    for (i = 0; i < q; i++) {
      add.push([]); mul.push([]);
      var a = digits(i);
      for (j = 0; j < q; j++) {
        var b = digits(j), sum = [], c = [], t, u;
        for (t = 0; t < k; t++) sum.push((a[t] + b[t]) % p);
        for (t = 0; t < 2 * k - 1; t++) c.push(0);
        for (t = 0; t < k; t++) for (u = 0; u < k; u++) c[t + u] = (c[t + u] + a[t] * b[u]) % p;
        for (var dg = 2 * k - 2; dg >= k; dg--) {
          var co = c[dg]; c[dg] = 0;
          if (co) for (t = 0; t < k; t++) c[dg - k + t] = ((c[dg - k + t] - co * m[t]) % p + p) % p;
        }
        add[i].push(num(sum)); mul[i].push(num(c.slice(0, k)));
      }
    }
    return { add: add, mul: mul };
  }

  // When the station count is a prime power, students follow station paths
  // x -> a*x + b. Any two such paths share a station in at most one round,
  // so no two students are ever grouped together twice. Labels are shuffled
  // so the pattern can't be spotted.
  function affine(n, S, R, rnd) {
    var F = field(S); if (!F) return null;
    var full = Math.floor(n / S), extra = n % S;
    if (full + (extra ? 1 : 0) > S - 1) return null;
    var as = shuffle(range(S - 1).map(function (x) { return x + 1; }), rnd);
    var rounds = shuffle(range(S), rnd).slice(0, R), label = shuffle(range(S), rnd);
    var paths = [];
    for (var c = 0; c < full; c++) for (var b = 0; b < S; b++) paths.push([as[c], b]);
    var bs = shuffle(range(S), rnd);
    for (var e = 0; e < extra; e++) paths.push([as[full], bs[e]]);
    shuffle(paths, rnd);
    return paths.map(function (ab) {
      var row = new Int8Array(R);
      for (var r = 0; r < R; r++) row[r] = label[F.add[F.mul[ab[0]][rounds[r]]][ab[1]]];
      return row;
    });
  }

  // Cost of a pair being together c times. Cubic, so a third meeting costs far
  // more than a second, and a second far more than a first.
  var APART = 1000;
  // Keep-together pairs: a big cost for every round they're apart.
  var TOG = 400;
  function w(c) { return c * c * c; }
  // Optional balance: a student who is the only one of their tag in a group.
  var LONE = 120;
  function loneIn(g, tags) {
    var a = 0, b = 0;
    for (var i = 0; i < g.length; i++) { var t = tags[g[i]]; if (t === 1) a++; else if (t === 2) b++; }
    return (a === 1 ? 1 : 0) + (b === 1 ? 1 : 0);
  }

  function solveOnce(n, S, R, apart, tags, rnd, iters, initA, tog) {
    // Start from a random Latin square: every row is a different station order,
    // and each round has every station once per row, so groups are balanced.
    var rowP = shuffle(range(S), rnd), colP = shuffle(range(S), rnd).slice(0, R), sym = shuffle(range(S), rnd);
    var order = shuffle(range(n), rnd);
    var A = [];
    for (var i = 0; i < n; i++) A.push(new Int8Array(R));
    for (var k = 0; k < n; k++) {
      var row = rowP[k % S];
      for (var r = 0; r < R; r++) A[order[k]][r] = sym[(row + colP[r]) % S];
    }
    if (initA) A = initA.map(function (a) { return Int8Array.from(a); });

    var P = new Int16Array(n * n);
    var buckets = [];
    function bucket(r) {
      var b = [];
      for (var s = 0; s < S; s++) b.push([]);
      for (var i = 0; i < n; i++) b[A[i][r]].push(i);
      return b;
    }
    function pc(a, b) { return a < b ? a * n + b : b * n + a; }
    function pairCost(idx, c) { if (tog && tog[idx]) return TOG * (R - c); return w(c) + (apart[idx] ? APART * c : 0); }
    // Add (sign=1) or remove (sign=-1) one round's pairs; returns cost change.
    function apply(r, sign) {
      var b = bucket(r), d = 0;
      for (var s = 0; s < S; s++) {
        var g = b[s];
        for (var x = 0; x < g.length; x++) for (var y = x + 1; y < g.length; y++) {
          var idx = pc(g[x], g[y]), c = P[idx];
          d += pairCost(idx, c + sign) - pairCost(idx, c);
          P[idx] = c + sign;
        }
        if (tags) d += sign * LONE * loneIn(g, tags);
      }
      return d;
    }
    var cost = 0;
    for (var r0 = 0; r0 < R; r0++) cost += apply(r0, 1);

    var best = cost, bestA = A.map(function (a) { return Int8Array.from(a); });
    if (R < 2 || n < 2) return { A: bestA, cost: best };

    var T0 = 4, T1 = 0.05;
    var out = [];
    for (var s2 = 0; s2 < S; s2++) out.push([]);
    for (var it = 0; it < iters; it++) {
      var T = T0 * Math.pow(T1 / T0, it / iters);
      var r1 = Math.floor(rnd() * R), r2 = Math.floor(rnd() * (R - 1));
      if (r2 >= r1) r2++;
      // Graph: station A[a][r1] -> station A[a][r2] for each student a.
      for (var q = 0; q < S; q++) out[q].length = 0;
      for (var a = 0; a < n; a++) if (A[a][r1] !== A[a][r2]) out[A[a][r1]].push(a);
      // Random walk until a station repeats; the loop found is a cycle.
      var cur = Math.floor(rnd() * S), pos = {}, edges = [], cycle = null;
      pos[cur] = 0;
      for (var step = 0; step <= S; step++) {
        var o = out[cur];
        if (!o.length) break;
        var e = o[Math.floor(rnd() * o.length)];
        edges.push(e);
        cur = A[e][r2];
        if (pos[cur] !== undefined) { cycle = edges.slice(pos[cur]); break; }
        pos[cur] = edges.length;
      }
      if (!cycle) continue;
      // Swapping r1/r2 for everyone on the cycle keeps rows and station counts valid.
      var d = apply(r1, -1) + apply(r2, -1);
      for (var c1 = 0; c1 < cycle.length; c1++) { var st = cycle[c1], t = A[st][r1]; A[st][r1] = A[st][r2]; A[st][r2] = t; }
      d += apply(r1, 1) + apply(r2, 1);
      if (d <= 0 || rnd() < Math.exp(-d / T)) {
        cost += d;
        if (cost < best) { best = cost; bestA = A.map(function (x) { return Int8Array.from(x); }); }
      } else {
        apply(r1, -1); apply(r2, -1);
        for (var c2 = 0; c2 < cycle.length; c2++) { var st2 = cycle[c2], t2 = A[st2][r1]; A[st2][r1] = A[st2][r2]; A[st2][r2] = t2; }
        apply(r1, 1); apply(r2, 1);
      }
    }
    return { A: bestA, cost: best };
  }

  function stats(A, n, S, R, apart, tags, tog) {
    var P = new Int16Array(n * n), hist = {}, max = 0, apartHits = 0, lone = 0, togMiss = 0;
    for (var r = 0; r < R; r++) {
      var b = [];
      for (var s = 0; s < S; s++) b.push([]);
      for (var i = 0; i < n; i++) b[A[i][r]].push(i);
      b.forEach(function (g) {
        if (tags) lone += loneIn(g, tags);
        for (var x = 0; x < g.length; x++) for (var y = x + 1; y < g.length; y++) {
          var a = Math.min(g[x], g[y]), c = Math.max(g[x], g[y]);
          P[a * n + c]++;
        }
      });
    }
    for (var a2 = 0; a2 < n; a2++) for (var c2 = a2 + 1; c2 < n; c2++) {
      var v = P[a2 * n + c2];
      if (apart[a2 * n + c2] && v) apartHits++;
      if (tog && tog[a2 * n + c2]) { if (v < R) togMiss++; continue; } // together on purpose
      hist[v] = (hist[v] || 0) + 1;
      if (v > max) max = v;
    }
    return { maxTogether: max, pairsAtMax: hist[max] || 0, histogram: hist, apartBroken: apartHits, loneGroups: lone, togetherBroken: togMiss };
  }

  /**
   * opts: { count: number of students, stations, rounds (<= stations),
   *         apart: [[i, j], ...] pairs to keep apart,
   *         together: [[i, j, ...], ...] students to keep in the same group every round,
   *         tags, seed, iterations, restarts }
   * returns { assign: assign[student][round] = station index, stats }
   */
  function generate(opts) {
    var n = opts.count, S = Math.max(1, opts.stations | 0);
    var R = Math.max(1, Math.min(S, (opts.rounds || S) | 0));
    var seed = opts.seed == null ? Math.floor(Math.random() * 4294967296) : opts.seed;
    var rnd = rng(seed);
    var apart = new Uint8Array(n * n);
    (opts.apart || []).forEach(function (p) {
      var a = Math.min(p[0], p[1]), b = Math.max(p[0], p[1]);
      if (a !== b && a >= 0 && b < n) apart[a * n + b] = 1;
    });
    var tags = null;
    if (opts.tags && opts.tags.some(function (t) { return t; })) tags = Int8Array.from(opts.tags.map(function (t) { return t === 1 || t === 2 ? t : 0; }));
    var tog = null;
    (opts.together || []).forEach(function (g) {
      for (var x = 0; x < g.length; x++) for (var y = x + 1; y < g.length; y++) {
        var a = Math.min(g[x], g[y]), b = Math.max(g[x], g[y]);
        if (a !== b && a >= 0 && b < n) { tog = tog || new Uint8Array(n * n); tog[a * n + b] = 1; }
      }
    });
    var hasApart = (opts.apart || []).length > 0;
    function key(A) { var st = stats(A, n, S, R, apart, tags, tog); return [st.apartBroken + st.togetherBroken, Math.max(3, st.maxTogether), st.loneGroups, st.maxTogether]; }
    function better(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) return a[i] < b[i]; } return false; }
    var best = null, bestKey = null;
    // Try the exact construction first (many shuffles if pairs must be kept apart or groups balanced).
    // (The exact pattern never repeats a pair, so it can't keep anyone together.)
    for (var t = 0; t < (tog ? 0 : hasApart || tags ? 400 : 1); t++) {
      var A0 = affine(n, S, R, rnd);
      if (!A0) break;
      var k0 = key(A0);
      if (!best || better(k0, bestKey)) { best = { A: A0, cost: Infinity }; bestKey = k0; }
      if (!k0[0] && !k0[2]) break;
    }
    if (!best || bestKey[0] || bestKey[2] || tog) {
      var iters = opts.iterations || 30000, restarts = opts.restarts || 4;
      var seedA = best && best.A;
      for (var k = 0; k < restarts || (k < restarts + 3 && bestKey[3] > 2); k++) {
        var res = solveOnce(n, S, R, apart, tags, rnd, iters, k === 0 ? seedA : null, tog);
        var kk = key(res.A).concat([res.cost]);
        if (!best || better(kk, bestKey.concat([best.cost]))) { best = res; bestKey = kk.slice(0, 4); }
      }
    }
    var assign = best.A.map(function (row) { return Array.prototype.slice.call(row); });
    return { assign: assign, stations: S, rounds: R, seed: seed, balanced: !!tags, stats: stats(best.A, n, S, R, apart, tags, tog) };
  }

  var api = { generate: generate, _field: field };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rotation = api;
})(this);
