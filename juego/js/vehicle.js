// Vehículo: carga desde .VHC y física con ruedas de rayo + suspensión
"use strict";
(function () {
  const BRR = window.BRR, S = BRR.S;
  // ---------- vectores ----------
  const V = BRR.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    madd: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  };
  const Q = BRR.Q = {
    fromYaw: y => [0, Math.sin(y / 2), 0, Math.cos(y / 2)],
    mat: q => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; },
    integrate: (q, w, dt) => { const [x, y, z, s] = q, h = dt / 2;
      const r = [x + h * (w[0] * s + w[1] * z - w[2] * y), y + h * (w[1] * s + w[2] * x - w[0] * z), z + h * (w[2] * s + w[0] * y - w[1] * x), s - h * (w[0] * x + w[1] * y + w[2] * z)];
      const l = Math.hypot(...r); return r.map(c => c / l); },
  };
  const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
  const mtv = (M, v) => [M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2], M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2], M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2]];
  BRR.mv = mv; BRR.mtv = mtv;

  // ---------- consultas al mundo ----------
  const tmpList = [];
  function rayTri(o, d, T, i) {
    const a = i * 9;
    const e1 = [T[a + 3] - T[a], T[a + 4] - T[a + 1], T[a + 5] - T[a + 2]], e2 = [T[a + 6] - T[a], T[a + 7] - T[a + 1], T[a + 8] - T[a + 2]];
    const p = V.cross(d, e2), det = V.dot(e1, p); if (Math.abs(det) < 1e-9) return -1;
    const inv = 1 / det, s = [o[0] - T[a], o[1] - T[a + 1], o[2] - T[a + 2]], u = V.dot(s, p) * inv; if (u < 0 || u > 1) return -1;
    const q = V.cross(s, e1), v = V.dot(d, q) * inv; if (v < 0 || u + v > 1) return -1;
    return V.dot(e2, q) * inv;
  }
  function triNormal(T, i) { const a = i * 9; return V.norm(V.cross([T[a + 3] - T[a], T[a + 4] - T[a + 1], T[a + 5] - T[a + 2]], [T[a + 6] - T[a], T[a + 7] - T[a + 1], T[a + 8] - T[a + 2]])); }
  // rayo contra terreno + objetos; devuelve {t, n, surf}
  BRR.raycast = function (lvl, o, d, maxT, skip) {
    let best = null; const n = [0, 1, 0];
    const f = t => o[1] + d[1] * t - lvl.terrain(o[0] + d[0] * t, o[2] + d[2] * t);
    // dentro de un túnel (por debajo del terreno) o sobre la boca del túnel, el terreno no cuenta
    const noTer = lvl.tunnel && lvl.tunnel(o[0], o[2]) && (f(0) < -0.4 || lvl.hole(o[0] + d[0] * maxT, o[2] + d[2] * maxT) || lvl.hole(o[0], o[2]));
    if (noTer) { }
    else if (f(0) <= 0) { lvl.terrain(o[0], o[2], n); best = { t: 0, n: n.slice(), surf: 0 }; }
    else if (f(maxT) < 0) {
      let lo = 0, hi = maxT; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
      lvl.terrain(o[0] + d[0] * hi, o[2] + d[2] * hi, n); best = { t: hi, n: n.slice(), surf: 0 };
    }
    const C = lvl.collider, e = V.madd(o, d, maxT);
    C.query(Math.min(o[0], e[0]), Math.min(o[2], e[2]), Math.max(o[0], e[0]), Math.max(o[2], e[2]), tmpList);
    for (const i of tmpList) {
      if (skip && skip(C.tags[i])) continue;
      const t = rayTri(o, d, C.T, i);
      if (t >= 0 && t <= maxT && (!best || t < best.t)) { let nn = triNormal(C.T, i); if (V.dot(nn, d) > 0) nn = V.mul(nn, -1); best = { t, n: nn, surf: 1, tag: C.tags[i] }; }
    }
    return best;
  };
  function closestOnTri(p, T, i) {   // Ericson, Real-Time Collision Detection
    const j = i * 9, a = [T[j], T[j + 1], T[j + 2]], b = [T[j + 3], T[j + 4], T[j + 5]], c = [T[j + 6], T[j + 7], T[j + 8]];
    const ab = V.sub(b, a), ac = V.sub(c, a), ap = V.sub(p, a), d1 = V.dot(ab, ap), d2 = V.dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return a;
    const bp = V.sub(p, b), d3 = V.dot(ab, bp), d4 = V.dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return V.madd(a, ab, d1 / (d1 - d3));
    const cp = V.sub(p, c), d5 = V.dot(ab, cp), d6 = V.dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return V.madd(a, ac, d2 / (d2 - d6));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return V.madd(b, V.sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
    const den = 1 / (va + vb + vc); return V.add(a, V.add(V.mul(ab, vb * den), V.mul(ac, vc * den)));
  }
  // contactos de una esfera con el mundo
  BRR.sphereContacts = function (lvl, s, r, out, skip) {
    out.length = 0; const n = [0, 1, 0];
    const h = lvl.terrain(s[0], s[2], n), dist = (s[1] - h) * n[1];
    const inTun = lvl.tunnel && lvl.tunnel(s[0], s[2]) && (s[1] < h - 0.4 || lvl.hole(s[0], s[2]));
    if (dist < r && !inTun) { const pc = V.madd(s, n, -dist);
      // ladera muy empinada justo al lado (borde de un barranco, RUF3 a la salida del puente): el plano de la ladera se prolonga
      // por encima del borde y daba un muro invisible; si el punto de contacto queda en el aire, no hay contacto
      if (!(s[1] - h > r && lvl.terrain(pc[0], pc[2]) < pc[1] - 0.15)) out.push({ n: n.slice(), depth: r - dist, p: pc }); }
    const C = lvl.collider; C.query(s[0] - r, s[2] - r, s[0] + r, s[2] + r, tmpList);
    for (const i of tmpList) {
      if (skip && skip(C.tags[i])) continue;
      const cp = closestOnTri(s, C.T, i), dv = V.sub(s, cp), dl = V.len(dv);
      if (dl < r && dl > 1e-6) out.push({ n: V.mul(dv, 1 / dl), depth: r - dl, p: cp });
    }
    return out;
  };

  // obstáculos finos que los rivales pueden "saltar" cuando siguen el recorrido original
  BRR.THIN = tag => /BARRIER|FENCE|LAMPOST|^DIR\d|CHEVRON|TYRES|SLATS|ST_POSTS|HUGPOSTS|SUPP|JOIN|S_LIGHTS/.test(tag || '');
  // ---------- carga del vehículo ----------
  const num = s => { s = s.trim(); const neg = s.startsWith('-'); if (neg) s = s.slice(1); const v = s.startsWith('&') ? parseInt(s.slice(1), 16) : parseInt(s, 10); return neg ? -v : v; };
  BRR.VEHICLES = ['JEEP', 'ATV', 'MINI', 'CABMINI', 'BEETLE', 'CABBET', 'MONS', 'TRUCK', 'JCB', 'CAT', 'PLOUGH', 'SNOWCAT', 'BUGGY', 'JETCAR', 'UFO', 'INFLATE', 'HOVCAR', 'HELI', 'COPTER'];
  // Luces de freno: los modelos del original traen las caras de los pilotos encendidos como geometría condicional
  // (orden 9 con la variable 2 + bloque 7), que el juego solo pinta al frenar. Si el modelo no las tiene, no hay luces.
  function buildBrake(body, findTM, pal) {
    const faces = [...body.faces.filter(f => f.els === 2), ...body.faces.filter(f => f.alt && f.alt.cond === 2).map(f => ({ tex: f.tex, uv: f.uv, idx: f.idx }))];
    if (!faces.length) return null;
    const mb = new BRR.MeshBuilder(pal); mb.condOnly = true;
    mb.addModel({ ...body, faces }, v => BRR.toGL(v[0], v[1], v[2]), findTM, null, 3);
    return mb;
  }
  // pintura propia: la gama de 16 tonos del color principal de los modelos (el del equipo) pasa a ser la del color elegido
  BRR.paintPal = function (P, models, rgb, onlyRamp) {
    if (!rgb) return P; const lum = c => 0.3 * P[c * 3] + 0.59 * P[c * 3 + 1] + 0.11 * P[c * 3 + 2] + 1;
    const sat = c => { const r = P[c * 3], g = P[c * 3 + 1], b = P[c * 3 + 2], mx = Math.max(r, g, b); return mx > 60 ? (mx - Math.min(r, g, b)) / mx : 0; };
    let base = onlyRamp;
    if (base == null) { const cnt = new Map(); for (const m of models) for (const f of m.faces) if (!f.tex && f.color != null && f.cond == null && !(f.color >= 96 && f.color <= 111) && f.color < 224) cnt.set(f.color, (cnt.get(f.color) || 0) + f.idx.length);
      const c0 = [...cnt].sort((a, b) => b[1] * (sat(b[0]) > 0.3 ? 6 : 1) - a[1] * (sat(a[0]) > 0.3 ? 6 : 1))[0]; if (!c0) return P; base = c0[0] & ~15; }
    let ref = base; for (let c = base; c < base + 16; c++) if (sat(c) > sat(ref) || (sat(c) === sat(ref) && lum(c) > lum(ref))) ref = c;
    const out = new Uint8Array(P), l0 = lum(ref), [R0, G0, B0] = rgb;
    for (let c = base; c < base + 16; c++) { const k = lum(c) / l0; out[c * 3] = Math.min(255, R0 * k); out[c * 3 + 1] = Math.min(255, G0 * k); out[c * 3 + 2] = Math.min(255, B0 * k); }
    out.paintRamp = base; return out;
  };
  BRR.loadVehicle = async function (files, name, lvl, team = 1, extra = {}) {
    const A = await files.archive(name + '.VHC');
    const txtName = [...A.keys()].find(k => k.endsWith('.TXT'));
    const txt = BRR.text(A.get(txtName)).replace(/;[^\n]*/g, '');
    const lines = txt.split(/\r?\n/);
    const vi = lines.findIndex(l => /^vehicle\s/.test(l)), vname = lines[vi].trim().split(/\s+/)[1].toUpperCase();
    const block = []; for (let i = vi + 1; i < lines.length && !/^vehicle\s/.test(lines[i]); i++) block.push(lines[i]);
    const shapes = block.filter(l => /^\s*wheelsh\s/.test(l)).map(l => l.trim().split(/\s+/)[1].toUpperCase());
    const wheels = [], deco = []; let nitroPos = null, headPos = null; const dmgFx = {};
    for (const l of block) {
      const m = l.match(/^\s*wheel\s+(.*)$/); if (!m) continue;
      const f = m[1].split(',').map(num); if (f.length < 8) continue;
      if (f[0] === 0x87 && !nitroPos) nitroPos = [f[2], f[3], f[4]];   // escape del nitro
      if (f[0] >= 0x8A && f[0] <= 0x8D) dmgFx[{ 0x8A: 80, 0x8B: 90, 0x8C: 95, 0x8D: 100 }[f[0]]] = BRR.toGL(f[2], f[3], f[4]);   // daños: humo al 80/90/95 % y explosión al 100 %
      if (f[0] === 0xFF && (f[1] & 0x40) && !headPos) headPos = [f[2], f[3], f[4]];   // cabeza del piloto
      // piezas decorativas: hélices (129), rotores (131), timones (128) y orugas (&FF con forma < &40)
      if ((f[0] === 128 || f[0] === 129 || f[0] === 131 || f[0] === 0xFF) && !(f[1] & 0x60))
        deco.push({ spin: f[0] === 129 || f[0] === 131 ? (f[0] === 131 ? 40 : 25) : 0, shape: f[1] & 0x1f, follow: !!(f[1] & 0x80), pos: [f[2], f[3], f[4]], rot: [f[5], f[6], f[7]] });
      if (f[0] >= 0x80 || f[0] === 0xFF) continue;
      wheels.push({ flags: f[0], shape: f[1] & 0x1f, pos: [f[2], f[3], f[4]], rot: [f[5], f[6], f[7]] }); // unidades del mundo
    }
    const all = txt;   // parámetros de manejo
    const table = key => {
      const m = all.match(new RegExp('hnd gear ' + key + '\\s+(\\d+)\\s*,?([\\s\\S]*?)(?=\\n\\s*hnd|$)'));
      if (!m) return null; const nums = m[2].split(/[\s,]+/).filter(Boolean).map(num), rows = [];
      for (let i = 0; i + 4 < nums.length && rows.length < +m[1]; i += 5) rows.push([nums[i], nums[i + 1], nums[i + 2], nums[i + 3], nums[i + 4]]);
      return rows;
    };
    const intM = block.join('\n').match(/internal\s+([-&\w]+)\s*,\s*([-&\w]+)\s*,\s*([-&\w]+)/);
    const steerM = all.match(/hnd steering\s+\d+\s*,\s*([^,\s]+)\s*,\s*([^,\s]+)\s*,\s*([^,\s]+)\s*,\s*([^,\s]+)/);
    const engM = all.match(/hnd fx engine\s+\d+\s*,\s*\w+\s+vhc\s+(\w+)/i);
    const find = n => A.get(n) || lvl.find(n);
    const parseM = n => { const b = find(n.toUpperCase() + '.3DW'); return b ? BRR.parse3DW(b) : null; };
    let body = parseM(vname + team) || parseM(name + team) || parseM(vname + '1') || parseM(name + '1');
    if (!body) throw new Error('No encuentro el modelo de ' + name);
    if (BRR.roundCars) try { body = creaseSub(body); } catch (e) { console.warn(e); }   // más polígonos conservando aristas y esquinas (solo se suavizan las zonas ya curvas)
    const findTM = n => find(n + '.TM');
    // pintura propia (color RGB): la gama de 16 tonos del color del equipo se cambia por la del color elegido, con las mismas luces y sombras
    let pal = lvl.pal;
    // la gama del color del equipo es la 32 + 16·equipo (la que cambia entre JEEP1, JEEP2…): si el modelo la usa, se pinta esa (si no, la más llamativa)
    if (extra.paint) { const tb = 32 + 16 * team, uses = body.faces.some(f => !f.tex && f.color >= tb && f.color < tb + 16);
      pal = BRR.paintPal(lvl.pal, [body], extra.paint, uses ? tb : undefined); if (pal !== lvl.pal) body.paint = extra.paint.slice(); }
    // cristales: el original usa colores del final de la paleta (238…) que cambian en cada circuito (lila, morado, magenta): se dejan como cristal tintado
    // con tintado del garaje, también los cristales azul cielo (colores 99-106 de la paleta: Escarabajo, Mini…) pasan a un color de cristal propio
    if (extra.glass) for (const f of body.faces) if (!f.tex && f.color >= 99 && f.color <= 106 && f.cond == null) f.color = 230;
    { const glass = new Set(); for (const f of body.faces) if (!f.tex && f.color >= 224 && f.cond == null) glass.add(f.color);
      if (glass.size) { if (pal === lvl.pal) pal = new Uint8Array(lvl.pal); const gl3 = extra.glass || [70, 92, 122]; for (const c of glass) { pal[c * 3] = gl3[0]; pal[c * 3 + 1] = gl3[1]; pal[c * 3 + 2] = gl3[2]; } } }   // extra.glass: tintado del garaje
    const mb = new BRR.MeshBuilder(pal);
    mb.addModel(body, v => BRR.toGL(v[0], v[1], v[2]), findTM);
    // hojas de textura que llevan el hueco del logo de este equipo (JDSH, MDSH, TRDH...): las que usa alguna cara dentro del hueco
    const slotX = 136 + ((team - 1) % 3) * 40, slotY = 112 + (((team - 1) / 3) | 0) * 40, slotTex = new Set();
    for (const f of body.faces) if (f.tex && f.uv && f.uv.length) { const us = f.uv.map(q => q[0]), vs = f.uv.map(q => q[1]);
      if (Math.min(...us) >= slotX - 1 && Math.max(...us) <= slotX + 41 && Math.min(...vs) >= slotY - 1 && Math.max(...vs) <= slotY + 41) slotTex.add(f.tex); }
    // logotipo de la escudería: las hojas xDSH.TM tienen 6 huecos de 40×40 (uno por equipo, en x 136/176/216, y 112/152);
    // como hacía el original con el logo elegido, se pinta el logo (o una imagen propia) en el hueco del equipo
    // logo en alta resolución (imagen propia): una calcomanía aparte encima de las caras que usan el hueco del logo
    if (extra.logoHi) { const ox = 136 + ((team - 1) % 3) * 40, oy = 112 + (((team - 1) / 3) | 0) * 40, g = mb.group('tex:LOGOHI'), V0 = body.verts.map(v => v ? BRR.toGL(v[0], v[1], v[2]) : null);
      for (const f of body.faces) { if (!f.tex || !slotTex.has(f.tex) || f.cond != null || !f.uv || f.uv.length !== f.idx.length) continue;
        const us = f.uv.map(q => q[0]), vs = f.uv.map(q => q[1]); if (Math.min(...us) < ox - 1 || Math.max(...us) > ox + 41 || Math.min(...vs) < oy - 1 || Math.max(...vs) > oy + 41) continue;
        const P = f.idx.map(i => V0[i]); if (P.some(v => !v)) continue;
        const e1 = V.sub(P[1], P[0]), e2 = V.sub(P[2], P[0]); let n = V.norm(V.cross(e1, e2)); { const b0 = body.boxes[0] || [0, 0, 0]; if (V.dot(n, V.sub(P[0], BRR.toGL(b0[0], b0[1], b0[2]))) < 0) n = V.mul(n, -1); }
        const Q = P.map(p => V.madd(p, n, 0.008));
        for (let k = 1; k < Q.length - 1; k++) for (const order of [[0, k + 1, k], [0, k, k + 1]]) for (const j of order) { g.pos.push(...Q[j]); g.uv.push(Math.min(1, Math.max(0, (f.uv[j][0] - ox) / 40)), Math.min(1, Math.max(0, (f.uv[j][1] - oy) / 40))); g.lay.push(4); } }
      mb.textures.set('LOGOHI', { w: extra.logoHi.w, h: extra.logoHi.h, data: extra.logoHi.data, smooth: true }); }
    if (extra.logo) for (const [tn, rgba] of mb.textures) { if (!rgba || !slotTex.has(tn)) continue;
      const ox = 136 + ((team - 1) % 3) * 40, oy = 112 + (((team - 1) / 3) | 0) * 40, L = extra.logo;
      // lo transparente del logo toma el color de la carrocería (el color de cara más abundante del modelo), sin recuadro
      let bgC = null; { const area = new Map();   /* (el fondo se toma del color ya pintado de la paleta final: antes, con color propio, usaba el color elegido sin su sombreado y no casaba con la carrocería) */ for (const f of body.faces) { if (f.tex || f.cond != null || f.idx.length < 3) continue; const P = f.idx.map(i => body.verts[i]); if (P.some(v => !v)) continue;
          let a = 0; for (let k = 1; k < P.length - 1; k++) { const e1 = [P[k][0] - P[0][0], P[k][1] - P[0][1], P[k][2] - P[0][2]], e2 = [P[k + 1][0] - P[0][0], P[k + 1][1] - P[0][1], P[k + 1][2] - P[0][2]]; a += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2; }
          area.set(f.color, (area.get(f.color) || 0) + a); }
        const sat = c => { const r = pal[c * 3], g = pal[c * 3 + 1], b = pal[c * 3 + 2], mx = Math.max(r, g, b); return mx > 80 ? (mx - Math.min(r, g, b)) / mx : 0; };
        const c = [...area].sort((x, y) => (y[1] * (sat(y[0]) > 0.35 ? 6 : 1)) - (x[1] * (sat(x[0]) > 0.35 ? 6 : 1)))[0]; bgC = c ? [pal[c[0] * 3], pal[c[0] * 3 + 1], pal[c[0] * 3 + 2]] : null; }
      const bg = bgC || [rgba[((oy + 1) * 256 + ox + 1) * 4], rgba[((oy + 1) * 256 + ox + 1) * 4 + 1], rgba[((oy + 1) * 256 + ox + 1) * 4 + 2]];
      for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const k = ((oy + y) * 256 + ox + x) * 4, j = (y * 40 + x) * 4, a = L[j + 3] / 255;
        for (let c = 0; c < 3; c++) rgba[k + c] = Math.round(L[j + c] * a + bg[c] * (1 - a)); rgba[k + 3] = 255; } }
    /* el logo del equipo tal como queda en la hoja de texturas (40×40): para ponérselo a los coches nuevos, que no tienen hueco de logo */
    let teamLogo = null; for (const [tn, rgba] of mb.textures) { if (!rgba || !slotTex.has(tn) || rgba.length < 256 * 192 * 4) continue; const L = new Uint8Array(40 * 40 * 4); let sum = 0, sq = 0;
      for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { for (let c = 0; c < 4; c++) L[(y * 40 + x) * 4 + c] = rgba[((slotY + y) * 256 + slotX + x) * 4 + c]; const v = L[(y * 40 + x) * 4] + L[(y * 40 + x) * 4 + 1] + L[(y * 40 + x) * 4 + 2]; sum += v; sq += v * v; }
      if (sq / 1600 - (sum / 1600) ** 2 > 400) { teamLogo = L; break; } }   /* (solo si de verdad hay un dibujo: algunos vehículos tienen el hueco liso) */
    const shapeCache = new Map(); const wheelMeshes = []; const wheelRad = [];
    for (const w of wheels) {
      const sh = shapes[w.shape]; let m = null;
      if (sh) { if (!shapeCache.has(sh)) shapeCache.set(sh, BRR.roundCars ? roundWheel(parseM(sh)) : parseM(sh)); m = shapeCache.get(sh); }
      let rad = 0.4;
      if (m) {
        rad = Math.max(...m.verts.filter(Boolean).map(v => Math.hypot(v[0], v[1]))) * S;
        const k = 2 * Math.PI / 65536, R = BRR.rot(w.rot[0] * k, w.rot[1] * k, w.rot[2] * k);
        const wm = new BRR.MeshBuilder(pal); wm.addModel(m, v => BRR.toGL(...mv(R, v)), findTM); wheelMeshes.push(wm);
      } else wheelMeshes.push(null);
      wheelRad.push(rad);
    }
    // ruedas cuya forma no está en la lista (las del lado derecho del buggy lunar): la rueda del otro lado, en espejo
    wheels.forEach((w, i) => { if (wheelMeshes[i]) return;
      let j = wheels.findIndex((o, k) => wheelMeshes[k] && Math.abs(o.pos[2] - w.pos[2]) < 2 && Math.sign(o.pos[0]) === -Math.sign(w.pos[0])); if (j < 0) j = wheels.findIndex((o, k) => wheelMeshes[k]); if (j < 0) return;
      const o = wheels[j], m = shapeCache.get(shapes[o.shape]); if (!m) return; const k = 2 * Math.PI / 65536, R = BRR.rot(o.rot[0] * k, o.rot[1] * k, o.rot[2] * k);
      const wm = new BRR.MeshBuilder(pal); wm.addModel({ ...m, faces: m.faces.map(f => ({ ...f, two: true })) }, v => { const g = BRR.toGL(...mv(R, v)); return [-g[0], g[1], g[2]]; }, findTM);
      wheelMeshes[i] = wm; wheelRad[i] = wheelRad[j]; });
    const bx = body.boxes[0] || [0, 0, 0, 40, 25, 70];
    // piezas decorativas (malla sin rotar + rotación aparte para poder girarlas)
    const C = M => M.map((r, i) => r.map((x, j) => (i === 0) === (j === 0) ? x : -x));   // cambio de ejes script -> GL
    const decoParts = [];
    for (const d of deco) {
      let sh = shapes[d.shape]; if (!sh) continue;
      if (d.follow && /1$/.test(sh) && find(sh.replace(/1$/, String(team)) + '.3DW')) sh = sh.replace(/1$/, String(team));   // &80: pieza del color del equipo (timones)
      if (!shapeCache.has(sh)) shapeCache.set(sh, parseM(sh)); const m = shapeCache.get(sh); if (!m) continue;
      const k = 2 * Math.PI / 65536, wm = new BRR.MeshBuilder(pal); wm.addModel({ ...m, faces: m.faces.map(f => ({ ...f, two: true })) }, v => BRR.toGL(v[0], v[1], v[2]), findTM);   // hélices y timones: finos, se ven por las dos caras
      decoParts.push({ mesh: wm, R: C(BRR.rot(d.rot[0] * k, d.rot[1] * k, d.rot[2] * k)), p: BRR.toGL(...d.pos), spin: d.spin });
    }
    // tipo de vehículo: con ruedas, orugas, aerodeslizador/jet, lancha o helicóptero
    const NM = name.toUpperCase();
    const kind = /HELI|COPTER/.test(NM) ? 'heli' : NM === 'INFLATE' ? 'boat' : /HOVCAR|JETCAR|UFO/.test(NM) ? 'hover' : wheels.length ? 'wheels' : 'track';
    let wl = wheels.map((w, i) => ({ c: BRR.toGL(...w.pos), steer: (w.flags & 0x10) !== 0, radius: wheelRad[i] }));
    if (!wl.length) {   // puntos de apoyo invisibles en las esquinas de la carrocería
      const c = BRR.toGL(bx[0], bx[1], bx[2]), hx = bx[3] * S * 0.8, hy = bx[4] * S, hz = bx[5] * S * 0.75, r = 0.35;
      let y = c[1] - hy + r + (kind === 'heli' ? 0 : 0.1);
      if (kind === 'track') {   // orugas: se apoya en lo más bajo de las orugas (si no, se ven hundidas en el suelo)
        let lo = 1e9; for (const v of body.verts) if (v) lo = Math.min(lo, BRR.toGL(v[0], v[1], v[2])[1]);
        for (const d of decoParts) for (const g of d.mesh.groups.values()) for (let q = 1; q < g.pos.length; q += 3) lo = Math.min(lo, g.pos[q] + d.p[1]);
        if (lo < 1e8) y = lo + r + 0.02; }
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { wl.push({ c: [c[0] + sx * hx, y, c[2] + sz * hz], steer: sz < 0, radius: r, virtual: true }); wheelMeshes.push(null); }
    }
    // centros de las luces de freno (izquierda y derecha) para el halo de luz
    const brakeMB = (() => { try { return buildBrake(body, findTM, lvl.pal); } catch (e) { console.warn(e); return null; } })(), brakeSpots = [];
    // interior para la cámara de cabina (bloque «vehicle IN_xxx» del .TXT): salpicadero/marco y volante, en coordenadas de la cabeza del piloto
    let interior = null;
    try { const ii = lines.findIndex(l => /^vehicle\s+IN_/i.test(l)); if (ii >= 0) { const iname = lines[ii].trim().split(/\s+/)[1].toUpperCase(), ib = []; for (let i = ii + 1; i < lines.length && !/^vehicle\s/.test(lines[i]); i++) ib.push(lines[i]);
      const ish = ib.filter(l => /^\s*wheelsh\s/.test(l)).map(l => l.trim().split(/\s+/)[1].toUpperCase()), im = parseM(iname + team) || parseM(iname + '1');
      if (im) { const imb = new BRR.MeshBuilder(pal); imb.addModel(im, v => BRR.toGL(v[0], v[1], v[2]), findTM);
        let steer = null; for (const l of ib) { const m = l.match(/^\s*wheel\s+(.*)$/); if (!m) continue; const f = m[1].split(',').map(num); if (f[0] !== 0x82) continue;
          const sm = parseM(ish[f[1] & 0x1f] || ''); if (!sm) continue; const smb = new BRR.MeshBuilder(pal); smb.addModel({ ...sm, faces: sm.faces.map(q => ({ ...q, two: true })) }, v => BRR.toGL(v[0], v[1], v[2]), findTM);
          steer = { mesh: smb, pos: BRR.toGL(f[2], f[3], f[4]), tilt: f[5] * 2 * Math.PI / 65536 }; break; }
        // «ndial copy sx,sy, dx,dy, w,h»: el original copia las esferas de los relojes dentro de la hoja del salpicadero
        const dash = (txt.match(/^\s*dash\s+(\w+)/m) || [])[1]; const T = dash && imb.textures.get(dash.toUpperCase());
        if (T) for (const l of ib) { const m = l.match(/^\s*ndial\s+copy\s+(.*)$/); if (!m) continue; const [sx, sy, dx, dy, w, h] = m[1].split(',').map(num); const src = new Uint8Array(T);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((sy + y) * 256 + sx + x) * 4, b = ((dy + y) * 256 + dx + x) * 4; if (a + 3 < src.length && b + 3 < T.length) for (let c = 0; c < 4; c++) T[b + c] = src[a + c]; } }
        // rayas largas del color de recorte (amarillo verdoso) en el borde de la hoja: asomaban como una línea bajo los relojes
        if (T) { const H = T.length / 1024, yl = (x, y) => { const k = (y * 256 + x) * 4; return T[k + 3] > 100 && Math.abs(T[k] - T[k + 1]) < 60 && T[k + 2] < 70 && T[k] > 90; }, kill = L => { for (const [x, y] of L) { const k = (y * 256 + x) * 4; T[k] = T[k + 1] = T[k + 2] = 24; } };
          for (const [A, B2, at] of [[H, 256, (a, b) => [b, a]], [256, H, (a, b) => [a, b]]]) for (let a = 0; a < A; a++) { let run = []; for (let b = 0; b <= B2; b++) { if (b < B2 && yl(...at(a, b))) run.push(at(a, b)); else { if (run.length >= 40) kill(run); run = []; } } } }
        // agujas de los relojes («ndial point n, cx,cy, ángulo0, recorrido, máximo, r0,r1, color1,color2») y luces de nitro («ndial pill»)
        const dials = []; for (const l of ib) { let m = l.match(/^\s*ndial\s+point\s+(.*)$/); if (m) { const f = m[1].split(',').map(num); dials.push({ kind: f[0] === 0 ? 'speed' : 'rpm', cx: f[1], cy: f[2], a0: f[3] * 2 * Math.PI / 65536, ar: f[4] * 2 * Math.PI / 65536, max: f[5], r0: f[6], r1: f[7], c: [f[8], f[9]] }); continue; }
          m = l.match(/^\s*ndial\s+pill\s+(.*)$/); if (m) { const f = m[1].split(',').map(num); dials.push({ kind: 'pill', x: f[1], y: f[2], w: f[3], h: f[4], n: f[7], pw: f[8], ph: f[9] }); } }
        interior = { mesh: imb, steer, dials, dash: dash ? dash.toUpperCase() : null, dashBase: T ? new Uint8Array(T) : null, pal }; } } } catch (e) { interior = null; }
    if (brakeMB) { const P = []; for (const g of brakeMB.groups.values()) for (let i = 0; i < g.pos.length; i += 3) P.push([g.pos[i], g.pos[i + 1], g.pos[i + 2]]);
      for (const sd of [-1, 1]) { const Q = P.filter(p => Math.sign(p[0] || sd) === sd); if (Q.length) brakeSpots.push([0, 1, 2].map(a => Q.reduce((s, q) => s + q[a], 0) / Q.length)); } }
    const OUT = { teamLogo,
      dmgFx, brakeSpots, tough: (() => { const m = all.match(/hnd damage\s+(\d+)/); return m ? +m[1] : 100; })(),
      kind, decoParts, brake: brakeMB, interior,
      name, vname, mesh: mb, wheelMeshes, engineWav: engM ? name + '/' + engM[1].toUpperCase() + '.WAV' : null,
      nitro: nitroPos ? BRR.toGL(...nitroPos) : null, headPos: headPos ? BRR.toGL(...headPos) : null,
      head: intM ? BRR.toGL(num(intM[1]), num(intM[2]), num(intM[3])) : [0, 0.5, 0],
      wheels: wl,
      box: { c: BRR.toGL(bx[0], bx[1], bx[2]), h: [bx[3] * S, bx[4] * S, bx[5] * S] },
      gearF: table('f') || [[0, 600], [35000, 0]], gearB: table('b') || [[0, 444], [15000, 0]],
      steer: steerM ? [num(steerM[1]), num(steerM[2]), num(steerM[3]), num(steerM[4])] : [7000, 0x280, 28000, 0x180],
    };
    if (NM === 'UFO') scaleDef(OUT, 0.5);
    if (NM === 'INFLATE') {   // lancha neumática: como en el original, el piloto va sentado de lado en el flotador izquierdo, junto al motor, y la lancha se inclina en las curvas
      if (window.BRR_INFHEAD) OUT.headPos = window.BRR_INFHEAD;   /* (el original ya lo pone en el flotador izquierdo) */
      OUT.headYaw = window.BRR_INFYAW != null ? window.BRR_INFYAW : -1.25; OUT.lean = true; OUT.leanK = 0.55; OUT.groundY = Math.min(...OUT.wheels.map(w => w.c[1] - w.radius)); }   // el ovni del original es gigante: a la mitad
    return OUT;
  };
  // más polígonos para las carrocerías: subdivisión de Loop con aristas vivas. Una arista es «viva» si separa caras con más de ~35° de ángulo,
  // de distinto color o es borde; los vértices con 2 aristas vivas se mueven solo a lo largo de ellas y los de 1 o 3+ (esquinas) no se mueven:
  // las cajas siguen siendo cajas y solo se redondean las zonas que ya eran curvas
  function creaseSub(m, levels = 1, ang = 35) {
    const P = [], idxOf = new Map(), extra = []; let F = [];
    const weld = v => { const k = v.map(x => Math.round(x * 100)).join(); let i = idxOf.get(k); if (i == null) { i = P.length; P.push(v.slice()); idxOf.set(k, i); } return i; };
    const fixed = new Set();
    for (const f of m.faces) { const uv = f.tex ? (f.uv && f.uv.length === f.idx.length ? f.uv : null) : undefined;
      if (f.cond != null || f.sprite || f.idx.length < 3 || f.idx.some(i => !m.verts[i]) || uv === null) { extra.push(f); continue; }
      const q = f.idx.map(i => weld(m.verts[i])); if (uv) q.forEach(i => fixed.add(i));   // caras con textura: entran (para que no queden rendijas) pero no se mueven
      for (let k = 1; k < q.length - 1; k++) if (q[0] !== q[k] && q[k] !== q[k + 1] && q[0] !== q[k + 1]) F.push(uv ? { ...f, idx: [q[0], q[k], q[k + 1]], uv: [uv[0], uv[k], uv[k + 1]] } : { ...f, idx: [q[0], q[k], q[k + 1]] }); }
    if (!F.length) return m;
    for (const f of extra) for (const i of f.idx) if (m.verts[i]) { const k = idxOf.get(m.verts[i].map(x => Math.round(x * 100)).join()); if (k != null) fixed.add(k); }
    let V = P; const cosT = Math.cos(ang * Math.PI / 180);
    for (let L = 0; L < levels; L++) {
      const nrm = F.map(f => { const [a, b, c] = f.idx.map(i => V[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); });
      const E = new Map(), ek = (a, b) => a < b ? a + '_' + b : b + '_' + a;
      F.forEach((f, fi) => { for (let k = 0; k < 3; k++) { const a = f.idx[k], b = f.idx[(k + 1) % 3], key = ek(a, b); let e = E.get(key); if (!e) E.set(key, e = { a, b, f: [], opp: [] }); e.f.push(fi); e.opp.push(f.idx[(k + 2) % 3]); } });
      const nb = V.map(() => []), cr = V.map(() => []);
      for (const e of E.values()) { e.crease = e.f.length !== 2 || (nrm[e.f[0]][0] * nrm[e.f[1]][0] + nrm[e.f[0]][1] * nrm[e.f[1]][1] + nrm[e.f[0]][2] * nrm[e.f[1]][2]) < cosT || F[e.f[0]].color !== F[e.f[1]].color || F[e.f[0]].tex !== F[e.f[1]].tex || !!F[e.f[0]].uv;
        nb[e.a].push(e.b); nb[e.b].push(e.a); if (e.crease) { cr[e.a].push(e.b); cr[e.b].push(e.a); } if (e.f.length !== 2) { fixed.add(e.a); fixed.add(e.b); } }   // en bordes sueltos (uniones en T del modelo): quietos
      const NV = V.map((v, i) => { const c = cr[i].length; if (fixed.has(i)) return v.slice();
        if (c === 2) { const A = V[cr[i][0]], B = V[cr[i][1]]; return v.map((x, a) => 0.75 * x + 0.125 * (A[a] + B[a])); }
        if (c || nb[i].length < 3) return v.slice();
        const n = nb[i].length, be = n > 3 ? 3 / (8 * n) : 3 / 16, o = v.map(x => x * (1 - n * be)); for (const j of nb[i]) for (let a = 0; a < 3; a++) o[a] += V[j][a] * be; return o; });
      const mid = new Map();
      for (const [key, e] of E) { const A = V[e.a], B = V[e.b]; let p;
        if (e.crease) p = [0, 1, 2].map(a => (A[a] + B[a]) / 2); else { const C = V[e.opp[0]], D = V[e.opp[1]]; p = [0, 1, 2].map(a => 0.375 * (A[a] + B[a]) + 0.125 * (C[a] + D[a])); }
        if (e.f.length !== 2) continue;   // bordes sueltos: sin punto nuevo (si no, quedan rendijas de un píxel contra la pieza de al lado)
        mid.set(key, NV.length); NV.push(p); }
      const NF = [], um = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      for (const f of F) { const I = f.idx, U = f.uv, M = [0, 1, 2].map(k => mid.get(ek(I[k], I[(k + 1) % 3]))), n = M.filter(x => x != null).length;
        const put = (ii, uu) => NF.push(U ? { ...f, idx: ii, uv: uu } : { ...f, idx: ii });
        const MU = U ? [0, 1, 2].map(k => um(U[k], U[(k + 1) % 3])) : [];
        if (n === 3) { put([I[0], M[0], M[2]], U && [U[0], MU[0], MU[2]]); put([M[0], I[1], M[1]], U && [MU[0], U[1], MU[1]]); put([M[2], M[1], I[2]], U && [MU[2], MU[1], U[2]]); put([M[0], M[1], M[2]], U && [MU[0], MU[1], MU[2]]); continue; }
        if (n === 0) { put(I, U); continue; }
        // 1 o 2 aristas partidas: abanico desde los puntos nuevos (rotando para empezar en la primera arista partida)
        let r = 0; while (M[r] == null) r++;
        const i0 = I[r], i1 = I[(r + 1) % 3], i2 = I[(r + 2) % 3], m0 = M[r], m1 = M[(r + 1) % 3], m2 = M[(r + 2) % 3];
        const u0 = U && U[r], u1 = U && U[(r + 1) % 3], u2 = U && U[(r + 2) % 3], v0 = U && MU[r], v1 = U && MU[(r + 1) % 3], v2 = U && MU[(r + 2) % 3];
        if (n === 1) { put([i0, m0, i2], U && [u0, v0, u2]); put([m0, i1, i2], U && [v0, u1, u2]); }
        else if (m1 != null) { put([i0, m0, i2], U && [u0, v0, u2]); put([m0, i1, m1], U && [v0, u1, v1]); put([m0, m1, i2], U && [v0, v1, u2]); }
        else { put([i0, m0, m2], U && [u0, v0, v2]); put([m0, i1, i2], U && [v0, u1, u2]); put([m0, i2, m2], U && [v0, u2, v2]); } }
      V = NV; F = NF; }
    const base = V.length; return { ...m, verts: V.concat(m.verts), faces: F.concat(extra.map(f => ({ ...f, idx: f.idx.map(i => i + base) }))) };
  }
  // ruedas redondas: cada cara en 4 (dos veces) y los puntos nuevos del borde llevados a su radio (el octógono original pasa a 32 lados); también las texturas
  function roundWheel(m, levels = 2) {
    if (!m) return m;
    const V = m.verts.slice(), out = [], cache = new Map(), r2 = v => Math.hypot(v[0], v[1]);
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; let i = cache.get(k); if (i != null) return i;
      const A = V[a], B = V[b], P = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], ra = r2(A), rb = r2(B), rp = r2(P);
      if (ra > 1e-3 && rb > 1e-3 && Math.abs(ra - rb) < 0.15 * Math.max(ra, rb) && rp > 1e-3) { const t = (ra + rb) / 2 / rp; P[0] *= t; P[1] *= t; }   // mismo anillo: al radio
      i = V.length; V.push(P); cache.set(k, i); return i; };
    for (const f of m.faces) {
      if (f.sprite || f.cond != null || f.idx.length < 3 || f.idx.some(i => !V[i])) { out.push(f); continue; }
      const uv = f.uv && f.uv.length === f.idx.length ? f.uv : null;
      let T = []; for (let k = 1; k < f.idx.length - 1; k++) T.push({ i: [f.idx[0], f.idx[k], f.idx[k + 1]], u: uv ? [uv[0], uv[k], uv[k + 1]] : null });
      for (let L = 0; L < levels; L++) { const N = [];
        for (const t of T) { const [a, b, c] = t.i, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a), U = t.u, um = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          const uab = U && um(U[0], U[1]), ubc = U && um(U[1], U[2]), uca = U && um(U[2], U[0]);
          N.push({ i: [a, ab, ca], u: U && [U[0], uab, uca] }, { i: [ab, b, bc], u: U && [uab, U[1], ubc] }, { i: [ca, bc, c], u: U && [uca, ubc, U[2]] }, { i: [ab, bc, ca], u: U && [uab, ubc, uca] }); }
        T = N; }
      for (const t of T) { const g = { ...f, idx: t.i }; if (t.u) g.uv = t.u; else delete g.uv; out.push(g); } }
    return { ...m, verts: V, faces: out };
  }
  // encoge un vehículo entero (malla, ruedas, piezas, caja y puntos de luces/piloto)
  function scaleDef(d, k) {
    const mbS = mb => { if (mb && mb.groups) for (const g of mb.groups.values()) for (let i = 0; i < g.pos.length; i++) g.pos[i] *= k; };
    const v3 = v => v && v.length === 3 ? v.map(x => x * k) : v;
    mbS(d.mesh); mbS(d.brake); (d.wheelMeshes || []).forEach(mbS);
    for (const p of d.decoParts || []) { mbS(p.mesh); p.p = v3(p.p); }
    d.wheels = d.wheels.map(w => ({ ...w, c: v3(w.c), radius: w.radius * k }));
    d.box = { c: v3(d.box.c), h: v3(d.box.h) }; d.nitro = v3(d.nitro); d.headPos = v3(d.headPos); d.head = v3(d.head);
    d.brakeSpots = (d.brakeSpots || []).map(v3); for (const q in d.dmgFx) d.dmgFx[q] = v3(d.dmgFx[q]); d.interior = null;
  }

  // ---------- física ----------
  const SPEED_K = 30 / 35000;   // unidades de velocidad del script -> m/s (35000 ≈ 108 km/h)
  BRR.SPEED_K = SPEED_K;
  // modo Grand Prix: circuitos largos y rápidos. Todo va más deprisa (punta ×1,45: de ~80 de media a ~115), con más empuje, frenos más fuertes y apoyo aerodinámico
  const GPV = 1.45, GPF = 1.5, GPB = 3.4;   // frenos de carreras BRR.GPV = GPV;
  const curve = (rows, spd) => { // fuerza (0..~650) según la velocidad del script
    for (let i = 0; i < rows.length - 1; i++) {
      const [s0, f0] = rows[i], [s1, f1] = rows[i + 1];
      if (spd <= s1) return f0 + (f1 - f0) * Math.max(0, (spd - s0)) / Math.max(1, s1 - s0);
    }
    return 0;
  };
  // drift nuevo: punta en recta (m/s) y el carácter de cada coche (v: velocidad de crucero del derrape en m/s, ang: cuánto se cruza, giro: cuánto cierra, agil: lo rápido que cambia de lado)
  const DN_TOP = 36, DN_LAT = 12.5, DN_CAR = { PANDA: { v: 24.5, ang: 1, giro: 1.05, agil: 1.15 }, BAV30: { v: 25, ang: 0.98, giro: 1, agil: 1 }, ZETA35: { v: 25.8, ang: 1, giro: 0.98, agil: 0.92 }, SUPREMO: { v: 26.4, ang: 1.05, giro: 0.95, agil: 0.85 }, ROTATIVO: { v: 25, ang: 1.05, giro: 1.03, agil: 1.08 }, VILSIA13: { v: 25.2, ang: 1.03, giro: 1.02, agil: 1.05 } };
  BRR.Car = class {
    constructor(def, lvl) {
      this.def = def; this.lvl = lvl;
      this.m = 1200; const h = def.box.h;
      this.I = [this.m / 3 * (h[1] * h[1] + h[2] * h[2]) * 1.2, this.m / 3 * (h[0] * h[0] + h[2] * h[2]) * 1.2, this.m / 3 * (h[0] * h[0] + h[1] * h[1]) * 1.2];
      this.k = this.m * 9.81 / def.wheels.length / 0.15; this.c = 0.7 * Math.sqrt(this.k * this.m / def.wheels.length);
      this.W = def.wheels.map(w => ({ ...w, len: 0.3, prevLen: 0.3, spin: 0, contact: false, load: 0, slip: 0, steerK: w.steer ? 1 : 0 }));
      // si TODAS las ruedas giran (buggy lunar 6×6): las de delante a un lado, las de detrás al contrario y las del medio rectas (si no, va de lado como un cangrejo)
      if (this.W.length > 2 && this.W.every(w => w.steer)) { const zs = this.W.map(w => w.c[2]), zm = (Math.max(...zs) + Math.min(...zs)) / 2, zh = (Math.max(...zs) - Math.min(...zs)) / 2 || 1;
        for (const w of this.W) { const t = (w.c[2] - zm) / zh; w.steerK = Math.abs(t) < 0.3 ? 0 : -t; } }
      // muelles según el peso que carga cada eje (centro de masas en el origen): todas las ruedas quedan a la misma altura en reposo
      { const zs = this.W.map(w => w.c[2]), f = Math.min(...zs), r = Math.max(...zs);
        if (r - f > 0.5 && f < 0 && r > 0) { const nf = this.W.filter(w => w.c[2] - f < (r - f) / 2).length, nr = this.W.length - nf;
          for (const w of this.W) { const t = (w.c[2] - f) / (r - f), share = Math.min(0.8, Math.max(0.2, t < 0.5 ? r / (r - f) : -f / (r - f))) / (t < 0.5 ? nf : nr);
            w.k = this.m * 9.81 * share / 0.15; w.cd = 0.7 * Math.sqrt(w.k * this.m * share); } } }
      this.ndrive = def.wheels.length;
      // parámetros según el tipo: altura de suspensión, agarre lateral, giro por par (sin ruedas), flota, vuela
      this.K = { wheels: { L0: 0.45, lat: 1 }, track: { L0: 0.45, lat: 1.1, muFix: 1 },
        hover: { L0: 0.95, lat: 0.16, muFix: 1, floats: 1, yaw: 1.7, thrust: 1 }, boat: { L0: 0.55, lat: 0.3, muFix: 1, floats: 1, yaw: 1.5, boat: 1, thrust: 1 },
        heli: { L0: 0.45, lat: 0.3, muFix: 1, floats: 1, yaw: 1.6, fly: 1 } }[def.kind || 'wheels'];
      this.altOff = 0;
      // esferas de la carrocería a lo largo del eje largo
      // esferas de la carrocería: siempre por encima del punto de apoyo de las ruedas (si no, rozan el suelo sin parar)
      const HB = def.hitBox || def.box, hh = HB.h, wb = Math.min(...this.W.map(w => w.c[1] - w.radius)), c = HB.c;   // caja de choque propia (escúter) o la de siempre
      const r = Math.max(0.35, Math.min(hh[0], hh[1]) * 0.8), cy = Math.max(c[1], wb + 0.35 + r), n = Math.max(2, Math.round(hh[2] * 2 / r));
      this.spheres = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) * 2 - 1; this.spheres.push([c[0], cy, c[2] + t * Math.max(0, hh[2] - r)]); }
      this.sr = r; this.contacts = [];
      this.reset(lvl.start.x, lvl.start.z, lvl.start.yaw);
    }
    reset(x, z, yaw, yHint) {
      // superficie: desde arriba (salida) o, al recolocar, la más cercana por debajo de la altura actual (no encima de un edificio)
      let y = this.lvl.terrain(x, z); const tb = this.lvl.tablero ? this.lvl.tablero(x, z) : null; if (tb != null) yHint = tb + .5;   // sobre un puente: al tablero, no debajo
      const top = yHint != null ? Math.max(y, yHint) + 3 : y + 60;
      const hit = BRR.raycast(this.lvl, [x, top, z], [0, -1, 0], top - y + 10); if (hit) y = top - hit.t;
      const low = Math.min(...this.W.map(w => w.c[1] - w.radius));
      this.p = [x, y - low + 0.35, z]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.q = BRR.Q.fromYaw(yaw);
      this.steerAng = 0; this.upsideTime = 0; this.nitroT = 0;
    }
    // GP, F1 y karting (circuitos de asfalto): conducción fina. El volante a fondo pide justo el agarre que hay a esa velocidad (antes, a partir de un tercio
    // de recorrido, las ruedas de delante solo se arrastraban: el coche no giraba más y perdía velocidad)
    get fina() { return (this.gpMode || this.kartMode) && !this.driftMode; }
    get muG() { return this.kartMode ? 1.42 : this.def.name === 'F1' ? 1.38 : 1.22; }
    // aceleración lateral que aguantan las gomas a esa velocidad (m/s²), con el apoyo aerodinámico
    latMax(v) { const f1 = this.def.name === 'F1'; return this.muG * 1.15 * (9.81 + (this.gpMode ? Math.min((f1 ? 0.0045 : 0.0028) * v * v, f1 ? 14 : 6) : 0)); }
    finaLock(base, v) { v = Math.max(1, Math.abs(v)); return Math.min(base, Math.atan(this.wheelBase * this.latMax(v) * 1.06 / (v * v)) + 0.55 / v); }
    steerLock() { if (this.fina) { const v = this.speed(), sp = Math.abs(v) / SPEED_K / (this.gpMode ? GPV : 1) / (this.vmul || 1), [s1, a1, s2, a2] = this.def.steer, tt = Math.min(1, Math.max(0, (sp - s1) / (s2 - s1))), f1 = this.def.name === 'F1', q = 1 / (1 + (v / 38) ** 2); return this.finaLock((a1 + (a2 - a1) * tt) / 0x280 * 0.55 * (this.gpMode && f1 ? q : 1) * (this.kartMode ? 1.45 * q + 0.25 : 1), v); }
      const def = this.def, spd = Math.abs(this.speed()) / SPEED_K, [s1, a1, s2, a2] = def.steer, tt = Math.min(1, Math.max(0, (spd - s1) / (s2 - s1))); return (a1 + (a2 - a1) * tt) / 0x280 * 0.55 * (this.kartMode ? 1.2 / (1 + (this.speed() / 30) ** 2) + 0.1 : 1); }
    get topSpeed() { if (this._top) return this._top; if (this.K.fly) return this._top = 48; const r = this.def.gearF; let v = r[r.length - 1][0]; for (const x of r) if (x[1] <= 0) { v = x[0]; break; } return this._top = Math.min(60, v * SPEED_K) * (this.gpMode ? GPV : 1); }
    get wheelBase() { const z = this.W.map(w => w.c[2]); return Math.max(1.5, Math.max(...z) - Math.min(...z)); }
    fireNitro() { if (this.gpMode || this.nitroT > 0 || !(this.nitros > 0 || this.nitroInf)) return false; if (!this.nitroInf) this.nitros--; this.nitroT = 2.6; return true; }
    get R() { return BRR.Q.mat(this.q); }
    // régimen del motor 0..255 según la tabla "hnd gear" (columnas 4 y 5) -> tono del sonido
    rpm() {
      const vf = this.speed(), rows = vf >= -0.5 ? this.def.gearF : this.def.gearB, s = Math.abs(vf) / SPEED_K;
      for (let i = 0; i < rows.length - 1; i++) { const r = rows[i], n = rows[i + 1]; if (s <= n[0]) return r[3] + (r[4] - r[3]) * Math.max(0, s - r[0]) / Math.max(1, n[0] - r[0]); }
      return 255;
    }
    speed() { return V.dot(this.v, V.mul(this.forward(), 1)); }
    forward() { return mv(this.R, [0, 0, -1]); }
    // el jugador que vuela por el recorrido lleva la misma altura que los rivales (la de la grabación del original: baja antes de cada túnel y pasa por dentro). Subir y bajar sigue mandando;
    // si se aparta del recorrido, si sube mucho o si por donde va no cabe, vuelve a volar por encima de todo, como siempre
    guiaFly() { const L = this.lvl.guiaFly; let L0 = L; if (!L || this.altOff > 10) return this._gui = null; const p = this.p, G = this._gui; let li, i, best = 1e9; const cd = (l, k) => { const q = l.pts[k].p; return (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2; };
      const mira = (l, ks) => { for (const k of ks) { const d = cd(l, k) + (l.pts[k].techo != null && p[1] > l.pts[k].techo + 6 ? 900 : 0) + Math.min(400, (l.pts[k].y - p[1]) ** 2 * .3); if (d < best) { best = d; li = l; i = k; } } };
      if (G && L[0] !== G.li && L.includes(G.li)) L0 = [G.li, ...L.filter(l => l !== G.li)];   /* primero la trazada que ya lleva: solo cambia a otra si está claramente más cerca */
      if (G && G.n++ < 40) { const N = G.li.N || G.li.pts.length; mira(G.li, Array.from({ length: 13 }, (_, k) => (((G.i + k - 6) % N) + N) % N)); if (best > 700) best = 1e9; } let n = G ? G.n : 0; if (best > 1e8) { n = 0; for (const l of L0) { const b0 = best, i0 = i, l0 = li; mira(l, l.pts.keys()); if (G && l0 && l0 === G.li && l !== l0 && best > b0 - 120) { best = b0; i = i0; li = l0; } } }
      const P = li.pts, N = P.length, q = P[i], st = li.step || 3, lat = (p[0] - q.p[0]) * -q.t[2] + (p[2] - q.p[2]) * q.t[0], al = Math.abs(lat), vt = this.v[0] * q.t[0] + this.v[2] * q.t[2], s = vt < -1 ? -1 : 1, at = k => P[(((i + s * k) % N) + N) % N], a = at(Math.round(Math.abs(vt) * .25 / st)), b = at(Math.round(Math.abs(vt) * .25 / st) + 3);
      const den = a.techo != null || q.techo != null, dentro = q.techo != null && p[1] < q.techo + 2.5 && al < 20; let w = dentro ? 1 : Math.max(0, Math.min(1, (24 - al) / 10));
      if (w && !dentro) { let e = 0; const M = Math.ceil(45 / st); while (e < M && at(e).techo == null) e++; if (e < M) { const E = at(e + 1), k = Math.max(-1, Math.min(1, al ? 1 : 0)) * lat, o = [p[0], Math.max(q.y, Math.min(p[1], q.y + 1)), p[2]], f = [E.p[0] - E.t[2] * k, E.y, E.p[2] + E.t[0] * k], d = BRR.V.sub(f, o), l = BRR.V.len(d); if (l > 2) { const h = BRR.raycast(this.lvl, o, BRR.V.mul(d, 1 / l), l); if (h && h.t < l - .5) w = 0; } } }
      this._gui = { li, i, n }; if (!w) return null; let y = a.y + this.altOff; if (den) y = Math.min(Math.max(y, a.y - 1.2), Math.max(a.y, Math.min(a.techo ?? 1e9, q.techo ?? 1e9))); return { y, v: (b.y - a.y) / (3 * st) * Math.abs(vt), w, den: den && al < 20 }; }
    step(dt, inp) {
      const R = this.R, up = mv(R, [0, 1, 0]), fwd = mv(R, [0, 0, -1]), right = mv(R, [1, 0, 0]);
      const GP = this.gpMode, F1 = GP && this.def.name === 'F1', CIV = !this.driftMode && /^(CIVICO|CIVICO4|CIVICO9|SUPREMO|HORIZONTE|ROTATIVO|VILSIA13)$/.test(this.def.name), vf = V.dot(this.v, fwd), spdScript = Math.abs(vf) / SPEED_K / (GP ? GPV : 1) / (this.vmul || 1), def = this.def;   // vmul: más velocidad punta (p. ej. el que lleva la bomba)   // en GP las tablas del coche se leen a escala (misma respuesta, más velocidad)
      // dirección: el ángulo máximo baja con la velocidad (tabla "hnd steering")
      const [s1, a1, s2, a2] = def.steer, tt = Math.min(1, Math.max(0, (spdScript - s1) / (s2 - s1)));
      const DR = this.driftMode, DN = DR && this.driftN ? (this.dN || (this.dN = { on: false, a: 0, w: 0, side: 1, ch: 0, back: 1, t: 0, out: 0 })) : null, DB = DR && !DN && this.driftB ? (this.dB || (this.dB = { on: false, lat: 1, side: 1, charge: 0, offT: 0, cT: 0, exit: 0 })) : null;   // drift B (arcade): ver más abajo   // modo drift: propulsión trasera con más par, el freno de mano cruza sin frenar y con gas se mantiene de lado
      const FI = this.fina, lock = FI ? this.steerLock() : (a1 + (a2 - a1) * tt) / 0x280 * 0.55 * (DN ? 1.25 : DR ? 1.75 : 1) * (F1 ? 1 / (1 + (vf / 38) ** 2) : 1) * (this.kartMode ? 1.45 / (1 + (vf / 38) ** 2) + 0.25 : 1) * (CIV ? 0.35 + 0.65 / (1 + (vf / 40) ** 2) : 1) * (def.agile ? 1.7 : 1);   /* (motos de cross: giran mucho más) */   /* Cívico: a 190 la dirección es más tranquila (antes había que ir corrigiendo todo el rato) */   // más giro para contravolante; el F1, mucho menos a alta velocidad (si no, se va con el mínimo toque)
      for (const k of ['steer', 'throttle', 'brake']) if (!Number.isFinite(inp[k])) inp[k] = 0;   /* una entrada rota (NaN) dejaba la dirección en NaN para siempre */
      this.steerAng += (inp.steer * lock - this.steerAng) * Math.min(1, dt * (FI ? (this.kartMode ? 14 : CIV ? 9 : 11) : F1 || CIV ? 10 / (1 + Math.max(0, vf) / 30) : 10));
      if (!Number.isFinite(this.steerAng)) this.steerAng = 0;
      let F = [0, -9.81 * this.m, 0], T = [0, 0, 0];
      if (this.gpMode && this.grounded && this.def.name === 'F1' && inp.throttle > 0.1 && V.dot(this.v, fwd) > -0.5) { const tp = this.topSpeed, vf0 = V.dot(this.v, fwd); if (vf0 < tp * 0.98) F = V.madd(F, fwd, this.m * 7.5 * inp.throttle * Math.max(0.15, 1 - vf0 / tp)); }   // F1: tracción de monoplaza (0-100 en ~2,4 s)
      if (this.gpMode && this.grounded) { const sp2 = this.v[0] ** 2 + this.v[2] ** 2, f1 = this.def.name === 'F1'; F = V.add(F, V.mul(up, -Math.min((f1 ? 0.0045 : 0.0028) * sp2, f1 ? 14 : 6) * this.m)); }   // F1: mucho más apoyo   // GP: apoyo aerodinámico (más agarre cuanto más rápido)
      const K = this.K, L0 = K.L0, nW = this.W.length; let grounded = 0, wetN = 0, offN = 0;
      const throttle = inp.throttle, brake = inp.brake; this.thr = throttle;
      // marcha: adelante, freno o atrás
      let drive = 0;
      if (throttle > 0.01) drive = throttle * curve(def.gearF, vf > 0 ? spdScript : 0) / 600 * 7.5 * this.m * (GP ? GPF : 1) * (this.kartMode ? 1.3 : 1);   // karting: sale más fuerte de las curvas
      if (this.aiK > 1) drive *= this.aiK;   // empujón de los rivales en algún mapa (MAPAS.ritmo)
      if (def.hillAssist && throttle > 0.01 && vf > -0.5) { const fy = this.forward()[1]; if (fy > 0) drive += throttle * def.hillAssist * 9.81 * this.m * fy; }   // motos de cross: suben las cuestas sin perder fuerza (compensa casi toda la pendiente)
      // F1: tracción y empuje de un monoplaza (0-100 en unos 2,5 s; adaptado a la escala del juego, punta ~260 km/h)
      // nitro: empuje extra y supera la velocidad máxima
      if (this.derbyMode) { drive *= this.def.name === 'MINI' ? 1.35 : 1.15; if (inp.nitro && this.nitroBar > 0 && throttle > 0.1) { this.nitroBar = Math.max(0, this.nitroBar - dt / 5); this.nitroT = Math.max(this.nitroT, 0.05); } }   /* derbi: algo más de fuerza (el Mini, más) y el nitro va con una barra que se gasta mientras se aprieta el botón */
      if (this.nitroT > 0) { this.nitroT -= dt; drive = Math.max(drive, curve(def.gearF, Math.max(0, spdScript) * 0.7) / 600 * 7.5 * this.m) + 0.38 * 9.81 * this.m; }
      let braking = 0; this.brakeLight = brake > 0.05 && Math.abs(this.speed()) > 0.3;
      if (brake > 0.01) { if (vf > 1) braking = brake; else drive = -brake * curve(def.gearB, vf < 0 ? spdScript : 0) / 444 * 5 * this.m; }
      const vside = V.dot(this.v, right), beta = Math.atan2(vside, Math.max(0.5, Math.abs(vf))) * Math.sign(vf || 1), nRear = this.W.filter(w => !w.steer).length || 1;
      this.beta = beta;
      this.dLock = 0;
      if (DR) { this.dHold = inp.handbrake ? 0.45 : Math.max(0, (this.dHold || 0) - dt);
        // el botón es un golpe de embrague: al pulsarlo las ruedas de atrás rompen a patinar un momento (sin frenar el coche)
        if (inp.handbrake && !this.hbPrev) this.kickT = 0.55; this.hbPrev = !!inp.handbrake; this.kickT = Math.max(0, (this.kickT || 0) - dt);
        this.dSlip = (this.dSlip || 0) + ((this.dHold > 0 ? 1 : 0) - (this.dSlip || 0)) * Math.min(1, dt * 9); }   /* dSlip: el agarre trasero se suelta y vuelve suave (sin tirón) */   // el tirón del freno de mano dura un momento
      for (const w of this.W) {
        const top = V.add(this.p, mv(R, [w.c[0], w.c[1] + 0.3, w.c[2]])), down = V.mul(up, -1);
        const hit = BRR.raycast(this.lvl, top, down, L0 + w.radius, this.ghost ? BRR.THIN : null);
        w.contact = !!hit;
        if (!hit) { w.prevLen = w.len = L0; w.load = 0; w.spin += (w.spinRate || 0) * dt; continue; }
        grounded++;
        const len = Math.max(0, hit.t - w.radius), dl = (len - w.prevLen) / dt; w.prevLen = w.len = len;
        const kw = (w.k || this.k) * (F1 ? 7 : this.kartMode ? 3.4 : CIV ? 1.5 : 1), cw = (w.cd || this.c) * (F1 ? 3 : this.kartMode ? 2.3 : CIV ? 1.6 : 1);   /* Cívico: suspensión dura y bien amortiguada (rebotaba) */   /* kart: sin muelles (chasis rígido), casi no balancea */ /* F1: suspensión muy dura (con tanto apoyo el fondo tocaba el suelo) */ let Fs = kw * (L0 - len) - cw * dl; if (len <= 0.01) Fs += kw * 4 * (0.01 - len);
        Fs = Math.max(0, Fs); w.load = Fs;
        const n = hit.n, cp = V.madd(top, down, hit.t), r = V.sub(cp, this.p);
        const vc = V.add(this.v, V.cross(this.w, r));
        const sa = this.steerAng * (w.steerK != null ? w.steerK : w.steer ? 1 : 0);
        const f0 = V.add(V.mul(fwd, Math.cos(sa)), V.mul(right, Math.sin(sa)));
        let fp = V.madd(f0, n, -V.dot(f0, n)); if (V.dot(fp, fp) < 1e-8) fp = V.cross(n, V.sub(V.mul(right, Math.cos(sa)), V.mul(fwd, Math.sin(sa))));   /* coche de morro o de culo contra el suelo: el «delante» de la rueda no se puede proyectar (salía NaN); se saca del lado */
        const fw = V.norm(fp), lat = V.norm(V.cross(fw, n));
        const vLong = V.dot(vc, fw), vLat = V.dot(vc, lat); let Flong0 = 0;
        const sf = hit.surf ? null : this.lvl.surface(cp[0], cp[2]); w.surface = sf ? sf.type : 'asfalto'; w.green = !!(sf && sf.grass);
        const MU = { asfalto: 1.0, tierra: 0.9, arena: 0.8, nieve: 0.72, agua: 0.62 };
        let mu = (K.muFix ? 1 : hit.surf ? 1.0 : MU[w.surface] || 0.95) * (inp.handbrake && !w.steer && !DR ? 0.45 : 1) * (FI ? (w.steer ? this.muG : this.muG * 1.09) : (F1 ? 1.32 : GP ? 1.15 : 1) * (this.kartMode ? (w.steer ? 1.25 : 1.38) : 1));   /* kart: la trasera agarra más que la delantera (antes se iba de lado sin control) */   // GP: neumáticos de carreras (F1: aún más) · kart: mucho agarre, y la trasera se suelta un poco si entras frenando y girando
        if (DR && !DB && !DN && !w.steer) { if ((this.dSlip || 0) > 0.02) mu += (Math.min(mu, this.dOn ? 0.62 : 0.55) - mu) * this.dSlip;   // golpe de embrague: la trasera patina (sin frenar)
          if (!(this.dHold > 0)) { const ps = Math.max(0, throttle - 0.55) / 0.45 * Math.min(1, Math.abs(inp.steer) * 1.6) * Math.min(1, Math.max(0, vf - 5) / 6);   // a fondo y girando: las ruedas de atrás patinan (sobreviraje de potencia)
            mu *= 1 - 0.5 * ps; if (this.dOn && throttle > 0.3) mu *= 0.6; } }   // ya de lado y con gas, sigue derrapando   // de lado y con gas, el eje trasero sigue deslizando
        if (w.surface === 'agua' && !K.floats) Flong0 -= vLong * 120;
        else if ((GP || this.kartMode) && !hit.surf && w.surface !== 'asfalto' && !this.lvl.kanjo) { Flong0 -= vLong * (this.kartMode ? 30 : 20); offN++; }   /* GP, F1 y karting: fuera del asfalto (césped, tierra…) se va mucho más lento */   // el agua frena (salvo a lo que flota)
        let dmul = 1;
        const rampHit = hit.surf && /RAMP|JUMP|SKI|WEDGE|SLOPE|KICK/.test(hit.tag || ''); if (rampHit) this.onRamp = 0.5;
        if (K.boat && !rampHit && (hit.surf || w.surface !== 'agua')) { dmul = 0.3; Flong0 -= vLong * 260; }   // la lancha fuera del agua apenas avanza (en las rampas, sí: salta)
        // en el agua lo que flota puede remontar los rápidos (en el original el agua no frena las subidas)
        if (K.floats && !hit.surf && w.surface === 'agua') wetN++;
        const share = this.m / nW;
        let Flat = -vLat * Math.min(14000, 0.5 * share / dt) * K.lat * (DN ? DN.back : DB ? DB.lat : DR && this.dOn ? 1 - 0.985 * (this.dRamp || 0) * (this.dSpd ?? 1) : 1);   // drift A: de lado las gomas apenas tiran del coche hacia el morro (la trayectoria la lleva el derrape)   // drift B: de lado las gomas apenas sujetan (la trayectoria la lleva el derrape)
        const dA = DR && !DB && !DN && this.dOn ? (this.dRamp || 0) * (this.dSpd ?? 1) : 0;   // drift A en marcha: el motor empuja en el sentido de la marcha (abajo), no hacia el morro
        let Flong = (K.thrust ? 0 : DN ? (w.steer || DN.on ? 0 : drive * 1.65 * dmul / nRear * Math.max(0, Math.min(1, (DN_TOP + (this.nitroT > 0 ? 7 : 0) - vf) / 5))) : DR ? (w.steer || (DB && DB.on) ? 0 : drive * 1.55 * dmul / nRear * (1 - dA)) : drive * dmul / this.ndrive) - vLong * ((DB && DB.on) || (DN && DN.on) ? 2 : 25 - 23 * dA) + Flong0;
        if (braking) Flong -= Math.sign(vLong) * Math.min(braking * 9 * (F1 ? 4.6 : GP ? GPB : this.derbyMode ? 2.1 : def.agile ? 2.8 : 1) * share, Math.abs(vLong) * share / dt * 0.5);
        if (inp.handbrake && !w.steer && !DR) Flong -= Math.sign(vLong) * Math.min((def.agile ? 16 : 6) * share, Math.abs(vLong) * share / dt * 0.5);
        if (!throttle && !brake && Math.abs(vLong) < 1.5) Flong -= vLong * Math.min(0.3 * share / dt, 6000);
        const lk = GP && braking ? (F1 ? 2.7 : 1.7) : (this.derbyMode || def.agile) && braking ? 1.8 : 1, lim = mu * Fs * 1.15, tot = Math.hypot(Flat, Flong / lk);   // GP: frenos de carreras (la frenada agarra mucho más sin bloquear)
        // derrape visible (marcas, humo, chirrido): de lado solo si la rueda resbala de verdad (>~1 m/s), no por el tope de agarre
        // en una curva normal (a los coches pequeños les pasaba siempre); de frente (frenazo o acelerón), según el exceso de fuerza
        { const raw = tot > lim ? 1 - lim / tot : 0; w.slip = !raw ? 0 : Math.abs(Flong) > Math.abs(Flat) ? raw * (this.gpMode || this.kartMode ? 0.3 : 0.7) :   /* GP, F1 y karting: patinar un poco al acelerar no es un derrape (ni marcas ni chirrido) */ Math.min(raw, Math.max(0, (Math.abs(vLat) - (this.kartMode ? 2.2 : 0.9)) / (this.kartMode ? 3.5 : 2.5))); }   /* kart: girar no deja marcas, solo deslizar de verdad */
        if (DN && DN.on) w.slip = Math.min(0.9, Math.max(0, Math.abs(beta) - 0.14) * (w.steer ? 0.7 : 1.9));   // drift nuevo: marcas, humo y chirrido según lo cruzado que va
        if (tot > lim) { if ((this.kartMode || FI) && !w.steer || (FI && braking)) { const fl = Math.sign(Flat) * Math.min(Math.abs(Flat), w.steer ? lim * 0.86 : lim)   /* frenando, las de delante siguen girando */, rest = Math.sqrt(Math.max(0, lim * lim - fl * fl)) * lk; Flat = fl; Flong = Math.max(-rest, Math.min(rest, Flong)); } else { Flat *= lim / tot; Flong *= lim / tot; } }   /* kart: la trasera agarra de lado antes que traccionar (no hace trompos al acelerar); al entrar muy rápido resbala un poco (pequeño derrape lateral) */
        // suspensión en el punto real; tracción/agarre aplicados cerca de la altura del centro de masas
        // (truco arcade para que no vuelque en cada curva, como en el original)
        const Fsus = V.mul(up, Fs), Ftire = V.add(V.mul(fw, Flong), V.mul(lat, Flat));
        const rT = V.madd(r, up, -V.dot(r, up) * 0.8);
        if (!(Number.isFinite(Fsus[0] + Fsus[1] + Fsus[2] + Ftire[0] + Ftire[1] + Ftire[2]) && Number.isFinite(r[0] + r[1] + r[2]))) {   // una rueda con un valor imposible (contacto degenerado): esa rueda no empuja en este paso (antes rompía toda la física)
          if (!this._nanW) this._nanW = { t: +(+hit.t).toFixed(3), n: (hit.n || []).map(x => +(+x).toFixed(3)).join(','), Fs: Fs, mu: mu, Flat: Flat, Flong: Flong, drive: drive, vLong: vLong, vLat: vLat, sup: w.surface };
          if (!this._nanWs && BRR.onPhysBreak) { this._nanWs = 1; try { BRR.onPhysBreak({ car: this.def && this.def.name, bad: 'rueda (evitado)', donde: 'rueda', rueda: JSON.stringify(this._nanW), modo: '', ruedas: this.W.map(q => (q.contact ? 1 : 0) + ':' + (q.surface || '')).join(' ') }); } catch (e) { } }   // avisa una vez para dar con la causa
          w.load = 0; continue; }
        F = V.add(F, V.add(Fsus, Ftire)); T = V.add(T, V.add(V.cross(r, Fsus), V.cross(rT, Ftire)));
        w.spinRate = vLong / w.radius; w.spin += w.spinRate * dt;
      }
      // drift: con gas el coche no se para al ir de lado (empuja en el sentido de la marcha) y no pasa de ~70° (se puede sujetar con contravolante)
      // drift B, arcade (como un kart o la lancha sobre el agua, pero en asfalto): el derrape empieza fácil a 30-50 km/h (freno de mano o
      // volante a fondo con gas), el coche va de lado y la trayectoria sigue casi recta girando poco a poco hacia la curva; el volante abre o cierra
      // el giro, el motor empuja igual aunque vaya muy cruzado, y se sale soltando el gas o con contravolante fuerte
      if (DB && grounded) { const hv = Math.hypot(this.v[0], this.v[2]), wy = V.dot(this.w, up), vH = [this.v[0], 0, this.v[2]];
        if (!DB.on) { DB.charge = Math.abs(inp.steer) > 0.55 && throttle > 0.6 ? DB.charge + dt : 0;
          if (hv > 8 && vf > 4 && (inp.handbrake || DB.charge > 0.2)) { DB.on = true; DB.side = Math.sign(inp.steer) || (wy > 0 ? -1 : 1); DB.offT = 0; DB.cT = 0; DB.t = 0; } }
        if (DB.on) { DB.t += dt; const into = inp.steer * DB.side;
          DB.offT = throttle < 0.2 ? DB.offT + dt : 0; DB.cT = into < -0.6 ? DB.cT + dt : 0;
          if (hv < 5.5 || DB.offT > 0.4 || DB.cT > 0.35 || Math.abs(beta) > 1.45) { DB.on = false; DB.exit = 0.6; }
          else { const rate = (0.5 + 0.6 * Math.max(-0.7, into)) * Math.min(1, hv / 10), betaT = -DB.side * (0.55 + 0.2 * Math.max(0, into) - 0.15 * Math.max(0, -into)) * Math.min(1, DB.t / 0.35);
            // la trayectoria: gira poco a poco hacia la curva (no hacia donde apunta el morro)
            const ang = -DB.side * rate * dt, ca = Math.cos(ang), sa2 = Math.sin(ang), vR = [vH[0] * ca + vH[2] * sa2, 0, -vH[0] * sa2 + vH[2] * ca];   // giro alrededor del eje vertical (positivo = a la izquierda)
            F = V.madd(F, V.sub(vR, vH), this.m / dt * 0.85);
            // el motor no pierde fuerza de lado: empuja en el sentido de la marcha
            const vmax = this.topSpeed * 0.9; if (throttle > 0.2 && hv < vmax) F = V.madd(F, V.mul(vH, 1 / Math.max(1, hv)), this.m * 4.2 * throttle); else F = V.madd(F, V.mul(vH, 1 / Math.max(1, hv)), -this.m * 1.2);
            // la carrocería: el ángulo de derrape (más volante hacia dentro = más de lado)
            const wyT = Math.max(-2.2, Math.min(2.2, -DB.side * rate + 3 * (betaT - beta))); T = V.madd(T, up, (wyT - wy) * this.I[1] * 5); } }
        DB.exit = Math.max(0, DB.exit - dt); DB.lat = DB.on ? 0.012 : DB.exit > 0 ? 1 - DB.exit / 0.6 * 0.9 : 1;   // al salir, las gomas vuelven a agarrar poco a poco (sin latigazo)
        }
      // ---------- drift nuevo ----------
      // Una sola idea: el volante manda en las dos cosas a la vez, cuánto se cruza el coche y cuánto cierra la curva. Hacia dentro, más ángulo y curva más
      // cerrada; suelto, un derrape medio que sigue la curva de la pista; contravolante, menos ángulo y se abre; a fondo, cambia de lado. Nunca trompea.
      // La velocidad se queda sola en la buena para derrapar (45-65 km/h): cuanto más cruzado, más despacio.
      if (DN && grounded) { const hv = Math.hypot(this.v[0], this.v[2]), wy = V.dot(this.w, up), vH = [this.v[0], 0, this.v[2]], RD = this.drRoad, st = inp.steer, C = DN_CAR[def.name] || DN_CAR.PANDA;
        // entrar: girar con gas un instante, un toque de freno de mano girando, o que el coche ya vaya cruzado
        if (!DN.on) { DN.ch = Math.abs(st) > 0.45 && throttle > 0.4 && hv > 8.5 ? DN.ch + dt : 0; DN.back = Math.min(1, DN.back + dt / 0.45);
          const hb = inp.handbrake && hv > 6 && (Math.abs(st) > 0.12 || Math.abs(wy) > 0.25), sl = Math.abs(beta) > 0.3 && hv > 7 && throttle > 0.2;
          if (vf > 3 && DN.back > 0.5 && (DN.ch > (0.16) || hb || sl)) { DN.on = true; DN.side = Math.abs(st) > 0.1 ? Math.sign(st) : sl ? -Math.sign(beta) : wy > 0 ? -1 : 1; DN.a = -beta; DN.w = DN.side * (hb ? 1.9 : 1); DN.t = 0; DN.out = 0; DN.rec = 0; DN.opp = 0; DN.wp = -wy; } }
        if (DN.on) { DN.t += dt; const sd = DN.side, x = st * sd, road = RD ? RD.k * hv : null;   // road: lo que gira la pista delante (rad/s, + a la derecha)
          // cuánto pide girar la pista hacia el lado del derrape (0 = recta, 1 = curva fuerte)
          const need = road == null ? 0.6 : Math.max(0, Math.min(1, road * sd * hv / 7)), gas = Math.min(1, throttle / 0.5);
          // ángulo: suelto 14° en recta y 30° en curva; hacia dentro hasta 48°; contravolante lo cierra y, a fondo, pasa al otro lado
          DN.rec = need < 0.15 && Math.abs(x) < 0.35 && !inp.handbrake ? Math.min(1.6, (DN.rec || 0) + dt) : 0;   // en recta y sin tocar el volante, se endereza solo
          DN.opp = x < -0.62 ? (DN.opp || 0) + dt : 0; const oth = road == null ? 0 : Math.max(0, Math.min(1, -road * sd * hv / 5.5)), cross = DN.opp > 0.34 - 0.2 * oth;   // cambiar de lado: contravolante mantenido (antes, si la pista ya gira hacia allí)
          const a0 = (0.24 + 0.28 * need) * (1 - 0.85 * Math.max(0, DN.rec - 0.5) / 1.1), aT = (cross ? -0.5 : x >= 0 ? a0 + (0.84 - a0) * x : a0 + x * (a0 - 0.1)) * C.ang;
          let tgt = sd * (aT > 0 ? aT * (0.25 + 0.75 * Math.max(gas, inp.handbrake ? 1 : 0)) : aT * Math.max(0.4, gas)); if (inp.handbrake) tgt += sd * 0.16; tgt = Math.max(-0.95, Math.min(0.95, tgt)) * Math.min(1, hv / 9);
          // el ángulo se mueve como un muelle bien amortiguado: con peso, sin tirones
          const kq = (cross ? 24 : 18) * C.agil, cq = 2 * Math.sqrt(kq) * 0.92; DN.w += ((tgt - DN.a) * kq - DN.w * cq) * dt; DN.w = Math.max(-3.2, Math.min(3.2, DN.w)); DN.a += DN.w * dt;
          if (DN.a * sd < -0.06 && cross) { DN.side = -sd; DN.opp = 0; }   // ya está al otro lado
          // trayectoria: aceleración de lado (m/s²) que pide el volante, más la curva de la pista; con el tope de agarre del neumático
          const mix = Math.min(1, DN.t / 0.3), base = road == null ? sd * 3.2 * Math.max(0, 1 + Math.min(0, x)) : Math.max(-12, Math.min(12, road * hv * 0.84)) * (1 - 0.35 * Math.abs(st)) + sd * 0.8 * need;
          let ay = base + st * 8.4 * C.giro; if (RD) ay += RD.push; ay = Math.max(-16, Math.min(16, ay)) * Math.min(1, hv / 7);
          const wpT = ay / Math.max(6, hv); DN.wp += (wpT - DN.wp) * Math.min(1, dt * 9); const wp = DN.wp;   // giro de la trayectoria (+ a la derecha)
          const an = -wp * dt, ca = Math.cos(an), sn = Math.sin(an), vR = [vH[0] * ca + vH[2] * sn, 0, -vH[0] * sn + vH[2] * ca]; F = V.madd(F, V.sub(vR, vH), this.m / dt);
          // velocidad: tira hacia la de crucero del derrape
          /* de lado y con gas el motor empuja: ir más cruzado apenas quita velocidad, y el tope es lo que da de sí la curva (antes cada cosa restaba por su lado, se quedaba en 50-60 km/h y encima frenaba) */
          const vC = RD ? Math.max(16.5, Math.sqrt(DN_LAT / Math.max(1e-4, RD.kv ?? Math.abs(RD.k)))) : 99, vT = Math.min(vC, C.v * 1.08 * (1 - 0.06 * Math.min(1, Math.abs(DN.a) / 0.85)) + (1 - need) * 1.2) + (this.nitroT > 0 ? 6 : 0), dir = V.mul(vH, 1 / Math.max(1, hv)); let ax = throttle > 0.05 ? (hv < vT ? Math.min(10.5, (vT - hv) * 2.4 + 1.2) * throttle : Math.max(-4, (vT - hv) * 0.6)) : -2.6;
          if (inp.handbrake && DN.t > 0.35) ax -= 2.2; if (braking) ax -= 6.5 * braking; ax -= Math.min(0, V.dot([0, -9.81, 0], V.norm(this.v))) * 0.85; F = V.madd(F, dir, this.m * ax);
          // la carrocería: sigue la trayectoria con el ángulo pedido (al entrar coge fuerza poco a poco)
          const wyT = Math.max(-3.8, Math.min(3.8, -wp - DN.w - 7 * (DN.a + beta))); T = V.madd(T, up, (wyT - wy) * this.I[1] * (5 + 7 * mix));
          DN.back = 0.02;
          // salir: recto y sin insistir, sin gas, o muy despacio
          DN.out = Math.abs(DN.a) < 0.11 && Math.abs(DN.w) < 0.6 ? DN.out + dt : (throttle < 0.1 && !inp.handbrake && Math.abs(DN.a) < 0.2) ? DN.out + dt : 0;
          if (DN.out > 0.14 || hv < 4 || Math.abs(beta) > 1.5) { DN.on = false; DN.ch = 0; DN.back = Math.abs(beta) < 0.2 ? 0.35 : 0.1; } }
        else if (hv > 5) { const ex = Math.max(0, Math.abs(beta) - 0.04); T = V.madd(T, up, (-this.steerAng * vf / 3.2 - wy) * this.I[1] * 3 * Math.min(1, 0.35 + ex * 4 + (1 - DN.back)));   // agarrado: obedece al volante y no culea al salir del derrape
          if (vf > DN_TOP && !(this.nitroT > 0)) F = V.madd(F, fwd, -this.m * Math.min(4, (vf - DN_TOP) * 0.8)); } }
      if (DR && grounded && this.drAssist) F = V.madd(F, this.drAssist, this.m);   // ayudas del modo drift (seguir en la pista, imán del tándem): las pone el juego
      // buggy lunar (giran las seis ruedas): al irse de lado en un bache daba un trompo sin remedio; ahora el morro vuelve solo hacia donde va
      if (this.todas == null) this.todas = this.W.length > 4 && this.W.every(w => w.steer);
      if (this.todas && vf > 4 && Math.abs(beta) > 0.05) { const wy = V.dot(this.w, up), ex = Math.sign(beta) * (Math.abs(beta) - 0.05); T = V.madd(T, up, (-ex * 9 - wy * Math.min(1, Math.abs(ex) * 5) * 2.5) * this.I[1] * (grounded ? 1 : 0.5)); }
      // GP, F1 y karting: el morro obedece al volante enseguida y se endereza al soltarlo (sin latigazos)
      if (FI && grounded > 1 && vf > 4 && !inp.handbrake) { const wy = V.dot(this.w, up), wT = -Math.sign(this.steerAng) * Math.min(Math.abs(Math.tan(this.steerAng)) * vf / this.wheelBase, this.latMax(vf) / vf); T = V.madd(T, up, (wT - wy) * this.I[1] * (this.kartMode ? 7 : 6) * Math.min(1, (vf - 4) / 6) * (offN ? 0.3 : 1)); }
      if (this.kartMode && grounded) { { const wr = V.dot(this.w, fwd); T = V.madd(T, fwd, -wr * this.I[2] * 6); }   // kart: amortigua el balanceo lateral (no se mece de lado a lado en las rectas)
        const ab = Math.abs(beta), wy = V.dot(this.w, up); if (ab > 0.1) T = V.madd(T, up, -wy * this.I[1] * 4.5 * Math.min(1, (ab - 0.1) * 5)); }   // kart: el derrape es corto y se recoge solo
      if (DR && !DB && !DN && grounded) { const ab = Math.abs(beta), hv = Math.hypot(this.v[0], this.v[2]), wy = V.dot(this.w, up);
        const fh = V.norm([fwd[0], 0, fwd[2]]), rh = V.norm([right[0], 0, right[2]]), sa = this.steerAng, wd = V.norm(V.add(V.mul(fh, Math.cos(sa)), V.mul(rh, Math.sin(sa))));
        const hbOn = inp.handbrake || this.dHold > 0;
        // estado de derrape: entra al cruzarse (gas a fondo girando, o freno de mano) y sale al enderezarse
        if (!this.dOn && ab > 0.2 && vf > 4) { this.dOn = true; this.dRamp = 0; } else if (this.dOn && ((ab < 0.07 && !inp.handbrake && !(this.dTr > 0) && !(Math.abs(inp.steer) > 0.5 && throttle > 0.3)) || vf < 2.5 || hv < 4)) this.dOn = false;
        if (!this.dOn) this.dWy0 = wy; this.dTr = Math.max(0, (this.dTr || 0) - dt);   /* al cambiar de lado (volante a fondo con gas) el derrape sigue al pasar por recto */
        this.dRamp = this.dOn ? Math.min(1, (this.dRamp || 0) + dt / 0.75) : 0; this.dSpd = Math.max(0, Math.min(1, (hv - 8) / 6)); const rp = this.dRamp * this.dRamp * (3 - 2 * this.dRamp);   /* dSpd: por debajo de ~50 km/h el derrape se va apagando: las gomas agarran y el coche sale con fuerza */   // entra suave: sin el último tirón al empezar el derrape
        if (!(this.dOn && inp.handbrake)) this.hbA = null;
        if (!this.dOn) this.dDir = null;
        if (this.dOn && hv > 4) {
          if (throttle > 0.3) { const u = [this.v[0] / hv, 0, this.v[2] / hv], dec = F[0] * u[0] + F[2] * u[2]; if (dec < 0) F = V.madd(F, u, -dec * 0.7 * Math.min(1, (this.dRamp || 0) * 1.5));   /* con gas, las gomas de lado no frenan el derrape (se quedaba clavado a ~48 km/h) */ }
          // el ángulo lo decide el gas (más gas = más de lado), el contravolante lo cierra y girar hacia dentro lo abre; sin gas se va enderezando.
          // La trayectoria NO va hacia donde apunta el morro: sigue casi recta y gira despacio hacia la curva (más si giras hacia dentro, menos con contravolante)
          const sg = Math.sign(beta) || 1, cs = Math.max(0, inp.steer * sg), into = Math.max(0, -inp.steer * sg);
          const kick = Math.min(1, (this.kickT || 0) / 0.3), thE = inp.handbrake || kick > 0 ? Math.max(throttle, 0.65) : throttle, A0 = 0.28 + 0.42 * thE + 0.3 * into + 0.22 * kick * (1 - cs);   // golpe de embrague: más ángulo un momento
          let mag = thE > 0.3 ? A0 - (A0 + 0.5) * cs * cs : ab * 0.45 - 0.45 * cs * cs; mag = Math.max(thE > 0.3 ? -0.7 : -0.3, Math.min(0.95, mag));
          if (mag < 0.05 && cs > 0.5) this.dTr = 0.7;   // cambio de lado en marcha: el derrape no se corta al pasar por recto   /* contravolante a fondo: el coche cruza al otro lado (cambio de dirección del derrape) */
          // freno de mano: mantiene el ángulo que lleva (el volante lo sigue ajustando un poco) y alarga el derrape sin acelerar
          if (inp.handbrake) { if (this.hbA == null) { this.hbA = Math.max(0.2, ab); this.hbV = hv; } if (cs < 0.5) mag = Math.max(mag, Math.min(1.0, this.hbA + 0.15 * into - 0.15 * cs)); }   /* (con contravolante a fondo también cambia de lado con el botón pulsado) */
          if (rp < 1) mag = ab + (mag - ab) * rp;   // al empezar, parte del ángulo que ya lleva
          mag *= this.dSpd;   // despacio se endereza solo
          const vH = [this.v[0], 0, this.v[2]], rate = Math.max(0.05, 0.32 + 0.45 * into - 0.3 * cs) * Math.min(1, hv / 10) * rp;
          const sw = (sg * mag - beta) * sg < -0.35 ? 1 : 0, wMax = sw ? 3.4 : 1.5 + 0.7 * rp;   // sw: está cruzando al otro lado
          let wyT = Math.max(-wMax, Math.min(wMax, sg * rate + (sw ? 4.6 : 3.2) * (sg * mag - beta))); if (rp < 1) wyT = (this.dWy0 || 0) * (1 - rp) + wyT * rp;   /* al empezar parte del giro que ya llevaba: sin parón ni tirón */
          T = V.madd(T, up, (wyT - wy) * this.I[1] * 7 * (0.6 + 0.4 * rp));   // la carrocería gira con la trayectoria y mantiene el ángulo
          // dirección de la marcha guardada: gira solo lo que diga el derrape (si un golpe la cambia de verdad, parte de la nueva)
          const cd = [vH[0] / hv, 0, vH[2] / hv]; if (!this.dDir || this.dDir[0] * cd[0] + this.dDir[2] * cd[2] < 0.94) this.dDir = cd;
          const ang = sg * rate * dt, ca = Math.cos(ang), sn = Math.sin(ang), d0 = this.dDir; this.dDir = [d0[0] * ca + d0[2] * sn, 0, -d0[0] * sn + d0[2] * ca];   // giro alrededor del eje vertical hacia el lado del morro
          this.dLock = 0.9 * rp * this.dSpd;
          if (inp.handbrake) { this.hbV = Math.max(0, this.hbV - 0.5 * dt); if (hv < this.hbV) F = V.madd(F, V.mul(vH, 1 / hv), this.m * Math.min(6, (this.hbV - hv) * 3)); if (kick > 0) F = V.madd(F, V.mul(vH, 1 / hv), this.m * 2.2 * kick); }   // sin acelerar: solo no deja que se pare (pierde ~1 m/s cada segundo)
          else if (throttle > 0.1 && hv < this.topSpeed * 0.97) F = V.madd(F, V.mul(vH, 1 / hv), this.m * 9.81 * 0.6 * throttle * Math.min(1, 3 * (1 - hv / (this.topSpeed * 0.97))));   /* con gas el derrape sigue ganando velocidad hasta casi la punta del coche (sin tope a media velocidad) */   // con gas empuja en el sentido de la marcha (estira el derrape)
          else if (throttle <= 0.1) F = V.madd(F, V.mul(vH, 1 / hv), -this.m * 2.5);   // sin gas pierde velocidad
        }
        if (throttle < 0.1 && vf > 1) F = V.madd(F, fh, -this.m * 9.81 * 0.05 * Math.min(1, vf / 4));   // sin gas retiene un poco (no de golpe)
        if (hbOn && hv > 5 && !this.dOn) T = V.madd(T, up, -inp.steer * this.I[1] * 1.3 * Math.min(1, hv / 12) * (this.dSlip || 0));   // freno de mano + volante (solo para empezar): cruza un poco la trasera
        if (ab > 1.25 && hv > 4) { const sgn = Math.sign(wy * beta) > 0 ? 1 : 0.4; T = V.madd(T, up, -wy * this.I[1] * 6 * sgn); } }   // seguro: que no trompee
      if (!grounded) { this.air = (this.air || 0) + dt; this.fallV = Math.min(this.fallV || 0, this.v[1]); }
      else { if ((this.air || 0) > 0.35) { this.landed = Math.max(this.landed || 0, -(this.fallV || 0)); this.landEv = -(this.fallV || 0); } this.lastAir = this.air || 0; this.air = 0; this.fallV = 0; }
      this.grounded = grounded;
      // en el agua lo que flota remonta los rápidos (en el original el agua no impide las subidas): anula la gravedad cuesta arriba
      // hélice / turbina: empuje directo sobre el casco (no depende del agarre)
      this.offN = offN; if (offN && this.topSpeed) { const vOff = this.topSpeed * (this.kartMode ? 0.36 : 0.38), ex = vf - vOff; if (ex > 0) F = V.madd(F, fwd, -this.m * (offN / nW) * Math.min(16, ex * 2)); }   /* fuera del asfalto la velocidad se queda en algo menos de la mitad de la punta */
      if (K.thrust && (grounded || this.nitroT > 0)) F = V.madd(F, fwd, drive * (K.boat && !wetN && !(this.onRamp > 0) ? 0.3 : 1)); if (this.onRamp > 0) this.onRamp -= dt;
      // el aerodeslizador/jet sube las cuestas con su turbina (compensa parte de la gravedad en subida)
      if (K.floats && !K.boat && grounded && throttle > 0.1 && fwd[1] > 0 && !wetN) F = V.madd(F, fwd, this.m * 9.81 * fwd[1] * 0.6 * throttle);
      if (wetN && throttle > 0.1 && fwd[1] > 0) F =V.madd(F, fwd, this.m * 9.81 * fwd[1] * 1.05 * throttle * wetN / nW);
      // sin ruedas: se gira con par (aerodeslizador, lancha, helicóptero)
      if (K.yaw && (grounded || K.fly)) {
        const wy = V.dot(this.w, up), dir = vf < -0.5 && !K.fly ? -1 : 1;
        const target = -inp.steer * K.yaw * Math.min(1, 0.35 + Math.abs(vf) / 10) * dir;
        T = V.madd(T, up, (target - wy) * this.I[1] * 5);
      }
      // helicóptero: mantiene la altura sobre el suelo y los objetos (E/Q o cruceta para subir/bajar)
      if (K.fly) {
        this.altOff = Math.max(-4, Math.min(30, this.altOff + (inp.climb || 0) * 6 * dt));
        const fh = V.norm([fwd[0], 0, fwd[2]]), rh = [-fh[2], 0, fh[0]];
        const gy = (x, z) => { const h = BRR.raycast(this.lvl, [x, this.p[1] + 40, z], [0, -1, 0], 140); return h ? this.p[1] + 40 - h.t : this.lvl.terrain(x, z); };
        this.flyT = (this.flyT || 0) - dt;
        if (this.flyT <= 0) { this.flyT = 0.1; const Q = [[this.p[0], this.p[2], 0], [this.p[0] + this.v[0] * 1.5, this.p[2] + this.v[2] * 1.5, 1], [this.p[0] + fh[0] * 12, this.p[2] + fh[2] * 12, 1]]; for (const k of [.3, .6, .9, 1.2]) Q.push([this.p[0] + this.v[0] * k, this.p[2] + this.v[2] * k, 0, 1]); this.techoY = null;
          /* puentes y túneles: si a su altura el paso está libre, lo que haya por encima no cuenta (antes se subía siempre por encima y no había manera de pasar por dentro) */
          const libre = (x, y, z) => { const o = [this.p[0], this.p[1] - .4, this.p[2]], d = V.sub([x, y, z], o), L = V.len(d); if (L < 1) return true; const h = BRR.raycast(this.lvl, o, V.mul(d, 1 / L), L + 2); return !h || h.t > L + 1; };
          this.flyG = Math.max(...Q.map(([x, z, , solo]) => { const no = solo ? -1e9 : null, alto = gy(x, z); if (alto < this.p[1] + .5) return no ?? alto; const h = BRR.raycast(this.lvl, [x, this.p[1], z], [0, -1, 0], 140); if (!h) return no ?? alto; const y0 = this.p[1] - h.t, u = BRR.raycast(this.lvl, [x, this.p[1], z], [0, 1, 0], 14), y1 = u ? this.p[1] + u.t : null; if (y1 != null && y1 - y0 < 4.5) return no ?? alto;
            if (!libre(x, y1 != null ? Math.min(this.p[1] - .4, (y0 + y1) / 2) : this.p[1] - .4, z)) return no ?? alto; if (y1 != null) this.techoY = Math.min(this.techoY == null ? 1e9 : this.techoY, y1); return no ?? y0; })); }
        // altura natural: el suelo de debajo se sigue como una ola larga (sube con tiempo, baja despacio) y la fuerza vertical entra y sale suave; solo es brusca si hay que librar algo o entrar en un túnel
        if (this.flyE == null || Math.abs(this.flyE - this.flyG) > 60) this.flyE = this.flyG; this.flyE += Math.max(-4.5 * dt, Math.min(14 * dt, this.flyG - this.flyE));
        const ia = this.flyY != null, gui = ia ? null : this.guiaFly(), wq = gui ? gui.w : 0, prisa = !!(gui && gui.den) || this.techoY != null; this.flyW = ia ? 0 : (this.flyW ?? wq) + (wq - (this.flyW ?? wq)) * Math.min(1, dt * (prisa ? 8 : 1.6)); if (gui) this.flyU = gui.y; const w = this.flyW;
        const tgt0 = Math.min(this.flyE + 6 + this.altOff, this.techoY != null ? Math.max(this.flyG + 1.8, this.techoY - 2.4) : 1e9), tgt = ia ? this.flyY : tgt0 + ((this.flyU ?? tgt0) - tgt0) * w, libra = this.p[1] < this.flyG + 2.2;
        const vyT = ia ? Math.max(-14, Math.min(18, (this.flyV || 0) + (tgt - this.p[1]) * 3)) : Math.max(-6 - 8 * w, Math.min(9 + 7 * w, (gui ? gui.v * w : 0) + (tgt - this.p[1]) * (prisa ? 3 : 1.3)));
        { const lim = ia ? 30 : prisa ? 28 : 8, a0 = Math.max(-lim, Math.min(libra ? 28 : lim * 1.3, (vyT - this.v[1]) * (ia || prisa ? 7 : 2.6))); this.flyA = ia ? a0 : (this.flyA || 0) + (a0 - (this.flyA || 0)) * Math.min(1, dt * (prisa || libra ? 25 : 7)); F[1] += this.m * (9.81 + this.flyA); }
        const thrust = (inp.throttle - inp.brake * 0.6) * 13 * this.m + (this.nitroT > 0 ? 7 * this.m : 0);
        F = V.madd(F, fh, thrust); F = V.madd(F, rh, -V.dot(this.v, rh) * this.m * 1.5);
        F = V.madd(F, [this.v[0], 0, this.v[2]], -0.26 * this.m);
        // actitud estable: se inclina un poco hacia donde avanza y hacia la curva
        const tf = inp.throttle - inp.brake * 0.6, dUp = V.norm(V.add(V.add([0, 1, 0], V.mul(fh, 0.22 * tf)), V.mul(rh, 0.25 * inp.steer)));
        const e = V.cross(up, dUp), wH = V.madd(this.w, up, -V.dot(this.w, up));
        T = V.add(T, V.mul(V.sub(V.mul(e, 60), V.mul(wH, 14)), this.I[0]));
      }
      // aire
      const sp = V.len(this.v); F = V.madd(F, this.v, -0.45 * sp);
      if (!grounded && !K.fly) { // un poco de control en el aire, como en el original
        T = V.add(T, V.mul(right, -inp.pitchAir * this.I[0] * 1.5));
      }
      if (this.kartMode && grounded >= 3 && vf > 8) { const wy = V.dot(this.w, up), want = -this.steerAng * vf / 2.2, over = Math.abs(wy) > Math.abs(want) * 1.15 + 0.15 || (wy * want < 0 && Math.abs(wy) > 0.3); if (over) T = V.add(T, V.mul(up, -(wy - want) * this.I[1] * 3.5 * Math.min(1, (vf - 8) / 12))); }   /* kart: no se cruza de lado él solo (gira lo que manda el volante; antes a veces hacía un trompo incontrolable) */
      if (CIV && grounded >= 3 && vf > 15) { const k = 2.2 * Math.min(1, (vf - 15) / 30), wy = V.dot(this.w, up); T = V.add(T, V.mul(up, -wy * this.I[1] * k * Math.max(0, 1 - Math.abs(inp.steer) * 0.6))); }   /* Cívico: estabilidad en recta a alta velocidad (no culea; al girar fuerte casi no actúa) */
      // "tilter" del original: par que devuelve el coche a la vertical cuando se inclina demasiado
      const tilt = V.cross(up, [0, 1, 0]), tl = V.len(tilt), upY = up[1];
      if (!K.fly && (upY < 0.94 || tl > 0.35)) {
        const k = (grounded ? 14 : 5) * Math.min(1, (1 - upY) * 2 + 0.2);
        const tw = upY < 0 ? V.cross(up, [0, 1, 0]).map((x, i) => x || (i === 2 ? 1 : 0)) : tilt;
        T = V.add(T, [tw[0] * this.I[0] * k, tw[1] * this.I[1] * k, tw[2] * this.I[2] * k]);
      }
      // motos de cross: ágiles. Se mantienen derechas (corrige el alabeo, en el suelo y en el aire), en el aire se nivelan hacia donde van y al caer de un salto no pierden la velocidad
      if (def.agile && !K.fly) { const wf = V.dot(this.w, fwd), rollE = V.dot(V.cross(up, [0, 1, 0]), fwd), kR = grounded ? 40 : 18;
        T = V.madd(T, fwd, (rollE * kR - wf * (grounded ? 9 : 5)) * this.I[2]);
        if (!grounded) { const hv = Math.hypot(this.v[0], this.v[2]), dir = hv > 3 ? V.norm(this.v) : [fwd[0], 0, fwd[2]], pitchE = V.dot(V.cross(fwd, V.norm([dir[0], dir[1] * 0.6, dir[2]])), right), wr = V.dot(this.w, right);
          /* en el aire: con el stick se inclina la moto hacia delante o hacia atrás hasta un tope (unos 50°) y al soltarlo se endereza sola. El gas y el freno ya no la inclinan:
             con el gas pisado durante el salto se ponía a dar vueltas y caía mal, y a los rivales no les pasaba */
          const pa = Math.max(-1, Math.min(1, inp.pitchSt || 0)) * 0.9, wa = pa ? Math.max(-1.2, Math.min(1.2, pa)) : 0; T = V.madd(T, right, ((pitchE - Math.sin(wa)) * 12 - wr * 3.4) * this.I[0]);
          this._airT = (this._airT || 0) + dt;
          if (brake > 0.05) { const k = Math.max(0, 1 - 1.6 * brake * dt); this.v[0] *= k; this.v[2] *= k; F[1] -= this.m * 9.81 * 0.9 * brake; this._airH = Math.hypot(this.v[0], this.v[2]); }   // frenar en el aire: corta el salto y baja antes
          else this._airH = Math.max(this._airH || 0, hv); }
        if (grounded && inp.wheelie > 0.3 && vf > 2) { const hf = V.norm([fwd[0], 0, fwd[2]]), want = V.norm(V.madd(hf, [0, 1, 0], 1.5 * inp.wheelie)), pe = V.dot(V.cross(fwd, want), right), wr = V.dot(this.w, right);   // caballito (stick hacia abajo): hasta unos 55°
          T = V.madd(T, right, (pe * 13 - wr * 5) * this.I[0]); }   /* (sube poco a poco, no de golpe) */
        if (grounded && Math.abs(vf) > 0.8) { const hb = inp.handbrake && vf > 3, wy = V.dot(this.w, up), lim = (hb ? 19 : 14) / Math.max(3, Math.abs(vf)), want = Math.max(-lim, Math.min(lim, -this.steerAng * vf / 1.35 * (hb ? 1.7 : 1))); T = V.madd(T, up, (want - wy) * this.I[1] * (hb ? 6 : 4)); 
          if (hb) { const hv = Math.hypot(this.v[0], this.v[2]), k = Math.max(0, 1 - 0.6 * dt); this.v[0] *= k; this.v[2] *= k;   // derrape (freno de mano): bloquea la trasera, la cola sale y la moto gira y frena; la trayectoria sigue al morro poco a poco (no se va recta hacia delante)
            if (hv > 1) { const hf = V.norm([fwd[0], 0, fwd[2]]), a = Math.min(1, 3.2 * dt), nx = this.v[0] / hv * (1 - a) + hf[0] * a, nz = this.v[2] / hv * (1 - a) + hf[2] * a, nl = Math.hypot(nx, nz) || 1, h2 = Math.hypot(this.v[0], this.v[2]); this.v[0] = nx / nl * h2; this.v[2] = nz / nl * h2; } } }   // giro ágil (despacio y rápido): sigue lo que pide el manillar
        else if (this._airT) { const hv = Math.hypot(this.v[0], this.v[2]), want = (this._airH || 0) * 0.95; if (this._airT > 0.25 && hv < want && hv > 0.5) { const k = want / hv; this.v[0] *= k; this.v[2] *= k; } this._airT = 0; this._airH = 0; } }
      // integración
      if (!F.every(Number.isFinite)) this._nanAt = 'fuerzas'; else if (!T.every(Number.isFinite)) this._nanAt = 'par';   // diagnóstico: dónde nace un valor imposible
      this.v = V.madd(this.v, F, dt / this.m);
      if (this.dLock && this.dDir && grounded) { const h2 = Math.hypot(this.v[0], this.v[2]), k = this.dLock; this.v[0] += (this.dDir[0] * h2 - this.v[0]) * k; this.v[2] += (this.dDir[2] * h2 - this.v[2]) * k; }   // drift A: la trayectoria la lleva el derrape, no el morro
      const Tl = mtv(R, T), wl = mtv(R, this.w);
      for (let i = 0; i < 3; i++) wl[i] += Tl[i] / this.I[i] * dt;
      this.w = mv(R, wl); this.w = V.mul(this.w, 1 - (grounded ? 1.5 : 0.4) * dt);
      this.p = V.madd(this.p, this.v, dt); this.q = BRR.Q.integrate(this.q, this.w, dt);
      if (!this._nanAt && !(Number.isFinite(this.p[0] + this.p[1] + this.p[2] + this.q[0] + this.q[1] + this.q[2] + this.q[3] + this.w[0] + this.w[1] + this.w[2]))) this._nanAt = 'integración';
      this.collide(dt);
      if (!this._nanAt && !(Number.isFinite(this.v[0] + this.v[1] + this.v[2] + this.w[0] + this.w[1] + this.w[2] + this.p[0] + this.p[1] + this.p[2]))) this._nanAt = 'choque con el mapa (' + this.contacts.length + ' contactos)';
      // tras un golpe contra el suelo, que no salga girando como una peonza: limita cabeceo/alabeo (el giro en planta se respeta)
      { const up2 = this.R ? BRR.mv(this.R, [0, 1, 0]) : [0, 1, 0], wy = V.dot(this.w, up2), wt = V.madd(this.w, up2, -wy), L = V.len(wt), mx = this.K && this.K.fly ? 3 : 2.6;
        if (L > mx) this.w = V.madd(V.mul(wt, mx / L), up2, wy); }
      // vuelco: recolocar tras 2,5 s boca abajo y casi quieto
      const R2 = this.R; if (R2[1][1] < 0.2 && V.len(this.v) < 3) this.upsideTime += dt; else this.upsideTime = 0;
      if (this.upsideTime > 2.5) this.recover();
      if (this.p[1] < -200) this.recover();
    }
    collide(dt) {
      const R = this.R;
      // muros invisibles en el borde del mapa (una celda hacia dentro)
      const edge = this.lvl.size / 256, lo = edge, hi = this.lvl.size - 2 * edge;
      const walls = [[1, 0, 0, lo], [-1, 0, 0, -hi], [0, 0, -1, lo], [0, 0, 1, -hi]];  // n·p >= d   (z del mundo es negativa)
      for (const sl of this.spheres) {
        const s = V.add(this.p, mv(R, sl));
        BRR.sphereContacts(this.lvl, s, this.sr, this.contacts, this.ghost ? BRR.THIN : null);
        for (const [nx, ny, nz, d] of walls) {
          const dist = nx * s[0] + nz * s[2] - d;
          if (dist < this.sr) this.contacts.push({ n: [nx, 0, nz], depth: this.sr - dist, p: [s[0] - nx * dist, s[1], s[2] - nz * dist] });
        }
        for (const c of this.contacts) {
          this.p = V.madd(this.p, c.n, c.depth * 0.9);
          const r = V.sub(c.p, this.p), vrel = V.add(this.v, V.cross(this.w, r)), vn = V.dot(vrel, c.n);
          if (vn >= 0) continue;
          const Rn = V.cross(r, c.n), IinvRn = this.invI(Rn), den = 1 / this.m + V.dot(c.n, V.cross(IinvRn, r));
          // contra el suelo (caída de un salto): rebote y poco rozamiento, para que el coche siga corriendo tras el golpe
          // en vez de frenar en seco; contra paredes: rozamiento normal
          const floor = c.n[1] > 0.6, e = floor ? (vn < -5 ? 0.22 : 0.1) : 0.25;
          const j = -(1 + e) * vn / den;
          this.applyImpulse(V.mul(c.n, j), r, floor ? 0.18 : 0.35);   // contra el suelo, poco giro (rebota sin dar vueltas de campana)
          const vt = V.madd(vrel, c.n, -vn), vtl = V.len(vt);
          if (vtl > 1e-3) { const jt = Math.min((floor ? 0.12 : 0.5) * j, vtl / den); this.applyImpulse(V.mul(vt, -jt / vtl), r); }
          if (c.n[1] < 0.6) { this.lastHit = Math.max(this.lastHit || 0, -vn); if (-vn > (this.hitV || 0)) { this.hitV = -vn; this.hitR = r; } }   // solo golpes contra paredes, no contra el suelo
        }
      }
    }
    invI(v) { const R = this.R, l = mtv(R, v); return mv(R, [l[0] / this.I[0], l[1] / this.I[1], l[2] / this.I[2]]); }
    applyImpulse(J, r, ang = 0.35) { this.v = V.madd(this.v, J, 1 / this.m); this.w = V.add(this.w, V.mul(this.invI(V.cross(r, J)), ang)); }
    recover() {
      const f = this.forward(); this.reset(this.p[0], this.p[2], Math.atan2(-f[0], -f[2]), this.p[1]);
    }
  };
  // red de seguridad: si la física de un coche se rompe (NaN/infinito, rarísimo pero colgaba la carrera en aiAt y en el sonido),
  // se vuelve al último estado bueno con el coche parado en vez de dejar que el fallo se propague
  { const step0 = BRR.Car.prototype.step, fin = a => a.every(Number.isFinite), ok = c => fin(c.p) && fin(c.v) && fin(c.w) && fin(c.q);
    BRR.Car.prototype.step = function (dt, inp) {
      if (ok(this)) this._good = { p: this.p.slice(), q: this.q.slice(), v: this.v.slice(), w: this.w.slice() };
      this._nanAt = ok(this) ? '' : 'fuera del paso (choque entre coches u objetos)';
      step0.call(this, dt, inp);
      if (!ok(this)) { try { const g0 = this._good || {}, r1 = a => a ? a.map(x => +(+x).toFixed(2)).join(',') : '?';   // diagnóstico (una vez): qué se rompió y cómo iba el coche justo antes, para dar con la causa
          if (BRR.onPhysBreak) BRR.onPhysBreak({ car: this.def && this.def.name, bad: ['p', 'v', 'w', 'q'].filter(k => !fin(this[k])).join('+'), donde: this._nanAt || '?', rueda: this._nanW ? JSON.stringify(this._nanW) : '', v: r1(g0.v), w: r1(g0.w), p: r1(g0.p), q: r1(g0.q), dt,
            inp: inp ? [inp.throttle, inp.brake, inp.steer, inp.handbrake ? 1 : 0, inp.nitro ? 1 : 0].map(x => +(+x || 0).toFixed(2)).join(',') : '', modo: (this.gpMode ? 'gp ' : '') + (this.kartMode ? 'kart ' : '') + (this.driftMode ? 'drift ' : '') + (this.dOn ? 'derrapando' : ''),
            ruedas: (this.W || []).map(w => (w.contact ? 1 : 0) + ':' + (w.surface || '')).join(' ') }); } catch (x) { } const g = this._good; if (g) { this.p = g.p.slice(); this.q = g.q.slice(); } this.v = [0, 0, 0]; this.w = [0, 0, 0];
        for (const w of this.W || []) for (const k in w) if (typeof w[k] === 'number' && !Number.isFinite(w[k])) w[k] = 0; }
    }; }
})();
