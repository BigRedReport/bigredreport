// Pilotos de la máquina con personalidad. Usan la misma física que el jugador.
"use strict";
(function () {
  const BRR = window.BRR, V = BRR.V;
  BRR.courseAt = function (race, s) {
    const P = race.P, n = P.length, L = race.lvl; s = ((s % race.total) + race.total) % race.total;
    let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (race.cum[m] <= s) lo = m; else hi = m; }
    const i = lo, a = P[i], b = P[(i + 1) % n], seg = race.cum[i + 1] - race.cum[i] || 1, u = (s - race.cum[i]) / seg;
    const t = V.norm([b[0] - a[0], 0, b[2] - a[2]]);
    const w = L.courseW[i] + (L.courseW[(i + 1) % n] - L.courseW[i]) * u;
    return { p: [a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u], t, w, vh: L.courseV[i] || 3000, i };
  };
  // rayo solo contra objetos (sin terreno), rápido
  function objRay(lvl, o, d, L) {
    const C = lvl.collider, e = V.madd(o, d, L), lst = objRay.l || (objRay.l = []);
    C.query(Math.min(o[0], e[0]), Math.min(o[2], e[2]), Math.max(o[0], e[0]), Math.max(o[2], e[2]), lst);
    let best = L; const T = C.T;
    for (const i of lst) {
      const a = i * 9, e1 = [T[a + 3] - T[a], T[a + 4] - T[a + 1], T[a + 5] - T[a + 2]], e2 = [T[a + 6] - T[a], T[a + 7] - T[a + 1], T[a + 8] - T[a + 2]];
      const p = V.cross(d, e2), det = V.dot(e1, p); if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det, s = [o[0] - T[a], o[1] - T[a + 1], o[2] - T[a + 2]], u = V.dot(s, p) * inv; if (u < 0 || u > 1) continue;
      const q = V.cross(s, e1), v = V.dot(d, q) * inv; if (v < 0 || u + v > 1) continue;
      const t = V.dot(e2, q) * inv; if (t >= 0 && t < best) { const n = V.cross(e1, e2), nl = V.len(n); if (Math.abs(n[1] / nl) < 0.7) best = t; }
    }
    return best;
  }
  BRR.objRay = objRay;
  // trazada de la IA: rejilla de navegación de 1 m con las paredes de los objetos + A* entre puntos del recorrido
  // mode: 'ground' (ruedas/orugas), 'hover' (también por el agua), 'boat' (prefiere el agua), 'fly' (helicóptero: sin paredes)
  BRR.aiMode = car => car.K.boat ? 'boat' : car.K.fly ? 'fly' : car.K.floats ? 'hover' : 'ground';
  BRR.buildAILine = function (lvl, race, mode = 'ground') {
    lvl.aiLines = lvl.aiLines || {};
    if (lvl.aiLines[mode]) return lvl.aiLine = lvl.aiLines[mode];
    if (lvl.kanjo) {   // Kanjo Loop: la línea es el centro de la autopista (cada piloto va por su carril; nada de trazada de circuito que los junte a todos)
      const K = lvl.kanjo, step = 3, N = Math.floor(K.total / step), out = []; let i = 0;
      for (let k = 0; k < N; k++) { const sv = k * step; while (i < K.n - 1 && K.SS[i + 1] <= sv) i++; const j = (i + 1) % K.n, s1 = j ? K.SS[j] : K.total, u = Math.min(1, Math.max(0, (sv - K.SS[i]) / Math.max(1e-6, s1 - K.SS[i])));
        const p = [K.X[i] + (K.X[j] - K.X[i]) * u, 0, K.Z[i] + (K.Z[j] - K.Z[i]) * u], pr = race.project(p); out.push({ p, w: 30, vh: lvl.courseV[pr.i] || 3000, roomL: 6, roomR: 6, s: pr.s }); }
      out.forEach((q2, k) => { const nx = out[(k + 1) % N].p; q2.t = V.norm([nx[0] - q2.p[0], 0, nx[2] - q2.p[2]]); });
      return lvl.aiLine = lvl.aiLines[mode] = { mode, cache: { x0: 0, z0: 0, W: 1, H: 1, cmask: new Uint8Array(1) }, pts: out, step, N, total: N * step, ms: 0, corridorAt: () => false };
    }
    // karting: la trazada sale de la propia pista (el centro, tensado hacia el interior de las curvas sin salirse del asfalto), siempre en su orden:
    // buscando camino por el mapa se colaba entre tramos vecinos (en Oriokart los rivales no acababan ni una vuelta)
    // GP y F1: igual (trazada de carreras: por fuera, al vértice y por fuera)
    if (mode === 'ground' && lvl.roadSS && lvl.custom && (lvl.custom.kind === 'kart' || (lvl.custom.kind === 'gp' && lvl.custom.hd))) {
      const SS = lvl.roadSS, CS = lvl.size / 256, step = 3, C0 = [], m = SS.length; let tot = 0; const cum = [0];
      for (let i = 0; i < m; i++) { const a = SS[i], b = SS[(i + 1) % m]; tot += Math.hypot(b.x - a.x, b.z - a.z) * CS; cum.push(tot); }
      const N = Math.max(8, Math.round(tot / step)), st = tot / N; let k = 0;
      for (let i = 0; i < N; i++) { const d = i * st; while (k < m - 1 && cum[k + 1] <= d) k++; const a = SS[k], b = SS[(k + 1) % m], u = (d - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]); C0.push([(a.x + (b.x - a.x) * u) * CS, 0, -(a.z + (b.z - a.z) * u) * CS]); }
      const lim = Math.max(0.5, lvl.roadHalf - (lvl.custom.kind === 'kart' ? 1.3 : 1.7)), Q = C0.map(p => p.slice()), nor = C0.map((p, i) => { const a = C0[(i - 1 + N) % N], b = C0[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; }), off = new Float32Array(N);
      // curvatura mínima (la curva más abierta posible dentro del asfalto), de lo grueso a lo fino
      for (const h of [16, 8, 4, 2, 1]) { const at = i => Q[((i % N) + N) % N], it = h === 1 ? 60 : 260;
        for (let q = 0; q < it; q++) for (let i = 0; i < N; i += h) { const a = at(i - 2 * h), b = at(i - h), p = Q[i], c = at(i + h), e = at(i + 2 * h), n = nor[i];
          const g = (a[0] - 4 * b[0] + 6 * p[0] - 4 * c[0] + e[0]) * n[0] + (a[2] - 4 * b[2] + 6 * p[2] - 4 * c[2] + e[2]) * n[1]; off[i] = Math.max(-lim, Math.min(lim, off[i] - g / 6)); p[0] = C0[i][0] + n[0] * off[i]; p[2] = C0[i][2] + n[1] * off[i]; }
        if (h > 1) for (let i = 0; i < N; i += h) { const j = i + h >= N ? 0 : i + h, m = Math.min(h, N - i); for (let k = 1; k < m; k++) { off[i + k] = off[i] + (off[j] - off[i]) * k / m; Q[i + k][0] = C0[i + k][0] + nor[i + k][0] * off[i + k]; Q[i + k][2] = C0[i + k][2] + nor[i + k][1] * off[i + k]; } } }
      let seg = null; const out = Q.map((p, i) => { const pr = race.project(p, seg == null ? {} : { near: seg }); seg = pr.i; const r = lvl.roadHalf - 1.2; return { p, w: 30, vh: lvl.courseV[pr.i] || 3000, roomL: Math.max(0.6, r + off[i]), roomR: Math.max(0.6, r - off[i]), s: pr.s }; });
      out.forEach((q2, i) => { const nx = out[(i + 1) % N].p; q2.t = V.norm([nx[0] - q2.p[0], 0, nx[2] - q2.p[2]]); });
      return lvl.aiLine = lvl.aiLines[mode] = { mode, cache: { x0: 0, z0: 0, W: 1, H: 1, cmask: new Uint8Array(1) }, pts: out, step: st, N, total: tot, ms: 0, corridorAt: () => false };
    }
    const t0 = performance.now(), C = lvl.collider, T = C.T, P = lvl.course;
    // puntos de paso: recorrido + puertas de control, ordenados por distancia
    const way = P.map((p, i) => ({ p, s: race.cum[i] }));
    for (const g of race.gates) way.push({ p: g.c, s: g.s });
    way.sort((a, b) => a.s - b.s);
    // si el circuito trae grabaciones del original, la trazada calculada pasa por donde pasaban ellos (el «recorrido» del mapa va a veces a 40 m de la pista, por debajo de un barranco o por dentro de una manzana)
    const rec = mode === 'fly' ? null : (lvl.recLines || [])[0], recWay = rec ? rec.pts.filter((q, i) => i % 7 === 0).map(q => ({ p: q.p, s: 0, rec: true })) : null;
    if (recWay) for (const w of recWay) way.push(w);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const w of way) { x0 = Math.min(x0, w.p[0]); x1 = Math.max(x1, w.p[0]); z0 = Math.min(z0, w.p[2]); z1 = Math.max(z1, w.p[2]); }
    x0 -= 70; z0 -= 70; x1 += 70; z1 += 70;
    const W = Math.ceil(x1 - x0), H = Math.ceil(z1 - z0), grid = new Uint8Array(W * H);
    const cell = (x, z) => { const ix = Math.floor(x - x0), iz = Math.floor(z - z0); return ix >= 0 && iz >= 0 && ix < W && iz < H ? iz * W + ix : -1; };
    // paredes: triángulos casi verticales que cortan la franja de altura del coche
    const n = mode === 'fly' ? 0 : T.length / 9;
    for (let i = 0; i < n; i++) {
      const a = i * 9, e1 = [T[a + 3] - T[a], T[a + 4] - T[a + 1], T[a + 5] - T[a + 2]], e2 = [T[a + 6] - T[a], T[a + 7] - T[a + 1], T[a + 8] - T[a + 2]];
      const nn = V.cross(e1, e2), nl = V.len(nn); if (nl < 1e-6 || Math.abs(nn[1] / nl) > 0.75) continue;
      const cx = (T[a] + T[a + 3] + T[a + 6]) / 3, cz = (T[a + 2] + T[a + 5] + T[a + 8]) / 3, ty = lvl.terrain(cx, cz);
      const lo = ty + 0.25, hi = ty + 2.6;
      // recortar el triángulo a la franja de altura del coche (los pasos bajo edificios quedan libres)
      let poly = [[T[a], T[a + 1], T[a + 2]], [T[a + 3], T[a + 4], T[a + 5]], [T[a + 6], T[a + 7], T[a + 8]]];
      const clip = (pl, keep, cut) => { const out = []; for (let k = 0; k < pl.length; k++) { const A = pl[k], B = pl[(k + 1) % pl.length], ia = keep(A), ib = keep(B);
        if (ia) out.push(A); if (ia !== ib) { const u = (cut - A[1]) / (B[1] - A[1]); out.push([A[0] + (B[0] - A[0]) * u, cut, A[2] + (B[2] - A[2]) * u]); } } return out; };
      poly = clip(poly, P0 => P0[1] >= lo, lo); if (poly.length < 2) continue;
      poly = clip(poly, P0 => P0[1] <= hi, hi); if (poly.length < 2) continue;
      for (let k = 0; k < poly.length; k++) {
        const A = poly[k], B = poly[(k + 1) % poly.length], L = Math.hypot(B[0] - A[0], B[2] - A[2]), st = Math.max(1, Math.ceil(L / 0.4));
        for (let j = 0; j <= st; j++) { const c = cell(A[0] + (B[0] - A[0]) * j / st, A[2] + (B[2] - A[2]) * j / st); if (c >= 0) grid[c] = 1; }
      }
    }
    // pasillo del recorrido original (incluye saltos por encima de vallas): siempre transitable, con coste extra
    const corridor = new Uint8Array(W * H);
    for (let k = 0; k < P.length; k++) {
      const A = P[k], B = P[(k + 1) % P.length], L = Math.hypot(B[0] - A[0], B[2] - A[2]), st = Math.ceil(L / 0.5);
      for (let j = 0; j <= st; j++) { const x = A[0] + (B[0] - A[0]) * j / st, z = A[2] + (B[2] - A[2]) * j / st;
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const c = cell(x + dx, z + dz); if (c >= 0) corridor[c] = 1; } }
    }
    // pendientes del terreno demasiado empinadas para subir (rocas, taludes)
    const nrm = [0, 1, 0];
    // superficie de la pista: las baldosas que hay bajo las puertas de control (tierra del circuito, asfalto, agua...)
    const tkey = q => q.tile !== undefined ? q.tile : 'c' + q.type, tgates = new Map(), mapFreq = new Map();
    race.gates.forEach((g, gi) => { for (let a = -6; a <= 6; a += 2) for (let b = -2; b <= 2; b += 2) {
      const k = tkey(lvl.surface(g.c[0] + g.ax[0] * a + g.az[0] * b, g.c[2] + g.ax[2] * a + g.az[2] * b)); if (!tgates.has(k)) tgates.set(k, new Set()); tgates.get(k).add(gi); } });
    for (let iz = 0; iz < 256; iz += 2) for (let ix = 0; ix < 256; ix += 2) { const k = tkey(lvl.surface((ix + .5) * lvl.size / 256, -(iz + .5) * lvl.size / 256)); mapFreq.set(k, (mapFreq.get(k) || 0) + 1); }
    const nG = Math.max(1, race.gates.length);
    // pista = baldosas bajo varias puertas; el fondo (lo que cubre casi todo el mapa) no cuenta salvo que esté bajo todas
    const trackT = new Set([...tgates].filter(([k, gs]) => gs.size >= Math.max(2, Math.ceil(nG * 0.3)) && ((mapFreq.get(k) || 0) < 16384 * 0.4 || gs.size >= nG)).map(([k]) => k));
    // baldosas de curva y transiciones: cuentan como pista si la mayoría de sus píxeles son colores de la pista (y no del fondo)
    if (mode !== 'boat' && mode !== 'fly' && trackT.size) {
      const hists = new Map(), freq = new Map();
      for (let iz = 0; iz < 256; iz++) for (let ix = 0; ix < 256; ix++) { const q = lvl.surface((ix + .5) * lvl.size / 256, -(iz + .5) * lvl.size / 256), k = tkey(q); if (q.hist) hists.set(k, q.hist); freq.set(k, (freq.get(k) || 0) + 1); }
      const tp = new Float32Array(256), bp = new Float32Array(256); let tn = 0, bn = 0;
      for (const k of trackT) { const h = hists.get(k); if (h) { for (let c = 0; c < 256; c++) tp[c] += h[c]; tn++; } }
      for (const [k] of [...freq].filter(([k]) => !trackT.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 3)) { const h = hists.get(k); if (h) { for (let c = 0; c < 256; c++) bp[c] += h[c]; bn++; } }
      if (tn && bn) for (const [k, h] of hists) if (!trackT.has(k)) {
        let f = 0; for (let c = 0; c < 256; c++) if (h[c] && tp[c] / tn > bp[c] / bn) f += h[c];
        if (f / 256 > 0.4) trackT.add(k);
      }
    }
    const wet = new Uint8Array(W * H);   // 1 = en la pista (para la lancha: en el agua)
    if (mode !== 'fly') for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const x = x0 + ix + 0.5, z = z0 + iz + 0.5, i = iz * W + ix, q = lvl.surface(x, z);
      if (mode === 'boat' ? q.type === 'agua' : trackT.has(tkey(q)) || (mode === 'hover' && q.type === 'agua')) { wet[i] = 1; if (mode === 'boat' || q.type === 'agua') continue; }
      lvl.terrain(x, z, nrm); if (nrm[1] < (wet[i] ? 0.68 : mode === 'boat' ? 0.97 : 0.8)) grid[i] = 1;   // la lancha: cualquier cuesta fuera del agua es pared (no subir montañas)
    }
    // si la "pista" ocupa casi todo el mapa (Marte: todo es la misma roca), la pista es una franja de 22 m alrededor del recorrido
    if (mode !== 'boat' && mode !== 'fly') { let nw = 0; for (let i = 0; i < W * H; i++) nw += wet[i];
      if (nw > W * H * 0.45) { wet.fill(0); const R0 = 22;
        for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], L = Math.hypot(B[0] - A[0], B[2] - A[2]), st = Math.ceil(L / 2);
          for (let j = 0; j <= st; j++) { const cx = Math.floor(A[0] + (B[0] - A[0]) * j / st - x0), cz = Math.floor(A[2] + (B[2] - A[2]) * j / st - z0);
            for (let dz = -R0; dz <= R0; dz++) for (let dx = -R0; dx <= R0; dx++) { if (dx * dx + dz * dz > R0 * R0) continue; const X = cx + dx, Z = cz + dz; if (X >= 0 && Z >= 0 && X < W && Z < H) wet[Z * W + X] = 1; } } } } }
    const landCost = mode === 'boat' ? 45 : mode === 'fly' ? 0 : 2.5;   // fuera de la pista cuesta más
    // distancia a la pared más cercana (en celdas, hasta 10) por BFS
    const dist = new Uint8Array(W * H).fill(255), q = new Int32Array(W * H); let qh = 0, qt = 0;
    for (let i = 0; i < W * H; i++) if (grid[i]) { dist[i] = 0; q[qt++] = i; }
    while (qh < qt) { const i = q[qh++], d = dist[i]; if (d >= 10) continue; const x = i % W, z = (i / W) | 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X; if (dist[j] > d + 1) { dist[j] = d + 1; q[qt++] = j; } } }
    // distancia al borde de la pista (para ir por el centro)
    const tdist = new Uint8Array(W * H).fill(255); { let h2 = 0, t2 = 0; const q2 = q;
      for (let i = 0; i < W * H; i++) if (!wet[i]) { tdist[i] = 0; q2[t2++] = i; }
      while (h2 < t2) { const i = q2[h2++], d = tdist[i]; if (d >= 15) continue; const x = i % W, z = (i / W) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X; if (tdist[j] > d + 1) { tdist[j] = d + 1; q2[t2++] = j; } } } }
    const centerUp = c => { for (let it = 0; it < 30; it++) { const x = c % W, z = (c / W) | 0; let best = c;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X; if (tdist[j] > tdist[best] && dist[j] >= 2) best = j; }
        if (best === c) break; c = best; } return c; };
    // por donde pasó la grabación del original también se puede (cuestas y saltos que la rejilla da por malos), menos donde atravesaba algo sólido; cuesta más, así que si hay un rodeo corto se prefiere
    const recCor = new Uint8Array(W * H); if (rec) { const no = new Set(); for (const i of BRR.lineBlocked(lvl, rec)) for (let k = -3; k <= 4; k++) no.add((i + k + rec.pts.length) % rec.pts.length);
      { const h = rec.pts.map(q => lvl.terrain(q.p[0], q.p[2])), n = h.length, D = 14; for (let i = 0; i < n; i++) { let a = -1e9, b = -1e9; for (let k = 1; k <= D; k++) { a = Math.max(a, h[(i - k + n) % n]); b = Math.max(b, h[(i + k) % n]); } if (h[i] < Math.min(a, b) - 4) for (let k = -2; k <= 2; k++) no.add((i + k + n) % n); } }   // ni por encima de un barranco (un coche lento no llega al otro lado): que lo rodee
      rec.pts.forEach((q, i) => { if (no.has(i)) return; const b = rec.pts[(i + 1) % rec.pts.length].p; for (let j = 0; j < 4; j++) { const x = q.p[0] + (b[0] - q.p[0]) * j / 4, z = q.p[2] + (b[2] - q.p[2]) * j / 4; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const c = cell(x + dx, z + dz); if (c >= 0) recCor[c] = 1; } } }); }
    let viaCor = false; const free = i => dist[i] >= 2 || recCor[i] === 1 || (viaCor && corridor[i] === 1);    // al menos 2 m de la pared; el pasillo del recorrido (que cruza vallas) solo si no hay otra manera de pasar
    const good = mode === 'fly' ? free : i => free(i) && wet[i] && dist[i] >= 2;   // puntos de paso sobre la pista
    const snap = (p) => { let c = cell(p[0], p[2]); if (c < 0) return -1; if (good(c)) return mode === 'fly' ? c : centerUp(c);
      const x = c % W, z = (c / W) | 0; for (let r = 1; r < 40; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X; if (good(j)) return mode === 'fly' ? j : centerUp(j); } return free(c) ? c : snapF(c); };
    const snapF = c => { const x = c % W, z = (c / W) | 0; for (let r = 1; r < 20; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X; if (free(j)) return j; } return c; };
    // A* entre puntos de paso (coste extra cerca de las paredes para ir por el centro)
    const HT = mode !== 'fly' && mode !== 'boat' && lvl.custom && lvl.custom.mx ? new Float32Array(W * H).fill(NaN) : null;
    const gS = new Float32Array(W * H), seen = new Int32Array(W * H), par = new Int32Array(W * H); let stamp = 0;
    const heap = [], push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p2 = (k - 1) >> 1; if (heap[p2][0] <= heap[k][0]) break; [heap[p2], heap[k]] = [heap[k], heap[p2]]; k = p2; } },
      pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    // zonas comunicadas entre sí: si la salida y el destino no están en la misma, no hace falta buscar (la búsqueda fallida recorría el mapa entero y tardaba segundos)
    const zone = new Int32Array(W * H); { let z = 0; for (let i0 = 0; i0 < W * H; i0++) { if (zone[i0] || !free(i0)) continue; z++; let a = 0, b = 0; q[b++] = i0; zone[i0] = z; while (a < b) { const i = q[a++], x = i % W, y = (i / W) | 0; for (const [dx, dz] of N8) { const X = x + dx, Y = y + dz; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (!zone[j] && free(j)) { zone[j] = z; q[b++] = j; } } } } }
    function astar(sc, gc) { let r = zone[gc] && [[0, 0], ...N8].some(([dx, dz]) => zone[sc + dx + dz * W] === zone[gc]) ? astar1(sc, gc) : null; const c0 = r ? gS[gc] : 1e9, dd = Math.hypot(sc % W - gc % W, ((sc / W) | 0) - ((gc / W) | 0));
      if (!r || c0 > dd * 9 + 150) { viaCor = true; const r2 = astar1(sc, gc); viaCor = false; if (r2 && gS[gc] < c0) r = r2; } return r; }   // (también si el rodeo libre es larguísimo)
    function astar1(sc, gc) {
      stamp++; heap.length = 0; const gx = gc % W, gz = (gc / W) | 0;
      const h = i => Math.hypot(i % W - gx, ((i / W) | 0) - gz);
      gS[sc] = 0; seen[sc] = stamp; par[sc] = -1; push(h(sc), sc); let it = 0;
      while (heap.length && it++ < 600000) {
        const [f0, i] = pop(); if (i === gc) break; if (f0 > gS[i] + h(i) + 0.02) continue;   // (entrada vieja: ya se llegó por un camino mejor)
        const x = i % W, z = (i / W) | 0, gi = gS[i];
        for (const [dx, dz, c] of N8) {
          const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X;
          if (!free(j)) continue;
          let up = 0; if (HT) { if (HT[i] !== HT[i]) HT[i] = lvl.terrain(x0 + x + 0.5, z0 + z + 0.5); if (HT[j] !== HT[j]) HT[j] = lvl.terrain(x0 + X + 0.5, z0 + Z + 0.5); const sl = (HT[j] - HT[i]) / c; if (sl > 0.42) up = Math.min(30, (sl - 0.42) * 45); }   // motocross: rodea las cuestas que la moto no sube
          const g = gi + c * (1 + up + Math.max(0, 6 - dist[j]) * 0.5 + (dist[j] < 2 ? 4 : 0) + (landCost && !wet[j] ? landCost : 0) + (wet[j] && tdist[j] < 5 ? (5 - tdist[j]) * 0.4 : 0));
          if (seen[j] !== stamp || g < gS[j]) { seen[j] = stamp; gS[j] = g; par[j] = i; push(g + h(j), j); }
        }
      }
      if (seen[gc] !== stamp) return null;
      const path = []; for (let i = gc; i >= 0; i = par[i]) { path.push(i); if (i === sc) break; } return path.reverse();
    }
    let cells = [], fails = 0;
    if (recWay) { way.length = 0; for (const w of recWay) { const c = cell(w.p[0], w.p[2]); if (c >= 0 && dist[c] >= 3) way.push(w); } }
    const MN = mode !== 'fly' && (BRR.MAPAS || {})[lvl.name];   // mapas nuevos: los puntos del recorrido ya van por el centro de la pista (buscarles el centro de la explanada los sacaba de ella)
    let wc = MN ? P.map(p => { const a = cell(p[0], p[2]), b = snap(p); return b >= 0 && Math.hypot(a % W - b % W, ((a / W) | 0) - ((b / W) | 0)) < 5 ? b : snapF(a); }) : way.map(w => w.rec ? cell(w.p[0], w.p[2]) : snap(w.p));
    // mapas de drift (terreno propio): la carretera se conoce entera, así que se va por ella punto a punto (en las horquillas juntas la búsqueda daba media vuelta)
    const HD = mode !== 'fly' && lvl.custom && lvl.custom.hd && lvl.roadSS; if (HD) { const S = lvl.roadSS, k = lvl.size / 256, st = Math.max(1, Math.round(16 / (S.total / S.length))); wc = []; for (let i = 0; i + st / 2 < S.length; i += st) { const c = snapF(cell(S[i].x * k, -S[i].z * k)); if (c >= 0 && c !== wc[wc.length - 1]) wc.push(c); } }
    // fuera los puntos de paso en callejones sin salida: si para seguir hay que volver por donde se ha venido, ese punto sobra (los rivales se metían, tenían que dar la vuelta y se atascaban)
    // (en los mapas nuevos no: sus puntos van todos por el centro de la pista, y quitándolos los rivales atajaban por el foro de Roma)
    if (mode !== 'fly' && !HD && !MN) { const memo = new Map(), go = (a, b) => { const k = a + '_' + b; if (!memo.has(k)) memo.set(k, a === b ? [a] : astar(a, b)); return memo.get(k); };
      wc = wc.filter(c => c >= 0); const near = (a, b) => Math.abs(a % W - b % W) < 5 && Math.abs(((a / W) | 0) - ((b / W) | 0)) < 5;
      for (let round = 0; round < 12; round++) { let cut = 0;
        for (let k = 0; k < wc.length && wc.length > 4; k++) { const n = wc.length, a = wc[(k - 1 + n) % n], c = wc[k], b = wc[(k + 1) % n], i1 = go(a, c), o1 = go(c, b);
          if (!i1 || !o1) { if (recWay && go(a, b)) { wc.splice(k, 1); k--; cut++; } continue; }
          let ov = 0; const m = Math.min(i1.length, o1.length); while (ov < m && near(i1[i1.length - 1 - ov], o1[ov])) ov++;
          const turn = ov >= Math.min(12, m - 1) && ov > 5, dir = go(a, b);
          if (dir && (turn || i1.length + o1.length > dir.length * 1.8 + 25)) { wc.splice(k, 1); k--; cut++; } }
        if (!cut) break; } }
    for (let k = 0; k < wc.length; k++) {
      const a = wc[k], b = wc[(k + 1) % wc.length]; if (a < 0 || b < 0 || a === b) continue;
      const pth = astar(a, b);
      if (pth) cells.push(...(cells.length ? pth.slice(1) : pth));
      else { cells.push(a, b); fails++; }
    }
    let pts = cells.map(i => [x0 + (i % W) + 0.5, 0, z0 + ((i / W) | 0) + 0.5]);
    // suavizado y remuestreo cada 3 m
    for (let it = 0; it < 10; it++) pts = pts.map((p, k) => { const a = pts[(k - 2 + pts.length) % pts.length], b = pts[(k + 2) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, 0, (a[2] + 2 * p[2] + b[2]) / 4]; });    for (let it = 0; it < 10; it++) pts = pts.map((p, k) => { const a = pts[(k - 2 + pts.length) % pts.length], b = pts[(k + 2) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, 0, (a[2] + 2 * p[2] + b[2]) / 4]; });
    // trazada de carreras: se tensa la línea (menos curvatura, recorta por dentro) sin salirse de la pista ni acercarse a paredes
    { const narrow = lvl.roadDist && lvl.custom && lvl.custom.kind === 'kart' ? lvl.roadHalf - 1.8 : 0;   // karting: la trazada no sale del asfalto (la pista es estrecha y hay barreras al lado)
      // karting: cada punto de la trazada se mide contra SU tramo de pista (seguido en orden), no contra el más cercano: si no, en los circuitos con tramos muy juntos la trazada se cuela por el césped de en medio
      const n = pts.length, home = new Int32Array(n), segOK = !!(narrow && lvl.roadSeg);
      if (segOK) { let k = lvl.roadSegFirst(pts[0][0], pts[0][2]); for (let i = 0; i < n; i++) { k = lvl.roadSeg(pts[i][0], pts[i][2], k, 12).k; home[i] = k; } }
      const rd = (x, z, i) => segOK ? lvl.roadSeg(x, z, home[i], 14).d : lvl.roadDist(x, z);
      const ok = (x, z, i) => { const c = cell(x, z); return c >= 0 && dist[c] >= 3 && (mode === 'fly' || wet[c] || !landCost) && (mode !== 'fly' || dist[c] >= 3) && (!narrow || rd(x, z, i) <= narrow); };
      for (let it = 0; it < 80; it++) for (let k = 0; k < n; k++) {
        const a = pts[(k - 1 + n) % n], b = pts[(k + 1) % n], p = pts[k], tx = (a[0] + b[0]) / 2, tz = (a[2] + b[2]) / 2;
        const nx = p[0] + (tx - p[0]) * 0.5, nz = p[2] + (tz - p[2]) * 0.5;
        if (ok(nx, nz, k)) { p[0] = nx; p[2] = nz; }
      }
      if (narrow && segOK) pts.forEach((p, i) => { const r = lvl.roadSeg(p[0], p[2], home[i], 14); if (r.d > narrow) { const f = narrow / r.d; p[0] = r.x + (p[0] - r.x) * f; p[2] = r.z + (p[2] - r.z) * f; } });
      else if (narrow) for (const p of pts) { const q = lvl.roadNear(p[0], p[2]); if (q.d > narrow && q.d < 1e8) { const f = narrow / q.d; p[0] = q.x + (p[0] - q.x) * f; p[2] = q.z + (p[2] - q.z) * f; } }   // karting: lo que quede fuera del asfalto (atajos por el césped), de vuelta a la pista
    }
    const step = 3, res = []; { let carry = 0;
      for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[2] - a[2]);
        let d = carry; while (d < L) { const f = d / L; res.push([a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f]); d += step; } carry = d - L; } }
    const N = res.length;
    const out = res.map((p, k) => { const c = cell(p[0], p[2]), d = c >= 0 ? dist[c] : 5, pr = race.project(p);
      const kr = lvl.roadDist && lvl.custom && lvl.custom.kind === 'kart' ? Math.max(0.6, lvl.roadHalf - 1.2 - lvl.roadDist(p[0], p[2])) : 99;   // karting: el hueco para adelantar, dentro del asfalto
      return { p, w: 30, vh: lvl.courseV[pr.i] || 3000, roomL: Math.min(kr, Math.max(0, d - 2)), roomR: Math.min(kr, Math.max(0, d - 2)), s: pr.s }; });
    out.forEach((q2, k) => { const nx = out[(k + 1) % N].p; q2.t = V.norm([nx[0] - q2.p[0], 0, nx[2] - q2.p[2]]); });
    const cmask = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) cmask[i] = corridor[i] === 1 && dist[i] < 3 ? 1 : 0;
    lvl.aiLine = lvl.aiLines[mode] = { mode, cache: { x0, z0, W, H, cmask }, pts: out, step, N, total: N * step, ms: Math.round(performance.now() - t0), dbg: { grid, dist, wet, W, H, x0, z0, fails }, corridorAt: (x, z) => { const c = cell(x, z); return c >= 0 && corridor[c] === 1 && dist[c] < 3; } };
    return lvl.aiLine;
  };
  // proyección sobre la trazada de la IA con continuidad
  BRR.aiProject = function (line, p, hint) {
    const N = line.N; let best = null;
    const idx = hint != null ? Array.from({ length: 31 }, (_, k) => (hint + k - 10 + N) % N) : Array.from({ length: N }, (_, k) => k);
    for (const i of idx) { const q = line.pts[i].p, d = (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2; if (!best || d < best.d) best = { d, i }; }
    return best;
  };
  // ¿pasa la trazada por todos los controles, en orden y vuelta tras vuelta? (devuelve los que se salta)
  BRR.lineMisses = function (lvl, line) { const q = new BRR.Race(lvl, 99), n = line.pts.length, c = { v: [0, 0, 0], forward: () => [1, 0, 0] }; q.phase = 'race'; let miss = 0;
    for (let k = 0; k <= 3 * n; k++) { const a = line.pts[k % n]; c.p = [a.p[0], lvl.terrain(a.p[0], a.p[2]), a.p[2]]; c.v = [a.t[0] * 20, 0, a.t[2] * 20]; q.update(0.15, c); if (k > n) miss += q.ev.filter(e => e.type === 'missed').length; q.ev.length = 0; }
    return miss + (q.lapTimes.length < 2 ? 1 : 0); };
  // tramos de una trazada que atraviesan algo sólido (el original dejaba a sus rivales cruzar vallas y casas; con físicas se quedaban empujando): se mide a la altura del coche sobre lo que pisa (rampas y puentes incluidos)
  BRR.lineBlocked = function (lvl, line, r = 0.8) { const P = line.pts, n = P.length, hit = []; const H = P.map(q => { const t = lvl.terrain(q.p[0], q.p[2]), h = BRR.raycast(lvl, [q.p[0], t + 3.4, q.p[2]], [0, -1, 0], 4); return h && h.t < 3.4 && Math.abs(h.n[1]) > 0.6 ? t + 3.4 - h.t : t; });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i].p, b = P[j].p, nx = -P[i].t[2] * r, nz = P[i].t[0] * r; let bad = 0;
      if ((lvl.rampas || []).some(q => { const dx = a[0] - q.c[0], dz = a[2] - q.c[2]; const x = dx * q.d[0] + dz * q.d[2]; return x > -q.l - 4 && x < q.l + 9 && Math.abs(dz * q.d[0] - dx * q.d[2]) < q.w + 1 && P[i].t[0] * q.d[0] + P[i].t[2] * q.d[2] > 0.8; })) continue;   /* subir por una rampa de salto no es chocar con ella (por eso en CITY2 y China se descartaban todas las trazadas que saltaban) */
      for (const o of [-1, 1]) { const A = [a[0] + nx * o, Math.max(H[i], H[j]) + 0.75, a[2] + nz * o], d = [b[0] - a[0], 0, b[2] - a[2]], L = Math.hypot(d[0], d[2]); if (L > 0.1 && L < 12 && BRR.objRay(lvl, A, [d[0] / L, 0, d[2] / L], L) < L) bad++; }
      if (bad) hit.push(i); }
    return hit; };
  // los que vuelan: altura a la que hay que ir en cada punto. Sale de la grabación del original (que pasa por debajo de los puentes y por dentro de los túneles), con sitio por arriba y por abajo,
  // y empezando a subir o a bajar con tiempo para no darse contra la ladera ni contra el dintel
  BRR.lineFly = function (lvl, line) { if (line.alt || !line.pts[0] || line.pts[0].h == null) return line; const P = line.pts, n = P.length, st = line.step || 3, F = new Float32Array(n), C = new Float32Array(n), Y = new Float32Array(n), at = i => ((i % n) + n) % n;
    for (let i = 0; i < n; i++) { const { p, t } = P[i], h = Math.max(P[i].h, lvl.terrain(p[0], p[2]) < P[i].h + 6 && !(lvl.tunnel && lvl.tunnel(p[0], p[2])) ? lvl.terrain(p[0], p[2]) + 1.5 : P[i].h); let f = -1e9, c = 1e9;
      for (const o of [-1.6, 0, 1.6]) { const q = [p[0] - t[2] * o, h, p[2] + t[0] * o], d = BRR.raycast(lvl, [q[0], h + .5, q[2]], [0, -1, 0], 60), u = BRR.raycast(lvl, q, [0, 1, 0], 25); if (d) f = Math.max(f, h + .5 - d.t); if (u) c = Math.min(c, h + u.t); }
      if (f < -1e8) f = lvl.terrain(p[0], p[2]); F[i] = f + 2.2; C[i] = c - 2.3; Y[i] = Math.max(F[i] + 1.2, h); if (C[i] < F[i]) C[i] = F[i]; Y[i] = Math.min(Y[i], C[i]); }
    // aire de sobra a los lados y a lo largo (ventana de ±6 m), y pendientes que el aparato puede seguir
    const F2 = F.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map(k => F[at(i + k)]))), C2 = C.map((_, i) => Math.min(...[-3, -2, -1, 0, 1, 2, 3].map(k => C[at(i + k)]))), pend = .34 * st;
    for (let i = 0; i < n; i++) Y[i] = Math.min(Math.max(Y[i], F2[i]), Math.max(C2[i], F2[i]));
    for (let v = 0; v < 2; v++) { for (let i = 2 * n - 1; i >= 0; i--) { const a = at(i); Y[a] = Math.min(Math.max(Y[a], Y[at(i + 1)] - pend), Math.max(C2[a], F2[a])); } for (let i = 0; i < 2 * n; i++) { const a = at(i); Y[a] = Math.min(Math.max(Y[a], Y[at(i - 1)] - pend), Math.max(C2[a], F2[a])); } }   // subir antes de la cuesta; no caer a plomo después
    for (let i = 2 * n - 1; i >= 0; i--) { const a = at(i); Y[a] = Math.max(Math.min(Y[a], Y[at(i + 1)] + pend * 1.4), F2[a]); }   // bajar antes del túnel
    // vuelo natural: no se copia cada bache del suelo ni cada meneo de la grabación. Se pasa por encima de los huecos cortos y se redondea todo (unos 50 m), sin tocar nunca ni el suelo ni los techos
    { const lo = F2.map((f, i) => Math.min(f + 1, Math.max(C2[i], f))), hi = C2.map((c, i) => Math.max(c, F2[i])), W = Math.round(21 / st); let A = Y.map((_, i) => { let m = -1e9; for (let k = -W; k <= W; k++) m = Math.max(m, Y[at(i + k)]); return Math.min(m, hi[i]); });
      for (let v = 0; v < 2; v++) for (let i = 2 * n - 1; i >= 0; i--) { const a = at(i); A[a] = Math.max(Math.min(A[a], A[at(i + 1)] + pend), lo[a]); }
      for (let it = 0; it < 160; it++) { const B = A.slice(); for (let i = 0; i < n; i++) A[i] = Math.min(Math.max((B[at(i - 1)] + 2 * B[i] + B[at(i + 1)]) / 4, lo[i]), hi[i]); }
      Y.set(A); }
    // sitio a los lados a esa altura
    const rm = [-1, 1].map(s => P.map((q, i) => { const o = [q.p[0], Y[i], q.p[2]], h = BRR.raycast(lvl, o, [-q.t[2] * s, 0, q.t[0] * s], 7); return Math.max(0, Math.min(3, (h ? h.t : 7) - 3)); }));
    P.forEach((q, i) => { const w = k => Math.min(...[-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8].map(j => rm[k][at(i + j)])); q.y = Y[i]; q.techo = C2[i] < 1e8 ? C2[i] : null; q.roomL = w(0); q.roomR = w(1); }); line.alt = true; return line; };
  // rampas de salto: la trazada que pasa cerca de una y en su sentido se endereza para cogerla por el centro (carrerilla recta, salto y vuelta suave a su sitio)
  BRR.lineRamps = function (lvl, line) { if (line.ramped || !(lvl.rampas || []).length || lvl.kanjo) return line; line.ramped = true; const antes = { pts: line.pts, N: line.N, total: line.total, vrec: line.vrec }, st = line.step || 3; let malo = null;
    for (const R of lvl.rampas) { const P = line.pts, n = P.length, ax = p => (p[0] - R.c[0]) * R.d[0] + (p[2] - R.c[2]) * R.d[2]; let b = 1e9, bi = 0; P.forEach((q, i) => { const d = Math.hypot(q.p[0] - R.c[0], q.p[2] - R.c[2]); if (d < b) { b = d; bi = i; } });
      if (b > 26 || P[bi].t[0] * R.d[0] + P[bi].t[2] * R.d[2] < 0.3) continue;
      const A0 = -R.l - 20, B0 = R.l + 14, at = i => P[((i % n) + n) % n]; let i0 = bi, i1 = bi; while (bi - i0 < 60 && ax(at(i0).p) > A0 - 24) i0--; while (i1 - bi < 60 && ax(at(i1).p) < B0 + 26) i1++;
      const a = at(i0), z = at(i1), S0 = [R.c[0] + R.d[0] * A0, 0, R.c[2] + R.d[2] * A0], E0 = [R.c[0] + R.d[0] * B0, 0, R.c[2] + R.d[2] * B0], Q = [];
      const herm = (p, t, q, u) => { const L = Math.hypot(q[0] - p[0], q[2] - p[2]), m = Math.max(2, Math.ceil(L / 1)); for (let k = 0; k < m; k++) { const s = k / m, s2 = s * s, s3 = s2 * s, h = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, 3 * s2 - 2 * s3, s3 - s2]; Q.push([0, 1, 2].map(j => h[0] * p[j] + h[1] * L * t[j] + h[2] * q[j] + h[3] * L * u[j])); } };
      herm(a.p, a.t, S0, R.d); herm(S0, R.d, E0, R.d); herm(E0, R.d, z.p, z.t); Q.push(z.p.slice());
      const res = []; let carry = st; for (let k = 0; k + 1 < Q.length; k++) { const p = Q[k], q = Q[k + 1], L = Math.hypot(q[0] - p[0], q[2] - p[2]); let d = carry; while (d < L) { res.push([p[0] + (q[0] - p[0]) * d / L, 0, p[2] + (q[2] - p[2]) * d / L]); d += st; } carry = d - L; }
      const nuevo = res.map(p => { let d = 1e9, w = a; for (let i = i0; i <= i1; i++) { const q = at(i), e = Math.hypot(q.p[0] - p[0], q.p[2] - p[2]); if (e < d) { d = e; w = q; } } const x = ax(p), rm = x > A0 - 4 && x < R.l + 4 ? Math.max(.4, R.w - 2.4) : Math.max(1, Math.min(w.roomL, w.roomR)); return { ...w, p, roomL: rm, roomR: rm }; });
      const resto = []; for (let i = i1; i <= i0 + n; i++) resto.push({ ...at(i) }); const N2 = [...nuevo, ...resto], NN = N2.length; N2.forEach((q, k) => { const w = N2[(k + 1) % NN].p, l = Math.hypot(w[0] - q.p[0], w[2] - q.p[2]) || 1; q.t = [(w[0] - q.p[0]) / l, 0, (w[2] - q.p[2]) / l]; });
      if (malo == null) malo = BRR.lineMisses(lvl, line) * 5 + BRR.lineBlocked(lvl, line).length; const v = { ...line, pts: N2, N: NN, total: NN * st }; const m2 = BRR.lineMisses(lvl, v) * 5 + BRR.lineBlocked(lvl, v).length; if (m2 > malo) continue; malo = m2;
      line.pts = N2; line.N = NN; line.total = NN * st; line.jumps = null; line.conRampa = (line.conRampa || 0) + 1; }
    return line; };
  // saltos de barranco de una trazada: donde el suelo cae más de 4 m y vuelve a subir antes de 55 m. De cada uno: punto de despegue, anchura y velocidad que hace falta para llegar al otro lado
  BRR.lineJumps = function (lvl, line) { if (line.jumps) return line.jumps; const P = line.pts, n = P.length, st = line.step || 3, J = [], G = 9.81;
    const H = P.map(q => { const t = lvl.terrain(q.p[0], q.p[2]), h = BRR.raycast(lvl, [q.p[0], t + 8, q.p[2]], [0, -1, 0], 8.5); return h && h.t < 8 && Math.abs(h.n[1]) > 0.6 ? t + 8 - h.t : t; }), at = i => H[((i % n) + n) % n];
    for (let i = 0; i < n; i++) { if (!(at(i + 2) < at(i) - 4 && at(i - 1) > at(i) - 2.5 && at(i + 1) < at(i) - 0.7)) continue;
      let lo = 1e9, e = 0; for (let k = 1; k * st <= 55; k++) { const h = at(i + k); lo = Math.min(lo, h); if (h > lo + 3 && at(i + k + 1) - h < 1.6) { e = k; break; } } if (!e) continue;
      const w = e * st, dy = at(i + e) - at(i), sl = Math.atan2(at(i) - at(i - 3), 3 * st); let v = 6; for (; v < 90; v++) { const vx = v * Math.cos(sl), t = w / vx; if (v * Math.sin(sl) * t - G * t * t / 2 >= dy) break; }
      J.push({ i, w, dy: +dy.toFixed(1), v }); i += e; }
    return line.jumps = J; };
  // sitio libre a cada lado de una trazada grabada (si a 1,5 o 3 m hay una valla, el piloto no se desplaza hacia ahí; se avisa 35 m antes: p. ej. las rampas de Australia, con el resto de la calle cortada)
  BRR.lineRoom = function (lvl, line) { const P = line.pts, n = P.length; for (const sg of [-1, 1]) { const room = new Float32Array(n).fill(2.5);
      for (const [o, rm] of [[3, 1.2], [1.6, 0.2]]) { const Q = P.map(q => ({ p: [q.p[0] - q.t[2] * o * sg, 0, q.p[2] + q.t[0] * o * sg], t: q.t })); for (const i of BRR.lineBlocked(lvl, { pts: Q }, 0.5)) for (let k = -12; k <= 1; k++) { const j = (i + k + n) % n; room[j] = Math.min(room[j], rm); } }
      P.forEach((q, i) => { q[sg > 0 ? 'roomR' : 'roomL'] = Math.min(sg > 0 ? q.roomR : q.roomL, room[i]); }); } return line; };
  // caché en IndexedDB de la trazada (tarda unos segundos en calcularse la primera vez)
  const AIV = 'v25';   // v15: trazadas de karting medidas contra su propio tramo (circuitos con tramos muy juntos)
  // (antes) v13:   // v13: suelo, objetos apoyados y lanchas sin montañas: las trazadas se recalculan
  const aidb = () => new Promise((ok, ko) => { const r = indexedDB.open('brr_ai', 1); r.onupgradeneeded = () => r.result.createObjectStore('l'); r.onsuccess = () => ok(r.result); r.onerror = ko; });
  const rle = a => { const o = []; let v = a[0], n = 0; for (let i = 0; i < a.length; i++) { if (a[i] === v) n++; else { o.push(n); v = a[i]; n = 1; } } o.push(n); return { first: a[0], runs: o }; };
  const unrle = (r, len) => { const a = new Uint8Array(len); let v = r.first, i = 0; for (const n of r.runs) { if (v) a.fill(1, i, i + n); i += n; v ^= 1; } return a; };
  const attach = L => { const { x0, z0, W, H, cmask } = L.cache; L.corridorAt = (x, z) => { const ix = Math.floor(x - x0), iz = Math.floor(z - z0); return ix >= 0 && iz >= 0 && ix < W && iz < H && cmask[iz * W + ix] === 1; }; return L; };
  // los mapas nuevos se retocan de una versión a otra: su trazada se guarda con una huella del recorrido, el relieve y los obstáculos (con solo el nombre, los rivales seguían el recorrido viejo guardado en cada ordenador)
  const aiKey = (lvl, mode) => { let k = AIV + ':' + (lvl.aiKey || lvl.name); if ((BRR.MAPAS || {})[lvl.name]) { let h = 2166136261; const m = v => { h = Math.imul(h ^ Math.round(v * 10), 16777619); };
      for (const p of lvl.course) { m(p[0]); m(p[2]); m(lvl.terrain(p[0], p[2])); } m(lvl.collider.T.length); k += '#' + (h >>> 0).toString(36); } return k + ':' + mode; };
  BRR.loadAILine = async function (lvl, mode) { if (lvl.kanjo) return false;   /* Kanjo Loop: la línea se calcula al momento (es el centro de la autopista) */
    try { const db = await aidb(), key = aiKey(lvl, mode);
      const v = await new Promise(ok => { const r = db.transaction('l').objectStore('l').get(key); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
      if (!v) return false;
      const L = { ...v, cache: { ...v.cache, cmask: unrle(v.cache.cmask, v.cache.W * v.cache.H) } }; attach(L);
      lvl.aiLines = lvl.aiLines || {}; lvl.aiLines[mode] = L; return true;
    } catch (e) { return false; }
  };
  BRR.saveAILine = async function (lvl, mode) {
    const L = (lvl.aiLines || {})[mode]; if (!L) return;
    try { const db = await aidb(), key = aiKey(lvl, mode);
      const v = { mode, pts: L.pts, step: L.step, N: L.N, total: L.total, cache: { ...L.cache, cmask: rle(L.cache.cmask) } };
      db.transaction('l', 'readwrite').objectStore('l').put(v, key);
    } catch (e) { }
  };
  // velocidad máxima en cada punto: agarre lateral en curva y distancia de frenada hasta la siguiente curva
  const SURF_MU = { asfalto: 1.0, tierra: 0.9, arena: 0.78, nieve: 0.7, agua: 0.6 };
  BRR.aiProfile = function (line, car, P) {
    const N = line.N, st = line.step, vtop = (car.def.agile ? Math.min(car.topSpeed, 34) : car.topSpeed) * P.pace * (car.K.fly ? 1.1 : 1);   /* (la moto de cross pasa poco de 120 km/h en la tierra: el ritmo de cada dificultad se cuenta desde ahí) */
   
    const mu = (car.K.fly ? 2.5 : car.K.boat ? 1.0 : car.K.thrust ? 0.95 : 1.0) * P.corner * (car.aiK > 1 ? 1.12 : 1) * (car.gpMode ? (car.def.name === 'F1' ? 1.6 : 1.32) : car.kartMode ? 1.45 : 1), out = new Float32Array(N);   // karting: al límite del agarre (derrapa un poco al entrar)   // GP: gomas de carreras y apoyo aerodinámico
    for (let i = 0; i < N; i++) {
      const kw = car.fina ? 2 : 5, a = line.pts[(i - kw + N) % N].t, b = line.pts[(i + kw) % N].t, ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[2] * b[2])));
      // agarre del suelo en ese punto (arena, nieve... agarran menos que el asfalto): la curva se toma más despacio
      let ms = 1; if (!car.K.fly && !car.K.floats && car.lvl && car.lvl.surface) { const p = line.pts[i].p, sf = car.lvl.surface(p[0], p[2]); ms = SURF_MU[sf ? sf.type : 'asfalto'] || 0.95; }
      const k = ang / (2 * kw * st);
      if (car.fina) { let v = vtop; const pk = (car.kartMode ? 0.8 : 0.76) * P.corner / BRR.AI_PROFILES.experto.corner; for (let q = 0; q < 12 && k > 1e-5; q++) v = Math.min(vtop, (v + Math.sqrt(pk * ms * car.latMax(v) / k)) / 2); out[i] = v; continue; }   // GP, F1 y karting: lo que aguantan de verdad las gomas, con el apoyo aerodinámico
      out[i] = Math.min(vtop, Math.sqrt(mu * ms * 9.81 / Math.max(k, 1e-5)));
    }
    // límite de la dirección: a más velocidad, menos ángulo de giro (como en el original); no se puede entrar a una curva
    // más rápido de lo que deja girar el volante a esa velocidad
    if (!car.K.fly && !car.K.yaw && !car.fina && car.def && car.def.steer) { const L = car.wheelBase * (car.W.length > 4 && car.W.every(w => w.steer) ? 0.5 : 1), kmax = [], SK = BRR.SPEED_K || 1;
      for (let v = 0; v <= 70; v++) { const def = car.def, sp = v / SK, [s1, a1, s2, a2] = def.steer, tt = Math.min(1, Math.max(0, (sp - s1) / (s2 - s1))); kmax.push(Math.tan((a1 + (a2 - a1) * tt) / 0x280 * 0.55 * (car.kartMode ? 1.2 / (1 + (v / 30) ** 2) + 0.1 : 1)) / L); }   // kart de karting: su dirección cambia con la velocidad
      for (let i = 0; i < N; i++) { const a = line.pts[(i - 5 + N) % N].t, b = line.pts[(i + 5) % N].t, ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[2] * b[2]))), k = ang / (10 * st) * 1.25;
        let v = Math.min(70, Math.floor(out[i])); while (v > 7 && kmax[v] < k) v--; out[i] = Math.min(out[i], Math.max(7, v)); } }
    const brake = 6.5 * Math.min(1.2, P.corner) * (car.gpMode ? (car.def.name === 'F1' ? 3.4 : 2.4) : car.kartMode ? 1.5 : 1) * (P.brakeK || 1); out.brake = brake;   // brakeK: cada piloto apura la frenada a su manera   // en GP frenan mucho más fuerte (y el F1 más aún): la frenada empieza más tarde
    for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) { const j = (i + 1) % N; out[i] = Math.min(out[i], Math.sqrt(out[j] * out[j] + 2 * brake * st)); }
    for (let i = 0; i < N; i++) out[i] = Math.max(7, out[i]);
    out.vtop = vtop; return out;
  };
  BRR.aiAt = function (line, s) {
    if (!Number.isFinite(s)) s = 0;   // (coche con la física rota: no tumbar la carrera)
    const N = line.N, f = ((s / line.step) % N + N) % N, i = Math.floor(f), u = f - i, a = line.pts[i], b = line.pts[(i + 1) % N];
    return { p: V.add(a.p, V.mul(V.sub(b.p, a.p), u)), t: V.norm(V.add(V.mul(a.t, 1 - u), V.mul(b.t, u))), w: a.w, vh: a.vh, roomL: Math.min(a.roomL, b.roomL), roomR: Math.min(a.roomR, b.roomR) };
  };
  // personalidades
  // pace: ritmo · corner: velocidad en curva · cut: cuánto recorta por el interior · react: retraso de reacción (s)
  // wobble: imprecisión del volante · mistake: despistes por minuto · aggro: busca el contacto · overtake: ganas de adelantar
  BRR.AI_PROFILES = {
    experto:      { name: 'Experto',      pace: 1.03, corner: 1.08, cut: 0.55, react: 0.06, wobble: 0.02, mistake: 0.2, aggro: 0.2, overtake: 0.8, laneJitter: 0.05 },
    agresivo:     { name: 'Agresivo',     pace: 1.02, corner: 1.12, cut: 0.35, react: 0.10, wobble: 0.06, mistake: 1.0, aggro: 1.0, overtake: 1.0, laneJitter: 0.15 },
    torpe:        { name: 'Torpe',        pace: 0.96, corner: 0.95, cut: 0.10, react: 0.25, wobble: 0.16, mistake: 3.0, aggro: 0.3, overtake: 0.4, laneJitter: 0.25 },
    prudente:     { name: 'Prudente',     pace: 0.95, corner: 0.90, cut: 0.25, react: 0.12, wobble: 0.03, mistake: 0.3, aggro: 0.0, overtake: 0.3, laneJitter: 0.05 },
    imprevisible: { name: 'Imprevisible', pace: 1.00, corner: 1.00, cut: 0.30, react: 0.15, wobble: 0.08, mistake: 1.5, aggro: 0.5, overtake: 0.7, laneJitter: 0.45 },
  };
  BRR.AIDriver = class {
    constructor(car, race, skill, lane, profile = 'experto') {
      race.ai = true;   // a los rivales se les da algo de margen en los controles: si rozaban uno sin tocarlo repetían la vuelta entera
      this.car = car; this.race = race; this.skill = skill; this.baseLane = lane; this.lane = lane;
      // todos los pilotos tienen todas las conductas (conducir bien, atacar, defender, chocar, equivocarse); cambia cuánto y cuándo.
      // Base de experto con variación propia de cada piloto; los «momentos» (ataque, defensa, despiste) aparecen y se van solos durante la carrera
      const E = BRR.AI_PROFILES.experto, R = (a, b) => a + Math.random() * (b - a);
      this.base = { name: '', pace: E.pace * R(0.97, 1.01), corner: E.corner * R(0.94, 1.02), cut: R(0.3, 0.6), react: R(0.06, 0.13), wobble: R(0.02, 0.06), mistake: R(0.3, 1.6), aggro: R(0.15, 0.7), overtake: R(0.5, 0.95), laneJitter: R(0.05, 0.25), defend: R(0.2, 0.8) };
      this.P = { ...this.base }; this.profile = 'mixto'; this.mood = null; this.moodT = R(8, 30);
      this.reset();
    }
    reset() {
      this.nitro0 = null; this.runT = 0; this.stuckT = 0; this.lastS = null; this.revT = 0; this.offT = 0; this.steerOut = 0; this.mistakeT = 0; this.mistake = null;
      this.laneT = 0; this.laneTarget = this.baseLane; this.rubber = 1; this.phase = Math.random() * 6.28; this.fails = 0;
    }
    // others: los demás coches (para adelantar o embestir); player: el coche del jugador (rubber banding)
    control(dt, others = [], playerScore = null) {
      const car = this.car, race = this.race, inp = { steer: 0, throttle: 0, brake: 0, handbrake: false, pitchAir: 0 };
      // ---- estilo de carreras: cada modo a su manera ----
      //  GP (GT): carrera agresiva: apuran la frenada, se tiran al interior, se defienden y a veces se pasan
      //  F1: profesionales: precisos, casi sin errores, adelantan con rebufo y limpio, un solo movimiento para defender y dejan sitio
      //  Karting: locura: frenan tardísimo, derrapan, se meten por cualquier hueco y se tocan
      if (car.gpMode) { if (!this.gpSet) { this.gpSet = true; const E = BRR.AI_PROFILES.experto, r = (a, b) => a + Math.random() * (b - a), F1 = car.def.name === 'F1';
          this.P = F1 ? { ...E, name: '', mistake: 0.08, defend: r(0.35, 0.65), pace: E.pace * r(0.98, 1.02), overtake: r(0.6, 0.9), aggro: 0.1, cut: r(0.5, 0.65), wobble: 0.01, laneJitter: 0.03, brakeK: r(1.0, 1.06) }
                      : { ...E, name: '', mistake: r(0.5, 1.4), defend: r(0.4, 1), pace: E.pace * r(0.975, 1.025), overtake: r(0.75, 1), aggro: r(0.3, 0.8), cut: r(0.4, 0.65), wobble: 0.03, laneJitter: 0.12, brakeK: r(0.98, 1.14) };
          this.S = F1 ? { draft: 1.06, gap: 1.25, rate: 2.0, dive: 0.25, diveK: 1.02, room: 1.1, defHold: 4, defMove: 0.35, stagger: 0.2, moods: false, flick: 0.15 }
                      : { draft: 1.05, gap: 0.85, rate: 2.5, dive: 0.75, diveK: 1.045, room: 0.6, defHold: 1.6, defMove: 0.5, stagger: 0.32, moods: true, flick: 0.45 };
          this.base = { ...this.P }; this.kA = F1 ? 0.012 : 0.035; this.kPh = [Math.random() * 7, Math.random() * 7]; this.kLap = 0;
          this.vprof = null; this.skill = Math.min(1.08, this.skill + 0.05); } }
      else if (car.kartMode && !this.kartSet) { this.kartSet = true; const r = Math.random;   // karting: pilotos de carne y hueso: cada uno con su manera de trazar, se pasan de frenada a veces y derrapan
        this.base = this.P = { ...this.P, corner: (this.P.corner || 1) * (0.97 + r() * 0.08), cut: 0.15 + r() * 0.5, mistake: 2.5 + r() * 2, overtake: 0.8 + r() * 0.2, laneJitter: 0.18 + r() * 0.2, wobble: Math.max(0.04, this.P.wobble || 0), brakeK: 0.95 + r() * 0.25, defend: 0.2 + r() * 0.5 };
        this.S = { draft: 1.045, gap: 0.72, rate: 3, dive: 1, diveK: 1.06, room: 0.3, defHold: 1, defMove: 0.45, stagger: 0.4, moods: true, flick: 0 };
        this.kA = 0.05 + r() * 0.05; this.kPh = [r() * 7, r() * 7]; this.kLap = 0; this.vprof = null;
        if (this.skill < 0.9) { this.skill *= 0.87; this.base.mistake *= 1.4; this.base.brakeK *= 0.92; this.kA *= 0.7; } }   /* karting en fácil: bastante más lentos (se les podía ganar a duras penas) */
      if (race.phase === 'race' && (!car.gpMode || (this.S && this.S.moods))) { this.moodT -= dt; if (this.moodT <= 0) {   // cambia de «momento»: casi siempre conducir bien; a ratos atacar o defender
          const b = this.base, r = Math.random(); this.mood = r < 0.22 + b.aggro * 0.2 ? 'ataque' : r < 0.45 ? 'defensa' : null; this.moodT = this.mood ? 5 + Math.random() * 9 : 10 + Math.random() * 30;
          this.P = this.mood === 'ataque' ? { ...b, aggro: Math.min(1, b.aggro + 0.5), overtake: 1, corner: b.corner * 1.03, mistake: b.mistake * 1.6 } : this.mood === 'defensa' ? { ...b, defend: 1, overtake: b.overtake * 0.6 } : { ...b }; } }
      const P = this.P;
      if (race.phase === 'countdown') { inp.handbrake = true; this.startLane = null; this.startM = null; return inp; }
      if (race.phase === 'finished') { const sp = car.speed(); inp.brake = sp > 1.2 ? 0.5 : 0; inp.throttle = 0; inp.handbrake = sp <= 1.2; return inp; }   // al acabar: frena hasta pararse (el freno con el coche parado era marcha atrás)
      const line = this.line || (this.line = BRR.buildAILine(car.lvl, race, BRR.aiMode(car)));
      if (this.ritmo === undefined) { this.ritmo = ((BRR.MAPAS || {})[car.lvl.name] || {}).ritmo || null; car.aiK = this.ritmo && this.ritmo[car.def.name] || 1; }   // mapas donde los rivales se quedaban cortos (Brasil: el Quad 6x6 no pasaba de 65 km/h): algo más de motor, solo para ellos
      let pj = BRR.aiProject(line, car.p, this.li); if (pj.d > 900) { const hd = this.li != null && car.lvl.custom && car.lvl.custom.hd; pj = null; if (hd) { const N = line.N, w = Math.min(80, N >> 2); for (let k = -w; k <= w; k++) { const i = (this.li + k + N) % N, q = line.pts[i].p, d = (car.p[0] - q[0]) ** 2 + (car.p[2] - q[2]) ** 2; if (!pj || d < pj.d) pj = { d, i }; } if (pj.d > 14400) pj = null; }   // salido de pista: se vuelve al mismo tramo, no a otro que pase cerca
        if (!pj) pj = BRR.aiProject(line, car.p, null); } this.li = pj.i;
      const v = Math.max(0, car.speed()), s = pj.i * line.step;
      if (car.K.fly) { car.flyY = null; if (line.alt) { const N = line.N, k = Math.round(v * .25 / line.step), q = line.pts[(pj.i + k) % N], q2 = line.pts[(pj.i + k + 3) % N]; car.flyY = q.y; car.flyV = (q2.y - q.y) / (3 * line.step) * v; } }   /* altura que toca y lo que está subiendo o bajando */
      car.ghost = line.corridorAt(car.p[0], car.p[2]) && this.hidden();   // vallas finas de su pasillo: solo las atraviesa si nadie lo ve (a la vista choca como todos)
      const here = BRR.aiAt(line, s), half = Math.max(0, Math.min(here.w / 2 - 3, 6));
      // rubber banding suave: según la distancia (en controles) al jugador
      if (playerScore != null) {
        const gap = race.score() - playerScore;                 // >0: va por delante del jugador
        const want = gap > 0 ? 1 - Math.min(1, gap * 0.5) * (this.skill > 0.955 ? 0.015 : this.skill > 0.905 ? 0.045 : 0.08) : 1;   /* (en difícil casi no esperan al jugador) */   // por detrás ya no acelera de más (era injusto)
        this.rubber += (want - this.rubber) * Math.min(1, dt * 0.5);
      }
      // curva por delante: sentido y fuerza
      const near = BRR.aiAt(line, s + 6), far = BRR.aiAt(line, s + 20 + v * 1.2);
      const turnSign = Math.sign(near.t[0] * far.t[2] - near.t[2] * far.t[0]);   // + = curva a la derecha
      const turn = Math.acos(Math.max(-1, Math.min(1, V.dot(near.t, far.t))));
      // carril: propio + variaciones de la personalidad + recorte por el interior de la curva
      this.laneT -= dt;
      if (this.laneT <= 0) { this.laneT = 2 + Math.random() * 4; this.laneTarget = Math.max(-0.7, Math.min(0.7, this.baseLane + (Math.random() - .5) * 2 * P.laneJitter)); }
      let lane = this.S && !(car.lvl && car.lvl.kanjo) ? this.laneTarget * 0.22 : this.laneTarget + turnSign * P.cut * Math.min(1, turn * 1.5) * 0.8;   // (GP, F1 y karting: la trazada ya va por el sitio bueno)
      const KJL = car.lvl && car.lvl.kanjo ? [-0.92, -0.31, 0.31, 0.92] : null;   // Kanjo Loop: cuatro carriles; cada piloto lleva el suyo y cambia de vez en cuando
      if (KJL) { if (this.kjLane == null) { this.kjLane = (BRR.AIDriver._kj = ((BRR.AIDriver._kj || 0) + 1)) % 4; this.kjT = 6 + Math.random() * 14; }
        this.kjT -= dt; if (this.kjT <= 0) { this.kjT = 7 + Math.random() * 16; this.kjLane = Math.max(0, Math.min(3, this.kjLane + (Math.random() < 0.5 ? -1 : 1))); }
        lane = KJL[this.kjLane]; }
      // salida limpia: los primeros segundos cada uno mantiene su fila de la parrilla y nadie va a por nadie (sin peloteras)
      const clean = race.t < (this.S ? 8 : 6);   // (en carreras, hasta pasar la primera frenada)
      if (this.startLane == null) { const d0 = V.sub(car.p, here.p); this.startLane = Math.max(-0.9, Math.min(0.9, (d0[0] * -here.t[2] + d0[2] * here.t[0]) / Math.max(1.5, half))); this.lane = this.startLane; }
      if (clean) { const k = Math.min(1, Math.max(0, this.S ? (race.t - 5) / 3 : (race.t - 3.5) / 2.5));   /* carreras: cada uno en su fila hasta después de la primera frenada */ lane = this.startLane * (1 - k) + lane * k; }
      // tráfico: al tener a alguien delante, decidir por dónde adelantar y mantenerlo unos segundos (antes se decidía cada fotograma y nunca pasaba);
      // rebufo: siguiendo de cerca se va algo más rápido (así se le da caza); solo se frena si está justo delante en la misma línea y muy cerca
      let blockSpeed = null; this.passT = Math.max(0, (this.passT || 0) - dt); this.draft = false;
      const S = this.S || null; let passing = false;
      if (S) {   // ---------- carreras (GP, F1, karting): distancia de seguridad, adelantamientos decididos, defensa y sitio para el de al lado ----------
        const hw = car.def.box.h[0], hl = car.def.box.h[2], bd = (this.vprof && this.vprof.brake) || 8, nH = [-here.t[2], 0, here.t[0]];
        const myOff = (car.p[0] - here.p[0]) * nH[0] + (car.p[2] - here.p[2]) * nH[2], roomOf = sd => Math.max(1, Math.min(half, sd > 0 ? here.roomR : here.roomL));
        const vAhead = this.vprof ? this.vprof[(Math.floor(s / line.step) + Math.round((10 + v * 0.9) / line.step)) % line.N] : 1e9, braking = vAhead < v - 1.5;   // se acerca una frenada
        let tgt = null, sep = null; const busy = [false, false]; this.defT = Math.max(0, (this.defT || 0) - dt);
        for (const o of others) { if (o === car || o.out) continue;
          const d = V.sub(o.p, car.p); if (Math.abs(d[1]) > 3) continue;
          const ahead = V.dot(d, here.t), side = d[0] * nH[0] + d[2] * nH[2], vo = V.dot(o.v, here.t), ow = o.def && o.def.box ? o.def.box.h[0] : hw, lap = hw + ow + 0.25, cl = v - vo;
          if (ahead > 3 && ahead < 32 && Math.abs(side) < lap + 0.4) this.draft = true;   // rebufo
          if (Math.abs(ahead) < hl * 2 + 1.2 && Math.abs(side) < lap + 1.8) { busy[side > 0 ? 1 : 0] = true;   // rueda con rueda: dejarle sitio (cada modo, el suyo)
            const want = lap + S.room, rl = (o.v[0] - car.v[0]) * nH[0] + (o.v[2] - car.v[2]) * nH[2], ps = Math.abs(side + rl * 0.7) < Math.abs(side) ? side + rl * 0.7 : side;   // (con lo que se van a acercar en 0,7 s: a alta velocidad se tarda en reaccionar)
            if (Math.abs(ps) < want || ps * side < 0) { const sg = Math.sign(side || 1), off = myOff - sg * (want - (ps * side < 0 ? 0 : Math.abs(ps))), l2 = Math.max(-0.95, Math.min(0.95, off / roomOf(-sg)));   // separarse hasta dejar el hueco de su estilo
              sep = sep == null ? l2 : (sg > 0 ? Math.min(sep, l2) : Math.max(sep, l2)); } }
          if (ahead > 0 && ahead < 18 + v * 0.7 && Math.abs(side) < lap + 1.4 && (!tgt || ahead < tgt.ahead)) tgt = { o, ahead, side, vo, lap, cl };
          // (sin frenar por el de delante: si se topan por detrás, se topan; solo en la salida se levanta el pie para no embestir)
          if (clean && ahead > 0 && ahead < hl * 2 + 1.5 + Math.max(0, cl) * 0.9 && Math.abs(side) < lap && cl > 0.3) this.lift = Math.max(this.lift || 0, cl > 5 ? 2 : 1);   /* (levantar no es frenar: solo se frena si de verdad se lo come) */
          // defensa: al que viene por detrás más rápido se le tapa el hueco (F1: un solo movimiento; GP y karts: más sucio)
          if (!clean && !KJL && ahead < -hl * 2 && ahead > -15 && Math.abs(side) < 4.5 && cl < -0.4 && this.defT <= 0 && this.passT <= 0 && !(tgt && tgt.ahead < hl * 2 + 8) && Math.random() < (P.defend || 0) * dt * 2.5) {
            this.defLane = Math.max(-0.85, Math.min(0.85, this.lane + Math.sign(side || (turnSign || 1)) * S.defMove)); this.defT = S.defHold; this.defMoveT = 1.3; }
        }
        if (this.defMoveT > 0 && !clean) { this.defMoveT -= dt; if (!busy[this.defLane > this.lane ? 1 : 0]) lane = this.defLane; }
        if (!clean && tgt && !KJL) {   /* (Kanjo Loop: se adelanta cambiando de carril, más abajo) */
          // decidir el adelantamiento: por el interior de la curva que viene (apurada de frenada) o por el lado con más sitio
          const slow = tgt.cl > 7 || tgt.vo < v * 0.55;   // coche parado, cruzado o muy lento: esquivarlo ya, por donde quepa
          if ((this.passT <= 0 || (slow && this.passO !== tgt.o)) && (slow || ((tgt.cl > -1 || this.draft) && Math.random() < dt * (0.7 + 3 * P.overtake)))) {
            const rivOff = myOff + tgt.side; let sd = !slow && turn > 0.22 && turnSign && Math.random() < S.dive ? turnSign : (rivOff > 0 ? -1 : 1);
            const fits = q => roomOf(q) - q * rivOff > tgt.lap + S.room * 0.6 && !busy[q > 0 ? 1 : 0];   // ¿cabe un coche por ese lado?
            if (!fits(sd)) sd = fits(-sd) ? -sd : 0;
            if (sd) { this.passSide = sd; this.passT = 2.5 + Math.random() * 2.5; this.passO = tgt.o; this.dive = !slow && turn > 0.22 && sd === turnSign; }
          }
          // en la frenada, sin adelantar: asomarse a un lado (no llegar todos en fila al mismo punto)
          if (this.passT <= 0 && braking && tgt.ahead < 16 && Math.abs(tgt.side) < tgt.lap) { if (!this.stSide || this.stO !== tgt.o) { this.stO = tgt.o; this.stSide = busy[1] ? -1 : busy[0] ? 1 : (Math.random() < 0.5 ? -1 : 1); }
            lane = Math.max(-0.9, Math.min(0.9, this.lane + this.stSide * S.stagger)); }
        }
        if (this.passT > 0 && !clean) { const o = this.passO, d = o && !o.out ? V.sub(o.p, car.p) : null;
          if (!d) this.passT = 0;
          else { const ahead = V.dot(d, here.t), side = d[0] * nH[0] + d[2] * nH[2], ow = o.def && o.def.box ? o.def.box.h[0] : hw, lap = hw + ow + 0.25;
            if (ahead < -(hl * 2 + 2.5) || ahead > 45) this.passT = 0;   // ya está pasado (o se ha escapado)
            else { passing = true; const want = myOff + side + this.passSide * (lap + S.room + 0.2), rm = roomOf(this.passSide);   // ponerse a su lado, a un coche de distancia
              lane = Math.max(-0.95, Math.min(0.95, want / rm)); if (Math.abs(ahead) < hl * 2 + 2) this.passT = Math.max(this.passT, 0.8);   // rueda con rueda: no se rinde a medias
              if (Math.abs(want) > rm + 0.6 && ahead > hl * 2) this.passT = Math.min(this.passT, 0.3); } }   // no hay sitio: lo deja
        }
        if (sep != null) { lane = sep; this.sepT = 0.4; } this.sepT = Math.max(0, (this.sepT || 0) - dt);   // el hueco con el de al lado manda sobre todo lo demás
        this.passing = passing; this.traffic = !!tgt || busy[0] || busy[1];
      } else {
        // carreras normales: con alguien al lado se le deja su sitio (antes se cerraban sin mirar y salían arrastrándose unos a otros)
        if (!KJL && !car.K.fly) { const hw = car.def.box.h[0], hl = car.def.box.h[2], myOff = (car.p[0] - here.p[0]) * -here.t[2] + (car.p[2] - here.p[2]) * here.t[0], roomOf = sd => Math.max(1, Math.min(half, sd > 0 ? here.roomR : here.roomL)); let sep = null;
          for (const o of others) { if (o === car || o.out || !o.v) continue; const d = V.sub(o.p, car.p); if (Math.abs(d[1]) > 2.5) continue; const ahead = V.dot(d, here.t), side = d[0] * -here.t[2] + d[2] * here.t[0], bx = o.def && o.def.box ? o.def.box.h : [hw, 0, hl], lap = hw + bx[0] + .25; if (Math.abs(ahead) > hl + bx[2] + 1.6 || Math.abs(side) > lap + 1.6) continue;
            const rl = (o.v[0] - car.v[0]) * -here.t[2] + (o.v[2] - car.v[2]) * here.t[0], ps = Math.abs(side + rl * .6) < Math.abs(side) ? side + rl * .6 : side, want = lap + .5; if (Math.abs(ps) < want || ps * side < 0) { const sg = Math.sign(side || 1), off = myOff - sg * (want - (ps * side < 0 ? 0 : Math.abs(ps))); sep = sep == null ? off : sg > 0 ? Math.min(sep, off) : Math.max(sep, off); if (ahead > hl && Math.abs(side) < lap) this.lift = Math.max(this.lift || 0, 1); } }
          this.sepM = sep; }
        for (const o of others) {
          if (o === car) continue;
          const d = V.sub(o.p, car.p), ahead = V.dot(d, here.t), side = d[0] * -here.t[2] + d[2] * here.t[0], vo = V.dot(o.v, here.t);
          if (ahead > 3 && ahead < 26 && Math.abs(side) < 2.6) this.draft = true;
          if (!(ahead > 0 && ahead < 14 + v * 0.6 && Math.abs(side) < 3.4)) continue;
          if (clean) { const cl = v - vo; if (ahead < car.def.box.h[2] * 2 + 1.5 + Math.max(0, cl) * 0.9 && Math.abs(side) < 2.4 && cl > 0.3) this.lift = Math.max(this.lift || 0, cl > 5 ? 2 : 1); continue; }   // en la salida: levantar el pie, no embestir
          if (!car.gpMode && P.aggro > 0.6 && o.isPlayer && Math.random() < P.aggro * dt * 3) { lane = (side / Math.max(1, half)) * 0.9; continue; }   // ir a por el jugador
          if (this.passT <= 0 && Math.random() < dt * (0.8 + 2.5 * P.overtake)) {   // decidir el adelantamiento: por el lado libre o, si va justo delante, por el interior de la próxima curva
            this.passSide = Math.abs(side) > 1.3 ? -Math.sign(side) : (turnSign || (Math.random() < 0.5 ? -1 : 1)); this.passT = 3 + Math.random() * 2.5; }
          if (ahead < 4 + v * 0.28 && Math.abs(side) < 1.9) { const cl = v - vo; if (KJL) blockSpeed = Math.max(0, vo - 0.4); else if (cl > 0.3) this.lift = Math.max(this.lift || 0, cl > 5 ? 2 : 1); }   // justo delante y encima: no comérselo
        }
        if (this.passT > 0 && !clean) lane = Math.max(-0.85, Math.min(0.85, this.passSide * 0.75));
        if (car.gpMode) { for (const o of others) { if (o === car) continue; const d = V.sub(o.p, car.p), ah = V.dot(d, here.t), sd = d[0] * -here.t[2] + d[2] * here.t[0]; if (Math.abs(ah) < 5.5 && Math.abs(sd) < 3.2) lane = Math.max(-0.9, Math.min(0.9, this.lane - Math.sign(sd || 1) * 0.35)); }   // rueda con rueda: dejar sitio
          if (Math.random() < dt * 0.3) this.passSide = 0; }
        if (!car.gpMode && (P.defend || 0) > 0.3) for (const o of others) { if (o === car) continue; const d = V.sub(o.p, car.p), ah = V.dot(d, here.t), sd = d[0] * -here.t[2] + d[2] * here.t[0];
          if (ah < -2 && ah > -16 && Math.abs(sd) < 4 && V.dot(o.v, here.t) > v - 0.5 && Math.random() < P.defend * dt * 2) lane = Math.max(-0.8, Math.min(0.8, (sd / Math.max(1, half)) * 0.8)); }   // defenderse: cerrar el hueco al que viene por detrás
      }
      // obstáculos sólidos delante (vallas, farolas, señales): apartarse hacia el lado libre
      this.scanT = (this.scanT || 0) - dt;
      if (this.scanT <= 0) {
        this.scanT = 0.12; this.avoid = 0;
        const f0 = car.forward(), fh = V.norm([f0[0], 0, f0[2]]), o = V.add(car.p, [0, 0.4, 0]), L = 7 + v * 0.55;
        const ray = ang => { const c = Math.cos(ang), s2 = Math.sin(ang), d = [fh[0] * c - fh[2] * s2, 0, fh[2] * c + fh[0] * s2];
          const h = BRR.raycast(car.lvl, o, d, L); return h && h.surf === 1 && Math.abs(h.n[1]) < 0.6 ? h.t : L; };
        const mid = ray(0);
        if (mid < L) { const l = ray(-0.45), r = ray(0.45); this.avoid = (r >= l ? 1 : -1) * (1 - mid / L); }
      }
      if (this.avoid) lane = Math.max(-0.9, Math.min(0.9, this.lane + this.avoid * 1.2));
      // tráfico (Kanjo Loop): coches lentos, cada uno en su carril. Se mira con tiempo qué carriles van libres y se pasa al más cercano; si no hay ninguno, se levanta el pie
      let traf = false; if (KJL) { const rx = -here.t[2], rz = here.t[0], my = (car.p[0] - here.p[0]) * rx + (car.p[2] - here.p[2]) * rz, B = [], sc = 6;
        for (const o of others) { if (o === car || o.out) continue; const dx = o.p[0] - car.p[0], dz = o.p[2] - car.p[2], ah = dx * here.t[0] + dz * here.t[2];
          if (!o.traffic) { if (clean || !o.v || Math.abs(o.p[1] - car.p[1]) > 3) continue; const vo = o.v[0] * here.t[0] + o.v[2] * here.t[2], cl = v - vo;   /* los otros pilotos también ocupan carril: no echarse encima del de al lado ni comerse al de delante */
            if ((ah > -7 && ah < 7) || (ah >= 7 && cl > 0.5 && ah < 12 + cl * 2.5)) B.push([ah, my + dx * rx + dz * rz, vo, cl]); continue; }
          const cl = v - (o.vNow ?? o.spd); if (ah > -4 && ah < 18 + Math.max(0, cl) * 3) B.push([ah, my + dx * rx + dz * rz, o.vNow ?? o.spd, cl]); }
        if (B.length) { const blocked = c => B.some(b => Math.abs(b[1] - c) < 2.9), cur = KJL[this.kjLane] * sc;
          if (blocked(cur) || blocked(my)) { traf = true; let best = null, bd = 1e9; for (let k = 0; k < 4; k++) { const c = KJL[k] * sc; if (blocked(c)) continue; const d = Math.abs(c - my); if (d < bd) { bd = d; best = k; } }
            if (best != null) { this.kjLane = best; this.kjT = Math.max(this.kjT, 4); lane = KJL[best]; }
            for (const b of B) if (Math.abs(b[1] - my) < 2.3 && b[0] > 0 && b[0] < 6 + Math.max(0, b[3]) * (best == null ? 1.8 : 0.7)) blockSpeed = blockSpeed == null ? b[2] : Math.min(blockSpeed, b[2]); } } }
      this.lane += (lane - this.lane) * Math.min(1, dt * (traf ? 2.6 : KJL ? 0.9 : this.avoid || this.sepT > 0 ? 4 : S ? S.rate : 1.6));
      // perfil de velocidad de la trazada (curvatura + frenada), una vez por coche
      if (!this.vprof) {
        // misma regla para todos: la velocidad sale de la física del coche en esa trazada (también en las trazadas de las grabaciones originales,
        // que antes usaban la velocidad grabada y un 15 % más de paso por curva: por eso siempre había dos rivales más rápidos)
        this.vprof = BRR.aiProfile(line, car, P);
      }
      // punto objetivo (persecución pura) con visión directa: si una valla lo tapa, uno más cercano
      let look = S && !KJL ? 5 + v * 0.42 : 7 + v * 0.55, tg = BRR.aiAt(line, s + look);
      const eye = V.add(car.p, [0, 0.9, 0]);
      for (const f of [1, 0.6, 0.35]) {
        tg = BRR.aiAt(line, s + look * f); const tp0 = [tg.p[0], car.lvl.terrain(tg.p[0], tg.p[2]) + 0.9, tg.p[2]], dd = V.sub(tp0, eye), L = V.len(dd);
        if (L < 0.5 || car.K.fly || BRR.objRay(car.lvl, eye, V.mul(dd, 1 / L), L) >= L) { look *= f; break; }
      }
      // el carril se limita al hueco libre medido en esa zona (no se mete contra vallas)
      let latOff = this.lane >= 0 ? this.lane * Math.min(half, tg.roomR) : this.lane * Math.min(half, tg.roomL);
      // salida: los primeros segundos cada uno sigue por su columna de la parrilla (en metros, sin cerrarse de golpe hacia la trazada) y luego se va juntando
      if (!S && !KJL && !car.K.fly) { if (this.startM == null) { this.startM = race.t < 1 ? Math.max(-9, Math.min(9, (car.p[0] - here.p[0]) * -here.t[2] + (car.p[2] - here.p[2]) * here.t[0])) : 0; }
        if (this.startM && race.t < 8) { const q = [tg.p[0] - tg.t[2] * this.startM, 0, tg.p[2] + tg.t[0] * this.startM], y = car.lvl.terrain(q[0], q[2]), dd = V.sub([q[0], y + .8, q[2]], eye), L = V.len(dd), y1 = car.lvl.terrain(tg.p[0], tg.p[2]), w0 = car.lvl.surface(tg.p[0], tg.p[2]).type === 'agua'; if (this.avoid || Math.abs(y - y1) > 1.5 || w0 && car.lvl.surface(q[0], q[2]).type !== 'agua' || L > .5 && BRR.raycast(car.lvl, eye, V.mul(dd, 1 / L), L)) this.startM *= .8; }   // su columna lleva a una pared, a una cuesta o a la orilla: a la trazada
        if (race.t < 8 && race.lap === 0 && this.startM) { const k = Math.min(1, Math.max(0, (race.t - 1.5) / 5)) * Math.min(1, .3 + turn * 2); latOff = this.startM * (1 - Math.max(k, Math.min(1, Math.max(0, (race.t - 3) / 3.5)))) + latOff * Math.max(k, Math.min(1, Math.max(0, (race.t - 3) / 3.5))); }
        if (this.sepM != null) { const lm = r => r < 2.4 ? r + .4 : Math.max(4, r + 1.2); latOff = Math.max(-lm(tg.roomL), Math.min(lm(tg.roomR), latOff * .15 + this.sepM * .85)); } }
      const nrm = [-tg.t[2], 0, tg.t[0]], tp = V.madd(tg.p, nrm, latOff);
      const d = V.sub(tp, car.p), fw = car.forward(), ld = Math.max(2, Math.hypot(d[0], d[2]));
      let err = Math.atan2(fw[0] * d[2] - fw[2] * d[0], fw[0] * d[0] + fw[2] * d[2]);   // + = derecha
      err += P.wobble * Math.sin(performance.now() / 700 + this.phase) * 0.6;
      // ángulo de dirección necesario (geometría de Ackermann) / tope de giro a esta velocidad
      const delta = Math.atan2(2 * car.wheelBase * (car.todas ? 0.5 : 1) * Math.sin(err), ld), lock = Math.max(0.05, car.steerLock());
      const want = car.K.yaw ? Math.max(-1, Math.min(1, err * 2.2)) : Math.max(-1, Math.min(1, delta / lock * 1.1));
      this.steerOut += (want - this.steerOut) * Math.min(1, dt / Math.max(0.02, P.react));
      inp.steer = this.steerOut;
      // despistes: frenar tarde, volantazo o un momento sin acelerar
      this.mistakeT -= dt;
      if (!this.mistake && Math.random() < P.mistake / 60 * dt && v > 12) { this.mistake = ['tarde', 'volantazo', 'duda'][Math.random() * 3 | 0]; this.mistakeT = 0.4 + Math.random() * 0.6; this.mistakeDir = Math.random() < .5 ? -1 : 1; }
      if (this.mistake && this.mistakeT <= 0) this.mistake = null;
      // velocidad objetivo: el perfil en este punto y un poco por delante (reacción), con rubber banding
      const i0 = Math.floor(s / line.step), N = line.N; let vp = 1e9; for (let k = 0; k <= 3; k++) vp = Math.min(vp, this.vprof[(i0 + k) % N]);
      // saltos de barranco (Francia, Italia, Méjico): se guarda siempre un nitro para cada vez que haya que saltarlo en lo que queda de carrera y se gasta cogiendo carrerilla, a fondo
      let jump = null, keep = 0; if (!car.K.fly && !car.K.floats && !car.gpMode && !car.kartMode && !(car.lvl.custom)) {
        const jl = this.homeLine || line;   // homeLine: su trazada con salto, cuando va un rato por el rodeo
        if (this.jLine !== jl) { this.jLine = jl; this.jHint = null; this.jumps = BRR.lineJumps(car.lvl, jl).filter(j => j.dy <= -8 && j.v >= 26 && j.v <= 45); const g0 = race.gates.find(g => g.num === 0); this.jFin = g0 && this.jumps.length ? BRR.aiProject(jl, g0.c, null).i : 0; }
        if (this.jumps.length) { const NJ = jl.pts.length, pj = jl === line ? null : BRR.aiProject(jl, car.p, this.jHint), ij = pj ? (this.jHint = pj.i) : i0, md = q => ((q % NJ) + NJ) % NJ, me = md(ij - this.jFin), pos = race.passed < 1 && me > NJ * 0.85 ? 0 : me;
          for (const j of this.jumps) { keep += Math.max(0, (race.laps || 1) - race.lap - 1) + (pos < md(j.i - this.jFin) ? 1 : 0); const dA = md(j.i - ij) * jl.step; if (jl === line && dA > 0 && dA < v * 1.75 + 10) jump = j; }
          // pasado el sitio donde se atascó, vuelve a su trazada (con carrerilla de sobra para el siguiente salto)
          if (pj && car.nitros > 0 && this.homeN < 5 && (this.runT || 0) - this.homeT > 12 && pj.d < 5 && Math.abs(car.p[1] - jl.pts[ij].p[1]) < 3 && V.dot(car.forward(), jl.pts[ij].t) > 0.9 && Math.hypot(car.p[0] - this.homeP[0], car.p[2] - this.homeP[2]) > 120 && !this.jumps.some(j => md(j.i - ij) * jl.step < 130 || md(ij - j.i) * jl.step < 60)) {
            this.line = jl; this.homeLine = null; this.homeN++; this.vprof = null; this.li = null; this.recovers = 0; this.recStreak = 0; this.lastRecS = null; } } }
      const lift = this.lift || 0; this.lift = 0;
      let vt = vp * this.skill * this.rubber * (P.pace || 1) / BRR.AI_PROFILES.experto.pace * (this.draft && race.t > 6 ? (S ? (turn < 0.3 ? S.draft : 1.015) : 1.035) : 1);
      if (S && this.passing) vt *= (1.012 + 0.02 * (P.overtake || 0)) * (this.dive && vp < v ? S.diveK : 1);   // adelantando: empuja más y, si va por el interior, frena más tarde (a veces se pasa)
      if (this.kA) { if (race.lap !== this.kLap) { this.kLap = race.lap; this.kPh = [Math.random() * 7, Math.random() * 7]; }   // karting: en unas curvas entra pasado (y derrapa), en otras se queda corto; cambia cada vuelta
        vt *= 1 + this.kA * (0.6 * Math.sin(s / 37 + this.kPh[0]) + 0.4 * Math.sin(s / 91 + this.kPh[1])); }   // ritmo propio y rebufo
      // se abre demasiado en una curva con el volante ya a fondo: levantar un poco (y no salirse a la hierba)
      if (S && !KJL && Math.abs(this.steerOut) > 0.85) { const nx = -here.t[2], nz = here.t[0], lo = (car.p[0] - here.p[0]) * nx + (car.p[2] - here.p[2]) * nz, sg = Math.sign(this.steerOut), rm = sg > 0 ? here.roomL : here.roomR; if (-sg * lo > 0.7 && v > 8) vt = Math.min(vt, v * (-sg * lo > rm - 0.5 ? 0.9 : 0.975)); }
      if (jump) { vt = 99; this.mistake = null; }
      // muy desviado (cruzado o mirando hacia atrás): frenar de verdad para poder girar; si no hay manera, maniobra
      const mis = Math.abs(Math.atan2(fw[0] * here.t[2] - fw[2] * here.t[0], fw[0] * here.t[0] + fw[2] * here.t[2]));
      const ae = !KJL && !S ? Math.min(Math.abs(err), mis + 0.3) : S && !KJL ? Math.abs(Math.atan2(fw[0] * here.t[2] - fw[2] * here.t[0], fw[0] * here.t[0] + fw[2] * here.t[2])) : Math.abs(err);   /* carreras: lo cruzado que va respecto a la pista (en una horquilla el punto al que mira queda muy de lado y frenaba sin motivo) */
      if (ae > (S ? 0.6 : 0.45) && v > 8) vt = Math.min(vt, Math.max(6, v * (1.3 - ae)));   // no consigue seguir la curva: levantar y frenar ya
      if (ae > 0.9) vt = Math.min(vt, Math.max(4, 9 - (ae - 0.9) * 5));
      // aprende: si se pasa en una curva, la próxima vuelta llega más despacio a ese tramo
      if (ae > 0.8 && !this.overT && this.vprof) { this.overT = 3; const N0 = line.N, back = Math.round(45 / line.step);
        for (let k = 0; k <= back; k++) { const j = ((i0 - k) % N0 + N0) % N0; this.vprof[j] = Math.max(7, this.vprof[j] * (0.86 + 0.14 * k / back)); } }
      if (this.overT) this.overT = Math.max(0, this.overT - dt);
      this.crossT = ae > 1.5 ? (this.crossT || 0) + dt : 0;
      if (this.crossT > 1.6 && !(this.revT > 0)) { this.crossT = 0; if (this.hidden() && this.crossN > 1) { this.recover(s); this.crossN = 0; } else { this.crossN = (this.crossN || 0) + 1; this.revT = 1.1; this.revSteer = Math.sign(err) || 1; } }
      if (this.kjCruise) vt = Math.min(vt, 53 * this.kjCruise);   // Kanjo Loop libre: cada uno a su ritmo (95–190 km/h)
      if (blockSpeed != null) vt = Math.min(vt, Math.max(8, blockSpeed));
      this.dbg = { err: +err.toFixed(2), vt: +vt.toFixed(1), lat: +latOff.toFixed(1), look: +look.toFixed(1), blk: blockSpeed, half: +half.toFixed(1) };
      // gas y freno progresivos (sin toquecitos): según lo que sobra de velocidad, filtrados para que la frenada sea continua
      const dv = vt - v, flat = car.gpMode && this.skill >= 0.9 && this.vprof && this.vprof.vtop && vp >= this.vprof.vtop * 0.97 && turn < 0.12 && !this.mistake && blockSpeed == null && ae < 0.2,   /* GP y F1: en recta, a fondo (antes iba a medio gas cerca de la punta) */
        thrT = flat && vt / Math.max(0.5, this.rubber) - v > -4 ? 1 :   /* (el pelotón los frena en las curvas, no en las rectas) */ dv > 0 ? Math.min(1, 0.4 + dv * 0.3) : dv > -1.2 ? 0.12 : 0; let brkT = car.kartMode ? (dv < -0.6 ? Math.min(1, 0.55 + (-dv - 0.6) / 1.5) : 0) : dv < -0.8 ? Math.min(1, (-dv - 0.8) / (car.gpMode ? 4 : 5) + (ae > 0.9 ? 0.3 : 0)) : 0;   // el kart frena tarde y a fondo
            this.brk = (this.brk || 0) + (brkT - (this.brk || 0)) * Math.min(1, dt * (brkT > (this.brk || 0) ? 9 : 5)); this.thr = (this.thr || 0) + (thrT - (this.thr || 0)) * Math.min(1, dt * 8);
      // GP, F1 y karting: solo se frena si hace falta de verdad (se mira la frenada que pide lo que viene); si sobra poca velocidad, basta con levantar
      if (S && !KJL && brkT > 0 && ae < 0.6) { const kv = vt / Math.max(1, vp), bk = this.vprof.brake || 8; let need = 0; for (let k = 1; k * line.step < 12 + v * 2.6; k++) { const vj = this.vprof[(i0 + k) % N] * kv; if (vj < v) need = Math.max(need, (v * v - vj * vj) / (2 * k * line.step)); }
        if (need < bk * 0.45 || race.t < 2.5) { brkT = 0; } else brkT = Math.min(1, Math.max(brkT, need / bk * 0.8)); this.brk = Math.min(this.brk || 0, brkT); }
      if (lift === 1) this.thr = Math.min(this.thr, 0.35); else if (lift === 2) { this.thr = 0; this.brk = Math.max(this.brk || 0, 0.35); }
      inp.brake = this.brk > 0.05 ? this.brk : 0; inp.throttle = inp.brake > 0.12 ? 0 : this.thr;
      if (car.K.thrust && !car.K.fly && this.skill < 0.96) inp.throttle *= this.skill > 0.9 ? 0.94 : 0.8;   // agua y luna: en fácil y normal no van a tope de motor
      { const o = car.bumpBy, tn = performance.now() / 1000; if (o && tn - (car.bumpT || 0) < 0.7 && o.p) {   // tocando a otro coche: levanta y se aparta (no lo arrastra)
        const d = V.sub(o.p, car.p), fw = car.forward(), ahead = V.dot(d, fw), side = d[0] * fw[2] - d[2] * fw[0];
        if (ahead > -1.5) { inp.throttle *= S ? (ahead > 0.5 ? 0.6 : 1) : ahead > 0.5 ? 0.25 : 0.55; const away = -Math.sign(side || 1) * 0.25; inp.steer = Math.max(-1, Math.min(1, inp.steer + away)); } } }
      // GP: a veces, en curvas cerradas, frena fuerte y da un toque de freno de mano para colocar el coche de lado (no en todas)
      if (car.gpMode && v > 14) { const ck = Math.floor(s / 40); if (this.hbCk !== ck) { this.hbCk = ck; this.hbGo = turn > 0.85 && race.t > 8 && Math.random() < (S ? S.flick : 0.4); }
        if (this.hbGo && inp.brake > 0.45 && Math.abs(this.steerOut) > 0.25 && !(this.hbT > 0)) { this.hbT = 0.22; this.hbGo = false; } }
      if (this.hbT > 0) { this.hbT -= dt; inp.handbrake = true; inp.brake = Math.max(inp.brake, 0.5); }
      // nitro en las rectas
      // se reparten a lo largo de la carrera (no todos en la salida) y solo en rectas largas; en la última vuelta, los que queden
      if (this.nitro0 == null && race.phase === 'race') { this.nitro0 = car.nitroInf ? 0 : (car.nitros | 0); this.nitroX = Math.max(0, this.nitro0 - keep); }   // nitroX: los que le sobran después de guardar los de los saltos
      if (jump && car.nitros > 0 && !(car.nitroT > 0) && race.phase === 'race' && v > 10 && ae < 0.35) inp.nitro = true;
      if (race.phase === 'race') this.runT = (this.runT || 0) + dt;
      if (this.nitro0 > 0 && car.nitros > keep && !jump && race.phase === 'race' && this.runT > 6 && turn < 0.1 && v > 14 && !this.mistake) {
        const L = line.total || race.total || 1, pr = Math.min(1, (race.lap + ((s % L) + L) % L / L) / Math.max(1, race.laps || 1)), used = Math.max(0, this.nitroX - (car.nitros - keep));
        const due = (used + 1) / (this.nitroX + 1) - 0.05 * (1 + P.aggro), last = race.lap >= (race.laps || 1) - 1 && pr > 1 - 0.6 / Math.max(1, race.laps || 1);
        const ahead = BRR.aiAt(line, s + 50 + v * 2.2), longStraight = Math.acos(Math.max(-1, Math.min(1, V.dot(near.t, ahead.t)))) < 0.18;
        if ((pr >= due || last) && longStraight && Math.random() < dt * 0.8) inp.nitro = true; }
      if (this.mistake === 'tarde') { inp.brake = 0; inp.throttle = 1; }
      if (this.mistake === 'volantazo') inp.steer = Math.max(-1, Math.min(1, inp.steer + this.mistakeDir * 0.6));
      if (this.mistake === 'duda') { inp.throttle = 0.2; inp.brake = 0; }
      // motocross: si al esquivar algo pasa por fuera del haz (a menos de 28 m), le vale: antes se lo saltaba y tenía que dar otra vuelta entera al mapa
      if (car.def.agile && car.lvl.custom && car.lvl.custom.mx && race.phase === 'race') { const g = race.gates.find(q => q.num === race.expected); if (g) { const dg = Math.hypot(car.p[0] - g.c[0], car.p[2] - g.c[2]); if (this.gN !== g.num) { this.gN = g.num; this.gD = 1e9; } if (dg < this.gD) this.gD = dg; else if (this.gD < 28 && dg > this.gD + 5) { this.gN = null; race.cross(g); } } }
      // atascos: marcha atrás; si sigue, recolocar
      if (this.revT > 0) { this.revT -= dt; inp.throttle = 0; inp.brake = 1; inp.steer = -(this.revSteer || Math.sign(err) || 1); if (this.revT <= 0) this.revSteer = 0; return inp; }
      this.stuckT += dt;
      // fuera de la vista del jugador se recoloca antes (sin que se note)
      const hidden = this.hidden();
      if (this.stuckT > (hidden ? 1.4 : 1.8)) {
        const prog = this.lastS == null ? 99 : ((s - this.lastS) % line.total + line.total) % line.total;
        if (prog < 4) { this.fails++; if (this.fails >= (car.def.agile && car.lvl.custom ? (hidden ? 1 : 2) : hidden ? 2 : 4)) { this.recover(s); this.fails = 0; } else { this.revT = 1.2; this.revSteer = this.fails % 2 ? 1 : -1; } }   // a la vista intenta salir solo mucho más tiempo antes de recolocarse
        else this.fails = 0;
        this.stuckT = 0; this.lastS = s;
      }
      // seguro: si en 7 s (12 si lo está viendo alguien) no ha salido de un círculo de 6 m, se recoloca (a veces iba adelante y atrás en el mismo agujero sin contar como atascado)
      if (race.phase === 'race') { if (!this.pinP || Math.hypot(car.p[0] - this.pinP[0], car.p[2] - this.pinP[2]) > 6) { this.pinP = car.p.slice(); this.pinT = 0; } else if ((this.pinT += dt) > (hidden ? 7 : 12)) { this.pinP = null; this.recover(s); this.fails = 0; this.revT = 0; } }
      if (car.lvl.tablero && race.phase === 'race') { const y = car.lvl.tablero(car.p[0], car.p[2], 30); if (y != null && car.p[1] < y - 2.5) { if ((this.caido = (this.caido || 0) + dt) > 1.2) { this.caido = 0; this.recover(s); this.fails = 0; this.revT = 0; } } else this.caido = 0; }   // se ha caído del puente: otra vez arriba
      const lat = Math.hypot(car.p[0] - here.p[0], car.p[2] - here.p[2]);
      this.offT = lat > here.w * 0.75 + 12 ? this.offT + dt : 0;
      if (this.offT > (hidden ? 4 : 14)) { this.recover(s); this.offT = 0; }
      return inp;
    }
    // ¿lo ve el jugador? (lejos de la cámara o detrás de ella)
    hidden() {   // ningún jugador lo ve (lejos de todas las cámaras o detrás de ellas)
      const cams = BRR.aiCams || (BRR.aiCam ? [BRR.aiCam] : []); if (!cams.length) return false;
      return cams.every(C => { const d = V.sub(this.car.p, C.p), L = V.len(d); return L > 60 || V.dot(d, C.f) < L * 0.3; });
    }
    recover(s) {
      // si vuelve a atascarse en el mismo tramo, lo salta
      const tot = this.line.total, near = this.lastRecS != null && ((s - this.lastRecS) % tot + tot) % tot < 30;
      this.recStreak = near ? (this.recStreak || 0) + 1 : 0; this.lastRecS = s;
      let up = 0; { const y0 = this.car.lvl.terrain(this.car.p[0], this.car.p[2]); if (!this.car.K.fly) for (let k = 3; k <= 36 && !up; k += 3) { const q = BRR.aiAt(this.line, s + k).p; if (this.car.lvl.terrain(q[0], q[2]) > y0 + 3.5) up = k + 4; } }   // caído en un barranco que había que saltar: se le sube al otro lado (desde abajo no hay manera)
      // motocross: ni a media cuesta ni pegado a la piedra que lo paró: se le deja donde la trazada vuelve a ser fácil
      if (this.car.def.agile && this.car.lvl.custom) { const T = this.car.lvl.terrain, y = k => { const q = BRR.aiAt(this.line, s + k).p; return T(q[0], q[2]); }; let k = 6; while (k < 60) { let mx = -9; for (let j = 0; j < 18; j += 3) mx = Math.max(mx, (y(k + j + 3) - y(k + j)) / 3); if (mx < 0.45) break; k += 3; } up = Math.max(up, k); }
      const s1 = s + Math.max(up, 1 + Math.min(3, this.recStreak) * 8),   // sin ganar terreno: casi donde estaba (solo avanza si se vuelve a atascar en el mismo sitio)
        c = BRR.aiAt(this.line, s1), p = c.p, hd = this.car.lvl.custom && this.car.lvl.custom.hd; this.li = hd ? Math.floor(((s1 / this.line.step) % this.line.N + this.line.N) % this.line.N) : null;
      let py = this.car.p[1]; if (hd && this.car.lvl.custom.deck) { const D = this.car.lvl.custom.deck; for (let k = 0; k + 1 < D.length; k++) { const a = D[k], b = D[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (Math.hypot(a[0] - p[0], a[1] - p[2]) < 8 && Math.abs((b[0] - a[0]) * c.t[0] + (b[1] - a[1]) * c.t[2]) / l > .8) { py = a[2] + 1; break; } } }   // recolocado encima del puente, no debajo
      // los controles que quedan entre el punto de atasco y el de recolocación cuentan como pasados
      const race = this.race, rs0 = race.project(this.car.p).s, rs1 = race.project(p).s, span = ((rs1 - rs0) % race.total + race.total) % race.total;
      if (span < 200) for (const g of race.gates.slice().sort((a, b) => (((a.s - rs0) % race.total + race.total) % race.total) - (((b.s - rs0) % race.total + race.total) % race.total)))
        { const d = ((g.s - rs0) % race.total + race.total) % race.total; if (d <= span + 3 && g.num === race.expected) race.cross(g); }
      (this.recLog = this.recLog || []).push([+this.car.p[0].toFixed(0), +this.car.p[2].toFixed(0), +s.toFixed(0)]);
      this.car.reset(p[0], p[2], Math.atan2(-c.t[0], -c.t[2]), py); this.race.prev = this.car.p.slice(); this.recovers = (this.recovers || 0) + 1;
      this.steerOut = 0; this.mistake = null;
      // si la trazada grabada no le va bien a estas físicas (se atasca a menudo), pasa a la trazada calculada
      if (this.line.vrec && (this.recovers >= 3 || this.recStreak >= 1)) { const md = BRR.aiMode(this.car), L = (this.car.lvl.aiLines || {})[md];
        if (L && L !== this.line && (L.total < this.line.total * 1.12 || this.recStreak >= 2)) { if (this.jLine === this.line && this.jumps && this.jumps.length) { this.homeLine = this.line; this.homeP = this.car.p.slice(); this.homeT = this.runT || 0; this.homeN = this.homeN || 0; } this.line = L; this.vprof = null; this.li = null; this.recStreak = 0; this.lastRecS = null;
          const q = BRR.aiProject(L, this.car.p, null); if (q.d > 36) { const c2 = L.pts[q.i]; this.car.reset(c2.p[0], c2.p[2], Math.atan2(-c2.t[0], -c2.t[2]), this.car.p[1]); this.race.prev = this.car.p.slice(); } } }   // (y se coloca ya en ella: p. ej. en Francia, si no le llega para saltar el cañón, lo rodea)
    }
  };
  // choques entre coches (esferas de carrocería)
  // choques entre coches con cajas orientadas (la caja real de cada vehículo, no esferas): separación por el eje de menor
  // penetración (teorema del eje separador en planta) y rebote; los rivales grabados empujan como si pesaran muchísimo
  // soft: en la salida los toques solo separan (sin rebote ni trompos) para que no se forme una pelotera
  BRR.carCollisions = function (cars, soft) {
    const box = c => { const R = c.R, b = c.def.hitBox || c.def.box, ctr = V.add(c.p, BRR.mv(R, b.c)), f = V.norm([R[0][2], 0, R[2][2]]), r = [f[2], 0, -f[0]]; return { ctr, f, r, h: b.h }; };
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const A = cars[i], B = cars[j], dx = A.p[0] - B.p[0], dz = A.p[2] - B.p[2]; if (A.kinematic && B.kinematic) continue;
      if (dx * dx + dz * dz > 144) continue;
      const a = box(A), bb = box(B), d = V.sub(a.ctr, bb.ctr);
      if (Math.abs(d[1]) > a.h[1] + bb.h[1] + 0.2) continue;   // uno encima del otro (salto)
      let pen = 1e9, n = null;
      for (const ax of [a.r, a.f, bb.r, bb.f]) {
        const ra = a.h[0] * Math.abs(V.dot(a.r, ax)) + a.h[2] * Math.abs(V.dot(a.f, ax)), rb = bb.h[0] * Math.abs(V.dot(bb.r, ax)) + bb.h[2] * Math.abs(V.dot(bb.f, ax));
        const dist = V.dot(d, ax), o = ra + rb - Math.abs(dist); if (o <= 0) { n = null; pen = 0; break; }
        if (o < pen) { pen = o; n = dist >= 0 ? ax : V.mul(ax, -1); }
      }
      if (!n || pen <= 0) continue;
      if (A.derbyMode && B.derbyMode) { const tn = performance.now() / 1000; A.dbHitCar = B; A.dbHitT = tn; B.dbHitCar = A; B.dbHitT = tn; }   // derbi: el último que te ha tocado (para saber quién te tira)
      const kA = A.kinematic ? 0 : B.kinematic ? 1 : 0.5, kB = B.kinematic ? 0 : A.kinematic ? 1 : 0.5;
      A.p = V.madd(A.p, n, pen * kA); B.p = V.madd(B.p, n, -pen * kB);
      const vrel = V.dot(V.sub(A.v, B.v), n);
      if (vrel < 0) {
        let iA = A.kinematic ? 0 : 1 / A.m, iB = B.kinematic ? 0 : 1 / B.m, rest = soft ? 1 : A.derbyMode && B.derbyMode && vrel < -4 ? 1.75 : 1.25, hK = 1;   /* derbi: un golpe fuerte lanza al otro (antes casi no rebotaba) */
        // Kanjo Loop: un coche normal del tráfico no es un muro. Por debajo de 120 km/h es un toque: se le empuja y frena poco; por encima, golpe (algo menos seco que contra un camión o un coche grande, que siguen como un muro)
        const TR = A.traffic ? A : B.traffic ? B : null, CR = TR ? (TR === A ? B : A) : null; let tSoft = false;
        if (!soft && TR && CR && !CR.kinematic && TR.m < 2000) { tSoft = Math.hypot(CR.v[0], CR.v[2]) < 33.3; const f = tSoft ? 0.35 : 0.7, iC = 1 / CR.m, iT = iC * (1 - f) / f; if (TR === A) iA = iT; else iB = iT; rest = 1; hK = tSoft ? 0.45 : 0.8;
          const fw = TR.forward(), dn = TR === A ? n : V.mul(n, -1), al = Math.max(0, dn[0] * fw[0] + dn[2] * fw[2]); TR.pushV = Math.min(14, (TR.pushV || 0) + (1 - f) * -vrel * al * (tSoft ? 1 : 0.6)); TR.softHit = tSoft; }
        const jj = -rest * vrel / (iA + iB);
        if (soft) { if (!A.kinematic) A.applyImpulse(V.mul(n, jj), [0, 0, 0], 0); if (!B.kinematic) B.applyImpulse(V.mul(n, -jj), [0, 0, 0], 0); continue; }
        const mid = V.mul(V.add(a.ctr, bb.ctr), 0.5);
        const lev = c => c.kartMode ? 0.3 : 1;   // los karts (ligeros y cortos) no salen girando de cada toque
        if (!A.kinematic) A.applyImpulse(V.mul(n, jj), V.mul(V.sub(mid, A.p), lev(A)), 0.2); if (!B.kinematic) B.applyImpulse(V.mul(n, -jj), V.mul(V.sub(mid, B.p), lev(B)), 0.2);
        // rozamiento lateral entre carrocerías (se frotan, no se pegan)
        const vt = V.sub(V.sub(A.v, B.v), V.mul(n, vrel)), vtl = V.len(vt); if (vtl > 0.1) { const jt = Math.min(0.15 * jj, vtl / (iA + iB) * 0.5); if (!A.kinematic) A.applyImpulse(V.mul(vt, -jt / vtl), [0, 0, 0], 0); if (!B.kinematic) B.applyImpulse(V.mul(vt, jt / vtl), [0, 0, 0], 0); }
        A.lastHit = Math.max(A.lastHit || 0, -vrel * hK); B.lastHit = Math.max(B.lastHit || 0, -vrel * hK);
        if (-vrel > (A.hitV || 0)) { A.hitV = -vrel; A.hitR = V.sub(mid, A.p); } if (-vrel > (B.hitV || 0)) { B.hitV = -vrel; B.hitR = V.sub(mid, B.p); }
        if (-vrel > 2.5) { const t = performance.now() / 1000; A.bumpT = B.bumpT = t; A.bumpBy = B; B.bumpBy = A; A.hitBy = B; B.hitBy = A; }
      }
    }
  };
})();
