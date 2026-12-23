// Garaje: lo que cambia la malla del coche al cargarlo.
//  - dos tonos (techo y/o capó de otro color)
//  - franjas de carreras por encima del coche (siguen la forma del capó, el techo y el maletero; se saltan los cristales)
//  - dorsal en las puertas
// La altura, la caída de las ruedas y el acabado de la pintura se aplican al dibujar (main.js).
"use strict";
(function () {
  const BRR = window.BRR, prev = BRR.loadVehicle;
  const hex = h => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255) : null; };
  // sitio para el dorsal en un costado: un trozo de chapa casi plano, del color del coche, sin pisar el logo del equipo, los cristales ni las ruedas; lo más grande y centrado que quepa
  const place = (mb, d, T, sx, { y0, H, z0, z1, L, xm }) => {
    const K = 0.02, nz = Math.ceil(L / K) + 1, ny = Math.ceil(H / K) + 1, X = new Float32Array(nz * ny).fill(-1e9), I = new Int32Array(nz * ny).fill(-1), LG = new Uint8Array(nz * ny);
    const isLogo = new Set(); for (const [k, g] of mb.groups) if (k.startsWith('tex:') && !k.startsWith('tex:DORSAL')) isLogo.add(g);
    const hi = mb.groups.get('tex:LOGOHI');
    T.forEach(([g, i], t) => { const p = g.pos, xa = p[i] * sx, xb = p[i + 3] * sx, xc = p[i + 6] * sx; if (Math.max(xa, xb, xc) < xm * 0.3) return;
      const ya = (p[i + 1] - y0) / K, za = (p[i + 2] - z0) / K, yb = (p[i + 4] - y0) / K, zb = (p[i + 5] - z0) / K, yc = (p[i + 7] - y0) / K, zc = (p[i + 8] - z0) / K, den = (zb - zc) * (ya - yc) + (yc - yb) * (za - zc); if (Math.abs(den) < 1e-6) return;
      let lg = g === hi; if (!lg && isLogo.has(g) && g.uv) { lg = true; const j = i / 3 * 2; for (let k = 0; k < 6; k += 2) if (g.uv[j + k] < 0.527 || g.uv[j + k + 1] < 0.578) lg = false; }   // hueco del logo en las hojas de textura del juego
      for (let y = Math.max(0, Math.ceil(Math.min(ya, yb, yc))), ye = Math.min(ny - 1, Math.max(ya, yb, yc)); y <= ye; y++) for (let z = Math.max(0, Math.ceil(Math.min(za, zb, zc))), ze = Math.min(nz - 1, Math.max(za, zb, zc)); z <= ze; z++) {
        const a = ((zb - zc) * (y - yc) + (yc - yb) * (z - zc)) / den, b = ((zc - za) * (y - yc) + (ya - yc) * (z - zc)) / den, c = 1 - a - b; if (a < -1e-3 || b < -1e-3 || c < -1e-3) continue; const q = y * nz + z, x = a * xa + b * xb + c * xc;
        if (lg) { if (x > X[q] - 0.03) LG[q] = 1; if (g !== hi && x > X[q]) { X[q] = x; I[q] = t; } } else if (x > X[q]) { if (x > X[q] + 0.03) LG[q] = 0; X[q] = x; I[q] = t; } } });
    // color de la carrocería en este costado (el que más superficie ocupa, sin mirar lo claro u oscuro que esté)
    const hue = t => { const [g, i] = T[t]; if (!g.col) return null; const m = Math.max(g.col[i], g.col[i + 1], g.col[i + 2], 0.01); return [g.col[i] / m, g.col[i + 1] / m, g.col[i + 2] / m]; }, cnt = new Map();
    for (const t of I) { if (t < 0 || T[t][2]) continue; const h = hue(t); if (!h) continue; const k = h.map(v => Math.round(v * 5)).join(); const e = cnt.get(k) || { n: 0, h }; e.n++; cnt.set(k, e); }
    const main = [...cnt.values()].sort((a, b) => b.n - a.n)[0], ok = new Uint8Array(nz * ny); for (let q = 0; q < I.length; q++) { const t = I[q]; if (t < 0 || T[t][2]) continue; const h = hue(t); ok[q] = !main || (h && h.every((v, k) => Math.abs(v - main.h[k]) < 0.16)) ? 2 : 1; }
    const W = (d.wheels || []).map(w => w.c && !w.virtual && [(w.c[2] - z0) / K, (w.c[1] - y0) / K, w.radius / K]).filter(Boolean), s0 = Math.min(0.46, H * 0.36), zm = (nz - 1) / 2, ym = H * 0.47 / K;
    for (const pass of [0, 1, 2]) { let best = null;   // 1.ª: chapa limpia; 2.ª: vale otro color; 3.ª (no cabe junto al logo): por encima de él
      for (const f of [1, 0.88, 0.76, 0.66, 0.56]) { const h = s0 * f / 2 / K, m = h + 1;
        for (let cy = Math.ceil(m); cy <= ny - 1 - m; cy += 2) for (let cz = Math.ceil(m); cz <= nz - 1 - m; cz += 2) {
          const sc = f * 1.3 - Math.abs(cz - zm) / nz * 1.6 - Math.abs(cy - ym) / ny * 0.8; if (best && sc <= best.sc) continue;
          if (W.some(([wz, wy, r]) => Math.hypot(Math.max(0, Math.abs(cz - wz) - m), Math.max(0, Math.abs(cy - wy) - m)) < r)) continue;
          let bad = false, sX = 0, sY = 0, sZ = 0; const xs = [];
          for (let u = -3; u <= 3 && !bad; u++) for (let v = -3; v <= 3; v++) { const q = Math.round(cy + v / 3 * m) * nz + Math.round(cz + u / 3 * m); if (!ok[q] || (pass < 1 && ok[q] < 2) || (pass < 2 && LG[q]) || X[q] < xm * 0.45) { bad = true; break; } const x = X[q]; xs.push(x, u, v); sX += x; sZ += x * u; sY += x * v; }
          if (bad) continue; const a = sX / 49, bz = sZ / 196, by = sY / 196; let r0 = 1e9, r1 = -1e9; for (let k = 0; k < xs.length; k += 3) { const r = xs[k] - a - bz * xs[k + 1] - by * xs[k + 2]; r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
          if (r1 - r0 > 0.07 || Math.abs(bz) * 3 > h * K * 0.6 || Math.abs(by) * 3 > h * K * 0.8) continue; best = { sc, cy, cz, h, m, a: a + r1 + 0.01, bz: bz * 3 / m, by: by * 3 / m }; } }
      if (best) { const { cy, cz, h, a, bz, by } = best; return { lay: 24, P: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const dz = -sx * u * h, dy = v * h; return [sx * (a + bz * dz + by * dy), y0 + (cy + dy) * K, z0 + (cz + dz) * K]; }) }; } }
    return null; };
  BRR.garFx = function (d, G) {
    const mb = d && d.mesh; if (!mb || !mb.groups || !G) return; const c2 = hex(G.tone2Col), tm = G.tone2 || 'no', st = G.stripes || 'no', sc = hex(G.stripeCol) || [0.95, 0.95, 0.93], num = String(G.num ?? '').replace(/[^0-9]/g, '').slice(0, 2);
    if ((tm === 'no' || !c2) && st === 'no' && !num) return;
    let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, xm = 0; const T = [];   // triángulos: [grupo, índice, oscuro]
    for (const [key, g] of mb.groups) for (let i = 0; i + 8 < g.pos.length; i += 9) { for (let k = 0; k < 9; k += 3) { y0 = Math.min(y0, g.pos[i + k + 1]); y1 = Math.max(y1, g.pos[i + k + 1]); z0 = Math.min(z0, g.pos[i + k + 2]); z1 = Math.max(z1, g.pos[i + k + 2]); xm = Math.max(xm, Math.abs(g.pos[i + k])); }
      T.push([g, i, g.col ? Math.max(g.col[i], g.col[i + 1], g.col[i + 2]) < 0.22 : false]); }
    const H = y1 - y0, L = z1 - z0; if (!(H > 0.3 && L > 1)) return; const C = mb.group('COLOR');
    // 1) dos tonos: las caras que miran hacia arriba del techo y/o del capó
    if (tm !== 'no' && c2 && d.rrTone) d.rrTone(tm, c2); else if (tm !== 'no' && c2) for (const [g, i, dark] of T) { if (!g.col || dark) continue; const p = g.pos, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; if (Math.abs(ny) / l < 0.72) continue;
      const fy = ((p[i + 1] + p[i + 4] + p[i + 7]) / 3 - y0) / H, fz = ((p[i + 2] + p[i + 5] + p[i + 8]) / 3 - z0) / L, roof = fy > 0.8, hood = fz < 0.36 && fy > 0.38 && fy <= 0.8;
      if ((roof && tm !== 'capo') || (hood && tm !== 'techo')) for (let k = 0; k < 9; k++) g.col[i + k] = c2[k % 3]; }
    // rayo hacia abajo: altura de la carrocería en (x, z) y si lo que hay es cristal u otra pieza oscura
    const top = (x, z) => { let best = -1e9, dk = false; for (const [g, i, dark] of T) { const p = g.pos, x1 = p[i], z1b = p[i + 2], x2 = p[i + 3], z2 = p[i + 5], x3 = p[i + 6], z3 = p[i + 8];
        if ((x < x1 && x < x2 && x < x3) || (x > x1 && x > x2 && x > x3) || (z < z1b && z < z2 && z < z3) || (z > z1b && z > z2 && z > z3)) continue;
        const den = (z2 - z3) * (x1 - x3) + (x3 - x2) * (z1b - z3); if (Math.abs(den) < 1e-9) continue; const a = ((z2 - z3) * (x - x3) + (x3 - x2) * (z - z3)) / den, b = ((z3 - z1b) * (x - x3) + (x1 - x3) * (z - z3)) / den, c = 1 - a - b; if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
        const y = a * p[i + 1] + b * p[i + 4] + c * p[i + 7]; if (y > best) { best = y; dk = dark; } } return best > -1e8 && !dk ? best : null; };
    const quad = (g, P, col, uv, lay) => { for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { g.pos.push(P[k][0], P[k][1], P[k][2]); if (g.col) g.col.push(col[0], col[1], col[2]); if (g.uv) g.uv.push(uv[k][0], uv[k][1]); g.lay.push(lay); } };
    // 2) franjas
    if (st !== 'no') { const bands = st === 'ancha' ? [[-0.22, 0.22]] : [[-0.29, -0.07], [0.07, 0.29]];
      for (const [xa, xb] of bands) { let pa = null; for (let z = z0 + 0.04; z <= z1 - 0.03; z += 0.09) { const ya = top(xa, z), yb = top(xb, z), ym = top((xa + xb) / 2, z);
          if (ya == null || yb == null || ym == null || ya < y0 + H * 0.3) { pa = null; continue; } const cur = [z, ya + 0.014, yb + 0.014];
          if (pa && Math.abs(pa[1] - cur[1]) < 0.05 && Math.abs(pa[2] - cur[2]) < 0.05) quad(   /* solo donde la chapa va casi plana: se salta los parabrisas y las lunas (van inclinados) */ C, [[xa, pa[1], pa[0]], [xb, pa[2], pa[0]], [xb, cur[2], cur[0]], [xa, cur[1], cur[0]]], sc, null, 2); pa = cur; } } }
    // 3) dorsal en las puertas: una placa blanca con el número, pegada al costado
    if (num && typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'); g2.fillStyle = '#f4f4f0'; g2.fillRect(0, 0, 64, 64); g2.strokeStyle = '#111'; g2.lineWidth = 3; g2.strokeRect(2.5, 2.5, 59, 59);
      g2.fillStyle = '#111'; g2.font = 'bold ' + (num.length > 1 ? 40 : 48) + 'px Arial, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(num, 32, 35);
      const name = 'DORSAL' + num; mb.textures.set(name, { w: 64, h: 64, data: new Uint8Array(g2.getImageData(0, 0, 64, 64).data.buffer), smooth: true }); const gt = mb.group('tex:' + name);
      const side = (sx, y, z) => { let best = null; for (const [g, i] of T) { const p = g.pos, ya = p[i + 1], za = p[i + 2], yb = p[i + 4], zb = p[i + 5], yc = p[i + 7], zc = p[i + 8];
          if ((y < ya && y < yb && y < yc) || (y > ya && y > yb && y > yc) || (z < za && z < zb && z < zc) || (z > za && z > zb && z > zc)) continue;
          const den = (zb - zc) * (ya - yc) + (yc - yb) * (za - zc); if (Math.abs(den) < 1e-9) continue; const a = ((zb - zc) * (y - yc) + (yc - yb) * (z - zc)) / den, b = ((zc - za) * (y - yc) + (ya - yc) * (z - zc)) / den, c = 1 - a - b; if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
          const x = a * p[i] + b * p[i + 3] + c * p[i + 6]; if (best == null || x * sx > best * sx) best = x; } return best; };
      if (!d.rrNum) { for (const sx of [-1, 1]) { const q = place(mb, d, T, sx, { y0, H, z0, z1, L, xm }); if (q) quad(gt, q.P, null, [[0, 1], [1, 1], [1, 0], [0, 0]], q.lay); } return; }
      const [zc, yc, s] = d.rrNum;   // Grand Prix: el sitio de la placa va con su decoración
      for (const sx of [-1, 1]) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const z = zc - sx * u * s / 2, y = yc + v * s / 2, x = side(sx, y, z); return x == null ? null : [x + sx * 0.02, y, z]; });
        if (!P.some(q => !q)) { const xs = [0, 0.25, 0.5, 0.75, 1].flatMap(u => [0, 0.5, 1].map(v => side(sx, yc + (v - 0.5) * s, zc + (u - 0.5) * s))).filter(x => x != null), xo = Math.max(...xs.map(x => x * sx)); for (const q of P) q[0] = sx * (xo + 0.012); }   // costado curvo: la placa, plana y por fuera
        if (P.some(q => !q) || Math.max(...P.map(q => Math.abs(q[0]))) - Math.min(...P.map(q => Math.abs(q[0]))) > 0.25) continue;
        quad(gt, P, null, [[0, 1], [1, 1], [1, 0], [0, 0]], 2); } }
  };
  BRR.loadVehicle = async function (files, name, lvl, team, extra) { const d = await prev(files, name, lvl, team, extra); try { if (extra && extra.gar) BRR.garFx(d, extra.gar); } catch (e) { } return d; };
})();
