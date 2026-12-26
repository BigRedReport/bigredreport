// Bosque de los mapas de motocross (Baja): los mismos árboles de siempre, en el mismo sitio y con el mismo tamaño, con los modelos nuevos de natural.js.
// Hay hasta 4000 por mapa: cada modelo se sube una vez y se dibuja en copias; de cerca, el detallado; de lejos, uno sencillo.
"use strict";
(function () {
  const BRR = window.BRR, mul = (c, k) => c.map(v => v * k), CERCA = 62;
  // árbol de hoja ancha: tronco, ramas y varias copas. a: anchura de la copa respecto al alto; pie: dónde empieza la copa
  const frondoso = c => K => { const N = BRR.NAT, { copa } = N.piezas, R = N.azar(c.s + 31), H = c.h, W = c.r, y0 = H * c.pie, m = (y0 + H) / 2, h2 = (H - y0) / 2, g = H * .028 + .06, d = [(R() - .5) * .08 * H, (R() - .5) * .08 * H];
    K.tubo([[0, -.4, 0], [d[0] * .4, y0 * .6, d[1] * .4], [d[0], y0 + h2 * .9, d[1]]], [g * 1.45, g, g * .55], c.lejos ? 4 : 8, c.tronco, 'corteza', 0);
    if (c.lejos) { copa(K, R, [d[0], m, d[1]], [W * .92, h2, W * .92], 9, c.hoja, 1.05); return; }
    const n = 4 + (W > H * .3 ? 1 : 0); for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), f = i / (n - 1), rr = W * (.5 - .18 * f), p = [d[0] + Math.cos(a) * rr, y0 + h2 * (.55 + .85 * f), d[1] + Math.sin(a) * rr], q = [d[0] * .8, y0 * (.72 + .2 * f), d[1] * .8];
      K.tubo([q, [(q[0] * .5 + p[0] * .5), (q[1] * .55 + p[1] * .45), (q[2] * .5 + p[2] * .5)], p], [g * .6, g * .42, g * .2], 5, c.tronco, 'corteza', 0); copa(K, R, p, [W * .56, h2 * .58, W * .56], 13, mul(c.hoja, .9 + R() * .2)); }
    copa(K, R, [d[0], y0 + h2 * 1.35, d[1]], [W * .6, h2 * .66, W * .6], 15, c.hoja); };
  const TR = [.38, .27, .18], VERDE = [.27, .40, .15], OTONO = [.62, .27, .09], AMAR = [.68, .52, .14], PINO = [.15, .28, .14];
  // [anchura, constructor, datos]: el alto es 10 m (la palmera y el cactus, 8) y cada copia lleva su tamaño
  const P = () => BRR.NAT.piezas, F = (hoja, L) => L.map(([a, pie, k = 1]) => [a, frondoso, { hoja: mul(hoja, k), pie }]);
  // ciprés: columna cerrada de ramas · pino piñonero: tronco alto y copa en parasol · cerezo y olivo: de hoja ancha con su color
  const cipres = c => K => { const N = BRR.NAT, { copa } = N.piezas, R = N.azar(c.s + 71), H = c.h, W = c.r, n = c.lejos ? 4 : 9; K.tubo([[0, -.3, 0], [0, H * .3, 0]], [H * .017, H * .013], c.lejos ? 4 : 7, c.tronco, 'corteza', 0);
    for (let i = 0; i < n; i++) { const f = i / (n - 1), y = H * (.12 + .74 * f), w = W * (1 - .16 * Math.abs(f - .28) - .74 * f * f); copa(K, R, [(R() - .5) * W * .12, y, (R() - .5) * W * .12], [w, H * (c.lejos ? .24 : .125), w], c.lejos ? 8 : 13, mul(c.hoja, .92 + R() * .16)); } };
  const parasol = c => K => { const N = BRR.NAT, { copa } = N.piezas, R = N.azar(c.s + 13), H = c.h, W = c.r, d = (R() - .5) * H * .09, y0 = H * .70; K.tubo([[0, -.4, 0], [d * .5, H * .4, d * .2], [d, y0, d * .4], [d, H * .82, d * .4]], [H * .034, H * .026, H * .021, H * .01], c.lejos ? 4 : 8, c.tronco, 'corteza', 0);
    if (c.lejos) return copa(K, R, [d, H * .84, d * .4], [W, H * .15, W], 10, c.hoja, 1.05); const n = 6; for (let i = 0; i < n; i++) { const a = i * TAU6 + R() * .5, p = [d + Math.cos(a) * W * .54, H * (.82 + R() * .03), d * .4 + Math.sin(a) * W * .54]; K.tubo([[d, y0 * .94, d * .4], [(d + p[0]) / 2, H * .75, (d * .4 + p[2]) / 2], p], [H * .013, H * .010, H * .005], 5, c.tronco, 'corteza', 0); copa(K, R, p, [W * .5, H * .1, W * .5], 11, mul(c.hoja, .92 + R() * .18)); }
    copa(K, R, [d, H * .89, d * .4], [W * .58, H * .115, W * .58], 13, c.hoja); }, TAU6 = Math.PI / 3;
  const PIED = [[1.12, 1.05], [1.4, .62], [.56, 1.75], [.98, 1.0], [2.1, 2.2]], piedra = t => t.startsWith('PIEDRA');   // bloque, laja, aguja, canto y peñasco: [radio, alto]
  const TIPOS = { PI: () => [[.17, .30], [.22, .24], [.28, .20], [.34, .12], [.40, .10]].map(([a, pie]) => [a, c => P().abeto(c), { hoja: mul(PINO, .9 + a * .6), pie }]),
    NI: () => [[.20, .26], [.28, .2], [.38, .1]].map(([a, pie]) => [a, c => P().abeto(c, 1), { hoja: PINO, pie }]),
    HO: () => F(VERDE, [[.18, .27, .92], [.27, .25, 1.05], [.37, .36], [.43, .48, .95], [.52, .30, 1.08]]), OT: () => F(OTONO, [[.21, .3], [.35, .24, 1.1], [.48, .4, .92]]), AM: () => F(AMAR, [[.21, .4], [.30, .30, 1.08]]),
    SE: () => [.26, .31, .35, .40].map(a => [a, c => P().seco(c), { hoja: TR, tronco: [.40, .32, .25] }]), CACTUS: () => [[.17, c => P().cactus(c, 1), { hoja: [.24, .38, .17], rc: .055 }], [.17, c => P().cactus(c, 1), { hoja: [.28, .40, .19], rc: .07 }]], SAKURA: () => F([.92, .62, .72], [[.50, .34], [.56, .30, 1.06], [.46, .38, .94]]).map(q => [q[0], q[1], { ...q[2], tronco: [.27, .18, .16] }]), OLIVO: () => F([.37, .42, .27], [[.44, .30], [.50, .26, 1.08], [.40, .34, .92]]).map(q => [q[0], q[1], { ...q[2], tronco: [.42, .37, .30] }]),
    CIPRES: () => [.078, .088, .1].map((a, i) => [a, cipres, { hoja: mul([.13, .24, .12], .92 + i * .1) }]), PINO: () => [.42, .48, .54].map((a, i) => [a, parasol, { hoja: mul([.20, .33, .13], .92 + i * .1), tronco: [.44, .30, .21] }]),
    PALMERA: () => [0, 1, 2].map(i => [.56, c => P().palmera(c), { hoja: mul([.21, .31, .09], .9 + i * .12), tronco: [.42, .32, .22] }]),
    ...Object.fromEntries([['G', [.50, .49, .47]], ['R', [.60, .41, .30]]].flatMap(([q, hoja]) => PIED.map((m, i) => ['PIEDRA' + q + i, () => [0, 1, 2].map(j => [m[0], c => P().piedra({ ...c, h: m[1], lx: m[0], lz: m[0] * (.78 + j * .1), s: 3 + i * 7 + j * 3 }), { hoja }])]))) };
  const PROPIO = new Set(['SAKURA', 'OLIVO', 'CIPRES', 'PINO']);   // su altura sale del modelo antiguo (medir)
  const tipo = n => { const p = /^PIEDRA(S?)_([GR])(\d?)$/.exec(n); if (p) return 'PIEDRA' + p[2] + (p[1] ? 3 : p[3]); if (n === 'ROCA') return 'PIEDRAG4'; const m = /^MXT_([A-Z]{2})\d+$/.exec(n); return m ? m[1] : n === 'CACTUS' || n === 'PALMERA' || PROPIO.has(n) ? n : null; };
  const ancho = new Map(), alturaDe = t => piedra(t) ? 1 : t === 'PALMERA' ? 7.4 : 10;   // ancho del modelo viejo, para elegir el nuevo que más se le parece
  const cache = new Map();
  const sube = (R, t, i) => { const k = t + i; if (!cache.has(k)) { const [a, f, d] = TIPOS[t]()[i], h = alturaDe(t), mk = lejos => { const c = { tronco: TR, ...d, h, r: d.rc ? h * d.rc : h * a, s: 3 + i * 5 + t.length, lejos, ...(lejos ? { pisos: 4, lados: 6 } : {}) }, K = BRR.NAT.taller(); f(c)(K); const mb = new BRR.MeshBuilder(null);
          for (const [G, key] of [[K.C, 'COLOR'], [K.X, 'tex:NATURA']]) { if (!G.pos.length) continue; if (key !== 'COLOR') mb.textures.set('NATURA', BRR.NAT.pinta()); const g = mb.group(key); g.pos = G.pos; g.nrm = G.nrm; g.col = G.col; g.lay = new Array(G.pos.length / 3).fill(0); g.uv = G.uv || null; } return R.upload(mb); };
        cache.set(k, { cerca: mk(0), lejos: mk(1) }); } return cache.get(k); };
  BRR.Bosque = class {
    static vale(n) { return !!tipo(n); }
    // L: [{ n, x, z, y, k, c, sn }] (y: altura del pie; k: tamaño)
    constructor(R, L, medir) { this.R = R; this.g = new Map(); this.L = [];
      for (const o of L) { const t = tipo(o.n), V = TIPOS[t]().map(q => q[0]); if (!ancho.has(o.n)) ancho.set(o.n, medir(o.n)); const [a, alt] = ancho.get(o.n), h = Math.abs(Math.round(o.x * 7.3) * 31 + Math.round(o.z * 5.1) * 17);
        let i = 0; if (piedra(t) || t === 'CACTUS' || t === 'PALMERA' || PROPIO.has(t)) i = h % V.length; else for (let j = 1; j < V.length; j++) if (Math.abs(V[j] - a) < Math.abs(V[i] - a)) i = j; if (t === 'SE' && h % 3 === 0) i = (i + 1) % V.length;
        const id = t + i; if (!this.g.has(id)) this.g.set(id, { m: sube(R, t, i), L: [] }); const alto = o.k * (t === 'PALMERA' ? 8.4 : PROPIO.has(t) ? alt : 1), ang = (h % 628) / 100;
        this.g.get(id).L.push({ x: o.x, y: o.y - (piedra(t) ? alto * .16 : Math.min(.25, alto * .015)), z: o.z, k: alto / alturaDe(t), h: piedra(t) ? alto * 1.8 : alto, c: Math.cos(ang), s: Math.sin(ang), t: .86 + (h % 29) / 100 }); }
      for (const q of this.g.values()) { q.A = new Float32Array(q.L.length * 8); q.B = new Float32Array(q.L.length * 8); } }
    pon(D, n, o) { n *= 8; D[n] = o.x; D[n + 1] = o.y; D[n + 2] = o.z; D[n + 3] = o.k; D[n + 4] = o.c; D[n + 5] = o.s; D[n + 6] = o.t; D[n + 7] = 0; }
    dibuja(cam, far) { const R = this.R, e = { c: [0, 0, 0], r: 0, max: far }, F2 = (far + 20) ** 2, C2 = (CERCA * (R.bosqueK || 1)) ** 2;
      for (const q of this.g.values()) { let a = 0, b = 0; for (const o of q.L) { const d = (o.x - cam[0]) ** 2 + (o.z - cam[2]) ** 2; if (d > F2) continue; e.c[0] = o.x; e.c[1] = o.y + o.h * .5; e.c[2] = o.z; e.r = o.h * .75; if (!R.seVe(e)) continue; if (d < C2) this.pon(q.A, a++, o); else this.pon(q.B, b++, o); } R.copias(q.m.cerca, q.A, a); R.copias(q.m.lejos, q.B, b); } }
    sombra(p) { const R = this.R, S2 = (R.shadowRange * 1.45) ** 2, C2 = (40 * (R.bosqueK || 1)) ** 2; for (const q of this.g.values()) { let a = 0, b = 0; for (const o of q.L) { const d = (o.x - p[0]) ** 2 + (o.z - p[2]) ** 2; if (d > S2) continue; if (d < C2) this.pon(q.A, a++, o); else this.pon(q.B, b++, o); } R.copias(q.m.cerca, q.A, a, 1); R.copias(q.m.lejos, q.B, b, 1); } }
  };
})();
