// Go-kart: modelo propio de caras limpias (carenado, chasis de tubo, baquet, motor, radiador, escape). Metros; y desde el suelo; el morro mira a −z.
// Uso: BRR.kartModel(K, P): K = kit3 de carsx.js, P = color del equipo. BRR.kartWheel(pal, radio, medioAncho): rueda lisa de kart.
"use strict";
(function () {
  const BRR = window.BRR, BLK = [0.075, 0.075, 0.085], DK = [0.13, 0.135, 0.15], TUBE = [0.3, 0.31, 0.34], STEEL = [0.62, 0.64, 0.67], ALU = [0.44, 0.46, 0.49], WHT = [0.93, 0.93, 0.91], GOLD = [0.72, 0.55, 0.2], SEAT = [0.11, 0.115, 0.13], PAD = [0.2, 0.21, 0.235], RED = [0.72, 0.1, 0.08];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  // piezas comunes de los modelos propios (kart y fórmula)
  BRR.hullKit = K => {
    const Q = (a, b, c, d, col) => K.quad(a, b, c, d, col);
    // casco: anillos de puntos unidos; col(i) = color de la cara i de cada anillo
    const hull = (S, col, caps = [1, 1]) => { const n = S[0].length; for (let s = 0; s + 1 < S.length; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = typeof col === 'function' ? col(i, s) : col; if (c) Q(S[s][i], S[s][j], S[s + 1][j], S[s + 1][i], c); }
      [S[0], S[S.length - 1]].forEach((R, e) => { if (caps[e]) for (let i = 1; i + 1 < n; i++) Q(R[0], R[i], R[i + 1], R[i + 1], typeof caps[e] === 'object' ? caps[e] : typeof col === 'function' ? col(0, 0) : col); }); };
    // tubo por una línea de puntos; r: un radio o uno por punto
    const tube = (L, r, col, n = 6) => { const S = L.map((p, i) => { const t = nrm(sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])), u = nrm(cross(t, Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cross(t, u), q = Array.isArray(r) ? r[i] : r; return Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832; return add(add(p, u, Math.cos(a) * q), v, Math.sin(a) * q); }); }); hull(S, col); };
    return { hull, tube };
  };
  BRR.kartModel = (K, P) => {
    const LP = P.map(v => Math.min(1, v * 0.72)), Q = (a, b, c, d, col) => K.quad(a, b, c, d, col);
    const { hull, tube } = BRR.hullKit(K);
    const box = (x0, y0, z0, x1, y1, z1, c, top) => K.box(x0, y0, z0, x1, y1, z1, c, top), both = f => { f(1); f(-1); };

    // ---------- chasis ----------
    Q([-0.25, 0.058, -0.7], [0.25, 0.058, -0.7], [0.29, 0.058, 0.08], [-0.29, 0.058, 0.08], ALU);   // bandeja del suelo
    for (let i = 0; i < 4; i++) Q([-0.2, 0.064, -0.62 + i * 0.07], [0.2, 0.064, -0.62 + i * 0.07], [0.2, 0.064, -0.595 + i * 0.07], [-0.2, 0.064, -0.595 + i * 0.07], DK);   // antideslizante de los pies
    both(s => { tube([[s * 0.2, 0.075, -0.78], [s * 0.27, 0.075, -0.6], [s * 0.31, 0.075, -0.3], [s * 0.32, 0.08, 0.2], [s * 0.27, 0.1, 0.66]], 0.018, TUBE);   // largueros
      tube([[s * 0.29, 0.1, -0.47], [s * 0.45, 0.13, -0.52]], 0.02, STEEL); tube([[s * 0.29, 0.1, -0.57], [s * 0.42, 0.13, -0.52]], 0.015, TUBE); tube([[s * 0.03, 0.12, -0.44], [s * 0.4, 0.125, -0.44]], 0.009, STEEL);   // manguetas y tirantes de la dirección
      box(s * 0.4 - 0.02, 0.09, -0.56, s * 0.4 + 0.02, 0.17, -0.42, DK);
      tube([[s * 0.31, 0.08, -0.2], [s * 0.47, 0.11, -0.2]], 0.012, TUBE, 5); tube([[s * 0.32, 0.08, 0.2], [s * 0.47, 0.11, 0.2]], 0.012, TUBE, 5);   // soportes de los pontones
      box(s * 0.27 - 0.03, 0.09, 0.45, s * 0.27 + 0.03, 0.2, 0.55, DK); });   // apoyos del eje
    for (const [z, x] of [[-0.76, 0.2], [-0.33, 0.3], [0.1, 0.32], [0.62, 0.28]]) tube([[-x, 0.078, z], [x, 0.078, z]], 0.016, TUBE);
    tube([[-0.47, 0.14, 0.5], [0.47, 0.14, 0.5]], 0.022, STEEL, 8);   // eje trasero
    tube([[-0.135, 0.14, 0.5], [-0.12, 0.14, 0.5]], 0.095, STEEL, 14); box(-0.155, 0.16, 0.38, -0.1, 0.25, 0.46, RED);   // disco y pinza
    tube([[0.13, 0.14, 0.5], [0.142, 0.14, 0.5]], 0.085, GOLD, 14);   // corona

    // ---------- carenado delantero ----------
    const X = [-0.5, -0.44, -0.33, -0.2, -0.08, 0.08, 0.2, 0.33, 0.44, 0.5], nose = X.map(x => { const a = Math.abs(x) / 0.5, z = -1.0 + 0.24 * Math.pow(a, 2.1), h = 0.135 + 0.06 * a * a, d = 0.15 - 0.05 * a; return [[x, 0.05, z + d], [x, 0.032, z + 0.015], [x, 0.062, z - 0.012], [x, 0.105, z], [x, h, z + 0.045], [x, h + 0.012, z + d]]; });
    hull(nose, (i, s) => i === 0 || i === 5 ? DK : i === 1 ? BLK : i === 2 || i === 3 ? P : s === 4 ? WHT : P, [P, P]);
    both(s => { const f = (z, y) => [s * 0.505, y, z]; Q(f(-0.79, 0.04), f(-0.62, 0.045), f(-0.62, 0.23), f(-0.735, 0.2), LP); });   // derivas de los extremos
    // cúpula: del morro al volante
    const cup = [[-0.93, 0.13, 0.075, 0.02], [-0.85, 0.185, 0.1, 0.035], [-0.72, 0.285, 0.135, 0.045], [-0.55, 0.405, 0.15, 0.045], [-0.42, 0.485, 0.125, 0.035], [-0.375, 0.5, 0.085, 0.015]].map(([z, y, w, b]) => { const n = [0, 0.8, -0.6], at = (x, k) => add([x, y, z], n, k); return [at(-w, -0.015), at(-w * 0.82, b * 0.55), at(-w * 0.3, b), at(w * 0.3, b), at(w * 0.82, b * 0.55), at(w, -0.015)]; });
    hull(cup, i => i === 5 ? BLK : i === 2 ? WHT : i === 0 || i === 4 ? BLK : P, [P, BLK]);
    both(s => tube([[s * 0.06, 0.08, -0.6], [s * 0.05, 0.37, -0.52]], 0.01, TUBE, 5));

    // ---------- pontones ----------
    both(s => { const S = [[-0.35, 0.515, 0.12], [-0.27, 0.565, 0.17], [-0.1, 0.6, 0.205], [0.12, 0.61, 0.225], [0.27, 0.6, 0.22], [0.335, 0.57, 0.19]].map(([z, x, h]) => [[s * 0.44, 0.05, z], [s * (x - 0.03), 0.04, z], [s * x, 0.075, z], [s * (x - 0.004), h - 0.045, z], [s * (x - 0.03), h - 0.012, z], [s * (x - 0.09), h, z], [s * 0.44, h - 0.035, z]]);
      hull(S, i => i <= 1 ? BLK : i === 2 ? P : i === 3 ? WHT : i === 4 ? P : i === 5 ? P : DK, [P, DK]); });

    // ---------- paragolpes trasero ----------
    const XB = [-0.6, -0.55, -0.42, -0.24, 0.24, 0.42, 0.55, 0.6], rb = XB.map(x => { const a = Math.abs(x), z = a > 0.5 ? 0.735 : a > 0.3 ? 0.79 : 0.81, h = a > 0.3 ? 0.225 : 0.2; return [[x, 0.055, z - 0.07], [x, 0.05, z - 0.01], [x, 0.09, z + 0.012], [x, h - 0.035, z + 0.012], [x, h, z - 0.015], [x, h - 0.01, z - 0.07]]; });
    hull(rb, (i, s) => (s === 1 || s === 5) && (i === 2 || i === 3) ? P : i === 2 && s === 3 ? DK : BLK, [BLK, BLK]);
    both(s => tube([[s * 0.27, 0.1, 0.62], [s * 0.27, 0.12, 0.76]], 0.016, TUBE, 5));

    // ---------- baquet ----------
    const path = [[-0.11, 0.165, 0.135, 0.015], [-0.02, 0.105, 0.165, 0.05], [0.12, 0.085, 0.178, 0.1], [0.235, 0.12, 0.182, 0.15], [0.3, 0.26, 0.18, 0.15], [0.335, 0.4, 0.165, 0.09], [0.36, 0.5, 0.12, 0.02]], sec = path.map(([z, y, w, h], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = nrm([0, b[1] - a[1], b[0] - a[0]]), n = [0, t[2], -t[1]], at = (x, k) => add([x, y, z], n, k); return { in: [at(-w, h), at(-w * 0.88, 0.02), at(-w * 0.45, 0), at(w * 0.45, 0), at(w * 0.88, 0.02), at(w, h)], out: [at(-w - 0.014, h), at(-w * 0.95, -0.005), at(-w * 0.45, -0.02), at(w * 0.45, -0.02), at(w * 0.95, -0.005), at(w + 0.014, h)] }; });
    for (let s = 0; s + 1 < sec.length; s++) for (let i = 0; i < 5; i++) { Q(sec[s].in[i], sec[s].in[i + 1], sec[s + 1].in[i + 1], sec[s + 1].in[i], i === 2 ? PAD : SEAT); Q(sec[s].out[i], sec[s].out[i + 1], sec[s + 1].out[i + 1], sec[s + 1].out[i], i === 2 && s > 2 ? P : BLK); }
    both(s => { const e = s > 0 ? 5 : 0; tube(sec.map(q => add(q.in[e], q.out[e], 1).map(v => v / 2)), 0.011, DK, 5); }); tube(sec[6].in.map((p, i) => add(p, sec[6].out[i], 1).map(v => v / 2)), 0.011, DK, 5);
    both(s => tube([[s * 0.19, 0.24, 0.27], [s * 0.27, 0.1, 0.48]], 0.011, STEEL, 5));   // tirantes del asiento

    // ---------- dirección, depósito y pedales ----------
    const C = [0, 0.395, -0.18], ax = nrm([0, 0.69, 0.72]), u = [1, 0, 0], v = cross(ax, u), ring = (r, a) => add(add(C, u, Math.cos(a) * r), v, Math.sin(a) * r), N = 18;
    tube([[0, 0.09, -0.5], add(C, ax, -0.02)], 0.012, STEEL, 6);
    for (let k = 0; k < N; k++) { const a = k / N * 6.2832, b = (k + 1) / N * 6.2832; tube([ring(0.128, a), ring(0.128, b)], 0.0145, k % 9 === 4 ? P : BLK, 5); }
    for (const a of [0.15, Math.PI - 0.15, -Math.PI / 2]) { const d = [ring(0.02, a + 0.9), ring(0.02, a - 0.9), ring(0.12, a - 0.11), ring(0.12, a + 0.11)]; Q(...d, STEEL); } tube([add(C, ax, -0.012), add(C, ax, 0.012)], 0.036, DK, 8);
    hull([[-0.4, 0.065], [-0.37, 0.085], [-0.2, 0.085], [-0.17, 0.065]].map(([z, w], i) => { const h = i === 0 || i === 3 ? 0.17 : 0.2; return [[-w, 0.07, z], [w, 0.07, z], [w, h - 0.03, z], [w * 0.7, h, z], [-w * 0.7, h, z], [-w, h - 0.03, z]]; }), [0.78, 0.77, 0.68]); tube([[0, 0.2, -0.3], [0, 0.225, -0.3]], 0.024, RED, 8);
    both(s => { const x = s * 0.13; tube([[x, 0.075, -0.6], [x, 0.225, -0.68]], 0.009, STEEL, 5); Q([x - 0.035, 0.17, -0.655], [x + 0.035, 0.17, -0.655], [x + 0.035, 0.245, -0.695], [x - 0.035, 0.245, -0.695], s > 0 ? STEEL : RED); });

    // ---------- motor (derecha), radiador (izquierda) y escape ----------
    box(0.215, 0.09, 0.14, 0.38, 0.2, 0.42, ALU, STEEL); tube([[0.38, 0.145, 0.3], [0.41, 0.145, 0.3]], 0.055, DK, 10); tube([[0.19, 0.145, 0.32], [0.215, 0.145, 0.32]], 0.04, GOLD, 10);
    for (let i = 0; i < 5; i++) { const y = 0.2 + i * 0.026, g = i % 2 ? 0.052 : 0.066; box(0.297 - g, y, 0.235 - g, 0.297 + g, y + 0.026, 0.235 + g, i % 2 ? DK : ALU); }
    box(0.245, 0.33, 0.183, 0.349, 0.362, 0.287, RED); tube([[0.297, 0.362, 0.235], [0.297, 0.395, 0.235]], 0.012, WHT, 6);   // culata y bujía
    tube([[0.297, 0.245, 0.17], [0.297, 0.245, 0.1]], 0.026, STEEL, 7); hull([[0.1, 0.045], [0.08, 0.06], [-0.04, 0.06], [-0.06, 0.04]].map(([z, w]) => [[0.3 - w, 0.2, z], [0.3 + w, 0.2, z], [0.3 + w, 0.27, z], [0.3 + w * 0.6, 0.3, z], [0.3 - w * 0.6, 0.3, z], [0.3 - w, 0.27, z]]), BLK);   // carburador y filtro
    box(0.15, 0.1, 0.3, 0.172, 0.235, 0.6, DK);   // guardacadenas
    tube([[0.297, 0.25, 0.3], [0.297, 0.26, 0.42], [0.25, 0.27, 0.56], [0.12, 0.275, 0.64], [-0.06, 0.275, 0.655], [-0.22, 0.27, 0.62]], [0.022, 0.024, 0.03, 0.044, 0.044, 0.024], STEEL, 8); tube([[-0.2, 0.27, 0.63], [-0.36, 0.265, 0.56]], 0.037, DK, 8); tube([[-0.36, 0.265, 0.56], [-0.395, 0.264, 0.545]], 0.014, STEEL, 6);
    { const f = (x, y, z) => [x, y, z + (y - 0.12) * 0.35]; const bx = (x0, y0, x1, y1, z0, z1, c) => { const V = [f(x0, y0, z0), f(x1, y0, z0), f(x1, y1, z0), f(x0, y1, z0), f(x0, y0, z1), f(x1, y0, z1), f(x1, y1, z1), f(x0, y1, z1)]; for (const q of [[0, 1, 2, 3], [4, 5, 6, 7], [3, 2, 6, 7], [0, 1, 5, 4], [0, 3, 7, 4], [1, 2, 6, 5]]) Q(...q.map(i => V[i]), c); };
      bx(-0.4, 0.12, -0.225, 0.155, 0.1, 0.145, STEEL); bx(-0.4, 0.335, -0.225, 0.37, 0.1, 0.145, STEEL); bx(-0.392, 0.155, -0.233, 0.335, 0.108, 0.137, BLK); for (let i = 0; i < 5; i++) bx(-0.392, 0.175 + i * 0.034, -0.233, 0.181 + i * 0.034, 0.104, 0.108, ALU);
      tube([[-0.24, 0.34, 0.2], [-0.21, 0.25, 0.33], [0.02, 0.12, 0.4], [0.22, 0.15, 0.38]], 0.012, BLK, 5); }
  };
  // rueda lisa: cubierta con el hombro redondeado y llanta honda de tres tornillos (eje en x)
  BRR.kartWheel = (pal, r, hw) => { const mb = new BRR.MeshBuilder(pal), g = mb.group('COLOR'), N = 20, T = (a, b, c, k) => { for (const v of [a, b, c, a, c, b]) { g.pos.push(...v); g.col.push(...k); g.lay.push(0); } }, P = (x, rr, a) => [x, Math.cos(a) * rr, Math.sin(a) * rr], Q = (a, b, c, d, k) => { T(a, b, c, k); T(a, c, d, k); };
    const TR = [0.085, 0.085, 0.09], SH = [0.105, 0.105, 0.11], SW = [0.13, 0.13, 0.138], RI = [0.68, 0.7, 0.74], RD = [0.4, 0.42, 0.46];
    for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, band = (x0, r0, x1, r1, k) => Q(P(x0, r0, a), P(x1, r1, a), P(x1, r1, b), P(x0, r0, b), k); band(-hw * 0.78, r, hw * 0.78, r, TR);
      for (const s of [-1, 1]) { band(s * hw * 0.78, r, s * hw, r * 0.89, SH); band(s * hw, r * 0.89, s * hw * 0.98, r * 0.6, SW); band(s * hw * 0.98, r * 0.6, s * hw * 1.02, r * 0.54, RI); band(s * hw * 1.02, r * 0.54, s * hw * 0.6, r * 0.45, RD); band(s * hw * 0.6, r * 0.45, s * hw * 0.66, r * 0.2, RI); band(s * hw * 0.66, r * 0.2, s * hw * 0.9, r * 0.13, RD); T(P(s * hw * 0.9, r * 0.13, a), P(s * hw * 0.9, r * 0.13, b), [s * hw * 0.9, 0, 0], RI); } }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const c = i / 3 * 6.2832 + 0.3, x = s * hw * 0.72, d = 0.16; Q(P(x, r * 0.26, c - d), P(x, r * 0.26, c + d), P(x, r * 0.4, c + d), P(x, r * 0.4, c - d), [0.05, 0.05, 0.06]); }
    return mb; };
})();
