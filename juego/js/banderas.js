// Banderines de los controles: mástil redondo con su peana y su bola, y una tela roja con cola de golondrina que ondea de verdad
// (la onda nace en el mástil y crece hacia la punta). El movimiento es un bucle de 40 mallas que se repite sin saltos; cada banderín va a su aire.
"use strict";
(function () {
  const BRR = window.BRR, V = BRR.V, TAU = Math.PI * 2, N = 40, L = 4.3, Y0 = 2.55, Y1 = 4.75, NU = 18, VS = [0, .2, .42, .58, .8, 1];
  const ROJO = [.86, .035, .05], BLANCO = [.95, .95, .93], MASTIL = [.9, .9, .88], ORO = [.95, .68, .12], NEGRO = [.09, .09, .1];
  const punto = (u, v, t) => { const uu = u * (1 - .17 * (u > .8 ? (u - .8) / .2 : 0) * (1 - Math.abs(v * 2 - 1))), a = Math.pow(uu, .75), f = TAU * (uu * 1.35 - t) + v * .7;   // cola: el centro del borde, metido hacia dentro
    const x = a * (.42 * Math.sin(f) + .13 * Math.sin(2 * f + 1.3 + v * 1.1)), y = Y0 + (Y1 - Y0) * v - .34 * uu * uu + a * .1 * Math.sin(f + 1.9), z = -(.08 + uu * L * (.965 + .02 * Math.cos(2 * f))); return [x, y, z]; };
  const tri = (g, p, n, c) => { for (let i = 0; i < 3; i++) { g.pos.push(...p[i]); g.nrm.push(...n[i]); g.col.push(...c); g.lay.push(0); } };
  function torno(g, P, c, k = 12) {   // cuerpo de revolución: P = [[radio, altura], …]
    for (let i = 0; i < P.length - 1; i++) { const [r0, y0] = P[i], [r1, y1] = P[i + 1], dy = y1 - y0, dr = r0 - r1, l = Math.hypot(dy, dr) || 1; for (let j = 0; j < k; j++) { const q = [j, j + 1].map(m => [Math.cos(m * TAU / k), Math.sin(m * TAU / k)]), n = q.map(([x, z]) => [x * dy / l, dr / l, z * dy / l]);
      const a = [q[0][0] * r0, y0, q[0][1] * r0], b = [q[1][0] * r0, y0, q[1][1] * r0], d = [q[0][0] * r1, y1, q[0][1] * r1], e = [q[1][0] * r1, y1, q[1][1] * r1]; if (r0 > 0) tri(g, [a, d, b], [n[0], n[0], n[1]], c); if (r1 > 0) tri(g, [b, d, e], [n[1], n[0], n[1]], c); } } }
  function malla(t) { const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'); g.nrm = []; g.col = g.col || [];
    torno(g, [[.34, -.25], [.34, .07], [.27, .13], [.1, .15]], NEGRO); torno(g, [[.075, .1], [.06, 4.95]], MASTIL, 10); torno(g, [[0, 4.93], [.09, 4.96], [.125, 5.05], [.09, 5.14], [0, 5.17]], ORO, 10);
    for (const y of [Y0 + .12, Y1 - .12]) torno(g, [[.095, y - .06], [.095, y + .06]], NEGRO, 10);
    const e = .004, nor = (u, v) => { const a = V.sub(punto(Math.min(1, u + e), v, t), punto(Math.max(0, u - e), v, t)), b = V.sub(punto(u, Math.min(1, v + e), t), punto(u, Math.max(0, v - e), t)); return V.norm(V.cross(a, b)); };
    for (let i = 0; i < NU; i++) for (let j = 0; j < VS.length - 1; j++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / NU, VS[b]]), P = Q.map(q => punto(q[0], q[1], t)), n = Q.map(q => nor(q[0], q[1])), m = n.map(x => x.map(k => -k)), c = i === 0 ? BLANCO : ROJO;
      tri(g, [P[0], P[1], P[2]], [n[0], n[1], n[2]], c); tri(g, [P[0], P[2], P[3]], [n[0], n[2], n[3]], c); tri(g, [P[0], P[2], P[1]], [m[0], m[2], m[1]], c); tri(g, [P[0], P[3], P[2]], [m[0], m[3], m[2]], c); }
    return mb; }
  BRR.banderin = R => { const fr = new Map(); for (let i = 0; i < N; i++) fr.set(i, R.upload(malla(i / N))); return { fr, n: N, fps: 34 }; };
  BRR.banderin.malla = malla;
})();
