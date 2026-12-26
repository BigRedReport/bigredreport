// Objetos derribables (conos, señales, plantas, banderas): salen volando al golpearlos
"use strict";
(function () {
  const BRR = window.BRR, V = BRR.V;
  const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const axisRot = (ax, a) => { const [x, y, z] = ax, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; };
  // ---------- física de lo que sale despedido: un cuerpo rígido de verdad (peso, giro según dónde recibe el golpe, botes, roce y parada) ----------
  const tr = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];   // al sistema del objeto
  const LIG = n => /PLANT|SHRUB|BUSH|GRASS|FLOWER|FERN|BAMB|WEED|CACT|PALM|TREE/.test(n || ''), CONO = n => /^CONE|^CONO/.test(n || '');
  // medidas del modelo: centro de gravedad, puntos con los que toca el suelo e inercia (masa 1)
  function cuerpo(m, n) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of m && m.verts || []) if (v) { const p = BRR.toGL(v[0], v[1], v[2]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    if (lo[0] > hi[0]) { lo.splice(0, 3, -.3, 0, -.3); hi.splice(0, 3, .3, .8, .3); } const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), h = [0, 1, 2].map(k => Math.max(.06, (hi[k] - lo[k]) / 2)), cn = CONO(n), pl = LIG(n), P = [];
    c[1] = lo[1] + 2 * h[1] * (cn ? .27 : pl ? .42 : .5); const arr = cn ? .16 : pl ? .75 : 1, aba = pl ? .35 : 1;   // cono: peso abajo y punta estrecha; planta: tallo fino
    for (const x of [-1, 1]) for (const z of [-1, 1]) P.push([x * h[0] * aba + (lo[0] + hi[0]) / 2 - c[0], lo[1] - c[1], z * h[2] * aba + (lo[2] + hi[2]) / 2 - c[2]], [x * h[0] * arr, hi[1] - c[1], z * h[2] * arr]);
    const q = h.map(v => v * v), I = [(q[1] + q[2]) / 3, (q[0] + q[2]) / 3, (q[0] + q[1]) / 3].map(v => Math.max(v, .035)); return { c, h, P, I, pl, cn, alto: hi[1] - lo[1] }; }
  const giraW = (o, B, L) => { const l = tr(o.rot, L); return BRR.mv(o.rot, [l[0] / B.I[0], l[1] / B.I[1], l[2] / B.I[2]]); };   // giro que da un impulso angular L
  function golpea(o, B, c, sp, re) {   // el morro empuja por donde toca: bajo en una señal (cae sobre el capó), cerca del centro en un cono (rueda hacia delante)
    const f = V.norm([c.v[0], 0, c.v[2]]), d = V.norm([o.pos[0] - c.p[0], 0, o.pos[2] - c.p[2]]), n = V.norm(V.add(V.mul(f, 1), V.mul(d, .55))), a = Math.random;
    const u = sp * (B.pl ? .62 : .78) * (.9 + a() * .2), J = [n[0] * u, Math.min(4.2, .7 + sp * (B.cn ? .10 : .07)) * (.8 + a() * .4), n[2] * u], G = BRR.mv(o.rot, B.c), com = V.add(o.pos, G);
    const y = Math.min(com[1] + B.h[1] * .8, o.pos[1] + .32 + a() * .16), lado = (a() - .5) * .5, pt = [com[0] - n[0] * Math.min(.5, B.h[0]) - n[2] * lado * B.h[0], y, com[2] - n[2] * Math.min(.5, B.h[2]) + n[0] * lado * B.h[0]];
    const dv = re ? V.sub(J, V.mul(o.v || [0, 0, 0], .5)) : J; o.v = V.add(o.v || [0, 0, 0], dv); let w = giraW(o, B, V.cross(V.sub(pt, com), dv)); const l = V.len(w), mx = B.alto > 1.6 ? 9 : 15; if (l > mx) w = V.mul(w, mx / l); o.w = V.add(V.mul(o.w || [0, 0, 0], .4), w); o.t = 0; o.q = 0; o.re = .35; }
  function mueve(o, B, lvl, dt) { const N = Math.max(1, Math.ceil(dt / .009)), h = dt / N; let com = V.add(o.pos, BRR.mv(o.rot, B.c)), toca = 0;
    for (let s = 0; s < N; s++) { o.v[1] -= 9.81 * h; const roz = Math.exp(-(B.pl ? .9 : .22) * h); o.v = V.mul(o.v, roz); o.w = V.mul(o.w, Math.exp(-(B.pl ? 1.2 : .3) * h));
      const vel = V.len(o.v); if (vel > 4 && lvl.collider) { const dir = V.mul(o.v, 1 / vel), H = BRR.raycast(lvl, com, dir, vel * h + .25); if (H && H.n && H.t < vel * h + .25 && Math.abs(H.n[1]) < .7) { const n = V.dot(H.n, dir) > 0 ? V.mul(H.n, -1) : H.n, k = V.dot(o.v, n); o.v = V.mul(V.sub(o.v, V.mul(n, 1.35 * k)), .7); o.w = V.mul(o.w, -.5); } }   // una pared: rebota
      com = V.madd(com, o.v, h); const l = V.len(o.w); if (l > 1e-4) o.rot = mm(axisRot(V.mul(o.w, 1 / l), l * h), o.rot);
      let hondo = 0, nT = null; for (const p of B.P) { const r = BRR.mv(o.rot, p), x = com[0] + r[0], z = com[2] + r[2], g = lvl.terrain(x, z), e = g - (com[1] + r[1]); if (e <= 0) continue; if (!nT) { const d = .6, a = lvl.terrain(x - d, z) - lvl.terrain(x + d, z), b = lvl.terrain(x, z - d) - lvl.terrain(x, z + d); nT = V.norm([a, 2 * d, b]); }
        toca = 1; hondo = Math.max(hondo, e); const vp = V.add(o.v, V.cross(o.w, r)), vn = V.dot(vp, nT); if (vn >= 0) continue; const K = n => { const q = V.cross(r, n); return 1 + V.dot(q, giraW(o, B, q)); };
        const j = -(1 + (vn < -1.2 ? (B.pl ? .12 : B.cn ? .42 : .3) : 0)) * vn / K(nT), vt = V.sub(vp, V.mul(nT, vn)), lt = V.len(vt); let I = V.mul(nT, j); if (lt > 1e-3) { const t = V.mul(vt, -1 / lt), jt = Math.min(lt / K(t), j * (B.cn ? .55 : .7)); I = V.add(I, V.mul(t, jt)); }
        o.v = V.add(o.v, I); o.w = V.add(o.w, giraW(o, B, V.cross(r, I))); }
      if (hondo > 0) { com[1] += Math.min(hondo, .25) * .6; o.w = V.mul(o.w, Math.exp(-2.2 * h)); } }
    o.pos = V.sub(com, BRR.mv(o.rot, B.c)); if (toca && V.len(o.v) < .35 && V.len(o.w) < .8) { o.q += dt; if (o.q > .35) o.dorm = 1; } else o.q = 0; }
  BRR.isCritter = o => /SHEEP|COW|CHICK|PIG|DUCK/.test(o.name);
  BRR.Props = class {
    constructor(lvl, R) {
      this.lvl = lvl; this.R = R; this.models = new Map(); this.list = []; this.vivos = []; this.grid = new Map();
      for (const p of lvl.props) {
        if (p.mv != null) { p.name0 = p.name; p.name = p.name + '@' + p.mv; }   // variante (la flecha de cada señal)
        if (!this.models.has(p.name)) {
          const m = p.mv != null ? (lvl.getModelV(p.name0, p.mv) || lvl.getModel(p.name0)) : lvl.getModel(p.name), mb = new BRR.MeshBuilder(lvl.pal); mb.hd = true;
          // señales: al romperse queda un trocito del poste clavado en el suelo
          if (p.mv != null) { const sm = { ...m, faces: m.faces.filter(f => !f.tex) }; if (sm.faces.length) { const ys = sm.faces.flatMap(f => f.idx.map(i => m.verts[i] ? m.verts[i][1] : 0)), y0 = Math.max(...ys), cut = y0 - (y0 - Math.min(...ys)) * 0.14;
            const sb = new BRR.MeshBuilder(lvl.pal); sb.hd = true; sb.addModel({ ...sm, verts: m.verts.map(v => v && [v[0], Math.max(v[1], cut), v[2]]) }, v => BRR.toGL(v[0], v[1], v[2]), n => lvl.find(n + '.TM')); this.models.set(p.name + '#resto', R.upload(sb)); } }
          mb.addModel(m, v => BRR.toGL(v[0], v[1], v[2]), n => lvl.find(n + '.TM'));
          { const nv = lvl.meshN && BRR.NAT.modelo(p.name0 || p.name, m, lvl.pal, n => lvl.find(n + '.TM')); if (nv) { const nb = new BRR.MeshBuilder(lvl.pal); BRR.NAT.pon(nb, nv, v => BRR.toGL(v[0], v[1], v[2]), 1, n => lvl.find(n + '.TM')); this.models.set(p.name, R.upload(nb)); } else   // plantas y objetos nuevos
          this.models.set(p.name, R.upload(mb)); }
          // banderas (y lo que se mueva con una animación del circuito): una malla por fotograma
          if (/^FLAG2?$/.test(p.name) && lvl.meshN && BRR.MN.obj && BRR.banderin) this.models.set(p.name + '#anim', BRR.banderin(R)); else   // con los objetos nuevos: el banderín de banderas.js
          if (/^FLAG/.test(p.name) && m.animBits && lvl.anims && lvl.anims.length) { const raw = lvl.find(p.name + '.3DW'), A = lvl.anims.findIndex(a => (a.mask | m.animBits) === a.mask);
            if (raw && !raw.faces && A >= 0) { const fr = new Map(); for (const v of new Set(lvl.anims[A].seq)) { const mv = BRR.parse3DW(raw, 0, v), fb = new BRR.MeshBuilder(lvl.pal); fb.hd = true; fb.addModel(mv, q => BRR.toGL(q[0], q[1], q[2]), n => lvl.find(n + '.TM')); fr.set(v, R.upload(lvl.meshN && BRR.MN.obj ? BRR.NAT.aclara(fb) : fb)); }
              this.models.set(p.name + '#anim', { A, fr }); } }
          // animales (ovejas...): como en el original, al pisarlos quedan aplastados y rojos
          if (BRR.isCritter(p)) { const P = lvl.pal, red = new Uint8Array(P);
            for (let c = 0; c < 256; c++) { const l = (0.3 * P[c * 3] + 0.59 * P[c * 3 + 1] + 0.11 * P[c * 3 + 2]) / 255; red[c * 3] = Math.min(255, 90 + l * 200); red[c * 3 + 1] = l * 30; red[c * 3 + 2] = l * 25; }
            const mr = new BRR.MeshBuilder(red); mr.addModel(m, v => BRR.toGL(v[0], v[1], v[2]), () => null); this.models.set(p.name + '#rojo', R.upload(mr)); }
        }
        const o = { ...p, p0: p.o.slice(), R0: p.R, pos: p.o.slice(), rot: p.R, v: null, w: null, t: 0 };
        this.list.push(o);
        const k = this.key(o.pos[0], o.pos[2]); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o);
      }
    }
    medida(o) { if (!this.cuerpos) this.cuerpos = new Map(); if (!this.cuerpos.has(o.name)) this.cuerpos.set(o.name, cuerpo(o.mv != null ? this.lvl.getModelV(o.name0, o.mv) || this.lvl.getModel(o.name0) : this.lvl.getModel(o.name), o.name)); return this.cuerpos.get(o.name); }
    key(x, z) { return Math.floor(x / 8) * 65536 + Math.floor(z / 8); }
    reset() { for (const o of this.list) { o.pos = o.p0.slice(); o.rot = o.R0; o.v = null; o.w = null; o.t = 0; o.squash = 0; o.dorm = 0; } this.vivos = []; }
    // golpes de coches; devuelve los objetos golpeados (para el sonido)
    update(dt, cars) {
      const hits = [];
      for (const c of cars) {
        const sp = V.len(c.v); if (sp < 1) continue;
        const ix = Math.floor(c.p[0] / 8), iz = Math.floor(c.p[2] / 8);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const l = this.grid.get((ix + a) * 65536 + iz + b); if (!l) continue;
          for (const o of l) {
            if (o.v) continue;
            const dx = o.pos[0] - c.p[0], dz = o.pos[2] - c.p[2], dy = o.pos[1] - c.p[1];
            if (dx * dx + dz * dz > (o.r + 1.6) ** 2 || Math.abs(dy) > 4) continue;
            if (BRR.isCritter(o)) {   // aplastado: se queda en el sitio, plano y rojo
              o.v = [0, 0, 0]; o.t = 8; o.squash = 1; o.pos = [o.pos[0], this.lvl.terrain(o.pos[0], o.pos[2]) + 0.03, o.pos[2]];
              o.rot = o.R0.map(r => [r[0] * 1.35, r[1] * 0.12, r[2] * 1.35]);
              c.v = V.mul(c.v, 0.99); hits.push({ o, car: c, speed: Math.max(sp, 8) }); continue; }
            golpea(o, this.medida(o), c, sp); this.vivos.push(o);
            c.v = V.mul(c.v, o.cls === 4 ? 0.985 : 0.96);
            hits.push({ o, car: c, speed: sp });
          }
        }
      }
      for (const o of this.vivos || []) { o.t += dt; if (o.re > 0) o.re -= dt;
        // ya en el suelo: se les puede volver a dar (sin frenar al coche)
        if (!(o.re > 0)) for (const c of cars) { const sp = V.len(c.v); if (sp < 2) continue; const G = V.add(o.pos, BRR.mv(o.rot, this.medida(o).c)), dx = G[0] - c.p[0], dz = G[2] - c.p[2]; if (dx * dx + dz * dz < 2.1 && Math.abs(G[1] - c.p[1]) < 1.3 && dx * c.v[0] + dz * c.v[2] > 0) { o.dorm = 0; golpea(o, this.medida(o), c, sp * .8, 1); if (sp > 6) hits.push({ o, car: c, speed: sp * .5 }); break; } }
        if (!o.dorm && o.t < 14) mueve(o, this.medida(o), this.lvl, Math.min(dt, .05)); }
      return hits;
    }
    draw(cam, far) {
      const f2 = far * far;
      for (const o of this.list) {
        const dx = o.pos[0] - cam[0], dz = o.pos[2] - cam[2]; if (dx * dx + dz * dz > f2) continue;
        const an = !o.squash && this.models.get(o.name + '#anim');
        if (an && an.n) { this.R.draw(an.fr.get((Math.floor(performance.now() / 1000 * an.fps) + Math.abs(o.p0[0] * 7 + o.p0[2] * 3 | 0)) % an.n), BRR.M4.fromRT(o.rot, o.pos)); continue; }
        if (an) { const A = this.lvl.anims[an.A], v = A.seq[(Math.floor(performance.now() / 1000 * 25 / Math.max(1, A.speed)) + Math.abs(o.p0[0] * 7 | 0)) % A.seq.length]; const b = an.fr.get(v); if (b) { this.R.draw(b, BRR.M4.fromRT(o.rot, o.pos)); continue; } }
        this.R.draw(this.models.get(o.squash ? o.name + '#rojo' : o.name), BRR.M4.fromRT(o.rot, o.pos));
        if (o.v && o.mv != null && this.models.get(o.name + '#resto')) this.R.draw(this.models.get(o.name + '#resto'), BRR.M4.fromRT(o.R0, o.p0));   // el trozo de poste que queda
      }
    }
  };
})();
