// Encuesta corta y anónima: sale sola una vez después de actualizar y luego se puede abrir en Opciones → Juego.
// Las respuestas van con un número al azar que solo sirve para esto (ni el nombre ni el número de piloto) y GitHub las copia cada hora a datos/encuesta.json
"use strict";
(function () {
  const BRR = window.BRR, N = 1;   // número de encuesta: al subirlo es otra nueva y vuelve a salir una vez
  // [clave, pregunta, tipo (1 = una respuesta, 0 = las que quieras, 2 = hasta dos, 'txt' = escrito), respuestas [valor, texto]]
  const Q = [
    ['mapas', '¿Te gustan los mapas nuevos?', 1, [['mucho', 'Sí, mucho'], ['bien', 'Están bien'], ['no', 'No me convencen'], ['sin', 'No los he probado']]],
    ['modos', '¿Qué modos nuevos has probado?', 0, [['gp', 'Grand Prix'], ['f1', 'Fórmula 1'], ['kart', 'Karting'], ['drift', 'Drift'], ['kanjo', 'Kanjo Loop'], ['mx', 'Motocross y Baja'], ['derby', 'Destruction Derby'], ['locos', 'Modos locos'], ['ninguno', 'Ninguno']]],
    ['ritmo', '¿Cómo prefieres las actualizaciones?', 1, [['peq', 'Pequeñas y a menudo'], ['gra', 'Grandes, aunque tarden más'], ['igual', 'Me da igual']]],
    ['mejorar', '¿Qué mejorarías primero?', 2, [['rend', 'Rendimiento'], ['ia', 'Rivales'], ['mapas', 'Mapas'], ['modos', 'Modos de juego'], ['cond', 'Conducción'], ['online', 'Online'], ['graf', 'Gráficos'], ['sonido', 'Sonido y música'], ['menus', 'Menús'], ['otro', 'Otra cosa']]],
    ['rivales', '¿Cómo son los rivales?', 1, [['faciles', 'Muy fáciles'], ['bien', 'Están bien'], ['dificiles', 'Muy difíciles'], ['raro', 'Hacen cosas raras']]],
    ['quiero', '¿Qué mapas nuevos te gustaría ver?', 0, [['ciudad', 'Ciudad'], ['tierra', 'Tierra'], ['agua', 'Agua'], ['nieve', 'Nieve'], ['heli', 'Helicóptero'], ['espacio', 'El espacio']]],
    ['texto', '¿Algo que quieras decirnos?', 'txt']];
  // segunda parte de una pregunta, en la misma pantalla: [clave, pregunta, tipo, respuestas, cuándo sale]
  const SUB = {
    mapas: ['cambiar', '¿Qué cambiarías?', 0, [['largos', 'Muy largos'], ['cortos', 'Muy cortos'], ['baches', 'Muchos baches'], ['lisos', 'Pocos baches'], ['dificiles', 'Muy difíciles'], ['faciles', 'Muy fáciles'], ['saltos', 'Pocos saltos'], ['otro', 'Otra cosa']], A => A.mapas === 'bien' || A.mapas === 'no'],
    modos: ['favorito', '¿Cuál es tu favorito?', 1, null, A => (A.modos || []).filter(v => v !== 'ninguno').length > 1] };
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
  const rid = () => { let r = get('brr_encid'); if (!/^[a-z0-9]{10}$/.test(r || '')) { r = ''; while (r.length < 10) r += Math.random().toString(36).slice(2); r = r.slice(0, 10); set('brr_encid', r); } return r; };
  const send = async A => { try { return BRR.cloud && BRR.cloud.encPut ? await BRR.cloud.encPut(N, rid(), A) : 0; } catch (e) { return 0; } };
  const pend = 'brr_encpend';
  const E = BRR.encuesta = {
    vista: () => +get('brr_encv') >= N,
    // si al enviarla no había conexión, se vuelve a intentar al abrir el juego
    async pendiente() { let A = null; try { A = JSON.parse(get(pend)); } catch (e) { } if (A && await send(A)) set(pend, null); },
    abrir(focus) {
      if (document.getElementById('encu')) return; set('brr_encv', N); const A = {}, d = document.createElement('div'); d.id = 'encu'; let n = -1, fin = false;
      const st = document.createElement('style'); st.textContent = `#encu{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}
#encu .en{background:#16181d;border:1px solid #3a3f4a;border-radius:14px;padding:22px;max-width:620px;width:100%;margin:auto;color:#eee}
#encu .ent{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#ff5a4e;font-weight:700;margin-bottom:8px}#encu .ent span{color:#a7adba;font-weight:400}
#encu h3{margin:0 0 4px;font-size:23px}#encu h4{margin:18px 0 8px;font-size:17px}#encu p{margin:0 0 12px;opacity:.8;line-height:1.45}
#encu .enc{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-top:12px}#encu h4+.enc{margin-top:0}
#encu .enc button{margin:0;width:100%;padding:12px;font-size:15px;text-align:left;background:#20242d;border:2px solid #3a3f4a;border-radius:10px;color:#eee;cursor:pointer}
#encu .enc button.on{border-color:#e2231a;background:#3a1d20}#encu button:hover,#encu button:focus-visible{border-color:#ffd24a;outline:none}
#encu input{width:100%;box-sizing:border-box;font-size:16px;padding:12px;margin:6px 0 10px}
#encu .enb{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:20px;flex-wrap:wrap}#encu .enb button{width:auto;margin:0;padding:10px 16px;font-size:15px}#encu .enb>span{display:flex;gap:8px}
@media (max-width:460px){#encu .en{padding:14px}#encu h3{font-size:19px}#encu .enc{grid-template-columns:1fr 1fr}#encu .enc button{padding:10px 8px;font-size:14px}}`;
      const back = document.activeElement, end = () => { d.remove(); st.remove(); if (back && back.isConnected && focus) focus(back); };
      const sub = k => { const s = SUB[k]; return s && s[4](A) ? s : null; }, ops = s => s[3] || Q[1][3].filter(o => o[0] !== 'ninguno' && (A.modos || []).includes(o[0]));
      const chips = (k, tipo, R) => `<div class="enc">${R.map(([v, t]) => { const on = tipo === 1 ? A[k] === v : (A[k] || []).includes(v); return `<button data-k="${k}" data-v="${v}" aria-pressed="${on}"${on ? ' class="on"' : ''}>${t}</button>`; }).join('')}</div>`;
      const foot = (a, b) => `<div class="enb">${a}<span>${b}</span></div>`;
      const show = sel => {
        let h; const top = `<div class="ent">Encuesta rápida${n >= 0 && !fin ? `<span data-notr>${n + 1} / ${Q.length}</span>` : ''}</div>`;
        if (fin) h = `<h3>¡Gracias!</h3><p>${fin === 'ok' ? 'Tus respuestas nos ayudan a decidir qué hacer en las próximas versiones.' : 'Ahora no hay conexión. Tus respuestas se enviarán la próxima vez que abras el juego.'}</p>` + foot('', '<button class="main" data-b="cerrar">Cerrar</button>');
        else if (n < 0) h = '<h3>¿Nos ayudas con 7 preguntas?</h3><p>Se tarda un minuto y sirve para decidir qué hacer en las próximas versiones.</p><p>Es anónima: no se envía tu nombre ni tu correo. Las respuestas se guardan en GitHub y cualquiera puede verlas, también lo que escribas.</p><p>Si ahora no te viene bien, la tienes en Opciones, en la pestaña Juego.</p>' + foot('<button data-b="cerrar">Ahora no</button>', '<button class="main" data-b="sig">Empezar</button>');
        else { const [k, t, tipo, R] = Q[n], s = sub(k), last = n === Q.length - 1;
          h = `<h3>${t}</h3>` + (tipo === 0 ? '<p>Puedes elegir varias.</p>' : tipo === 2 ? '<p>Elige una o dos.</p>' : '') + (tipo === 'txt' ? '<p>Es opcional. Lo que escribas será público: no pongas datos personales.</p><input id="encu_t" class="inp" type="text" maxlength="250" autocomplete="off">' : chips(k, tipo, R))
            + (s ? `<h4>${s[1]}</h4>` + chips(s[0], s[2], ops(s)) : '') + foot('<button data-b="atras">◀ Atrás</button>', '<button data-b="cerrar">Cerrar</button>' + (last ? '<button class="main" data-b="enviar">Enviar</button>' : '<button class="main" data-b="sig">Siguiente ▶</button>')); }
        d.innerHTML = `<div class="en" role="dialog" aria-modal="true">${top}${h}</div>`;
        const i = d.querySelector('#encu_t'); if (i) { i.value = A.texto || ''; i.oninput = i.onchange = () => { A.texto = i.value; }; i.onkeydown = e => { if (e.key === 'Escape') return; e.stopPropagation(); if (e.key === 'Enter') enviar(); }; }
        setTimeout(() => { const b = sel && d.querySelector(sel) || d.querySelector('.enc .on') || d.querySelector('.enc button') || i || d.querySelector('.main'); if (b) focus ? focus(b) : b.focus(); }, 30); };
      const enviar = async () => { if (fin) return; const R = {}; for (const [k] of Q) { const s = sub(k); for (const q of [k, s && s[0]]) if (q && A[q] && A[q].length) R[q] = typeof A[q] === 'string' ? A[q].trim() : A[q]; }
        if (R.favorito && !R.modos.includes(R.favorito)) delete R.favorito; if (!R.texto) delete R.texto;
        if (!Object.keys(R).length) return end();   // sin contestar nada, no se manda nada
        fin = 'ok'; set(pend, JSON.stringify(R)); const b = d.querySelector('[data-b="enviar"]'); if (b) { b.disabled = true; b.textContent = 'Enviando…'; }
        if (await send(R)) set(pend, null); else fin = 'luego'; if (d.isConnected) show(); };
      d.atras = () => { if (fin || n < 0) return end(); n--; show(); };
      d.onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.b; if (a === 'cerrar') return end(); if (a === 'atras') return d.atras(); if (a === 'enviar') return enviar(); if (a === 'sig') { n++; return show(); }
        const { k, v } = b.dataset, s = Object.values(SUB).find(x => x[0] === k), tipo = s ? s[2] : Q.find(q => q[0] === k)[2];
        if (tipo === 1) { A[k] = A[k] === v ? undefined : v; if (!s && A[k] && !sub(k) && n < Q.length - 1) { n++; return show(); } }   // de una sola respuesta: pasa sola a la siguiente (si no hay segunda parte)
        else { let L = A[k] || []; L = L.includes(v) ? L.filter(x => x !== v) : v === 'ninguno' ? [v] : [...L.filter(x => x !== 'ninguno'), v]; if (tipo === 2 && L.length > 2) L = L.slice(-2); A[k] = L; }
        const y = d.scrollTop; show(`[data-k="${k}"][data-v="${v}"]`); d.scrollTop = y; };
      document.head.append(st); document.body.append(d); show(); } };
})();
