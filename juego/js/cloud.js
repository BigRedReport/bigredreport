// Servicios en la nube sin servidor propio (buzones públicos MQTT + GitHub):
//  · clasificaciones de contrareloj: cada piloto guarda SU mejor tiempo en su propio mensaje retenido (lb/CIRCUITO/ID),
//    así nadie borra los tiempos de los demás; se publica en todos los buzones y se lee de varios a la vez.
//    Una tarea de GitHub copia además todo cada hora a datos/lb.json (la web y el juego lo leen como copia de seguridad).
//  · avisos de fallos automáticos: el error se deja en err/HUELLA y la misma tarea de GitHub lo convierte en un aviso (issue).
//  · comprobar si hay versión nueva (Releases de GitHub).
"use strict";
(function () {
  const BRR = window.BRR;
  const BROKERS = window.BRR_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const T = 'bigredracing/v1/', REPO = 'BigRedReport/bigredreport', SITE = 'https://bigredreport.github.io/bigredreport/';
  const ID = (() => { let v = null; try { v = localStorage.getItem('brr_pid'); } catch (e) { }
    if (!v) { v = Math.random().toString(36).slice(2, 10); try { localStorage.setItem('brr_pid', v); } catch (e) { } } return v; })();
  // conexiones a los buzones: se abren al usarlas y se cierran solas al minuto sin uso
  const pool = new Map();
  function conn(url) {
    let c = pool.get(url); if (c && c.ok) { c.used = Date.now(); return c.p; }
    const mq = new BRR.MQ([url]); c = { mq, used: Date.now(), ok: true }; pool.set(url, c);
    c.p = mq.connect().then(() => { mq.onclose = () => { c.ok = false; }; return mq; }, e => { c.ok = false; pool.delete(url); throw e; });
    return c.p;
  }
  setInterval(() => { for (const [u, c] of pool) if (!c.keep && Date.now() - c.used > 60000) { try { c.mq.close(); } catch (e) { } pool.delete(u); } }, 20000);
  // publica en todos los buzones que respondan (para que lo vea quien lea de cualquiera)
  async function pubAll(topic, payload, retain) {
    const R = await Promise.allSettled(BROKERS.map(u => conn(u).then(mq => { mq.pub(topic, payload, retain); return 1; })));
    return R.filter(r => r.status === 'fulfilled').length;
  }
  // lee los mensajes retenidos de un filtro en varios buzones a la vez y espera un poco a que lleguen todos
  async function readAll(filter, ms = 2200) {
    const got = new Map(); let any = 0;
    await Promise.allSettled(BROKERS.map(u => conn(u).then(mq => new Promise(ok => { any++;
      const cb = (t, p) => { if (p) got.set(t + '|' + u, { t, p }); };
      mq.sub(filter, cb); setTimeout(() => { mq.subs = mq.subs.filter(s => s.cb !== cb); try { mq.unsub(filter); } catch (e) { } ok(); }, ms); }))));
    return { any, items: [...got.values()] };
  }
  const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const CHAT_N = 100, chatSlots = new Array(CHAT_N).fill(0);   // chat general: hora del mensaje que hay en cada casilla
  const okRow = r => r && typeof r === 'object' && typeof r.lap === 'number' && r.lap > 5 && r.lap < 3600 && typeof r.name === 'string';
  // los tiempos llegan de buzones públicos (cualquiera puede escribir): solo se aceptan campos con la forma esperada. Sin esto, un «vehículo» trucado metía código en la tabla
  const cleanRow = r => ({ name: r.name.replace(/[\u0000-\u001f]/g, ' ').slice(0, 20), veh: /^[A-Z0-9_]{1,12}$/i.test(r.veh || '') ? r.veh : '', lap: r.lap, ...(Number.isFinite(r.total) ? { total: r.total } : {}), team: r.team | 0, ...(/^[a-z0-9]{4,12}$/.test(r.pid || '') ? { pid: r.pid } : {}), t: +r.t || 0 });
  function merge(rows) {   // una fila por piloto y vehículo: la mejor vuelta
    const best = new Map(); for (let r of rows) { if (!okRow(r)) continue; r = cleanRow(r); const k = (r.pid || r.name) + '|' + (r.veh || ''); const o = best.get(k); if (!o || r.lap < o.lap) best.set(k, r); }
    return [...best.values()].sort((a, b) => a.lap - b.lap);
  }
  let snap = null, snapT = 0;
  async function snapshot() {   // copia de seguridad de la web (la actualiza GitHub cada hora)
    if (snap && Date.now() - snapT < 300000) return snap;
    try { const r = await fetch(SITE + 'datos/lb.json', { cache: 'no-cache' }); if (r.ok) { snap = await r.json(); snapT = Date.now(); } } catch (e) { }
    return snap || {};
  }
  const cache = {};
  // mapas con el trazado rehecho (rec en su ficha): sus tiempos y fantasmas van a otra tabla, para no mezclarlos con los del recorrido de antes
  const recId = id => { const D = BRR.MAPAS && BRR.MAPAS[id]; return D && D.rec || id; };
  BRR.cloud = {
    id: ID, recId,
    // devuelve { rows, online } — si no hay conexión, rows es lo último que se vio (no se vacía la tabla por un fallo)
    async lbGet(level) {
      level = recId(String(level || '').toUpperCase()); const [live, sn] = await Promise.all([readAll(T + 'lb/' + level + '/#'), snapshot()]);
      // lb/CIRCUITO/# incluye también lb/CIRCUITO (el formato antiguo: la tabla entera en un solo mensaje)
      const rows = []; for (const it of live.items) { const r = parse(it.p); if (Array.isArray(r)) rows.push(...r); else if (okRow(r)) rows.push(r); }
      if (Array.isArray(sn[level])) rows.push(...sn[level]);
      const online = live.any > 0 || Array.isArray(sn[level]);
      const m = merge(rows); if (m.length || online) cache[level] = m.length ? m : (cache[level] || []);
      return { rows: cache[level] || [], online };
    },
    async lbPut(level, row) {
      level = recId(String(level || '').toUpperCase()); const R = { ...row, pid: ID, t: Date.now() }; if (!okRow(R)) return 0;
      const k = 'brr_lbmine_' + level + '_' + (R.veh || ''); let prev = null; try { prev = JSON.parse(localStorage.getItem(k)); } catch (e) { }
      if (prev && prev.lap <= R.lap) R.lap = prev.lap, R.total = prev.total || R.total;   // siempre se guarda tu mejor tiempo
      try { localStorage.setItem(k, JSON.stringify({ lap: R.lap, total: R.total })); } catch (e) { }
      const c = cache[level] || []; cache[level] = merge(c.concat([R]));
      return pubAll(T + 'lb/' + level + '/' + ID + '_' + (R.veh || 'X'), JSON.stringify(R), true);
    },
    // fantasmas de contrarreloj: el de tu mejor vuelta (uno por circuito y vehículo), para que otros corran contra el récord
    // formato compacto: 10 muestras por segundo, posición cada 5 cm (int16, relativa a la primera) y giro en 4 bytes
    async ghostPut(level, veh, g) {
      level = recId(String(level || '').toUpperCase()); if (!g || !g.f || !g.t) return 0;
      const F = g.f, n0 = F.length / 8, N = Math.min(6000, Math.floor(g.t * 10) + 1), b = new DataView(new ArrayBuffer(12 + N * 10));
      const x0 = F[1], y0 = F[2], z0 = F[3]; b.setFloat32(0, x0, true); b.setFloat32(4, y0, true); b.setFloat32(8, z0, true);
      let i = 0; for (let k = 0; k < N; k++) { const t = Math.min(g.t, k / 10); while (i < n0 - 2 && F[(i + 1) * 8] < t) i++;
        const a = i * 8, c = Math.min(n0 - 1, i + 1) * 8, u = Math.max(0, Math.min(1, (t - F[a]) / Math.max(1e-3, F[c] - F[a]))), L = j => F[a + j] + (F[c + j] - F[a + j]) * u, o = 12 + k * 10;
        b.setInt16(o, Math.round((L(1) - x0) * 20), true); b.setInt16(o + 2, Math.round((L(2) - y0) * 20), true); b.setInt16(o + 4, Math.round((L(3) - z0) * 20), true);
        let q = [L(4), L(5), L(6), L(7)]; const l = Math.hypot(...q) || 1; q = q.map(x => x / l); for (let j = 0; j < 4; j++) b.setInt8(o + 6 + j, Math.round(q[j] * 127)); }
      let bin = ''; const u8 = new Uint8Array(b.buffer); for (let k = 0; k < u8.length; k++) bin += String.fromCharCode(u8[k]);
      return pubAll(T + 'gh/' + level + '/' + ID + '_' + veh, JSON.stringify({ v: 1, lap: g.t, veh, name: g.name || 'Piloto', n: N, d: btoa(bin), t: Date.now() }), true);
    },
    async ghostGet(level, veh, pid) {
      level = recId(String(level || '').toUpperCase()); const R = await readAll(T + 'gh/' + level + '/' + pid + '_' + veh, 3000); let best = null;
      for (const it of R.items) { const j = parse(it.p); if (j && j.v === 1 && typeof j.d === 'string' && j.n > 1 && (!best || j.t > best.t)) best = j; }
      if (!best) return null;
      try { const bin = atob(best.d), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k); const b = new DataView(u8.buffer), N = Math.min(best.n, (u8.length - 12) / 10 | 0);
        const x0 = b.getFloat32(0, true), y0 = b.getFloat32(4, true), z0 = b.getFloat32(8, true), f = new Float32Array(N * 8);
        for (let k = 0; k < N; k++) { const o = 12 + k * 10; f.set([Math.min(best.lap, k / 10), x0 + b.getInt16(o, true) / 20, y0 + b.getInt16(o + 2, true) / 20, z0 + b.getInt16(o + 4, true) / 20,
          b.getInt8(o + 6) / 127, b.getInt8(o + 7) / 127, b.getInt8(o + 8) / 127, b.getInt8(o + 9) / 127], k * 8); }
        return { t: best.lap, veh: best.veh, name: best.name, f }; } catch (e) { return null; }
    },
    // amigos: «presencia» retenida en pr/ID (nombre, si estás conectado y en qué sala) y un buzón fi/ID para invitaciones y avisos
    async presence(st) { return pubAll(T + 'pr/' + ID, JSON.stringify({ ...st, t: Date.now() }), true); },
    async presenceGet(ids) {
      const out = {}; ids = ids.filter(x => /^[a-z0-9]{4,12}$/.test(x)); if (!ids.length) return out;
      const R = await Promise.all(ids.map(id => readAll(T + 'pr/' + id, 2000).then(r => [id, r])));
      for (const [id, r] of R) for (const it of r.items) { const j = parse(it.p); if (j && typeof j.t === 'number' && (!out[id] || j.t > out[id].t)) out[id] = j; }
      return out;
    },
    async send(id, msg) { if (!/^[a-z0-9]{4,12}$/.test(id)) return 0; return pubAll(T + 'fi/' + id, JSON.stringify({ ...msg, from: ID, mid: Math.random().toString(36).slice(2, 9), t: Date.now() }), false); },
    inbox(cb) {   // escucha tu buzón en todos los servidores (y se reconecta solo)
      const seen = new Set(), on = (t, p) => { const j = parse(p); if (!j || !j.mid || seen.has(j.mid) || Date.now() - (j.t || 0) > 120000) return; seen.add(j.mid); cb(j); };
      const hook = u => conn(u).then(mq => { const c = pool.get(u); if (c) c.keep = true; mq.sub(T + 'fi/' + ID, on); const was = mq.onclose; mq.onclose = () => { was && was(); setTimeout(() => hook(u), 15000); }; }, () => setTimeout(() => hook(u), 60000));
      BROKERS.forEach(hook);
    },
    // circuitos de la comunidad: ficha pequeña retenida en trki/ID (para la lista) y el circuito entero (comprimido) en trk/ID
    async trackPut(id, meta, data) { if (!/^[a-z0-9\-_]{3,40}$/i.test(id)) return 0; const a = await pubAll(T + 'trk/' + id, data, true); if (!a) return 0; return pubAll(T + 'trki/' + id, JSON.stringify(meta), true); },
    async trackDel(id) { if (!/^[a-z0-9\-_]{3,40}$/i.test(id)) return 0; await pubAll(T + 'trki/' + id, JSON.stringify({ id, del: 1, t: Date.now(), name: '' }), true); return pubAll(T + 'trk/' + id, '', true); },   // retirado: se deja una marca (la copia de GitHub lo borra también)
    async trackList() {
      const [R, bk] = await Promise.all([readAll(T + 'trki/#', 3500), fetch(SITE + 'datos/circuitos.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]), by = new Map();
      for (const j of Object.values(bk || {})) if (j && typeof j.id === 'string' && typeof j.name === 'string' && j.t > 0) by.set(j.id, j);   // copia de seguridad de la web (por si los buzones han perdido alguno)
      for (const it of R.items) { const j = parse(it.p); if (!j || typeof j.id !== 'string' || typeof j.name !== 'string' || !(j.t > 0)) continue; const o = by.get(j.id); if (!o || j.t > o.t) by.set(j.id, j); }
      // las fichas llegan de buzones públicos (cualquiera puede escribir en ellos): solo se aceptan campos con la forma esperada.
      // Sin esto, una ficha con la portada o la longitud trucadas metía código en la página de la comunidad
      const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '';
      const clean = j => { if (!/^[a-z0-9\-_]{3,40}$/i.test(j.id)) return null; const o = { id: j.id, name: str(j.name, 60), author: str(j.author, 30), t: +j.t || 0, base: /^[A-Z0-9]{2,10}$/.test(j.base) ? j.base : 'CITY1', len: Math.max(0, Math.min(1e6, Math.round(+j.len) || 0)), desc: str(j.desc, 200) };
        if (j.del) o.del = 1; if (['gp', 'drift', 'kart', 'mx', 'kanjo', 'derby'].includes(j.kind)) o.kind = j.kind; if (typeof j.pid === 'string' && /^[a-z0-9]{4,12}$/.test(j.pid)) o.pid = j.pid;
        if (typeof j.c === 'string' && j.c.length < 300000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(j.c)) o.c = j.c;
        if (Array.isArray(j.path)) o.path = j.path.slice(0, 400).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [q[0], q[1]]);
        for (const k of ['laps', 'rev', 'size']) if (Number.isFinite(j[k])) o[k] = j[k];
        return o; };
      const all = [...by.values()].map(clean).filter(Boolean);
      return { online: R.any > 0 || by.size > 0, rows: all.filter(j => !j.del).sort((a, b) => b.t - a.t), dels: all.filter(j => j.del).map(j => j.id) };
    },
    // votos de los circuitos de la comunidad: cada piloto deja el suyo retenido en vote/CIRCUITO/ID (1 arriba, -1 abajo, 0 quitado)
    async voteSet(id, v) { if (!/^[a-z0-9\-_]{3,40}$/i.test(id)) return 0; v = v > 0 ? 1 : v < 0 ? -1 : 0; return pubAll(T + 'vote/' + id + '/' + ID, JSON.stringify({ v, t: Date.now() }), true); },
    async votesAll() { const [R, bk] = await Promise.all([readAll(T + 'vote/#', 3000), fetch(SITE + 'datos/votos.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]), last = new Map();
      for (const [id, o] of Object.entries(bk || {})) for (const [pid, q] of Object.entries(o || {})) if (Array.isArray(q)) last.set(id + '|' + pid, { id, pid, v: Math.sign(q[0]), t: q[1] || 0 });   // copia de la web
      for (const it of R.items) { const m = /vote\/([^/]+)\/([^/]+)$/.exec(it.t), j = parse(it.p); if (!m || !j || typeof j.v !== 'number') continue; const k = m[1] + '|' + m[2], o = last.get(k); if (!o || (j.t || 0) > (o.t || 0)) last.set(k, { id: m[1], pid: m[2], v: Math.sign(j.v), t: j.t || 0 }); }
      const out = new Map(); for (const r of last.values()) { let o = out.get(r.id); if (!o) out.set(r.id, o = { up: 0, down: 0, mine: 0 }); if (r.v > 0) o.up++; else if (r.v < 0) o.down++; if (r.pid === ID) o.mine = r.v; }
      return out; },
    // encuesta (encuesta.js): anónima, en enc/NÚMERO/CLAVE; la clave es un número al azar solo para esto (no es el ID del piloto)
    async encPut(n, rid, A) { return /^[a-z0-9]{10}$/.test(rid) ? pubAll(T + 'enc/' + (n | 0) + '/' + rid, JSON.stringify({ a: A, t: Date.now() }), true) : 0; },
    async trackGet(id) { if (!/^[a-z0-9\-_]{3,40}$/i.test(id)) return null; const R = await readAll(T + 'trk/' + id, 5000); let best = null;
      for (const it of R.items) { const j = parse(it.p); if (j && j.brr === 'track' && (!best || (j.rev | 0) > (best.rev | 0))) best = j; }
      if (!best) try { const r = await fetch(SITE + 'datos/circuitos/' + id + '.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); if (j && j.brr === 'track') best = j; } } catch (e) { }
      return best; },
    // chat general del menú: cada mensaje va en directo (chat/live) y además retenido en una de 100 casillas (chat/g/N): el nuevo pisa
    // siempre la casilla con el mensaje más viejo, así se quedan los últimos 100 y solo se van quitando cuando llegan otros (no caducan).
    // Se publica en todos los buzones y se lee de todos (sin repetidos).
    async chatSend(name, text, mid, at) { const m = { mid: mid || Math.random().toString(36).slice(2, 10), pid: ID, name: String(name || 'Piloto').slice(0, 20), text: String(text || '').slice(0, 200), t: Date.now() }; if (!m.text.trim()) return 0;
      let slot = 0; for (let k = 1; k < CHAT_N; k++) if (chatSlots[k] < chatSlots[slot]) slot = k; chatSlots[slot] = m.t; m.s = slot; if (at) at(slot, m.t);
      const j = JSON.stringify(m); pubAll(T + 'chat/g/' + slot, j, true); return pubAll(T + 'chat/live', j, false); },
    // corregir o borrar un mensaje propio: se vuelve a escribir en su casilla con la misma hora (e = cuándo se cambió; del = borrado) y se avisa en directo
    async chatEdit(m, text) { if (!m || m.pid !== ID) return 0; const o = { mid: m.mid, pid: ID, name: m.name, t: m.t, e: Math.max(Date.now(), (m.e || 0) + 1) }; if (text == null) { o.del = 1; o.text = ''; } else { o.text = String(text).slice(0, 200); if (!o.text.trim()) return 0; }
      if (m.s >= 0 && m.s < CHAT_N && chatSlots[m.s] <= m.t) { o.s = m.s; pubAll(T + 'chat/g/' + m.s, JSON.stringify(o), true); } if (m.hs) { o.hs = m.hs; pubAll(T + 'chat/h/' + m.hs, JSON.stringify(o), true); }
      const n = await pubAll(T + 'chat/live', JSON.stringify(o), false); return n ? o : 0; },
    chatSeen(m) { if (m && m.s >= 0 && m.s < CHAT_N && typeof m.t === 'number') chatSlots[m.s] = Math.max(chatSlots[m.s], m.t); },
    async chatHistory() { const R = await readAll(T + 'chat/g/#', 2500), R0 = await readAll(T + 'chat/h/#', 1500), out = [];
      for (const it of R.items) { const j = parse(it.p), k = +String(it.t).split('/').pop(); if (j) { if (k >= 0 && k < CHAT_N) { j.s = k; chatSlots[k] = Math.max(chatSlots[k], j.t || 0); } out.push(j); } }
      for (const it of R0.items) { const j = parse(it.p); if (j) { j.hs = String(it.t).split('/').slice(it.t.split('/').lastIndexOf('h') + 1).join('/'); out.push(j); } }   // los de antes (sistema viejo de 60 casillas) también se ven
      return { online: R.any > 0, rows: out }; },
    chatListen(cb, status) {   // en directo, en todos los buzones (y se reconecta solo); status(n) = buzones conectados
      let up = 0; const hook = u => conn(u).then(mq => { const c = pool.get(u); if (c) c.keep = true; up++; status && status(up); mq.sub(T + 'chat/live', (t, p) => { const j = parse(p); if (j) cb(j); });
        const was = mq.onclose; mq.onclose = () => { was && was(); up = Math.max(0, up - 1); status && status(up); setTimeout(() => hook(u), 10000); }; }, () => setTimeout(() => hook(u), 30000));
      BROKERS.forEach(hook); },
    // aviso de fallo automático (sin datos personales: mensaje, pila, versión, navegador y dónde ocurrió)
    async report(info) {
      const s = JSON.stringify(info); let h = 0; const key = String(info.msg || '') + String(String(info.stack || '').split('\n')[1] || '').replace(/\(?(https?|file|app|capacitor):\/\/\S*\/(\w+\.js)\S*/g, '$2');   // sin la dirección ni la línea: el mismo fallo en la web, el programa y el móvil (o en otra versión) es un solo aviso
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
      return pubAll(T + 'err/' + (h >>> 0).toString(36) + '_' + ID, s.slice(0, 6000), true);
    },
    // ¿hay versión nueva? → { ver, url, notes } o null
    async latest() {
      try { const r = await fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) return null;
        const j = await r.json(); return { ver: String(j.tag_name || '').replace(/^v/, ''), url: j.html_url, assets: (j.assets || []).map(a => ({ name: a.name, url: a.browser_download_url })) }; } catch (e) { return null; }
    },
    newer(a, b) { const A = String(a).split('.').map(Number), B = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); } return false; }
  };
})();
