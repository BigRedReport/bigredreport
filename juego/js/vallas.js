// Vallas publicitarias, lonas y banderolas de Big Red Report: paneles con los diseños de vallas_img.js.
// BRR.valla(K, diseño, x0, y0, ancho, z, [alto], [dosCaras]) pone un diseño en un objeto propio (cara hacia +z, sin deformarlo).
"use strict";
(function () {
  const BRR = window.BRR, V = BRR.VALLAS, { kit, cyl } = BRR.PROC_KIT, W = [0.9, 0.9, 0.88], ST = [0.5, 0.52, 0.55], DK = [0.13, 0.13, 0.14], WOOD = [0.42, 0.29, 0.19], RED = [0.62, 0.05, 0.06];
  // una sola textura para todas las vallas del circuito (no se sube ni se borra con cada malla)
  const TEX = { w: V.w, h: V.h, data: null, smooth: 1, shared: 1, gl: null };
  BRR.vallasReady = (async () => { try { const im = new Image(); im.src = V.src; await im.decode(); const c = document.createElement('canvas'); c.width = V.w; c.height = V.h; const g = c.getContext('2d'); g.drawImage(im, 0, 0); TEX.data = new Uint8Array(g.getImageData(0, 0, V.w, V.h).data.buffer); V.src = null; } catch (e) { } })();
  const grp = K => { if (!TEX.data) return null; K.mb.textures.set('VALLAS', TEX); return K.mb.group('tex:VALLAS'); };
  // cara suelta: puntos [x, y, z] y sus sitios en el diseño (0..1), en sentido contrario a las agujas vista de frente
  const face = (K, n, P, U) => { const g = grp(K), [u, v, w, h] = V.uv[n]; if (!g) { K.quad(...P, RED, false); return; } for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...P[k]); g.uv.push(u + U[k][0] * w, v + U[k][1] * h); g.lay.push(0); } };
  const R4 = [[0, 1], [1, 1], [1, 0], [0, 0]], asp = n => V.uv[n][4], back = p => [-p[0], p[1], -p[2]];
  BRR.valla = (K, n, x0, y0, w, z, h = w / asp(n), both = 0) => { const P = [[x0, y0, z], [x0 + w, y0, z], [x0 + w, y0 + h, z], [x0, y0 + h, z]]; face(K, n, P, R4); if (both) face(K, n, P.map(back), R4); return h; };
  const valla = BRR.valla, O = {}, def = (n, label, fp, build) => { O[n] = { label, fp, build, merge: true, mx: 1, hide: 1 }; };
  // panel con marco: el fondo va separado del dibujo para que no parpadee de lejos
  const panel = (K, n, cx, y0, w, z = 0) => { const h = w / asp(n); K.box(cx - w / 2 - 0.05, y0 - 0.05, z - 0.16, cx + w / 2 + 0.05, y0 + h + 0.05, z - 0.06, DK, false); valla(K, n, cx - w / 2, y0, w, z); return h; };

  // ---------- vallas a ras de pista (6 m) ----------
  const ras = L => () => { const K = kit(), w = 5.96 / L.length; L.forEach((n, i) => panel(K, n, -2.98 + w * (i + 0.5), 0.14, w - (L.length > 1 ? 0.12 : 0))); for (const x of [-2.6, 2.6]) K.box(x - 0.05, 0, -0.36, x + 0.05, 1.05, -0.16, ST, false); return K; };
  [['largo'], ['ancho'], ['normal', 'colgado'], ['largo'], ['chico', 'normal'], ['largo'], ['ancho'], ['colgado', 'chico']].forEach((L, i) => def('PUBLI_' + (i + 1), 'Valla de pista', [-3, 3, -0.4, 0.1], ras(L)));
  // ---------- carteles con postes ----------
  const poste = (L, ws, y0 = 0.9) => () => { const K = kit(), tot = ws.reduce((a, b) => a + b, 0) + 0.25 * (L.length - 1); let x = -tot / 2, top = 0; L.forEach((n, i) => { top = Math.max(top, panel(K, n, x + ws[i] / 2, y0, ws[i])); x += ws[i] + 0.25; }); for (const s of [-1, 1]) K.box(s * tot * 0.4 - 0.07, 0, -0.3, s * tot * 0.4 + 0.07, y0 + top * 0.92, -0.16, ST, false); return K; };
  [[['normal'], [5.6]], [['cuadro'], [3.2]], [['colgado'], [5]], [['chico'], [5.2]], [['cartel'], [4.1]], [['largo'], [6], 1.4], [['ancho'], [6], 1.2], [['alto', 'alto'], [1.45, 1.45]]].forEach((a, i) => def('KCARTEL_' + (i + 1), 'Cartel publicitario', [-3, 3, -0.3, 0.1], poste(...a)));
  // ---------- vallas grandes de carretera ----------
  const grande = (n, w) => () => { const K = kit(), h = w / asp(n), y = 2.8; for (const x of [-3, 0, 3]) K.box(x - 0.15, 0, -0.5, x + 0.15, y + h * 0.95, -0.2, WOOD); K.box(-w / 2, y - 0.5, -0.2, w / 2, y - 0.4, 0.5, WOOD, false); panel(K, n, 0, y, w); return K; };
  def('VALLAP_1', 'Valla publicitaria', [-4.6, 4.6, -0.5, 0.5], grande('cartel', 8.2)); def('VALLAP_2', 'Valla publicitaria', [-4.6, 4.6, -0.5, 0.5], grande('normal', 9.2)); def('VALLAP_3', 'Valla publicitaria', [-4.6, 4.6, -0.5, 0.5], grande('colgado', 8.8));
  // ---------- banderolas: pluma, lona estrecha y pendón ----------
  const cv = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, b] = [T[i], T[i + 1]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); };
  const TOP = V.pluma.top, BOT = V.pluma.bot, XS = V.pluma.xs;
  def('BANDE_R', 'Bandera de pluma', [-0.1, 2.1, -0.2, 0.2], () => { const K = kit(), H = 3.9, w = H * asp('pluma'), y0 = 0.55; cyl(K, 0.05, 0, 0.045, 0.035, 0, y0 + H * 0.75, 5, DK, false); K.box(-0.3, 0, -0.3, 0.4, 0.08, 0.3, DK, false);
    for (let i = 0; i + 1 < XS.length; i++) { const a = XS[i], b = XS[i + 1], U = [[a, cv(BOT, a)], [b, cv(BOT, b)], [b, cv(TOP, b)], [a, cv(TOP, a)]], P = U.map(([u, v]) => [u * w, y0 + (1 - v) * H, 0.05 + u * 0.12]); face(K, 'pluma', P, U); const Q = [P[1], P[0], P[3], P[2]].map(p => [p[0], p[1], p[2] - 0.03]), g = K.mb.group('COLOR'); for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...Q[k]); g.col.push(...RED); g.lay.push(0); } } return K; });
  def('BANDE_A', 'Lona vertical', [-0.9, 0.9, -0.2, 0.2], () => { const K = kit(), w = 1.55, h = w / asp('fino'); for (const x of [-0.85, 0.85]) cyl(K, x, 0, 0.04, 0.04, 0, 4, 5, ST, false); K.box(-0.85, 3.9, -0.03, 0.85, 3.96, 0.03, ST, false); valla(K, 'fino', -w / 2, 3.86 - h, w, 0.04, h, 1); return K; });
  def('BANDE_M', 'Pendón', [-1, 1, -0.2, 0.2], () => { const K = kit(), w = 1.9, h = w / asp('punta'), y1 = 4.1; cyl(K, 0, -0.12, 0.05, 0.05, 0, y1 + 0.15, 5, ST, false); K.box(-w / 2 - 0.1, y1, -0.04, w / 2 + 0.1, y1 + 0.07, 0.04, DK, false); K.box(-0.04, y1, -0.14, 0.04, y1 + 0.07, 0, DK, false);
    const [l, r, m, e, t] = V.punta, p = (u, v, z) => [(u - 0.5) * w, y1 - v * h, z]; for (const s of [1, -1]) { const q = L => { const P = L.map(([u, v]) => p(u, v, 0.05)); face(K, 'punta', s > 0 ? P : P.map(back), L); }; q([[l, m], [t, e], [t, 0.01], [l, 0.01]]); q([[t, e], [r, m], [r, 0.01], [t, 0.01]]); } return K; });
  Object.assign(BRR.PROC_OBJS, O);
})();
