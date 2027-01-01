// Tarea de cada hora (GitHub Actions):
//  1) copia las clasificaciones de los buzones públicos a datos/lb.json (copia de seguridad que leen la web y el juego)
//  2) convierte los avisos de fallos automáticos del juego en avisos (issues) de GitHub y los borra del buzón
// MQTT 3.1.1 mínimo por TCP, sin dependencias.
import net from 'node:net';
import fs from 'node:fs';

const BROKERS = [['broker.emqx.io', 1883], ['broker.hivemq.com', 1883], ['test.mosquitto.org', 1883]];
const T = 'bigredracing/v1/', REPO = process.env.GITHUB_REPOSITORY || 'BigRedReport/bigredreport', TOKEN = process.env.GH_TOKEN;
const str = s => { const b = Buffer.from(s); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
const len = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; o.push(d); } while (n); return Buffer.from(o); };
const pkt = (h, body) => Buffer.concat([Buffer.from([h]), len(body.length), body]);

function collect([host, port], filters, ms = 9000) {
  return new Promise(ok => {
    const got = new Map(); let buf = Buffer.alloc(0), done = false;
    const s = net.connect(port, host); s.setTimeout(ms + 4000);
    const end = () => { if (done) return; done = true; ok({ s, got }); };
    s.on('connect', () => s.write(pkt(0x10, Buffer.concat([str('MQTT'), Buffer.from([4, 0x02, 0, 60]), str('brrgh' + Math.random().toString(36).slice(2, 9))]))));
    s.on('data', d => { buf = Buffer.concat([buf, d]);
      for (;;) { if (buf.length < 2) break; let mul = 1, n = 0, i = 1, c; do { if (i >= buf.length) return; c = buf[i++]; n += (c & 127) * mul; mul *= 128; } while (c & 128);
        if (buf.length < i + n) break; const h = buf[0], body = buf.subarray(i, i + n); buf = buf.subarray(i + n); const type = h >> 4;
        if (type === 2) { let id = 1; for (const f of filters) s.write(pkt(0x82, Buffer.concat([Buffer.from([0, id++]), str(f), Buffer.from([0])]))); setTimeout(end, ms); }
        else if (type === 3) { const tl = (body[0] << 8) | body[1], topic = body.subarray(2, 2 + tl).toString(); let o = 2 + tl; if ((h >> 1) & 3) o += 2; const p = body.subarray(o).toString(); if (p) got.set(topic, p); } } });
    s.on('error', () => end()); s.on('close', () => end()); s.on('timeout', () => { s.destroy(); end(); });
    setTimeout(() => { if (!done) { try { s.destroy(); } catch (e) { } end(); } }, ms + 6000);   // un buzón que corta la conexión sin error (o no contesta) no deja la tarea colgada
  });
}
const pubRetained = (s, topic, payload) => { try { s.write(pkt(0x31, Buffer.concat([str(topic), Buffer.from(payload)]))); } catch (e) { } };

const R = await Promise.all(BROKERS.map(b => collect(b, [T + 'lb/#', T + 'err/#', T + 'trki/#', T + 'trk/#', T + 'vote/#', T + 'enc/#'])));
console.log('buzones:', R.map((r, i) => BROKERS[i][0] + ' ' + r.got.size).join(', '));

// ---------- 1) clasificaciones ----------
const okRow = r => r && typeof r === 'object' && typeof r.lap === 'number' && r.lap > 5 && r.lap < 3600 && typeof r.name === 'string';
fs.mkdirSync('datos', { recursive: true });
let LB = {}; try { LB = JSON.parse(fs.readFileSync('datos/lb.json', 'utf8')); } catch (e) { }
const add = (lv, r) => { if (!okRow(r) || !/^[A-Z0-9][A-Z0-9~_\-]{2,59}$/.test(lv)) return;   // (con ~: Grand Prix, Kanjo, karting, drift, Baja y circuitos propios; antes se quedaban sin copia)
  const row = { name: String(r.name).slice(0, 20), veh: String(r.veh || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 12), lap: r.lap, total: typeof r.total === 'number' ? r.total : undefined, team: r.team | 0, pid: r.pid ? String(r.pid).slice(0, 12) : undefined, t: typeof r.t === 'number' && r.t > 1e12 ? Math.round(r.t) : 0 };
  (LB[lv] = LB[lv] || []).push(row); };
