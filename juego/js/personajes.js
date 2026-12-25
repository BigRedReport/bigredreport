// Pilotos con modelo propio (cabeza y cuerpo), con formas suaves. Los mismos personajes de siempre, hechos por código.
// Metros a la escala del piloto (1,5 m de alto con la cabeza grande de dibujo); y hacia arriba, la cara mira a −z.
// Uso: BRR.persona(mb, { h, cuerpo, piel, eq, gorro, sucio, q }, J): J = articulaciones de la postura (BRR.personaPie, o las del vehículo).
"use strict";
(function () {
  const BRR = window.BRR, PI = Math.PI;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t); return t * t * (3 - 2 * t); }, G = (x, c, s) => Math.exp(-(((x - c) / s) ** 2));
  // curva suave por una tabla [x, valores…]
  const tabla = T => (x, k) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], h = c[0] - b[0], t = cl((x - b[0]) / h), m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; };
  const NEGRO = [0.045, 0.042, 0.05], BLANCO = [0.93, 0.92, 0.88], BOTA = [0.1, 0.095, 0.1], SUELA = [0.19, 0.185, 0.19], METAL = [0.74, 0.74, 0.76], CARMIN = [0.74, 0.07, 0.09], RUBIO = [0.95, 0.76, 0.2], CASTA = [0.22, 0.12, 0.07], BARRO = [0.33, 0.21, 0.11];
  const CLARA = [0.95, 0.67, 0.45], OSCURA = [0.56, 0.345, 0.2];

  // herramientas: todo sale con normales suaves; X = colocación (giro y sitio) de la pieza
  function taller(mb, det = 1) {
    const g = mb.group('COLOR'); g.nrm = g.nrm || []; while (g.nrm.length < g.pos.length) g.nrm.push(0);
    let X = null; const px = p => X ? add(add(add(X.p, X.u, p[0] * X.k), X.v, p[1] * X.k), X.w, p[2] * X.k) : p, nx = n => X ? add(add(mul(X.u, n[0]), X.v, n[1]), X.w, n[2]) : n;
    const tri = (a, b, c, na, nb, nc, ca, cb, cc) => { const f = cross(sub(b, a), sub(c, a)); if (len(f) < 1e-10) return; const flip = f[0] * (na[0] + nb[0] + nc[0]) + f[1] * (na[1] + nb[1] + nc[1]) + f[2] * (na[2] + nb[2] + nc[2]) < 0;
      for (const [p, n, q] of flip ? [[a, na, ca], [c, nc, cc], [b, nb, cb]] : [[a, na, ca], [b, nb, cb], [c, nc, cc]]) { g.pos.push(...px(p)); g.nrm.push(...nx(n)); g.col.push(...q); g.lay.push(0); } };
    // malla de filas × columnas; col: color, o función (fila, columna, punto) con el color de cada vértice; tira(fila) = color de esa franja (borde nítido). dentro: hacia dónde no miran las caras
    const malla = (S, col, o = {}) => { const R = S.length, C = S[0].length, cier = !!o.cierra, cen = o.centro || (r => mul(S[r].reduce((a, b) => add(a, b), [0, 0, 0]), 1 / C));
      const N = S.map((F, r) => { const c0 = o.fuera ? null : cen(r); return F.map((p, c) => { const a = S[r][cier ? (c + C - 1) % C : Math.max(0, c - 1)], b = S[r][cier ? (c + 1) % C : Math.min(C - 1, c + 1)], d = S[Math.max(0, r - 1)][c], e = S[Math.min(R - 1, r + 1)][c]; let n = cross(sub(b, a), sub(e, d));
        const out = o.fuera ? o.fuera(p, r, c) : sub(p, c0); if (len(n) < 1e-9) n = o.polo && (r === 0 || r === R - 1) ? sub(S[r][0], cen(r === 0 ? 1 : R - 2)) : out; n = nrm(n); return dot(n, out) < 0 && !(o.polo && (r === 0 || r === R - 1)) ? mul(n, -1) : n; }); });
      const fc = typeof col === 'function' ? col : () => col;
      for (let r = 0; r + 1 < R; r++) for (let c = 0; c < (cier ? C : C - 1); c++) { const d = (c + 1) % C, t = o.tira ? o.tira(r, c) : 0; const q = (i, j) => t || fc(i, j, S[i][j]), A = S[r][c], B = S[r][d], D = S[r + 1][d], E = S[r + 1][c], cA = q(r, c), cD = q(r + 1, d);
        tri(A, B, D, N[r][c], N[r][d], N[r + 1][d], cA, q(r, d), cD); tri(A, D, E, N[r][c], N[r + 1][d], N[r + 1][c], cA, cD, q(r + 1, c)); }
      return N; };
    // tubo por una línea de estaciones { p, a, b, c }: a = medio ancho a los lados (eje u), b = medio fondo; c = color de la franja que empieza ahí; ref = hacia dónde mira el fondo
    const tubo = (E, n = 12, ref = [0, 0, -1], o = {}) => { if (det < 0.8) n = Math.max(5, Math.round(n * 0.7)); const S = []; let u0 = null;
      E.forEach((e, i) => { const t = nrm(sub(E[Math.min(E.length - 1, i + 1)].p, E[Math.max(0, i - 1)].p)); let u = u0 ? sub(u0, mul(t, dot(u0, t))) : cross(t, ref); if (len(u) < 1e-4) u = cross(t, [0.3, 1, 0.2]); u = nrm(u); u0 = u; const v = cross(u, t);
        S.push(Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, x = Math.cos(a), y = Math.sin(a), q = e.e || 1; return add(add(e.p, u, Math.sign(x) * Math.abs(x) ** q * e.a), v, Math.sign(y) * Math.abs(y) ** q * (e.b == null ? e.a : e.b)); })); });
      let F = S, K = E.map(e => e.c); const pol = (i, j) => { const t = nrm(sub(E[i].p, E[j].p)), r = Math.min(E[i].a, E[i].b == null ? E[i].a : E[i].b) * (o.punta == null ? 0.35 : o.punta); return [S[i].map(p => add(mix(E[i].p, p, 0.7), t, r * 0.7)), S[i].map(() => add(E[i].p, t, r))]; };
      if (o.tapa !== 0) { const [a, b] = pol(0, 1), [c, d] = pol(E.length - 1, E.length - 2); F = [b, a, ...S, c, d]; K = [K[0], K[0], ...K, K[K.length - 1], K[K.length - 1]]; }
      malla(F, typeof o.col === 'function' ? o.col : K[0], { cierra: 1, polo: o.tapa !== 0, tira: typeof o.col === 'function' ? null : r => K[r], centro: r => mul(F[r].reduce((a, b) => add(a, b), [0, 0, 0]), 1 / n) }); };
    const bola = (c, r, col, n = 14, m = 8) => { const S = []; for (let i = 0; i <= m; i++) { const b = -PI / 2 + PI * i / m; S.push(Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI; return [c[0] + r[0] * Math.cos(b) * Math.cos(a), c[1] + r[1] * Math.sin(b), c[2] + r[2] * Math.cos(b) * Math.sin(a)]; })); } malla(S, col, { cierra: 1, fuera: p => { const d = sub(p, c); return [d[0] / r[0] ** 2, d[1] / r[1] ** 2, d[2] / r[2] ** 2]; }, polo: 0 }); };
    return { g, tri, malla, tubo, bola, en: (x, f) => { const o = X; X = x; f(); X = o; }, px: (x, p) => { const o = X; X = x; const r = px(p); X = o; return r; } };
  }
  let DET = 1;   // detalle: 1 en los menús, menos en carrera
  // línea suave por unos puntos con radios: [[p, a, b, color], …] -> estaciones
  const linea = (L, sub_ = 4) => { if (DET < 0.8) sub_ = Math.max(2, sub_ - 2); const T = L.map((q, i) => [i, ...q[0], q[1], q[2] == null ? q[1] : q[2]]), f = tabla(T), E = []; for (let i = 0; i + 1 < L.length; i++) for (let s = 0; s < sub_; s++) { const x = i + s / sub_; E.push({ p: [f(x, 1), f(x, 2), f(x, 3)], a: f(x, 4), b: f(x, 5), c: L[i][3] }); } const z = L[L.length - 1]; E.push({ p: z[0], a: z[1], b: z[2] == null ? z[1] : z[2], c: z[3] || L[L.length - 2][3] }); let c = null; for (const e of E) { if (e.c) c = e.c; e.c = e.c || c; } return E; };

  BRR.tallerSuave = (mb, q) => Object.assign(taller(mb, q), { linea, tabla }); BRR.lineaSuave = linea;   // también para las motos y las llantas

  // ---------- cabeza ----------
  // medidas por alturas: [y, medio ancho, delante, detrás, cuadratura]; y = 0 la barbilla, 0,27 la coronilla
  const CAB = { H: [[0, 0.04, 0.094, 0.0, 0.85], [0.02, 0.059, 0.109, 0.045, 0.82], [0.045, 0.075, 0.108, 0.07, 0.82], [0.075, 0.085, 0.104, 0.086, 0.86], [0.105, 0.09, 0.104, 0.1, 0.92], [0.135, 0.091, 0.101, 0.111, 0.95], [0.16, 0.093, 0.107, 0.117, 0.95], [0.2, 0.094, 0.104, 0.119, 0.97], [0.27, 0.094, 0.1, 0.119, 1]],
    M: [[0, 0.022, 0.09, 0.0, 0.95], [0.02, 0.043, 0.103, 0.045, 0.95], [0.045, 0.062, 0.103, 0.068, 0.95], [0.075, 0.077, 0.1, 0.084, 0.97], [0.105, 0.086, 0.1, 0.098, 1], [0.135, 0.088, 0.098, 0.11, 1], [0.16, 0.089, 0.102, 0.116, 1], [0.2, 0.09, 0.1, 0.118, 1], [0.27, 0.09, 0.097, 0.118, 1]] };
  function forma(mujer) {
    const t = tabla(mujer ? CAB.M : CAB.H), Y1 = 0.19, HY = 0.08, nz = mujer ? 0.7 : 1;
    // punto de la piel: a = vuelta (0 delante, ±π detrás), y = altura; d = separación
    return (a, y, d = 0) => { const top = y > Y1, k = top ? Math.sqrt(Math.max(0, 1 - ((y - Y1) / HY) ** 2)) : 1, yy = Math.min(y, Y1), e = t(yy, 4), s = Math.sin(a), c = Math.cos(a);
      let x = (t(yy, 1) * k + d * (top ? k : 1)) * Math.sign(s) * Math.abs(s) ** e, z = c >= 0 ? -(t(yy, 2) * k + d * (top ? k : 1)) * c ** e : (t(yy, 3) * k + d * (top ? k : 1)) * (-c) ** e, Y = y + (top ? d * (1 - k) : 0);
      if (c > 0 && !top) { const X = Math.abs(x); let b = 0;
        const ny = y < 0.101 ? G(y, 0.101, 0.0085) : cl((0.158 - y) / 0.057) ** 0.8; b += nz * G(x, 0, 0.0115 + 0.006 * cl((0.135 - y) / 0.03)) * ny * 0.03;   // nariz
        b += nz * G(X, 0.0165, 0.0085) * G(y, 0.099, 0.0085) * 0.0125;   // aletas
        b += (mujer ? 0.003 : 0.0075) * G(X, 0.034, 0.026) * G(y, 0.163, 0.0085) - 0.0085 * G(X, 0.036, 0.019) * G(y, 0.14, 0.012);   // cejas y cuencas
        b += 0.005 * G(X, 0.055, 0.018) * G(y, 0.108, 0.014) + (mujer ? 0.004 : 0.008) * G(x, 0, 0.022) * G(y, 0.014, 0.013) + 0.0045 * G(x, 0, 0.03) * G(y, 0.06, 0.02) - 0.0045 * G(X, 0.05, 0.02) * G(y, 0.068, 0.018);   // pómulos, barbilla, boca y mejillas
        z -= b; }
      return [x, Y, z]; };
  }
  function cabeza(T, o) {
    const mujer = o.mujer, P = forma(mujer), q = o.q || 1, piel = o.piel, som = mix(piel, [piel[0] * 0.62, piel[1] * 0.45, piel[2] * 0.42], 0.55), eq = o.eq, eqO = mul(eq, 0.55), h = o.h, gorro = o.gorro, { malla, tubo, bola } = T;
    const N = Math.round(46 * q / 2) * 2, az = k => { const s = k / N * 2 - 1; return PI * (0.6 * s + 0.4 * s * s * s); };
    const barba = o.barba || 0, pinta = p => { let c = piel; const cy = 0.055; if (p[2] < 0.03) { c = mix(c, som, 0.55 * G(Math.abs(p[0]), 0.036, 0.022) * G(p[1], 0.14, 0.014) + 0.5 * G(p[0], 0, 0.02) * G(p[1], 0.09, 0.006)); if (barba) c = mix(c, mul(piel, 0.55), barba * sm((0.1 - p[1]) / 0.035) * sm((0.05 - p[2]) / 0.05)); else if (mujer) c = mix(c, [Math.min(1, piel[0] * 1.02), piel[1] * 0.78, piel[2] * 0.78], 0.4 * G(Math.abs(p[0]), 0.055, 0.018) * G(p[1], 0.095, 0.016)); } return c; };
    // piel
    { const F = [], M1 = Math.round(26 * q), M2 = Math.round(9 * q), fila = f => Array.from({ length: N }, (_, k) => f(az(k)));
      F.push(fila(() => [0, 0.014, 0.0])); F.push(fila(a => { const p = P(a, 0.002); return [p[0] * 0.55, 0.004, p[2] * 0.6]; })); F.push(fila(a => { const p = P(a, 0); return [p[0] * 0.9, -0.001, p[2] * 0.95]; }));
      for (let i = 0; i <= M1; i++) F.push(fila(a => P(a, 0.004 + 0.186 * i / M1))); for (let i = 1; i <= M2; i++) F.push(fila(a => P(a, 0.19 + 0.0799 * Math.sin(PI / 2 * i / M2))));
      malla(F, (r, c, p) => pinta(p), { cierra: 1, fuera: p => [p[0], (p[1] - 0.13) * 0.6 - (p[1] < 0.003 ? 0.3 : 0), p[2]] }); }
    // punto de la cara por delante: (x, y) -> piel, con separación hacia fuera
    const cara = (x, y, d = 0) => { let a = 0, b = 1.45; const X = Math.abs(x); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (P(m, y)[0] < X) a = m; else b = m; } const p = P((a + b) / 2 * Math.sign(x || 1), y); return [x + p[0] * 0 + d * 0.35 * Math.sign(x) * Math.min(1, X / 0.05), y, p[2] - d]; };
    // parche pegado a la cara entre dos curvas (arriba y abajo)
    const parche = (x0, x1, up, dn, off, col, n = 14, m = 4) => { const S = []; for (let j = 0; j <= m; j++) S.push(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = j / m, x = x0 + (x1 - x0) * u; return cara(x, dn(u) + (up(u) - dn(u)) * v, typeof off === 'function' ? off(u, v) : off); })); malla(S, col, { fuera: () => [0, 0, -1] }); };
    const both = f => { f(1); f(-1); }, arco = u => Math.sin(PI * cl(u)), bulto = (a, b = 0.001) => (u, v) => b + a * Math.sqrt(Math.max(0, arco(u) * arco(v)));
    // orejas y cuello
    if (o.orejas !== false) both(s => { const c = [s * 0.093 * (mujer ? 0.96 : 1), 0.125, 0.006], S = []; for (let i = 0; i <= 5; i++) { const r = [0.35, 0.8, 1, 0.94, 0.78, 0.3][i], e = [0, -0.001, 0.009, 0.0165, 0.0135, 0.008][i]; S.push(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 2 * PI, y = Math.sin(a); return [c[0] + s * (e + (Math.cos(a) > 0 ? 0.007 * Math.cos(a) * r : 0)), c[1] + y * 0.031 * r * (y < 0 ? 0.95 : 1), c[2] + Math.cos(a) * r * (y < 0 ? 0.0145 : 0.02)]; })); } malla(S, r => r === 5 ? som : piel, { cierra: 1, fuera: (p, r) => r < 3 ? sub(p, c) : [s, (p[1] - c[1]) * 4, (p[2] - c[2]) * 4] }); if (mujer) bola([s * 0.1, 0.09, 0.0], [0.006, 0.006, 0.006], [0.95, 0.78, 0.25], 8, 5); });

    // ---------- boca ----------
    if (o.boca === 'grito') { const xb = 0.034; parche(-xb, xb, u => 0.055 + 0.022 * arco(u) ** 0.6, u => 0.055 - 0.026 * arco(u) ** 0.6, 0.0015, [0.16, 0.03, 0.035], 14, 5);
      const filo = (y0, y1, k) => { for (let i = 0; i < 6; i++) { const a = (i - 3) * 0.0085, b = a + 0.0079, sh = 0.0035 * ((i - 2.5) / 2.5) ** 2 * k; parche(a, b, () => Math.max(y0, y1) - (k > 0 ? sh : 0), () => Math.min(y0, y1) - (k < 0 ? sh : 0), (u, v) => 0.004 + 0.002 * arco(u), BLANCO, 2, 2); } }; filo(0.0725, 0.059, 1); filo(0.034, 0.046, -1);
      const L = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * 2 * PI, x = Math.cos(a), y = Math.sin(a); return { p: cara(xb * x, 0.055 + (y > 0 ? 0.0225 : 0.0265) * Math.sign(y) * Math.abs(y) ** 0.8, 0.0012), a: 0.0052, c: mix(piel, [0.62, 0.2, 0.17], 0.45) }; }); tubo(L, 7, [0, 0, -1], { tapa: 0 }); }
    else if (o.boca === 'labios') { const xb = 0.0285, my = u => 0.0575 + 0.005 * (2 * u - 1) ** 2, l2 = mul(CARMIN, 0.82); if (o.dientes) parche(-xb * 0.8, xb * 0.8, u => my(u) + 0.002, u => my(u) - 0.0065 * arco(u), 0.0035, BLANCO, 10, 2);
      parche(-xb, xb, u => my(u) + 0.0095 * arco(u) ** 0.7 - 0.0025 * G(u, 0.5, 0.07), u => my(u) + 0.0008, bulto(0.0062), l2, 16, 4); const ab = o.dientes ? 0.0065 : 0.0008; parche(-xb * 0.96, xb * 0.96, u => my(u) - ab * arco(u), u => my(u) - ab * arco(u) - 0.0115 * arco(u) ** 0.8, bulto(0.0075), CARMIN, 16, 4);
      if (!o.dientes) parche(-xb * 0.93, xb * 0.93, u => my(u) + 0.0012, u => my(u) - 0.0012, 0.0022, [0.25, 0.02, 0.03], 14, 1); }
    else { const xb = o.boca === 'dura' ? 0.034 : 0.028, k = o.boca === 'dura' ? 0.009 : 0.0055, my = u => 0.058 - k * Math.abs(2 * u - 1) ** 2.2, lab = mix(piel, [piel[0] * 0.72, piel[1] * 0.5, piel[2] * 0.48], 0.6);
      parche(-xb * 0.94, xb * 0.94, u => my(u) + 0.0065 * arco(u) ** 0.7, u => my(u), bulto(0.0035), lab, 14, 3); parche(-xb * 0.88, xb * 0.88, u => my(u) - 0.0012, u => my(u) - 0.0095 * arco(u) ** 0.8, bulto(0.0052), lab, 14, 3); parche(-xb, xb, u => my(u) + 0.0014, u => my(u) - 0.0014, 0.0019, mul(som, 0.38), 14, 1); }

    // ---------- pelo ----------
    // casquete: nace en la línea del pelo lin(a) y sube a la coronilla; gr(a, s) = grueso (s: 0 en la línea, 1 arriba)
    const casco = (lin, gr, col, o2 = {}) => { const m = Math.round((o2.m || 11) * q), F = []; for (let i = -1; i <= m; i++) { const s = Math.max(0, i) / m; F.push(Array.from({ length: N }, (_, k) => { const a = az(k), y0 = lin(a), an = Math.max(-1, Math.min(1, (y0 - 0.19) / 0.08)), y = y0 < 0.19 ? (() => { const L1 = 0.19 - y0, L = L1 + 0.12, d = s * L; return d < L1 ? y0 + d : 0.19 + 0.0799 * Math.sin((d - L1) / 0.12 * PI / 2); })() : 0.19 + 0.08 * Math.sin(Math.asin(an) + (PI / 2 - Math.asin(an)) * s) - 0.0001; return P(a, y, i < 0 ? -0.004 : gr(a, s)); })); } malla(F, typeof col === 'function' ? col : () => col, { cierra: 1, fuera: p => [p[0], p[1] - 0.15, p[2]] }); return F; };
    // línea del pelo: frente, sien (delante de la oreja) y nuca
    const lin = (fr, si, or, nu) => { const t = tabla([[0, fr], [0.55, fr - 0.004], [0.95, (fr + si) / 2 + 0.01], [1.3, si], [1.6, or], [1.95, or - 0.01], [2.4, nu + 0.004], [PI, nu]]); return a => t(Math.abs(a), 1); }, bor = (g0, s1 = 0.18) => (a, s) => 0.0015 + g0 * sm(s / s1);
    const sinPelo = gorro;   // con gorro: solo el pelo pegado a la cabeza
    if (h === 'cresta') { const raso = mix(piel, [0.2, 0.13, 0.1], 0.3); casco(lin(0.213, 0.14, 0.165, 0.06), (a, s) => 0.0005 + 0.0055 * sm(s / 0.12), (r, c, p) => mix(piel, raso, sm(r / 3)));
      if (!sinPelo) { const n = 26, pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = 0.72 + u * 2.6, c = [0, 0.165, 0.012], r0 = 0.1, d = [0, Math.sin(a), -Math.cos(a)]; const hh = (0.03 + 0.085 * Math.sin(PI * cl(u * 0.88 + 0.12)) ** 0.8) * (0.74 + 0.26 * Math.abs(Math.sin(u * PI * 5.5 + 0.3))); return { c, d, r0: r0 * (0.97 + 0.12 * G(u, 0.75, 0.3)), hh, w: 0.019 * Math.sin(PI * cl(0.1 + 0.8 * u)) ** 0.5 }; });
        const F = [[1, 0, 0], [1.05, 0.3, 0], [0.8, 0.62, 0.01], [0.42, 0.88, 0.02], [0.06, 1, 0.03], [-0.42, 0.88, 0.02], [-0.8, 0.62, 0.01], [-1.05, 0.3, 0], [-1, 0, 0]].map(([w, k, back]) => pts.map(q2 => { const p = add(q2.c, q2.d, q2.r0 - 0.012 + (q2.hh + 0.012) * k); return [w * q2.w, p[1], p[2] + back]; }));
        malla(F, r => mix(eqO, eq, [0, 0.35, 0.8, 1, 1.25, 1, 0.8, 0.35, 0][r]).map(v => cl(v)), { fuera: (p, r, c) => add([p[0] * 40, 0, 0], pts[c].d, 0.35) }); } }
    if (h === 'coleta') { const cu = (a, s) => 0.0015 + (0.013 + 0.0028 * Math.sin(a * 17)) * sm(s / 0.16), osc = mul(RUBIO, 0.72); casco(lin(0.208, 0.118, 0.12, 0.062), cu, (r, c, p) => mix(osc, RUBIO, 0.55 + 0.45 * Math.sin(az(c) * 17)), { m: 12 });
      both(s => tubo(linea([[[s * 0.074, 0.19, -0.075], 0.011, 0.008, RUBIO], [[s * 0.09, 0.155, -0.056], 0.0095, 0.007, RUBIO], [[s * 0.092, 0.11, -0.05], 0.007, 0.005, RUBIO], [[s * 0.084, 0.075, -0.056], 0.0025, 0.002, RUBIO]]), 7));   // mechones a los lados
      if (!sinPelo) { tubo(linea([[[-0.045, 0.232, -0.083], 0.013, 0.01, RUBIO], [[-0.01, 0.228, -0.107], 0.017, 0.011, RUBIO], [[0.035, 0.208, -0.108], 0.015, 0.009, RUBIO], [[0.066, 0.18, -0.094], 0.004, 0.003, RUBIO]]), 8);   // flequillo
        tubo(linea([[[0, 0.235, 0.105], 0.022, 0.022, eq], [[0, 0.25, 0.135], 0.022, 0.022, eq]]), 12);   // goma
        const co = [[[0, 0.248, 0.13], 0.017, 0.017, RUBIO], [[0, 0.27, 0.17], 0.034, 0.03, RUBIO], [[0, 0.245, 0.215], 0.04, 0.033, RUBIO], [[0, 0.18, 0.232], 0.037, 0.029, RUBIO], [[0, 0.115, 0.222], 0.027, 0.021, RUBIO], [[0, 0.06, 0.228], 0.004, 0.004, RUBIO]]; tubo(linea(co, 5), 14, [0, 0, -1], { col: (r, c) => mix(osc, RUBIO, 0.5 + 0.5 * Math.cos(c * PI)) }); }
      else tubo(linea([[[0, 0.09, 0.1], 0.03, 0.02, RUBIO], [[0, 0.04, 0.125], 0.034, 0.022, RUBIO], [[0, -0.03, 0.12], 0.022, 0.015, RUBIO], [[0, -0.075, 0.115], 0.003, 0.003, RUBIO]]), 10); }
    if (h === 'cepillo') { const T0 = 0.292; casco(lin(0.212, 0.115, 0.135, 0.055), (a, s) => 0.0015 + 0.0045 * sm(s / 0.2), CASTA, { m: 9 });
      if (!sinPelo) { const S = [[0.172, 0.93, 0], [0.19, 1.0, 0], [0.22, 1.03, 0], [0.25, 1.03, 0], [0.28, 1.03, 0], [T0 - 0.002, 1.0, 0], [T0, 0.9, 0], [T0 + 0.001, 0.45, 0], [T0 + 0.001, 0.0, 0]].map(([y, k]) => Array.from({ length: N }, (_, i) => { const a = i / N * 2 * PI, s = Math.sin(a), c = Math.cos(a), e = 0.66; return [0.097 * k * Math.sign(s) * Math.abs(s) ** e, y + (c > 0 ? 0.006 * c : 0), -0.002 - (c >= 0 ? 0.101 * (y < 0.21 ? 0.9 : 1) : 0.119) * k * Math.sign(c) * Math.abs(c) ** e]; })); malla(S, r => r > 4 ? mul(CASTA, 1.5) : CASTA, { cierra: 1, fuera: (p, r) => [p[0], r > 4 ? (r - 4) * 0.05 : 0, p[2]] }); } }
    if (h === 'corto') { const c0 = o.pelo, c1 = mix(c0, [1, 1, 1], 0.08); casco(lin(0.21, 0.105, 0.135, 0.058), (a, s) => 0.0015 + (0.011 + 0.0022 * Math.sin(a * 9 + s * 14)) * sm(s / 0.2) * (1 + 0.35 * G(a, 0, 0.7) * G(s, 0.35, 0.3)), (r, c) => (c + r) % 2 ? c0 : c1, { m: 12 }); }
    if (h === 'trenzas') { const c0 = [0.07, 0.055, 0.06], c1 = [0.13, 0.1, 0.1]; casco(lin(0.206, 0.125, 0.125, 0.062), (a, s) => 0.0015 + (0.008 + 0.0035 * Math.abs(Math.sin(a * 5.5))) * sm(s / 0.14), (r, c) => mix(c0, c1, Math.abs(Math.sin(az(c) * 5.5))), { m: 12 });
      if (!sinPelo) for (const [a, k, e] of [[-0.95, 1, 0.75], [0.95, 1, 0.75], [-0.35, 1.12, 0.5], [0.35, 1.12, 0.5], [-2.3, 1, 0.75], [2.3, 1, 0.75], [PI, 1.05, 0.6]]) { const s = [Math.sin(a), 0, -Math.cos(a)], L = [[0.02, 0.255, 0.0085], [0.03, 0.285, 0.0095], [0.042, 0.32, 0.0085], [0.062, 0.348, 0.0075], [0.09, 0.355, 0.006], [0.108, 0.338, 0.002]].map(([r, y, w]) => [add([0, 0.255 + (y - 0.255) * k, 0.012], s, r * (0.7 + e * 0.6)), w, w, c0]); const E = linea(L, 4); E.forEach((x, i) => { x.a = x.b = x.a * (1 + 0.22 * Math.cos(i * PI)); }); tubo(E, 7); bola(L[4][0], [0.0095, 0.0095, 0.0095], eq, 8, 5); }
      else both(s => { const E = linea([[[s * 0.05, 0.08, 0.09], 0.011, 0.011, c0], [[s * 0.066, 0.02, 0.09], 0.011, 0.011, c0], [[s * 0.075, -0.05, 0.07], 0.009, 0.009, c0]], 6); E.forEach((x, i) => { x.a = x.b = x.a * (1 + 0.2 * Math.cos(i * PI)); }); tubo(E, 7); bola([s * 0.075, -0.055, 0.07], [0.011, 0.011, 0.011], eq, 8, 5); }); }
    if (h === 'gorra') { casco(lin(0.2, 0.105, 0.13, 0.058), () => 0.004, mul(CASTA, 0.7), { m: 6 });
      if (!sinPelo) { const lg = a => 0.186 - 0.02 * sm((Math.abs(a) - 1) / 1.6), osc = mul(eq, 0.7);
        casco(lg, (a, s) => 0.0095 + 0.007 * Math.sin(PI * cl(s * 0.8 + 0.05)) + (Math.abs(a) > 0.0 ? 0.0012 * Math.cos(a * 6) ** 12 * -1 : 0), (r, c) => Math.abs(Math.cos(az(c) * 3)) > 0.985 && r > 1 ? osc : eq, { m: 13 });
        { const F = [0.002, 0.0145, 0.0165, 0.0145, 0.004].map((d, i) => Array.from({ length: N }, (_, k) => { const a = az(k); return P(a, lg(a) - 0.004 + i * 0.0045, d); })); malla(F, osc, { cierra: 1, fuera: (p, r) => [p[0], (r - 2) * 0.05, p[2]] }); }   // cinta
        bola([0, 0.285, 0.008], [0.009, 0.006, 0.009], osc, 8, 5);
        const vis = d => [0, 0.35, 0.7, 0.92, 1].map((r, i) => Array.from({ length: 17 }, (_, k) => { const u = k / 16 * 2 - 1, x = u * 0.076 * (1 - 0.18 * r * r * u * u), z0 = P(PI - Math.abs(u) * 0.72, 0.17, 0.008)[2]; return [x, 0.168 - 0.02 * r - 0.018 * u * u + d, z0 + r * 0.088 * Math.sqrt(Math.max(0, 1 - (u * 0.93) ** 2 * 0.62))]; }));   // visera, hacia atrás
        malla(vis(0.0045), eq, { fuera: () => [0, 1, 0] }); malla(vis(-0.0045), osc, { fuera: () => [0, -1, 0] }); const a = vis(0.0045), b = vis(-0.0045), bo = V => [...V.map(r => r[0]), ...V[4].slice(1, 16), ...V.map(r => r[16]).reverse()]; malla([bo(a), bo(b)], osc, { fuera: p => [p[0], 0, p[2] - 0.1] }); } }
    // perilla con bigote
    if (o.perilla) { const c = o.perilla; parche(-0.041, 0.041, u => 0.0835 - 0.012 * (2 * u - 1) ** 2 - 0.003 * G(u, 0.5, 0.06), u => 0.0685 - 0.018 * Math.abs(2 * u - 1) ** 2.4, bulto(0.0085), c, 20, 5);
      both(s => tubo(linea([[cara(s * 0.0385, 0.066, 0.002), 0.0075, 0.006, c], [cara(s * 0.0425, 0.048, 0.002), 0.0075, 0.006, c], [cara(s * 0.038, 0.027, 0.002), 0.009, 0.0065, c], [cara(s * 0.02, 0.013, 0.002), 0.01, 0.007, c]]), 8)); parche(-0.036, 0.036, u => 0.021 + 0.015 * G(u, 0.5, 0.16) + 0.006 * (2 * u - 1) ** 2, u => 0.0045 + 0.012 * (2 * u - 1) ** 2, bulto(0.012), c, 18, 5); }
    if (o.cejas !== false) { const c = o.pelo || mul(CASTA, 0.8); both(s => { const w = mujer ? 0.0028 : 0.0055; tubo(linea([[cara(s * 0.014, 0.164 - (o.enfado || 0), 0.003), w, w, c], [cara(s * 0.036, 0.17, 0.003), w * 1.1, w, c], [cara(s * 0.062, 0.163, 0.002), w * 0.4, w * 0.5, c]]), 6); }); }

    // ---------- gafas de sol ----------
    { const F = { cuna: [[0.006, 0.151, 0.128], [0.018, 0.157, 0.117], [0.045, 0.159, 0.116], [0.072, 0.16, 0.125], [0.086, 0.16, 0.146]], gata: [[0.007, 0.145, 0.134], [0.02, 0.151, 0.122], [0.045, 0.157, 0.118], [0.07, 0.166, 0.13], [0.088, 0.174, 0.16]], barra: [[0.0, 0.157, 0.138], [0.012, 0.158, 0.124], [0.03, 0.159, 0.119], [0.07, 0.159, 0.119], [0.09, 0.159, 0.128]], aviador: [[0.007, 0.152, 0.136], [0.018, 0.157, 0.118], [0.042, 0.158, 0.111], [0.068, 0.157, 0.119], [0.085, 0.154, 0.138]] }[o.gafas || 'cuna'];
      const t = tabla(F), n = 12, m = 5, zg = (x, d) => -(0.1285 + d) + 6.2 * x * x * (mujer ? 1.05 : 1), montura = o.gafas === 'aviador' ? [0.82, 0.66, 0.28] : NEGRO, x0 = F[0][0], x1 = F[4][0];
      both(s => { const S = d => Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n, u = t(x, 1), b = t(x, 2), v = j / m; return [s * x, b + (u - b) * v, zg(x, d + 0.004 * Math.sin(PI * v))]; }));
        const A = S(0), brillo = [0.34, 0.4, 0.5], osc = [0.03, 0.03, 0.045]; malla(A, (r, c, p) => mix(osc, brillo, 0.9 * G((p[0] * s) * 0.9 + (p[1] - 0.14) * 0.9, 0.034, 0.006) + 0.5 * G((p[0] * s) * 0.9 + (p[1] - 0.14) * 0.9, 0.05, 0.0028) + 0.25 * sm((r - 2) / 5)), { fuera: () => [s * 0.25, 0, -1] }); malla(S(-0.006), NEGRO, { fuera: () => [0, 0, 1] });
        const L = [...A[0], ...A.slice(1, m).map(f => f[n]), ...A[m].slice().reverse(), ...A.slice(1, m).map(f => f[0]).reverse()]; L.push(L[0], L[1]); tubo(L.map(p => ({ p: [p[0], p[1], p[2] + 0.002], a: 0.0032, c: montura })), 6, [0, 0, -1], { tapa: 0 });
        const e = A[m - 1][n]; tubo(linea([[[e[0], e[1] - 0.004, e[2] + 0.002], 0.003, 0.0045, montura], [[s * 0.0955, 0.15, -0.045], 0.0026, 0.0045, montura], [[s * 0.1, 0.149, 0.0], 0.0026, 0.004, montura], [[s * 0.098, 0.135, 0.022], 0.002, 0.002, montura]]), 6); });
      const y = t(x0, 1) - 0.0035; tubo([{ p: [-x0 - 0.001, y, zg(0.0, 0)], a: 0.0035, c: montura }, { p: [0, y + 0.002, zg(0, 0.0015)], a: 0.0038, c: montura }, { p: [x0 + 0.001, y, zg(0.0, 0)], a: 0.0035, c: montura }], 6); }
    return P;
  }
  // ---------- cascos ----------
  // calota por alturas: [y, medio ancho, delante, detrás]
  const CAL = tabla([[0, 0.086, 0.104, 0.084], [0.02, 0.101, 0.134, 0.104], [0.05, 0.112, 0.15, 0.121], [0.09, 0.12, 0.149, 0.135], [0.13, 0.125, 0.142, 0.145], [0.17, 0.126, 0.137, 0.148], [0.21, 0.119, 0.126, 0.14], [0.245, 0.099, 0.103, 0.118], [0.27, 0.072, 0.074, 0.086], [0.286, 0.04, 0.041, 0.048], [0.293, 0.0005, 0.0005, 0.0005]]), CEN = [0, 0.14, 0];
  const calP = (a, y, d = 0) => { const s = Math.sin(a), c = Math.cos(a), k = y > 0.2 ? (y - 0.2) / 0.093 : 0, h = d * Math.sqrt(1 - k * k * 0.9); return [(CAL(y, 1) + h) * s, y + d * k, -(c > 0 ? CAL(y, 2) + h : CAL(y, 3) + h) * c]; };
  const calY = (x, z) => { let a = 0.13, b = 0.293; for (let i = 0; i < 26; i++) { const y = (a + b) / 2, w = CAL(y, 1), l = z < 0 ? CAL(y, 2) : CAL(y, 3); if ((x / w) ** 2 + (z / l) ** 2 < 1) a = y; else b = y; } return a; };   // altura de la calota sobre un punto (x, z)
  // un trozo pegado a la calota: f(u, v) -> [vuelta, altura], u y v de −1 a 1
  const pega = (T, f, d, col, n = 14, m = 5, borde) => { const S = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => calP(...f(i / n * 2 - 1, j / m * 2 - 1), d))); T.malla(S, col, { fuera: p => sub(p, CEN) });
    if (borde) { const L = [...S[0], ...S.slice(1, m).map(r => r[n]), ...S[m].slice().reverse(), ...S.slice(1, m).map(r => r[0]).reverse()]; L.push(L[0], L[1]); T.tubo(L.map(p => ({ p, a: borde[0], c: borde[1] })), 7, [0, 0, -1], { tapa: 0 }); } };
  const franja = (T, x0, x1, z0, z1, col, d = 0.0016) => T.malla(Array.from({ length: 23 }, (_, j) => { const z = z0 + (z1 - z0) * j / 22; return [x0, (x0 + x1) / 2, x1].map(x => { const p = [x, calY(x, z), z]; return add(p, nrm(sub(p, CEN)), d); }); }), col, { fuera: p => sub(p, CEN) });
  const calota = (T, q, col, tira) => { const N = q < 0.8 ? 32 : 48, Y = [0, 0.012, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.215, 0.23, 0.245, 0.258, 0.27, 0.279, 0.286, 0.29, 0.293], F = Y.map(y => Array.from({ length: N }, (_, k) => calP(k / N * 2 * PI - PI, y)));
    T.malla(F, col, { cierra: 1, fuera: p => sub(p, CEN), tira: (r, c) => tira(Y[r], Math.abs((c + 0.5) / N * 2 * PI - PI)) });
    T.malla([1, 0.82, 0.6].map((k, i) => F[0].map(p => [p[0] * k, p[1] - 0.002 + i * 0.014, p[2] * k])), NEGRO, { cierra: 1, fuera: () => [0, -1, 0] }); T.tubo([...F[0], F[0][0], F[0][1]].map(p => ({ p, a: 0.007, c: NEGRO })), 7, [0, 1, 0], { tapa: 0 }); };
  // casco integral: calota cerrada con mentonera, visera a ras, entradas de aire y franja por arriba
  function casco(T, o) {
    const eq = o.eq, eqO = mul(eq, 0.5), claro = eq.map(v => cl(v * 1.06 + 0.04)), q = o.q || 1;
    calota(T, q, claro, y => y < 0.012 ? eqO : claro);
    franja(T, -0.021, 0.021, -0.121, 0.142, BLANCO); for (const s of [1, -1]) franja(T, s * 0.026, s * 0.033, -0.119, 0.14, eqO);
    // dibujo de los lados: flecha oscura que nace bajo la visera
    for (const s of [1, -1]) { pega(T, (u, v) => { const t = (u + 1) / 2; return [s * (0.55 + 2.0 * t), 0.066 + 0.045 * t + v * 0.02 * (1 - t) ** 0.7]; }, 0.0016, eqO, 16, 2); pega(T, (u, v) => { const t = (u + 1) / 2; return [s * (0.62 + 1.75 * t), 0.09 + 0.05 * t * t + v * 0.004 * (1 - t * 0.6)]; }, 0.0022, BLANCO, 16, 1); }
    // visera ahumada con un brillo suave arriba, junta de goma y anclajes
    const osc = [0.03, 0.035, 0.05], br = [0.34, 0.43, 0.55]; pega(T, (u, v) => [u * 1.2, 0.152 + v * 0.043 * (1 - 0.3 * Math.abs(u) ** 3) - 0.006 * u * u], 0.0045, (r, c) => mix(osc, br, r >= 5 ? 0.55 * sm((r - 4) / 3) : 0), 24, 8, [0.0042, NEGRO]);
    for (const s of [1, -1]) { T.bola(calP(s * 1.33, 0.148, 0.003), [0.006, 0.017, 0.017], METAL, 14, 6); T.bola(calP(s * 1.33, 0.148, 0.009), [0.003, 0.007, 0.007], NEGRO, 10, 5);
      pega(T, (u, v) => [s * (0.27 + u * 0.09), 0.236 + v * 0.007 + u * 0.004], 0.0035, NEGRO, 5, 2, [0.0028, eqO]); }
    // rejilla de la mentonera
    pega(T, (u, v) => [u * 0.26, 0.052 + v * 0.013], 0.002, NEGRO, 8, 2, [0.0032, eqO]); for (const x of [-0.13, 0, 0.13]) T.tubo([{ p: calP(x, 0.04, 0.004), a: 0.0026, c: eqO }, { p: calP(x, 0.064, 0.004), a: 0.0026, c: eqO }], 6);
    // labio de atrás
    T.malla([[0.0, 0], [0.012, 0.004], [0.002, 0.012]].map(([d, h]) => Array.from({ length: 13 }, (_, i) => { const u = i / 12 * 2 - 1; return calP(PI + u * 0.75, 0.222 + h - 0.012 * u * u, d * (1 - u * u) + 0.001); })), eqO, { fuera: p => [p[0], 0.05, 1] });
  }
  // casco de motocross: mentonera larga, pico, y gafas con su cinta
  function cascoCruz(T, o) {
    const eq = o.eq, eqO = mul(eq, 0.45), claro = eq.map(v => cl(v * 1.06 + 0.04)), q = o.q || 1, sub2 = q < 0.8 ? 2 : 4;
    calota(T, q, claro, (y, a) => y < 0.012 ? eqO : a < 1.05 && y >= 0.075 && y < 0.2 ? NEGRO : claro);
    // mentonera: arco que sale hacia delante, con su boca de aire
    const A = Array.from({ length: 21 }, (_, i) => { const u = i / 20 * 2 - 1, k = Math.cos(u * PI / 2) ** 0.75; return [u, 0.113 * Math.sin(u * 1.32) / Math.sin(1.32), -0.045 - 0.147 * k, 0.044 - 0.004 * k]; });
    T.malla([[0.0, 0.043, 0.004], [0.008, 0.039, 0], [0.013, 0.02, 0], [0.014, 0.0, 0], [0.009, -0.024, 0], [0, -0.037, 0.004], [-0.018, -0.036, 0.01], [-0.03, -0.012, 0.014], [-0.028, 0.02, 0.014], [-0.014, 0.041, 0.01], [0.0, 0.043, 0.004]].map(([d, h]) => A.map(([u, x, z, y]) => { const n = nrm([Math.sin(u * 1.2), 0, -Math.cos(u * 1.2)]); return add([x, y + h * (0.86 + 0.14 * Math.abs(u)), z], n, d); })), claro, { tira: r => r === 4 || r === 5 ? eqO : claro, fuera: (p, r, c) => { const [, x, z, y] = A[c], i = nrm([x, 0, z + 0.03]); return sub(p, add([x, y, z], i, -0.01)); } });
    { const f = (x, y, z) => [x, y, z]; T.malla([[-1, -1], [-0.33, 1], [0.33, 1], [1, 1]].map((_, j) => { const v = j / 3 * 2 - 1; return Array.from({ length: 9 }, (_, i) => { const u = i / 8 * 2 - 1; return f(u * 0.034 * (1 - 0.12 * v), 0.04 + v * 0.017, -0.2135 + 0.012 * u * u + 0.003 * v * v); }); }), NEGRO, { fuera: () => [0, 0, -1] }); for (const y of [0.031, 0.04, 0.049]) T.tubo([-1, -0.5, 0, 0.5, 1].map(u => ({ p: [u * 0.034, y, -0.2155 + 0.012 * u * u], a: 0.0022, c: claro })), 6);
      for (const s of [1, -1]) for (const k of [0, 1]) T.tubo([0.32, 0.45, 0.58].map(u => { const w = u + k * 0.02, kk = Math.cos(w * PI / 2) ** 0.75, n = nrm([Math.sin(w * 1.2), 0, -Math.cos(w * 1.2)]); return { p: add([s * 0.113 * Math.sin(w * 1.32) / Math.sin(1.32), 0.052 - k * 0.018, -0.045 - 0.147 * kk], [n[0] * s, 0, n[2]], 0.013), a: 0.0032, c: NEGRO }; }), 6); }
    // gafas: marco grueso, cristal de espejo y cinta por detrás
    const g = (u, v) => [u * 0.93, 0.139 + v * 0.045 * (1 - 0.22 * Math.abs(u) ** 3) - (v < 0 ? -0.022 * G(u, 0, 0.2) : 0)], esp = [0.05, 0.06, 0.09], es2 = [0.95, 0.5, 0.14];
    pega(T, g, 0.004, (r) => mix(esp, es2, sm(r / 7) * 0.85), 22, 7, [0.0085, BLANCO]); pega(T, (u, v) => g(u * 1.075, v * 1.16), 0.0005, NEGRO, 22, 4, [0.006, NEGRO]);
    { const n = 40, S = [-1, 1].map(v => Array.from({ length: n + 1 }, (_, i) => { const a = 1.0 + (2 * PI - 2.0) * i / n; return calP(a, 0.14 + v * 0.0145, 0.0035); })); T.malla(S, NEGRO, { fuera: p => sub(p, CEN) }); T.malla([-1, 1].map(v => Array.from({ length: n + 1 }, (_, i) => calP(1.0 + (2 * PI - 2.0) * i / n, 0.14 + v * 0.0045, 0.0048))), BLANCO, { fuera: p => sub(p, CEN) }); }
    // pico: tabla arqueada que nace en la frente, con canto y dos nervios
    const pic = (u, t, e) => { const w = 0.098 - 0.026 * t - 0.012 * t * t; return [u * w, 0.246 + 0.046 * t - 0.012 * t * t - u * u * (0.034 - 0.012 * t) + e, -0.062 - 0.176 * t + 0.03 * u * u * t]; }, nP = 12, mP = 8, cara = e => Array.from({ length: mP + 1 }, (_, j) => Array.from({ length: nP + 1 }, (_, i) => pic(i / nP * 2 - 1, j / mP, e)));
    T.malla(cara(0.005), claro, { tira: (r, c) => c >= 5 && c < 7 ? BLANCO : claro, fuera: () => [0, 1, 0] }); T.malla(cara(-0.003), eqO, { fuera: () => [0, -1, 0] });
    { const L = [...Array.from({ length: mP + 1 }, (_, j) => pic(-1, j / mP, 0.001)), ...Array.from({ length: nP - 1 }, (_, i) => pic((i + 1) / nP * 2 - 1, 1, 0.001)), ...Array.from({ length: mP + 1 }, (_, j) => pic(1, 1 - j / mP, 0.001))]; T.tubo(L.map(p => ({ p, a: 0.0052, c: eqO })), 7, [0, 1, 0]); }
    for (const s of [1, -1]) { T.bola([s * 0.1, 0.216, -0.062], [0.01, 0.013, 0.013], METAL, 12, 6); franja(T, s * 0.03, s * 0.05, -0.035, 0.125, eqO); pega(T, (u, v) => { const t = (u + 1) / 2; return [s * (1.25 + 1.35 * t), 0.088 + 0.012 * t + v * 0.02 * (1 - t) ** 0.7]; }, 0.0016, BLANCO, 14, 2); }
    franja(T, -0.02, 0.02, -0.05, 0.142, BLANCO);
  }

  // ---------- cuerpo ----------
  // medidas del esqueleto de pie: [hombro x, y; largo de brazo y antebrazo; cadera x, y; muslo, espinilla; cuello y]; k ancho; f fondo
  const CPO = { hombre: { sx: 0.172, sy: 1.085, b1: 0.25, b2: 0.27, cx: 0.082, cy: 0.7, m1: 0.312, m2: 0.306, ny: 1.165, W: [0.05, 0.13, 0.132, 0.128, 0.152, 0.17, 0.166, 0.098, 0.058], D: [0.05, 0.098, 0.098, 0.096, 0.108, 0.114, 0.104, 0.074, 0.056], br: 1, pi: 1 },
    mujer: { sx: 0.145, sy: 1.1, b1: 0.245, b2: 0.255, cx: 0.08, cy: 0.745, m1: 0.336, m2: 0.327, ny: 1.175, W: [0.05, 0.13, 0.118, 0.098, 0.118, 0.134, 0.13, 0.076, 0.044], D: [0.05, 0.098, 0.088, 0.078, 0.09, 0.092, 0.084, 0.06, 0.044], br: 0.74, pi: 0.88, pecho: 1 },
    nino: { sx: 0.142, sy: 0.77, b1: 0.17, b2: 0.185, cx: 0.066, cy: 0.455, m1: 0.198, m2: 0.187, ny: 0.835, W: [0.045, 0.106, 0.113, 0.112, 0.124, 0.132, 0.128, 0.08, 0.05], D: [0.045, 0.086, 0.094, 0.092, 0.094, 0.095, 0.087, 0.064, 0.05], br: 0.82, pi: 0.84 },
    grande: { sx: 0.218, sy: 1.09, b1: 0.25, b2: 0.27, cx: 0.105, cy: 0.69, m1: 0.306, m2: 0.303, ny: 1.165, W: [0.07, 0.186, 0.222, 0.222, 0.22, 0.216, 0.202, 0.12, 0.07], D: [0.07, 0.155, 0.198, 0.2, 0.182, 0.158, 0.132, 0.088, 0.066], br: 1.17, pi: 1.3, tripa: 0.05 } };
  // talla a medida: al (−1 niño … 0 … 1 alto) y go (−1 delgado … 0 … 1 grandullón), sobre hombre o mujer
  const tallas = new Map();
  BRR.personaTalla = (mujer, al = 0, go = 0) => { const key = [!!mujer, al, go].join(); if (tallas.has(key)) return tallas.get(key); const B = CPO[mujer ? 'mujer' : 'hombre'], H = CPO.hombre, N = CPO.nino, F = CPO.grande, n = Math.max(0, -al), a = Math.max(0, al), g = Math.max(0, go), d = Math.max(0, -go), L = (x, y, t) => x + (y - x) * t, C = { mujer: !!mujer, nin: n, gor: g };
    const largo = { b1: 1.1, b2: 1.1, cy: 1.16, m1: 1.17, m2: 1.17, sy: 1.13, ny: 1.13 };
    for (const k of ['sx', 'sy', 'b1', 'b2', 'cx', 'cy', 'm1', 'm2', 'ny', 'br', 'pi']) C[k] = B[k] * L(1, N[k] / H[k], n) * L(1, F[k] / H[k], g) * (largo[k] ? L(1, largo[k], a) : L(1, 1.03, a)) * (k === 'br' || k === 'pi' ? L(1, 0.8, d) : k === 'sx' ? L(1, 0.93, d) : 1);
    { const pie = 0.075 * (1 - 0.15 * n), falta = C.cy - 0.01 - pie, k = falta * 1.006 / (C.m1 + C.m2); C.m1 *= k; C.m2 *= k; }   // piernas casi rectas de pie
    for (const k of ['W', 'D']) C[k] = B[k].map((v, i) => v * L(1, N[k][i] / H[k][i], n) * L(1, F[k][i] / H[k][i], g) * (i > 6 ? 1 : L(1, 0.84, d)));
    C.tripa = F.tripa * g * (mujer ? 0.6 : 1); C.pecho = mujer ? (1 - n) * (1 + 0.25 * g) * (1 - 0.2 * d) : 0; tallas.set(key, C); return C; };
  const codo = (A, C, l1, l2, pole) => { const d0 = sub(C, A), d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.995, len(d0))), n = nrm(d0), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = nrm(sub(pole, mul(n, dot(pole, n)))); return [add(add(A, n, a), p, h), add(A, n, d)]; };
  const girX = (q, a) => [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a), q[1] * Math.sin(a) + q[2] * Math.cos(a)];
  // postura: cadera (centro), inclinación hacia delante, manos y pies (tobillo) -> articulaciones
  BRR.personaJ = (C, o) => { const hp = o.cadera, inc = o.inc || 0, up = girX([0, 1, 0], -inc), fr = girX([0, 0, -1], -inc), en = (x, y, z = 0) => add(add(add(hp, [1, 0, 0], x), up, y - C.cy), fr, z), J = { C, hp, up, fr, en, inc, cab: o.cab || 0, lados: [] };
    for (const s of [1, -1]) { const S = en(s * C.sx, C.sy), H0 = o.mano(s, S, C, en), P0 = o.polo ? o.polo(s) : [s * 0.45, -1, 0.35], [E, W] = codo(S, H0, C.b1, C.b2, P0), K0 = add(hp, [s * C.cx, -0.01, 0]), F0 = o.pie(s, K0, C), [K, F] = codo(K0, F0, C.m1, C.m2, o.rod ? o.rod(s) : [s * 0.12, 0.1, -1]); J.lados.push({ s, S, E, W, H: K0, K, F, eje: o.eje ? o.eje(s, W, E) : [0, 0, -1], pie: o.punta ? o.punta(s) : [s * 0.16, 0, -1], arriba: o.arriba || [0, 1, 0] }); }
    return J; };
  BRR.personaPie = C => { const m = C.mujer, ob = 1 - 0.4 * C.nin; return BRR.personaJ(C, { cadera: [0, C.cy, 0], mano: m ? (s, S, c, en) => en(s * (Math.max(C.W[1], C.W[2]) + 0.024), C.cy + 0.075 * ob, 0.015) : (s, S) => [S[0] + s * (0.1 + 0.05 * C.gor - 0.02 * C.nin), S[1] - (C.b1 + C.b2) * 0.925, -0.075], polo: m ? s => [s, 0, 0.35] : s => [s * 0.7, 0, 1], eje: m ? s => nrm([-s * 0.35, -0.5, -0.85]) : () => [0, 0, -1], pie: (s, K) => [s * (C.cx + (m ? 0.035 : 0.045) * ob), 0.075 * (1 - 0.15 * C.nin), m && s > 0 ? -0.02 : 0.012], rod: s => [s * 0.25, 0, -1], punta: s => [s * 0.3, 0, -1] }); };

  function cuerpo(T, J, o) {
    const { malla, tubo, bola } = T, C = J.C, m = C.mujer, eq = o.eq, osc = mul(eq, 0.55), claro = eq.map(v => cl(v * 1.12 + 0.03)), piel = o.piel, som = mul(piel, 0.72), q = o.q || 1, n = Math.round(26 * q / 2) * 2, en = J.en, h = C.ny - C.cy;
    const bar = (c, p, a) => o.sucio ? mix(c, BARRO, cl(a * (0.55 + 0.45 * Math.sin(p[0] * 61 + p[1] * 47) * Math.sin(p[1] * 83 + p[2] * 71)))) : c;
    // tronco: secciones de la entrepierna al cuello; cinturón negro y cremallera
    const Y = [-0.085, 0, 0.1, 0.155, 0.26, 0.345, 0.4, 0.445, 0.475].map(v => v * h / 0.465), TW = tabla(Y.map((y, i) => [y, C.W[i], C.D[i]])), pecho = C.pecho || 0, trp = C.tripa || 0, cin = [0.093, 0.135].map(v => v * h / 0.465);
    const sec = (y, d = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, s = Math.sin(a), c = Math.cos(a), t = y / h, w = TW(y, 1) + d, dd = TW(y, 2) + d, e = 0.86; let x = w * Math.sign(s) * Math.abs(s) ** e, z = dd * Math.sign(c) * Math.abs(c) ** e;   // z > 0: hacia delante
      if (c > 0) { z += trp * c * G(t, 0.36, 0.24); if (pecho) z += 0.036 * pecho * G(Math.abs(x), 0.05, 0.034) * G(t, 0.69, 0.1); else z += 0.012 * (1 - 0.6 * C.nin) * G(Math.abs(x), 0.06, 0.05) * G(t, 0.73, 0.1) * (trp ? 0.5 : 1); z -= 0.006 * G(x, 0, 0.016) * G(t, 0.66, 0.16); } else { z -= (pecho ? 0.02 : 0.014) * G(Math.abs(x), 0.055, 0.05) * G(t, -0.02, 0.12); z += 0.007 * G(x, 0, 0.02) * G(t, 0.6, 0.25); }
      return en(x, C.cy + y, z); });
    { const S = [], col = [], M = Math.round(26 * q); const pon = (y, c, d) => { S.push(sec(y, d)); col.push(c); }; S.push(Array.from({ length: n }, () => en(0, C.cy + Y[0] - 0.02, 0))); col.push(osc);
      for (let i = 0; i <= M; i++) { const y = Y[0] + (Y[8] - Y[0]) * i / M; if (y < cin[0] || y > cin[1]) pon(y, y < cin[0] ? osc : eq); if (y < cin[0] && y + (Y[8] - Y[0]) / M >= cin[0]) { pon(cin[0], osc); pon(cin[0], NEGRO, 0.006); pon(cin[0] + 0.004, NEGRO, 0.0095); pon(cin[1] - 0.004, NEGRO, 0.0095); pon(cin[1], NEGRO, 0.006); pon(cin[1], eq); } }
      const pant = mix(eq, osc, 0.35); malla(S, null, { cierra: 1, tira: r => { const c = col[r]; return c === osc ? pant : c === NEGRO && col[r + 1] === NEGRO ? NEGRO : c === NEGRO ? eq : col[r + 1] === NEGRO ? pant : c; }, centro: r => mul(S[r].reduce((a, b) => add(a, b), [0, 0, 0]), 1 / n) });
      const zf = y => { const P = sec(y); return P[0]; }, fuera = () => J.fr, tira = (y0, y1, w, c, d, m2 = 8, x0 = 0) => malla(Array.from({ length: m2 + 1 }, (_, i) => { const p = zf(y0 + (y1 - y0) * i / m2); return [-w, 0, w].map(x => add(add(p, [1, 0, 0], x + x0), J.fr, d)); }), c, { fuera });
      tira(cin[1] + 0.003, Y[7] * 0.97, 0.0085, osc, 0.0035, 12); tira(cin[1] + 0.01, Y[7] * 0.94, 0.0026, METAL, 0.0052, 12); tira(cin[0] - 0.002, cin[1] + 0.002, 0.021, METAL, 0.0125, 2); tira(cin[0] + 0.007, cin[1] - 0.007, 0.0125, NEGRO, 0.0145, 1);   // cremallera y hebilla
      // cuello del mono
      const cu0 = Y[7] + 0.002, r = C.W[8] * 1.12, S2 = [[-0.002, 1.22, 0], [0.022, 1.12, 0], [0.036, 1.1, 0], [0.036, 0.95, 0], [0.012, 0.92, 0]].map(([y, k]) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, s = Math.sin(a), c = Math.cos(a); return en(r * k * s, C.cy + cu0 + y - 0.012 * Math.max(0, c) ** 2 + 0.006 * Math.max(0, -c), r * k * 0.98 * c); })); malla(S2, null, { cierra: 1, tira: i => i < 2 ? claro : osc, fuera: (p, i) => i < 3 ? sub(p, en(0, C.cy + cu0, 0)) : sub(en(0, C.cy + cu0 + 0.2, 0), p) }); }
    // cuello
    const nq = J.cuello, rn = C.W[8] * (m ? 0.92 : 0.9); tubo(linea([[en(0, C.ny - 0.05), rn * 1.05, rn * 1.05, piel], [en(0, C.ny + 0.0), rn, rn, piel], [nq, rn * 0.97, rn, piel]], 3), 14, [0, 0, -1]);
    // brazos: manga del mono hasta el codo, puño blanco remangado, antebrazo y mano
    for (const L of J.lados) { const s = L.s, k = C.br, d1 = nrm(sub(L.E, L.S)), d2 = nrm(sub(L.W, L.E)), M = Math.round(12 * q), pt = (a, b, t) => mix(a, b, t);
      const den = add(add(L.S, [-s * 0.06, 0, 0]), J.up, 0.018);
      tubo(linea([[den, 0.04 * k, 0.05 * k, eq], [add(L.S, [-s * 0.012, 0.001, 0]), 0.0515 * k, 0.058 * k, eq], [pt(L.S, L.E, 0.18), 0.053 * k, 0.057 * k, eq], [pt(L.S, L.E, 0.5), 0.0475 * k, 0.05 * k, eq], [pt(L.S, L.E, 0.86), 0.043 * k, 0.044 * k, eq]], 4), M);
      const pu = [[0.72, 0.05], [0.735, 0.0605], [0.79, 0.063], [0.845, 0.061], [0.86, 0.0555], [0.905, 0.0615], [0.96, 0.0605], [0.985, 0.052], [0.985, 0.04]]; tubo(pu.map(([t, r]) => ({ p: pt(L.S, L.E, t), a: r * k * 0.88, b: r * k * 0.88, c: BLANCO })), M, [0, 0, -1], { tapa: 0 });
      const cd = add(L.E, nrm(sub(d1, d2)), 0.004), mu = add(L.W, d2, -0.045 * k ** 0.5); tubo(linea([[pt(L.S, L.E, 0.93), 0.036 * k, 0.037 * k, piel], [cd, 0.038 * k, 0.039 * k, piel], [pt(L.E, L.W, 0.3), 0.0405 * k, 0.0375 * k, piel], [pt(L.E, L.W, 0.62), 0.034 * k, 0.032 * k, piel], [mu, 0.026 * k, 0.024 * k, piel]], 4), M, [0, 0, -1], { col: (r, c, p) => bar(piel, p, 0.5) });
      mano(T, L, d2, piel, som, k ** 0.6 * 1.2); }
    // piernas
    for (const L of J.lados) { const s = L.s, k = C.pi, M = Math.round(14 * q), d1 = nrm(sub(L.K, L.H)), d2 = nrm(sub(L.F, L.K)), pt = mix, pant = mix(eq, osc, 0.35), rk = add(L.K, nrm(sub(d1, d2)), 0.006 * (1 - dot(d1, d2)) * 4), bo = pt(L.K, L.F, 0.66);
      const E = linea([[add(add(L.H, J.up, h * 0.2), [-s * C.cx * 0.28, 0, 0]), 0.056 * k, 0.076 * k, pant], [add(add(L.H, J.up, h * 0.1), [-s * C.cx * 0.1, 0, 0]), 0.072 * k, 0.093 * k, pant], [add(add(L.H, d1, 0.02), J.up, 0.01), 0.079 * k, 0.1 * k, pant], [add(L.H, d1, 0.1 * h / 0.465), 0.077 * k, 0.092 * k, pant], [pt(L.H, L.K, 0.55), 0.071 * k, 0.077 * k, pant], [rk, 0.057 * k, 0.06 * k, pant], [pt(L.K, L.F, 0.3), 0.057 * k, 0.062 * k, pant], [pt(L.K, L.F, 0.62), 0.054 * k, 0.057 * k, pant], [pt(L.K, L.F, 0.74), 0.05 * k, 0.052 * k, pant]], 4); tubo(E, M, [0, 0, -1], { col: (r, c, p) => bar(pant, p, sm((r - 6) / 16)) });
      bota(T, L, bo, d2, k ** 0.5 * (1 - 0.12 * C.nin), osc, o.sucio); }
  }
  // puño cerrado: L.W = centro de la palma, eje = por donde pasa lo que agarra (de meñique a índice)
  function mano(T, L, D, piel, som, k) {
    const { tubo, bola } = T, s = L.s; let A = sub(L.eje, mul(D, dot(L.eje, D))); A = len(A) < 0.05 ? nrm(cross(D, [0, 1, 0])) : nrm(A); let P = cross(D, A); if (dot(P, L.palma || [-s, -0.3, 0]) < 0) P = mul(P, -1);
    const en = (d, a, p) => add(add(add(L.W, D, d * k), A, a * k), P, p * k), M = 9;
    tubo([{ p: en(-0.05, 0, -0.002), a: 0.021 * k, b: 0.019 * k }, { p: en(-0.03, 0, -0.004), a: 0.025 * k, b: 0.018 * k }, { p: en(-0.008, 0, -0.008), a: 0.031 * k, b: 0.017 * k }, { p: en(0.014, 0.001, -0.01), a: 0.033 * k, b: 0.015 * k }, { p: en(0.026, 0.001, -0.009), a: 0.031 * k, b: 0.012 * k }].map(e => ({ ...e, a: e.b, b: e.a, c: piel })), 12, P);
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.0162, l = [0.9, 1.02, 1.05, 0.97][i], r = [0.0074, 0.0084, 0.0086, 0.0084][i] * k; tubo(linea([[en(0.016, a, -0.01), r, r, piel], [en(0.036 * l, a, -0.009), r, r, piel], [en(0.045 * l, a, 0.008), r * 0.98, r * 0.98, piel], [en(0.031 * l, a, 0.024), r * 0.95, r * 0.95, piel], [en(0.013, a, 0.022), r * 0.85, r * 0.85, som]], 2), 7, A); }
    tubo(linea([[en(-0.022, 0.018, 0.0), 0.011 * k, 0.011 * k, piel], [en(-0.002, 0.034, 0.013), 0.0105 * k, 0.0105 * k, piel], [en(0.022, 0.028, 0.03), 0.0092 * k, 0.0092 * k, piel], [en(0.034, 0.012, 0.036), 0.008 * k, 0.008 * k, piel]], 2), 7, A);
  }
  function bota(T, L, ini, D, k, osc, sucio) {
    const { malla, tubo } = T, U = L.arriba, f0 = L.pie, F = nrm(sub(f0, mul(U, dot(f0, U)))), R = nrm(cross(F, U)), c = sucio ? mix(BOTA, BARRO, 0.7) : BOTA, en = (r, u, f) => add(add(add(L.F, R, r * k), U, u * k), F, f * k), b = -0.07;
    tubo(linea([[add(ini, D, -0.012), 0.05 * k, 0.052 * k, c], [ini, 0.0565 * k, 0.0585 * k, c], [add(ini, D, 0.02), 0.0545 * k, 0.057 * k, c], [en(0, 0.03, -0.004), 0.045 * k, 0.05 * k, c], [en(0, -0.015, 0.004), 0.046 * k, 0.055 * k, c]], 3), 14, F, {});
    // pie: secciones del talón a la puntera [z, medio ancho, alto]
    const S = [[-0.064, 0.001, 0.015], [-0.062, 0.02, 0.03], [-0.055, 0.036, 0.05], [-0.03, 0.043, 0.07], [0.01, 0.044, 0.082], [0.045, 0.046, 0.072], [0.08, 0.051, 0.058], [0.115, 0.052, 0.049], [0.142, 0.045, 0.042], [0.158, 0.028, 0.03], [0.163, 0.001, 0.014]], n = 12;
    malla(S.map(([z, w, h]) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, x = Math.cos(a), y = Math.sin(a); return en(Math.sign(x) * Math.abs(x) ** 0.75 * w, b + 0.014 + Math.max(0, Math.sign(y) * Math.abs(y) ** 0.8) * h, z); })), c, { cierra: 1, polo: 0, fuera: (p, r, j) => { const a = j / n * 2 * PI; return add(add(add([0, 0, 0], R, Math.cos(a)), U, Math.max(0.05, Math.sin(a))), F, (r - 5) * 0.2); } });
    const su = [[-0.066, 0.02], [-0.058, 0.038], [-0.03, 0.046], [0.01, 0.046], [0.045, 0.049], [0.08, 0.055], [0.115, 0.056], [0.144, 0.046], [0.159, 0.026]], cont = [...su.map(([z, w]) => [w, z]), ...su.slice().reverse().map(([z, w]) => [-w, z])], cs = sucio ? BARRO : SUELA;
    malla([0, 0.016].map(u => cont.map(([x, z]) => en(x, b - 0.004 + u, z))), cs, { cierra: 1, fuera: (p, r, j) => add(mul(R, cont[j][0] * 10), F, (cont[j][1] - 0.045) * 8) }); for (const [u, sg] of [[0, -1], [0.016, 1]]) malla([su.map(([z, w]) => en(w, b - 0.004 + u, z)), su.map(([z, w]) => en(-w, b - 0.004 + u, z))], cs, { fuera: () => mul(U, sg) });
  }

  // ---------- los personajes ----------
  const P7 = { HEAD1: { h: 'cresta', piel: 0, boca: 'grito', gafas: 'cuna', pelo: CASTA, enfado: 0.006 }, HEAD2: { h: 'coleta', mujer: 1, piel: 0, boca: 'labios', dientes: 1, gafas: 'gata', pelo: mul(RUBIO, 0.6) }, HEAD3: { h: 'cepillo', piel: 1, boca: 'dura', gafas: 'barra', barba: 0.6, pelo: CASTA, enfado: 0.004 },
    HEAD4: { h: 'gorra', piel: 1, boca: 'seria', gafas: 'cuna', pelo: mul(CASTA, 0.7) }, HEAD5: { h: 'corto', piel: 0, boca: 'seria', gafas: 'aviador', pelo: [0.075, 0.06, 0.06], perilla: [0.075, 0.06, 0.06] }, HEAD6: { h: 'trenzas', mujer: 1, piel: 1, boca: 'labios', gafas: 'gata', pelo: [0.07, 0.055, 0.06] }, HELMET: { casco: 1, piel: 0 }, MXHELMET: { casco: 2, piel: 0 } };
  const BASE = [CLARA, OSCURA];
  // o: h (cabeza), rubio, clara (piel clara en una cabeza oscura), sk (tono elegido, 0–255), eq (color del equipo 0–1), gorro, sucio, q (detalle)
  // J: postura; null = solo la cabeza. Devuelve { H: puntos del cráneo (para los gorros), alto, pmx: sitio del casco de motocross }
  BRR.persona = (mb, o, J) => { DET = o.q || 1;
    const T = taller(mb, o.q || 1), D = { ...(P7[o.h] || P7.HEAD1) }, sk = o.sk ? o.sk.map(v => v / 255) : BASE[o.clara ? 0 : D.piel], eq = o.eq, d = { ...D, piel: sk, eq, gorro: !!o.gorro, q: o.q || 1 };
    if (o.rubio) { d.pelo = mul(RUBIO, 0.9); if (d.perilla) d.perilla = mul(RUBIO, 0.85); }
    let X = { p: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], k: 1 };
    if (J) { const a = -(J.inc * 0.25 + J.cab), k = 1 + 0.06 * J.C.nin + 0.05 * J.C.gor, up = girX([0, 1, 0], a), bk = girX([0, 0, 1], a), N = J.en(0, J.C.ny + 0.012, 0.008); X = { p: add(add(N, up, D.casco ? 0.0 : 0.004), bk, D.casco ? 0.012 : -0.012), u: [1, 0, 0], v: up, w: bk, k }; J.cuello = add(add(X.p, up, 0.03 * k), bk, 0.024 * k); cuerpo(T, J, { eq, piel: sk, sucio: o.sucio, q: o.q }); }
    T.en(X, () => D.casco === 2 ? cascoCruz(T, d) : D.casco ? casco(T, d) : cabeza(T, d));
    const H = []; if (!D.casco) { const P = forma(D.mujer); for (let i = 0; i <= 12; i++) for (let k = 0; k < 16; k++) H.push(T.px(X, P(k / 8 * PI, i < 9 ? i / 8 * 0.19 : 0.19 + 0.0799 * Math.sin((i - 8) / 4 * PI / 2)))); } else for (const [x, y, z] of [[0.13, 0.1, 0], [-0.13, 0.1, 0], [0, 0.29, 0], [0, 0, -0.14], [0, 0, 0.15], ...(D.casco === 2 ? [[0, 0.275, -0.235], [0, 0.01, -0.21]] : [])]) H.push(T.px(X, [x, y, z]));
    return { H };
  };
})();
