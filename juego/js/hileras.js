// Filas de vallas de madera, anuncios, flechas y guardarraíles de los mapas originales. En el juego cada tramo va suelto y horizontal, así que en las cuestas quedaban
// escalonados y con huecos. Aquí se buscan los tramos que se tocan, se unen en juntas compartidas a la altura del suelo y cada tramo se inclina de una junta a la otra.
// Solo cambia el dibujo: los choques siguen siendo los del original.
"use strict";
(function () {
  const BRR = window.BRR, H = Math.hypot;
  const FILA = n => /^FENCE$/.test(n) ? 'F' : /^BILBORD\d/.test(n) ? 'A' : /^DIR\d/.test(n) ? 'D' : /^(BARRIER|LONGBAR|WALL2)$/.test(n) ? 'R' : /^HEDGE\d?$/.test(n) ? 'S' : /^[MV]WALL(_L)?$/.test(n) ? 'R' : null;
  // T: [{ i, n, x0, x1 (extremos del modelo, m), a, b ([x, z] de esos extremos), ya, yb (altura de su pie), sigue (ya se pegaba al suelo) }]; suelo(x, z); apoyo(x, z, y): ¿hay un puente u otro objeto justo debajo?
  BRR.hileras = function (T, suelo, apoyo) {
    const E = [], sal = new Map(); for (const t of T) { t.g = FILA(t.n); t.c = [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2, (t.ya + t.yb) / 2]; t.piso = 0; }
    // anuncios montados encima de otro: van en su propia fila, a la misma distancia del de abajo
    for (const t of T) for (const q of T) if (q !== t && q.g === t.g && H(q.c[0] - t.c[0], q.c[1] - t.c[1]) < 1.5 && t.c[2] - q.c[2] > 1.5) { t.piso = 1; t.bajo = q; }
    for (const t of T) t.alta = !t.sigue && t.ya - suelo(...t.a) > 4 && t.yb - suelo(...t.b) > 4;   // colgada en alto a propósito (CHOPPER1)
    for (const t of T) for (const e of ['a', 'b']) { const p = t[e], y = t['y' + e], s = suelo(p[0], p[1]); E.push({ t, e, x: p[0], z: p[1], y: t.alta || (y - s > .5 && apoyo(p[0], p[1], y)) ? y : null, k: E.length }); }
    const pad = E.map((_, k) => k), raiz = k => pad[k] === k ? k : (pad[k] = raiz(pad[k])), une = (a, b) => pad[raiz(a)] = raiz(b), dist = (p, q) => H(p.x - q.x, p.z - q.z);
    const G = new Map(), key = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4); for (const p of E) { const k = p.t.g + key(p.x, p.z); if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
    const cerca = p => { const L = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of G.get(p.t.g + (Math.floor(p.x / 4) + i) + ',' + (Math.floor(p.z / 4) + j)) || []) if (q.t !== p.t && q.t.piso === p.t.piso && Math.abs(p.t['y' + p.e] - q.t['y' + q.e]) < 5) L.push(q); return L; };
    for (const p of E) p.L = cerca(p); for (const p of E) for (const q of p.L) if (dist(p, q) < .75) { une(p.k, q.k); p.j = q.j = 1; }
    // huecos algo mayores (una esquina, un tramo que no llega): solo entre dos puntas sueltas que se tienen la una a la otra como la más cercana
    const libre = p => { if (p.j) return null; let b = null; for (const q of p.L) if (!q.j && H(p.t.c[0] - q.t.c[0], p.t.c[1] - q.t.c[1]) > 3 && dist(p, q) < 2.6 && (!b || dist(p, q) < dist(p, b))) b = q; return b; };
    for (const p of E) { const q = libre(p); if (q && libre(q) === p) p.m = q; } for (const p of E) if (p.m) une(p.k, p.m.k);
    const J = new Map(); for (const p of E) { const r = raiz(p.k); if (!J.has(r)) J.set(r, { x: 0, z: 0, n: 0, alto: 0, na: 0 }); const j = J.get(r); j.x += p.x; j.z += p.z; j.n++; if (p.y != null) { j.alto += p.y; j.na++; } p.J = j; }
    for (const j of J.values()) { j.x /= j.n; j.z /= j.n; j.y = j.na * 2 > j.n ? j.alto / j.na : suelo(j.x, j.z); j.aire = j.na * 2 > j.n; j.y0 = j.y; }
    for (const t of T) { t.A = E[T.indexOf(t) * 2].J; t.B = E[T.indexOf(t) * 2 + 1].J; }
    // que el suelo no se coma el tramo por el medio: las juntas suben lo justo (las vallas de madera, en cambio, se doblan en su poste central)
    for (let v = 0; v < 4; v++) for (const t of T) { const { A, B } = t; if ((t.g === 'F' || t.g === 'S') || A.aire || B.aire || t.piso) continue; for (const u of [.125, .25, .375, .5, .625, .75, .875]) { const e = suelo(A.x + (B.x - A.x) * u, A.z + (B.z - A.z) * u) - (A.y + (B.y - A.y) * u) - .06; if (e > 0) { const k = Math.min(e, .8) / (u * u + (1 - u) * (1 - u)); const m = t.g === 'A' ? .9 : .45; A.y = Math.min(A.y0 + m, A.y + k * (1 - u)); B.y = Math.min(B.y0 + m, B.y + k * u); } } }
    for (const t of T) { const { A, B } = t, L = H(B.x - A.x, B.z - A.z); if (L < 1) continue; const d = [(B.x - A.x) / L, (B.z - A.z) / L], w = t.x1 - t.x0, sz = t.lado; let ya = A.y, yb = B.y, ym = (ya + yb) / 2;
      if (t.piso && t.bajo) { const q = t.bajo, f = (x, z) => { const u = ((x - q.A.x) * (q.B.x - q.A.x) + (z - q.A.z) * (q.B.z - q.A.z)) / Math.max(1, H(q.B.x - q.A.x, q.B.z - q.A.z) ** 2); return q.A.y + (q.B.y - q.A.y) * u; }, dy = t.c[2] - q.c[2]; ya = f(A.x, A.z) + dy; yb = f(B.x, B.z) + dy; ym = (ya + yb) / 2; }
      else if ((t.g === 'F' || t.g === 'S') && !A.aire && !B.aire) ym = Math.max(ym - 1.2, Math.min(ym + 1.2, suelo((A.x + B.x) / 2, (A.z + B.z) / 2)));
      sal.set(t.i, v => { const x = v[0] / 64, y = -v[1] / 64, z = -v[2] / 64, u = (x - t.x0) / w, X = A.x + d[0] * u * L - d[1] * z * sz, Z = A.z + d[1] * u * L + d[0] * z * sz, base = u < .5 ? ya + (ym - ya) * u * 2 : ym + (yb - ym) * (u - .5) * 2;
        return [X, y <= -.3 && !t.piso ? Math.min(base, suelo(X, Z)) - .35 : base + y, Z]; }); }   // (los pies de los postes, hasta el suelo)
    return sal; };
  BRR.hileras.de = FILA;
})();
