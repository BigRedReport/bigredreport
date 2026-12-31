// Suelos nuevos de los mapas originales: asfalto, tierra, arena, hierba, roca, nieve, piedras, acera, agua y lava con detalle,
// y bordes naturales entre unos y otros. El mapa (qué hay en cada sitio) y los colores salen siempre de los datos del juego;
// aquí solo está la lista de qué baldosas son de cada tipo de suelo.
"use strict";
(function () {
  const BRR = window.BRR;
  // tipo + números de baldosa de muestra. g hierba · d tierra · s arena · a asfalto · r roca · n nieve · p acera · b piedras · w agua · l lava · k se queda como está
  const TAB = BRR.SUELOS = {
    RIG1: 'r172,164,165,173 s14,22,30,38,29,37,5,139,36,12,4,138 w120',
    RIG3: 'g30 a0,9,69,76 d70,97,105,52 w150 s190,51,58,50 p23',
    RIG4: 'r167,174,166,175 g84,92,93,85 g83,90,82,91 w24,23,30,22 d53,55,52 a96,97,101,99 a133,128,129,130',
    CHOPPER1: 'g189,40,165,32,188,187,186,41 g184,44,36,161,185,43,35,162 d182,183,27,16,181 d174,19,24,175,26,17 a12 b47 w66',
    CHOPPER2: 'g1 w64,65,66,69 r60 r61 r62 g2,78,77,76 a10,21,22 k39,40,41,38,42,43,44,45,46,47,71',
    CHOPPER3: 'w8 s4 r3 g16,44,47,45 r2 r0,1 l5 a39',
    DIRT1: 'w144 g30,31,65,56 d1,0,3,8 g29,43,34,16 s124,141,117,133',
    DIRT2: 'w144 g30,65,56,64 g31,47,38,39 d1,0,8,10 g29,16,24,17,34 b167,158,166',
    DIRT3: 'w144 g30,37,44,45 d1,0,61,60 g35,42,34,43 s93,94,149,171 k27',
    RUF4: 'g0,1,2,3 d4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 n20,21,22,23',
    CITY7: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    CITY6: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    RUF5: 'g0,1,2,3 d4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    DIRT5: 'g0,1,2,3 d4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    SNOW4: 'n0,1,2,3 n4,5,6,7 n8,9,10,11 w12,13,14,15 r16,17,18,19 b20,21,22,23',
    WATER5: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    WATER6: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    WATER4: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    CITY5: 'g0,1,2,3 a4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 p20,21,22,23',
    DIRT4: 'g0,1,2,3 d4,5,6,7 s8,9,10,11 w12,13,14,15 r16,17,18,19 b20,21,22,23',
    RUF1: 'g135 d73,65,64,148 s134,140,132,133 b39,38,28,29 b47,24,26,27 w46',
    RUF2: 's22,21 s18,20,17,19 w46 b64,68,77,72,65,101,100,73 s139,138,134,143 d131,130,135,142',
    RUF3: 'b47 w46,189,188,191 d149,148,157,64 s134,132,141,133 g135 b39,28,21,22',
    WATER1: 'g1,0,3,16 g2,24,26,27 r62,63 r61,60 r59,58 w66,45,40,124,65,64,76,79 d53,52,55,54 s49,130,108,109,48,129',
    WATER2: 'g1,19,17,3,0 g2,27,25,24 w66,40,45,44,65,64,77,78 d55,53,54,52 s49,108,111,109,48,103,100,102 r62,61,63 r60,59',
    WATER3: 'g0 g1,16,18,17 g2,24,26,27 w65,66,15,23,64,75,73,72 s48,101,107,49,111,109 d53,52,54,55 r62,63 r61,60,59',
    CITY1: 'g39 g162,160,161,163 a177,176,178,179 p5,10,8,9 w32 d24 p58',
    CITY2: 'g38,52,51,50,39 w32 a179,178,176,177 s24,148,145,151,149 s131,127,129,135 p8,9,11,10 p96 k36,37,0',
    CITY3: 'g39 p10,8,11,9 w32 p58',
    CITY4: 'r167,174,166,175 g92,84,93,85 a112,113,115,114,133,129,128,130 r82,83,90,91 w24,22,23,30 p6,9,11 d53,55,52 r145,146,147,160,168,169,161 k152,153',
    SNOW1: 'w144 n31,103,102,111,29,28 n30,149,6,14 n10,3,1,9,181,172,180,173 b145,19,21,22 k52,49,51',
    SNOW2: 'w144 n30,149,148,39 n31,16,25,17,28,29,42,35 d8,9,3,4 b145,48,170,23 g105 k49,51,50,52',
    SNOW3: 'w144 n30,47,38,147 n28,34,43,32,31,17,16,25 n1,4,8,0 b145,27,20,62 k133',
    MOON1: 's37,29 s12,36,4 s14,38,6 s9,33,17,25,11,35,3 s10,34,2 s8,32,0,160 a15',
    MOON2: 'l101,102,116 r34,10,25,17 r35,11,3 r32,8,0 s29,37,14,38,6 s12,36,4 a15',
    MOON3: 's7,32,8,0,26,18,34,33 r172,173,165,161,164 s13,21,29,37 s20,28,12,36 s106,101 a15 k23,31,39' };
  const TIPO = { g: 0, d: 1, s: 2, a: 3, r: 4, n: 5, p: 6, b: 7, w: 8, l: 9 };

  // motocross (Baja): el suelo es una foto borrosa vista desde arriba. Se agrupan sus colores en suelos (hierba, tierra, arena, roca) y se pinta con las mismas
  // texturas que los demás mapas; la foto solo da el tono general. rec: [x, z, lado] en metros; pal: suelos ya sacados (para que los alrededores casen)
  BRR.sueloFoto = function (img, rec, pal, hd) {   /* hd: circuitos de GP, karting y drift. Ahí la foto lleva pintura (escapatorias de colores, vetas): manda su color y solo se le pone el detalle */ const K = 7, D = img.data, lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
    if (!pal) { const P = []; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5000; i++) { const k = (R() * img.w * img.h | 0) * 4; P.push([D[k] / 255, D[k + 1] / 255, D[k + 2] / 255]); }
      const C = [P[0]]; while (C.length < K) { let b = 0, bd = -1; for (let i = 0; i < 900; i++) { const d = Math.min(...C.map(c => (c[0] - P[i][0]) ** 2 + (c[1] - P[i][1]) ** 2 + (c[2] - P[i][2]) ** 2)); if (d > bd) { bd = d; b = i; } } C.push(P[b].slice()); }
      for (let n = 0; n < 12; n++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of P) { let b = 0, bd = 9; C.forEach((c, j) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; b = j; } }); for (let j = 0; j < 3; j++) S[b][j] += p[j]; S[b][3]++; } S.forEach((q, j) => { if (q[3]) C[j] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; }); }
      const col = new Float32Array(24), tipo = new Int32Array(8); C.forEach((c, k) => { const l = lum(c), mx = Math.max(...c), sat = (mx - Math.min(...c)) / (mx || 1), verde = c[1] > c[2] * 1.12 && (c[1] > c[0] * .97 || (c[1] > c[0] * .82 && c[1] > c[2] * 1.7 && l < .6) || (l < .26 && c[1] > c[0] * .72 && c[1] > c[2] * 2)), azul = c[2] > c[0] * 1.4 && c[2] > c[1] * (hd ? 1 : 1.3), agua = azul && (!hd || img.agua), pinta = hd && !agua && (azul || c[2] > c[0] * 1.15 || (sat > .45 && c[1] < c[0] * .62 && c[2] > c[1] * .8));
        tipo[k] = agua ? 8 : pinta ? 6 : verde ? 0 : sat < .16 ? (l > .6 ? 2 : 4) : l > .58 ? 2 : 1; const l2 = .45 + (l - .45) * .62, e = l2 / Math.max(.05, l); c.forEach((v, j) => col[k * 3 + j] = Math.max(.03, Math.min(.9, l2 + (v * e - l2) * .86) * (tipo[k] === 2 && sat < .16 ? [1.03, .99, .91][j] : tipo[k] === 0 ? [.88, 1.06, .85][j] : 1))); if (agua) [.10, .27, .38].forEach((v, j) => col[k * 3 + j] = v + (l > .3 ? .07 : 0)); }); pal = { C, col, tipo }; }
    const W = Math.min(1024, img.w), H = Math.min(1024, img.h), w = new Float32Array(K), A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), sx = img.w / W, sy = img.h / H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((y * sy | 0) * img.w + (x * sx | 0)) * 4, r = D[k] / 255, g = D[k + 1] / 255, b = D[k + 2] / 255; let s = 0; for (let j = 0; j < K; j++) { const c = pal.C[j]; s += w[j] = Math.exp(-((c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2) / .006) + 1e-6; } const i = (y * W + x) * 4; for (let j = 0; j < K; j++) (j < 4 ? A : B)[i + (j & 3)] = w[j] / s * 255 + .5; }
    const agua = (x, z) => { const X = Math.floor((x - rec[0]) / rec[2] * W), Y = Math.floor((-z - rec[1]) / rec[2] * H); if (X < 0 || Y < 0 || X >= W || Y >= H) return false; let v = 0; for (let j = 0; j < K; j++) if (pal.tipo[j] === 8) v += (j < 4 ? A : B)[(Y * W + X) * 4 + (j & 3)]; return v > 150; };
    return { A, B, w: W, h: H, ox: rec[0], oz: rec[1], sx: 1 / rec[2], sz: 1 / rec[2], col: pal.col, tipo: pal.tipo, foto: hd ? 2 : 1, pal, agua }; };

  // devuelve { A, B: pesos de los 8 suelos en dos texturas, w, h, ox, oz, k (píxeles por metro), col, tipo } o null
  BRR.hazSuelo = function (level, D) {
    const def = TAB[level]; if (!def || !D.pages.length) return null;
    const { pages, T, C, atlas, AW, pal, asph, lite } = D, G = [], keep = new Uint8Array(256);
    const rgbAt = (t, x, y) => ((t / 16 | 0) * 48 + 8 + y) * AW * 4 + ((t % 16) * 48 + 8 + x) * 4;
    for (const w of def.split(' ')) { const ids = w.slice(1).split(',').map(Number); if (w[0] === 'k') ids.forEach(t => keep[t] = 1); else G.push({ t: TIPO[w[0]], ids }); }
    if (asph >= 0) G.push({ t: 3, ids: [asph], liso: 1 });
    const NG = Math.min(8, G.length), NT = pages.length * 48;
    // parecido entre colores de la paleta y probabilidad de cada color en cada suelo
    const K = new Float32Array(65536); for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) { let d = 0; for (let j = 0; j < 3; j++) d += ((pal[a * 3 + j] - pal[b * 3 + j]) / 255) ** 2; K[a * 256 + b] = Math.exp(-d / 0.0032); }
    const px = (t, x, y) => pages[t / 48 | 0][((t % 48 / 8 | 0) * 32 + y) * 256 + (t % 8) * 32 + x];
    const LL = new Float32Array(NG * 256), col = new Float32Array(24);
    G.slice(0, NG).forEach((g, k) => { const h = new Float32Array(256); let n = 0, r = [0, 0, 0];
      for (const t of g.ids) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { if (!g.liso) h[px(t, x, y)]++; n++; const o = rgbAt(t, x, y); for (let j = 0; j < 3; j++) r[j] += atlas[o + j]; }
      r.forEach((v, j) => col[k * 3 + j] = v / n / 255); let s = 0; const q = new Float32Array(256);
      for (let c = 0; c < 256; c++) { let v = 0; for (let b = 0; b < 256; b++) if (h[b]) v += h[b] * K[c * 256 + b]; q[c] = v; s += v; }
      for (let c = 0; c < 256; c++) LL[k * 256 + c] = g.liso ? -9 : Math.log(q[c] / (s || 1) + 2e-5); });
    // zona que interesa: fuera de ella todo es el mismo suelo (el del borde del mapa)
    const tileOf = i => { let t = T[512 + C[i]]; return t; }, edge = tileOf(0); let x0 = 256, x1 = -1, z0 = 256, z1 = -1; const sameG = new Uint8Array(256); { const g = G.find(q => q.ids.includes(edge)); sameG[edge] = 1; if (g) g.ids.forEach(t => sameG[t] = 1); }
    for (let i = 0; i < 65536; i++) if (!sameG[tileOf(i)]) { const x = i & 255, z = i >> 8; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (x1 < 0) { x0 = z0 = 0; x1 = z1 = 255; }
    x0 = Math.max(0, x0 - 2); z0 = Math.max(0, z0 - 2); x1 = Math.min(255, x1 + 2); z1 = Math.min(255, z1 + 2);
    const cw = x1 - x0 + 1, ch = z1 - z0 + 1, R = Math.max(cw, ch) * 16 <= (lite ? 1024 : 2048) ? 16 : lite && Math.max(cw, ch) > 128 ? 4 : 8, W = cw * R, H = ch * R, st = 32 / R;
    // cada baldosa, separada en sus suelos
    const cache = new Map(), one = (k) => { const o = new Uint8Array(R * R * NG); if (k >= 0) for (let i = 0; i < R * R; i++) o[i * NG + k] = 255; return o; };
    const nearest = c => { let b = 0, bd = 9; for (let k = 0; k < NG; k++) { if (G[k].t > 7) continue; let d = 0; for (let j = 0; j < 3; j++) d += (pal[c * 3 + j] / 255 - col[k * 3 + j]) ** 2; if (d < bd) { bd = d; b = k; } } return b; };
    const seg = t => { const P = new Float32Array(1024), Q = new Float32Array(1024), F = []; const ker = [0.36, 0.24, 0.08];
      for (let k = 0; k < NG; k++) { for (let i = 0; i < 1024; i++) P[i] = LL[k * 256 + px(t, i & 31, i >> 5)];
        for (let p = 0; p < 2; p++) { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { let v = P[y * 32 + x] * ker[0]; for (let j = 1; j < 3; j++) v += ker[j] * (P[y * 32 + Math.max(0, x - j)] + P[y * 32 + Math.min(31, x + j)]); Q[y * 32 + x] = v; }
          for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { let v = Q[y * 32 + x] * ker[0]; for (let j = 1; j < 3; j++) v += ker[j] * (Q[Math.max(0, y - j) * 32 + x] + Q[Math.min(31, y + j) * 32 + x]); P[y * 32 + x] = v; } }
        F.push(P.slice()); }
      const o = new Uint8Array(R * R * NG), acc = new Float32Array(NG);
      for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) { acc.fill(0);
        for (let b = 0; b < st; b++) for (let a = 0; a < st; a++) { const i = (31 - (y * st + b)) * 32 + x * st + a; let m = -1e9, s = 0; for (let k = 0; k < NG; k++) m = Math.max(m, F[k][i]); for (let k = 0; k < NG; k++) s += Math.exp((F[k][i] - m) * 3); for (let k = 0; k < NG; k++) acc[k] += Math.exp((F[k][i] - m) * 3) / s; }
        for (let k = 0; k < NG; k++) o[(y * R + x) * NG + k] = acc[k] / (st * st) * 255 + .5; }
      return o; };
    // casillas lisas de relleno (bajo la meta, bajo los edificios): el suelo de la casilla normal más cercana
    const LISA = new Set([224, 240, 13]), puro = new Map(), vecino = (x, z) => { for (let r = 1; r < 14; r++) { const V = new Float32Array(NG); let n = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = x + a, Y = z + b; if (X < 0 || Y < 0 || X > 255 || Y > 255) continue; const t = T[512 + C[Y * 256 + X]]; if (t === 255 || t >= NT || keep[t]) continue; if (!puro.has(t)) { const o = seg(t), s = new Float32Array(NG); for (let i = 0; i < o.length; i++) s[i % NG] += o[i]; puro.set(t, s.indexOf(Math.max(...s))); } const k = puro.get(t); if (G[k].t > 7) continue; V[k]++; n++; } if (n) return V.indexOf(Math.max(...V)); } return 0; };
    const M = new Uint8Array(W * H * NG), kept = new Uint8Array(cw * ch);
    for (let z = 0; z < ch; z++) for (let x = 0; x < cw; x++) { const c = C[(z + z0) * 256 + x + x0]; let t = T[512 + c], key = t; if (t === 255 || t >= NT) key = 1000 + T[c]; let o = cache.get(key);
      if (!o) { if (key >= 1000) { const p = T[c], dk = pal[p * 3] + pal[p * 3 + 1] + pal[p * 3 + 2] < 45; o = one(asph >= 0 && dk ? NG - 1 : LISA.has(p) ? vecino(x + x0, z + z0) : nearest(p)); if (LISA.has(p)) { for (let y = 0; y < R; y++) M.set(o.subarray(y * R * NG, (y + 1) * R * NG), ((z * R + y) * W + x * R) * NG); continue; } } else if (keep[t]) o = one(-1); else { const g = G.findIndex(q => q.ids.includes(t)); o = seg(t); } cache.set(key, o); }
      if (key < 1000 && keep[t]) kept[z * cw + x] = 1;
      for (let y = 0; y < R; y++) M.set(o.subarray(y * R * NG, (y + 1) * R * NG), ((z * R + y) * W + x * R) * NG); }
    // se redondean las esquinas y las diagonales en todo el mapa (también entre una baldosa y la siguiente)
    const pasa = (src, dst, dx) => { const s = dx ? NG : W * NG; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * NG, a = (dx ? x > 0 : y > 0) ? -s : 0, b = (dx ? x < W - 1 : y < H - 1) ? s : 0; for (let k = 0; k < NG; k++) dst[i + k] = (src[i + k + a] + 2 * src[i + k] + src[i + k + b] + 2) >> 2; } };
    const M2 = new Uint8Array(M.length); for (let n = 0; n < (R === 16 ? 3 : R === 8 ? 2 : 1); n++) { pasa(M, M2, 1); pasa(M2, M, 0); }
    const A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4);
    for (let i = 0, n = W * H; i < n; i++) for (let k = 0; k < NG; k++) (k < 4 ? A : B)[i * 4 + (k & 3)] = M[i * NG + k];
    const anyK = kept.some(v => v); if (anyK) for (let z = 0; z < ch; z++) for (let x = 0; x < cw; x++) if (kept[z * cw + x]) for (let y = 0; y < R; y++) { const i = ((z * R + y) * W + x * R) * 4; A.fill(0, i, i + R * 4); B.fill(0, i, i + R * 4); }
    { const D = (BRR.MAPAS || {})[level]; if (D && D.suelo) for (let k = 0; k < NG; k++) { const c = D.suelo[{ a: 'd', p: 'b' }['gdsarnpbwl'[G[k].t]] || 'gdsarnpbwl'[G[k].t]]; if (c) c.forEach((v, j) => col[k * 3 + j] = v); } }   // mapas nuevos: color de cada suelo
    if (level === 'CHOPPER3') for (let k = 0; k < NG; k++) if (G[k].t === 4) { const l = (col[k * 3] + col[k * 3 + 1] + col[k * 3 + 2]) / 3; for (let j = 0; j < 3; j++) col[k * 3 + j] = l * 1.25 + (col[k * 3 + j] - l) * .35; }   // la roca azul marino parecía agua: pizarra
    const tipo = new Int32Array(8); for (let k = 0; k < NG; k++) tipo[k] = G[k].t;
    /* qué suelo hay en un punto (para sembrar árboles y hierba): letra del tipo */
    const at = (x, z) => { const u = Math.floor(x / 8 * R) - x0 * R, v = Math.floor(-z / 8 * R) - z0 * R, i = Math.max(0, Math.min(H - 1, v)) * W + Math.max(0, Math.min(W - 1, u)); let b = -1, m = 60; for (let k = 0; k < NG; k++) { const w = (k < 4 ? A : B)[i * 4 + (k & 3)]; if (w > m) { m = w; b = k; } } return b < 0 ? { t: -1, w: 0 } : { t: tipo[b], w: m / 255, k: b }; };
    return { A, B, w: W, h: H, ox: x0 * 8, oz: z0 * 8, sx: 1 / (cw * 8), sz: 1 / (ch * 8), col, tipo, at };
  };

  // ---------- texturas de detalle (se fabrican al cargar): R tono · GB pendiente · A altura ----------
  const N = 512;
  const noise = (seed) => { const P = new Float32Array(65536); let s = seed * 7919 + 13; for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; P[i] = s / 2147483647; }
    return (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a, b) => P[(((b % per + per) % per) * 251 + ((a % per + per) % per) * 7) & 65535]; const a = m(xi, yi), b = m(xi + 1, yi), c = m(xi, yi + 1), d = m(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const fbm = (n, x, y, f, oc, g = .5) => { let v = 0, a = 1, s = 0; for (let i = 0; i < oc; i++) { v += n(x * f, y * f, f) * a; s += a; a *= g; f *= 2; } return v / s; };
  // celdas: distancia al borde y número de celda (piedras, grietas, losas irregulares)
  const cells = (n, seed) => { const P = []; let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * n; i++) P.push([r() * .8 + .1, r() * .8 + .1, r()]);
    return (x, y) => { const X = x * n, Y = y * n, xi = Math.floor(X), yi = Math.floor(Y); let a = 9, b = 9, id = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = P[((yi + j + n) % n) * n + (xi + i + n) % n], d = Math.hypot(xi + i + q[0] - X, yi + j + q[1] - Y); if (d < a) { b = a; a = d; id = q[2]; } else if (d < b) b = d; } return [b - a, id, a]; }; };
  let DET = null;
  BRR.sueloDetalle = function () {
    if (DET) return DET; const out = new Uint8Array(N * N * 4 * 8), H = new Float32Array(N * N), V = new Float32Array(N * N), n1 = noise(3), n2 = noise(11);
    let sd = 99; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const pon = (lay, rel) => { let m = 0; for (let i = 0; i < N * N; i++) m += V[i]; m /= N * N; const o0 = lay * N * N * 4;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, o = o0 + i * 4, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * rel, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * rel;
        out[o] = Math.max(0, Math.min(255, V[i] / m * 127)); out[o + 1] = Math.max(0, Math.min(255, 128 + dx * 127)); out[o + 2] = Math.max(0, Math.min(255, 128 + dy * 127)); out[o + 3] = Math.max(0, Math.min(255, H[i] * 255)); } };
    const todo = f => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = f(x / N, y / N, y * N + x); H[y * N + x] = r[0]; V[y * N + x] = r[1]; } };
    // piedrecitas sueltas sobre lo que haya
    const piedras = (num, r0, r1, tono) => { for (let i = 0; i < num; i++) { const cx = rnd() * N, cy = rnd() * N, r = r0 + (r1 - r0) * rnd() ** 3, an = rnd() * 6.3, e = .6 + .4 * rnd(), t = tono * (.8 + .5 * rnd()), ca = Math.cos(an), sa = Math.sin(an);
      for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) { const u = (x * ca + y * sa) / r, v = (-x * sa + y * ca) / (r * e), d = u * u + v * v; if (d > 1) continue; const j = ((Math.floor(cy + y) + N) % N) * N + (Math.floor(cx + x) + N) % N, h = Math.sqrt(1 - d); H[j] = Math.max(H[j], .45 + h * .06 * r); V[j] = t * (.72 + .3 * h); if (r > 2) { const s = ((Math.floor(cy + y + r * .55) + N) % N) * N + (Math.floor(cx + x - r * .4) + N) % N; if (H[s] < .44) V[s] *= .86; } } } };
    // 0 hierba: briznas en todas direcciones
    todo((x, y) => { const a = fbm(n1, x, y, 8, 4); return [a * .25, .38 + a * .22]; });
    for (let i = 0; i < 15000; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.3, l = 9 + rnd() * 17, c = (rnd() - .5) * .09, t = .55 + rnd() * .55 + (n1(x / N * 8, y / N * 8, 8) - .5) * .3, w = 1 + (rnd() < .6 ? 1 : 0); let an = a, X = x, Y = y;
      for (let k = 0; k < l; k++) { const f = k / l, h = .25 + f * .7; for (let q = 0; q < w * (1 - f * .4); q++) { const j = ((Math.floor(Y + q * Math.cos(an)) % N + N) % N) * N + (Math.floor(X - q * Math.sin(an)) % N + N) % N; if (h > H[j] - .12) { H[j] = Math.max(H[j] * .6, h); V[j] = t * (.62 + .5 * f); } } an += c; X += Math.cos(an); Y += Math.sin(an); } }
    pon(0, .9);
    // 1 tierra: terrones, polvo y piedrecitas
    todo((x, y) => { const a = fbm(n1, x, y, 4, 7, .55), b = fbm(n2, x, y, 16, 4); return [a * .6 + b * .15, .66 + a * .5 + b * .22]; }); piedras(1100, 1, 6, 1.32); pon(1, 3.2);
    // 2 arena: rizos del viento y grano
    todo((x, y) => { const a = fbm(n1, x, y, 4, 4), w = Math.sin((y * 11 + a * 1.9 + fbm(n2, x, y, 2, 2) * 1.2) * 6.2832) * .5 + .5, g = n2(x * 256, y * 256, 256); return [w * w * .32 * (.5 + a) + a * .3, .84 + w * .10 + a * .12 + g * .10]; }); pon(2, 3.4);
    // 3 asfalto: árido fino, parches y alguna grieta
    { const cr = cells(3, 77); todo((x, y) => { const g = n1(x * 170, y * 170, 170), h = n2(x * 256, y * 256, 256), a = fbm(n1, x, y, 3, 4), e = cr(x + (fbm(n2, x, y, 8, 3) - .5) * .12, y + (fbm(n1, x, y, 8, 3) - .5) * .12)[0], c = e < .010 && a > .47 ? .5 : 1; return [(g * .5 + h * .3) * .5 * c, (.58 + g * .34 + h * .3 + (a - .5) * .5) * (c < 1 ? .55 : 1)]; }); pon(3, 1.7); }
    // 4 roca: estratos rotos y fisuras
    { const cr = cells(4, 5), c2 = cells(11, 19); todo((x, y) => { const wx = x + (fbm(n1, x, y, 5, 4) - .5) * .11, wy = y + (fbm(n2, x, y, 5, 4) - .5) * .11, A = cr(wx, wy), B = c2(wx, wy), r = fbm(n1, x, y, 7, 6, .58), f = fbm(n2, x, y, 24, 3); const h = A[1] * .3 * Math.min(1, A[0] * 5) + B[1] * .2 * Math.min(1, B[0] * 4) + r * .34 + f * .14 - (A[0] < .05 ? (.05 - A[0]) * 5 : 0); return [h, .34 + h * .95 + f * .25 - (A[0] < .035 ? .22 : 0) - (B[0] < .04 ? .07 : 0)]; }); pon(4, 3.6); }
    // 5 nieve: ondulada, con brillo muy suave
    todo((x, y) => { const a = fbm(n1, x, y, 3, 5), g = n2(x * 256, y * 256, 256); return [a * .8, .93 + a * .12 + g * .05]; }); pon(5, 3.2);
    // 6 acera: losas de 2 m con su junta
    todo((x, y) => { const X = x * 4, Y = y * 4 , yi = Math.floor(Y), Z = X, xi = Math.floor(Z), u = Z - xi, v = Y - yi, e = Math.min(u, 1 - u, v, 1 - v), id = n1(xi % 4 * 3 + .5, yi * 5 + .5, 64), j = e < .012 ? 0 : e < .03 ? (e - .012) / .018 : 1, g = n2(x * 200, y * 200, 200), a = fbm(n1, x, y, 6, 4); return [.25 + j * .4 + g * .08, (.80 + id * .16 + g * .12 + (a - .5) * .28) * (.55 + .45 * j)]; }); pon(6, 1.5);
    // 7 piedras y hielo cuarteado
    { const cr = cells(6, 31); todo((x, y) => { const wx = x + (fbm(n1, x, y, 6, 3) - .5) * .05, wy = y + (fbm(n2, x, y, 6, 3) - .5) * .05, A = cr(wx, wy), d = Math.min(1, A[0] / .42), h = Math.sqrt(1 - (1 - d) ** 2), f = fbm(n2, x, y, 16, 4); return [h * .85 + f * .12, (.44 + .56 * h) * (.82 + A[1] * .3) + (f - .5) * .3]; }); pon(7, 2.6); }
    return DET = { n: N, data: out };
  };
})();
