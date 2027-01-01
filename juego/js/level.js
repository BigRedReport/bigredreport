// Construcción de un circuito: geometría para render + datos de colisión
"use strict";
(function () {
  const BRR = window.BRR;
  const S = BRR.S = 1 / 64;            // unidades originales -> metros (jeep ≈ 4,8 m)
  const CELL = 512, HSTEP = 16;
  BRR.toGL = (x, y, z) => [x * S, -y * S, -z * S];

  BRR.rot = function (rx, ry, rz) {     // Ry*Rx*Rz en coordenadas originales
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
    const m = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    return m(m(Ry, Rx), Rz);
  };

  // Acumulador de triángulos por material
  BRR.MeshBuilder = class {
    constructor(pal) { this.pal = pal; this.groups = new Map(); this.textures = new Map(); }
    group(key) { let g = this.groups.get(key); if (!g) { g = { pos: [], uv: key === 'COLOR' ? null : [], col: key === 'COLOR' ? [] : null, lay: [] }; this.groups.set(key, g); } return g; }
    // añade un modelo; xf: [x,y,z] originales -> [x,y,z] GL; tri(a,b,c) opcional para colisión
    addModel(model, xf, findTM, tri, baseLayer = 0) {
      const V = model.verts.map(v => v ? xf(v) : null), pal = this.pal;
      const PI = this.planeIndex || (this.planeIndex = new Map());
      for (let f of model.faces) {
        if (!this.condOnly && f.els != null) continue;   // pilotos encendidos ("si no" de la variable 2): solo en la malla de freno
        if (f.sprite) { const c = model.verts[f.idx[0]]; if (!c || !f.tex) continue;   // sprite: el centro y el tamaño; el dibujo lo pone de cara a la cámara
          if (!this.textures.has(f.tex)) { const tm = findTM(f.tex); const rgba = tm ? BRR.tmRGBA(tm, pal) : null; this.textures.set(f.tex, rgba && BRR.texHD && BRR.texUp && this.hd ? BRR.texUp(rgba, 256, 192) : rgba); }
          if (!this.textures.get(f.tex)) continue;
          const C = xf(c), ww = Math.hypot(...[0, 1, 2].map(a => xf([c[0] + f.sprite.w, c[1], c[2]])[a] - C[a])), hh = Math.hypot(...[0, 1, 2].map(a => xf([c[0], c[1] + f.sprite.h, c[2]])[a] - C[a]));
          const g = this.group('tex:' + f.tex + '#spr'); g.nrm = g.nrm || []; const O = [[-ww, hh], [ww, hh], [ww, -hh], [-ww, -hh]];
          for (const j of [0, 2, 1, 0, 3, 2]) { g.pos.push(...C); g.lay.push(-10); g.nrm.push(O[j][0], O[j][1], 0); g.uv.push((f.uv[j][0] + .5) / 256, (f.uv[j][1] + .5) / 192); }
          continue; }
        const idx = f.idx; if (idx.length < 3 || idx.some(i => !V[i])) continue;
        let n = null;
        for (let k = 1; k < idx.length - 1 && !n; k++) {
          const a = V[idx[0]], b = V[idx[k]], c = V[idx[k + 1]];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...x);
          if (l > 1e-9) n = [x[0] / l, x[1] / l, x[2] / l];
        }
        // El original pinta por orden (sin z-buffer): una cara coplanaria que se solapa con otra anterior
        // (del mismo modelo o de otro objeto) va una capa por encima.
        let layer = baseLayer;
        if (n) {
          if (n[0] < -1e-6 || (Math.abs(n[0]) <= 1e-6 && (n[1] < -1e-6 || (Math.abs(n[1]) <= 1e-6 && n[2] < 0)))) n = [-n[0], -n[1], -n[2]];
          const d = n[0] * V[idx[0]][0] + n[1] * V[idx[0]][1] + n[2] * V[idx[0]][2];
          const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
          for (const i of idx) for (let a = 0; a < 3; a++) { bb[a] = Math.min(bb[a], V[i][a] - 0.02); bb[a + 3] = Math.max(bb[a + 3], V[i][a] + 0.02); }
          const q = v => Math.round(v * 40);
          const key = q(n[0]) + ',' + q(n[1]) + ',' + q(n[2]) + ',' + Math.round(d * 25);
          let list = PI.get(key); if (!list) PI.set(key, list = []);
          for (const o of list) if (o[0] < bb[3] && o[3] > bb[0] && o[1] < bb[4] && o[4] > bb[1] && o[2] < bb[5] && o[5] > bb[2]) layer = Math.max(layer, o[6] + 1);
          bb.push(layer); list.push(bb);
        }
        layer = Math.min(layer, 24);
        let g, uv = null, rgb = null;
        if (f.alt && !this.condOnly && f.alt.uv.length === f.idx.length) f = { ...f, tex: f.alt.tex || f.tex, uv: f.alt.uv };   // textura del "si" (piloto apagado)
        if (f.tex) {
          if (!this.textures.has(f.tex)) { const tm = findTM(f.tex); const rgba = tm ? BRR.tmRGBA(tm, pal) : null; this.textures.set(f.tex, rgba && BRR.texHD && BRR.texUp && this.hd ? BRR.texUp(rgba, 256, 192) : rgba); }   // objetos del circuito: también nítidos
          if (!this.textures.get(f.tex) || f.uv.length !== idx.length) continue;
          g = this.group('tex:' + f.tex); uv = f.uv;
        } else if (BRR.isKey(pal, f.color) && !this.keepKey) {   // caras del color "de recorte" del original (magenta): no se pintan, pero siguen chocando
          if (tri && !f.sprite) for (let k = 1; k < idx.length - 1; k++) tri(V[idx[0]], V[idx[k + 1]], V[idx[k]]); continue;
        } else { g = this.group('COLOR'); rgb = [pal[f.color * 3] / 255, pal[f.color * 3 + 1] / 255, pal[f.color * 3 + 2] / 255];
          if (this.glassFix && rgb[0] > rgb[1] * 1.5 + 0.03 && rgb[2] > rgb[1] * 1.5 + 0.03) { const l = 0.55 + (rgb[0] + rgb[1] + rgb[2]) / 3; rgb = [0.17 * l, 0.24 * l, 0.33 * l]; } }   // ciudades: ventanas lilas/moradas de los edificios -> cristal azul oscuro
        for (let k = 1; k < idx.length - 1; k++) {
          for (const order of f.two ? [[0, k + 1, k], [0, k, k + 1]] : [[0, k + 1, k]]) for (const j of order) {
            g.pos.push(...V[idx[j]]); g.lay.push(layer);
            if (uv) g.uv.push((uv[j][0] + .5) / 256, (uv[j][1] + .5) / 192); else g.col.push(...rgb);
          }
          if (tri && !f.sprite) tri(V[idx[0]], V[idx[k + 1]], V[idx[k]]);
        }
      }
    }
  };

  // Rejilla espacial de triángulos para colisión
  BRR.Collider = class {
    constructor() { this.t = []; this.grid = new Map(); this.cs = 4; this.tags = []; }
    key(ix, iz) { return ix * 65536 + iz; }
    add(a, b, c, tag) {
      const id = this.t.length / 9; this.t.push(...a, ...b, ...c); this.tags.push(tag);
      const cs = this.cs;
      const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / cs), x1 = Math.floor(Math.max(a[0], b[0], c[0]) / cs);
      const z0 = Math.floor(Math.min(a[2], b[2], c[2]) / cs), z1 = Math.floor(Math.max(a[2], b[2], c[2]) / cs);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) return;
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
        const k = this.key(ix, iz); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(id);
      }
    }
    finish() { this.T = new Float32Array(this.t); this.t = null; }
    // triángulos que se ponen y se quitan en plena carrera (la rampa del modo libre): cada clave tiene su hueco fijo
    setDyn(key, tris, tag) {
      this.dyn = this.dyn || {}; let d = this.dyn[key];
      if (d) this.unDyn(d);
      else { const base = this.T.length / 9, nt = new Float32Array(this.T.length + tris.length * 9); nt.set(this.T); this.T = nt; d = this.dyn[key] = { base, n: tris.length, cells: [] }; for (let i = 0; i < tris.length; i++) this.tags[base + i] = tag; }
      const cs = this.cs;
      tris.slice(0, d.n).forEach((t, i) => { const id = d.base + i; this.T.set([...t[0], ...t[1], ...t[2]], id * 9);
        const x0 = Math.floor(Math.min(t[0][0], t[1][0], t[2][0]) / cs), x1 = Math.floor(Math.max(t[0][0], t[1][0], t[2][0]) / cs), z0 = Math.floor(Math.min(t[0][2], t[1][2], t[2][2]) / cs), z1 = Math.floor(Math.max(t[0][2], t[1][2], t[2][2]) / cs);
        for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = this.key(ix, iz); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(id); d.cells.push(k, id); } });
    }
    unDyn(d) { for (let i = 0; i < d.cells.length; i += 2) { const l = this.grid.get(d.cells[i]); if (l) { const j = l.indexOf(d.cells[i + 1]); if (j >= 0) l.splice(j, 1); } } d.cells = []; }
    clearDyn() { for (const k in this.dyn || {}) this.unDyn(this.dyn[k]); }
    query(x0, z0, x1, z1, out) {
      const cs = this.cs, seen = out.seen || (out.seen = new Set()); seen.clear(); out.length = 0;
      for (let ix = Math.floor(x0 / cs); ix <= Math.floor(x1 / cs); ix++)
        for (let iz = Math.floor(z0 / cs); iz <= Math.floor(z1 / cs); iz++) {
          const l = this.grid.get(this.key(ix, iz)); if (!l) continue;
          for (const id of l) if (!seen.has(id)) { seen.add(id); out.push(id); }
        }
      return out;
    }
  };

  /* cielos con degradado del original: franjas de color del horizonte hacia arriba */
  const SKY_GRAD = {
    RIG1: [[170, 81, 0], [170, 81, 0], [158, 73, 0], [158, 73, 0], [150, 65, 0], [150, 65, 0], [150, 65, 0], [138, 56, 0], [138, 56, 0], [138, 56, 0], [138, 56, 0], [125, 48, 0], [125, 48, 0], [125, 48, 0], [125, 48, 0], [125, 48, 0], [125, 48, 0], [117, 40, 0], [117, 40, 0], [117, 40, 0], [117, 40, 0], [117, 40, 0], [117, 40, 0], [117, 40, 0]],
    RIG3: [[203, 166, 255], [190, 162, 255], [182, 154, 255], [170, 150, 255], [170, 150, 255], [158, 146, 255], [158, 146, 255], [158, 146, 255], [146, 138, 255], [146, 138, 255], [134, 134, 255], [134, 134, 255], [134, 134, 255], [134, 134, 255], [130, 134, 255], [130, 134, 255], [130, 134, 255], [130, 134, 255], [130, 134, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255]],
    RIG4: [[89, 81, 142], [77, 60, 134], [69, 44, 121], [65, 36, 113], [60, 28, 109], [60, 28, 109], [56, 20, 105], [52, 16, 97], [52, 16, 97], [52, 8, 93], [52, 8, 93], [52, 8, 93], [48, 4, 85], [48, 4, 85], [48, 4, 85], [48, 4, 85], [48, 4, 85], [48, 0, 81], [48, 0, 81], [48, 0, 81], [48, 0, 81], [48, 0, 81], [48, 0, 81], [48, 0, 81]],
    CHOPPER1: [[199, 174, 255], [199, 174, 255], [190, 174, 255], [182, 170, 255], [174, 170, 255], [174, 170, 255], [166, 166, 255], [166, 166, 255], [162, 170, 255], [162, 170, 255], [162, 170, 255], [162, 170, 255], [162, 174, 255], [162, 174, 255], [162, 174, 255], [162, 174, 255], [162, 174, 255], [162, 174, 255], [158, 174, 255], [158, 174, 255], [158, 174, 255], [158, 174, 255], [158, 174, 255], [158, 174, 255]],
    DIRT3: [[182, 138, 235], [199, 130, 223], [207, 125, 219], [211, 125, 211], [203, 121, 190], [203, 121, 190], [199, 117, 174], [199, 117, 174], [190, 113, 154], [190, 113, 154], [186, 109, 142], [186, 109, 142], [186, 109, 142], [178, 105, 125], [178, 105, 125], [178, 105, 125], [178, 105, 125], [170, 101, 109], [170, 101, 109], [170, 101, 109], [170, 101, 109], [170, 101, 109], [170, 101, 109], [166, 101, 101]],
    DIRT2: [[239, 190, 231], [239, 190, 231], [239, 190, 231], [231, 186, 227], [231, 186, 227], [231, 186, 227], [231, 186, 227], [227, 182, 227], [219, 174, 223], [219, 174, 223], [219, 174, 223], [211, 170, 219], [211, 170, 219], [211, 170, 219], [207, 166, 215], [207, 166, 215], [207, 166, 215], [207, 166, 215], [195, 158, 211], [195, 158, 211], [195, 158, 211], [195, 158, 211], [195, 158, 211], [186, 154, 207]],
    RUF3: [[150, 150, 247], [150, 150, 247], [150, 150, 247], [150, 150, 247], [150, 150, 247], [150, 150, 247], [150, 150, 247], [150, 150, 247], [134, 121, 247], [130, 101, 247], [125, 89, 251], [125, 89, 251], [125, 81, 251], [125, 69, 251], [125, 69, 251], [125, 60, 251], [125, 48, 251], [125, 48, 251], [125, 48, 251], [130, 40, 251], [130, 40, 251], [130, 40, 251], [130, 40, 251], [130, 40, 251]],
    CITY4: [[150, 4, 125], [146, 8, 130], [142, 12, 134], [138, 12, 134], [130, 16, 134], [121, 12, 134], [121, 12, 134], [117, 8, 138], [117, 8, 138], [113, 8, 142], [113, 8, 142], [113, 8, 142], [105, 4, 146], [105, 4, 146], [105, 4, 146], [105, 4, 146], [105, 4, 146], [97, 4, 150], [97, 4, 150], [97, 4, 150], [97, 4, 150], [97, 4, 150], [97, 4, 150], [97, 4, 150]],
    CHOPPER3: [[219, 178, 255], [203, 166, 255], [182, 154, 255], [170, 150, 255], [158, 146, 255], [158, 146, 255], [146, 138, 255], [146, 138, 255], [134, 134, 255], [134, 134, 255], [130, 134, 255], [130, 134, 255], [130, 134, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255]],
    WATER1: [[101, 150, 138], [89, 146, 134], [77, 138, 130], [77, 138, 130], [65, 134, 125], [65, 134, 125], [56, 125, 121], [56, 125, 121], [44, 121, 117], [44, 121, 117], [44, 121, 117], [44, 121, 117], [32, 113, 113], [32, 113, 113], [32, 113, 113], [32, 113, 113], [20, 109, 109], [20, 109, 109], [20, 109, 109], [20, 109, 109], [20, 109, 109], [20, 109, 109], [20, 109, 109], [8, 101, 105]],
    WATER2: [[239, 182, 69], [227, 154, 56], [223, 142, 52], [215, 125, 44], [203, 109, 36], [203, 109, 36], [195, 93, 32], [195, 93, 32], [182, 77, 24], [182, 77, 24], [174, 60, 20], [174, 60, 20], [174, 60, 20], [166, 44, 16], [166, 44, 16], [166, 44, 16], [166, 44, 16], [154, 28, 8], [154, 28, 8], [154, 28, 8], [154, 28, 8], [154, 28, 8], [154, 28, 8], [146, 12, 4]],
    CITY2: [[158, 195, 255], [154, 182, 255], [150, 174, 255], [150, 174, 255], [142, 162, 255], [142, 162, 255], [138, 150, 255], [138, 150, 255], [138, 150, 255], [130, 138, 255], [130, 138, 255], [130, 138, 255], [130, 138, 255], [130, 138, 255], [130, 138, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255], [125, 125, 255]],
    SNOW2: [[207, 44, 255], [203, 36, 255], [199, 28, 255], [199, 24, 255], [199, 24, 255], [195, 20, 255], [190, 16, 255], [190, 16, 255], [190, 8, 255], [190, 8, 255], [190, 8, 255], [186, 4, 255], [186, 4, 255], [186, 4, 255], [186, 4, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255], [182, 0, 255]],
    SNOW3: [[219, 93, 255], [211, 77, 255], [207, 60, 255], [203, 52, 255], [203, 52, 255], [203, 44, 255], [203, 44, 255], [199, 36, 255], [199, 36, 255], [195, 28, 255], [195, 28, 255], [190, 20, 255], [190, 20, 255], [190, 20, 255], [190, 20, 255], [186, 12, 255], [186, 12, 255], [186, 12, 255], [186, 12, 255], [186, 12, 255], [186, 12, 255], [182, 4, 255], [182, 4, 255], [182, 4, 255]],
    DIRT1: [[235, 81, 73], [215, 40, 56], [207, 28, 52], [203, 20, 52], [195, 12, 52], [190, 4, 56], [190, 4, 56], [182, 0, 69], [174, 0, 81], [174, 0, 81], [174, 0, 81], [166, 0, 93], [166, 0, 93], [166, 0, 93], [166, 0, 93], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101], [158, 0, 101]],
    RUF2: [[134, 150, 243], [134, 154, 243], [134, 154, 243], [134, 154, 243], [134, 154, 243], [130, 154, 243], [130, 158, 243], [130, 158, 243], [130, 158, 243], [130, 158, 243], [130, 158, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 243], [130, 162, 247], [130, 162, 247], [130, 162, 247]],
    CHOPPER2: [[227, 182, 255], [203, 166, 255], [182, 154, 255], [170, 150, 255], [158, 146, 255], [158, 146, 255], [146, 138, 255], [146, 138, 255], [134, 134, 255], [134, 134, 255], [130, 134, 255], [130, 134, 255], [130, 134, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [121, 138, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255], [117, 142, 255]],
    WATER3: [[166, 113, 40], [150, 105, 44], [134, 97, 48], [93, 117, 56], [60, 105, 73], [65, 85, 89], [65, 65, 77], [52, 56, 81], [40, 48, 85], [40, 48, 85], [28, 44, 89], [28, 44, 89]] };
  SKY_GRAD.RUF4 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [214, 226, 236], B = [112, 162, 214], C = [22, 66, 146]; return A.map((a, j) => Math.round(t < .35 ? m(a, B[j], t / .35) : m(B[j], C[j], (t - .35) / .65))); });   // Argentina: azul profundo de altura
  SKY_GRAD.RUF5 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [206, 222, 234], B = [104, 160, 214], C = [20, 72, 156]; return A.map((a, j) => Math.round(t < .35 ? m(a, B[j], t / .35) : m(B[j], C[j], (t - .35) / .65))); });   // Perú: azul de altura
  SKY_GRAD.DIRT5 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [255, 190, 122], B = [206, 176, 178], C = [70, 112, 176]; return A.map((a, j) => Math.round(t < .4 ? m(a, B[j], t / .4) : m(B[j], C[j], (t - .4) / .6))); });   // Marruecos: última hora de la tarde
  SKY_GRAD.SNOW4 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [64, 116, 132], B = [22, 58, 98], C = [8, 18, 48]; return A.map((a, j) => Math.round(t < .4 ? m(a, B[j], t / .4) : m(B[j], C[j], (t - .4) / .6))); });   // Suecia: noche polar con aurora
  SKY_GRAD.WATER5 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .75), m = (a, b, k) => a + (b - a) * k, A = [238, 224, 220], B = [150, 190, 222], C = [44, 104, 178]; return A.map((a, j) => Math.round(t < .4 ? m(a, B[j], t / .4) : m(B[j], C[j], (t - .4) / .6))); });   // Osaka: tarde clara de primavera
  SKY_GRAD.WATER6 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [226, 236, 222], B = [168, 206, 214], C = [70, 134, 178]; return A.map((a, j) => Math.round(t < .4 ? m(a, B[j], t / .4) : m(B[j], C[j], (t - .4) / .6))); });   // Vietnam: bruma clara entre las montañas
  SKY_GRAD.WATER4 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7), m = (a, b, k) => a + (b - a) * k, A = [252, 226, 188], B = [158, 206, 236], C = [40, 112, 204]; return A.map((a, j) => Math.round(t < .32 ? m(a, B[j], t / .32) : m(B[j], C[j], (t - .32) / .68))); });   // Venecia: mañana clara con el horizonte dorado
  SKY_GRAD.CITY7 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .66), m = (a, b, k) => a + (b - a) * k, A = [250, 204, 178], B = [196, 188, 220], C = [92, 126, 198]; return A.map((a, j) => Math.round(t < .38 ? m(a, B[j], t / .38) : m(B[j], C[j], (t - .38) / .62))); });   // París: tarde rosada
  SKY_GRAD.CITY6 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .66), m = (a, b, k) => a + (b - a) * k, A = [252, 222, 170], B = [150, 196, 232], C = [54, 116, 208]; return A.map((a, j) => Math.round(t < .35 ? m(a, B[j], t / .35) : m(B[j], C[j], (t - .35) / .65))); });   // Roma: azul mediterráneo con el horizonte dorado
  SKY_GRAD.CITY5 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .62), m = (a, b, k) => a + (b - a) * k, A = [250, 206, 150], B = [178, 172, 190], C = [86, 112, 166]; return A.map((a, j) => Math.round(t < .4 ? m(a, B[j], t / .4) : m(B[j], C[j], (t - .4) / .6))); });   // Londres: atardecer entre dorado y gris azulado
  SKY_GRAD.DIRT4 = Array.from({ length: 24 }, (_, i) => { const t = Math.pow(i / 23, .7); return [186 - 146 * t, 226 - 104 * t, 246 - 8 * t].map(Math.round); });   // Brasil: azul limpio
  SKY_GRAD.CITY3 = SKY_GRAD.CITY2;   // CITY3 usa el mismo cielo que CITY2
  const SKY_LV = { RUF5: [.58, .72, .90], DIRT5: [.72, .66, .66], SNOW4: [.16, .30, .42], WATER5: [.80, .82, .86], WATER6: [.80, .87, .82], WATER4: [.88, .84, .76], CITY1: [.56, .16, .92], SNOW1: [.66, .38, .98], CITY4: [.42, .04, .62], CHOPPER3: [.46, .55, 1.0], RIG1: [.46, .16, .0], RIG3: [.47, .52, 1.0], RIG4: [.2, .02, .33], CHOPPER1: [.6, .64, 1.0], CHOPPER2: [.53, .51, 1.0], DIRT3: [.66, .42, .5], DIRT2: [.69, .58, .8], RUF3: [.5, .18, 1.0], RUF2: [.51, .64, .96], WATER1: [.22, .49, .47], WATER2: [.94, .71, .27], WATER3: [.65, .44, .16], CITY2: [.6, .71, 1.0], SNOW2: [.78, .09, 1.0], DIRT4: [.62, .82, .95], CITY5: [.94, .78, .60], RUF4: [.80, .87, .94], CITY7: [.93, .78, .72], CITY6: [.95, .84, .66], CITY3: [.6, .71, 1.0], DIRT1: [.92, .32, .29], SNOW3: [.84, .33, 1.0], MOON1: [.50, .10, .04], MOON2: [.03, .30, .04], MOON3: [.13, .05, .30] };   // como en el original: Marte rojo, Venus verde y la Luna con el cielo del espacio (morado)
  const SKY = { CITY: [.47, .62, .80], DIRT: [.60, .70, .82], MOON: [.30, .12, .12], WATER: [.50, .70, .90], SNOW: [.72, .78, .88],
    RUF: [.70, .62, .48], RIG: [.50, .66, .82], CHOPPER: [.55, .70, .85], TEST: [.47, .62, .80] };
  // objetos que el original trata como "aplastables": sin colisión sólida
  const SOFT = /PLANT|PALM|CONE|GRASS|BUSH|SHRUB|FLOWER|WEED|REED|CACT|SHEEP|COW|CHICK|FX$/;

  BRR.envOf = level => { level = String(level || ''); return level.includes('~') ? level.split('~')[0].replace(/\d+$/, '') : level.replace(/\d+$/, ''); };   // «CITY1~id»: circuito propio hecho con el editor sobre CITY1
  BRR.loadLevel = async function (files, level, progress = () => { }) {
    const env = BRR.envOf(level); if (BRR.NAT) BRR.NAT.mundo = env;
    const CELL = 512 * (files.cellK || 1);   // casillas más grandes en los mapas que lo piden (el loop de Osaka mide 4,4 km de punta a punta)
    const L = await files.archive(level + '.LEV');
    const E = files.has(env + '.ENV') ? await files.archive(env + '.ENV') : new Map();
    const extra = [];
    for (const n of ['INGAME.WAP', 'ALWAYS.WAP']) if (files.has(n)) extra.push(await files.archive(n));
    const C3 = level === 'CITY3' && BRR.CITY3 || null; if (C3 && files.has('CITY2.LEV')) extra.push(await files.archive('CITY2.LEV'));   /* CITY3: los conos son los de la otra ciudad de EE. UU. */
    const script = BRR.text(L.get(level + '.TXT'));
    const mapn = (script.match(/^map\s+(\w+)/m) || [0, 'MAP'])[1].toUpperCase();
    // paleta del circuito: <map>.COL (la que carga el juego); CARSEL.RAW solo como reserva
    const colp = L.get(mapn + '.COL') || E.get('CARSEL.RAW') || (await files.archive('CITY.ENV')).get('CARSEL.RAW');
    const pal = BRR.pal6(colp.subarray(0, 768));
    // ártico: la nieve de la paleta es lila; se lleva hacia blanco azulado
    if (env === 'SNOW') for (let i = 0; i < 256; i++) { const r = pal[i * 3], g = pal[i * 3 + 1], b = pal[i * 3 + 2];
      if (b > r + 25 && b > g + 18 && b > 120) { const l = 0.3 * r + 0.59 * g + 0.11 * b, t = 0.7; pal[i * 3] = r + (l * 1.08 - r) * t; pal[i * 3 + 1] = g + (l * 1.12 - g) * t; pal[i * 3 + 2] = Math.min(255, b + (l * 1.22 - b) * t); }
      { const r2 = pal[i * 3], g2 = pal[i * 3 + 1], b2 = pal[i * 3 + 2]; if (b2 > g2 + 10 && r2 > g2 * 0.97) pal[i * 3] = Math.round(g2 * 0.94); if (b2 > g2 + 45) { pal[i * 3] = Math.round(Math.min(pal[i * 3], g2 * 0.72)); pal[i * 3 + 1] = Math.round(Math.min(255, g2 * 1.08)); } } }   // sin tono lila: el hielo, el agua y las sombras de la nieve, azulados (antes salían morados)
    const srcs = [L, E, ...extra];
    // «anim velocidad, n, máscara, valores…»: secuencias que el original usa para la tele, el público de los tubos, luces…
    const ANIMS = [...script.matchAll(/^\s*anim\s+([^;\n]+)/gm)].map(m => m[1].split(',').map(t => parseInt(t, 10)).filter(x => !isNaN(x))).filter(a => a.length > 3).map(a => ({ speed: a[0], mask: a[2], seq: a.slice(3, 3 + a[1]) }));
    const animMB = new Map(), modelVar = new Map();   // malla por (animación, valor)
    const SIGN_V = window.BRR_SIGNV != null ? window.BRR_SIGNV : 0, animBitsCache = new Map(), animBitsOf = n => { if (!animBitsCache.has(n)) { const b = find(n + '.3DW'); let r = 0; if (b && !b.faces) for (const v of [null, 0, -1]) r |= BRR.parse3DW(b, 0, v).animBits; animBitsCache.set(n, r); } return animBitsCache.get(n); };
    const getModelV = (n, v) => { if (n === 'ROADSIGN' && v & 768) return galones(v); if (n === 'ARROSIGN' && v != null) v ^= 1;   /* paneles de flecha de la Luna: salían todos al revés (comprobado con las vueltas grabadas de 1995) */ const k = n + '#' + v; if (!modelVar.has(k)) { const b = find(n + '.3DW'); modelVar.set(k, b && !b.faces ? BRR.parse3DW(b, 0, v) : null); } return modelVar.get(k); };
    // señales de curva: la franja de galones de la lámina ROADSIGN (v & 256: a la derecha; v & 512: a la izquierda), sin los demás dibujos de la lámina
    const galones = v => { const m = getModelV('ROADSIGN', 65); if (!m) return null; const iq = v & 512, X = f => f.idx.map(i => m.verts[i]); return { ...m, verts: m.verts.map(q => q && (q[1] <= -79 && q[1] >= -261 && Math.abs(q[0]) > 90 ? [q[0] * 1.15, q[1] < -170 ? -236 : -172, q[2]] : [q[0], q[1] < -200 ? -200 : q[1], q[2]])), faces: m.faces.map(f => { if (f.tex !== 'ROADSIGN') return f; return { ...f, uv: X(f).map(q => [(q[0] < 0) !== !!iq ? 104 : 191, q[1] < -170 ? 168 : 191]) }; }) }; };
    const XT = files.extra || null;   // circuitos del editor: objetos de otros circuitos (ya leídos y con los colores pasados a esta paleta)
    const find = n => { n = n.toUpperCase(); if (XT && XT.has(n)) return XT.get(n); for (const s of srcs) if (s.has(n)) return s.get(n); return null; };
    const modelCache = new Map();
    const getModel = n => { if (!modelCache.has(n)) { const b = find(n + '.3DW'); modelCache.set(n, b ? (b.faces ? b : BRR.parse3DW(b)) : null); } return modelCache.get(n); };

    progress('terreno');
    const H = find(mapn + '.MPH'), T = find(mapn + '.CHT'); let C = find(mapn + '.MPC');
    let metaSF = false; if (level === 'CITY3' && BRR.NAT && (BRR.MN || {}).obj) { C = C.slice(); for (let z = 160; z < 166; z++) for (let x = 130; x < 156; x++) if (C[z * 256 + x] === 200) { C[z * 256 + x] = 0; metaSF = true; } }   // San Francisco: las casillas blancas de la meta (8 m cada una) pasan a asfalto y la meta se pinta como en los demás mapas
    const mt = script.match(/^\s*texes\s+(\w+?)(\d)\s+(\d+)/m);
    const pages = []; for (let k = 0; k < +mt[3]; k++) pages.push(find(`${mt[1]}${+mt[2] + k}.TM`));
    const pancartas = [], sube = /^CITY[567]$/.test(level) ? .115 : .02;   /* (Londres, Roma y París: la calzada va 7 cm por encima del terreno) */ let cajones = 0;   // piezas de los cajones de salida del mapa
    const mb = new BRR.MeshBuilder(pal), mbT = new BRR.MeshBuilder(pal); mb.hd = true; mb.glassFix = env === 'CITY'; let mbAnimSolid = null; const mbN = Object.assign(new BRR.MeshBuilder(pal), { trozos: true }), MNu = BRR.MN || {}, nuevos = (MNu.arbol || MNu.obj || MNu.edif || MNu.amb) && BRR.NAT && !files.brrCustom && !level.includes('~'), ocupado = [], semN = { n: 0 }, LISA = new Set([224, 240, 13]), nuevosS = BRR.SUELOS && BRR.SUELOS[level] && !files.brrCustom, metas = [];   /* LISA: colores de relleno del original (lila, rosa, amarillo) que se veían bajo la meta */ if (BRR.NAT) BRR.NAT.nivel = level;   /* árboles, plantas y objetos nuevos (natural.js, pista.js) */   // (las piezas animadas: aquí solo para chocar con ellas)   // objetos / terreno
    // atlas del terreno: cada baldosa de 32x32 con 8 px de borde replicado (evita mezclar baldosas al hacer mipmaps)
    // "palanim velocidad,primero,último": colores de la paleta que el original hace rotar (agua, luces)
    const pam = script.match(/^\s*palanim\s+(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/m), palA = pam ? [+pam[1], +pam[2], Math.min(+pam[3], +pam[2] + 15)] : null;
    const AW = 16 * 48, AH = 12 * 48, atlas = new Uint8Array(AW * AH * 4);
    for (let t = 0; t < pages.length * 48; t++) {
      const pg = pages[t / 48 | 0], lt = t % 48, sx = (lt % 8) * 32, sy = (lt / 8 | 0) * 32, cx = (t % 16) * 48, cy = (t / 16 | 0) * 48;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
        const c = pg[(sy + Math.min(31, Math.max(0, y - 8))) * 256 + sx + Math.min(31, Math.max(0, x - 8))], o = ((cy + y) * AW + cx + x) * 4;
        atlas[o] = pal[c * 3]; atlas[o + 1] = pal[c * 3 + 1]; atlas[o + 2] = pal[c * 3 + 2]; atlas[o + 3] = palA && c >= palA[1] && c <= palA[2] ? 200 + c - palA[1] : 255;   // colores animados del original (alfa = índice)
      }
    }
    // Italia (CITY4): los campos arados (baldosas 52-55, granates oscuros) salían rojos; tierra marrón
    if (level === 'CITY4') for (let t = 0; t < pages.length * 48; t++) {   /* (también los bordes rojos en zigzag de los campos y de la arena) */ const cx = (t % 16) * 48, cy = (t / 16 | 0) * 48;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const o = ((cy + y) * AW + cx + x) * 4, r = atlas[o], g = atlas[o + 1], b = atlas[o + 2];
        if (r > g * 1.8 && r > b * 1.5) { const v = r * 0.8 + 20; atlas[o] = Math.min(255, v * 1.45); atlas[o + 1] = Math.min(255, v * 0.98); atlas[o + 2] = Math.min(255, v * 0.55); } } }
    // Chile (RUF1): el suelo del original es marrón tierra oscuro (aquí, con la luz nueva, salía casi blanco arena)
    if (level === 'RUF1') for (let o = 0; o < atlas.length; o += 4) { const r = atlas[o], g = atlas[o + 1], b = atlas[o + 2]; if (r >= g && g >= b && r > 60) { atlas[o] = r * 0.66; atlas[o + 1] = g * 0.58; atlas[o + 2] = b * 0.5; } }
    // ciudades con la calzada de color negro liso (CITY3): una baldosa de asfalto propia en un hueco libre del atlas
    let ASPH = -1; if (env === 'CITY') { const used = new Set(); for (let i = 0; i < 65536; i++) used.add(T[512 + C[i]]); for (let t = 191; t >= 0 && ASPH < 0; t--) if (!used.has(t)) ASPH = t; }   // (una baldosa que no use ninguna casilla)
    if (ASPH >= 0) { const cx = (ASPH % 16) * 48, cy = (ASPH / 16 | 0) * 48; let sd = 12345; const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      const base = new Float32Array(32 * 32); for (let i = 0; i < 1024; i++) base[i] = rnd();
      const at = (x, y) => base[((y + 32) % 32) * 32 + (x + 32) % 32];
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const X = (x - 8 + 32) % 32, Y = (y - 8 + 32) % 32;
        const n = (at(X, Y) * 2 + at(X + 1, Y) + at(X, Y + 1) + at(X - 1, Y) + at(X, Y - 1)) / 6, streak = at(X, Y * 7 % 32) > 0.93 ? -14 : 0, v = 24 + (n - 0.5) * 16 + streak * 0.5, o = ((cy + y) * AW + cx + x) * 4;
        atlas[o] = v; atlas[o + 1] = v + 2; atlas[o + 2] = v + 1; atlas[o + 3] = 255; } }
    // texturas suavizadas: el suelo se escala ×2 con Scale2x (redondea los dientes de sierra de los bordes del césped y la arena)
    // tipo de superficie por baldosa según su color medio (asfalto, tierra, arena, nieve, agua)
    const classify = (r, g, b) => {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
      if (b > r * 1.15 && b > g * 1.02 && b > 0.22) return 'agua';
      if (mx > 0.68 && sat < 0.2) return 'nieve';
      if (sat < 0.17) return 'asfalto';
      if (r >= g && g >= b && mx > 0.55) return 'arena';
      return 'tierra';
    };
    const tileSurf = [];
    for (let t = 0; t < pages.length * 48; t++) {
      const pg = pages[t / 48 | 0], lt = t % 48, sx = (lt % 8) * 32, sy = (lt / 8 | 0) * 32; let r = 0, g = 0, b = 0;
      const hist = new Uint16Array(256); let wet = 0;   // histograma de colores de la baldosa; píxeles con color de agua (verde azulado o azul): cuenta mayoría, no la media
      let nc = 0;   // los píxeles lila/rosa (color "transparente" de las marcas pintadas, p. ej. la línea de meta) no cuentan para el color del polvo
      for (let y = 0; y < 32; y += 2) for (let x = 0; x < 32; x += 2) { const c = pg[(sy + y) * 256 + sx + x]; hist[c]++; const pr = pal[c * 3], pg2 = pal[c * 3 + 1], pb = pal[c * 3 + 2];
        if (env !== 'MOON' && pr > pg2 * 1.35 + 10 && pb > pg2 * 1.35 + 10) continue; r += pr; g += pg2; b += pb; nc++;
        const mx = Math.max(pr, pg2, pb); if (pb > pr * 1.05 && pb > pg2 * 0.78 && mx > 45 && mx < 160 && (mx - Math.min(pr, pg2, pb)) / mx > 0.12) wet++; }
      if (nc < 64) { r = g = b = 128 * Math.max(1, nc); }   // casi todo lila: se trata como asfalto gris
      r /= Math.max(1, nc) * 255; g /= Math.max(1, nc) * 255; b /= Math.max(1, nc) * 255;
      const c0 = classify(r, g, b), col0 = [r, g, b];
      let type = wet > 140 ? 'agua' : c0 === 'agua' ? (Math.max(r, g, b) > 0.6 ? 'nieve' : 'tierra') : c0, col = col0;
      if (type === 'tierra' && g > r) col = [r * 0.6 + 0.25, g * 0.6 + 0.18, b * 0.6 + 0.1];   // hierba: polvo terroso
      if (type === 'agua' && (env === 'MOON' || env === 'SNOW') && !(BRR.MAPAS && BRR.MAPAS[level])) type = env === 'SNOW' ? 'nieve' : 'tierra';   // en Marte/Venus/Luna no hay agua (los tonos azules/morados son roca)
      tileSurf.push({ type, col: col.map(x => Math.min(1, x * 1.15)), tile: t, wet, hist, grass: type === 'tierra' && g > r });
    }
    const HF = find(mapn + '.MPF'), HH = HF && HF.length === 65536 ? HF : H;   /* circuitos del editor: alturas sin redondear */
    const hgt = new Float32Array(256 * 256); for (let i = 0; i < 65536; i++) hgt[i] = HH[i] * HSTEP * S; if (C3) C3.alturas(hgt);
    const corner = (x, z) => [x * CELL * S, hgt[(z & 255) * 256 + (x & 255)], -z * CELL * S];
    // normal suave en cada esquina (diferencias centradas del mapa de alturas): el suelo se ve redondeado, sin "placas"
    const hAt = (x, z) => hgt[(Math.max(0, Math.min(255, z))) * 256 + Math.max(0, Math.min(255, x))];
    const vnorm = (x, z) => { const gx = (hAt(x + 1, z) - hAt(x - 1, z)) / (2 * CELL * S), gz = (hAt(x, z + 1) - hAt(x, z - 1)) / (2 * CELL * S), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, gz / l]; };
    // túneles: zona alrededor de los objetos *TUNN*; ahí las casillas "sin baldosa" (255) son la boca del túnel (agujero en el terreno)
    const tunnel = new Uint8Array(65536);
    { const shl0 = find(mapn + '.SHL'), dat0 = find(mapn + '.DAT'), nm = [];
      for (let i = 0; i + 13 <= shl0.length; i += 13) { let q = ''; for (let k = i; k < i + 13 && shl0[k]; k++) q += String.fromCharCode(shl0[k]); nm.push(q.toUpperCase()); }
      const dv0 = new DataView(dat0.buffer, dat0.byteOffset, dat0.byteLength);
      for (let i = 0; i + 22 <= dat0.length; i += 22) { if (!/TUNN/.test(nm[dat0[i]] || '')) continue;
        const cx = Math.floor(dv0.getInt32(i + 1, true) / CELL), cz = Math.floor(dv0.getInt32(i + 9, true) / CELL);
        for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const X = cx + dx, Z = cz + dz; if (X >= 0 && Z >= 0 && X < 256 && Z < 256) tunnel[Z * 256 + X] = 1; } } }
    const isHole = i => tunnel[i] && T[512 + C[i]] === 255;
    // casillas sin baldosa de color magenta (relleno de los laterales de escaleras, etc.): en Marte/Venus los morados son roca de verdad
    const magCell = c => BRR.isKey(pal, c) || (env !== 'MOON' && pal[c * 3] > 120 && pal[c * 3 + 1] < 40 && pal[c * 3 + 2] > 70);
    for (let z = 0; z < 255; z++) for (let x = 0; x < 255; x++) {
      let code = C[z * 256 + x], tile = T[512 + code];
      if (isHole(z * 256 + x)) continue;   // boca del túnel: sin terreno
      // casilla sin baldosa del color "transparente" (magenta) del original: toma la de la casilla vecina más cercana
      if ((tile === 255 || (tile / 48 | 0) >= pages.length) && (magCell(T[code]) || tunnel[z * 256 + x])) { let best = null;   /* (también el trozo de colina entre dos bocas de túnel) */
        for (let r = 1; r <= 3 && !best; r++) for (let dz = -r; dz <= r && !best; dz++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X > 255 || Z > 255) continue;
          const c2 = C[Z * 256 + X], t2 = T[512 + c2]; if ((t2 !== 255 && (t2 / 48 | 0) < pages.length) || !magCell(T[c2])) { best = c2; break; } }
        if (best != null) { code = best; tile = T[512 + code]; } }
      const P = [corner(x, z), corner(x + 1, z), corner(x + 1, z + 1), corner(x, z + 1)], Nn = BRR.flatGround ? [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]] : [vnorm(x, z), vnorm(x + 1, z), vnorm(x + 1, z + 1), vnorm(x, z + 1)];   // bloques originales: normal de cada cara (se ven las «placas»)
      const order = [0, 1, 2, 0, 2, 3];   // sentido antihorario visto desde arriba
      if (tunnel[z * 256 + x]) { const g = mbT.group('COLOR'); g.nrm = g.nrm || []; for (const k of [0, 2, 1, 0, 3, 2]) { g.pos.push(...P[k]); g.nrm.push(0, -1, 0); g.lay.push(0); g.col.push(0.05, 0.05, 0.055); } }   // túnel: la colina vista desde abajo es el techo oscuro (antes se veía el cielo a través)
      if (ASPH >= 0 && (tile === 255 || (tile / 48 | 0) >= pages.length) && !tunnel[z * 256 + x] && pal[T[code] * 3] + pal[T[code] * 3 + 1] + pal[T[code] * 3 + 2] < 45 && Math.max(pal[T[code] * 3], pal[T[code] * 3 + 1], pal[T[code] * 3 + 2]) - Math.min(pal[T[code] * 3], pal[T[code] * 3 + 1], pal[T[code] * 3 + 2]) < 8) tile = ASPH;   // calzada negra lisa → asfalto
      if (tile !== ASPH && (tile === 255 || (tile / 48 | 0) >= pages.length)) {
        const c = T[code], g = mbT.group(LISA.has(c) && MNu.suelo && nuevosS ? 'COLOR#su' : 'COLOR'); if (!g.col) { g.col = []; g.uv = null; }
        g.nrm = g.nrm || []; for (const k of order) { g.pos.push(...P[k]); g.nrm.push(...Nn[k]); g.lay.push(0); g.col.push(pal[c * 3] / 255, pal[c * 3 + 1] / 255, pal[c * 3 + 2] / 255); }
      } else {
        const g = mbT.group('TERRENO'), u0 = (tile % 16) * 48 + 8, v0 = (tile / 16 | 0) * 48 + 8;
        const UV = [[u0, v0 + 32], [u0 + 32, v0 + 32], [u0 + 32, v0], [u0, v0]]; g.tiles = g.tiles || [];   // las filas de la baldosa van al revés respecto al eje z (así encajan unas con otras, sin dientes de sierra)
        g.nrm = g.nrm || []; for (const k of order) { g.pos.push(...P[k]); g.nrm.push(...Nn[k]); g.lay.push(0); g.uv.push(UV[k][0] / AW, UV[k][1] / AH); g.tiles.push(tile); }
      }
    }

    progress('objetos');
    const col = new BRR.Collider();
    const shl = find(mapn + '.SHL'), names = [];
    for (let i = 0; i + 13 <= shl.length; i += 13) { let s = ''; for (let k = i; k < i + 13 && shl[k]; k++) s += String.fromCharCode(shl[k]); names.push(s.toUpperCase()); }
    const AO = !files.brrCustom && BRR.ARREGLOS && BRR.ARREGLOS[level] && BRR.ARREGLOS[level].objetos; const dat = AO ? AO(find(mapn + '.DAT'), names) : find(mapn + '.DAT'), dv = new DataView(dat.buffer, dat.byteOffset, dat.byteLength);
    const findTM = n => find(n + '.TM');
    const cseRaw = []; { const cs = find(mapn + '.CSE'); if (cs) { const v = new DataView(cs.buffer, cs.byteOffset, cs.byteLength); for (let j = 0; j + 16 <= cs.length; j += 16) cseRaw.push([v.getInt32(j, true), v.getInt32(j + 4, true), 0, v.getInt16(j + 12, true), v.getInt16(j + 14, true)]); } }
    const courseDist = (x, z) => { let m = 1e9; for (let j = 0; j < cseRaw.length; j++) { const a = cseRaw[j], b = cseRaw[(j + 1) % cseRaw.length], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1))); m = Math.min(m, Math.hypot(a[0] + vx * t - x, a[1] + vz * t - z)); } return m * S; };   // metros hasta la línea del recorrido
    const farFromCourse = (x, z) => { for (let j = 0; j < cseRaw.length; j++) { const a = cseRaw[j], b = cseRaw[(j + 1) % cseRaw.length], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1))); if (Math.hypot(a[0] + vx * t - x, a[1] + vz * t - z) < 40 / S) return false; } return cseRaw.length > 0; };
    const groundAt = (x, z) => { const fx = x / CELL, fz = z / CELL, ix = Math.max(0, Math.min(254, Math.floor(fx))), iz = Math.max(0, Math.min(254, Math.floor(fz))), u = fx - ix, v = fz - iz, h = (a, b) => hgt[b * 256 + a]; return (h(ix, iz) * (1 - u) + h(ix + 1, iz) * u) * (1 - v) + (h(ix, iz + 1) * (1 - u) + h(ix + 1, iz + 1) * u) * v; };
    const supps = []; for (let i = 0; i + 22 <= dat.length; i += 22) if (names[dat[i]] === 'SUPP') supps.push([dv.getInt32(i + 1, true), dv.getInt32(i + 9, true)]);   // caballetes de los puentes de agua
    const banners = []; let startCP = null, bldN = 0; for (let i = 0; i + 22 <= dat.length; i += 22) if (names[dat[i]] === 'CHECKP' && (dat[i + 19] & 0x7f) === 0) { startCP = [dv.getInt32(i + 1, true), dv.getInt32(i + 9, true)]; break; }
    let iceC = null, nobj = 0, tGrey = -1, decalN = 0; const checkpoints = [], props = [], posts = [], lamps = [], signs = [];
    for (let i = 0; i + 22 <= dat.length; i += 22) if (/POST|S_LIGHT/.test(names[dat[i]] || '')) posts.push([dv.getInt32(i + 1, true), dv.getInt32(i + 5, true), dv.getInt32(i + 9, true), /S_LIGHT/.test(names[dat[i]])]);
    // objetos que flotan sobre el terreno (en el original casi no se notaba): se bajan al suelo, y lo que está encima (copas, tejados) baja con ellos.
    // No se tocan puentes, tubos, nubes ni lo que se apoya en otro objeto. Los carteles y vallas siguen la pendiente.
    // los NODE de Marte (cabezas de los tubos con público) son la torre sin su base: se pintan con la base (TOWER3), a su altura, con el pie hasta el suelo
    let tubosL = null, TORRES = []; const VTUBO = () => { if (!tubosL) { tubosL = []; for (let i = 0; i + 22 <= dat.length; i += 22) { const n = names[dat[i]] || '', q = [dv.getInt32(i + 1, true), dv.getInt32(i + 5, true), dv.getInt32(i + 9, true)]; if (/TUBE$/.test(n)) tubosL.push(q); else if (/TOWER[13]$|NODE$/.test(n)) TORRES.push([q[0], q[2]]); } } return tubosL; };
    const modelNameO = n => env === 'MOON' && n === 'NODE' && find('TOWER3.3DW') ? 'TOWER3' : n, getModelO = n => getModel(modelNameO(n));
    const KEEP_UP = /UFO|SAUCER|LUNAPOD|^NODE$|^[MV]?SIGN\d$|SIGNPOS|SATEL|CLOUD|SKY|BRIDG(?!END)|BRIJ|^BR_MID$|TUBE|ROOF|PLAT|PAGODA2|TORII|BIRD|BALLOON|BLIMP|AIRSHIP|ZEPP|PLANE|KITE|WIRE|CABLE|START|CHECKP|SUN$|STAR|RAINBOW|FX$/;
    const THIN = /FENCE|BILBORD|BILLB|BOARD|SIGN|BANNER|WALL|BARR|RAIL|HOARD/;
    const drop = new Map(), drape = new Set(), objB = [], pillarsAt = [], lift = new Map(), stackMoved = new Set();
    // en otros planetas (MOON1-3: Marte, Venus, Luna) las construcciones y señales flotan a propósito: no se bajan al suelo
    const offWorld = false;   // (antes en Marte, Venus y la Luna se dejaba todo flotando; ahora se asienta igual que en la Tierra: lo que vuela de verdad está muy alto o en KEEP_UP)
    // carteles y flechas que cuelgan de una pareja de globos (Alemania): se quedan a su altura, atados a ellos, sin postes
    const rampas = [], puestos = new Set(), GLOB = [], colgado = new Set(); for (let i = 0; i + 22 <= dat.length; i += 22) if (/^BALLOON2?$/.test(names[dat[i]] || '')) GLOB.push({ g: BRR.toGL(dv.getInt32(i + 1, true), dv.getInt32(i + 5, true), dv.getInt32(i + 9, true)), n: names[dat[i]] });
    if (GLOB.length) for (let i = 0; i + 22 <= dat.length; i += 22) { const n = names[dat[i]] || ''; if (!/^(BILBORD\d|DIR\d)$/.test(n)) continue; const q = BRR.toGL(dv.getInt32(i + 1, true), dv.getInt32(i + 5, true), dv.getInt32(i + 9, true)), m = getModel(n); if (!m) continue;
      const Vs = m.verts.filter(Boolean), a = dv.getUint16(i + 15, true) * 2 * Math.PI / 65536, W = x => [q[0] + Math.cos(a) * x / 64, q[2] + Math.sin(a) * x / 64], x0 = Math.min(...Vs.map(v => v[0])), x1 = Math.max(...Vs.map(v => v[0])), top = q[1] - Math.min(...Vs.map(v => v[1])) / 64, L = GLOB.filter(o => { const y = o.g[1] - q[1]; return y > 3 && y < 13 && Math.min(...[x0, x1].map(x => Math.hypot(W(x)[0] - o.g[0], W(x)[1] - o.g[2]))) < 2; });
      if (L.length < 2) continue; colgado.add(i); for (const o of L) { const e = [x0 + 6, x1 - 6].map(W).sort((p, r) => Math.hypot(p[0] - o.g[0], p[1] - o.g[2]) - Math.hypot(r[0] - o.g[0], r[1] - o.g[2]))[0]; o.fin = [e[0], top, e[1]]; } }
    if (!window.BRR_NOGROUND) {
      const B = objB;
      for (let i = 0; i + 22 <= dat.length; i += 22) {
        const name = names[dat[i]], cls = dat[i + 20]; if (!name || cls === 50 || colgado.has(i) || (env === 'WATER' && /^(PLAT|SUPP|STEPS|JETTY)/.test(name)) || (files.keepUp && files.keepUp.has(i / 22)) || ((cls === 3 || cls === 7 || cls === 8) && !(env === 'SNOW' && /^(STACK|ICEBRIJ)/.test(name))) || /TUNN/.test(name)) continue;   /* (los arcos de hielo sí: van con sus patas) */
        const m = getModelO(name); if (!m) continue; const Vs = m.verts.filter(Boolean); if (!Vs.length) continue;
        const ox = dv.getInt32(i + 1, true), oy = dv.getInt32(i + 5, true), oz = dv.getInt32(i + 9, true), k = 2 * Math.PI / 65536, Rm = BRR.rot(dv.getInt16(i + 13, true) * k, dv.getUint16(i + 15, true) * k, dv.getInt16(i + 17, true) * k);
        const G = Vs.map(v => BRR.toGL(ox + Rm[0][0] * v[0] + Rm[0][1] * v[1] + Rm[0][2] * v[2], oy + Rm[1][0] * v[0] + Rm[1][1] * v[1] + Rm[1][2] * v[2], oz + Rm[2][0] * v[0] + Rm[2][1] * v[1] + Rm[2][2] * v[2]));
        const lo = Math.min(...G.map(g => g[1])), hi = Math.max(...G.map(g => g[1])), xs = G.map(g => g[0]), zs = G.map(g => g[2]);
        const foot = G.filter(g => g[1] < lo + 0.3).map(g => g[1] - groundAt(g[0] / S, -g[2] / S));
        B.push({ i, name, lo, hi, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), minC: Math.min(...foot), maxC: Math.max(...foot), sup: null });
      }
      // circuitos de agua: las pasarelas y puentes bajos se suben para que quepa el aerodeslizador por debajo (la lancha ya cabía);
      // cada pasarela entera (tramos que se tocan) sube a la misma altura, con pilares más largos hasta el agua
      if (/^WATER/i.test(level) && !window.BRR_NOLIFT) { const BR = B.filter(o => /BRIDG|BRIJ|PLAT|WALKW/.test(o.name)), grp = BR.map((_, k) => k), fnd = k => grp[k] === k ? k : (grp[k] = fnd(grp[k]));
        for (let a = 0; a < BR.length; a++) for (let b = a + 1; b < BR.length; b++) { const A = BR[a], Q = BR[b]; if (A.x0 < Q.x1 + 0.4 && Q.x0 < A.x1 + 0.4 && A.z0 < Q.z1 + 0.4 && Q.z0 < A.z1 + 0.4) grp[fnd(a)] = fnd(b); }
        const need = new Map(); BR.forEach((o, k) => { const g = groundAt((o.x0 + o.x1) / 2 / S, -(o.z0 + o.z1) / 2 / S), c = o.lo - g, r = fnd(k); if (c > 0.6 && c < 3.4) need.set(r, Math.max(need.get(r) || 0, 3.4 - c)); });   /* el hueco más bajo de cada pasarela */
        BR.forEach((o, k) => { const L = need.get(fnd(k)); if (L > 0.05) lift.set(o.i, Math.min(3, L)); });   /* toda la pasarela sube lo mismo (conserva su forma; los pilares, más largos) */ }
      // ¿se apoya en otro objeto? (su parte de arriba está justo debajo y se solapan en planta)
      const over = (a, b) => a.x0 < b.x1 - 0.05 && b.x0 < a.x1 - 0.05 && a.z0 < b.z1 - 0.05 && b.z0 < a.z1 - 0.05;
      B.sort((a, b) => a.lo - b.lo);
      const BLDG = /OFFICE|BLOCK|BUILD|FLAT|HOUSE|HOTEL|TOWER|SHOP|STORE|ROOF/;   // pisos de edificio colocados encima de otro con un hueco (CITY1: oficinas en el aire): se apoyan en el de abajo
      for (const a of B) { let best = null, gap = 0; for (const b of B) { if (b === a || b.lo >= a.lo) continue; const tol = BLDG.test(a.name) && BLDG.test(b.name) ? 7 : 0.7; if (b.hi >= a.lo - tol && b.hi <= a.lo + 1.2 && over(a, b) && (!best || b.hi > best.hi)) best = b; } if (best && best.hi < a.lo - 0.7) gap = a.lo - best.hi; a.sup = best; a.gap = gap; }
      for (const a of B) {   // en orden de abajo arriba: lo de encima hereda la bajada de lo de abajo
        let d = 0;
        if (a.sup) d = (drop.get(a.sup.i) || 0) + (a.gap || 0);
        else if (!offWorld && !KEEP_UP.test(a.name) && a.maxC < -0.8 && a.minC > -9 && a.hi - a.lo < 14 && !/TUNN|HOLE|PIT|WATER|SEA|POOL|ROAD|TRACK|RAMP|JUMP/.test(a.name)) d = a.maxC + 0.25;   // enterrado (piedras, pinos, señales): se sube hasta asomar
        else if (!offWorld && !KEEP_UP.test(a.name) && a.minC > 0.12 && a.minC < 10) { d = a.minC + 0.06; if (THIN.test(a.name) || (Math.min(a.x1 - a.x0, a.z1 - a.z0) < 1.6 && Math.max(a.x1 - a.x0, a.z1 - a.z0) > 2.5 && a.hi - a.lo < 8)) drape.add(a.i); }
        if (env === 'SNOW' && /^(STACK|ICEBRIJ)/.test(a.name)) drape.delete(a.i);   /* (tampoco se pegan al suelo punto a punto: se aplastaban)
 */
        if (d && !(env === 'SNOW' && /^(STACK|ICEBRIJ)/.test(a.name) && !a.sup)) drop.set(a.i, d);
      }
      /* montañas de hielo hechas de piezas (dos patas curvas + el arco de arriba): es un puzle que en el original encaja tal cual; se mueve entero,
         como una sola pieza (nunca una pieza suelta), y solo baja si todas sus patas flotan (hasta que la más baja toca el suelo) */
      if (env === 'SNOW') { const ST = B.filter(o => /^(STACK|ICEBRIJ)/.test(o.name)), gi = ST.map((_, k) => k), fd = k => gi[k] === k ? k : (gi[k] = fd(gi[k]));
        const near = (a, b) => a.x0 < b.x1 + 1 && b.x0 < a.x1 + 1 && a.z0 < b.z1 + 1 && b.z0 < a.z1 + 1 && a.lo < b.hi + 1 && b.lo < a.hi + 1;
        for (let a = 0; a < ST.length; a++) for (let b = a + 1; b < ST.length; b++) if (near(ST[a], ST[b])) gi[fd(a)] = fd(b);
        const G = new Map(); ST.forEach((o, k) => { const r = fd(k); if (!G.has(r)) G.set(r, []); G.get(r).push(o); });
        for (const L of G.values()) { const lo = Math.min(...L.map(o => o.lo)), cx = (Math.min(...L.map(o => o.x0)) + Math.max(...L.map(o => o.x1))) / 2, cz = (Math.min(...L.map(o => o.z0)) + Math.max(...L.map(o => o.z1))) / 2;
          const d = L.length > 1 ? lo - groundAt(cx / S, -cz / S) : Math.max(0, Math.min(...L.map(o => o.minC)));   /* la base del arco a la altura del suelo bajo su hueco (por donde se pasa, como un túnel); puede meterse en la ladera de al lado */
          for (const o of L) { if (Math.abs(d) > 0.05) drop.set(o.i, d); else drop.delete(o.i); drape.delete(o.i); stackMoved.add(o.i); } } }
    }
    // vallas, anuncios, flechas y guardarraíles en fila: el dibujo sigue la cuesta sin escalones (hileras.js)
    let hil = null; if (MNu.obj && BRR.hileras && !files.brrCustom && !level.includes('~')) try { const T = []; for (let i = 0; i + 22 <= dat.length; i += 22) { const name = names[dat[i]]; if (!name || !BRR.hileras.de(name) || colgado.has(i)) continue; const m = getModelO(name); if (!m) continue; const Vs = m.verts.filter(Boolean), k = 2 * Math.PI / 65536, Q = BRR.rot(dv.getInt16(i + 13, true) * k, dv.getUint16(i + 15, true) * k, dv.getInt16(i + 17, true) * k), nomi = /^[MV]WALL$/.test(name) ? 256 : /^[MV]WALL_L$/.test(name) ? 362 : 0, v0 = nomi ? -nomi : Math.min(...Vs.map(v => v[0])), v1 = nomi || Math.max(...Vs.map(v => v[0])), yb = Math.max(...Vs.map(v => v[1]));
        const W = (x, z = 0) => BRR.toGL(dv.getInt32(i + 1, true) + Q[0][0] * x + Q[0][1] * yb + Q[0][2] * z, dv.getInt32(i + 5, true) + (drape.has(i) ? 0 : (drop.get(i) || 0) / S) + Q[1][0] * x + Q[1][1] * yb + Q[1][2] * z, dv.getInt32(i + 9, true) + Q[2][0] * x + Q[2][1] * yb + Q[2][2] * z), a = W(v0), b = W(v1), f = W((v0 + v1) / 2, -64), c = W((v0 + v1) / 2);
        T.push({ i, n: name, x0: v0 / 64, x1: v1 / 64, a: [a[0], a[2]], b: [b[0], b[2]], ya: a[1], yb: b[1], sigue: drape.has(i), lado: Math.sign(-(b[2] - a[2]) * (f[0] - c[0]) + (b[0] - a[0]) * (f[2] - c[2])) || 1 }); }
      hil = BRR.hileras(T, (x, z) => groundAt(x / S, -z / S), (x, z, y) => objB.some(o => /^BR_END/.test(o.name) && o.x0 < x + .3 && o.x1 > x - .3 && o.z0 < z + .3 && o.z1 > z - .3 && Math.abs(o.hi - (drop.get(o.i) || 0) - y) < 1.2)); } catch (e) { console.error(e); }
    const tunnelGrey = () => { if (tGrey < 0) { let best = 1e9; for (let c = 1; c < 256; c++) { const d = (pal[c * 3] - 38) ** 2 + (pal[c * 3 + 1] - 37) ** 2 + (pal[c * 3 + 2] - 36) ** 2;   /* suelo del túnel: asfalto oscuro */ if (d < best) { best = d; tGrey = c; } } } return tGrey; };
    for (let i = 0; i + 22 <= dat.length; i += 22) {
      const name = names[dat[i]]; if (!name) continue;
      if (name === 'CHECKP') {   // puerta de control: byte19 = número (+0x80 último), byte21 = índice del recorrido hacia el siguiente
        const ox = dv.getInt32(i + 1, true), oy = dv.getInt32(i + 5, true), oz = dv.getInt32(i + 9, true), a = dv.getUint16(i + 15, true) * 2 * Math.PI / 65536;
        checkpoints.push({ num: dat[i + 19] & 0x7f, last: !!(dat[i + 19] & 0x80), c: BRR.toGL(ox, oy, oz), ax: [Math.cos(a), 0, Math.sin(a)], az: [Math.sin(a), 0, -Math.cos(a)], hw: ((BRR.MAPAS || {})[level] || {}).anchoControl || 2048 * S });   // (Londres, Roma y París: más anchos, 48 m a cada lado; era fácil saltárselos al abrirse en una curva)
      }
      // byte 20 = clase del objeto: 0 sólido · 4 planta aplastable · 5 cono/señal derribable · 8 marcas de salida (se atraviesan)
      //          10 bandera · 40 baliza · 50 punto de control invisible · resto: sólido
      const cls = dat[i + 20];
      if (cls === 50) continue;
      if (BRR.newClouds && /^CLOUD/.test(name)) continue;   // nubes nuevas (en el cielo): fuera las planas del original
      let m = getModelO(name); if (!m) continue;
      if (C3 && name === 'BARRIER') { const x = dv.getInt32(i + 1, true) * S, z = -dv.getInt32(i + 9, true) * S; if (C3.corta(x, z)) { props.push({ name: 'CONE2', cls: 5, mv: null, o: [x, groundAt(x / S, -z / S), z], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r: .4 }); continue; } }   // las vallas que cortaban la calle tras las rampas: conos
      // el byte 19 del registro elige la versión del modelo en TODOS los objetos fijos: flechas a un lado u otro, tramos de puente con o sin pared, tiendas, árboles, ventanas…
      // (antes solo se usaba en vallas y señales: el resto salía siempre con la misma, con flechas al revés y edificios clónicos)
      if (!(cls === 10 || cls === 20 || cls === 40 || cls === 53 || cls === 252) && name !== 'START' && !/LIGHTS$/.test(name) && animBitsOf(modelNameO(name))) { const mv = getModelV(modelNameO(name), dat[i + 19]); if (mv && mv.faces.length) m = mv; }
      // paneles de curva y pancartas: en estos dos el bit va al revés que en el resto (los galones apuntaban en contra de la carrera; la pancarta 0 es la de START y las demás llevan el rótulo de los controles)
      const torreT = env === 'MOON' && /^V?(TOWER3|NODE)$/.test(name) && !files.brrCustom; if (torreT) { const mv = getModelV(modelNameO(name), dat[i + 19] ^ 32); if (mv && mv.faces.length) m = mv; }   /* torres de los tubos: también al revés (el mirador quedaba hacia el tubo, y la boca redonda con su cristal, donde encaja, al otro lado) */
      if (/^(CHEVRONS|START2?)$/.test(name) && !(files.brrCustom && name !== 'CHEVRONS')) { const mv = getModelV(modelNameO(name), dat[i + 19] ^ 1); if (mv && mv.faces.length) m = mv; }
      const ox = dv.getInt32(i + 1, true), oz = dv.getInt32(i + 9, true); let oy = dv.getInt32(i + 5, true);
      // decorado lejano que flota sobre el terreno (icebergs del ártico...): se apoya en el suelo
      if (env === 'SNOW' && /^(STACK|ICEBRIJ)/.test(name) && !stackMoved.has(i) && farFromCourse(ox, oz)) { const lift = -oy * S - groundAt(ox, oz); if (lift > 3) oy += lift / S; }   // icebergs del ártico
      const k = 2 * Math.PI / 65536, R = BRR.rot(dv.getInt16(i + 13, true) * k, dv.getUint16(i + 15, true) * k, dv.getInt16(i + 17, true) * k);
      if (/^RAMP/.test(name)) { const Vs = m.verts.filter(Boolean), e = f => Math.max(...Vs.map(f)) / 64, l = Math.hypot(R[0][2], R[2][2]) || 1; rampas.push({ n: name, c: BRR.toGL(ox, oy, oz), d: [R[0][2] / l, 0, -R[2][2] / l], w: e(v => Math.abs(v[0])), l: e(v => Math.abs(v[2])), h: e(v => -v[1]) }); }   /* rampas de salto: d = hacia dónde sube (para que los rivales las cojan) */
      const dGL = drop.get(i) || 0, dr = drape.has(i); if (dGL && !dr && !(dGL > 0 && /^ST_POST|^CHECKP/.test(name))) oy += dGL / S;   /* los postes de las pancartas no bajan enteros (se quedaban cortos y no llegaban al cartel): solo se alargan los pies hasta el suelo */
      if (lift.has(i)) oy -= lift.get(i) / S;   // pasarela subida (circuitos de agua)
      if (name === 'START') { const pm = getModel('ST_POSTS'), bm = m; if (pm) { const pTop = Math.min(...pm.verts.filter(Boolean).map(v => v[1])), bTop = Math.min(...bm.verts.filter(Boolean).map(v => v[1]));
        let best = null; for (const q of posts) { if (q[3]) continue; const d = Math.hypot(q[0] - ox, q[2] - oz); if (d > 300 && d < 2600 && (best === null || q[1] + pTop < best)) best = q[1] + pTop; }
        if (best !== null && oy + bTop - best > 64) oy = best - bTop; } }   // pancarta en el suelo con los postes altos (CITY3): sube hasta lo alto de los postes
      /* pancarta de salida entre dos semáforos: a ras de su techo, por encima de las luces (en casi todos los mapas iba a media altura y las tapaba) */
      if (/^START\d?$/.test(name) && MNu.obj && nuevos) { const sl = posts.filter(q => q[3] && Math.hypot(q[0] - ox, q[2] - oz) < 1500); if (sl.length > 1) oy = Math.min(oy, Math.min(...sl.map(q => q[1])) - 352); }
      if (name === 'START') banners.push({ c: BRR.toGL(ox, oy, oz), ax: [R[0][0], -R[1][0], -R[2][0]] });   // pancartas de salida/control (la salida lanzada de la contrarreloj pasa por la más cercana al control 0)
      if ((cls === 4 || cls === 5 || cls === 10 || SOFT.test(name) || /^ROADSIGN/.test(name)) && !(env === 'MOON' && /TOWER/.test(name) && animBitsOf(name))) {   // derribable: instancia aparte (la tele de Venus no: es fija y animada)
        props.push({ name, cls, mv: /^ROADSIGN/.test(name) ? 64 | dat[i + 19] : null, o: BRR.toGL(ox, oy, oz), R: [[R[0][0], -R[0][1], -R[0][2]], [-R[1][0], R[1][1], R[1][2]], [-R[2][0], R[2][1], R[2][2]]], r: Math.max(0.4, m.radius * S * 0.5) });
        continue;
      }
      const xf0 = v => BRR.toGL(ox + R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], oy + R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], oz + R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]);
      // carteles y vallas: cada punto sube o baja con el suelo que tiene debajo (siguen la pendiente)
      let xf = xf0; if (dr) { const lo0 = Math.min(...m.verts.filter(Boolean).map(v => xf0(v)[1])); xf = v => { const g = xf0(v); g[1] = g[1] - lo0 + groundAt(g[0] / S, -g[2] / S) - 0.06; return g; }; }
      // clases 3, 7 y 8: marcas pintadas en el suelo (líneas blancas, parrilla, salida): no chocan y se pegan al terreno
      const decal = cls === 3 || cls === 7 || cls === 8, solid = !(decal || cls === 40);
      let xfm = xf;
      // pancarta de salida/control: se estira o encoge para llegar justo a sus dos postes
      if (name === 'START' && !window.BRR_NOFIT) { const hm = Math.max(...m.verts.filter(Boolean).map(v => Math.abs(v[0]))); let xl = null, xr = null, zl = 0, zr = 0, lightL = false, lightR = false;
        const soloP = [-1, 1].every(e => posts.some(q => { if (q[3]) return false; const dx = q[0] - ox, dy = q[1] - oy, dz = q[2] - oz, lx = (R[0][0] * dx + R[1][0] * dy + R[2][0] * dz) * e; return lx > 300 && lx < 1300 && Math.abs(R[0][2] * dx + R[1][2] * dy + R[2][2] * dz) < 100; }));   // si tiene sus propios postes, va a ellos y no a las torres de los semáforos que haya cerca (España)
        for (const q of posts) { if (soloP && q[3]) continue; const dx = q[0] - ox, dy = q[1] - oy, dz = q[2] - oz, lx = R[0][0] * dx + R[1][0] * dy + R[2][0] * dz, lz = R[0][2] * dx + R[1][2] * dy + R[2][2] * dz;
          if (Math.abs(lz) > 300 || Math.abs(lx) < (files.brrCustom ? 100 : 300) || Math.abs(lx) > 2600) continue;
          if (lx < 0 && (xl === null || lx > xl)) { xl = lx; zl = lz; lightL = q[3]; } if (lx > 0 && (xr === null || lx < xr)) { xr = lx; zr = lz; lightR = q[3]; } }
        if (window.BRR_FITDBG) window.BRR_FITDBG.push({ xl, xr, hm, lightL, lightR, ox, oz, P: posts.map(q => { const dx = q[0] - ox, dy = q[1] - oy, dz = q[2] - oz; return [R[0][0] * dx + R[1][0] * dy + R[2][0] * dz | 0, R[0][2] * dx + R[1][2] * dy + R[2][2] * dz | 0, q[3]]; }).filter(q => Math.abs(q[1]) < 1500 && Math.abs(q[0]) < 5000) });
        if (xl !== null && xr !== null && hm > 0) { const cx = (xl + xr) / 2, zc = lightL && lightR ? (zl + zr) / 2 : 0, sx0 = ((xr - xl) / 2 - 4) / hm, own = files.brrCustom && sx0 < 1, sx = own ? sx0 : Math.max(1, sx0), yT = own ? Math.min(...m.verts.filter(Boolean).map(v => v[1])) : 0, sy = own ? Math.max(0.6, Math.min(1.2, sx0 * 2)) : 1;   /* entre semáforos: acaba en el centro de cada torre (antes se pasaba y asomaba por el otro lado) y en su misma línea (en Italia quedaba 4 m por delante) */ /* se estira hasta los postes, pero nunca se encoge (RIG3) */ /* en los circuitos propios sí se encoge: pistas estrechas (karts), la pancarta justa entre sus palos y colgada de arriba */ xfm = v => xf([cx + v[0] * sx, yT + (v[1] - yT) * sy, v[2] + zc]); } }
      if (decal) { const ys = m.verts.filter(Boolean).map(v => v[1]), flat = ys.length && Math.max(...ys) - Math.min(...ys) < 24;
        decalN++; const lift = 0.02;   // pegadas al suelo (antes flotaban hasta 25 cm); el orden de pintado del original va por capas de profundidad (decLay)
        const g0 = groundAt(ox, oz); if (flat && Math.abs(-oy * S - g0) < 2.5) xfm = v => { const g = xf(v), wx = ox + R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], wz = oz + R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2];
          const gy = groundAt(wx, wz); g[1] = (gy > g0 + 1.2 ? g0 + 0.3 : gy) + lift; return g; }; }   // si una esquina cae en una ladera no sube por ella (la meta a cuadros se inclinaba y tapaba el semáforo): se queda a ras y la colina la tapa
      // postes finos y altos (los de las pancartas de salida y control) que en el original quedan colgando: se alargan hasta el suelo
      if (!decal) { const Vs = m.verts.filter(Boolean), ex = a => Math.max(...Vs.map(v => Math.abs(v[a])));
        const ymax = Math.max(...Vs.map(v => v[1])), ymin = Math.min(...Vs.map(v => v[1]));
        const gateP = /CHECKP|ST_POST/.test(name);   // puertas de control con dos postes (CHOPPER1): los pies también bajan hasta el suelo
        if (Vs.length && ((ex(0) <= 20 && ex(2) <= 20) || gateP) && ymax - ymin >= 100) {
          const gap = -(oy + ymax) * S - groundAt(ox, oz);   // >0: el pie queda por encima del suelo (metros)
          if (gap > 0.05 && gap < (gateP ? 25 : 12)) { const base = xfm; xfm = v => { const g = base(v); if (v[1] >= ymax - 1) { const wx = ox + R[0][0] * v[0] + R[0][2] * v[2], wz = oz + R[2][0] * v[0] + R[2][2] * v[2]; g[1] = groundAt(wx, wz) - 0.1; } return g; }; } } }
      // otros planetas: nudos de tubos, plataformas, cabezas de puente y balizas colgando en el aire (les faltaba la base): sus pies bajan hasta el suelo
      if (env === 'MOON' && !decal && /NODE|PLAT|PLA3|BRIDGEN|BEACON|TOWER|POLE|SIGNPOS/.test(name)) {    const Vs = m.verts.filter(Boolean), ymax = Math.max(...Vs.map(v => v[1])), isPost = /SIGNPOS/.test(name), ymid = (ymax + Math.min(...Vs.map(v => v[1]))) / 2, wall = /BRIDGEN/.test(name); const base = xfm, gw = v => groundAt(ox + R[0][0] * v[0] + R[0][2] * v[2], oz + R[2][0] * v[0] + R[2][2] * v[2]), gMin = Math.min(...Vs.filter(v => v[1] >= ymax - 8).map(gw), ...(wall ? [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => groundAt(ox + a * 6 / S, oz + b * 6 / S))) : []));   /* cabezas de puente: hasta el fondo del hueco que tienen al lado (la pista) */   /* el pie llega al punto más bajo del suelo bajo él (en ladera quedaba un hueco por el lado de abajo) */   /* cabezas de puente (rombos): la mitad de abajo baja entera, como un muro hasta el suelo */
        const isNode = name === 'NODE', dN = isNode ? (base([0, ymax, 0])[1] - gMin + 0.1) : 0;   // NODE de Marte: la base entera baja al suelo y el cuello se alarga
        xfm = v => { const g = base(v); if (isNode) { if (v[1] >= ymax - 60 && dN > 0.3 && dN < 30) g[1] -= dN; return g; } if (v[1] >= ymax - (isPost ? 40 : 8) || (wall && v[1] > ymid + 2)) { if (g[1] - gMin > 0.3 && g[1] - gMin < 30) g[1] = gMin - 0.1; } return g; }; }
      // bloques de edificios que se solapan en las esquinas (CITY4): sus fachadas coincidían en el mismo plano y parpadeaban; cada uno se encoge un poquito distinto
      if (!decal && /^(BLOCK|BIGBUIL|OFFICE|BUILD)/.test(name)) { const d = (0.004 + 0.007 * (bldN++ % 4)) / S, base = xfm; xfm = v => base([v[0] - Math.sign(v[0]) * d, v[1], v[2] - Math.sign(v[2]) * d]); }
      let mm = m;
      if (name === 'START' && (files.brrCustom || ((BRR.MAPAS || {})[level] && !BRR.MAPAS[level].pancarta))) mm = { ...mm, faces: mm.faces.map(f => f.tex === 'START' && f.uv ? { ...f, uv: f.uv.map(q => [64 + q[0] * 0.5, q[1]]) } : f) };   // circuitos propios: solo el START con sus cuadros, sin las banderas de los lados (la mitad central del dibujo)
      if (env === 'MOON' && /POD/.test(name) && false) mm = { ...mm, faces: mm.faces.map(f => ({ ...f, two: true })) };   // base lunar: caras que faltaban vistas desde abajo
      if (env === 'SNOW' && /^(STACK|ICEBRIJ)/.test(name)) { if (iceC == null) { iceC = -1; const tm = findTM('GLACIER'); if (tm) { let r = 0, g = 0, b = 0; for (let k = 0; k < tm.length; k += 7) { const c = tm[k]; r += pal[c * 3]; g += pal[c * 3 + 1]; b += pal[c * 3 + 2]; } const n = Math.ceil(tm.length / 7); r /= n; g /= n; b /= n; let bd = 1e9;
          for (let c = 0; c < 256; c++) { if (BRR.isKey(pal, c)) continue; const d = (pal[c * 3] - r) ** 2 + (pal[c * 3 + 1] - g) ** 2 + (pal[c * 3 + 2] - b) ** 2; if (d < bd) { bd = d; iceC = c; } } } }
        /* montaña de hielo del arco (rocas + puente): todo del color del hielo (las caras de color salían moradas oscuras y parecía rota) */ mm = { ...mm, faces: mm.faces.map(f => ({ ...f, two: true, color: !f.tex && iceC >= 0 ? iceC : f.color })) }; }   // piezas de las montañas de hielo: de doble cara (por debajo se veían huecos invisibles)
      if (/ROOF|CANOP|AWN|SHELTER|TENT/.test(name)) { mm = { ...m, faces: m.faces.map(f => ({ ...f, two: true })) };
        // tejados a los que les falta la plancha (solo traen los cantos, como BAY_ROOF de Inglaterra): se cierra entre los dos cantos laterales
        const Vv = m.verts, side = m.faces.filter(f => !f.tex && f.idx.length === 4 && f.idx.every(k => Vv[k]) && f.idx.every(k => Vv[k][0] === Vv[f.idx[0]][0]));
        for (const a of side) { const xa = Vv[a.idx[0]][0]; if (xa <= 0) continue; const b = side.find(f => f.color === a.color && Vv[f.idx[0]][0] === -xa); if (!b) continue;
          const pa = a.idx.map(k => Vv[k]), find = q => b.idx.find(k => Vv[k][1] === q[1] && Vv[k][2] === q[2]); if (pa.some(q => find(q) == null)) continue;
          const el = k => Math.hypot(pa[k][1] - pa[(k + 1) % 4][1], pa[k][2] - pa[(k + 1) % 4][2]), e0 = el(0) + el(2) >= el(1) + el(3) ? 0 : 1, top = [e0, e0 + 1], bot = [e0 + 2, (e0 + 3) % 4];   // los dos cantos largos: arriba y abajo de la plancha
          const zs = pa.map(q => q[2]), zspan = Math.max(...zs) - Math.min(...zs), span = (f, ax) => { const v = f.idx.map(k => Vv[k][ax]); return Math.max(...v) - Math.min(...v); };
          const big = mm.faces.some(f => f.idx.length >= 3 && f.idx.every(k => Vv[k]) && span(f, 0) > xa && span(f, 2) > zspan * 0.5);
          if (big) continue;
          for (const pr of [top, bot]) { const i0 = a.idx[pr[0]], i1 = a.idx[pr[1]]; mm.faces.push({ color: a.color, idx: [i0, i1, find(Vv[i1]), find(Vv[i0])], two: true }); } } }   // tejados: de una sola cara en el original (desde arriba se veían transparentes)
      if (/BRIDG|BRIJ/.test(name) && !/TUNN/.test(name)) { let g = -1, best = 1e9; for (let c = 1; c < 256; c++) { const d = (pal[c * 3] - 46) ** 2 + (pal[c * 3 + 1] - 45) ** 2 + (pal[c * 3 + 2] - 44) ** 2; if (d < best) { best = d; g = c; } }   // puentes: el negro puro del tablero (se veía un agujero) pasa a asfalto oscuro
        mm = { ...mm, faces: mm.faces.map(f => !f.tex && f.color != null && pal[f.color * 3] + pal[f.color * 3 + 1] + pal[f.color * 3 + 2] < 6 ? { ...f, color: g } : f) }; }
      if (/TUNN/.test(name)) {   // túneles: el original los pintaba negros y tapados por la colina (sin z-buffer); aquí gris oscuro,
        // visibles desde dentro (doble cara) y sin asomar por encima de la colina
        mm = { ...m, faces: m.faces.map(f => f.tex ? f : { ...f, two: true, color: tunnelGrey() }) };
        xfm = v => { const g = xf(v), wx = ox + R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], wz = oz + R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2];
          g[1] = Math.min(g[1], groundAt(wx, wz) - 0.05); return g; };
      }
      if (window.BRR_OBJDBG && (!decal || name === 'START')) { const G = mm.verts.filter(Boolean).map(xfm), lo = Math.min(...G.map(g => g[1])), foot = G.filter(g => g[1] < lo + 0.3).map(g => g[1] - groundAt(g[0] / S, -g[2] / S));
        const xs = G.map(g => g[0]), zs = G.map(g => g[2]); window.BRR_OBJDBG.push({ gy: groundAt(ox, oz), lo, name, cls, x: ox, z: oz, minC: Math.min(...foot), maxC: Math.max(...foot), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs), h: Math.max(...G.map(g => g[1])) - lo }); }
      if (name === 'BSIGN' && /^CITY4/i.test(level)) signs.push(BRR.toGL(ox, oy, oz));   // el cartel de «The end of the world» (logro)
      if (/S_LIGHT|^[MV]LIGHTS$/.test(name)) {   // semáforo de salida: las bombillas se apagan (más oscuras) y se guardan para encenderlas con la cuenta atrás
        const kind = c => { const r = pal[c * 3], g = pal[c * 3 + 1], b = pal[c * 3 + 2]; if (r + g + b < 90) return null; if (r > g * 1.7 && r > b * 1.7) return 'r'; if (g > r * 1.3 && g > b * 1.3) return 'g'; if (r > b * 1.7 && g > b * 1.5) return 'y'; return null; };
        const dim = new Map(), dimOf = c => { if (dim.has(c)) return dim.get(c); let best = c, bd = 1e9; for (let d = 1; d < 256; d++) { const e = (pal[d * 3] - pal[c * 3] * 0.32) ** 2 + (pal[d * 3 + 1] - pal[c * 3 + 1] * 0.32) ** 2 + (pal[d * 3 + 2] - pal[c * 3 + 2] * 0.32) ** 2; if (e < bd) { bd = e; best = d; } } dim.set(c, best); return best; };
        const lens = mm.faces.filter(f => f.idx.length >= 6 && !f.tex), ys = [...new Set(lens.map(f => Math.round(f.idx.reduce((t, i) => t + mm.verts[i][1], 0) / f.idx.length)))].sort((a, b) => a - b);   // las lentes (caras de 6+ lados) por filas: arriba roja, luego ámbar, abajo verde
        const rowK = f => { if (f.idx.length < 6 || f.tex || ys.length !== 3) return null; const y = Math.round(f.idx.reduce((t, i) => t + mm.verts[i][1], 0) / f.idx.length); return ['r', 'y', 'g'][ys.indexOf(y)] || null; };
        /* en casi todos los mapas el semáforo es un dibujo de 3×3 luces pegado en una cara: se busca el centro de cada bombilla en la textura y se pasa a su sitio en la cara */
        for (const f of mm.faces) { if (!f.tex || !f.uv || f.idx.length !== 4) continue; const V = BRR.V, G = f.idx.map(i => xfm(mm.verts[i])), us = f.uv.map(q => q[0]), vs = f.uv.map(q => q[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), tm = findTM(f.tex); if (G.some(g => !g) || u1 - u0 < 9 || v1 - v0 < 9) continue;
          const at = (u, v) => { const i0 = f.uv.findIndex(q => q[0] === u0 && q[1] === v0), iu = f.uv.findIndex(q => q[0] === u1 && q[1] === v0), iv = f.uv.findIndex(q => q[0] === u0 && q[1] === v1); if (i0 < 0 || iu < 0 || iv < 0) return null; const a = (u - u0) / (u1 - u0), b = (v - v0) / (v1 - v0); return V.add(G[i0], V.add(V.mul(V.sub(G[iu], G[i0]), a), V.mul(V.sub(G[iv], G[i0]), b))); };
          const n = V.norm(V.cross(V.sub(G[1], G[0]), V.sub(G[2], G[0]))), cw = (u1 - u0) / 3, ch = (v1 - v0) / 3, rad = V.len(V.sub(G[0], G[1])) / 3 * 0.42;
          for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { let su = 0, sv = 0, c = 0; if (tm) for (let y = Math.ceil(v0 + r * ch); y < v0 + (r + 1) * ch; y++) for (let x = Math.ceil(u0 + q * cw); x < u0 + (q + 1) * cw; x++) if (kind(tm[y * 256 + x])) { su += x + 0.5; sv += y + 0.5; c++; }
            const P = c > 20 ? at(su / c, sv / c) : at(u0 + (q + 0.5) * cw, v0 + (r + 0.5) * ch); if (P) lamps.push({ p: P, n, k: 'ryg'[r], r: rad, d: 1, px: c }); } }
        mm = { ...mm, faces: mm.faces.map(f => { const k = rowK(f) || (ys.length !== 3 && !f.tex && f.color != null ? kind(f.color) : null); if (!k || f.idx.length < 3) return f;
          const G = f.idx.map(i => xfm(mm.verts[i])).filter(Boolean); if (G.length < 3) return f; const V = BRR.V, c = [0, 1, 2].map(a => G.reduce((s2, g) => s2 + g[a], 0) / G.length), n = V.norm(V.cross(V.sub(G[1], G[0]), V.sub(G[2], G[0])));
          const ext = Math.max(...G.map(g => V.len(V.sub(g, c)))); lamps.push({ p: c, n, k, r: Math.max(0.12, Math.min(0.5, ext)) }); return { ...f, color: dimOf(f.color) }; }) }; }
      // piezas animadas de los otros planetas (tele de Venus, público de los tubos): una malla por cada valor de su animación
      // piezas animadas de los otros planetas: tele de Venus, público y luces de los tubos (una malla por cada valor de su animación);
      // los semáforos de salida van con la cuenta atrás y los carteles se quedan fijos (antes cambiaban solos)
      let animK = -1; const bits = torreT ? 0 : env === 'MOON' || /^FLAG/.test(name) ? animBitsOf(name) : 0;   // (las banderas ondean con el viento en todos los circuitos)
      // variante de cada objeto (byte 19 del registro): el anuncio de cada valla publicitaria, la flecha de cada señal, el número de cada control…
      // (antes todas salían con la primera: los mismos dos anuncios en todo el circuito)
            const ANIMC = cls === 10 || cls === 20 || cls === 40 || cls === 252;   // clases animadas
      if (bits && /LIGHTS$/.test(name)) animK = -2;
      else if (bits && ANIMC && ANIMS.length) { animK = dat[i + 21]; const A = ANIMS[animK]; if (!A || !A.seq.some(v => v & bits)) animK = ANIMS.findIndex(a => (a.mask | bits) === a.mask && a.seq.some(v => v & bits)); }
      const vals = animK === -2 ? [0, 1, 2, 3, 4, 5, 6, 7] : animK >= 0 ? [...new Set(ANIMS[animK].seq)] : [];
      for (const v of vals) { const key = animK + ':' + v; let mv = getModelV(modelNameO(name), animK >= 0 ? (dat[i + 19] & ~ANIMS[animK].mask) | v : v); if (!mv) continue; if (!animMB.has(key)) { const nb = new BRR.MeshBuilder(pal); nb.hd = true; animMB.set(key, nb); } animMB.get(key).addModel(mv, xfm, findTM, null, 1); }
      if (vals.length) animK = Math.max(animK, -2); else if (animK !== -2) animK = -1;
      // esquinas de las pirámides: tapan la muesca que deja la diagonal del terreno en la arista. Cada vértice se apoya en la altura del terreno en su esquina de la casilla
      // (tal como venían, su cumbre era horizontal y asomaban como dientes por la arista)
      const pyr = v => { const g = xf0(v), i = Math.round(g[0] / (CELL * S)), j = Math.round(-g[2] / (CELL * S)); return [i * CELL * S, groundAt(i * CELL, j * CELL), -j * CELL * S]; }; if (name === 'PYRACORN') xfm = pyr;
      // esquinas de las pirámides de Egipto: son la otra mitad de una casilla del terreno; con los suelos nuevos se pintan como parte de él (sueltas, se les notaba el color y parecían flotar)
      if (name === 'PYRACORN' && MNu.suelo && nuevosS) { const g = mbT.group('COLOR#su'); if (!g.col) { g.col = []; g.uv = null; } g.nrm = g.nrm || []; for (const f of m.faces) { const P = f.idx.slice(0, 3).map(k => pyr(m.verts[k])), a = BRR.V.cross(BRR.V.sub(P[1], P[0]), BRR.V.sub(P[2], P[0])), Q = a[1] < 0 ? [P[0], P[2], P[1]] : P; for (const p of Q) { g.pos.push(p[0], p[1] + .012, p[2]); g.nrm.push(...vnorm(Math.round(p[0] / (CELL * S)), Math.round(-p[2] / (CELL * S)))); g.col.push(.7, .58, .4); g.lay.push(0); } }
        (mbAnimSolid || (mbAnimSolid = new BRR.MeshBuilder(pal))).addModel(m, pyr, findTM, (a, b, c) => col.add(a, b, c, name)); nobj++; continue; }
      // cajones de la parrilla: el dibujo original (32×10 píxeles estirados a 8 m) se veía borroso y dentado; los pinta main.js (pintaCajones), uno por coche, como líneas de verdad
      if (/^START\d?$/.test(name) && nuevos && MNu.obj) pancartas.push(m.verts.filter(Boolean).map(xf0));
      if (name === 'S_LINES' && nuevos && MNu.obj) { cajones++; nobj++; continue; }
      if (name === 'S_GRID' && nuevos && MNu.obj) { metas.push(m.verts.filter(Boolean).map(xf0)); nobj++; continue; }   // la meta se pinta entera al final
      // caballetes de los puentes de agua: solo chocan los dos postes (los tirantes en aspa cerraban el paso al aerodeslizador)
      if (solid && name === 'SUPP' && env === 'WATER') for (const sg of [-1, 1]) { const P = [[-.16, sg * .75 - .16], [.16, sg * .75 - .16], [.16, sg * .75 + .16], [-.16, sg * .75 + .16]], lo = P.map(([x, z]) => { const g = xfm([x, 0, z]); return [g[0], Math.min(g[1], groundAt(g[0] / S, -g[2] / S)) - .4, g[2]]; }), hi = P.map(([x, z]) => xfm([x, 1.4, z])); for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; col.add(lo[k], lo[q], hi[q], name); col.add(lo[k], hi[q], hi[k], name); } }
      // tubos con público de Marte y Venus: en las puntas libres se veía el cielo a través y no llegaban a tocar las torres. Se cierran por dentro y se alargan con un manguito que entra en la torre
      if (env === 'MOON' && /TUBE$/.test(name)) { const V = [], F = [], c = (r, g, b) => { let best = 1, bd = 1e9; for (let k = 1; k < 256; k++) { const e = (pal[k * 3] - r) ** 2 + (pal[k * 3 + 1] - g) ** 2 + (pal[k * 3 + 2] - b) ** 2; if (e < bd) { bd = e; best = k; } } return best; };
        const claro = m.faces.find(f => !f.tex && f.color != null && pal[f.color * 3 + 1] > 40 && f.idx.length === 4), dentro = m.faces.filter(f => !f.tex && f.color != null).sort((p, q) => Math.max(...[0, 1, 2].map(k => pal[q.color * 3 + k])) - Math.max(...[0, 1, 2].map(k => pal[p.color * 3 + k])))[0].color, sr = VTUBO(), P = [[0, -84], [45, -73], [73, -42], [84, 0], [73, 42], [45, 73], [0, 84], [-45, 73], [-73, 42], [-84, 0], [-73, -42], [-45, -73]].map(([z, y]) => [z * 1.03, y * 1.03]);
        for (const s2 of [-1, 1]) { const dx = R[0][0] * s2, dz = R[2][0] * s2; if (sr.some(q => Math.hypot(q[0] - (ox + dx * 512), q[2] - (oz + dz * 512)) < 80 && Math.abs(q[1] - oy) < 60)) continue;   /* sigue con otro tubo */
          const torre = TORRES.some(q => Math.hypot(q[0] - (ox + dx * 512), q[1] - (oz + dz * 512)) < 120), x0 = s2 * 246, x1 = s2 * (torre ? 254 : 268), base2 = V.length; for (const x of [x0, x1]) for (const [z, y] of P) V.push([x, y, z]); const n = P.length, t = [];
          for (let k = 0; k < n; k++) { const j = (k + 1) % n, my = (P[k][1] + P[j][1]) / 2; F.push({ idx: [base2 + k, base2 + j, base2 + n + j, base2 + n + k], color: my < -50 ? claro ? claro.color : dentro : my < 20 ? c(72, 72, 72) : c(44, 44, 44), two: true }); t.push(k); }
          F.push({ idx: t.map(k => base2 + k), color: dentro, two: true }, { idx: t.map(k => base2 + n + k), color: dentro, two: true }); }
        if (F.length) mb.addModel({ ...m, verts: V, faces: F }, xfm, findTM, null, 1); }
      const mE = nuevos && animK === -1 && /^BLOCK[123]$/.test(name) && getModelV(name, dat[i + 19] | 240) || mm, nv = nuevos && animK === -1 ? BRR.NAT.modelo(name, mE, pal, findTM, /TREE|PINE|PALM|ROCK|BLOCK|OFFICE|SHOP|BIGBLK/.test(name) ? semN.n++ % 3 + (/^BLOCK[123]$/.test(name) ? 3 * (dat[i + 19] >> 4 & 3) : 0) : colgado.has(i) ? 50 : 0) : null, rk = [name, ox, oy, oz, dv.getUint16(i + 15, true)].join(), repe = nv && BRR.NAT.EDIF && BRR.NAT.EDIF[name] && puestos.has(rk); puestos.add(rk);   /* CITY2: hay edificios repetidos hasta seis veces en el mismo sitio; con ventanas distintas en cada copia, parpadeaban */ if (nv && !repe) BRR.NAT.pon(mbN, nv, /^ROCK/.test(name) && Math.abs(-oy * S - groundAt(ox, oz)) < 6 ? v => { const g = xfm(v), b = -oy * S; g[1] = groundAt(g[0] / S, -g[2] / S) + (g[1] - b) - .12; return g; } /* piedras: se amoldan a la cuesta (en la ladera quedaban en el aire por un lado) */ : name === 'SUPP' ? v => { const g = xfm(v); if (v[1] >= -1) g[1] = Math.min(g[1], groundAt(g[0] / S, -g[2] / S)) - .4; return g; } : name === 'BRIDGEND' && env === 'MOON' && dGL ? v => { const g = xfm(v); if (v[1] < -150) g[1] += dGL; return g; } : hil && hil.get(i) || xfm, 1, findTM);   /* (los caballetes de los puentes llegan hasta el fondo) */ if (nuevos && !decal) ocupado.push([-0 + ox * S, -oz * S]);
      (animK !== -1 || (nv && name !== 'S_LIGHTS') || (nuevos && MNu.obj && !files.brrCustom && BRR.ARREGLOS && BRR.ARREGLOS[level] && BRR.ARREGLOS[level].oculta && BRR.ARREGLOS[level].oculta.test(name)) ? (mbAnimSolid || (mbAnimSolid = new BRR.MeshBuilder(pal))) : mb).addModel(mm, xfm, findTM, solid && !(name === 'SUPP' && env === 'WATER') ? (a, b, c) => { if (/BRIJ|BRIDG/.test(name)) { const V = BRR.V, u = V.sub(b, a), w = V.sub(c, a), n = V.norm(V.cross(u, w)), ny = Math.abs(n[1]), hs = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]); if (ny > 0.25 && ny < 0.85 && hs > 3) return; if (/^NEWBRIJ/.test(name) && Math.abs(n[0] * R[0][2] - n[1] * R[1][2] - n[2] * R[2][2]) > 0.7) return; }   /* sus tapas de las bocas (celosía pintada en una caja) tampoco son pared */ col.add(a, b, c, name); } : null,   /* puentes de celosía (RUF3): la cara inclinada de la boca (invisible) era una pared que no dejaba entrar */ decal ? 3 + (decalN % 8) * 2 : 1);
      nobj++;
      // puentes y pasarelas que flotan: pilares en las esquinas hasta el suelo o el agua (sin paredes: las lanchas pasan por debajo)
      if (solid && !decal && !offWorld && env !== 'MOON' && !(env === 'WATER' && /^PLAT/.test(name) && supps.some(q => Math.hypot(q[0] - ox, q[1] - oz) * S < 6.5)) && /BRIDG|BRIJ|PLAT|JETTY|PIER|WALKW/.test(name) && !/^VBRIDGE|^ICEBRIJ/.test(name)) {   /* (ICEBRIJ: arco de hielo apoyado en sus rocas, sin pilares) */   /* (VBRIDGE: pórtico por encima de la pista, no lleva pilares) */ const G = mm.verts.filter(Boolean).map(xfm), lo = Math.min(...G.map(g => g[1]));
        const xs = G.map(g => g[0]), zs = G.map(g => g[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        let cc = [0.35, 0.3, 0.26]; const f0 = mm.faces.find(f => !f.tex && f.color != null); if (f0) cc = [pal[f0.color * 3] / 255 * 0.8, pal[f0.color * 3 + 1] / 255 * 0.8, pal[f0.color * 3 + 2] / 255 * 0.8];
        const gC = mb.group('COLOR'), w = 0.22, inset = 0.35;
        for (const [px, pz] of [[x0 + inset, z0 + inset], [x1 - inset, z0 + inset], [x0 + inset, z1 - inset], [x1 - inset, z1 - inset]]) {
          const g = groundAt(px / S, -pz / S), top = Math.min(...G.filter(q => Math.abs(q[0] - px) < 1.2 && Math.abs(q[2] - pz) < 1.2).map(q => q[1]).concat([lo + 0.5]));
          if (top - g < 0.3 || top - g > 14) continue;
          if (top - g > 3.2 && courseDist(px / S, -pz / S) < 7) continue;   // puente por encima de la carretera (pórticos, pasarelas): sin pilares en mitad del paso
          // dos tramos de puente seguidos: un solo pilar en la junta (no dos juntos)
          if (pillarsAt.some(q => Math.abs(q[0] - px) < 1.8 && Math.abs(q[1] - pz) < 1.8)) continue; pillarsAt.push([px, pz]);
          // ya hay un poste o un pilar del original debajo de esa esquina: no se pone otro al lado
          if (objB.some(o => o.i !== i && !/BRIDG|BRIJ|PLAT|JETTY|PIER|WALKW/.test(o.name) && o.x0 < px + 2.2 && o.x1 > px - 2.2 && o.z0 < pz + 2.2 && o.z1 > pz - 2.2 && o.lo < g + 2 && o.hi > top - 0.4)) continue;   /* solo si ese poste llega de verdad a la pasarela (si no, flotaba) */
          const C = [[px - w, pz - w], [px + w, pz - w], [px + w, pz + w], [px - w, pz + w]];
          for (let k = 0; k < 4; k++) { const a2 = C[k], b2 = C[(k + 1) % 4], A = [a2[0], top, a2[1]], B = [b2[0], top, b2[1]], Cq = [b2[0], g - 0.3, b2[1]], D = [a2[0], g - 0.3, a2[1]];
            for (const t of [[A, B, Cq], [A, Cq, D]]) { col.add(t[0], t[1], t[2], name); for (const order of [[0, 1, 2], [0, 2, 1]]) for (const j of order) { gC.pos.push(...t[j]); gC.col.push(...cc); gC.lay.push(1); } } } } }
      // losas finas que quedan colgando sobre una pendiente (como las de las escaleras de Italia): se cierran con paredes hasta el suelo
      if (solid && !decal && !dGL) { const G = mm.verts.filter(Boolean).map(xfm), lo = Math.min(...G.map(g => g[1])), hi = Math.max(...G.map(g => g[1]));
        if (hi - lo < 0.6 && G.length >= 3) { const clear = G.map(g => g[1] - groundAt(g[0] / S, -g[2] / S)), mx = Math.max(...clear);
          if (mx > 0.8 && mx < 12 && Math.min(...clear) < 0.5) {
            // contorno en planta (envolvente convexa) y color medio de la losa
            const P = G.map(g => [g[0], g[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
            for (const q of P.concat(P.slice().reverse())) { while (H.length >= 2 && cr(H[H.length - 2], H[H.length - 1], q) <= 0) H.pop(); H.push(q); } H.pop();
            let cc = [0.6, 0.6, 0.6]; const f0 = mm.faces.find(f => !f.tex && f.color != null); if (f0) cc = [pal[f0.color * 3] / 255, pal[f0.color * 3 + 1] / 255, pal[f0.color * 3 + 2] / 255];
            else { const ft = mm.faces.find(f => f.tex && f.uv); const tm = ft && findTM(ft.tex); if (tm) { let r = 0, g = 0, b = 0, n = 0; for (let k = 0; k < tm.length; k += 37) { const c = tm[k]; if (!c) continue; r += pal[c * 3]; g += pal[c * 3 + 1]; b += pal[c * 3 + 2]; n++; } if (n) cc = [r / n / 255, g / n / 255, b / n / 255]; } }
            cc = cc.map(x => x * 0.82); const gC = mb.group('COLOR');
            for (let k = 0; k < H.length; k++) { const a2 = H[k], b2 = H[(k + 1) % H.length], ya = lo, ga = groundAt(a2[0] / S, -a2[1] / S) - 0.15, gb = groundAt(b2[0] / S, -b2[1] / S) - 0.15;
              if (ya - ga < 0.3 && ya - gb < 0.3) continue;
              const A = [a2[0], ya, a2[1]], B = [b2[0], ya, b2[1]], Cq = [b2[0], gb, b2[1]], D = [a2[0], ga, a2[1]];
              for (const t of [[A, B, Cq], [A, Cq, D]]) { col.add(t[0], t[1], t[2], name); for (const order of [[0, 1, 2], [0, 2, 1]]) for (const j of order) { gC.pos.push(...t[j]); gC.col.push(...cc); gC.lay.push(1); } } }
          } } }
    }
    // meta a cuadros nueva: un solo ajedrez seguido, sin huecos ni trozos amarillos (el original la hacía con piezas sueltas y casillas de relleno a la vista)
    /* San Francisco: la meta original eran casillas de 8 m (blancas y negras); aquí, asfalto liso y la misma franja que los demás */
    const gr = (script.match(/^grid\s+&([0-9A-Fa-f]+),\s*&([0-9A-Fa-f]+),\s*&([0-9A-Fa-f]+)/m) || []).slice(1).map(v => parseInt(v, 16)), W0 = CELL * S;
    if (level === 'CITY3' && metaSF) cajones = 6;
    /* línea de meta igual en todos los mapas: 4 filas de cuadros de 1,5 m bajo la pancarta, de poste a poste (antes, cuadros de 2 m y hasta 16 m de fondo; en San Francisco, de 8 m; en Italia no había) */
    const caja = L => [0, 2].map(k => L.flat().map(p => k ? -p[2] : p[0])).map(v => [Math.min(...v), Math.max(...v)]), medio = b => b.map(v => (v[0] + v[1]) / 2), g0 = gr.length ? [gr[0] * S, gr[1] * S] : null;
    const pan = g0 && pancartas.map(P => caja([P])).map(b => ({ b, d: Math.hypot(medio(b)[0] - g0[0], medio(b)[1] - g0[1]) })).filter(q => q.d < 60).sort((p, q) => p.d - q.d)[0];
    if (metas.length || pan && nuevos && MNu.obj && env !== 'WATER' && env !== 'MOON' && !/^CHOPPER/.test(level)) { const ejeX = Math.round((gr[2] || 0) / 16384) % 2 === 1, la = ejeX ? 1 : 0, av = 1 - la, Q = 1.5, franjas = [];   /* ejeX: se sale hacia ±x */
      for (const P of metas.map(P => ({ P, v: medio(caja([P]))[av] })).sort((p, q) => p.v - q.v)) { const u = franjas[franjas.length - 1]; if (u && P.v - u.v < 14) { u.L.push(P.P); u.v = P.v; } else franjas.push({ L: [P.P], v: P.v }); }   /* (en Italia hay tres franjas a lo largo de la recta) */
      for (const fr of franjas.length ? franjas : [null]) { const M0 = fr ? caja(fr.L) : pan.b, cerca = pan && Math.abs(medio(pan.b)[av] - medio(M0)[av]) < 15, lat = cerca ? [fr ? Math.max(M0[la][0], pan.b[la][0]) : pan.b[la][0], fr ? Math.min(M0[la][1], pan.b[la][1]) : pan.b[la][1]] : M0[la], cA = medio(M0)[av], nl = Math.max(2, Math.round((lat[1] - lat[0]) / Q)), l0 = (lat[0] + lat[1] - nl * Q) / 2, d0 = cA - 2 * Q, a0 = 0, a1 = ejeX ? 4 : nl, b0 = 0, b1 = ejeX ? nl : 4, ox0 = ejeX ? d0 : l0, oz0 = ejeX ? l0 : d0;
      let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, g = mbN.group('COLOR#meta'); g.uv = null; g.col = g.col || []; g.nrm = g.nrm || [];
      const h = (x, z) => { const fx = x / W0, fz = z / W0, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, a = hAt(ix, iz), b = hAt(ix + 1, iz), c = hAt(ix + 1, iz + 1), d = hAt(ix, iz + 1); return u >= v ? a + u * (b - a) + v * (c - b) : a + v * (d - a) + u * (c - d); };
      for (let a = a0; a < a1; a++) for (let b = b0; b < b1; b++) { const r = .93 + rn() * .1, cc = (a + b) & 1 ? [.80 * r, .80 * r, .78 * r] : [.045 * r, .045 * r, .05 * r], P = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]].map(([x, z]) => [ox0 + x * Q, h(ox0 + x * Q, oz0 + z * Q) + sube, -oz0 - z * Q]); if (Math.max(...P.map(p => p[1])) - Math.min(...P.map(p => p[1])) > .55) continue;   /* (por los taludes no sube) */ for (const j of [0, 1, 2, 0, 2, 3]) { g.pos.push(...P[j]); g.nrm.push(0, 1, 0); g.col.push(...cc); g.lay.push(1); } } } }
    col.finish();
    // cámaras de televisión del original (líneas fixcam x, altura sobre el suelo, z)
    const hx = t => { const m = t.trim().match(/^(-?)&?([0-9A-Fa-f]+)$/); if (!m) return NaN; return (m[1] ? -1 : 1) * parseInt(m[2], t.includes('&') ? 16 : 10); };
    const fixcams = [...script.matchAll(/^\s*fixcam\s+([^,;\n]+),([^,;\n]+),([^,;\s]+)/gm)].map(m => { const x = hx(m[1]), y = hx(m[2]), z = hx(m[3]);
      return isFinite(x + y + z) ? [x * S, groundAt(x, z) - y * S, -z * S] : null; }).filter(Boolean);
    const g = script.match(/^\s*grid\s+&([0-9A-Fa-f]+),\s*&([0-9A-Fa-f]+),\s*&([0-9A-Fa-f]+)/m);   // solo líneas activas (RIG1 tiene otra comentada)
    const gx = parseInt(g[1], 16), gz = parseInt(g[2], 16), ga = parseInt(g[3], 16) * 2 * Math.PI / 65536;

    // recorrido (MAP.CSE): registros de 16 bytes, i32 x, i32 z, 4×i16
    // registro: i32 x, i32 z, i16 ángulo (1024 = 360°), i16 velocidad orientativa, i16 a, i16 b
    // (a y b = límites laterales de la pista desde el punto, hacia la izquierda de la marcha)
    const cse = find(mapn + '.CSE'), raw = [], course = [], courseW = [], courseV = [];
    if (cse) { const cv = new DataView(cse.buffer, cse.byteOffset, cse.byteLength);
      for (let i = 0; i + 16 <= cse.length; i += 16) raw.push([cv.getInt32(i, true), cv.getInt32(i + 4, true), cv.getInt16(i + 10, true), cv.getInt16(i + 12, true), cv.getInt16(i + 14, true)]); }
    raw.forEach((r, k) => {
      const nx = raw[(k + 1) % raw.length], hx = nx[0] - r[0], hz = nx[1] - r[1], l = Math.hypot(hx, hz) || 1, Lx = -hz / l, Lz = hx / l, off = (r[3] + r[4]) / 2;
      course.push([(r[0] + Lx * off) * S, 0, -(r[1] + Lz * off) * S]); courseW.push(Math.max(400, Math.abs(r[3] - r[4])) * S); courseV.push(r[2]);
    });
    /* señales con las variantes 1 y 3 (en el original son flechas; con su número salía el panel de cuadros y rayas): flecha hacia donde gira la pista */
    if (course.length > 6) for (const q of props) { if (!/^ROADSIGN/.test(q.name) || (q.mv !== (64 | 1) && q.mv !== (64 | 3))) continue;
      let bi = 0, bd = 1e18; course.forEach((c, k) => { const d = (c[0] - q.o[0]) ** 2 + (c[2] - q.o[2]) ** 2; if (d < bd) { bd = d; bi = k; } });
      const n = course.length, P = k => course[(k + n) % n], t = (a, b) => { const x = P(b)[0] - P(a)[0], z = P(b)[2] - P(a)[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
      const t1 = t(bi - 1, bi + 1), t2 = t(bi + 2, bi + 4), cr = t1[0] * t2[1] - t1[1] * t2[0];
      q.mv = 64 | (cr > 0 ? 14 : 13); }   /* (flecha curva, como en el original) */
    // parrilla de salida: x, z, ángulo, 2 vectores, y luego tríos (lateral, atrás, ?) por plaza
    const gridSlots = [];
    { const L = script.split(/\r?\n/), gi = L.findIndex(l => /^grid\b/.test(l)); let txt = '';
      if (gi >= 0) { txt = L[gi].slice(4).replace(/;.*/, ''); for (let j = gi + 1; j < L.length && /^(\s|;|$)/.test(L[j]); j++) txt += ' ' + L[j].replace(/;.*/, ''); }
      if (txt) { const nums = txt.split(/[\s,]+/).filter(t => /^-?&?[0-9A-Fa-f]+$/.test(t)).map(t => { const neg = t[0] === '-'; t = t.replace('-', ''); const v = t[0] === '&' ? parseInt(t.slice(1), 16) : parseInt(t, 10); return neg ? -v : v; });
        for (let i = 9; i + 2 < nums.length; i += 3) gridSlots.push([nums[i], nums[i + 1], nums[i + 2]]); } }
    const lapsM = script.match(/^\s*laps\s+(\d+)/m), nitM = script.match(/^\s*nitros\s+(\d+)/m);
    // dirección del sol: script "light giro, elevación" (65536 = 360°, elevación negativa = hacia arriba)
    function sunDir() {
      const m = script.match(/^light\s+(-?&?[0-9A-Fa-f]+)\s*,\s*(-?&?[0-9A-Fa-f]+)/m);
      const num = t => { const neg = t[0] === '-'; t = t.replace('-', ''); const v = t[0] === '&' ? parseInt(t.slice(1), 16) : parseInt(t, 10); return neg ? -v : v; };
      let a = 0x3000, e = 0x1800; if (m) { a = num(m[1]); e = Math.abs(num(m[2])); }
      const A = a / 65536 * 2 * Math.PI, Ev = Math.max(0.42, Math.min(1.2, e / 65536 * 2 * Math.PI));
      return [Math.sin(A) * Math.cos(Ev), Math.sin(Ev), -Math.cos(A) * Math.cos(Ev)];
    }
    // «horizobj forma, giro, elevación, …»: objetos pintados en el cielo (la Tierra vista desde la Luna)
    let horizon = null; { const hm = script.match(/^\s*horizobj\s+(\w+)\s+(-?&?[0-9A-Fa-f]+)\s*,\s*(-?&?[0-9A-Fa-f]+)\s*,\s*(\d+)/m);
      if (hm) { const num = t => { const neg = t[0] === '-'; t = t.replace('-', ''); const v = t[0] === '&' ? parseInt(t.slice(1), 16) : parseInt(t, 10); return neg ? -v : v; }, hmod = getModel(hm[1].toUpperCase());
        if (hmod && hmod.sprites && hmod.sprites.length) { const sp = hmod.sprites[0], A = num(hm[2]) / 65536 * 2 * Math.PI, Ev = -num(hm[3]) / 65536 * 2 * Math.PI, dir = [Math.sin(A) * Math.cos(Ev), Math.sin(Ev), -Math.cos(A) * Math.cos(Ev)], D = 600, r = D * sp.w / (+hm[4] || 900) * 0.8;
          const up0 = [0, 1, 0], rt = BRR.V.norm(BRR.V.cross(dir, up0)), up = BRR.V.cross(rt, dir), c = dir.map(x => x * D), P = (a, b) => [c[0] + rt[0] * a + up[0] * b, c[1] + rt[1] * a + up[1] * b, c[2] + rt[2] * a + up[2] * b];
          const hb = new BRR.MeshBuilder(pal); hb.hd = true; const q = [P(-r, r), P(r, r), P(r, -r), P(-r, -r)];
          if (level === 'DIRT1') {   // Japón: en vez del sprite pixelado (sol marrón con nubes a tiras), un sol rojo redondo y liso, más bajo, junto al horizonte
            const E2 = 5 * Math.PI / 180, d2 = [Math.sin(A) * Math.cos(E2), Math.sin(E2), -Math.cos(A) * Math.cos(E2)], r2 = r * 0.75, rt2 = BRR.V.norm(BRR.V.cross(d2, up0)), up2 = BRR.V.cross(rt2, d2), c2 = d2.map(x => x * D);
            const g = hb.group('COLOR'), N = 64, pt = (a, k) => [c2[0] + (rt2[0] * Math.cos(a) + up2[0] * Math.sin(a)) * r2 * k, c2[1] + (rt2[1] * Math.cos(a) + up2[1] * Math.sin(a)) * r2 * k, c2[2] + (rt2[2] * Math.cos(a) + up2[2] * Math.sin(a)) * r2 * k];
            const C0 = [1.65, 0.62, 0.34], C1 = [1.5, 0.3, 0.17];   /* (se dibuja con brillo ×0,6) */
            for (let i = 0; i < N; i++) { const a0 = i / N * 2 * Math.PI, a1 = (i + 1) / N * 2 * Math.PI;
              for (const [v, cc] of [[c2, C0], [pt(a0, 1), C1], [pt(a1, 1), C1], [c2, C0], [pt(a1, 1), C1], [pt(a0, 1), C1]]) { g.pos.push(...v); g.col.push(...cc); g.lay.push(1); } }
            horizon = hb; }
          else { hb.addModel({ verts: q, faces: [{ tex: sp.tex, uv: sp.uv, idx: [0, 1, 2, 3], two: true }] }, v => v, findTM, null, 1); horizon = hb; } } } }
    const lvl = {
      name: level, lamps, signs, banners, palAnim: palA, fixcams, env, pal, mesh: mb, meshN: nuevos ? mbN : null, terrainMesh: mbT, collider: col, sun: sunDir(), hgt, sky: SKY_GRAD[level] ? SKY_GRAD[level][0].map(x => x / 255) : (SKY_LV[level] || SKY[env] || SKY.CITY), skyGrad: SKY_GRAD[level] || null, nobj, horizon, anims: ANIMS, animMeshes: [...animMB].map(([k, b]) => ({ a: +k.split(':')[0], v: +k.split(':')[1], mb: MNu.obj && nuevos && !(/MOON/.test(env)) ? BRR.NAT.aclara(b) : b })),
      checkpoints, props, cajones, sube, course, courseW, courseV, gridSlots, laps: lapsM ? +lapsM[1] : 3, nitros: nitM ? +nitM[1] : 3, startPos: [gx * S, 0, -gz * S],
      getModelV, start: { x: gx * S, z: -gz * S, yaw: -ga, a16: parseInt(g[3], 16) }, find, getModel, srcs, script, rampas, objRaw: () => { const o = []; for (let i = 0; i + 22 <= dat.length; i += 22) { const m = getModel(names[dat[i]]), Vs = m ? m.verts.filter(Boolean) : []; o.push({ n: names[dat[i]], cls: dat[i + 20], b19: dat[i + 19], b21: dat[i + 21], raw: [...dat.slice(i, i + 22)], x: dv.getInt32(i + 1, true) * S, y: -dv.getInt32(i + 5, true) * S, z: -dv.getInt32(i + 9, true) * S, g: groundAt(dv.getInt32(i + 1, true), dv.getInt32(i + 9, true)), ymin: Vs.length ? -Math.max(...Vs.map(v => v[1])) * S : 0, ymax: Vs.length ? -Math.min(...Vs.map(v => v[1])) * S : 0 }); } return o; },   // (depuración)
      size: 256 * CELL * S,
    };
    // altura del terreno (coincide con la triangulación del render) y normal
    const CS = CELL * S;
    const LILAC = { type: 'asfalto', col: [.5, .5, .5] };
    lvl.surface = function (x, z) {
      const ix = Math.floor(x / CS), iz = Math.floor(-z / CS); if (ix < 0 || iz < 0 || ix > 255 || iz > 255) return { type: 'asfalto', col: [.5, .5, .5] };
      const code = C[iz * 256 + ix], tile = T[512 + code];
      if (tile < tileSurf.length) { const q = tileSurf[tile]; if (q.type === 'agua' && env !== 'WATER' && Math.hypot(x - lvl.start.x, z - lvl.start.z) < 45) return { ...q, type: 'asfalto' }; return q; }   /* la bandera de cuadros de la salida no es agua (CITY2 salpicaba) */
      const c = T[code]; const rgb = [pal[c * 3] / 255, pal[c * 3 + 1] / 255, pal[c * 3 + 2] / 255];
      // casillas de color lila bajo las marcas pintadas (línea de meta, parrilla): suelo neutro, sin polvo rosa
      if (env !== 'MOON' && rgb[0] > rgb[1] * 1.35 + 0.04 && rgb[2] > rgb[1] * 1.35 + 0.04) return LILAC;
      const ty = classify(...rgb); return { type: ty === 'agua' && env !== 'WATER' && Math.hypot(x - lvl.start.x, z - lvl.start.z) < 45 ? 'asfalto' : ty, col: rgb };
    };
    // circuitos de agua: el río son las baldosas que hay bajo los controles (y las que comparten sus colores)
    if (env === 'WATER' && checkpoints.length) {
      const under = new Map(), freq = new Map(), tileAt = (x, z) => { const ix = Math.floor(x / CS), iz = Math.floor(-z / CS); return ix < 0 || iz < 0 || ix > 255 || iz > 255 ? -1 : T[512 + C[iz * 256 + ix]]; };
      checkpoints.forEach((g, gi) => { for (let a = -10; a <= 10; a += 2) { const t = tileAt(g.c[0] + g.ax[0] * a, g.c[2] + g.ax[2] * a); if (t >= 0 && t < tileSurf.length) { if (!under.has(t)) under.set(t, new Set()); under.get(t).add(gi); } } });
      for (let i = 0; i < 65536; i++) { const t = T[512 + C[i]]; freq.set(t, (freq.get(t) || 0) + 1); }
      const water = new Set([...under].filter(([t, gs]) => gs.size >= 2 && (freq.get(t) || 0) < 65536 * 0.35).map(([t]) => t));
      const wp = new Float32Array(256), bp = new Float32Array(256); let wn = 0, bn = 0;
      for (const t of water) { for (let c = 0; c < 256; c++) wp[c] += tileSurf[t].hist[c]; wn++; }
      for (const [t] of [...freq].filter(([t]) => !water.has(t) && t < tileSurf.length).sort((a, b) => b[1] - a[1]).slice(0, 3)) { for (let c = 0; c < 256; c++) bp[c] += tileSurf[t].hist[c]; bn++; }
      if (wn && bn) tileSurf.forEach((q, t) => { if (water.has(t)) return; let f = 0; for (let c = 0; c < 256; c++) if (q.hist[c] && wp[c] / wn > bp[c] / bn) f += q.hist[c]; if (f / 256 > 0.45) water.add(t); });
      for (const t of water) tileSurf[t] = { ...tileSurf[t], type: 'agua', grass: false };
    }
    // agua con efecto (olas y reflejos) ajustada a la orilla: colores de la paleta que son agua (los de la baldosa de agua principal y no los del suelo
    // de alrededor); cada píxel de agua se marca en el atlas (alfa 254) y las baldosas con algo de agua llevan capa -1: el sombreado solo ondula esos píxeles
    const WATERC = new Set();
    if (env !== 'MOON') {
      const freq = new Map(); for (let i = 0; i < 65536; i++) { const t = T[512 + C[i]]; freq.set(t, (freq.get(t) || 0) + 1); }
      let main = []; if (env === 'WATER') main = tileSurf.filter(q => q.type === 'agua').map(q => q.tile);
      else { let best = -1, bf = 30; for (const [t, f] of freq) if (t < tileSurf.length && tileSurf[t].wet >= 150 && f > bf) { bf = f; best = t; } if (best >= 0) main = [best]; }   /* la baldosa de agua más usada del mapa */
      if (main.length) { const wp = new Float32Array(256), bp = new Float32Array(256); let bn = 0; const ms = new Set(main);
        for (const t of main) for (let c = 0; c < 256; c++) wp[c] += tileSurf[t].hist[c] / main.length;
        for (const [t] of [...freq].filter(([t]) => !ms.has(t) && t < tileSurf.length && tileSurf[t].wet < 150).sort((a, b) => b[1] - a[1]).slice(0, 3)) { for (let c = 0; c < 256; c++) bp[c] += tileSurf[t].hist[c]; bn++; }
        for (let c = 0; c < 256; c++) if (wp[c] >= 2 && wp[c] > (bn ? bp[c] / bn : 0) * 1.5 && !(pal[c * 3] > pal[c * 3 + 2] + 20 && pal[c * 3] >= pal[c * 3 + 1])) WATERC.add(c); }   /* (los tonos cálidos —arena, tierra— nunca son agua: China ondulaba la arena) */
    }
    for (const q of tileSurf) { let n = 0; for (const c of WATERC) n += q.hist[c]; q.wfx = n >= 16; }
    // en las baldosas con agua, también los tonos azules de la orilla (agua poco profunda, espuma azulada) ondulan
    const wlike = new Uint8Array(256); for (let c = 0; c < 256; c++) { const r = pal[c * 3], g = pal[c * 3 + 1], b = pal[c * 3 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); wlike[c] = env !== 'MOON' && b > r * 1.2 && b > g * 0.9 && mx > 40 && (mx - mn) / mx > 0.3 ? 1 : 0; }
    if (WATERC.size) for (let t = 0; t < pages.length * 48; t++) { if (!tileSurf[t] || !tileSurf[t].wfx) continue;
      const pg = pages[t / 48 | 0], lt = t % 48, sx = (lt % 8) * 32, sy = (lt / 8 | 0) * 32, cx = (t % 16) * 48, cy = (t / 16 | 0) * 48;
      for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const c = pg[(sy + Math.min(31, Math.max(0, y - 8))) * 256 + sx + Math.min(31, Math.max(0, x - 8))], o = ((cy + y) * AW + cx + x) * 4;
        if ((WATERC.has(c) || wlike[c]) && atlas[o + 3] === 255) atlas[o + 3] = 254; } }
    // texturas suavizadas: el suelo se escala ×2 con Scale2x (redondea los dientes de sierra de los bordes del césped y la arena)
    if (BRR.texHD && BRR.texUp) { const up = BRR.texUp(atlas, AW, AH); mbT.textures.set('TERRENO', { w: up.w, h: up.h, data: up.data, terrain: true }); }
    else mbT.textures.set('TERRENO', { w: AW, h: AH, data: atlas, terrain: true });
    // suelos nuevos (suelos.js): solo en los mapas del juego original
    if ((MNu.suelo || MNu.arbol || MNu.amb) && BRR.hazSuelo && !files.brrCustom && !level.includes('~')) { const mv = /Android|iPhone|iPad/i.test(navigator.userAgent); lvl.suelo = BRR.hazSuelo(level, { pages, T, C, atlas, AW, pal, asph: ASPH, lite: mv || (BRR.maxTex || 8192) < 4096 }); if (lvl.suelo && MNu.suelo) mbT.textures.get('TERRENO').suelo = lvl.suelo;
      if (lvl.suelo && nuevos && BRR.siembra) { for (const p of props) ocupado.push([p.o[0], p.o[2]]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of cseRaw) { x0 = Math.min(x0, q[0] * S); x1 = Math.max(x1, q[0] * S); z0 = Math.min(z0, -q[1] * S); z1 = Math.max(z1, -q[1] * S); } if (!cseRaw.length) { x0 = lvl.start.x - 400; x1 = lvl.start.x + 400; z0 = lvl.start.z - 400; z1 = lvl.start.z + 400; } const M = 260;
        // el centro de la pista de verdad (los puntos del recorrido del original van por un borde) y metros que faltan hasta su orilla
        const LC = course.flatMap((q, i) => { const r = course[(i + 1) % course.length]; return [0, .25, .5, .75].map(t => [q[0] + (r[0] - q[0]) * t, q[2] + (r[2] - q[2]) * t]); });
        const distPista = (x, z) => { let m = 1e9; for (let i = 0; i < course.length; i++) { const a = course[i], b = course[(i + 1) % course.length], vx = b[0] - a[0], vz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[2]) * vz) / (vx * vx + vz * vz || 1))); m = Math.min(m, Math.hypot(a[0] + vx * t - x, a[2] + vz * t - z) - (courseW[i] + (courseW[(i + 1) % course.length] - courseW[i]) * t) / 2); } return m; };
        try { col.t = Array.from(col.T); BRR.siembra(level, lvl._siembra = { molinos: lvl.molinos = [], suelo: lvl.suelo, mb: mbN, pal, getModel, findTM, ocupado, lite: mv, zona: { x0: Math.max(10, x0 - M), x1: Math.min(2030, x1 + M), z0: Math.max(-2030, z0 - M), z1: Math.min(-10, z1 + M) }, linea: LC, dist: distPista, alto: (x, z) => groundAt(x / S, -z / S), choque: (a, b, c) => col.add(a, b, c, 'ARBOL') }); } catch (e) { console.error(e); } if (col.t) col.finish(); } }
    { const L = find('ROADSIGN.TM'), cero = (x0, y0, x1, y1) => { let c = 0, t = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { t++; if (!L[y * 256 + x]) c++; } return c / t; };
      if (L && L.length >= 49152 && cero(104, 168, 191, 191) < .1 && course.length > 3) { const D = []; course.forEach((a, i) => { const b = course[(i + 1) % course.length], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 5)); for (let j = 0; j < k; j++) D.push([a[0] + (b[0] - a[0]) * j / k, a[2] + (b[2] - a[2]) * j / k]); });
        const dibujo = [cero(0, 0, 99, 95) < .1, cero(100, 0, 199, 95) < .1], N = D.length; for (const p of props) if (p.name === 'ROADSIGN' && p.mv != null) { const v = p.mv & 15; if (v > 5 || (v === 4 && dibujo[1]) || (v === 5 && dibujo[0])) continue;   // los carteles con dibujo propio y las flechas sueltas se quedan
          let bi = 0, bd = 1e9; D.forEach((q, i) => { const e = Math.hypot(q[0] - p.o[0], q[1] - p.o[2]); if (e < bd) { bd = e; bi = i; } }); const h = k => { const a = D[(bi + k + N * 9) % N], b = D[(bi + k + 3 + N * 9) % N]; return Math.atan2(b[0] - a[0], a[1] - b[1]); }; let t = h(14) - h(-3); t = Math.atan2(Math.sin(t), Math.cos(t));
          p.mv = v === 1 || (v !== 2 && t >= 0) ? 256 : 512; } } }
    if (nuevos && GLOB.length) try { const K = BRR.NAT.taller(); for (const { g, n, fin } of GLOB) { const h = n === 'BALLOON2' ? 1.9 : 2.35; K.tubo([[g[0], g[1] - h + .1, g[2]], fin || [g[0], g[1] - h * 1.9, g[2]]], .035, 5, [.12, .11, .10], null); if (fin) K.bola(fin, [.09, .09, .09], 6, 4, [.5, .5, .52]); } BRR.NAT.pon(mbN, K, v => [v[0] / 64, -v[1] / 64, -v[2] / 64]); } catch (e) { console.error(e); }
    const AR = nuevos && !files.brrCustom && MNu.obj && (BRR.ARREGLOS || {})[level]; if (AR && AR.monta) try { const K = BRR.NAT.taller(); if (!col.t) col.t = Array.from(col.T); AR.monta({ K, alto: (x, z) => groundAt(x / S, -z / S), choque: (a, b, c) => col.add(a, b, c, 'BRIDGE') }); BRR.NAT.pon(mbN, K, v => [v[0] / 64, -v[1] / 64, -v[2] / 64]); col.finish(); } catch (e) { console.error(e); }
    if (C3) try { const F = [], k = names.indexOf('LAMPOST'); for (let i = 0; i + 22 <= dat.length; i += 22) if (dat[i] === k) F.push([dv.getInt32(i + 1, true) * S, -dv.getInt32(i + 9, true) * S]); if (!col.t) col.t = Array.from(col.T);
      C3.monta({ mb: nuevos ? mbN : mb, alto: (x, z) => groundAt(x / S, -z / S), choque: (a, b, c) => col.add(a, b, c, 'RAMP'), asfalto: (x, z) => lvl.surface(x, z).type === 'asfalto', farolas: F }); col.finish();
      for (const r of C3.rampas) { const x = (r.x0 + r.x1) / 2; rampas.push({ n: 'RAMP', c: [x, groundAt(x / S, -r.z / S), r.z], d: [Math.sign(r.x1 - r.x0), 0, 0], w: 7.5, l: Math.abs(r.x1 - r.x0) / 2, h: 3.1 }); }   // los rivales también las cogen
    } catch (e) { console.error(e); }
    { const NM = BRR.MAPAS && BRR.MAPAS[level]; if (NM && NM.monta) try { if (!col.t) col.t = Array.from(col.T); NM.monta({ lvl, mb: nuevos ? mbN : mb, choque: (a, b, c, t) => col.add(a, b, c, t || 'CASA') }); col.finish(); } catch (e) { console.error(e); } }   /* decorado propio de los mapas nuevos (brasil.js…) */
    { const g = mbT.groups.get('TERRENO'); if (g && g.tiles) for (let i = 0; i < g.tiles.length; i++) { const t = tileSurf[g.tiles[i]]; if (t && t.wfx) g.lay[i] = -1; } }
    lvl.hole = (x, z) => { const ix = Math.floor(x / CS), iz = Math.floor(-z / CS); return ix >= 0 && iz >= 0 && ix < 256 && iz < 256 && isHole(iz * 256 + ix); };
    lvl.tunnel = (x, z) => { const ix = Math.floor(x / CS), iz = Math.floor(-z / CS); return ix >= 0 && iz >= 0 && ix < 256 && iz < 256 && tunnel[iz * 256 + ix] === 1; };
    lvl.terrain = function (x, z, nrm) {
      const fx = x / CS, fz = -z / CS, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
      const h = (a, b) => hgt[(b & 255) * 256 + (a & 255)];
      const h0 = h(ix, iz), h1 = h(ix + 1, iz), h2 = h(ix + 1, iz + 1), h3 = h(ix, iz + 1);
      let y, du, dv;
      if (u >= v) { du = h1 - h0; dv = h2 - h1; y = h0 + u * du + v * dv; }
      else { dv = h3 - h0; du = h2 - h3; y = h0 + v * dv + u * du; }
      if (nrm) { const gx = du / CS, gz = -dv / CS, l = Math.hypot(gx, 1, gz); nrm[0] = -gx / l; nrm[1] = 1 / l; nrm[2] = -gz / l; }
      return y;
    };
    return lvl;
  };
})();
