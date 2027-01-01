// Datos del menú original: tarjetas de circuito (VIEW.RAW), fondos (.SCN), textos en español (TOURN.SPA),
// orden del torneo y pistas de música/presentación del CD (TOURN.TXT)
"use strict";
(function () {
  const BRR = window.BRR;
  const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ';
  const dos = b => { let s = ''; for (const c of b) s += c < 128 ? String.fromCharCode(c) : CP850[c - 128]; return s; };
  BRR.dosText = dos;
  // imagen RAW 320×200 con paleta VGA de 768 bytes delante -> dataURL
  BRR.rawToURL = function (d) {
    if (!d || d.length < 64768) return null;
    const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d'), im = g.createImageData(320, 200);
    for (let i = 0; i < 64000; i++) { const p = d[768 + i] * 3; im.data[i * 4] = (d[p] & 63) * 255 / 63; im.data[i * 4 + 1] = (d[p + 1] & 63) * 255 / 63; im.data[i * 4 + 2] = (d[p + 2] & 63) * 255 / 63; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    return BRR.menuImg === 'hd' ? BRR.upscaleURL(c) : c.toDataURL();
  };
  // escalado de pixel art (Scale2x/EPX, ×2): redondea los bordes de letras y siluetas sin emborronar;
  // luego el navegador lo muestra suavizado
  function scale2x(src, w, h) {
    const dst = new Uint32Array(w * h * 4), W2 = w * 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = src[y * w + x], A = y > 0 ? src[(y - 1) * w + x] : P, B = x < w - 1 ? src[y * w + x + 1] : P, C = x > 0 ? src[y * w + x - 1] : P, D = y < h - 1 ? src[(y + 1) * w + x] : P;
      let o0 = P, o1 = P, o2 = P, o3 = P;
      if (C === A && C !== D && A !== B) o0 = A; if (A === B && A !== C && B !== D) o1 = B; if (D === C && D !== B && C !== A) o2 = C; if (B === D && B !== A && D !== C) o3 = D;
      const i = y * 2 * W2 + x * 2; dst[i] = o0; dst[i + 1] = o1; dst[i + W2] = o2; dst[i + W2 + 1] = o3;
    }
    return dst;
  }
  BRR.scale2xRGBA = (u8, w, h) => new Uint8Array(scale2x(new Uint32Array(u8.buffer, u8.byteOffset, w * h), w, h).buffer);
  // texturas nítidas (×4, ×2 en Android): Scale2x, un suavizado que respeta los bordes (filtro bilateral: solo mezcla colores parecidos,
  // quita la escalera sin emborronar el dibujo) y otro Scale2x. Mismo dibujo del original, con bordes limpios a más resolución
  function bilateral(u8, w, h) {
    const o = new Uint8Array(u8.length), K = 1 / (2 * 11 * 11), LUT = bilateral.L || (bilateral.L = Float32Array.from({ length: 12200 }, (_, q) => Math.exp(-q * 16 * K)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r0 = u8[i], g0 = u8[i + 1], b0 = u8[i + 2], a0 = u8[i + 3] > 127; let R = 0, G = 0, B = 0, S = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy < 0 ? 0 : y + dy >= h ? h - 1 : y + dy;
        for (let dx = -1; dx <= 1; dx++) { const xx = x + dx < 0 ? 0 : x + dx >= w ? w - 1 : x + dx, j = (yy * w + xx) * 4; if ((u8[j + 3] > 127) !== a0) continue;
          const dr = u8[j] - r0, dg = u8[j + 1] - g0, db = u8[j + 2] - b0, wgt = LUT[(dr * dr + dg * dg + db * db) >> 4] * (dx || dy ? (dx && dy ? 0.35 : 0.6) : 3);
          R += u8[j] * wgt; G += u8[j + 1] * wgt; B += u8[j + 2] * wgt; S += wgt; } }
      o[i] = R / S + .5; o[i + 1] = G / S + .5; o[i + 2] = B / S + .5; o[i + 3] = u8[i + 3]; }
    return o;
  }
  BRR.texUp = function (u8, w, h) {
    const lite = /Android|iPhone|iPad/i.test(navigator.userAgent) || (BRR.maxTex && BRR.maxTex < w * 4);
    let d = BRR.scale2xRGBA(u8, w, h); w *= 2; h *= 2; d = bilateral(d, w, h);
    if (!lite) { d = BRR.scale2xRGBA(d, w, h); w *= 2; h *= 2; }
    return { data: d, w, h };
  };
  BRR.upscaleURL = function (c) {
    try {
      const w = c.width, h = c.height, src = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer.slice(0));
      const s2 = scale2x(src, w, h), o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2;
      const g = o.getContext('2d'), im = g.createImageData(w * 2, h * 2); new Uint32Array(im.data.buffer).set(s2); g.putImageData(im, 0, 0);
      return o.toDataURL();
    } catch (e) { return c.toDataURL(); }
  };
  // ficheros de textos: bloque = línea en blanco, ID, líneas "@..." de posición y el texto (\ = salto de línea)
  function parseStrings(txt) {
    const out = {}, L = txt.split(/\r?\n/); let id = null, buf = [];
    const flush = () => { if (id) out[id] = buf.join(' ').replace(/\s*\\\s*/g, '\n').replace(/[ \t]+/g, ' ').trim(); id = null; buf = []; };
    for (const l of L) {
      if (/^;/.test(l)) continue;
      if (!l.trim()) { flush(); continue; }
      if (!id && /^[A-Z0-9_]+\s*$/.test(l.trim())) { id = l.trim(); continue; }
      if (id && !/^@/.test(l.trim())) buf.push(l.trim());
    }
    flush(); return out;
  }
  BRR.loadFront = async function (files) {
    const F = { tracks: [], series: [], str: {}, bg: {} };
    const W = files.has('TOURN.WAP') ? await files.archive('TOURN.WAP') : new Map();
    // el original trae los nombres y descripciones de los circuitos en español, inglés, francés, alemán e italiano: se usan los del idioma elegido
    const strs = {}; for (const l of ['SPA', 'ENG', 'FRE', 'GER', 'ITA']) if (W.get('TOURN.' + l)) try { strs[l] = parseStrings(dos(W.get('TOURN.' + l))); } catch (e) { }
    F.setLang = lg => { const w = { es: 'SPA', en: 'ENG', fr: 'FRE', de: 'GER', it: 'ITA' }[lg] || 'ENG', k = strs[w] ? w : strs.ENG ? 'ENG' : Object.keys(strs)[0], S = strs[k] || {}, all = Object.values(strs); F.str = S; F.lang = 'TOURN.' + k;
      const DIF = [[/^(F[áa]cil|Easy)/i, 1], [/^(Mediano|Medium)/i, 2], [/^(Duro|Hard)/i, 3]];
      for (const t of F.tracks) { if (t.custom) continue; const g = id => S[id] || (strs.SPA || {})[id] || (strs.ENG || {})[id] || '';
        t.place = g(t.glb); { const q = t.place.replace(/[áéíóúñüàèìòùâêîôûäöçß]/g, ''); if (q !== t.place && q === q.toUpperCase()) t.place = t.place.toUpperCase(); }   /* «JAPóN», «áRTICO»: el original no tenía mayúsculas acentuadas */
        t.diff = 2; for (const L of [strs.SPA, strs.ENG]) { const d = L && DIF.find(x => x[0].test(L[t.vie] || '')); if (d) { t.diff = d[1]; break; } }
        t.desc = g(t.vie).replace(/^[\p{L}]{3,14}(\s*-|:)\s*/u, '').replace(/^\p{Ll}/u, c => c.toUpperCase()); if (t.fijo) { t.desc = t.fijo; t.place = 'San Francisco'; } if (t.nuevo) { const D = t.nuevo; t.place = D.nombre[lg] || D.nombre.en; t.desc = D.texto; t.diff = D.dif; } }
      /* en portugués, neerlandés y polaco el original no tenía textos: se traducen los españoles */ if (/^(pt|nl|pl)$/.test(lg) && strs.SPA && BRR.I18N[lg]) for (const t of F.tracks) if (!t.custom && !t.nuevo && !t.fijo && strs.SPA[t.glb]) { const e = strs.SPA[t.glb], PD = BRR.I18N[lg].dict, U = e.toUpperCase(), q = PD[e] || PD[U] || PD[U[0] + U.slice(1).toLowerCase()] || BRR.t(e); if (q) t.place = q; }
      /* todos con las mismas letras (el original mezclaba «Kenia» y «CHILE»); en la bola del mundo, siempre el país, también en las ciudades */
      const PA = { CITY3: 'CITY2', CITY5: 'DIRT2', CITY6: 'CITY4', CITY7: 'RUF3', WATER4: 'CITY4', WATER5: 'DIRT1' }; for (const t of F.tracks) if (!t.custom) t.place = (t.place || '').toLocaleUpperCase(lg); for (const t of F.tracks) if (!t.custom) { const c = PA[t.id] && F.tracks.find(x => x.id === PA[t.id]); t.pais = c ? c.place : t.place; } };
    const T = W.get('TOURN.TXT') ? BRR.text(W.get('TOURN.TXT')).replace(/;[^\n]*/g, '') : '';
    const num = t => { const n = t[0] === '-'; t = t.replace('-', ''); const v = t[0] === '&' ? parseInt(t.slice(1), 16) : parseInt(t, 10); return n ? -v : v; };
    for (const m of T.matchAll(/^\s*track\s+(\w+)\s+(\w+)\s+(\w+)\s+(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?&?\w+)\s*,\s*(-?&?\w+)\s*,\s*(-?\w+)/gm))
      if (files.has(m[1] + '.LEV')) { const X = num(m[7]), Y = num(m[8]), pl = num(m[9]);
        // posición en el globo del original: longitud = 308° − X, latitud = 90° − Y (65536 = 360°); planeta 1-3 = Marte/Venus/Luna
        F.tracks.push({ id: m[1], glb: m[2], vie: m[3], intro: +m[5], music: +m[6], planet: pl, lon: 308 - X / 65536 * 360, lat: 90 - Y / 65536 * 360 }); }
    // torneos: bloques "tourn N ... need K ... use X"
    for (const m of T.matchAll(/tourn\s+(\d+)([\s\S]*?)(?=tourn\s+\d+|endalltourn)/g)) {
      const need = +((m[2].match(/need\s+(\d+)/) || [0, 1])[1]), use = [...m[2].matchAll(/use\s+(\w+)/g)].map(x => x[1]).filter(n => files.has(n + '.LEV'));
      if (use.length) F.series.push({ n: +m[1], need, use });
    }
    const pm = T.match(/network[\s\S]*?points\s+([\d,\s]+)/); F.points = pm ? pm[1].split(/[\s,]+/).filter(Boolean).map(Number) : [10, 5, 3, 2, 1, 0];
    // circuitos que no estén en TOURN.TXT (por si acaso)
    /* mapas nuevos hechos aquí (brasil.js…) */ for (const id in BRR.MAPAS || {}) { const D = BRR.MAPAS[id]; if (!files.has(id + '.LEV')) continue; const M = F.tracks.find(t => t.id === D.musica); F.tracks.push({ id, glb: '', vie: '', intro: D.sinIntro ? 0 : (F.tracks.find(t => t.id === D.voz) || {}).intro || 0, music: M ? M.music : 0, planet: 0, lon: D.globo[0], lat: D.globo[1], nuevo: D }); }
    /* campeonato: los de 1995 siguen en su serie y los añadidos (con San Francisco, que entonces no salía) rellenan hasta 5 por serie; los más difíciles, en la última, que acaba en la Luna como siempre */
    [['DIRT4', 'WATER4'], ['CITY5', 'DIRT5'], ['CITY6'], ['CITY7'], ['WATER5'], [], ['CITY3', 'SNOW4', 'RUF4', 'RUF5', 'WATER6']].forEach((M, i) => { const s = F.series[i]; if (!s) return; M = M.filter(n => files.has(n + '.LEV') && !F.series.some(q => q.use.includes(n))); if (i === 6) s.use.unshift(...M); else s.use.push(...M); });
    for (const n of files.list('.LEV').map(n => n.replace('.LEV', ''))) if (!n.startsWith('TEST') && !F.tracks.find(t => t.id === n)) { const US = n === 'CITY3' && F.tracks.find(t => t.id === 'CITY2'); F.tracks.push(US ? { id: n, glb: US.glb, vie: '', intro: US.intro, music: US.music, planet: 0, lon: -122.4, lat: 37.8, fijo: 'San Francisco. El mapa que el juego de 1995 dejó sin terminar: calles en cuesta y dos rampas para saltar la avenida.' } : { id: n, glb: '', vie: '', intro: 0, music: 0 }); }   // CITY3, sin ficha en el original: San Francisco, con la voz y la música de la otra ciudad de EE. UU.
    // imágenes de los circuitos y fondos de pantalla
    F.setLang(BRR.lang ? BRR.lang() : 'es');
    for (const t of F.tracks) {
      try { const A = await files.archive(t.id + '.LEV'); t.view = t.nuevo ? (BRR.MAPAS_COVER || {})[t.id] : t.id === 'CITY3' && BRR.CITY3_COVER || BRR.rawToURL(A.get('VIEW.RAW'));
        const tx = A.get(t.id + '.TXT'); if (tx) { const s = BRR.text(tx).replace(/;[^\n]*/g, ''); t.cars = [...s.matchAll(/^\s*car\s+(\w+)/gm)].map(x => x[1].toUpperCase()).slice(0, 2).filter(n => n !== 'FEHELI' && files.has(n + '.VHC')); /* Mínimo 50 retirado de momento */   /* también el Mínimo 50 (Mini R50) donde sale el Mini */   // el original deja elegir los 2 primeros (el 3º es el helicóptero de cámara u oculto) if (/^MOON/.test(t.id) && files.has('UFO.VHC') && !t.cars.includes('UFO')) t.cars.push('UFO');   // y el ovni en los planetas
          t.laps = +((s.match(/^\s*laps\s+(\d+)/m) || [0, 3])[1]); }
      } catch (e) { }
    }
    try { F.world = await BRR.buildWorldMap(files); } catch (e) { console.error(e); F.world = null; }
    F.planets = {}; for (const [k, w] of [[1, 'marte'], [2, 'venus'], [3, 'luna']]) try { F.planets[k] = await BRR.buildWorldMap(files, w); } catch (e) { }
    for (const [k, scn, raw] of [['menu', 'GAMESCN', 'GAMESCN.RAW'], ['team', 'LOGOSCN', 'TEAM.RAW'], ['tune', 'CHOOSCN', 'CONFIG4B.RAW'], ['results', 'RESULSCN', 'RESULSCN.RAW'], ['options', 'OPTSCN', 'OPTSCN.RAW'], ['load', 'LANDSCN', 'LANDSCN.RAW'], ['bye', 'BYESCN', 'BYESCN.RAW']]) {
      try { if (files.has(scn + '.SCN')) F.bg[k] = BRR.rawToURL((await files.archive(scn + '.SCN')).get(raw)); } catch (e) { }
    }
    return F;
  };
})();
// ---------- bolas del mundo, Marte, Venus y la Luna: mapas propios de una pieza (globos_data.js) ----------
(function () {
  const BRR = window.BRR;
  BRR.buildWorldMap = async function (files, which = 'tierra') {
    const src = BRR.GLOBOS && BRR.GLOBOS[which]; if (!src) return null;
    const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('globo ' + which)); im.src = src; });
    const c = document.createElement('canvas'), W = c.width = im.naturalWidth, H = c.height = im.naturalHeight, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { W, H, img: g.getImageData(0, 0, W, H).data };
  };
  // globo que gira hasta un punto (lon/lat en grados) y marca los circuitos
  BRR.Globe = class {
    constructor(canvas, map) { this.c = canvas; this.g = canvas.getContext('2d'); this.map = map; this.lon = 0; this.lat = 20; this.tLon = 0; this.tLat = 20; this.marks = []; this.sel = null; this.run = false; }
    focus(lon, lat) { if (!isFinite(lon) || !isFinite(lat)) { lon = this.lon + 40; lat = 15; } if (!isFinite(this.lon)) this.lon = 0; if (!isFinite(this.lat)) this.lat = 20; this.drawn = false; this.tLon = lon; this.tLat = Math.max(-60, Math.min(60, lat)); this.start(); }
    start() { if (this.run) return; this.run = true; let last = performance.now(); const step = t => { if (!this.c.isConnected || this.c.offsetParent === null) { this.run = false; return; } const dt = Math.min(0.05, (t - last) / 1000); last = t; this.frame(dt); requestAnimationFrame(step); }; requestAnimationFrame(step); }
    frame(dt) {
      let d = this.tLon - this.lon; while (d > 180) d -= 360; while (d < -180) d += 360;
      this.lon += d * Math.min(1, dt * 3); this.lon = ((this.lon + 180) % 360 + 360) % 360 - 180; this.tLon = this.lon + d * (1 - Math.min(1, dt * 3)); this.lat += (this.tLat - this.lat) * Math.min(1, dt * 3);
      if (Math.abs(d) < 0.05 && Math.abs(this.tLat - this.lat) < 0.05 && this.drawn) return; this.drawn = true;
      const N = this.c.width, g = this.g, im = g.createImageData(N, N), r = N / 2 - 2, M = this.map, la = this.lat * Math.PI / 180, ca = Math.cos(la), sa = Math.sin(la), lo0 = this.lon;
      for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        const x = (px - N / 2) / r, y = (N / 2 - py) / r, q = x * x + y * y; if (q > 1) continue;
        const z = Math.sqrt(1 - q), y2 = y * ca + z * sa, z2 = -y * sa + z * ca;   // inclinar
        const lat = Math.asin(Math.max(-1, Math.min(1, y2))) * 180 / Math.PI, lon = Math.atan2(x, z2) * 180 / Math.PI + lo0;
        // el color, mezclando los cuatro puntos de alrededor (sin escalones)
        const fu = (lon + 180) / 360 * M.W - 0.5, fv = Math.max(0, Math.min(M.H - 1.001, (90 - lat) / 180 * M.H - 0.5)), u0 = Math.floor(fu), v0 = Math.floor(fv), a = fu - u0, b = fv - v0, U0 = ((u0 % M.W) + M.W) % M.W, U1 = (U0 + 1) % M.W, o = (py * N + px) * 4;
        const p0 = (v0 * M.W + U0) * 4, p1 = (v0 * M.W + U1) * 4, p2 = p0 + M.W * 4, p3 = p1 + M.W * 4, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, I = M.img;
        const sh = 0.45 + 0.55 * Math.max(0, x * -0.4 + y * 0.45 + z * 0.8);
        im.data[o] = (I[p0] * w0 + I[p1] * w1 + I[p2] * w2 + I[p3] * w3) * sh; im.data[o + 1] = (I[p0 + 1] * w0 + I[p1 + 1] * w1 + I[p2 + 1] * w2 + I[p3 + 1] * w3) * sh; im.data[o + 2] = (I[p0 + 2] * w0 + I[p1 + 2] * w1 + I[p2 + 2] * w2 + I[p3 + 2] * w3) * sh; im.data[o + 3] = 255;
      }
      g.clearRect(0, 0, N, N); g.putImageData(im, 0, 0);
      // marcas de circuitos (por delante del globo)
      for (const m of (this.noMarks ? [] : this.marks)) {
        const lat = m.lat * Math.PI / 180, lon = (m.lon - lo0) * Math.PI / 180, x = Math.cos(lat) * Math.sin(lon), y0 = Math.sin(lat), z0 = Math.cos(lat) * Math.cos(lon);
        const y = y0 * ca - z0 * sa, z = y0 * sa + z0 * ca; if (z < 0.05) continue;
        const sx = N / 2 + x * r, sy = N / 2 - y * r, on = m === this.sel;
        g.beginPath(); g.arc(sx, sy, on ? 6 : 3.5, 0, 7); g.fillStyle = on ? '#ffd23f' : m.c || '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke();
        if (on) { g.font = 'bold 12px system-ui'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(m.name, sx + 9, sy + 4); g.fillText(m.name, sx + 9, sy + 4); }
      }
      g.beginPath(); g.arc(N / 2, N / 2, r, 0, 7); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
    }
  };
})();
