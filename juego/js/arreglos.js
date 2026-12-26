// Remates de los mapas originales que el juego dejó a medias: aquí van las piezas que faltan, mapa por mapa. Solo se añade decorado (y, donde hace falta, su choque);
// el recorrido y lo que ya había no cambian.
"use strict";
(function () {
  const BRR = window.BRR, HOR = [.50, .49, .46], OSC = [.17, .17, .18], NEG = [.03, .03, .035], ASF = [.115, .115, .12], AMA = [.92, .68, .07], BLA = [.88, .88, .85], LUZ = [1.5, 1.3, .85];
  const cara = (K, P, col, tex) => { const n = K.cross(K.sub(P[1], P[0]), K.sub(P[2], P[0])), l = Math.hypot(...n) || 1; K.quad(P, n.map(v => v / l), col, tex && K.rect(tex), 1); };
  BRR.ARREGLOS = {
    // Irlanda: el paso bajo la carretera del fondo de la recta solo tenía el suelo (uno de los dos, metro y medio más bajo): por los lados se veía el cielo
    RIG3: { oculta: /^TUNNEL1$/, monta({ K, alto, choque }) {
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