for (const { got } of R) for (const [topic, p] of got) {
  const m = topic.match(/^bigredracing\/v1\/lb\/([A-Z0-9~_\-]+)(?:\/.*)?$/); if (!m) continue; let v; try { v = JSON.parse(p); } catch (e) { continue; }
  if (Array.isArray(v)) v.forEach(r => add(m[1], r)); else add(m[1], v);
}
for (const lv of Object.keys(LB)) { const best = new Map(); for (const r of LB[lv]) { const k = (r.pid || r.name) + '|' + r.veh; const o = best.get(k); if (!o || r.lap < o.lap) best.set(k, r); }
  LB[lv] = [...best.values()].sort((a, b) => a.lap - b.lap).slice(0, 100); }
const sorted = Object.fromEntries(Object.keys(LB).sort().map(k => [k, LB[k]]));
fs.writeFileSync('datos/lb.json', JSON.stringify(sorted, null, 0) + '\n');
console.log('circuitos con tiempos:', Object.keys(sorted).length);

// ---------- 1b) circuitos de la comunidad: ficha (datos/circuitos.json) y circuito entero (datos/circuitos/ID.json) ----------
{ let IDX = {}; try { IDX = JSON.parse(fs.readFileSync('datos/circuitos.json', 'utf8')); } catch (e) { }
  fs.mkdirSync('datos/circuitos', { recursive: true }); const okId = id => /^[a-z0-9\-_]{3,40}$/i.test(id);
  for (const { got } of R) for (const [topic, p] of got) { const m = topic.match(/^bigredracing\/v1\/trki\/(.+)$/); if (!m || !okId(m[1])) continue; let j; try { j = JSON.parse(p); } catch (e) { continue; }
    if (!j || j.id !== m[1] || !(j.t > 0)) continue; const o = IDX[j.id]; if (o && o.t >= j.t) continue;
    if (j.del) { IDX[j.id] = { id: j.id, del: 1, t: j.t, name: '' }; try { fs.rmSync('datos/circuitos/' + j.id + '.json', { force: true }); } catch (e) { } continue; }
    if (typeof j.name !== 'string' || p.length > 60000) continue; IDX[j.id] = j; }
  for (const { got } of R) for (const [topic, p] of got) { const m = topic.match(/^bigredracing\/v1\/trk\/(.+)$/); if (!m || !okId(m[1]) || p.length > 900000) continue; const meta = IDX[m[1]]; if (!meta || meta.del) continue;
    let j; try { j = JSON.parse(p); } catch (e) { continue; } if (!j || j.brr !== 'track' || j.id !== m[1]) continue; const f = 'datos/circuitos/' + j.id + '.json';
    let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { } if (!old || (j.rev | 0) >= (old.rev | 0)) fs.writeFileSync(f, JSON.stringify(j)); }
  fs.writeFileSync('datos/circuitos.json', JSON.stringify(IDX) + '\n'); console.log('circuitos:', Object.keys(IDX).length); }
// ---------- 1c) votos de los circuitos: datos/votos.json = { CIRCUITO: { PILOTO: [voto, hora] } } (el más reciente de cada uno) ----------
{ const okId = id => /^[a-z0-9\-_]{3,40}$/i.test(id); let VO = {}; try { VO = JSON.parse(fs.readFileSync('datos/votos.json', 'utf8')); } catch (e) { }
  for (const { got } of R) for (const [topic, p] of got) { const m = topic.match(/^bigredracing\/v1\/vote\/([^/]+)\/([^/]+)$/); if (!m || !okId(m[1]) || !/^[a-z0-9]{4,12}$/.test(m[2])) continue; let j; try { j = JSON.parse(p); } catch (e) { continue; }
    if (!j || typeof j.v !== 'number') continue; const o = (VO[m[1]] = VO[m[1]] || {}), old = o[m[2]]; if (!old || (j.t || 0) >= old[1]) o[m[2]] = [Math.sign(j.v), j.t || 0]; }
  fs.writeFileSync('datos/votos.json', JSON.stringify(VO) + '\n'); console.log('votos:', Object.keys(VO).length); }

