// Garaje: lo que cambia la malla del coche al cargarlo.
//  - dos tonos (techo y/o capó de otro color)
//  - franjas de carreras por encima del coche (siguen la forma del capó, el techo y el maletero; se saltan los cristales)
// La altura, la caída de las ruedas y el acabado de la pintura se aplican al dibujar (main.js).
"use strict";
(function () {
  const BRR = window.BRR, prev = BRR.loadVehicle;
  const hex = h => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255) : null; };
  // qué cambios le van a cada vehículo: r llantas · b altura y caída · t techo de otro color · k capó de otro color · f franjas · c cristales · n neones · l faros (la pintura y el turbo, a todos)
  const COCHE = 'rbtkfcnl', APTO = { JEEP: 'rkfnl', MONTES: 'rtkfcnl', DEFENSOR: 'rtkfcnl', CYBER: 'rtkfcnl', CABMINI: 'rbkfnl', CABBET: 'rbkfnl', MONS: 'tkfcnl', TRUCK: 'tkfcnl', JCB: 'tcnl', CAT: 'tcnl', PLOUGH: 'tnl', SNOWCAT: 'tcnl', BUGGY: 'cnl', ATV: 'nl', QUAD: 'nl', KART: 'n', F1: 'n',
    AVISPA: 'nl', DIRTBIKE: 'nl', SNOWBIKE: 'nl', HOVERBIKE: 'nl', JETCAR: 'cnl', HOVCAR: 'cl', UFO: 'cn', INFLATE: 'l', JETSKI: 'l', HELI: 'cl', COPTER: 'cl', FEHELI: 'cl', MOWER: 'l' };
  BRR.garApto = (n, que) => (APTO[n] || COCHE).includes(que);
  BRR.garLimpia = (n, G) => { if (!G) return G; const o = { ...G }, si = q => BRR.garApto(n, q); if (!si('r')) o.rim = 'orig'; if (!si('b')) { o.low = 0; o.camber = 0; } if (!si('f')) o.stripes = 'no'; if (!si('c')) o.glass = 'normal'; if (!si('n')) o.neon = 'no'; if (!si('l')) o.lightCol = 'normal';
    const t = o.tone2 || 'no', T = si('t') && t !== 'capo' && t !== 'no', K = si('k') && t !== 'techo' && t !== 'no'; o.tone2 = T && K ? 'ambos' : T ? 'techo' : K ? 'capo' : 'no'; return o; };   // lo que no le va se ignora (también lo guardado de antes, lo de la IA y lo que llega online)
  BRR.garFx = function (d, G) {
    const mb = d && d.mesh; if (!mb || !mb.groups || !G) return; const c2 = hex(G.tone2Col), tm = G.tone2 || 'no', st = G.stripes || 'no', sc = hex(G.stripeCol) || [0.95, 0.95, 0.93];
    if ((tm === 'no' || !c2) && st === 'no') return;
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
    const quad = (g, P, col, uv, lay) => { for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { g.pos.push(P[k][0], P[k][1], P[k][2]); if (g.col) g.col.push(col[0], col[1], col[2]); if (g.uv) g.uv.push(uv[k][0], uv[k][1]); g.lay.push(lay); if (g.nrm) g.nrm.push(0, 0, 0); } };
    // 2) franjas
    if (st !== 'no') { const bands = st === 'ancha' ? [[-0.22, 0.22]] : [[-0.29, -0.07], [0.07, 0.29]];
      for (const [xa, xb] of bands) { let pa = null; for (let z = z0 + 0.04; z <= z1 - 0.03; z += 0.09) { const ya = top(xa, z), yb = top(xb, z), ym = top((xa + xb) / 2, z);
          if (ya == null || yb == null || ym == null || ya < y0 + H * 0.3) { pa = null; continue; } const cur = [z, ya + 0.014, yb + 0.014];
          if (pa && Math.abs(pa[1] - cur[1]) < 0.05 && Math.abs(pa[2] - cur[2]) < 0.05) quad(   /* solo donde la chapa va casi plana: se salta los parabrisas y las lunas (van inclinados) */ C, [[xa, pa[1], pa[0]], [xb, pa[2], pa[0]], [xb, cur[2], cur[0]], [xa, cur[1], cur[0]]], sc, null, 2); pa = cur; } } }
  };
  BRR.loadVehicle = async function (files, name, lvl, team, extra) { const d = await prev(files, name, lvl, team, extra); try { if (extra && extra.gar) BRR.garFx(d, BRR.garLimpia(name, extra.gar)); } catch (e) { } return d; };
})();
