// Editor 3D de mapas (beta, ordenador: ratón y teclado o mando). Mismos circuitos y mismo formato que el editor 2D
// (que sigue siendo el del móvil): terreno con pinceles, suelo pintado, recorrido con puntos, objetos que se colocan
// y se mueven con asas (flechas X/Y/Z y aro para girar), deshacer, guardar y «Probar».
// Fase 1: la base. Más adelante: plantillas por modo (motocross, Kanjo, derby…), formas básicas e inventario.
"use strict";
(function () {
  const BRR = window.BRR; if (!BRR) return;
  const V = () => BRR.V, M4 = () => BRR.M4;
  const N = 256, HY = 16 / 64;   // altura: 1 unidad del mapa = 16 unidades originales = 0,25 m
  const SKY = { CITY: [.47, .62, .80], DIRT: [.60, .70, .82], MOON: [.30, .12, .12], WATER: [.50, .70, .90], SNOW: [.72, .78, .88], RUF: [.70, .62, .48], RIG: [.50, .66, .82] };
  let ED = null, host = null, cv = null, R = null, T = null, B = null, isOpen = false, CS = 8;
  let hf = null, disp = null, chunks = [], atlasTex = null, atlasInfo = null, roadUp = null, gateUp = null, prepT = 0, prepDirty = false;
  const cam = { t: [1024, 0, -1024], yaw: 0.7, pitch: 0.85, dist: 320 };
  let tool = 'sel', brush = { r: 6, mode: 'up', str: 1, tile: 0 }, mouse = { x: 0, y: 0, in: false }, drag = null, keys = {}, sel = [], hover = null, hoverHit = null;
  let undo = [], redo = [], objPick = null, catalog = [], meshCache = new Map(), prims = null, padMode = false, padPrev = {}, lastT = 0, dirtySave = false, objRnd = true;
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- coordenadas: casilla (cx, cz) del mapa ↔ mundo (x, y, z) del juego ----------
  const toW = (cx, cz, y) => [cx * CS, y, -cz * CS];
  const hAt = (A, x, z) => { const ix = Math.max(0, Math.min(254, Math.floor(x))), iz = Math.max(0, Math.min(254, Math.floor(z))), u = Math.max(0, Math.min(1, x - ix)), v = Math.max(0, Math.min(1, z - iz)), q = (a, b) => A[b * 256 + a];
    return (q(ix, iz) * (1 - u) + q(ix + 1, iz) * u) * (1 - v) + (q(ix, iz + 1) * (1 - u) + q(ix + 1, iz + 1) * u) * v; };
  const groundY = (cx, cz) => hAt(disp, cx, cz) * HY;

  // ---------- pantalla ----------
  function build() {
    host = document.createElement('div'); host.id = 'ed3'; host.hidden = true;
    const st = document.createElement('style'); st.textContent = `
#ed3{position:fixed;inset:0;z-index:95;background:#0b0d12;display:flex;flex-direction:column;color:var(--ink,#eee);font-size:14px} #ed3[hidden]{display:none}
#ed3 .e3top{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line,#333);flex-wrap:wrap} #ed3 .e3top input{width:200px} #ed3 button{width:auto;margin:0;padding:6px 10px}
#ed3 .e3main{flex:1;display:flex;min-height:0} #ed3 .e3cv{flex:1;position:relative;min-width:0} #ed3 canvas#e3_cv{position:absolute;inset:0;width:100%;height:100%;outline:none}
#ed3 .e3side{width:310px;border-left:1px solid var(--line,#333);padding:10px;overflow:auto;display:flex;flex-direction:column;gap:8px}
#ed3 .e3tools{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px} #ed3 .e3tools button{padding:7px 4px;font-size:13px} #ed3 button.on{background:var(--red,#e2231a);color:#fff;border-color:transparent}
#ed3 .e3row{display:flex;gap:6px;align-items:center;flex-wrap:wrap} #ed3 .e3row input[type=range]{flex:1} #ed3 .small{font-size:12px;opacity:.8}
#ed3 .e3p[hidden]{display:none} #ed3 .e3tiles{display:grid;grid-template-columns:repeat(8,1fr);gap:3px} #ed3 .e3tiles canvas{width:100%;image-rendering:pixelated;border:2px solid transparent;border-radius:3px;cursor:pointer} #ed3 .e3tiles canvas.on{border-color:#ffd23f}
#ed3 .e3help{position:absolute;left:10px;bottom:10px;background:rgba(0,0,0,.55);padding:6px 10px;border-radius:8px;font-size:12px;line-height:1.5;pointer-events:none;max-width:60%}
#ed3 .e3stat{position:absolute;left:10px;top:10px;background:rgba(0,0,0,.55);padding:5px 10px;border-radius:8px;font-size:13px;pointer-events:none}
#ed3 .e3cross{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.5)} #ed3 .e3cross[hidden]{display:none}
#ed3 #e3_toast{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:rgba(0,0,0,.8);padding:7px 14px;border-radius:8px} #ed3 #e3_toast[hidden]{display:none}
#ed3 .e3home{position:absolute;inset:0;background:rgba(5,6,10,.92);display:flex;align-items:center;justify-content:center;z-index:3} #ed3 .e3home[hidden]{display:none} #ed3 .e3home .card{max-width:640px;width:92%;max-height:86vh;overflow:auto}
#ed3 .e3list .rpl{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line,#333)}
#ed3 select#e3_obj{width:100%} #ed3 .e3beta{background:#ffd23f;color:#000;border-radius:6px;padding:1px 6px;font-size:11px;font-weight:bold}`;
    document.head.appendChild(st);
    host.innerHTML = `<div class="e3top"><b>🧊 Editor 3D</b> <span class="e3beta">BETA</span><input id="e3_name" maxlength="40" placeholder="Nombre del mapa"><span class="small">Tema: <b id="e3_base"></b></span>
      <span style="flex:1"></span><button id="e3_undo" title="Deshacer (Ctrl+Z)">↶</button><button id="e3_redo" title="Rehacer (Ctrl+Y)">↷</button><button id="e3_save" title="Guardar (Ctrl+S)">💾 Guardar</button><button id="e3_play" class="main" title="Probar (F5)">▶ Probar</button><button id="e3_2d" title="Abrir este mapa en el editor 2D">🗺 Editor 2D</button><button id="e3_my">📁 Mis mapas</button><button id="e3_exit">✕ Salir</button></div>
      <div class="e3main"><div class="e3cv"><canvas id="e3_cv" tabindex="0"></canvas><div class="e3stat" id="e3_stat"></div><div class="e3help" id="e3_help"></div><div class="e3cross" id="e3_cross" hidden></div><div id="e3_toast" hidden></div>
        <div class="e3home" id="e3_home" hidden><div class="card"><h2>🧊 Editor 3D <span class="e3beta">BETA</span></h2><div id="e3_list" class="e3list"></div>
          <h3 style="margin:14px 0 6px">Mapa nuevo</h3><div class="e3row"><span>Tema</span><select id="e3_theme"></select><button id="e3_new" class="main">Crear</button></div>
          <div class="e3row" style="margin-top:12px"><button id="e3_hclose">Cerrar</button></div></div></div></div>
      <div class="e3side"><div class="e3tools"><button data-t="sel" title="1">🖐 Mover</button><button data-t="terr" title="2">⛰️ Terreno</button><button data-t="paint" title="3">🎨 Suelo</button><button data-t="road" title="4">🛣️ Recorrido</button><button data-t="obj" title="5">🌴 Objetos</button><button data-t="set" title="6">⚙️ Ajustes</button></div>
        <div class="e3p" data-p="sel"><p class="small">Clic en un objeto para elegirlo (Mayús+clic: varios). Arrástralo para moverlo por el suelo, o usa las asas: <b style="color:#ff5a4a">flecha roja</b>, <b style="color:#4aa8ff">azul</b> lo mueven en una dirección, la <b style="color:#5ae06a">verde</b> lo sube o lo baja y el <b style="color:#ffd23f">aro amarillo</b> lo gira. Ctrl mientras arrastras: de metro en metro y de 15° en 15°.</p>
          <div class="e3row"><button id="e3_dup">⧉ Duplicar (Ctrl+D)</button><button id="e3_del">🗑 Borrar (Supr)</button><button id="e3_ground">⤓ Bajar hasta el suelo</button></div>
          <div class="e3row"><span class="small">Altura sobre el suelo (m)</span><input type="number" id="e3_oy" step="0.5" style="width:80px"><span class="small">Giro (grados)</span><input type="number" id="e3_or" step="15" style="width:80px"></div><div class="small" id="e3_selinfo"></div></div>
        <div class="e3p" data-p="terr"><div class="e3row"><button data-m="up" class="on">⬆ Subir</button><button data-m="down">⬇ Bajar</button><button data-m="flat">▬ Allanar</button><button data-m="smooth">≈ Suavizar</button><button data-m="noise">〰 Rugoso</button></div>
          <div class="e3row"><span>Tamaño</span><input type="range" id="e3_r" min="1" max="40" value="6"><span id="e3_rv"></span></div><div class="e3row"><span>Fuerza</span><input type="range" id="e3_s" min="1" max="10" value="5"></div>
          <p class="small">Allanar deja todo a la altura donde empiezas a pintar. Bajo la carretera el terreno se allana solo.</p>
          <div class="e3row"><select id="e3_hstyle"><option value="suave">Colinas suaves</option><option value="medio">Desniveles intermedios</option><option value="montanas">Montañas grandes</option><option value="dunas">Dunas</option><option value="llano">Casi llano</option></select><button id="e3_hills">🎲 Al azar</button><button id="e3_flatall">Todo llano</button></div></div>
        <div class="e3p" data-p="paint"><div class="e3row"><span>Tamaño</span><input type="range" id="e3_pr" min="0" max="30" value="2"></div><div id="e3_tiles" class="e3tiles"></div><div class="e3row"><button id="e3_fill">Pintar todo con esta</button></div></div>
        <div class="e3p" data-p="road"><p class="small">Clic en el suelo: añade un punto (abierto: detrás del último; cerrado: en el tramo más cercano). Arrastra un punto para moverlo · clic derecho o Supr: quitarlo. El poste rojo es la salida. Los controles (en azul) y la parrilla se ponen solos.</p>
          <div class="e3row"><span>Ancho</span><input type="range" id="e3_w" min="8" max="30" step="1"><span id="e3_wv"></span></div>
          <div class="e3row"><button id="e3_close" class="main">🔁 Cerrar circuito</button><button id="e3_rev">⇄ Sentido</button><button id="e3_clear">Borrar recorrido</button></div>
          <div class="e3row"><span>Suelo</span><select id="e3_surf"><option value="asfalto">Asfalto</option><option value="tierra">Tierra</option><option value="arena">Arena</option><option value="nieve">Nieve</option></select><label class="small"><input type="checkbox" id="e3_kerbs"> Pianos en las curvas</label></div>
          <p class="small">Textura de la carretera:</p><div id="e3_rtile" class="e3tiles"></div></div>
        <div class="e3p" data-p="obj"><canvas id="e3_othumb" width="192" height="150" style="display:block;width:100%;max-width:240px;margin:0 auto;border-radius:10px;background:radial-gradient(#2a3040,#10131b)"></canvas>
          <input id="e3_osearch" placeholder="Buscar…" style="width:100%"><select id="e3_obj" size="10"></select>
          <div class="e3row"><label class="small"><input type="checkbox" id="e3_ornd" checked> Giro al azar</label></div><p class="small">Clic en el suelo para poner el objeto elegido. Luego puedes moverlo con 🖐 Mover.</p></div>
        <div class="e3p" data-p="set"><div class="e3row"><span>Vueltas</span><input type="number" id="e3_laps" min="1" max="20" style="width:70px"><span>Nitros</span><input type="number" id="e3_nitros" min="0" max="12" style="width:70px"></div>
          <div class="e3row"><span>Modo</span><select id="e3_kind"><option value="normal">Normal (carreras, contrarreloj…)</option><option value="gp">Grand Prix</option><option value="drift">Drift</option><option value="kart">Karting</option></select></div>
          <p class="small" style="margin:0">Portada (sale en las listas y en la comunidad):</p><img id="e3_cover" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#222">
          <div class="e3row"><button id="e3_coverf">📂 Cargar imagen</button><button id="e3_coversh" title="Coloca la cámara como quieras y pulsa aquí">📷 Foto de lo que se ve</button><button id="e3_coverx" title="Quitar la portada">✕</button></div><input type="file" id="e3_coverfile" accept="image/*" hidden>
          <p class="small" style="margin:6px 0 2px">Comentario (sale debajo del nombre):</p><input id="e3_desc" maxlength="80" placeholder="Ej.: rápido, con muchas curvas enlazadas" style="width:100%">
          <div class="e3row"><span>Hora</span><select id="e3_hora"><option value="">La que elija el jugador</option><option value="manana">Amanecer</option><option value="dia">Mediodía</option><option value="tarde">Atardecer</option><option value="noche">Noche</option></select></div>
          <div class="e3row"><span>Clima</span><select id="e3_clima"><option value="">El que elija el jugador</option><option value="despejado">Despejado</option><option value="nublado">Nublado</option><option value="niebla">Niebla</option><option value="lluvia">Lluvia</option><option value="nieve">Nieve</option></select></div>
          <div class="e3row"><span>Lugar</span><select id="e3_place"><option value="">Sin lugar</option></select></div>
          <p class="small"><b>Cámara:</b> botón derecho arrastrando: girar · botón central (o Mayús + derecho): desplazar · rueda: acercar · WASD / flechas: moverte · Q / E: girar · F: ir a lo elegido.<br><b>Mando:</b> stick izquierdo: moverte · stick derecho: girar la cámara · gatillos: acercar y alejar · A: usar la herramienta · B: soltar · X: borrar · Y: cambiar de herramienta · LB / RB: girar el objeto o cambiar de pincel · cruceta: tamaño y fuerza (o subir y bajar el objeto).</p></div>
      </div></div>`;
    document.body.appendChild(host); cv = $('e3_cv');
    for (const b of host.querySelectorAll('[data-t]')) b.onclick = () => setTool(b.dataset.t);
    for (const b of host.querySelectorAll('[data-m]')) b.onclick = () => { brush.mode = b.dataset.m; for (const x of host.querySelectorAll('[data-m]')) x.classList.toggle('on', x === b); };
    $('e3_r').oninput = () => { brush.r = +$('e3_r').value; $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; }; $('e3_s').oninput = () => { brush.str = +$('e3_s').value / 5; };
    $('e3_pr').oninput = () => { brush.pr = +$('e3_pr').value; }; brush.pr = 2;
    $('e3_undo').onclick = doUndo; $('e3_redo').onclick = doRedo; $('e3_save').onclick = () => saveNow(true); $('e3_play').onclick = play; $('e3_exit').onclick = () => exit();
    $('e3_2d').onclick = async () => { if (!T) return; await saveNow(false); const t = T; close(); BRR.editor.open(t); };
    $('e3_my').onclick = async () => { if (T) await saveNow(false); showHome(); };
    $('e3_hclose').onclick = () => { if (T) $('e3_home').hidden = true; else exit(); };
    $('e3_new').onclick = async () => { try { const t = await ED.newTrack($('e3_theme').value); await ED.saveTrack(t); if (BRR.achHook) BRR.achHook('mapa'); await openTrack(t); } catch (e) { toast('No se pudo crear: ' + e.message); } };
    $('e3_name').oninput = () => { if (T) { T.name = $('e3_name').value.trim().slice(0, 40) || 'Mi circuito'; dirtySave = true; } };
    $('e3_w').oninput = () => { if (!T) return; if (!drag || drag.kind !== 'w') { snap(); drag = { kind: 'w' }; } T.w = +$('e3_w').value; $('e3_wv').textContent = T.w + ' m'; roadChanged(); };
    $('e3_w').onchange = () => { if (drag && drag.kind === 'w') drag = null; };
    $('e3_close').onclick = () => { if (!T) return; snap(); T.open = !T.open; roadUI(); roadChanged(); };
    $('e3_rev').onclick = () => { if (!T || T.road.length < 2) return; snap(); T.road.reverse(); roadChanged(); };
    $('e3_clear').onclick = () => { if (!T) return; snap(); T.road = []; T.open = true; roadUI(); roadChanged(); };
    $('e3_surf').onchange = () => { if (T) { T.surf = $('e3_surf').value; dirtySave = true; } };
    $('e3_kerbs').onchange = () => { if (T) { T.kerbs = $('e3_kerbs').checked; dirtySave = true; } };
    $('e3_laps').onchange = () => { if (T) { T.laps = Math.max(1, Math.min(20, +$('e3_laps').value || 3)); dirtySave = true; } };
    $('e3_nitros').onchange = () => { if (T) { T.nitros = Math.max(0, Math.min(12, +$('e3_nitros').value || 0)); dirtySave = true; } };
    $('e3_kind').onchange = () => { if (T) { T.kind = $('e3_kind').value; dirtySave = true; } };
    $('e3_hora').onchange = () => { if (T) { T.hora = $('e3_hora').value || undefined; dirtySave = true; } };
    $('e3_clima').onchange = () => { if (T) { T.clima = $('e3_clima').value || undefined; dirtySave = true; } };
    $('e3_desc').oninput = () => { if (T) { T.desc = $('e3_desc').value.trim().slice(0, 80); dirtySave = true; } };
    $('e3_place').onchange = () => { if (!T) return; const pi = $('e3_place').value; if (pi === '') { delete T.lon; delete T.lat; delete T.placeName; } else { const P = ED.PLACES[+pi]; T.lon = P[1]; T.lat = P[2]; T.placeName = P[0]; } dirtySave = true; };
    $('e3_coverf').onclick = () => $('e3_coverfile').click();
    $('e3_coverfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !T) return; try { const im = await createImageBitmap(f); setCover(im, im.width, im.height); } catch (x) { toast('No se puede leer esa imagen'); } };
    $('e3_coversh').onclick = () => { if (T) { shot = true; } };   // la foto se saca al dibujar el siguiente fotograma (sin las asas ni el pincel)
    $('e3_coverx').onclick = () => { if (!T) return; snap(); delete T.cover; coverUI(); saveNow(false); };
    $('e3_hills').onclick = () => randomTerrain($('e3_hstyle').value); $('e3_flatall').onclick = () => { if (!T) return; snap(); hf.fill(48); syncH(); terrAll(); };
    $('e3_fill').onclick = () => { if (!T) return; snap(); T.t.fill(brush.tile); terrAll(); };
    $('e3_dup').onclick = duplicate; $('e3_del').onclick = delSel; $('e3_ground').onclick = () => { if (!sel.length) return; snap(); for (const o of selObjs()) delete o.y; selUI(); };
    $('e3_oy').onchange = () => { const L = selObjs(); if (!L.length) return; snap(); const v = Math.max(-30, Math.min(300, +$('e3_oy').value || 0)); for (const o of L) { if (v) o.y = v; else delete o.y; } };
    $('e3_or').onchange = () => { const L = selObjs(); if (!L.length) return; snap(); for (const o of L) o.r = ((+$('e3_or').value || 0) % 360 + 360) % 360; };
    $('e3_ornd').onchange = () => { objRnd = $('e3_ornd').checked; };
    $('e3_osearch').oninput = fillCatalog; $('e3_obj').onchange = () => { objPick = $('e3_obj').value; othumb(); };
    // ratón
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); const nx = e.clientX - r.left, ny = e.clientY - r.top; onMove(nx, ny, e); mouse.x = nx; mouse.y = ny; mouse.in = true; padMode = false; });
    cv.addEventListener('mouseleave', () => { mouse.in = false; });
    cv.addEventListener('mousedown', e => { cv.focus(); const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; padMode = false; onDown(e.button, e); e.preventDefault(); });
    addEventListener('mouseup', e => { if (isOpen) onUp(e.button, e); });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (e.altKey && sel.length) { nudgeY(-Math.sign(e.deltaY) * (e.ctrlKey ? 1 : 0.5)); return; } if (e.shiftKey && sel.length) { rotSel(-Math.sign(e.deltaY) * 15); return; } const k = Math.exp(e.deltaY * 0.0012); if (k < 1 && T) { camMats(); const h = hitTerrain(rayAt(mouse.x, mouse.y)); if (h) { const f = 1 - k; cam.t[0] += (h.p[0] - cam.t[0]) * f; cam.t[2] += (h.p[2] - cam.t[2]) * f; } } zoom(k); }, { passive: false });   // rueda: zoom hacia donde apunta el ratón
    addEventListener('keydown', e => { if (!isOpen || !T) return; const tg = e.target, typing = tg && (tg.tagName === 'INPUT' && tg.type !== 'range' && tg.type !== 'checkbox' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' && tg.size > 1); if (typing && !(e.ctrlKey && /^[sz]$/i.test(e.key))) return; onKey(e); });
    addEventListener('keyup', e => { keys[e.code] = false; });
    addEventListener('resize', () => { if (isOpen) resize(); });
  }
  function toast(t) { const e = $('e3_toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 1900); }
  function resize() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d)); }
  function setTool(t) { tool = t; for (const b of host.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === t); for (const p of host.querySelectorAll('[data-p]')) p.hidden = p.dataset.p !== t; if (t !== 'sel' && t !== 'obj') { sel = []; selUI(); } helpUI(); if (t === 'obj') othumb(); }
  function helpUI() {
    const H = { sel: 'Clic: elegir · arrastrar: mover · asas: mover en un eje, subir o girar · Supr: borrar · Ctrl+D: duplicar · R: girar 15° · Re Pág / Av Pág: subir / bajar',
      terr: 'Clic y arrastra para pintar el relieve · [ ]: tamaño · Mayús: al revés (bajar ↔ subir)', paint: 'Clic y arrastra para pintar el suelo con la baldosa elegida',
      road: 'Clic: añadir punto · arrastrar: mover · clic derecho / Supr: quitar', obj: 'Clic en el suelo: poner el objeto elegido', set: 'Ajustes del mapa' };
    $('e3_help').innerHTML = (H[tool] || '') + '<br>Cámara: botón derecho girar · central (o Mayús+derecho) desplazar · rueda acercar · WASD moverte · Q/E girar'; }

  // ---------- abrir / guardar ----------
  async function open(track) {
    ED = BRR.editor; if (!ED || !ED.files) return; if (!host) build();
    if (BRR.editor.isOpen && BRR.editor.isOpen()) BRR.editor.hide();
    host.hidden = false; isOpen = true; resize();
    if (!R) { try { R = new BRR.Renderer(cv); R.cull = false; } catch (e) { toast('Sin WebGL2: el editor 3D no puede abrirse'); return; } }
    { const sel2 = $('e3_theme'); if (!sel2.options.length) sel2.innerHTML = ED.THEMES.filter(t => ED.files().has(t + '.LEV')).map(t => `<option>${t}</option>`).join(''); }
    if (track) await openTrack(track); else if (!T) showHome(); else $('e3_home').hidden = true;
    setTool(tool); lastT = performance.now(); requestAnimationFrame(frame); cv.focus();
  }
  async function showHome() {
    $('e3_home').hidden = false; const L = await ED.listTracks(), el = $('e3_list');
    el.innerHTML = L.length ? L.map(r => `<div class="rpl" data-id="${esc(r.id)}"><div><b>${esc(r.name)}</b> <span class="small">(${esc(r.base)})</span><br><span class="small">${new Date(r.updated).toLocaleString()}${r.len ? ' · ' + r.len + ' m' : ''}</span></div><button class="main">Abrir</button></div>`).join('') : '<p class="small">Aún no tienes mapas.</p>';
    for (const b of el.querySelectorAll('button')) b.onclick = async () => { const t = await ED.get(b.closest('.rpl').dataset.id); if (t) await openTrack(t); };
  }
  async function openTrack(t) {
    if (t.mx || t.kanjo || t.derby) { toast('Este tipo de mapa aún no se puede editar en 3D (llegará en las próximas fases)'); return; }
    $('e3_home').hidden = true; toast('Cargando…');
    T = t; ED.setK(T); CS = 8 * (T.cellK || 1); B = await ED.loadBase(ED.files(), T.base); if (T.roadTile == null) T.roadTile = B.roadTile; if (!T.objs) T.objs = [];
    hf = Float32Array.from(T.h); disp = Float32Array.from(T.h); undo = []; redo = []; sel = []; drag = null;
    $('e3_name').value = T.name || ''; $('e3_base').textContent = T.base; $('e3_w').value = T.w || 14; $('e3_wv').textContent = (T.w || 14) + ' m'; $('e3_surf').value = T.surf || ED.defSurf(T.base); $('e3_kerbs').checked = !!T.kerbs;
    { const ps = $('e3_place'); if (ps.options.length < 2) ps.innerHTML = '<option value="">Sin lugar</option>' + ED.PLACES.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join(''); ps.value = T.placeName ? String(ED.PLACES.findIndex(p => p[0] === T.placeName)) : ''; }
    $('e3_hora').value = T.hora || ''; $('e3_clima').value = T.clima || ''; $('e3_desc').value = T.desc || ''; coverUI();
    $('e3_laps').value = T.laps || 3; $('e3_nitros').value = T.nitros || 0; $('e3_kind').value = T.kind || 'normal'; $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; roadUI();
    const env = BRR.envOf(T.base); R.setEnvironment([-0.35, 0.75, 0.55], SKY[env] || SKY.CITY);
    for (const c of chunks) freeUp(c); chunks = []; if (atlasTex) { R.gl.deleteTexture(atlasTex); atlasTex = null; } makeAtlas(); tilesUI();
    for (const [, m] of meshCache) if (m && m.up) R.free(m.up); meshCache.clear();
    await loadCatalog(); prepare(true); terrAll(); roadChanged(true);
    // cámara: sobre el recorrido (o el centro del mapa)
    let cx = 128, cz = 128; if (T.road.length) { cx = T.road.reduce((a, p) => a + p[0], 0) / T.road.length; cz = T.road.reduce((a, p) => a + p[1], 0) / T.road.length; }
    let ext = 40; for (const p of T.road) ext = Math.max(ext, Math.hypot(p[0] - cx, p[1] - cz)); cam.t = toW(cx, cz, groundY(cx, cz)); cam.dist = Math.min(1500, Math.max(120, ext * CS * 1.6)); cam.yaw = 0.6; cam.pitch = 0.8; dirtySave = false; toast('Listo');
  }
  // portada: recortada a 16:9 (sin estirar ni difuminar)
  let shot = false;
  function setCover(src, w, h) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d'), k = Math.max(480 / w, 270 / h); g.drawImage(src, (480 - w * k) / 2, (270 - h * k) / 2, w * k, h * k);
    snap(); T.cover = c.toDataURL('image/jpeg', 0.82); coverUI(); saveNow(false); toast('Portada puesta'); }
  function coverUI() { if (T) $('e3_cover').src = T.cover || ED.preview(T.road, T.base, 480, 270); }
  function readUI() { if (!T) return; T.name = $('e3_name').value.trim().slice(0, 40) || 'Mi circuito'; }
  async function saveNow(msg) { if (!T) return; readUI(); syncH(); const S = ED.spline(T.road); T.lenM = Math.round(S.total || 0); await ED.saveTrack(T); dirtySave = false; if (msg) toast('Guardado'); }
  async function play() { if (!T) return; if (T.road.length < 3) { toast('El recorrido necesita al menos 3 puntos'); return; } await saveNow(false); const t = T; host.hidden = true; isOpen = false; ED.play3d(t); }
  function close() { host.hidden = true; isOpen = false; }
  async function exit() { if (T && dirtySave) await saveNow(false); close(); if (ED && ED.close) ED.close(); }

  // ---------- deshacer ----------
  const cur = () => ({ h: T.h.slice(), t: T.t.slice(), road: JSON.stringify(T.road), objs: JSON.stringify(T.objs), w: T.w, open: !!T.open });
  function snap() { syncH(); undo.push(cur()); if (undo.length > 40) undo.shift(); redo = []; dirtySave = true; }
  function restore(s) { T.h = s.h; hf = Float32Array.from(T.h); T.t = s.t; T.road = JSON.parse(s.road); T.objs = JSON.parse(s.objs); T.w = s.w; T.open = s.open; sel = []; selUI(); roadUI(); $('e3_w').value = T.w; prepare(true); terrAll(); roadChanged(true); dirtySave = true; }
  function doUndo() { if (!T || !undo.length) return; syncH(); redo.push(cur()); restore(undo.pop()); }
  function doRedo() { if (!T || !redo.length) return; syncH(); undo.push(cur()); restore(redo.pop()); }
  function syncH() { if (!T || !hf) return; const h = T.h; for (let k = 0; k < 65536; k++) h[k] = Math.max(0, Math.min(255, Math.round(hf[k]))); }

  // ---------- terreno: textura de baldosas (atlas) y trozos de malla ----------
  function makeAtlas() {
    const nT = B.nT, cols = 16, rows = Math.ceil(nT / cols), P = 36, c = document.createElement('canvas'); c.width = cols * P; c.height = rows * P; const g = c.getContext('2d');
    for (let t = 0; t < nT; t++) { const ox = (t % cols) * P, oy = (t / cols | 0) * P; g.save(); g.beginPath(); g.rect(ox, oy, P, P); g.clip(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) g.drawImage(B.thumbs[t], ox + 2 + a * 32, oy + 2 + b * 32); g.restore(); }
    const d = g.getImageData(0, 0, c.width, c.height).data, mb = new BRR.MeshBuilder(null); mb.textures.set('E3ATL', { w: c.width, h: c.height, data: new Uint8Array(d.buffer) });
    const gg = mb.group('tex:E3ATL'); gg.pos.push(0, 0, 0, 0, 0, 0, 0, 0, 0); gg.uv.push(0, 0, 0, 0, 0, 0); gg.lay.push(0, 0, 0);
    const up = R.upload(mb); atlasTex = up[0].tex; up[0].tex = null; R.free(up); const ai = (R.allTex || []).indexOf(atlasTex); if (ai >= 0) R.allTex.splice(ai, 1);
    atlasInfo = { cols, P, W: c.width, H: c.height };
  }
  const tileUV = t => { const { cols, P, W, H } = atlasInfo, ox = (t % cols) * P + 2, oy = (t / cols | 0) * P + 2; return [ox / W, oy / H, (ox + 32) / W, (oy + 32) / H]; };
  function freeUp(up) { if (!up) return; for (const b of up) b.tex = null; R.free(up); }
  function uploadAtl(mb) { mb.textures.set('E3ATL', { w: 1, h: 1, data: new Uint8Array([255, 255, 255, 255]) }); const up = R.upload(mb); for (const b of up) if (b.key !== 'COLOR' && b.tex) { R.gl.deleteTexture(b.tex); const i = (R.allTex || []).indexOf(b.tex); if (i >= 0) R.allTex.splice(i, 1); b.tex = atlasTex; } return up; }
  const CH = 32;   // casillas por trozo (8×8 trozos)
  function chunkMesh(ci, cj) {
    const mb = new BRR.MeshBuilder(null), g = mb.group('tex:E3ATL'), x0 = ci * CH, z0 = cj * CH;
    for (let z = z0; z < Math.min(255, z0 + CH); z++) for (let x = x0; x < Math.min(255, x0 + CH); x++) {
      const [u0, v0, u1, v1] = tileUV(T.t[z * 256 + x] || 0), P = (a, b) => toW(a, b, disp[b * 256 + a] * HY), A = P(x, z), Bq = P(x + 1, z), C = P(x + 1, z + 1), D = P(x, z + 1);
      const UV = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
      for (const k of [0, 2, 1, 0, 3, 2]) { const p = [A, Bq, C, D][k]; g.pos.push(p[0], p[1], p[2]); g.uv.push(UV[k][0], UV[k][1]); g.lay.push(0); } }
    return uploadAtl(mb);
  }
  function terrAll() { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = j * 8 + i; freeUp(chunks[k]); chunks[k] = chunkMesh(i, j); } }
  function terrArea(x0, z0, x1, z1) { const a = Math.max(0, Math.floor((x0 - 1) / CH)), b = Math.min(7, Math.floor((x1 + 1) / CH)), c = Math.max(0, Math.floor((z0 - 1) / CH)), d = Math.min(7, Math.floor((z1 + 1) / CH));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = j * 8 + i; freeUp(chunks[k]); chunks[k] = chunkMesh(i, j); } }
  // alturas que se ven: las del juego (bajo la carretera, allanadas y sin baches)
  function prepare(now) { if (!now) { prepDirty = true; prepT = performance.now(); return; } prepDirty = false; syncH(); ED.setK(T); let P = null; try { P = ED.prepare(T, B); } catch (e) { }
    disp = P && P.hf ? Float32Array.from(P.hf) : Float32Array.from(hf); return P; }

  // ---------- recorrido: cinta de la carretera, salida y controles ----------
  function roadUI() { $('e3_close').textContent = T && !T.open ? '✂ Abrir circuito' : '🔁 Cerrar circuito'; }
  function roadChanged(now) { dirtySave = true; if (!now) { prepare(false); return; } const P = prepare(true); if (!now) return; rebuildRoad(P); }
  function rebuildRoad(P) {
    freeUp(roadUp); roadUp = null; if (gateUp) R.free(gateUp); gateUp = null; if (!T.road.length) return;
    const S = ED.spline(T.road, 0.25, !!T.open && T.road.length >= 2); if (S.length < 2) return; const half = (T.w || 14) / 2, n = S.length, mb = new BRR.MeshBuilder(null), g = mb.group('tex:E3ATL'), [u0, v0, u1, v1] = tileUV(T.roadTile ?? B.roadTile);
    const pt = (i, off) => { const p = S[Math.min(i, n - 1)], x = p.x + p.tz * off / CS, z = p.z + p.tx * off / CS; return toW(x, z, hAt(disp, x, z) * HY + 0.12); };
    const last = T.open ? n - 1 : n;
    for (let i = 0; i < last; i++) { const j = T.open ? i + 1 : (i + 1) % n, M = 4; for (let m = 0; m < M; m++) { const a0 = -half + 2 * half * m / M, a1 = -half + 2 * half * (m + 1) / M, uA = u0 + (u1 - u0) * m / M, uB = u0 + (u1 - u0) * (m + 1) / M, vA = i % 4 / 4, vB = vA + 0.25;
      const A = pt(i, a0), Bq = pt(i, a1), C = pt2(j, a1), D = pt2(j, a0), UV = [[uA, v0 + (v1 - v0) * vA], [uB, v0 + (v1 - v0) * vA], [uB, v0 + (v1 - v0) * vB], [uA, v0 + (v1 - v0) * vB]];
      for (const k of [0, 2, 1, 0, 3, 2]) { const p = [A, Bq, C, D][k]; g.pos.push(p[0], p[1], p[2]); g.uv.push(UV[k][0], UV[k][1]); g.lay.push(2); } } }
    function pt2(j, off) { return pt(j, off); }
    roadUp = uploadAtl(mb);
    if (P && P.gates && !T.open) { const gm = new BRR.MeshBuilder(null), gc = gm.group('COLOR');
      for (const gt of P.gates) { const p = gt.p, col = gt.num === 0 ? [1, 0.85, 0.15] : [0.25, 0.6, 1]; for (const sg of [-1, 1]) { const x = p.x + p.tz * (half + 0.6) * sg / CS, z = p.z + p.tx * (half + 0.6) * sg / CS; primBox(gc, toW(x, z, hAt(disp, x, z) * HY + 3), [0.35, 3, 0.35], col); }
        const y = hAt(disp, p.x, p.z) * HY + 6.2; primBar(gc, toW(p.x + p.tz * (half + 0.6) / CS, p.z + p.tx * (half + 0.6) / CS, y), toW(p.x - p.tz * (half + 0.6) / CS, p.z - p.tx * (half + 0.6) / CS, y), 0.35, col); }
      gateUp = R.upload(gm); }
  }

  // ---------- figuras sencillas (asas, postes, marcas) ----------
  function primBox(g, c, h, col) { const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(v => [c[0] + v[0] * h[0], c[1] + v[1] * h[1], c[2] + v[2] * h[2]]);
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...P[f[k]]); g.col.push(...col); g.lay.push(0); } }
  function primBar(g, a, b, r, col) { const d = V().sub(b, a), L = V().len(d) || 1, f = V().mul(d, 1 / L), up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = V().norm(V().cross(f, up)), u = V().cross(s, f), n = 8;
    for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283, o0 = V().add(V().mul(s, Math.cos(a0) * r), V().mul(u, Math.sin(a0) * r)), o1 = V().add(V().mul(s, Math.cos(a1) * r), V().mul(u, Math.sin(a1) * r));
      const P = [V().add(a, o0), V().add(a, o1), V().add(b, o1), V().add(b, o0)]; for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...P[k]); g.col.push(...col); g.lay.push(0); } } }
  function primRing(g, r, w, col) { const n = 48; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283; primBar(g, [Math.cos(a0) * r, 0, Math.sin(a0) * r], [Math.cos(a1) * r, 0, Math.sin(a1) * r], w, col); } }
  function primCone(g, a, b, r, col) { const d = V().sub(b, a), f = V().norm(d), up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = V().norm(V().cross(f, up)), u = V().cross(s, f), n = 10;
    for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283, p0 = V().add(a, V().add(V().mul(s, Math.cos(a0) * r), V().mul(u, Math.sin(a0) * r))), p1 = V().add(a, V().add(V().mul(s, Math.cos(a1) * r), V().mul(u, Math.sin(a1) * r)));
      for (const p of [p0, p1, b, p0, a, p1]) { g.pos.push(...p); g.col.push(...col); g.lay.push(0); } } }
  function getPrims() { if (prims) return prims; const mk = f => { const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'); f(g); return R.upload(mb); };
    const arrow = col => mk(g => { primBar(g, [0, 0, 0], [0, 0.8, 0], 0.035, col); primCone(g, [0, 0.8, 0], [0, 1, 0], 0.09, col); });
    prims = { ax: { x: arrow([1, 0.3, 0.25]), y: arrow([0.35, 0.9, 0.4]), z: arrow([0.3, 0.6, 1]) }, axH: arrow([1, 1, 0.6]), ring: mk(g => primRing(g, 0.72, 0.03, [1, 0.82, 0.2])), ringH: mk(g => primRing(g, 0.72, 0.045, [1, 1, 0.6])),
      post: mk(g => primBar(g, [0, 0, 0], [0, 6, 0], 0.5, [1, 0.85, 0.2])), postS: mk(g => primBar(g, [0, 0, 0], [0, 7, 0], 0.65, [1, 0.12, 0.08])), postH: mk(g => primBar(g, [0, 0, 0], [0, 6.5, 0], 0.65, [1, 1, 1])),
      ringBrush: mk(g => primRing(g, 1, 0.012, [1, 1, 1])), selBox: mk(g => { for (const [a, b] of [[[-1, 0, -1], [1, 0, -1]], [[1, 0, -1], [1, 0, 1]], [[1, 0, 1], [-1, 0, 1]], [[-1, 0, 1], [-1, 0, -1]], [[-1, 1, -1], [1, 1, -1]], [[1, 1, -1], [1, 1, 1]], [[1, 1, 1], [-1, 1, 1]], [[-1, 1, 1], [-1, 1, -1]], [[-1, 0, -1], [-1, 1, -1]], [[1, 0, -1], [1, 1, -1]], [[1, 0, 1], [1, 1, 1]], [[-1, 0, 1], [-1, 1, 1]]]) primBar(g, a, b, 0.012, [1, 0.85, 0.2]); }),
      box: mk(g => primBox(g, [0, 1, 0], [1, 1, 1], [0.8, 0.5, 0.3])) };
    return prims; }

  // ---------- objetos: catálogo y modelos ----------
  async function loadCatalog() {
    const AM = await ED.allModels(), by = new Map(); for (const n of B.models) by.set(n, T.base); for (const g of AM) for (const n of g.names) if (!by.has(n)) by.set(n, g.lev);
    for (const n of Object.keys(BRR.PROC_OBJS || {})) if (!BRR.PROC_OBJS[n].hide) by.set(n, 'BRR');
    catalog = [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([n, lev]) => ({ n, lev, label: BRR.PROC_OBJS && BRR.PROC_OBJS[n] ? n + ' (' + BRR.PROC_OBJS[n].label + ')' : n + (lev !== T.base ? ' · ' + lev : '') }));
    if (!objPick || !catalog.some(c => c.lev + '|' + c.n === objPick)) objPick = catalog.length ? catalog[0].lev + '|' + catalog[0].n : null; fillCatalog(); }
  function fillCatalog() { const q = ($('e3_osearch').value || '').toLowerCase(), L = catalog.filter(c => !q || c.label.toLowerCase().includes(q)).slice(0, 600);
    $('e3_obj').innerHTML = L.map(c => `<option value="${esc(c.lev + '|' + c.n)}">${esc(c.label)}</option>`).join(''); if (objPick) $('e3_obj').value = objPick; }
  let othA = 0, othL = null;
  async function othumb() { if (!objPick || !ED.objThumb) return; const [lev, n] = objPick.split('|'); try { othL = await ED.objThumb(lev, n); } catch (e) { othL = null; } }
  const levOf = o => BRR.PROC_OBJS && BRR.PROC_OBJS[o.n] ? 'BRR' : o.s || T.base;
  function meshOf(o) {
    const lev = levOf(o), key = lev + '|' + o.n; if (meshCache.has(key)) return meshCache.get(key); meshCache.set(key, null);
    (async () => { try { let mb;
        if (lev === 'BRR') { const D = BRR.PROC_OBJS[o.n]; if (!D || D.smoke) { meshCache.set(key, { up: null, c: [0, 1, 0], r: 1.5, h: [1, 1, 1] }); return; } mb = D.build().mb; }
        else { const files = ED.files(), A = await files.archive(lev + '.LEV'), sc = BRR.text(A.get(lev + '.TXT')), mp = (sc.match(/^map\s+(\w+)/m) || [0, 'MAP'])[1].toUpperCase(), env = BRR.envOf(lev), E = files.has(env + '.ENV') ? await files.archive(env + '.ENV') : new Map();
          const col = A.get(mp + '.COL') || E.get('CARSEL.RAW'), pal = BRR.pal6(col.subarray(0, 768)), raw = A.get(o.n + '.3DW'); if (!raw) { meshCache.set(key, { up: null, c: [0, 1, 0], r: 1.5, h: [1, 1, 1] }); return; }
          mb = new BRR.MeshBuilder(pal); mb.addModel(BRR.parse3DW(raw), v => BRR.toGL(v[0], v[1], v[2]), n => A.get(n + '.TM') || E.get(n + '.TM') || null); }
        let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of mb.groups.values()) for (let i = 0; i < g.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.pos[i + k]); hi[k] = Math.max(hi[k], g.pos[i + k]); }
        if (!(hi[0] > lo[0])) { lo = [-1, 0, -1]; hi = [1, 2, 1]; }
        const c = lo.map((v, k) => (v + hi[k]) / 2), h = hi.map((v, k) => Math.max(0.3, (v - lo[k]) / 2));
        meshCache.set(key, { up: R.upload(mb), c, h, r: Math.hypot(...h), lo, hi }); } catch (e) { meshCache.set(key, { up: null, c: [0, 1, 0], r: 1.5, h: [1, 1, 1] }); } })();
    return null; }
  // giro del objeto (grados) → matriz del mundo (la misma que usa el juego)
  function rotOf(o) { const a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = o.k || 1;
    if (levOf(o) === 'BRR') return [[c * k, 0, -s * k], [0, k, 0], [s * k, 0, c * k]];
    const Ro = BRR.rot(0, a, 0), F = [1, -1, -1]; return [0, 1, 2].map(i => [0, 1, 2].map(j => F[i] * Ro[i][j] * F[j])); }
  const objPos = o => toW(o.x, o.z, groundY(o.x, o.z) + (+o.y || 0));
  const selObjs = () => sel.filter(s => s.kind === 'obj').map(s => s.o).filter(o => T.objs.includes(o));
  function selUI() { const L = selObjs(); $('e3_selinfo').textContent = L.length ? (L.length === 1 ? L[0].n + (L[0].s ? ' (de ' + L[0].s + ')' : '') : L.length + ' ' + (BRR.t || (x => x))('objetos elegidos')) : 'Nada elegido';
    $('e3_oy').value = L.length === 1 ? (+L[0].y || 0) : ''; $('e3_or').value = L.length === 1 ? Math.round(L[0].r || 0) : ''; }

  // ---------- cámara, rayos y proyección ----------
  let VP = null, IVP = null, eye = [0, 0, 0];
  function camMats() { const c = cam, cp = Math.cos(c.pitch); eye = [c.t[0] + Math.sin(c.yaw) * cp * c.dist, c.t[1] + Math.sin(c.pitch) * c.dist, c.t[2] + Math.cos(c.yaw) * cp * c.dist];
    const view = M4().lookAt(eye, c.t, [0, 1, 0]), proj = M4().persp(0.9, cv.width / cv.height, 0.5, 4000); VP = M4().mul(proj, view); IVP = M4().inv(VP); return { view, proj }; }
  const xf4 = (m, v) => [0, 1, 2, 3].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i] * v[3]);
  function rayAt(px, py) { const d = Math.min(2, devicePixelRatio || 1), W = cv.width / d, H = cv.height / d, nx = px / W * 2 - 1, ny = 1 - py / H * 2, a = xf4(IVP, [nx, ny, -1, 1]), b = xf4(IVP, [nx, ny, 1, 1]);
    const p0 = a.slice(0, 3).map(v => v / a[3]), p1 = b.slice(0, 3).map(v => v / b[3]); return { o: p0, d: V().norm(V().sub(p1, p0)) }; }
  function proj(p) { const d = Math.min(2, devicePixelRatio || 1), W = cv.width / d, H = cv.height / d, c = xf4(VP, [p[0], p[1], p[2], 1]); if (c[3] <= 0.01) return null; return [(c[0] / c[3] + 1) / 2 * W, (1 - c[1] / c[3]) / 2 * H]; }
  function hitTerrain(ray) { const { o, d } = ray; let t = 0, prev = null; const step = 2;
    for (let i = 0; i < 2600; i++, t += step) { const p = V().madd(o, d, t), cx = p[0] / CS, cz = -p[2] / CS; if (t > 50 && (cx < -40 || cz < -40 || cx > 296 || cz > 296) && (d[1] >= 0 || p[1] < -20)) break;
      const inside = cx >= 0 && cz >= 0 && cx <= 255 && cz <= 255, gy = inside ? groundY(cx, cz) : 0, above = p[1] - gy;
      if (above < 0) { let a = t - step, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2, q = V().madd(o, d, m), qx = q[0] / CS, qz = -q[2] / CS; if (q[1] - groundY(Math.max(0, Math.min(255, qx)), Math.max(0, Math.min(255, qz))) < 0) b = m; else a = m; }
        const q = V().madd(o, d, b); return { p: q, t: b, cx: q[0] / CS, cz: -q[2] / CS, inside }; } prev = above; }
    return null; }
  function hitObject(ray) { let best = null; const { o, d } = ray;
    for (const ob of T.objs) { const m = meshCache.get(levOf(ob) + '|' + ob.n); const p = objPos(ob), Rm = rotOf(ob), c = m ? V().add(p, BRR.mv(Rm, m.c)) : V().add(p, [0, 1.5, 0]), r = (m ? m.r : 1.5) * (ob.k || 1);
      const oc = V().sub(o, c), b = V().dot(oc, d), cc = V().dot(oc, oc) - r * r, disc = b * b - cc; if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t < 0 && cc > 0) continue;
      // dentro de la esfera: afina con la caja girada
      if (m && m.h) { const Rt = [[Rm[0][0], Rm[1][0], Rm[2][0]], [Rm[0][1], Rm[1][1], Rm[2][1]], [Rm[0][2], Rm[1][2], Rm[2][2]]], k2 = (ob.k || 1) ** 2, lo2 = BRR.mv(Rt, V().sub(o, c)).map(v => v / k2), ld = BRR.mv(Rt, d).map(v => v / k2);
        let t0 = -1e9, t1 = 1e9; for (let a = 0; a < 3; a++) { const h = m.h[a] * 1.05 + 0.3; if (Math.abs(ld[a]) < 1e-9) { if (Math.abs(lo2[a]) > h) { t0 = 1e9; break; } continue; } let u = (-h - lo2[a]) / ld[a], w = (h - lo2[a]) / ld[a]; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); }
        if (t0 > t1 || t1 < 0) continue; if (!best || t0 < best.t) best = { o: ob, t: Math.max(0, t0) }; continue; }
      if (!best || t < best.t) best = { o: ob, t: Math.max(0, t) }; }
    return best; }
  function hitRoadPoint(px, py) { let best = null; T.road.forEach((p, i) => { const s = proj(toW(p[0], p[1], groundY(p[0], p[1]) + 3)), s0 = proj(toW(p[0], p[1], groundY(p[0], p[1]))); if (!s) return; const dd = Math.min(Math.hypot(s[0] - px, s[1] - py), s0 ? Math.hypot(s0[0] - px, s0[1] - py) : 1e9); if (dd < 16 && (!best || dd < best.d)) best = { i, d: dd }; }); return best; }
  // asas del objeto elegido: tamaño fijo en pantalla
  function gizmoFrame() { const L = selObjs(); if (!L.length) return null; const c = L.reduce((a, o) => V().add(a, objPos(o)), [0, 0, 0]).map(v => v / L.length), s = V().len(V().sub(eye, c)) * 0.16; return { c, s }; }
  function gizmoHit(px, py) { const G = gizmoFrame(); if (!G) return null; const c0 = proj(G.c); if (!c0) return null; let best = null;
    for (const [ax, dir] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, -1]]]) { const e = proj(V().madd(G.c, dir, G.s)); if (!e) continue; const d = segDist(px, py, c0, e); if (d < 10 && (!best || d < best.d)) best = { kind: 'ax', ax, dir, d }; }
    let prev = null; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = proj(V().add(G.c, [Math.cos(a) * G.s * 0.72, 0, Math.sin(a) * G.s * 0.72])); if (q && prev) { const d = segDist(px, py, prev, q); if (d < 8 && (!best || d < best.d - 2)) best = { kind: 'ring', d }; } prev = q; }
    return best; }
  function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)); return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); }
  function axisParam(ray, c, dir) { const w0 = V().sub(c, ray.o), a = V().dot(dir, dir), b = V().dot(dir, ray.d), cc = V().dot(ray.d, ray.d), d = V().dot(dir, w0), e = V().dot(ray.d, w0), den = a * cc - b * b; if (Math.abs(den) < 1e-6) return null; return (b * e - cc * d) / den; }

  // ---------- entrada ----------
  function cursor() { if (padMode) { const d = Math.min(2, devicePixelRatio || 1); return [cv.width / d / 2, cv.height / d / 2]; } return [mouse.x, mouse.y]; }
  function onDown(btn, e) {
    if (!T) return; const [px, py] = cursor(); camMats(); const ray = rayAt(px, py);
    if (btn === 2 || btn === 1) { drag = { kind: btn === 1 || (e && e.shiftKey) ? 'pan' : 'orbit', x: px, y: py, moved: false, btn, rclick: btn === 2 }; return; }
    if (tool === 'sel' || tool === 'obj') {
      const gh = sel.length ? gizmoHit(px, py) : null;
      if (gh) { snap(); const G = gizmoFrame(), L = selObjs(); drag = { kind: gh.kind === 'ring' ? 'rot' : 'axis', ax: gh.ax, dir: gh.dir, c: G.c, s0: gh.kind === 'ax' ? axisParam(ray, G.c, gh.dir) : null, a0: Math.atan2(py - (proj(G.c) || [0, 0])[1], px - (proj(G.c) || [0, 0])[0]), base: L.map(o => ({ o, x: o.x, z: o.z, y: +o.y || 0, r: o.r || 0 })) }; return; }
      const ho = hitObject(ray), ht = hitTerrain(ray);
      if (ho && (!ht || ho.t <= ht.t + 2)) { const it = sel.find(s => s.kind === 'obj' && s.o === ho.o);
        if (e && e.shiftKey) { if (it) sel = sel.filter(s => s !== it); else sel.push({ kind: 'obj', o: ho.o }); selUI(); return; }
        if (!it) sel = [{ kind: 'obj', o: ho.o }]; selUI(); snap(); const gp = ht ? [ht.cx, ht.cz] : [ho.o.x, ho.o.z];
        drag = { kind: 'move', g0: gp, base: selObjs().map(o => ({ o, x: o.x, z: o.z })), moved: false }; return; }
      if (tool === 'obj' && ht && ht.inside && objPick) { snap(); const [lev, n] = objPick.split('|'), o = { n, x: +ht.cx.toFixed(2), z: +ht.cz.toFixed(2), r: objRnd ? Math.round(Math.random() * 360) : 0 }; if (lev !== 'BRR' && lev !== T.base) o.s = lev; T.objs.push(o); sel = [{ kind: 'obj', o }]; selUI(); meshOf(o); drag = { kind: 'move', g0: [ht.cx, ht.cz], base: [{ o, x: o.x, z: o.z }] }; return; }
      if (!(e && e.shiftKey)) { sel = []; selUI(); } return; }
    if (tool === 'road') { const hp = hitRoadPoint(px, py); if (hp) { snap(); drag = { kind: 'rpt', i: hp.i }; return; } const ht = hitTerrain(ray); if (!ht || !ht.inside) return; snap(); addRoadPoint(ht.cx, ht.cz); return; }
    if (tool === 'terr' || tool === 'paint') { const ht = hitTerrain(ray); if (!ht || !ht.inside) return; snap(); drag = { kind: tool, flat: hAt(hf, ht.cx, ht.cz), inv: !!(e && e.shiftKey) }; brushAt(ht.cx, ht.cz, 1 / 60); return; }
  }
  function onMove(nx, ny, e) { if (!drag) return; const dx = nx - (drag.x ?? nx), dy = ny - (drag.y ?? ny);
    if (drag.kind === 'orbit') { cam.yaw -= dx * 0.006; cam.pitch = Math.max(0.08, Math.min(1.5, cam.pitch + dy * 0.005)); drag.x = nx; drag.y = ny; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; }
    else if (drag.kind === 'pan') { const k = cam.dist * 0.0018, rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);   // el suelo sigue al ratón
      cam.t[0] += -dx * k * rx + dy * k * fx; cam.t[2] += -dx * k * rz + dy * k * fz; drag.x = nx; drag.y = ny; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; }
  }
  function onUp(btn, e) { if (!drag) return; const d = drag; drag = null;
    if ((d.kind === 'orbit' || d.kind === 'pan') && d.rclick && !d.moved && T) {   // clic derecho sin arrastrar: quitar el punto del recorrido
      const [px, py] = cursor(); if (tool === 'road') { camMats(); const hp = hitRoadPoint(px, py); if (hp) { snap(); T.road.splice(hp.i, 1); roadChanged(true); } } return; }
    if (d.kind === 'terr') { const P = prepare(true); terrAll(); rebuildRoad(P); }
    if (d.kind === 'rpt') roadChanged(true);
    if (d.kind === 'move' || d.kind === 'axis' || d.kind === 'rot') selUI(); }
  function addRoadPoint(cx, cz) { const R0 = T.road, p = [+cx.toFixed(2), +cz.toFixed(2)];
    if (T.open || R0.length < 3) R0.push(p); else { let bi = 0, bd = 1e9; for (let i = 0; i < R0.length; i++) { const a = R0[i], b = R0[(i + 1) % R0.length], d = segDist(p[0], p[1], a, b); if (d < bd) { bd = d; bi = i; } } R0.splice(bi + 1, 0, p); }
    roadChanged(true); }
  function zoom(k) { cam.dist = Math.max(8, Math.min(1800, cam.dist * k)); }
  function nudgeY(dy) { const L = selObjs(); if (!L.length) return; snap(); for (const o of L) { const v = Math.max(-30, Math.min(300, (+o.y || 0) + dy)); if (Math.abs(v) > 1e-3) o.y = +v.toFixed(2); else delete o.y; } selUI(); }
  function rotSel(d) { const L = selObjs(); if (!L.length) return; snap(); for (const o of L) o.r = (((o.r || 0) + d) % 360 + 360) % 360; selUI(); }
  function delSel() { if (tool === 'road' && drag == null) { const hp = mouse.in ? hitRoadPoint(mouse.x, mouse.y) : null; if (hp) { snap(); T.road.splice(hp.i, 1); roadChanged(true); return; } }
    const L = selObjs(); if (!L.length) return; snap(); T.objs = T.objs.filter(o => !L.includes(o)); sel = []; selUI(); }
  function duplicate() { const L = selObjs(); if (!L.length) return; snap(); const nw = L.map(o => ({ ...o, x: +(o.x + 1.5).toFixed(2), z: +(o.z + 1.5).toFixed(2) })); T.objs.push(...nw); sel = nw.map(o => ({ kind: 'obj', o })); selUI(); toast('Duplicado: arrástralo donde quieras'); }
  function frameSel() { const G = gizmoFrame(); if (G) { cam.t = G.c.slice(); cam.dist = Math.min(cam.dist, 60); } }
  function onKey(e) {
    const k = e.key, c = e.ctrlKey || e.metaKey; keys[e.code] = true;
    if (c && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; } if (c && (k === 'y' || k === 'Y')) { e.preventDefault(); doRedo(); return; }
    if (c && (k === 's' || k === 'S')) { e.preventDefault(); saveNow(true); return; } if (c && (k === 'd' || k === 'D')) { e.preventDefault(); duplicate(); return; }
    if (k === 'F5') { e.preventDefault(); play(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); delSel(); return; }
    if (k === 'Escape') { sel = []; selUI(); drag = null; return; }
    if (/^[1-6]$/.test(k) && !c) { setTool(['sel', 'terr', 'paint', 'road', 'obj', 'set'][+k - 1]); return; }
    if ((k === 'r' || k === 'R') && !c) { rotSel(e.shiftKey ? -15 : 15); return; }
    if (k === 'PageUp') { e.preventDefault(); nudgeY(e.shiftKey ? 5 : 0.5); return; } if (k === 'PageDown') { e.preventDefault(); nudgeY(e.shiftKey ? -5 : -0.5); return; }
    if (k === 'f' || k === 'F') { frameSel(); return; }
    if (k === '[') { brush.r = Math.max(1, brush.r - 1); $('e3_r').value = brush.r; $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; return; } if (k === ']') { brush.r = Math.min(40, brush.r + 1); $('e3_r').value = brush.r; $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; return; }
    if (/^(Arrow|Key[WASDQE])/.test(e.code)) e.preventDefault();
  }

  // ---------- pinceles ----------
  function brushAt(cx, cz, dt) {
    if (tool === 'paint') { const r = brush.pr; for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { if (x < 0 || z < 0 || x > 254 || z > 254) continue; if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > r + 0.5) continue; T.t[z * 256 + x] = brush.tile; }
      terrArea(cx - r - 1, cz - r - 1, cx + r + 1, cz + r + 1); dirtySave = true; return; }
    const r = brush.r, k = brush.str * dt, mode = drag && drag.inv ? (brush.mode === 'up' ? 'down' : brush.mode === 'down' ? 'up' : brush.mode) : brush.mode;
    const old = mode === 'smooth' ? hf.slice() : null;
    for (let z = Math.max(0, Math.floor(cz - r)); z <= Math.min(255, Math.ceil(cz + r)); z++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(255, Math.ceil(cx + r)); x++) {
      const d = Math.hypot(x - cx, z - cz) / r; if (d >= 1) continue; const f = 0.5 + 0.5 * Math.cos(d * Math.PI), i = z * 256 + x;
      if (mode === 'up') hf[i] += 60 * k * f; else if (mode === 'down') hf[i] -= 60 * k * f;
      else if (mode === 'flat') hf[i] += (drag.flat - hf[i]) * Math.min(1, 6 * k * f);
      else if (mode === 'smooth') { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const xx = x + a, zz = z + b; if (xx < 0 || zz < 0 || xx > 255 || zz > 255) continue; s += old[zz * 256 + xx]; n++; } hf[i] += (s / n - hf[i]) * Math.min(1, 8 * k * f); }
      else if (mode === 'noise') hf[i] += (Math.random() - 0.5) * 70 * k * f;
      hf[i] = Math.max(0, Math.min(255, hf[i])); disp[i] = hf[i]; }
    terrArea(cx - r, cz - r, cx + r, cz + r); dirtySave = true; }
  function randomTerrain(style) { if (!T) return; snap(); ED.genHills(T.h, style); hf = Float32Array.from(T.h);   // el mismo generador que el editor 2D
    const P = prepare(true); terrAll(); rebuildRoad(P); toast('Terreno nuevo (Ctrl+Z para deshacer)'); }

  // ---------- baldosas del panel ----------
  function tilesUI() { for (const [id, get, set] of [['e3_tiles', () => brush.tile, v => { brush.tile = v; }], ['e3_rtile', () => T.roadTile, v => { snap(); T.roadTile = v; roadChanged(true); }]]) {
      const el = $(id); el.innerHTML = ''; B.thumbs.forEach((c, i) => { const b = document.createElement('canvas'); b.width = b.height = 32; b.getContext('2d').drawImage(c, 0, 0); b.title = 'Baldosa ' + i; if (i === get()) b.className = 'on';
        b.onclick = () => { set(i); for (const x of el.children) x.classList.toggle('on', x === b); }; el.appendChild(b); }); }
    brush.tile = B.groundTile; const t0 = $('e3_tiles').children[brush.tile]; if (t0) { for (const x of $('e3_tiles').children) x.classList.remove('on'); t0.classList.add('on'); } }

  // ---------- mando ----------
  function pollPad(dt) {
    const P = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; if (!P.length) return; const g = P[0], b = i => !!(g.buttons[i] && g.buttons[i].pressed), ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : v; };
    const pr = i => b(i) && !padPrev[i]; const any = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15].some(i => b(i)) || Math.abs(ax(0)) + Math.abs(ax(1)) + Math.abs(ax(2)) + Math.abs(ax(3)) > 0 || (g.buttons[6] && g.buttons[6].value > 0.2) || (g.buttons[7] && g.buttons[7].value > 0.2);
    if (any) padMode = true; if (!padMode) { padPrev = {}; for (let i = 0; i < g.buttons.length; i++) padPrev[i] = b(i); return; }
    const sp = cam.dist * 1.1 * dt, lx = ax(0), ly = ax(1); if (lx || ly) { cam.t[0] += (lx * Math.cos(cam.yaw) + ly * Math.sin(cam.yaw)) * sp; cam.t[2] += (-lx * Math.sin(cam.yaw) + ly * Math.cos(cam.yaw)) * sp; }
    cam.yaw -= ax(2) * 2.2 * dt; cam.pitch = Math.max(0.08, Math.min(1.5, cam.pitch + ax(3) * 1.6 * dt));
    const lt = g.buttons[6] ? g.buttons[6].value : 0, rt = g.buttons[7] ? g.buttons[7].value : 0; if (lt > 0.1 || rt > 0.1) zoom(Math.exp((lt - rt) * 1.8 * dt));
    if (pr(0)) onDown(0, null); if (!b(0) && padPrev[0]) onUp(0, null);
    if (pr(1)) { sel = []; selUI(); drag = null; } if (pr(2)) delSel();
    if (pr(3)) { const L = ['sel', 'terr', 'paint', 'road', 'obj']; setTool(L[(L.indexOf(tool) + 1) % L.length]); toast(host.querySelector(`[data-t="${tool}"]`).textContent); }
    if (tool === 'sel' || tool === 'obj') { if (pr(4)) rotSel(-15); if (pr(5)) rotSel(15); if (pr(12)) nudgeY(0.5); if (pr(13)) nudgeY(-0.5); }
    else if (tool === 'terr') { const M = ['up', 'down', 'flat', 'smooth', 'noise']; if (pr(4) || pr(5)) { brush.mode = M[(M.indexOf(brush.mode) + (pr(5) ? 1 : M.length - 1)) % M.length]; for (const x of host.querySelectorAll('[data-m]')) x.classList.toggle('on', x.dataset.m === brush.mode); toast(host.querySelector(`[data-m="${brush.mode}"]`).textContent); }
      if (pr(12)) { brush.r = Math.min(40, brush.r + 1); $('e3_r').value = brush.r; } if (pr(13)) { brush.r = Math.max(1, brush.r - 1); $('e3_r').value = brush.r; } if (pr(15)) { brush.str = Math.min(2, brush.str + 0.2); $('e3_s').value = Math.round(brush.str * 5); } if (pr(14)) { brush.str = Math.max(0.2, brush.str - 0.2); $('e3_s').value = Math.round(brush.str * 5); } $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; }
    else if (tool === 'paint') { if (pr(12)) { brush.pr = Math.min(30, brush.pr + 1); $('e3_pr').value = brush.pr; } if (pr(13)) { brush.pr = Math.max(0, brush.pr - 1); $('e3_pr').value = brush.pr; } if (pr(15) || pr(14)) { brush.tile = (brush.tile + (pr(15) ? 1 : B.nT - 1)) % B.nT; for (const [i, x] of [...$('e3_tiles').children].entries()) x.classList.toggle('on', i === brush.tile); } }
    if (pr(9)) play();
    padPrev = {}; for (let i = 0; i < g.buttons.length; i++) padPrev[i] = b(i);
  }

  // ---------- cada fotograma ----------
  function frame(now) {
    if (!isOpen) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; if (!T || !R) return;
    pollPad(dt); $('e3_cross').hidden = !padMode;
    // teclado: moverse y girar
    { const sp = cam.dist * 1.1 * dt, f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      if (f || s) { cam.t[0] += (s * Math.cos(cam.yaw) - f * Math.sin(cam.yaw)) * sp; cam.t[2] += (-s * Math.sin(cam.yaw) - f * Math.cos(cam.yaw)) * sp; }
      if (keys.KeyQ) cam.yaw += 1.6 * dt; if (keys.KeyE) cam.yaw -= 1.6 * dt; }
    cam.t[0] = Math.max(-200, Math.min(256 * CS + 200, cam.t[0])); cam.t[2] = Math.max(-256 * CS - 200, Math.min(200, cam.t[2]));
    { const cx = cam.t[0] / CS, cz = -cam.t[2] / CS, gy = cx >= 0 && cz >= 0 && cx <= 255 && cz <= 255 ? groundY(cx, cz) : 0; cam.t[1] += (gy - cam.t[1]) * Math.min(1, dt * 6); }
    const { view, proj: P } = camMats(); const [px, py] = cursor(), ray = rayAt(px, py);
    // arrastres que siguen al cursor
    hoverHit = (mouse.in || padMode) ? hitTerrain(ray) : null;
    if (drag) {
      if ((drag.kind === 'terr' || drag.kind === 'paint') && hoverHit && hoverHit.inside) brushAt(hoverHit.cx, hoverHit.cz, dt);
      else if (drag.kind === 'rpt' && hoverHit && hoverHit.inside) { T.road[drag.i] = [+hoverHit.cx.toFixed(2), +hoverHit.cz.toFixed(2)]; if (!drag.t || now - drag.t > 60) { drag.t = now; rebuildRoad(null); } }
      else if (drag.kind === 'move' && hoverHit) { const ctl = keys.ControlLeft || keys.ControlRight; let dx = hoverHit.cx - drag.g0[0], dz = hoverHit.cz - drag.g0[1]; if (ctl) { dx = Math.round(dx * CS) / CS; dz = Math.round(dz * CS) / CS; }
        for (const q of drag.base) { q.o.x = +Math.max(0, Math.min(255, q.x + dx)).toFixed(3); q.o.z = +Math.max(0, Math.min(255, q.z + dz)).toFixed(3); } }
      else if (drag.kind === 'axis' && drag.s0 != null) { const s = axisParam(ray, drag.c, drag.dir); if (s != null) { let d = s - drag.s0; if (keys.ControlLeft || keys.ControlRight) d = Math.round(d);
          for (const q of drag.base) { if (drag.ax === 'y') { const v = Math.max(-30, Math.min(300, q.y + d)); if (Math.abs(v) > 1e-3) q.o.y = +v.toFixed(2); else delete q.o.y; } else if (drag.ax === 'x') q.o.x = +Math.max(0, Math.min(255, q.x + d / CS)).toFixed(3); else q.o.z = +Math.max(0, Math.min(255, q.z + d / CS)).toFixed(3); } } }
      else if (drag.kind === 'rot') { const c0 = proj(drag.c) || [0, 0]; let a = Math.atan2(py - c0[1], px - c0[0]) - drag.a0; let deg = a * 180 / Math.PI * (cam.pitch > 0 ? 1 : -1); if (keys.ControlLeft || keys.ControlRight) deg = Math.round(deg / 15) * 15;
        for (const q of drag.base) q.o.r = +(((q.r - deg) % 360 + 360) % 360).toFixed(1); }
    }
    if (prepDirty && now - prepT > 200) rebuildRoad(prepare(true));
    hover = null; if (!drag && (tool === 'sel' || tool === 'obj') && sel.length) hover = gizmoHit(px, py);
    // dibujo
    R.begin(eye, view, P, 4000, R.hor || [0.6, 0.7, 0.8]);
    for (const c of chunks) if (c) R.draw(c);
    if (roadUp) R.draw(roadUp); if (gateUp) R.drawGlow(gateUp, null, 0.6);
    const pr = getPrims();
    // objetos (los lejanos o detrás de la cámara no se dibujan)
    const fw = V().norm(V().sub(cam.t, eye)), maxD = Math.max(700, cam.dist * 3);
    for (const o of T.objs) { const p = objPos(o), d = V().sub(p, eye), dl = V().len(d); if (dl > maxD) continue; if (V().dot(d, fw) < -40) continue; const m = meshOf(o), W = M4().fromRT(rotOf(o), p);
      if (m && m.up) R.draw(m.up, W); else R.draw(pr.box, W); }
    if (shot) { shot = false; setCover(cv, cv.width, cv.height); return; }   // foto para la portada: antes de dibujar asas y marcas
    // recorrido: postes en los puntos (rojo: la salida)
    if (tool === 'road') T.road.forEach((p, i) => { const W = M4().fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], toW(p[0], p[1], groundY(p[0], p[1]))); R.drawGlow(drag && drag.kind === 'rpt' && drag.i === i ? pr.postH : i === 0 ? pr.postS : pr.post, W, 0.5); });
    // pincel: aro en el suelo
    if ((tool === 'terr' || tool === 'paint') && hoverHit && hoverHit.inside) { const r = (tool === 'paint' ? brush.pr + 0.5 : brush.r) * CS, n = 40; for (let i = 0; i < n; i++) { const a = i / n * 6.283, cx = hoverHit.cx + Math.cos(a) * r / CS, cz = hoverHit.cz + Math.sin(a) * r / CS; if (cx < 0 || cz < 0 || cx > 255 || cz > 255) continue; R.drawGlow(pr.box, M4().fromRT([[0.25, 0, 0], [0, 0.25, 0], [0, 0, 0.25]], toW(cx, cz, groundY(cx, cz) + 0.1)), 1); } }
    // elegidos: caja y asas (encima de todo)
    const L = selObjs();
    for (const o of L) { const m = meshCache.get(levOf(o) + '|' + o.n); if (!m) continue; const Rm = rotOf(o), h = m.h, p = objPos(o), c = V().add(p, BRR.mv(Rm, [m.c[0], m.c[1] - h[1], m.c[2]]));
      const S2 = [0, 1, 2].map(i => [0, 1, 2].map(j => Rm[i][j] * [h[0] + 0.15, h[1] * 2 + 0.15, h[2] + 0.15][j])); R.drawGlow(pr.selBox, M4().fromRT(S2, c), 1); }
    const G = gizmoFrame();
    if (G) { const gl = R.gl; gl.disable(gl.DEPTH_TEST); const s = G.s;
      const A = { x: [[0, -s, 0], [s, 0, 0], [0, 0, s]], y: [[s, 0, 0], [0, s, 0], [0, 0, s]], z: [[s, 0, 0], [0, 0, -s], [0, s, 0]] };   // columnas: la flecha (eje Y del modelo) apunta hacia +X, +Y o −Z
      for (const ax of ['x', 'y', 'z']) { const C = A[ax], Rm = [[C[0][0], C[1][0], C[2][0]], [C[0][1], C[1][1], C[2][1]], [C[0][2], C[1][2], C[2][2]]], on = (hover && hover.kind === 'ax' && hover.ax === ax) || (drag && drag.kind === 'axis' && drag.ax === ax);
        R.drawGlow(on ? pr.axH : pr.ax[ax], M4().fromRT(Rm, G.c), 1); }
      const onR = (hover && hover.kind === 'ring') || (drag && drag.kind === 'rot'); R.drawGlow(onR ? pr.ringH : pr.ring, M4().fromRT([[s, 0, 0], [0, s, 0], [0, 0, s]], G.c), 1); gl.enable(gl.DEPTH_TEST); }
    // estado
    if (!frame.t || now - frame.t > 200) { frame.t = now; const tx = hoverHit && hoverHit.inside ? `x ${Math.round(hoverHit.cx * CS)} m · z ${Math.round(hoverHit.cz * CS)} m · ${(BRR.t || (x => x))('altura')} ${(groundY(hoverHit.cx, hoverHit.cz)).toFixed(1)} m` : '';
      const t = BRR.t || (x => x); $('e3_stat').textContent = `${T.objs.length} ${t('objetos')} · ${t('recorrido')} ${T.road.length} ${t('puntos')}${tx ? ' · ' + tx : ''}${dirtySave ? ' · ' + t('sin guardar') : ''}`; }
    // miniatura del objeto elegido en el catálogo
    if (tool === 'obj' && othL && othL.frame) { othA += dt * 0.8; const c = othL.frame(othA), g = $('e3_othumb').getContext('2d'); g.clearRect(0, 0, 192, 150); g.drawImage(c, 0, -21); }
  }

  BRR.editor3d = { open, close, isOpen: () => isOpen && !!host && !host.hidden, cur: () => T, _dbg: { cam, proj: p => { camMats(); return proj(p); }, objPos: o => objPos(o), sel: () => selObjs(), gizmo: () => gizmoFrame(), toW, groundY } };
})();
