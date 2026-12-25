// Ruedas hechas por código con formas suaves: las llantas del garaje (17 estilos con radios de verdad, fondo, disco de freno y tuercas) y las ruedas de las motos.
// La rueda gira sobre el eje x. BRR.llanta(mb, { r, hw, lado, estilo, col, frac, cx }) · BRR.ruedaMoto(mb, { r, hw, tipo, col, tras })
"use strict";
(function () {
  const BRR = window.BRR, PI2 = Math.PI * 2, GOMA = [0.062, 0.062, 0.068], FLANCO = [0.1, 0.1, 0.108], SURCO = [0.03, 0.03, 0.034], NEGRO = [0.035, 0.035, 0.04], DISCO = [0.5, 0.51, 0.54], CROMO = [0.82, 0.83, 0.86];
  const luz = (c, k) => c.map(v => Math.min(1, v * k)), nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  // torno: perfil [[x, radio, color de la franja que empieza], …]; s = 1 mira hacia fuera (goma), −1 hacia dentro (fondo de la llanta)
  function torno(S, prof, s, N = 32) { S.malla(prof.map(([x, r]) => Array.from({ length: N }, (_, k) => { const a = k / N * PI2; return [x, Math.cos(a) * r, Math.sin(a) * r]; })), null, { cierra: 1, tira: r => prof[r][2], fuera: (p, r, c) => { const a = prof[Math.max(0, r - 1)], b = prof[Math.min(prof.length - 1, r + 1)], tx = b[0] - a[0], tr = b[1] - a[1], t = c / N * PI2; return [-tr * s, tx * s * Math.cos(t), tx * s * Math.sin(t)]; } }); }
  // cara plana de cuatro puntos, mirando hacia n
  const cara = (S, a, b, c, d, n, col) => { S.tri(a, b, c, n, n, n, col, col, col); S.tri(a, c, d, n, n, n, col, col, col); };

  // estilos: radios = listas de puntos [radio, ángulo, medio ancho] en fracción de la llanta (0,16 el buje … 0,92 el aro); plato = llanta cerrada con agujeros
  const rep = (n, f, o = 0) => [...Array(n)].flatMap((_, i) => f(i / n * PI2 + o)), recto = (w0, w1, wm) => a => [[[0.14, a, w0], [0.52, a, wm == null ? (w0 + w1) / 2 : wm], [0.93, a, w1]]];
  const EST = {
    malla: { radios: rep(11, a => [1, -1].map(s => [[0.15, a, 0.032], [0.42, a + s * 0.1, 0.026], [0.68, a + s * 0.22, 0.026], [0.93, a + s * 0.3, 0.036]])), pernos: 22, hondo: 0.4 },
    radios5: { radios: rep(5, a => [[[0.14, a, 0.135], [0.4, a, 0.12], [0.72, a, 0.145], [0.93, a, 0.215]]]), nervio: 1 }, multi: { radios: rep(14, recto(0.034, 0.045, 0.028)) },
    estrella: { radios: rep(6, a => [[[0.14, a, 0.085], [0.34, a, 0.065], [0.5, a, 0.075]], ...[1, -1].map(s => [[0.44, a + s * 0.04, 0.04], [0.68, a + s * 0.12, 0.036], [0.93, a + s * 0.17, 0.05]])]) },
    disco: { plato: 1, huecos: rep(5, a => [[0.6, a, 0.11, 0.055]], 0.6) }, acero: { plato: 1, acero: 1, huecos: rep(8, a => [[0.64, a, 0.075, 0.075]]) },
    jdm6: { radios: rep(6, recto(0.115, 0.115, 0.082)), hondo: 0.55 }, ysp: { radios: rep(5, a => [[[0.14, a, 0.1], [0.36, a, 0.07], [0.52, a, 0.085]], ...[1, -1].map(s => [[0.46, a + s * 0.05, 0.045], [0.7, a + s * 0.17, 0.04], [0.93, a + s * 0.27, 0.055]])]) },
    doble5: { radios: rep(5, a => [1, -1].map(s => [[0.14, a + s * 0.24, 0.05], [0.5, a + s * 0.125, 0.044], [0.93, a + s * 0.105, 0.058]])) }, comp10: { radios: rep(10, recto(0.06, 0.066, 0.04)), hondo: 0.62 },
    tres: { radios: rep(3, a => [[[0.14, a, 0.17], [0.38, a, 0.17], [0.7, a, 0.235], [0.93, a, 0.36]]], 0.5), nervio: 1 }, multi20: { radios: rep(20, recto(0.024, 0.032, 0.02)) },
    puntas: { radios: rep(5, a => [1, -1].map(s => [[0.14, a + s * 0.12, 0.045], [0.45, a + s * 0.09, 0.036], [0.93, a + s * 0.25, 0.075]])), nervio: 0, hondo: 0.5 },
    rally: { plato: 1, llano: 1, huecos: rep(8, a => [[0.58, a, 0.115, 0.115]]) }, turbina: { plato: 1, huecos: rep(16, a => [[0.68, a, 0.034, 0.17, 0.42]]) },
    estrella7: { radios: rep(7, recto(0.1, 0.05, 0.07)), hondo: 0.45 }, clasica8: { radios: rep(8, a => [[[0.14, a, 0.075], [0.4, a, 0.046], [0.72, a, 0.05], [0.93, a, 0.09]]]), pernos: 0 } };
  BRR.LLANTAS = EST;
  function goma(S, r, hw, rr, N) { const h = r - rr, L = [[-0.86, rr - 0.002, FLANCO], [-0.96, rr + h * 0.12, FLANCO], [-1, rr + h * 0.42, FLANCO], [-0.985, rr + h * 0.72, FLANCO], [-0.93, r - h * 0.1, GOMA], [-0.82, r, GOMA], [-0.4, r, SURCO], [-0.38, r - h * 0.07, SURCO], [-0.3, r - h * 0.07, SURCO], [-0.28, r, GOMA]], M = L.slice().reverse().map(([x, q], i, A) => [-x, q, i < 3 ? SURCO : i === 3 ? GOMA : i < 5 ? GOMA : FLANCO]);
    torno(S, [...L, ...M].map(([x, q, c]) => [x * hw, q, c]), 1, N); }
  BRR.llanta = (mb, o) => { const S = BRR.tallerSuave(mb), { r, hw, lado: s, col, frac, cx = 0 } = o, E = EST[o.estilo] || EST.radios5, rr = r * frac, N = 32, X = f => s * hw * f, osc = luz(col, 0.42), hondo = E.hondo || 0.35;
    const prof = q => E.llano ? 0.86 - 0.5 * hondo * Math.max(0, 1 - (q - 0.15) / 0.25) ** 2 : 0.92 - hondo * Math.max(0, 1 - (q - 0.12) / 0.82) ** 1.35;   // cuánto se mete la cara hacia el buje
    S.en({ p: [cx, 0, 0], u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], k: 1 }, () => {
      goma(S, r, hw, rr, N);
      torno(S, [[0.86, 1.0, col], [0.99, 0.995, col], [1.0, 0.97, col], [0.97, 0.945, luz(col, 0.8)], [0.9, 0.925, osc], [-0.55, 0.88, osc], [-0.56, 0.0, NEGRO]].map(([x, q, c]) => [X(x), rr * q, c]), s, N);   // labio y fondo
      if (!E.plato) torno(S, [[0.06, 0.24, DISCO], [0.1, 0.3, DISCO], [0.1, 0.74, luz(DISCO, 0.7)], [0.0, 0.75, DISCO]].map(([x, q, c]) => [X(x), rr * q, c]), -s, N);   // disco de freno
      // radios: cara de delante y dos biseles
      const alto = Math.max(hw * 0.3, rr * 0.07), pt = (q, a, w, x) => [x, Math.cos(a) * q * rr - Math.sin(a) * w * rr, Math.sin(a) * q * rr + Math.cos(a) * w * rr];
      for (const L of E.radios || []) for (let i = 0; i + 1 < L.length; i++) { const f = ([q, a, w]) => { const x = X(prof(q)), k = Math.max(0.5, 1 - 0.014 / w); return [pt(q, a, -w, x - s * alto), pt(q, a, -w * k, x), pt(q, a, w * k, x), pt(q, a, w, x - s * alto)]; }, A = f(L[i]), B = f(L[i + 1]), a = (L[i][1] + L[i + 1][1]) / 2, t = [-Math.sin(a), Math.cos(a)], dq = (prof(L[i + 1][0]) - prof(L[i][0])) * hw / ((L[i + 1][0] - L[i][0]) * rr), n = nrm([s, -dq * Math.cos(a), -dq * Math.sin(a)]);
        cara(S, A[1], B[1], B[2], A[2], n, col); cara(S, A[0], B[0], B[1], A[1], nrm([s * 0.35, -t[0], -t[1]]), luz(col, 0.78)); cara(S, A[2], B[2], B[3], A[3], nrm([s * 0.35, t[0], t[1]]), luz(col, 0.78));
        if (E.nervio && i) { const g = ([q, a2, w]) => { const x = X(prof(q)) + s * 0.002; return [pt(q, a2, -w * 0.28, x), pt(q, a2, w * 0.28, x)]; }, a0 = g(L[i]), b0 = g(L[i + 1]); cara(S, a0[0], b0[0], b0[1], a0[1], n, luz(col, 0.5)); } }
      // plato con agujeros
      if (E.plato) { const Q = [0.14, 0.24, 0.32, 0.45, 0.6, 0.75, 0.86, 0.93], ac = q => E.acero ? prof(q) - 0.16 + 0.2 * Math.exp(-(((q - 0.42) / 0.13) ** 2)) : prof(q); torno(S, Q.map(q => [X(ac(q)), rr * q, col]), -s, N);
        for (const [q, a, w, l, gi = 0] of E.huecos) { const n = 14, P = d => k => { const u = Math.cos(k / n * PI2), v = Math.sin(k / n * PI2), qq = q + u * l * d, aa = a + gi * u * l * d / q; const p = pt(qq, aa, v * w * d, X(ac(qq))); return p; }, F = (d, dx) => Array.from({ length: n }, (_, k) => { const p = P(d)(k); return [p[0] + s * dx, p[1], p[2]]; }), c0 = X(ac(q)) + s * 0.0035;
          S.malla([F(1.16, 0.001), F(1.08, 0.006), F(0.97, 0.0035)], null, { cierra: 1, tira: i => i ? osc : luz(col, 1.1), fuera: () => [s, 0, 0] }); const R1 = F(0.98, 0.0035), m = pt(q, a, 0, c0); for (let k = 0; k < n; k++) { const b = R1[k], c = R1[(k + 1) % n]; S.tri(m, b, c, [s, 0, 0], [s, 0, 0], [s, 0, 0], NEGRO, NEGRO, NEGRO); } } }
      // buje, tuercas y tapa
      const xb = prof(0.16) + 0.03, base = E.acero ? xb - 0.1 : xb; torno(S, [[base - 0.3, 0.215, luz(col, 0.7)], [base - 0.02, 0.21, col], [base, 0.195, col], [base, 0.1, luz(col, 0.5)], [base + 0.03, 0.095, luz(col, 0.55)], [base + 0.05, 0.088, luz(col, 0.75)], [base + 0.065, 0.065, luz(col, 0.75)], [base + 0.068, 0.0, col]].map(([x, q, c]) => [X(x), rr * q, c]), s, 20);
      const perno = (q, a, t, x, c) => S.tubo([{ p: pt(q, a, 0, X(x)), a: t, c }, { p: pt(q, a, 0, X(x) + s * t * 1.3), a: t * 0.85, c }], 6, [0, 1, 0], { punta: 0.2 }); for (let i = 0; i < 5; i++) perno(0.147, i / 5 * PI2 + 0.3, rr * 0.022, base, CROMO); for (let i = 0; i < (E.pernos || 0); i++) perno(0.955, (i + 0.5) / E.pernos * PI2, rr * 0.013, 0.955, luz(CROMO, 0.95));
    }); };

  // ---------- ruedas de las motos ----------
  BRR.ruedaMoto = (mb, { r, hw, tipo, col, tras }) => { const S = BRR.tallerSuave(mb), pt = (q, a, x) => [x, Math.cos(a) * q, Math.sin(a) * q];
    if (tipo === 'escuter') { const rr = r * 0.6; torno(S, [[-0.7, rr, FLANCO], [-0.95, r * 0.7, [0.88, 0.87, 0.82]], [-1, r * 0.82, FLANCO], [-0.9, r * 0.92, GOMA], [-0.55, r * 0.985, GOMA], [-0.1, r, SURCO], [-0.08, r * 0.985, SURCO], [0.08, r * 0.985, SURCO], [0.1, r, GOMA], [0.55, r * 0.985, GOMA], [0.9, r * 0.92, FLANCO], [1, r * 0.82, [0.88, 0.87, 0.82]], [0.95, r * 0.7, FLANCO], [0.7, rr, FLANCO]].map(([x, q, c]) => [x * hw, q, c]), 1, 30);
      for (const s of [1, -1]) { torno(S, [[0.7, 1.02, CROMO], [0.78, 0.98, CROMO], [0.72, 0.9, col], [0.4, 0.8, col], [0.35, 0.5, col], [0.62, 0.4, CROMO], [0.8, 0.3, CROMO], [0.85, 0.0, CROMO]].map(([x, q, c]) => [s * x * hw, q * rr, c]), s, 24); for (let i = 0; i < 5; i++) { const a = i / 5 * PI2; S.tubo([{ p: pt(rr * 0.64, a, s * hw * 0.33), a: rr * 0.08, c: NEGRO }, { p: pt(rr * 0.64, a, s * hw * 0.42), a: rr * 0.08, c: NEGRO }], 8, [0, 1, 0], { punta: 0.1 }); } } return; }
    const rr = r * 0.76, oro = [0.78, 0.58, 0.2]; torno(S, [[-0.62, rr, FLANCO], [-0.9, r * 0.84, FLANCO], [-0.85, r * 0.92, GOMA], [-0.45, r * 0.965, GOMA], [0.45, r * 0.965, GOMA], [0.85, r * 0.92, FLANCO], [0.9, r * 0.84, FLANCO], [0.62, rr, FLANCO]].map(([x, q, c]) => [x * hw, q, c]), 1, 30);
    // tacos
    const nt = 26; for (let i = 0; i < nt; i++) { const da = PI2 / nt * 0.27, taco = (a, x0, x1, r0, r1) => { const A = [[a - da, x0], [a + da, x0], [a + da, x1], [a - da, x1]], B = A.map(([b, x]) => pt(r0, b, x)), C = A.map(([b, x]) => pt(r1, b, x)), n = [0, Math.cos(a), Math.sin(a)], t = [0, -Math.sin(a), Math.cos(a)]; cara(S, ...C, n, luz(GOMA, 1.35)); cara(S, B[0], B[3], C[3], C[0], t.map(v => -v), GOMA); cara(S, B[1], B[2], C[2], C[1], t, GOMA); cara(S, B[0], B[1], C[1], C[0], [-1, 0, 0], GOMA); cara(S, B[2], B[3], C[3], C[2], [1, 0, 0], GOMA); };
      const a = i / nt * PI2, m = PI2 / nt / 2; if (i % 2) taco(a, -hw * 0.42, hw * 0.42, r * 0.95, r); else { taco(a, -hw * 0.62, -hw * 0.12, r * 0.95, r); taco(a, hw * 0.12, hw * 0.62, r * 0.95, r); } taco(a + m, -hw * 0.98, -hw * 0.6, r * 0.88, r * 0.965); taco(a + m, hw * 0.6, hw * 0.98, r * 0.88, r * 0.965); }
    for (const s of [1, -1]) torno(S, [[0.62, 1.01, oro], [0.6, 0.96, oro], [0.35, 0.93, oro], [0.3, 0.88, oro], [0, 0.88, oro]].map(([x, q, c]) => [s * x * hw, q * rr, c]), s, 28);
    for (let i = 0; i < 20; i++) { const a = i / 20 * PI2, s = i % 2 ? 1 : -1, d = (i % 4 < 2 ? 1 : -1) * 0.28; S.tubo([{ p: pt(rr * 0.14, a + d, s * hw * 0.55), a: 0.0032, c: CROMO }, { p: pt(rr * 0.89, a, 0), a: 0.0032, c: CROMO }], 4, [1, 0.2, 0], { tapa: 0 }); }
    torno(S, [[-0.85, 0, DISCO], [-0.85, 0.09, DISCO], [-0.6, 0.17, DISCO], [-0.45, 0.17, luz(DISCO, 0.7)], [-0.4, 0.1, luz(DISCO, 0.7)], [0.4, 0.1, luz(DISCO, 0.7)], [0.45, 0.17, DISCO], [0.6, 0.17, DISCO], [0.85, 0.09, DISCO], [0.85, 0, DISCO]].map(([x, q, c]) => [x * hw, q * rr, c]), 1, 16);
    const anillo = (x, q0, q1, c, g = 0.004) => { torno(S, [[x + g, q0, c], [x + g, q1, c], [x - g, q1, c], [x - g, q0, c]], -1, 26); }; anillo(-hw * 0.78, rr * 0.3, rr * 0.44, luz(DISCO, 1.2)); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2; S.tubo([{ p: pt(rr * 0.14, a, -hw * 0.75), a: 0.006, c: DISCO }, { p: pt(rr * 0.32, a + 0.25, -hw * 0.78), a: 0.006, c: DISCO }], 5, [1, 0, 0], { tapa: 0 }); }
    if (tras) { anillo(hw * 0.8, rr * 0.34, rr * 0.5, oro); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2; S.tubo([{ p: pt(rr * 0.12, a, hw * 0.75), a: 0.008, c: oro }, { p: pt(rr * 0.36, a, hw * 0.8), a: 0.008, c: oro }], 5, [1, 0, 0], { tapa: 0 }); } } };
  BRR.tornoSuave = torno;
})();