// ---------- 1d) encuesta anónima: respuestas en datos/encuesta.json = { NÚMERO: { CLAVE: { a: respuestas, d: día } } } y resumen para leer en datos/ENCUESTA.md ----------
{ const P = {   // pregunta: [texto, varias, { valor: respuesta }] (las mismas que juego/js/encuesta.js); lo que no encaje aquí se descarta
    mapas: ['¿Te gustan los mapas nuevos?', 0, { mucho: 'Sí, mucho', bien: 'Están bien', no: 'No me convencen', sin: 'No los he probado' }],
    cambiar: ['¿Qué cambiarías de los mapas?', 1, { largos: 'Muy largos', cortos: 'Muy cortos', baches: 'Muchos baches', lisos: 'Pocos baches', dificiles: 'Muy difíciles', faciles: 'Muy fáciles', saltos: 'Pocos saltos', otro: 'Otra cosa' }],
    modos: ['¿Qué modos nuevos has probado?', 1, { gp: 'Grand Prix', f1: 'Fórmula 1', kart: 'Karting', drift: 'Drift', kanjo: 'Kanjo Loop', mx: 'Motocross y Baja', derby: 'Destruction Derby', locos: 'Modos locos', ninguno: 'Ninguno' }],
    favorito: ['¿Cuál es tu modo favorito?', 0, { gp: 'Grand Prix', f1: 'Fórmula 1', kart: 'Karting', drift: 'Drift', kanjo: 'Kanjo Loop', mx: 'Motocross y Baja', derby: 'Destruction Derby', locos: 'Modos locos' }],
    ritmo: ['¿Cómo prefieres las actualizaciones?', 0, { peq: 'Pequeñas y a menudo', gra: 'Grandes, aunque tarden más', igual: 'Me da igual' }],
    mejorar: ['¿Qué mejorarías primero?', 1, { rend: 'Rendimiento', ia: 'Rivales', mapas: 'Mapas', modos: 'Modos de juego', cond: 'Conducción', online: 'Online', graf: 'Gráficos', sonido: 'Sonido y música', menus: 'Menús', otro: 'Otra cosa' }],
    rivales: ['¿Cómo son los rivales?', 0, { faciles: 'Muy fáciles', bien: 'Están bien', dificiles: 'Muy difíciles', raro: 'Hacen cosas raras' }],
    quiero: ['¿Qué mapas nuevos te gustaría ver?', 1, { ciudad: 'Ciudad', tierra: 'Tierra', agua: 'Agua', nieve: 'Nieve', heli: 'Helicóptero', espacio: 'Espacio' }] };
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  // texto libre: sin correos, teléfonos, enlaces, menciones ni nada que se pueda convertir en código
  const txt = s => typeof s === 'string' ? s.slice(0, 250).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\S+@\S+\.\S+/g, '[correo]').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[enlace]').replace(/\+?\d[\d \-.()]{7,}\d/g, '[número]').replace(/[<>`@|\\[\]*_#~]/g, c => c === '[' || c === ']' ? c : ' ').replace(/\s+/g, ' ').trim() : '';
  const clean = a => { const o = {}; if (!a || typeof a !== 'object') return o; for (const k in P) { const [, multi, R] = P[k]; if (multi) { const L = Array.isArray(a[k]) ? [...new Set(a[k].filter(v => has(R, v)))] : []; if (k === 'mejorar') L.splice(2); if (L.length) o[k] = L; } else if (has(R, a[k])) o[k] = a[k]; } const t = txt(a.texto); if (t) o.texto = t; return o; };
  let EN = {}; try { EN = JSON.parse(fs.readFileSync('datos/encuesta.json', 'utf8')); } catch (e) { }
  const last = new Map();
  for (const { got } of R) for (const [topic, p] of got) { const m = topic.match(/^bigredracing\/v1\/enc\/(\d{1,3})\/([a-z0-9]{10})$/); if (!m || p.length > 3000) continue; let j; try { j = JSON.parse(p); } catch (e) { continue; }
    if (!j || typeof j.t !== 'number' || !(j.t > 1.7e12) || j.t > Date.now() + 864e5) continue; const k = m[1] + '/' + m[2], o = last.get(k); if (!o || j.t > o.t) last.set(k, { n: m[1], id: m[2], a: clean(j.a), t: j.t }); }
  for (const r of last.values()) { if (!Object.keys(r.a).length) continue; const E = (EN[r.n] = EN[r.n] || {}), d = new Date(r.t).toISOString().slice(0, 10); if (!E[r.id] && Object.keys(E).length >= 5000) continue; if (!E[r.id] || d >= E[r.id].d) E[r.id] = { a: r.a, d }; }
  if (Object.keys(EN).length) { fs.writeFileSync('datos/encuesta.json', JSON.stringify(EN) + '\n');
    const n = Math.max(...Object.keys(EN).map(Number)), L = Object.values(EN[n]); let md = `# Resultados de la encuesta\n\nRespuestas anónimas de los jugadores. Se actualiza sola cada hora.\n\n**Personas que han contestado: ${L.length}**\n`;
    for (const k in P) { const [q, multi, V] = P[k], C = L.filter(r => r.a[k]); if (!C.length) continue;
      const rows = Object.entries(V).map(([v, t]) => [t, C.filter(r => multi ? r.a[k].includes(v) : r.a[k] === v).length]).sort((a, b) => b[1] - a[1]);
      md += `\n## ${q}\n\n${C.length} ${C.length === 1 ? 'persona' : 'personas'}${multi ? ' (podían elegir varias)' : ''}\n\n| Respuesta | Votos | % |\n|---|---:|---:|\n` + rows.map(([t, c]) => `| ${t} | ${c} | ${Math.round(c / C.length * 100)} % |\n`).join(''); }
    const X = L.filter(r => r.a.texto).sort((a, b) => b.d.localeCompare(a.d)); if (X.length) md += '\n## Lo que nos dicen\n\n' + X.map(r => `- ${r.d} · ${r.a.texto.replace(/[[\]]/g, '\\$&')}\n`).join('');
    fs.writeFileSync('datos/ENCUESTA.md', md); console.log('encuesta:', L.length, 'respuestas'); } }

