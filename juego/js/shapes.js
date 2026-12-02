// Formas básicas del editor 3D (cubo, cilindro, esfera, cono, rampa, tubo, pirámide): se estiran, se giran, se inclinan,
// se pintan y se agrupan. En los mapas van como objetos { n: 'SHAPE', sh, x, z, y, r, rx, rz, sx, sy, sz, col, solid, g }.
// La malla es de tamaño 1 con el origen abajo en el centro; el tamaño y el giro van en la matriz (la misma en el editor y en el juego).
"use strict";
(function () {
  const BRR = window.BRR = window.BRR || {};
  const TYPES = { box: 'Cubo', cyl: 'Cilindro', sph: 'Esfera', cone: 'Cono', ramp: 'Rampa', tube: 'Tubo', pyr: 'Pirámide' };
  const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const v = m ? parseInt(m[1], 16) : 0xb0b0b0; return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
  function build(sh, col) {
    const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), tris = [], C = hex(col);
    const tri = (a, b, c, k = 1) => { for (const v of [a, b, c, a, c, b]) { g.pos.push(v[0], v[1], v[2]); g.col.push(C[0] * k, C[1] * k, C[2] * k); g.lay.push(0); } tris.push([a, b, c]); };
    const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
    const ring = (r, y, n, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    const N = 24;
    if (sh === 'box') { const P = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 1, -.5], [-.5, 1, -.5], [-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]];
      for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]]); }
    else if (sh === 'cyl' || sh === 'cone' || sh === 'tube') { const top = sh === 'cone' ? 0 : 0.5, inn = sh === 'tube' ? 0.36 : 0;
      for (let i = 0; i < N; i++) { const a0 = ring(.5, 0, N, i), a1 = ring(.5, 0, N, i + 1), b0 = ring(top, 1, N, i), b1 = ring(top, 1, N, i + 1); quad(a0, b0, b1, a1);
        if (inn) { const c0 = ring(inn, 0, N, i), c1 = ring(inn, 0, N, i + 1), d0 = ring(inn, 1, N, i), d1 = ring(inn, 1, N, i + 1); quad(c0, c1, d1, d0, 0.7); quad(b0, d0, d1, b1); quad(a0, a1, c1, c0); }
        else { tri([0, 0, 0], a0, a1); if (top) tri([0, 1, 0], b1, b0); } } }
    else if (sh === 'sph') { const R = 12, S = 18, P = (i, j) => { const t = i / R * Math.PI, f = j / S * Math.PI * 2; return [Math.sin(t) * Math.cos(f) * .5, .5 + Math.cos(t) * .5, Math.sin(t) * Math.sin(f) * .5]; };
      for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); }
    else if (sh === 'ramp') { const P = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-.5, 1, .5], [.5, 1, .5]];   // sube hacia +z
      quad(P[0], P[3], P[2], P[1]); quad(P[0], P[1], P[5], P[4]); quad(P[3], P[4], P[5], P[2]); tri(P[0], P[4], P[3], 0.85); tri(P[1], P[2], P[5], 0.85); }
    else if (sh === 'pyr') { const P = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], A = [0, 1, 0]; quad(P[0], P[1], P[2], P[3]); for (let i = 0; i < 4; i++) tri(P[i], A, P[(i + 1) % 4]); }
    return { mb, tris };
  }
  // giro (r: alrededor de la vertical; rx, rz: inclinación) y tamaño → matriz 3×3 (filas) del mundo
  function mat(o) { const y = (o.r || 0) * Math.PI / 180, x = (o.rx || 0) * Math.PI / 180, z = (o.rz || 0) * Math.PI / 180, S = [Math.max(0.05, +o.sx || 1), Math.max(0.05, +o.sy || 1), Math.max(0.05, +o.sz || 1)];
    const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z);
    const Ry = [[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]], Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const R = mul(mul(Ry, Rx), Rz); return R.map(r => r.map((v, j) => v * S[j])); }
  const cache = new Map();
  BRR.SHAPES = { TYPES, build, mat, hex,
    // malla subida (por tipo y color) para un renderizador; se guarda por renderizador
    mesh(R, sh, col) { let C = cache.get(R); if (!C) cache.set(R, C = new Map()); const k = sh + '|' + col; let m = C.get(k); if (!m) { const K = build(sh, col); m = { up: R.upload(K.mb), tris: K.tris }; C.set(k, m); } return m; },
    def: sh => ({ n: 'SHAPE', sh, sx: sh === 'ramp' ? 6 : 4, sy: sh === 'ramp' ? 2 : 4, sz: sh === 'ramp' ? 10 : 4, col: { box: '#c0392b', cyl: '#8e5a2b', sph: '#2e9e44', cone: '#e67e22', ramp: '#7f8c8d', tube: '#2980b9', pyr: '#f1c40f' }[sh] || '#b0b0b0', solid: true }) };
})();
