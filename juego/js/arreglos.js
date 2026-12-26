// Remates de los mapas originales que el juego dejó a medias: aquí van las piezas que faltan, mapa por mapa. Solo se añade decorado (y, donde hace falta, su choque);
// el recorrido y lo que ya había no cambian.
"use strict";
(function () {
  const BRR = window.BRR, HOR = [.50, .49, .46], OSC = [.17, .17, .18], NEG = [.03, .03, .035], ASF = [.115, .115, .12], AMA = [.92, .68, .07], BLA = [.88, .88, .85], LUZ = [1.5, 1.3, .85];
  const cara = (K, P, col, tex) => { const n = K.cross(K.sub(P[1], P[0]), K.sub(P[2], P[0])), l = Math.hypot(...n) || 1; K.quad(P, n.map(v => v / l), col, tex && K.rect(tex), 1); };
  // túnel excavado entero: dos bocas (muro de piedra hasta el borde de la colina y aletas a los lados) y el paso forrado por dentro. W(u, y, w) lleva «a lo ancho, altura, a lo largo» al mundo.
  // t: { a: mitad del hueco de la colina, b: mitad del paso, y: suelo, h: alto del paso, w0, w1: extremos del paso, f: fondo de la boca, bordes: altura de la colina sobre cada boca en u = -a, -a/3, a/3, a }
  const tunel = (K, W, t, C) => { const Q = (P, c, tx) => { K.ciu = tx === 'sillar' || tx === 'adobe' || tx === 'hormigon' ? 1 : 0; const R = P.map(p => W(...p)), n = K.norm(K.cross(K.sub(R[1], R[0]), K.sub(R[2], R[0]))); K.quad(R, n, c, tx && K.rect(tx), 1); K.ciu = 0; }, m = (c, k) => c.map(v => v * k), { a, b, y, h, w0, w1, f } = t, yt = y + h; K.claro = 1;
    // forro: paredes y techo a tramos (más oscuro hacia el centro), con costillas y focos
    const L = Math.abs(w1 - w0), n = Math.round(L / 4), sg = Math.sign(w1 - w0), luz = w => (C.luz || .30) + .5 * Math.abs((w - (w0 + w1) / 2) / (L / 2)) ** 2;
    for (let i = 0; i < n; i++) { const p = w0 + sg * L * i / n, q = w0 + sg * L * (i + 1) / n, k = [luz(p), luz(q)], G = c => [m(c, k[0]), m(c, k[1]), m(c, k[1]), m(c, k[0])];
      for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const u = s * (b - .03), y0 = y + h * j / 2, y1 = y + h * (j + 1) / 2; Q([[u, y0, p], [u, y0, q], [u, y1, q], [u, y1, p]], G(C.pared), C.tp || 'sillar'); }
      for (let j = 0; j < 4; j++) { const u0 = -b + b * j / 2, u1 = u0 + b / 2; Q([[u0, yt - .03, p], [u0, yt - .03, q], [u1, yt - .03, q], [u1, yt - .03, p]], G(C.techo), C.tt || 'piedra'); Q([[u0, y + .04, p], [u0, y + .04, q], [u1, y + .04, q], [u1, y + .04, p]], G(C.suelo), C.ts || 'adobe'); } }
    const viga = (u0, y0, p0, u1, y1, p1, c, tx) => { const A = W(u0, y0, p0), B = W(u1, y1, p1); K.caja(Math.min(A[0], B[0]), y0, Math.min(A[2], B[2]), Math.max(A[0], B[0]), y1, Math.max(A[2], B[2]), c, tx, .04); };
    for (let i = 0; i <= n; i += 2) { const p = w0 + sg * L * i / n, q0 = p - .22, q1 = p + .22, c = m(C.viga, i === 0 || i === n ? 1 : luz(p) + .25); for (const s of [-1, 1]) viga(s > 0 ? b - .3 : -b - .05, y, q0, s > 0 ? b + .05 : -b + .3, yt, q1, c, C.tv || 'madera'); viga(-b, yt - .32, q0, b, yt + .05, q1, c, C.tv || 'madera');
      if (i && i < n) for (const s of [-1, 1]) { viga(s * b * .55 - .35, yt - .48, p - .12, s * b * .55 + .35, yt - .34, p + .12, LUZ); } }
    if (!t.bordes) return;
    // bocas
    for (const [w, e, B] of [[w0, -sg, t.bordes[0]], [w1, sg, t.bordes[1]]]) { const fo = w + e * (f + .5), X = [-a, -b, -a / 3, a / 3, b, a], alto = u => { const v = (u + a) / (2 * a) * 3, i = Math.min(2, Math.floor(v)); return B[i] + (B[i + 1] - B[i]) * (v - i) + .12; };
      for (let i = 0; i < 5; i++) { const u0 = X[i], u1 = X[i + 1], y0 = u => Math.abs(u) > b + .01 ? alto(u) - .01 : yt, k0 = u0, nF = 3; for (let j = 0; j < nF; j++) { const A = u => y0(u) + (alto(u) - y0(u)) * j / nF, D = u => y0(u) + (alto(u) - y0(u)) * (j + 1) / nF; Q([[k0, A(u0), w], [u1, A(u1), w], [u1, D(u1), w], [k0, D(u0), w]], C.muro, 'piedra'); }
        Q([[u0, alto(u0), w + e * .3], [u1, alto(u1), w + e * .3], [u1, alto(u1) + .02, w - e * .5], [u0, alto(u0) + .02, w - e * .5]], C.canto, 'piedra'); Q([[u0, alto(u0) - .55, w + e * .3], [u1, alto(u1) - .55, w + e * .3], [u1, alto(u1), w + e * .3], [u0, alto(u0), w + e * .3]], C.canto, 'piedra'); }   // canto del muro: tapa el borde de la colina
      for (const s of [-1, 1]) { const T = [s * (a + .15), alto(s * a), w - e * .1], M = [s * b, yt, w], P = [s * b, y, w], F = [s * (a + .15), y - .1, w + e * (f + .25)], mz = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k); for (let j = 0; j < 4; j++) { Q([mz(P, F, j / 4), mz(P, F, (j + 1) / 4), mz(M, F, (j + 1) / 4), mz(M, F, j / 4)], C.muro, 'piedra'); Q([mz(M, F, j / 4), mz(M, F, (j + 1) / 4), mz(T, F, (j + 1) / 4), mz(T, F, j / 4)], C.muro, 'piedra'); } }
      const uF = j => -a + 2 * a * j / 6, uP = j => -b + 2 * b * j / 6; for (let j = 0; j < 6; j++) Q([[uP(j), y + .04, w], [uP(j + 1), y + .04, w], [uF(j + 1), y + .04, fo], [uF(j), y + .04, fo]], C.suelo, 'adobe');
      viga(-b - .5, yt - .05, w + e * .02, b + .5, yt + .6, w + e * .4, C.viga, 'madera'); for (const s of [-1, 1]) viga(s > 0 ? b - .05 : -b - .5, y, w + e * .02, s > 0 ? b + .5 : -b + .05, yt, w + e * .4, C.viga, 'madera'); } };
  const LAVA = { pared: [.40, .38, .42], techo: [.80, .76, .84], suelo: [.50, .48, .52], viga: [.50, .48, .50], tv: 'piedra', ts: 'hormigon', luz: .75 };
  BRR.ARREGLOS = {
    // Hawái: los dos túneles de roca tenían el techo negro liso
    CHOPPER3: { monta({ K }) { for (const [x, y, z] of [[1044, 24, -880], [828, 30.25, -864]]) tunel(K, (u, v, w) => [w, v, z + u], { b: 8, y, h: 6.3, w0: x - 12, w1: x + 12 }, LAVA); } },
    // Méjico: al muro de las bocas le faltaba un trozo por arriba (se veía el cielo) y por dentro era gris liso
    DIRT3: { oculta: /TUNN/, monta({ K }) { tunel(K, (u, y, w) => [724 + u, y, w], { a: 12, b: 8, y: 16.5, h: 6.3, w0: -816, w1: -792, f: 8, bordes: [[32.7, 33.7, 33.7, 32.7], [32.8, 33.8, 33.8, 32.7]] }, { muro: [.62, .42, .17], canto: [.70, .50, .24], pared: [.58, .40, .20], techo: [.46, .32, .17], suelo: [.50, .30, .10], viga: [.34, .21, .11] }); } },
    // Irlanda: el paso bajo la carretera del fondo de la recta solo tenía el suelo (uno de los dos, metro y medio más bajo): por los lados se veía el cielo
    RIG3: { oculta: /^TUNNEL1$/, monta({ K, alto, choque }) { K.claro = 1;
      for (const [z0, z1] of [[-1112, -1136], [-1144, -1168]]) { const y = 18.05, X0 = 1127.4, X1 = 1151, Y = 27.4, n = 6, caja = (a, b, c, d, e, f, col, t, bi = .04) => K.caja(Math.min(a, d), Math.min(b, e), Math.min(c, f), Math.max(a, d), Math.max(b, e), Math.max(c, f), col, t, bi);
        const techo = x => Math.min(Y, 18 + Math.max(0, x - 1128) / 8 * 9.8 + .1), luz = x => Math.max(.10, 1 - Math.max(0, x - 1130) / 17), sent = Math.sign(z1 - z0);
        for (let i = 0; i < n; i++) { const a = X0 + (X1 - X0) * i / n, b = X0 + (X1 - X0) * (i + 1) / n, k = [luz(a), luz(b)], m = (c, q) => c.map(v => v * q), Q = (P, c, t) => { const nn = K.norm(K.cross(K.sub(P[1], P[0]), K.sub(P[2], P[0]))); K.quad(P, nn, [m(c, k[0]), m(c, k[1]), m(c, k[1]), m(c, k[0])], t && K.rect(t), 1); };
          Q([[a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1]], ASF); for (const z of [z0 + sent * .12, z1 - sent * .12]) { Q([[a, y, z], [b, y, z], [b, techo(b), z], [a, techo(a), z]], HOR, 'piedra'); if (techo(a) > y + 1.5) Q([[a, y + .95, z + (z < (z0 + z1) / 2 ? .04 : -.04)], [b, y + .95, z + (z < (z0 + z1) / 2 ? .04 : -.04)], [b, y + 1.25, z + (z < (z0 + z1) / 2 ? .04 : -.04)], [a, y + 1.25, z + (z < (z0 + z1) / 2 ? .04 : -.04)]], AMA); }
          if (b > 1136) Q([[Math.max(a, 1135.6), Y, z0], [b, Y, z0], [b, Y, z1], [Math.max(a, 1135.6), Y, z1]], HOR, 'piedra'); }
        cara(K, [[X1, y, z0], [X1, y, z1], [X1, Y, z1], [X1, Y, z0]], NEG);   // el fondo se pierde en lo oscuro
        const zm = (z0 + z1) / 2; for (let i = 0; i < 5; i++) for (const d of [-.09, .09]) { const x = 1128.6 + i * 3.4; cara(K, [[x, y + .03, zm + d * 1.6 - .07], [x + 2, y + .03, zm + d * 1.6 - .07], [x + 2, y + .03, zm + d * 1.6 + .07], [x, y + .03, zm + d * 1.6 + .07]], AMA.map(v => v * luz(x) * .8)); }
        for (const x of [1138, 1142.5, 1147]) for (const z of [zm - 5.5, zm + 5.5]) caja(x, Y - .16, z - .14, x + 1.7, Y - .02, z + .14, LUZ, null, 0);
        caja(1134.9, Y - .55, z0 + sent * .02, 1135.9, Y + .55, z1 - sent * .02, HOR, 'piedra', .06); for (let i = 0; i < 24; i++) { const a = z0 + (z1 - z0) * i / 24, b = z0 + (z1 - z0) * (i + 1) / 24; caja(1134.84, Y - .5, a, 1134.9, Y - .16, b, i % 2 ? OSC : AMA, null, 0); }   // dintel con la franja de altura limitada
        for (const z of [z0 - sent * .02, z1 + sent * .02]) { const q = Math.sign(zm - z) * .7; for (let i = 0; i < 4; i++) { const a = X0 + i * 2, b = a + 2; cara(K, [[a, techo(a) - .02, z], [b, techo(b) - .02, z], [b, techo(b) + .35, z], [a, techo(a) + .35, z]], HOR, 'piedra'); cara(K, [[a, techo(a) + .35, z], [b, techo(b) + .35, z], [b, techo(b) + .35, z + q], [a, techo(a) + .35, z + q]], HOR, 'piedra'); } }   // aletas de hormigón que siguen el talud
        choque([1144, 16, z0], [1144, 16, z1], [1144, 28, z1]); choque([1144, 16, z0], [1144, 28, z1], [1144, 28, z0]); choque([1126, 18, z0], [1144, 18, z0], [1144, 18, z1]); choque([1126, 18, z0], [1144, 18, z1], [1126, 18, z1]); } } },
  };
})();