// ---------- 2) avisos de fallos ----------
const errs = new Map();   // huella -> { info, n, topics }
for (const { got } of R) for (const [topic, p] of got) {
  const m = topic.match(/^bigredracing\/v1\/err\/([a-z0-9]+)_([a-z0-9]+)$/); if (!m) continue; let info; try { info = JSON.parse(p); } catch (e) { info = { msg: p.slice(0, 300) }; }
  const e = errs.get(m[1]) || { info, users: new Set(), topics: new Set() }; e.users.add(m[2]); e.topics.add(topic); errs.set(m[1], e);
}
const gh = async (path, opt = {}) => { const r = await fetch('https://api.github.com/repos/' + REPO + path, { ...opt, headers: { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' } }); return r.ok ? r.json() : (console.log('GitHub', r.status, await r.text()), null); };
if (errs.size && TOKEN) {
  for (const [name, color] of [['automático', 'c5def5'], ['fallo', 'd73a4a']]) await fetch('https://api.github.com/repos/' + REPO + '/labels', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json' }, body: JSON.stringify({ name, color }) }).catch(() => { });
  // todos los avisos automáticos, abiertos o cerrados (al cerrarlos se les cambia la etiqueta por «arreglado», así que se buscan por las dos)
  const open = [...((await gh('/issues?state=all&labels=automático&per_page=100')) || []), ...((await gh('/issues?state=all&labels=arreglado&per_page=100')) || [])];
  const vnum = v => String(v || '').split('.').map(n => parseInt(n, 10) || 0), older = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
  let CUR = ''; try { CUR = fs.readFileSync('VERSION', 'utf8').trim(); } catch (e) { }
  for (const [hash, e] of errs) {
    const I = e.info || {}, clean = s => String(s || '').replace(/[`<>]/g, '').slice(0, 2000);
    const detail = `- **Version:** ${clean(I.ver)}\n- **Where:** ${clean(I.where)}${I.track ? ' · ' + clean(I.track) : ''}\n- **Browser:** ${clean(I.ua)}${I.native ? ' (desktop app)' : ''}\n- **Language:** ${clean(I.lang)}\n- **Players affected this hour:** ${e.users.size}\n\n\`\`\`\n${clean(I.msg)}\n${clean(I.stack)}\n\`\`\``;
    const ex = open.find(x => x.title.includes('[' + hash + ']'));
    if (ex && ex.state === 'closed' && CUR && older(I.ver, CUR)) { console.log('aviso', hash, 'ya arreglado (#' + ex.number + '), viene de la ' + I.ver); continue; }   // de una versión vieja: ya está arreglado, no se vuelve a abrir
    if (ex && ex.state === 'closed') await gh('/issues/' + ex.number, { method: 'PATCH', body: JSON.stringify({ state: 'open' }) });   // pasa también en la versión actual: se reabre
    if (ex) await gh('/issues/' + ex.number + '/comments', { method: 'POST', body: JSON.stringify({ body: 'It happened again:\n\n' + detail }) });
    else await gh('/issues', { method: 'POST', body: JSON.stringify({ title: 'Automatic report: ' + clean(I.msg).slice(0, 80) + ' [' + hash + ']', body: 'Report sent automatically by the game.\n\n' + detail, labels: ['automático', 'fallo'] }) });
    console.log('aviso', hash, ex ? 'comentado #' + ex.number : 'nuevo');
  }
  // fuera del buzón (un mensaje retenido vacío lo borra)
  for (const { s } of R) for (const e of errs.values()) for (const t of e.topics) pubRetained(s, t, '');
}
await new Promise(r => setTimeout(r, 1500));
for (const { s } of R) { try { s.end(pkt(0xE0, Buffer.alloc(0))); } catch (e) { } }
setTimeout(() => process.exit(0), 1000);
