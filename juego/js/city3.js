// CITY3: el mapa urbano que el juego de 1995 traía sin terminar (sin ficha, sin controles y sin país). Se ambienta en San Francisco:
// los dos bultos del asfalto pasan a ser rampas de verdad para saltar la avenida, las vallas que cortaban la calle al caer son conos,
// y las calles llevan rayas amarillas, pasos de cebra, bocas de incendio, buzones y tranvías de cable.
"use strict";
(function () {
  const BRR = window.BRR, CS = 8;
  // rampas: borde de entrada, borde de salida y centro de la calle, en metros
  const RAMPAS = [{ x0: 1190, x1: 1169, z: -1212 }, { x0: 1428, x1: 1449, z: -1348 }], ANCHO = 15, ALTO = 3.1;
  // vértices del terreno que formaban los bultos: se igualan con los de al lado
  const BULTOS = [[146, 151, 145, 147], [146, 152, 145, 147], [180, 168, 179, 183], [181, 168, 179, 183], [180, 169, 179, 183], [181, 169, 179, 183]];
  const perfil = t => t * (.30 + .70 * t);
  const corta = (x, z) => { const j = -z / CS, i = x / CS; return (Math.abs(i - 145) < .1 || Math.abs(i - 140) < .1) && j > 149.2 && j < 153.8 || (Math.abs(i - 182) < .1 || Math.abs(i - 186) < .1) && j > 166.2 && j < 170.8; };
  BRR.CITY3 = {
    corta,
    alturas(hgt) { for (const [i, j, a, b] of BULTOS) { const h = k => hgt[j * 256 + k]; hgt[j * 256 + i] = h(a) + (h(b) - h(a)) * (i - a) / (b - a); } },
    rampas: RAMPAS,
    monta(o) { const { mb, alto, choque, asfalto, farolas } = o, N = BRR.NAT, K = N.taller(), Y = (x, z, d = 0) => alto(x, z) + d;
      const MAD = [.50, .35, .21], MET = [.45, .47, .50], AMA = [.93, .68, .06], NEG = [.09, .09, .10], BLA = [.88, .88, .85], NAR = [.86, .30, .06];
      const cara = (P, col, tex) => { let n = K.norm(K.cross(K.sub(P[1], P[0]), K.sub(P[2], P[0]))); if (n[1] < -.4) n = n.map(v => -v); K.quad(P, n, col, tex && K.rect(tex), 1); };
      for (const r of RAMPAS) { const s = Math.sign(r.x1 - r.x0), L = Math.abs(r.x1 - r.x0), n = 14, za = r.z - ANCHO / 2, zb = r.z + ANCHO / 2, p = (i, z, d = 0) => { const t = i / n, x = r.x0 + s * L * t, b = Y(r.x0, z) + (Y(r.x1, z) - Y(r.x0, z)) * t; return [x, b + .02 + ALTO * perfil(t) + d, z]; }, pie = (i, z) => { const x = r.x0 + s * L * i / n; return [x, Y(x, z) - .3, z]; };
        for (let i = 0; i < n; i++) { for (let k = 0; k < 5; k++) { const z0 = za + ANCHO * k / 5, z1 = za + ANCHO * (k + 1) / 5, c = MAD.map(v => v * (.86 + .28 * ((i * 7 + k * 5) % 9) / 9)); cara([p(i, z0), p(i + 1, z0), p(i + 1, z1), p(i, z1)], c, 'madera'); }
          for (const z of [za, zb]) { cara([pie(i, z), pie(i + 1, z), p(i + 1, z), p(i, z)], MET, 'chapa'); choque(pie(i, z), pie(i + 1, z), p(i + 1, z)); choque(pie(i, z), p(i + 1, z), p(i, z)); }
          choque(p(i, za), p(i + 1, za), p(i + 1, zb)); choque(p(i, za), p(i + 1, zb), p(i, zb)); }
        // trasera cerrada, franja amarilla y negra en el borde, bandas de los lados y flechas
        cara([pie(n, za), pie(n, zb), p(n, zb), p(n, za)], MET.map(v => v * .7), 'chapa'); choque(pie(n, za), pie(n, zb), p(n, zb)); choque(pie(n, za), p(n, zb), p(n, za));
        for (let k = 0; k < 20; k++) { const z0 = za + ANCHO * k / 20, z1 = za + ANCHO * (k + 1) / 20, c = k % 2 ? NEG : AMA; cara([p(n - .9, z0, .025), p(n, z0, .025), p(n, z1, .025), p(n - .9, z1, .025)], c); const q = p(n, z0), w = p(n, z1); cara([[q[0] + s * .03, q[1] - .7, q[2]], [w[0] + s * .03, w[1] - .7, w[2]], [w[0] + s * .03, w[1], w[2]], [q[0] + s * .03, q[1], q[2]]], c); }
        for (const [z, d] of [[za, .35], [zb, -.35]]) for (let i = 0; i < n - 1; i++) cara([p(i, z, .025), p(i + 1, z, .025), p(i + 1, z + d, .025), p(i, z + d, .025)], NAR);
        for (const i0 of [2, 5.4, 8.8]) for (const d of [-1, 1]) cara([p(i0, r.z + d * 3.2, .03), p(i0 + .8, r.z + d * 3.2, .03), p(i0 + 2.4, r.z, .03), p(i0 + 1.6, r.z, .03)], BLA);
        for (const z of [za + .2, zb - .2]) { const a = p(n, z); K.tubo([[a[0] - s * .2, a[1] - .1, z], [a[0] - s * .2, a[1] + 1.5, z]], .05, 6, MET, 'chapa'); K.caja(a[0] - s * .2 - .16, a[1] + 1.5, z - .16, a[0] - s * .2 + .16, a[1] + 1.85, z + .16, NAR, null, .05); } }
      // rayas de las calles: por el centro de cada tramo recto; en los cruces se cortan y queda el paso de cebra
      const A = new Uint8Array(65536); for (let j = 126; j < 200; j++) for (let i = 80; i < 215; i++) A[j * 256 + i] = asfalto(i * CS + 4, -(j * CS + 4)) ? 1 : 0;
      const at = (i, j) => A[j * 256 + i], pinta = (x0, z0, x1, z1, w, c, d = .045) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)), nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2; for (let k = 0; k < n; k++) { const f = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], [a, b] = f(k / n), [e, g] = f((k + 1) / n), q = (x, z) => [x, Y(x, z, d), z]; const P = [q(a + nx, b + nz), q(e + nx, g + nz), q(e - nx, g - nz), q(a - nx, b - nz)]; K.quad(P, [0, 1, 0], c, null); } };
      const YL = [.80, .58, .10], fuera = (x, z) => RAMPAS.some(r => Math.abs(z - r.z) < 9 && x > Math.min(r.x0, r.x1) - 1 && x < Math.max(r.x0, r.x1) + 1);
      for (const eje of [0, 1]) { const g = (u, v) => eje ? at(v, u) : at(u, v), [u0, u1, v0, v1] = eje ? [126, 200, 80, 215] : [80, 215, 126, 200], S = new Map();
        for (let u = u0; u < u1; u++) for (let v = v0; v < v1;) { if (!g(u, v)) { v++; continue; } let e = v; while (e < v1 && g(u, e)) e++; if (e - v >= 3 && e - v <= 6) { const k = v + '_' + e; if (!S.has(k)) S.set(k, []); S.get(k).push(u); } v = e; }
        for (const [k, U] of S) { const [v, e] = k.split('_').map(Number), c = (v + e) / 2 * CS; let a = 0; for (let q = 1; q <= U.length; q++) { if (q < U.length && U[q] === U[q - 1] + 1) continue; const s = U[a], f = U[q - 1] + 1; a = q; if (f - s < 3) continue;
            const P = (u, w) => eje ? [w, -u * CS] : [u * CS, -w], ra = (u0, w0, u1, w1, an, col) => { const [x0, z0] = P(u0, w0), [x1, z1] = P(u1, w1); if (!fuera((x0 + x1) / 2, (z0 + z1) / 2)) pinta(x0, z0, x1, z1, an, col); };
            const m = Math.max(1, Math.round((f - s - 1.4) * 2)); for (let t = 0; t < m; t++) { const h = (f - s - 1.4) / m, a0 = s + .7 + t * h; for (const d of [-.22, .22]) ra(a0, c + d, a0 + h, c + d, .16, YL); if (t % 2 === 0 && e - v >= 4) for (const d of [-1, 1]) ra(a0, c + d * (e - v) * 2, a0 + h * .7, c + d * (e - v) * 2, .14, BLA.map(q => q * .8)); }
            const cruce = (u, w) => { const i = Math.round(u); return i > u0 && i < u1 && g(i, v) && g(i, e - 1); }; for (const [u, d] of [[s, -1], [f - 1, 1]]) if (g(u + d, v)) for (let w = v * CS + 1; w < e * CS - .6; w += 1.5) ra(u + .5 + d * .32, w + .4, u + .5 + d * .02, w + .4, .7, BLA.map(q => q * .86)); } } }
      // aceras: bocas de incendio y buzones junto a las farolas
      farolas.forEach(([x, z], i) => { if (i % 3 === 1) return; const y = Y(x, z), a = i * 2.4, X = x + Math.cos(a) * .95, Z = z + Math.sin(a) * .95; if (asfalto(X, Z)) return;
        if (i % 3 === 0) { const c = [.82, .70, .16], w = [.86, .86, .84]; K.torno([[.17, 0], [.17, .06], [.12, .08], [.12, .55], [.15, .57], [.15, .62], [.11, .72], [.05, .80], [0, .82]], 10, w, null, [X, y, Z]); K.tubo([[X - .22, y + .42, Z], [X + .22, y + .42, Z]], .065, 7, c); K.tubo([[X, y + .42, Z], [X, y + .42, Z + .22]], .08, 7, c); }
        else { const c = [.07, .19, .42]; K.caja(X - .27, y + .14, Z - .25, X + .27, y + 1.0, Z + .25, c, 'chapa', .04); K.tubo([[X - .27, y + 1.0, Z], [X + .27, y + 1.0, Z]], .25, 12, c); for (const [p, q] of [[-.2, -.18], [.2, -.18], [-.2, .18], [.2, .18]]) K.caja(X + p - .04, y, Z + q - .04, X + p + .04, y + .16, Z + q + .04, NEG); K.caja(X - .15, y + .62, Z + .25, X + .15, y + .78, Z + .262, BLA); } });
      // tranvías de cable parados junto a la acera
      for (const [x, z, eje] of [[1125, -1330, 1], [1310, -1332, 0], [900, -1118, 0], [1500, -1290, 1]]) { if (!asfalto(x, z)) continue; const T = N.taller(), R = [.52, .10, .08], C = [.90, .80, .56];
        const B = (a, b, c, d, e, f, col, t, bi = .03) => T.caja(a, b, c, d, e, f, col, t, bi); B(-1.15, .45, -4.2, 1.15, .72, 4.2, NEG, 'chapa'); B(-1.2, .72, -4.2, 1.2, 1.35, -.6, R, 'madera'); B(-1.2, .72, -.6, 1.2, .82, 4.2, MAD, 'madera');
        B(-1.18, 1.35, -4.15, 1.18, 1.46, -.62, C, 'madera'); for (const X of [-1.12, 1.12]) for (const Z of [-4.1, -3, -1.9, -.7, 1, 2.6, 4.05]) B(X - .05, .8, Z - .05, X + .05, 3.0, Z + .05, C); B(-1.05, 1.5, -4.1, 1.05, 2.75, -4.07, [.10, .13, .16]); B(-1.05, .9, -.66, 1.05, 2.8, -.6, C, 'madera');
        B(-1.35, 3.0, -4.6, 1.35, 3.12, 4.6, C, 'madera'); B(-.7, 3.12, -3.6, .7, 3.55, 3.6, R, 'madera'); B(-.85, 3.55, -3.9, .85, 3.63, 3.9, C); for (const X of [-.55, .55]) B(X - .22, .82, .1, X + .22, 1.25, 3.7, MAD, 'madera'); for (const Z of [-2.6, 2.6]) for (const X of [-.75, .75]) T.torno([[0, -.07], [.36, -.07], [.36, .07], [0, .07]], 12, NEG, null, [X, .36, Z]); for (const X of [-.8, .8]) T.torno([[0, 0], [.13, .02], [.15, .12], [0, .16]], 8, [1.6, 1.4, 1.0], null, [X, 1.05, 4.2]);
        const xf = v => { const X = x + (eje ? v[0] : v[2]), Z = z + (eje ? v[2] : -v[0]); return [X, Y(x + (eje ? 0 : v[2]), z + (eje ? v[2] : 0)) + v[1], Z]; };
        mete(mb, T, xf); const e = [[-1.25, -4.3], [1.25, -4.3], [1.25, 4.3], [-1.25, 4.3]]; for (let k = 0; k < 4; k++) { const [a, b] = e[k], [c, d] = e[(k + 1) % 4], q = [xf([a, 0, b]), xf([c, 0, d]), xf([c, 3.2, d]), xf([a, 3.2, b])]; choque(q[0], q[1], q[2]); choque(q[0], q[2], q[3]); } }
      mete(mb, K, v => v); }
  };
  // el taller trabaja en metros: BRR.NAT.pon lo coloca en la malla del circuito
  function mete(mb, K, xf) { BRR.NAT.pon(mb, K, v => xf([v[0] / 64, -v[1] / 64, -v[2] / 64])); }
})();
