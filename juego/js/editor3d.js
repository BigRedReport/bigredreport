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
  let bkPrev = false, undo = [], redo = [], objPick = null, catalog = [], meshCache = new Map(), prims = null, padMode = false, padPrev = {}, lastT = 0, dirtySave = false, objRnd = true;
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- coordenadas: casilla (cx, cz) del mapa ↔ mundo (x, y, z) del juego ----------
  const toW = (cx, cz, y) => [cx * CS, y, -cz * CS];
  const hAt = (A, x, z) => { const ix = Math.max(0, Math.min(254, Math.floor(x))), iz = Math.max(0, Math.min(254, Math.floor(z))), u = Math.max(0, Math.min(1, x - ix)), v = Math.max(0, Math.min(1, z - iz)), q = (a, b) => A[b * 256 + a];
    return (q(ix, iz) * (1 - u) + q(ix + 1, iz) * u) * (1 - v) + (q(ix, iz + 1) * (1 - u) + q(ix + 1, iz + 1) * u) * v; };
  const groundY = (cx, cz) => disp ? hAt(disp, cx, cz) * HY : 0;   // (#56-61: el ratón se movía antes de que cargara el relieve)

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
#ed3 [hidden]{display:none!important} #ed3 .e3tiles{display:grid;grid-template-columns:repeat(8,1fr);gap:3px} #ed3 .e3tiles canvas{width:100%;image-rendering:pixelated;border:2px solid transparent;border-radius:3px;cursor:pointer} #ed3 .e3tiles canvas.on{border-color:#ffd23f}
#ed3 .e3help{position:absolute;left:10px;bottom:10px;background:rgba(0,0,0,.55);padding:6px 10px;border-radius:8px;font-size:12px;line-height:1.5;pointer-events:none;max-width:60%}
#ed3 .e3stat{position:absolute;left:10px;top:10px;background:rgba(0,0,0,.55);padding:5px 10px;border-radius:8px;font-size:13px;pointer-events:none}
#ed3 .e3cross{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.5)} #ed3 .e3cross[hidden]{display:none}
#ed3 #e3_toast{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:rgba(0,0,0,.8);padding:7px 14px;border-radius:8px} #ed3 #e3_toast[hidden]{display:none}
#ed3 .e3home{position:absolute;inset:0;background:rgba(5,6,10,.92);display:flex;align-items:center;justify-content:center;z-index:3} #ed3 .e3home[hidden]{display:none} #ed3 .e3home .card{max-width:640px;width:92%;max-height:86vh;overflow:auto}
#ed3 .e3list .rpl{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line,#333)}
#ed3 select#e3_obj{width:100%} #ed3 .e3shpadd{display:grid;grid-template-columns:repeat(4,1fr);gap:5px} #ed3 .e3shpadd button{padding:6px 2px;font-size:12px} #ed3 .e3inv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px} #ed3 .e3inv .it{background:#151821;border:1px solid var(--line,#333);border-radius:8px;padding:4px;text-align:center;font-size:11px;cursor:pointer;position:relative} #ed3 .e3inv .it img{width:100%;aspect-ratio:1;object-fit:contain;display:block} #ed3 .e3inv .it.on{border-color:#ffd23f} #ed3 .e3inv .it .x{position:absolute;top:2px;right:2px;padding:0 5px;font-size:11px} #ed3 .e3beta{background:#ffd23f;color:#000;border-radius:6px;padding:1px 6px;font-size:11px;font-weight:bold}`;
    document.head.appendChild(st);
    host.innerHTML = `<div class="e3top"><b>🛠️ Editor de mapas</b> <input id="e3_name" maxlength="40" placeholder="Nombre del mapa"><span class="small">Tema: <b id="e3_base"></b></span>
      <span style="flex:1"></span><button id="e3_undo" title="Deshacer (Ctrl+Z)">↶</button><button id="e3_redo" title="Rehacer (Ctrl+Y)">↷</button><button id="e3_save" title="Guardar (Ctrl+S)">💾 Guardar</button><button id="e3_play" class="main" title="Probar (F5)">▶ Probar</button><button id="e3_my">📁 Mis mapas</button><button id="e3_exit">✕ Salir</button></div>
      <div class="e3main"><div class="e3cv"><canvas id="e3_cv" tabindex="0"></canvas><div class="e3stat" id="e3_stat"></div><div class="e3help" id="e3_help"></div><div class="e3cross" id="e3_cross" hidden></div><div id="e3_toast" hidden></div>
        <div class="e3home" id="e3_home" hidden><div class="card"><h2>🧊 Editor de mapas</h2><div id="e3_list" class="e3list"></div>
          <h3 style="margin:14px 0 6px">Mapa nuevo</h3><div class="e3row"><span>Modo</span><select id="e3_mode"><option value="normal">Normal (carreras, drift, karting, Grand Prix)</option><option value="mx">Motocross (Baja)</option><option value="derby">Destruction Derby</option><option value="kanjo">Kanjo</option></select></div><div class="e3row" id="e3_themerow"><span>Tema</span><select id="e3_theme"></select></div><div class="e3row"><button id="e3_new" class="main">Crear</button></div>
          <div class="e3row" style="margin-top:12px"><button id="e3_hback">↩ Volver al mapa</button><button id="e3_hclose">✕ Salir del editor</button></div></div></div></div>
      <div class="e3side"><div class="e3tools"><button data-t="sel" title="1">🖐 Mover</button><button data-t="terr" title="2">⛰️ Terreno</button><button data-t="paint" title="3">🎨 Suelo</button><button data-t="road" title="4">🛣️ Recorrido</button><button data-t="obj" title="5">🌴 Objetos</button><button data-t="shp" title="7">🔷 Formas</button><button data-t="set" title="6">⚙️ Ajustes</button></div>
        <div class="e3p" data-p="sel"><div id="e3_dbyp" hidden><p class="small">Clic en una plataforma para elegirla. Arrástrala para moverla o usa las asas: flechas para moverla, <b style="color:#ffd23f">aro</b> para girarla, los <b>cubos blancos</b> de las puntas para estirarla o cambiarle la dirección y las <b style="color:#5ae06a">flechas verdes</b> de las puntas para inclinarla (subir o bajar cada punta).</p>
          <div class="e3row"><button id="e3_dbeam" class="main">➕ Viga</button><button id="e3_dslab" class="main">➕ Losa</button><button id="e3_dramp" class="main">➕ Rampa</button></div>
          <div class="e3row"><span>Tipo</span><select id="e3_dk"><option value="v">Viga de madera</option><option value="l">Losa gris</option></select></div>
          <div class="e3row"><span class="small">Largo (m)</span><input type="number" id="e3_dlen" min="2" max="300" step="1" style="width:70px"><span class="small">Ancho (m)</span><input type="number" id="e3_dw" min="2" max="60" step="0.5" style="width:70px"></div>
          <div class="e3row"><span class="small">Altura (m)</span><input type="number" id="e3_dy" min="1" max="80" step="0.5" style="width:70px"><span class="small">Inclinación (°)</span><input type="number" id="e3_dtilt" min="-40" max="40" step="1" style="width:70px"></div>
          <div class="e3row"><button id="e3_ddup">⧉ Duplicar (Ctrl+D)</button><button id="e3_ddel">🗑 Borrar (Supr)</button></div><div class="small" id="e3_dinfo"></div></div>
        <div id="e3_objp"><p class="small">Clic en un objeto para elegirlo (Mayús+clic: varios). Arrástralo para moverlo por el suelo, o usa las asas: <b style="color:#ff5a4a">flecha roja</b>, <b style="color:#4aa8ff">azul</b> lo mueven en una dirección, la <b style="color:#5ae06a">verde</b> lo sube o lo baja y el <b style="color:#ffd23f">aro amarillo</b> lo gira. Ctrl mientras arrastras: de metro en metro y de 15° en 15°.</p>
          <div class="e3row"><button id="e3_dup">⧉ Duplicar (Ctrl+D)</button><button id="e3_del">🗑 Borrar (Supr)</button><button id="e3_ground">⤓ Bajar hasta el suelo</button></div>
          <div class="e3row"><span class="small">Altura sobre el suelo (m)</span><input type="number" id="e3_oy" step="0.5" style="width:80px"><span class="small">Giro (grados)</span><input type="number" id="e3_or" step="15" style="width:80px"></div><div class="small" id="e3_selinfo"></div></div></div>
        <div class="e3p" data-p="terr"><div class="e3row"><button data-m="up" class="on">⬆ Subir</button><button data-m="down">⬇ Bajar</button><button data-m="flat">▬ Allanar</button><button data-m="smooth">≈ Suavizar</button><button data-m="noise">〰 Rugoso</button></div>
          <div class="e3row"><span>Tamaño</span><input type="range" id="e3_r" min="1" max="40" value="6"><span id="e3_rv"></span></div><div class="e3row"><span>Fuerza</span><input type="range" id="e3_s" min="1" max="10" value="5"></div>
          <p class="small">Allanar deja todo a la altura donde empiezas a pintar. Bajo la carretera el terreno se allana solo.</p>
          <div class="e3row"><select id="e3_hstyle"><option value="suave">Colinas suaves</option><option value="medio">Desniveles intermedios</option><option value="montanas">Montañas grandes</option><option value="dunas">Dunas</option><option value="llano">Casi llano</option></select><button id="e3_hills">🎲 Al azar</button><button id="e3_flatall">Todo llano</button></div></div>
        <div class="e3p" data-p="paint"><div class="e3row"><span>Tamaño</span><input type="range" id="e3_pr" min="0" max="30" value="2"></div><div id="e3_tiles" class="e3tiles"></div><div class="e3row"><button id="e3_fill">Pintar todo con esta</button></div></div>
        <div class="e3p" data-p="road"><p class="small" id="e3_roadhelp">Clic en el suelo: añade un punto (abierto: detrás del último; cerrado: en el tramo más cercano). Arrastra un punto para moverlo · clic derecho o Supr: quitarlo. El poste rojo es la salida. Los controles (en azul) y la parrilla se ponen solos.</p>
          <div class="e3row"><span>Ancho</span><input type="range" id="e3_w" min="8" max="30" step="1"><span id="e3_wv"></span></div>
          <div id="e3_mxp" hidden><p class="small"><b>Motocross:</b> el primer punto es la salida (poste rojo), los siguientes son los waypoints (cilindros azules) y el último es la meta (cilindro amarillo). Cada clic añade uno al final.</p><div class="e3row"><button id="e3_mxtrees">🌲 Árboles al azar</button><button id="e3_mxbales">🟫 Balas de paja en los waypoints</button></div></div>
          <div id="e3_kjp" hidden><p class="small"><b>Kanjo:</b> la autopista va elevada y la ciudad, los muros y las farolas se generan solos alrededor. Elige un punto del recorrido (clic) para cambiar su altura o empezar un túnel con luces amarillas desde él.</p>
            <div class="e3row"><span class="small">Altura del tablero (m)</span><input type="number" id="e3_kjh" min="4" max="40" step="1" style="width:70px"><label class="small"><input type="checkbox" id="e3_kjtun"> Túnel desde este punto</label></div><div class="e3row"><button id="e3_kjcity">🏙 Ver la ciudad</button></div><div class="small" id="e3_kjinfo"></div></div>
          <div class="e3row"><button id="e3_close" class="main">🔁 Cerrar circuito</button><button id="e3_rev">⇄ Sentido</button><button id="e3_clear">Borrar recorrido</button></div>
          <div class="e3row" id="e3_surfrow"><span>Suelo</span><select id="e3_surf"><option value="asfalto">Asfalto</option><option value="tierra">Tierra</option><option value="arena">Arena</option><option value="nieve">Nieve</option></select><label class="small"><input type="checkbox" id="e3_kerbs"> Pianos en las curvas</label></div>
          <div id="e3_rtilerow"><p class="small">Textura de la carretera:</p><div id="e3_rtile" class="e3tiles"></div></div></div>
        <div class="e3p" data-p="obj"><canvas id="e3_othumb" width="192" height="150" style="display:block;width:100%;max-width:240px;margin:0 auto;border-radius:10px;background:radial-gradient(#2a3040,#10131b)"></canvas>
          <input id="e3_osearch" placeholder="Buscar…" style="width:100%"><select id="e3_obj" size="10"></select>
          <div class="e3row"><label class="small"><input type="checkbox" id="e3_ornd" checked> Giro al azar</label></div><p class="small">Clic en el suelo para poner el objeto elegido. Luego puedes moverlo con 🖐 Mover.</p></div>
        <div class="e3p" data-p="shp"><p class="small">Pon formas, estíralas y píntalas. Con varias elegidas (Mayús+clic) puedes agruparlas y se mueven juntas (por ejemplo, un tronco marrón y una esfera verde aplastada: un árbol). Lo que guardes en el inventario lo puedes poner en cualquier mapa.</p>
          <div class="e3shpadd" id="e3_shpadd"></div>
          <div id="e3_shpp"><div class="e3row"><span class="small">Tamaño (m)</span><input type="number" id="e3_ssx" min="0.1" max="400" step="0.5" style="width:62px" title="Ancho"><input type="number" id="e3_ssy" min="0.1" max="400" step="0.5" style="width:62px" title="Alto"><input type="number" id="e3_ssz" min="0.1" max="400" step="0.5" style="width:62px" title="Largo"></div>
            <div class="e3row"><span class="small">Inclinar (°)</span><input type="number" id="e3_srx" min="-90" max="90" step="5" style="width:62px" title="Hacia delante o atrás"><input type="number" id="e3_srz" min="-90" max="90" step="5" style="width:62px" title="A un lado"><span class="small">Color</span><input type="color" id="e3_scol" style="width:46px;height:30px;padding:0"><label class="small"><input type="checkbox" id="e3_ssol"> Sólida</label></div>
            <p class="small" style="margin:0">Cubos blancos: estirar · flechas: mover · aro: girar.</p></div>
          <div class="e3row"><button id="e3_grp">🔗 Agrupar (Ctrl+G)</button><button id="e3_ungrp">✂ Desagrupar</button></div>
          <div class="e3row"><button id="e3_copy">📋 Copiar (Ctrl+C)</button><button id="e3_paste">📌 Pegar (Ctrl+V)</button></div>
          <p class="small" style="margin:6px 0 2px"><b>🎒 Inventario</b></p><div class="e3row"><input id="e3_invname" maxlength="30" placeholder="Nombre (p. ej. Árbol)" style="flex:1"><button id="e3_invsave">Guardar lo elegido</button></div><div id="e3_inv" class="e3inv"></div></div>
        <div class="e3p" data-p="set"><div class="e3row"><span>Vueltas</span><input type="number" id="e3_laps" min="1" max="20" style="width:70px"><span>Nitros</span><input type="number" id="e3_nitros" min="0" max="12" style="width:70px"></div>
          <div class="e3row" id="e3_kindrow"><span>Modo</span><select id="e3_kind"><option value="normal">Normal (carreras, contrarreloj…)</option><option value="gp">Grand Prix</option><option value="drift">Drift</option><option value="kart">Karting</option></select></div>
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
    $('e3_my').onclick = async () => { if (T) await saveNow(false); showHome(); };
    $('e3_hclose').onclick = () => exit(); $('e3_hback').onclick = () => { if (T) $('e3_home').hidden = true; };
    $('e3_mode').onchange = () => { $('e3_themerow').hidden = $('e3_mode').value === 'derby'; };
    $('e3_new').onclick = async () => { try { const t = await ED.newTrack($('e3_theme').value, $('e3_mode').value); await ED.saveTrack(t); if (BRR.achHook) BRR.achHook('mapa'); await openTrack(t); } catch (e) { toast('No se pudo crear: ' + e.message); } };
    $('e3_name').oninput = () => { if (T) { T.name = $('e3_name').value.trim().slice(0, 40) || 'Mi circuito'; dirtySave = true; } };
    $('e3_w').oninput = () => { if (!T) return; if (!drag || drag.kind !== 'w') { snap(); drag = { kind: 'w' }; } T.w = +$('e3_w').value; $('e3_wv').textContent = T.w + ' m'; roadChanged(); };
    $('e3_w').onchange = () => { if (drag && drag.kind === 'w') drag = null; };
    $('e3_close').onclick = () => { if (!T) return; snap(); T.open = !T.open; roadUI(); roadChanged(); };
    $('e3_rev').onclick = () => { if (!T || pts().length < 2) return; snap(); ptReverse(); roadChanged(true); kjUI(); };
    $('e3_clear').onclick = () => { if (!T) return; snap(); ptClear(); if (mode !== 'mx') T.open = true; roadUI(); roadChanged(true); kjUI(); };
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
    $('e3_ornd').onchange = () => { objRnd = $('e3_ornd').checked; }; shpSetup();
    // derby
    $('e3_dbeam').onclick = () => dAdd('beam'); $('e3_dslab').onclick = () => dAdd('slab'); $('e3_dramp').onclick = () => dAdd('ramp');
    $('e3_ddup').onclick = dDup; $('e3_ddel').onclick = dDel;
    for (const id of ['e3_dk', 'e3_dlen', 'e3_dw', 'e3_dy', 'e3_dtilt']) $(id).onchange = dFromUI;
    // motocross y Kanjo
    $('e3_mxtrees').onclick = mxTrees; $('e3_mxbales').onclick = mxBales;
    $('e3_kjh').onchange = () => { if (!T || kjSel < 0 || !T.hs) return; snap(); T.hs[kjSel] = Math.max(4, Math.min(40, +$('e3_kjh').value || 12)); roadChanged(true); };
    $('e3_kjtun').onchange = () => { if (!T || kjSel < 0 || !T.tunP) return; snap(); T.tunP[kjSel] = $('e3_kjtun').checked; roadChanged(true); };
    $('e3_kjcity').onclick = () => { kjCityOn = !kjCityOn; $('e3_kjcity').classList.toggle('on', kjCityOn); kjCityDirty = true; if (kjCityOn) toast('Generando la ciudad…'); };
    $('e3_osearch').oninput = fillCatalog; $('e3_obj').onchange = () => { objPick = $('e3_obj').value; othumb(); };
    // ratón
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); const nx = e.clientX - r.left, ny = e.clientY - r.top; onMove(nx, ny, e); mouse.x = nx; mouse.y = ny; mouse.in = true; padMode = false; });
    cv.addEventListener('mouseleave', () => { mouse.in = false; });
    cv.addEventListener('mousedown', e => { cv.focus(); const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; padMode = false; onDown(e.button, e); e.preventDefault(); });
    addEventListener('mouseup', e => { if (isOpen) onUp(e.button, e); });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (e.altKey && sel.length) { nudgeY(-Math.sign(e.deltaY) * (e.ctrlKey ? 1 : 0.5)); return; } if (e.shiftKey && sel.length) { rotSel(-Math.sign(e.deltaY) * 15); return; } const k = Math.exp(e.deltaY * 0.0012); if (k < 1 && T) { camMats(); const ry = rayAt(mouse.x, mouse.y), h = mode === 'derby' ? (q => q && { p: q })(rayPlaneY(ry, 8)) : hitTerrain(ry); if (h) { const f = 1 - k; cam.t[0] += (h.p[0] - cam.t[0]) * f; cam.t[2] += (h.p[2] - cam.t[2]) * f; } } zoom(k); }, { passive: false });   // rueda: zoom hacia donde apunta el ratón
    addEventListener('keydown', e => { if (!isOpen || !T) return; const tg = e.target, typing = tg && (tg.tagName === 'INPUT' && tg.type !== 'range' && tg.type !== 'checkbox' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' && tg.size > 1); if (typing && !(e.ctrlKey && /^[sz]$/i.test(e.key))) return; onKey(e); });
    addEventListener('keyup', e => { keys[e.code] = false; });
    addEventListener('resize', () => { if (isOpen) resize(); });
  }
  function toast(t) { const e = $('e3_toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 1900); }
  function resize() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d)); }
  function setTool(t) { if (mode === 'derby' && !['sel', 'set'].includes(t)) t = 'sel'; tool = t; for (const b of host.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === t); for (const p of host.querySelectorAll('[data-p]')) p.hidden = p.dataset.p !== t; if (t !== 'sel' && t !== 'obj' && t !== 'shp') { sel = []; selUI(); } if (t !== 'shp' && invPlace) { invPlace = null; invUI(); } helpUI(); if (t === 'obj') othumb(); }
  function helpUI() {
    const H = { sel: 'Clic: elegir · arrastrar: mover · asas: mover en un eje, subir o girar · Supr: borrar · Ctrl+D: duplicar · R: girar 15° · Re Pág / Av Pág: subir / bajar',
      terr: 'Clic y arrastra para pintar el relieve · [ ]: tamaño · Mayús: al revés (bajar ↔ subir)', paint: 'Clic y arrastra para pintar el suelo con la baldosa elegida',
      road: 'Clic: añadir punto · arrastrar: mover · clic derecho / Supr: quitar', shp: 'Botones: poner una forma · cubos blancos: estirar · flechas: mover · aro: girar · Mayús+clic: elegir varias · Ctrl+G: agrupar · Ctrl+C / Ctrl+V: copiar y pegar', dby: 'Clic: elegir plataforma · arrastrar: mover · asas: mover, girar, estirar (cubos) e inclinar (flechas verdes) · imán: las puntas se pegan y se nivelan (Alt: sin imán) · Ctrl: de metro en metro', obj: 'Clic en el suelo: poner el objeto elegido', set: 'Ajustes del mapa' };
    $('e3_help').innerHTML = (H[mode === 'derby' && tool === 'sel' ? 'dby' : tool] || '') + '<br>Cámara: botón derecho girar · central (o Mayús+derecho) desplazar · rueda acercar · WASD moverte · Q/E girar'; }

  // ---------- abrir / guardar ----------
  async function open(track) {
    ED = BRR.editor; if (!ED || !ED.files) return; if (!host) build();
    if (BRR.editor.isOpen && BRR.editor.isOpen()) BRR.editor.hide();
    host.hidden = false; isOpen = true; resize();
    if (!R) { try { R = new BRR.Renderer(cv); R.cull = false; } catch (e) { toast('Sin WebGL2: el editor 3D no puede abrirse'); return; } }
    { const sel2 = $('e3_theme'); if (!sel2.options.length) sel2.innerHTML = ED.THEMES.filter(t => ED.files().has(t + '.LEV')).map(t => `<option>${t}</option>`).join(''); }
    if (track) await openTrack(track); else showHome();   // sin mapa: la lista (Mis mapas y Mapa nuevo), no el último que se abrió
    setTool(tool); lastT = performance.now(); requestAnimationFrame(frame); cv.focus();
  }
  async function showHome() {
    $('e3_home').hidden = false; $('e3_hback').hidden = !T; setTimeout(() => { const b = $('e3_home').querySelector('button.main, select'); if (b) b.focus(); }, 30); const L = await ED.listTracks(), el = $('e3_list');
    el.innerHTML = L.length ? L.map(r => `<div class="rpl" data-id="${esc(r.id)}"><div><b>${esc(r.name)}</b> <span class="small">(${esc(r.base)})</span><br><span class="small">${new Date(r.updated).toLocaleString()}${r.len ? ' · ' + r.len + ' m' : ''}</span></div><button class="main">Abrir</button></div>`).join('') : '<p class="small">Aún no tienes mapas.</p>';
    for (const b of el.querySelectorAll('button')) b.onclick = async () => { const t = await ED.get(b.closest('.rpl').dataset.id); if (t) await openTrack(t); };
  }
  async function openTrack(t) { try { await openTrack0(t); } catch (e) { console.error(e); $('e3_home').hidden = false; toast('No se pudo abrir el mapa: ' + (e && e.message || e)); } }
  async function openTrack0(t) {
    $('e3_home').hidden = true; toast('Cargando…'); mode = modeOf(t); kjSel = -1; dSel = -1; kjCityOn = false; $('e3_kjcity').classList.remove('on'); if (kjCity && kjCity.free) kjCity.free(); kjCity = null;
    if (mode === 'derby') { T = t; if (!T.derby) T.derby = { P: [] }; if (!T.objs) T.objs = []; if (!T.road) T.road = []; B = null; hf = null; CS = 8; undo = []; redo = []; sel = []; drag = null;
      $('e3_name').value = T.name || ''; $('e3_base').textContent = 'Destruction Derby'; $('e3_desc').value = T.desc || ''; coverUI(); { const ps = $('e3_place'); if (ps.options.length < 2) ps.innerHTML = '<option value="">Sin lugar</option>' + ED.PLACES.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join(''); ps.value = T.placeName ? String(ED.PLACES.findIndex(p => p[0] === T.placeName)) : ''; } $('e3_hora').value = T.hora || ''; $('e3_clima').value = T.clima || '';
      R.setEnvironment([-0.35, 0.75, 0.55], [0.55, 0.7, 0.85]); for (const c of chunks) freeUp(c); chunks = []; modeUI(); dMesh(); dUI(); cam.t = [0, 8, 0]; cam.dist = 230; cam.yaw = 0.6; cam.pitch = 0.75; dirtySave = false; toast('Listo'); return; }
    T = t; ED.setK(T); if (mode === 'mx' && !T.wp) T.wp = (T.road || []).slice(0, Math.max(0, (T.road || []).length - 1)).map(p => p.slice()); CS = 8 * (T.cellK || 1); B = await ED.loadBase(ED.files(), T.base); if (T.roadTile == null) T.roadTile = B.roadTile; if (!T.objs) T.objs = [];
    hf = Float32Array.from(T.h); disp = Float32Array.from(T.h); undo = []; redo = []; sel = []; drag = null;
    $('e3_name').value = T.name || ''; $('e3_base').textContent = T.base; $('e3_w').value = T.w || 14; $('e3_wv').textContent = (T.w || 14) + ' m'; $('e3_surf').value = T.surf || ED.defSurf(T.base); $('e3_kerbs').checked = !!T.kerbs;
    { const ps = $('e3_place'); if (ps.options.length < 2) ps.innerHTML = '<option value="">Sin lugar</option>' + ED.PLACES.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join(''); ps.value = T.placeName ? String(ED.PLACES.findIndex(p => p[0] === T.placeName)) : ''; }
    $('e3_hora').value = T.hora || ''; $('e3_clima').value = T.clima || ''; $('e3_desc').value = T.desc || ''; coverUI();
    $('e3_laps').value = T.laps || 3; $('e3_nitros').value = T.nitros || 0; $('e3_kind').value = T.kind || 'normal'; $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; roadUI();
    const env = BRR.envOf(T.base); R.setEnvironment([-0.35, 0.75, 0.55], SKY[env] || SKY.CITY);
    for (const c of chunks) freeUp(c); chunks = []; if (atlasTex) { R.gl.deleteTexture(atlasTex); atlasTex = null; } makeAtlas(); tilesUI();
    for (const [, m] of meshCache) if (m && m.up) R.free(m.up); meshCache.clear();
    modeUI(); kjUI(); await loadCatalog(); prepare(true); terrAll(); roadChanged(true);
    // cámara: sobre el recorrido (o el centro del mapa)
    let cx = 128, cz = 128; if (T.road.length >= 2) { cx = T.road.reduce((a, p) => a + p[0], 0) / T.road.length; cz = T.road.reduce((a, p) => a + p[1], 0) / T.road.length; }
    let ext = 40; for (const p of T.road) ext = Math.max(ext, Math.hypot(p[0] - cx, p[1] - cz)); cam.t = toW(cx, cz, groundY(cx, cz)); cam.dist = Math.min(1500, Math.max(120, ext * CS * 1.6)); cam.yaw = 0.6; cam.pitch = 0.8; dirtySave = false; toast('Listo');
  }
  // portada: recortada a 16:9 (sin estirar ni difuminar)
  let shot = false;
  function setCover(src, w, h) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d'), k = Math.max(480 / w, 270 / h); g.drawImage(src, (480 - w * k) / 2, (270 - h * k) / 2, w * k, h * k);
    snap(); T.cover = c.toDataURL('image/jpeg', 0.82); coverUI(); saveNow(false); toast('Portada puesta'); }
  function coverUI() { if (T) $('e3_cover').src = T.cover || (T.derby && BRR.derby ? BRR.derby.preview({ P: T.derby.P }) : ED.preview(mode === 'mx' ? (T.wp || []) : T.road, T.base, 480, 270)); }
  function readUI() { if (!T) return; T.name = $('e3_name').value.trim().slice(0, 40) || 'Mi circuito'; }
  async function saveNow(msg) { if (!T) return; readUI(); syncH(); if (mode === 'mx') ptsChanged(); if (mode === 'kanjo') kjTunFrac(); const S = ED.spline(T.road); T.lenM = Math.round(S.total || 0); await ED.saveTrack(T); dirtySave = false; if (msg) toast('Guardado'); }
  async function play() { if (!T) return; if (mode === 'derby') { if (DP().length < 2) { toast('La arena necesita al menos 2 plataformas'); return; } BRR.derby.setCustom(T); } else if (mode === 'mx') { if ((T.wp || []).length < 3) { toast('Pon al menos 3 puntos: salida, un waypoint y la meta'); return; } } else if (T.road.length < 3) { toast('El recorrido necesita al menos 3 puntos'); return; } else if (T.open) { snap(); T.open = false; roadUI(); roadChanged(true); } await saveNow(false); const t = T; host.hidden = true; isOpen = false; ED.play3d(t); }
  function close() { host.hidden = true; isOpen = false; }
  async function exit() { try { if (T && dirtySave) await saveNow(false); } catch (e) { console.error(e); } T = null; drag = null; sel = []; close(); if (ED && ED.close) ED.close(); if (ED && ED.afterExit) ED.afterExit(); }

  // ---------- deshacer ----------
  const cur = () => ({ h: T.h ? T.h.slice() : null, t: T.t ? T.t.slice() : null, road: JSON.stringify(T.road), objs: JSON.stringify(T.objs), w: T.w, open: !!T.open, x: JSON.stringify({ wp: T.wp, hs: T.hs, tunP: T.tunP, derby: T.derby }) });
  function snap() { syncH(); undo.push(cur()); if (undo.length > 40) undo.shift(); redo = []; dirtySave = true; }
  function restore(s) { const X = JSON.parse(s.x || '{}'); for (const k of ['wp', 'hs', 'tunP', 'derby']) if (X[k] !== undefined) T[k] = X[k]; if (mode === 'derby') { dSel = -1; dMesh(); dUI(); dirtySave = true; return; } T.h = s.h; hf = Float32Array.from(T.h); T.t = s.t; T.road = JSON.parse(s.road); T.objs = JSON.parse(s.objs); T.w = s.w; T.open = s.open; sel = []; selUI(); roadUI(); kjUI(); $('e3_w').value = T.w; prepare(true); terrAll(); roadChanged(true); dirtySave = true; }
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
    if (mode === 'mx') { mxRebuild(); return; } if (mode === 'kanjo') { freeUp(roadUp); roadUp = null; kjRebuild(); return; } if (mode === 'derby') return;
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
    if (o.n === 'SHAPE') { const key = mkey(o); let m = meshCache.get(key); if (!m) { const K = BRR.SHAPES.build(o.sh, o.col); m = { up: R.upload(K.mb), c: [0, 0.5, 0], h: [0.5, 0.5, 0.5], r: 0.87 }; meshCache.set(key, m); } return m; }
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
  const mkey = o => o.n === 'SHAPE' ? 'SH|' + o.sh + '|' + o.col : levOf(o) + '|' + o.n;
  function rotOf(o) { if (o.n === 'SHAPE') return BRR.SHAPES.mat(o); const a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = o.k || 1;
    if (levOf(o) === 'BRR') return [[c * k, 0, -s * k], [0, k, 0], [s * k, 0, c * k]];
    const Ro = BRR.rot(0, a, 0), F = [1, -1, -1]; return [0, 1, 2].map(i => [0, 1, 2].map(j => F[i] * Ro[i][j] * F[j])); }
  // los objetos propios (gradas, vallas, árboles, formas) van en unidades de 8 m; los del juego original, en casillas (en mapas con casillas de otro tamaño no es lo mismo)
  const fO = o => o.n === 'SHAPE' || (BRR.PROC_OBJS && BRR.PROC_OBJS[o.n]) ? 8 / CS : 1;
  const objPos = o => { const f = fO(o), cx = o.x * f, cz = o.z * f; return toW(cx, cz, groundY(Math.max(0, Math.min(255, cx)), Math.max(0, Math.min(255, cz))) + (+o.y || 0)); };
  const selObjs = () => sel.filter(s => s.kind === 'obj').map(s => s.o).filter(o => T.objs.includes(o));
  function selUI() { const L = selObjs(); $('e3_selinfo').textContent = L.length ? (L.length === 1 ? L[0].n + (L[0].s ? ' (de ' + L[0].s + ')' : '') : L.length + ' ' + (BRR.t || (x => x))('objetos elegidos')) : 'Nada elegido';
    $('e3_oy').value = L.length === 1 ? (+L[0].y || 0) : ''; $('e3_or').value = L.length === 1 ? Math.round(L[0].r || 0) : ''; shpUI(); }

  // ---------- cámara, rayos y proyección ----------
  let VP = null, IVP = null, eye = [0, 0, 0];
  function camMats() { const c = cam, cp = Math.cos(c.pitch); eye = [c.t[0] + Math.sin(c.yaw) * cp * c.dist, c.t[1] + Math.sin(c.pitch) * c.dist, c.t[2] + Math.cos(c.yaw) * cp * c.dist];
    const view = M4().lookAt(eye, c.t, [0, 1, 0]), proj = M4().persp(0.9, cv.width / cv.height, 0.5, 4000); VP = M4().mul(proj, view); IVP = M4().inv(VP); return { view, proj }; }
  const xf4 = (m, v) => [0, 1, 2, 3].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i] * v[3]);
  function rayAt(px, py) { const d = Math.min(2, devicePixelRatio || 1), W = cv.width / d, H = cv.height / d, nx = px / W * 2 - 1, ny = 1 - py / H * 2, a = xf4(IVP, [nx, ny, -1, 1]), b = xf4(IVP, [nx, ny, 1, 1]);
    const p0 = a.slice(0, 3).map(v => v / a[3]), p1 = b.slice(0, 3).map(v => v / b[3]); return { o: p0, d: V().norm(V().sub(p1, p0)) }; }
  function proj(p) { const d = Math.min(2, devicePixelRatio || 1), W = cv.width / d, H = cv.height / d, c = xf4(VP, [p[0], p[1], p[2], 1]); if (c[3] <= 0.01) return null; return [(c[0] / c[3] + 1) / 2 * W, (1 - c[1] / c[3]) / 2 * H]; }
  function hitTerrain(ray) { if (!disp || mode === 'derby') return null; const { o, d } = ray; let t = 0, prev = null; const step = 2;
    for (let i = 0; i < 2600; i++, t += step) { const p = V().madd(o, d, t), cx = p[0] / CS, cz = -p[2] / CS; if (t > 50 && (cx < -40 || cz < -40 || cx > 296 || cz > 296) && (d[1] >= 0 || p[1] < -20)) break;
      const inside = cx >= 0 && cz >= 0 && cx <= 255 && cz <= 255, gy = inside ? groundY(cx, cz) : 0, above = p[1] - gy;
      if (above < 0) { let a = t - step, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2, q = V().madd(o, d, m), qx = q[0] / CS, qz = -q[2] / CS; if (q[1] - groundY(Math.max(0, Math.min(255, qx)), Math.max(0, Math.min(255, qz))) < 0) b = m; else a = m; }
        const q = V().madd(o, d, b); return { p: q, t: b, cx: q[0] / CS, cz: -q[2] / CS, inside }; } prev = above; }
    return null; }
  function inv3(M) { const [a, b, c] = M[0], [d, e, f] = M[1], [g, h, i] = M[2], A = e * i - f * h, Bv = -(d * i - f * g), C = d * h - e * g, det = a * A + b * Bv + c * C; if (Math.abs(det) < 1e-12) return null; const k = 1 / det;
    return [[A * k, -(b * i - c * h) * k, (b * f - c * e) * k], [Bv * k, (a * i - c * g) * k, -(a * f - c * d) * k], [C * k, -(a * h - b * g) * k, (a * e - b * d) * k]]; }
  function hitObject(ray) { let best = null; const { o, d } = ray;
    for (const ob of T.objs) { const m = meshCache.get(mkey(ob)); const p = objPos(ob), Rm = rotOf(ob), c = m ? V().add(p, BRR.mv(Rm, m.c)) : V().add(p, [0, 1.5, 0]), r = (m ? m.r : 1.5) * (ob.n === 'SHAPE' ? Math.max(+ob.sx || 1, +ob.sy || 1, +ob.sz || 1) : (ob.k || 1));
      const oc = V().sub(o, c), b = V().dot(oc, d), cc = V().dot(oc, oc) - r * r, disc = b * b - cc; if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t < 0 && cc > 0) continue;
      // dentro de la esfera: afina con la caja girada
      if (m && m.h) { const Mi = inv3(Rm); if (!Mi) continue; const lo2 = BRR.mv(Mi, V().sub(o, c)), ld = BRR.mv(Mi, d);
        let t0 = -1e9, t1 = 1e9; for (let a = 0; a < 3; a++) { const h = m.h[a] * 1.05 + (ob.n === 'SHAPE' ? 0.02 : 0.3); if (Math.abs(ld[a]) < 1e-9) { if (Math.abs(lo2[a]) > h) { t0 = 1e9; break; } continue; } let u = (-h - lo2[a]) / ld[a], w = (h - lo2[a]) / ld[a]; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); }
        if (t0 > t1 || t1 < 0) continue; if (!best || t0 < best.t) best = { o: ob, t: Math.max(0, t0) }; continue; }
      if (!best || t < best.t) best = { o: ob, t: Math.max(0, t) }; }
    return best; }
  function hitRoadPoint(px, py) { let best = null; pts().forEach((p, i) => { const y0 = groundY(p[0], p[1]) + (mode === 'kanjo' && T.hs ? (+T.hs[i] || 12) : 0), s = proj(toW(p[0], p[1], y0 + 3)), s0 = proj(toW(p[0], p[1], y0)); if (!s) return; const dd = Math.min(Math.hypot(s[0] - px, s[1] - py), s0 ? Math.hypot(s0[0] - px, s0[1] - py) : 1e9); if (dd < 16 && (!best || dd < best.d)) best = { i, d: dd }; }); return best; }
  // asas del objeto elegido: tamaño fijo en pantalla
  function gizmoFrame() { const L = selObjs(); if (!L.length) return null; const c = L.reduce((a, o) => V().add(a, objPos(o)), [0, 0, 0]).map(v => v / L.length), s = V().len(V().sub(eye, c)) * 0.16; return { c, s }; }
  function gizmoHit(px, py) { const G = gizmoFrame(); if (!G) return null; const c0 = proj(G.c); if (!c0) return null; let best = null;
    for (const [ax, dir] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, -1]]]) { const e = proj(V().madd(G.c, dir, G.s)); if (!e) continue; const d = segDist(px, py, c0, e); if (d < 10 && (!best || d < best.d)) best = { kind: 'ax', ax, dir, d }; }
    let prev = null; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = proj(V().add(G.c, [Math.cos(a) * G.s * 0.72, 0, Math.sin(a) * G.s * 0.72])); if (q && prev) { const d = segDist(px, py, prev, q); if (d < 8 && (!best || d < best.d - 2)) best = { kind: 'ring', d }; } prev = q; }
    return best; }
  function sclHit(px, py) { const H = sclHandles(); if (!H) return null; let best = null; for (const h of H) { const q = proj(h.e); if (!q) continue; const d = Math.hypot(q[0] - px, q[1] - py); if (d < 12 && (!best || d < best.d)) best = { ...h, d }; } return best; }
  function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)); return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); }
  function axisParam(ray, c, dir) { const w0 = V().sub(c, ray.o), a = V().dot(dir, dir), b = V().dot(dir, ray.d), cc = V().dot(ray.d, ray.d), d = V().dot(dir, w0), e = V().dot(ray.d, w0), den = a * cc - b * b; if (Math.abs(den) < 1e-6) return null; return (b * e - cc * d) / den; }

  // ---------- entrada ----------
  function cursor() { if (padMode) { const d = Math.min(2, devicePixelRatio || 1); return [cv.width / d / 2, cv.height / d / 2]; } return [mouse.x, mouse.y]; }
  function onDown(btn, e) {
    if (!T) return; const [px, py] = cursor(); camMats(); const ray = rayAt(px, py);
    if (btn === 2 || btn === 1) { drag = { kind: btn === 1 || (e && e.shiftKey) ? 'pan' : 'orbit', x: px, y: py, moved: false, btn, rclick: btn === 2 }; return; }
    if (mode === 'derby') { if (tool === 'sel') dDown(px, py, e); return; }
    if (tool === 'sel' || tool === 'obj' || tool === 'shp') {
      const shift = !!(e && e.shiftKey), sh = sel.length && !shift ? sclHit(px, py) : null;   /* (Mayús: elegir varios, sin asas) */ if (sh) { snap(); drag = { kind: 'scl', h: sh, s0: axisParam(ray, sh.e, sh.u), base: { sx: +sh.o.sx || 1, sy: +sh.o.sy || 1, sz: +sh.o.sz || 1 } }; return; }
      const gh = sel.length && !shift ? gizmoHit(px, py) : null;
      if (gh) { snap(); const G = gizmoFrame(), L = selObjs(); drag = { kind: gh.kind === 'ring' ? 'rot' : 'axis', ax: gh.ax, dir: gh.dir, c: G.c, s0: gh.kind === 'ax' ? axisParam(ray, G.c, gh.dir) : null, a0: Math.atan2(py - (proj(G.c) || [0, 0])[1], px - (proj(G.c) || [0, 0])[0]), base: L.map(o => ({ o, x: o.x, z: o.z, y: +o.y || 0, r: o.r || 0 })) }; return; }
      const ho = hitObject(ray), ht = hitTerrain(ray);
      if (ho && (!ht || ho.t <= ht.t + 2)) { const it = sel.find(s => s.kind === 'obj' && s.o === ho.o);
        if (e && e.shiftKey) { const G0 = withGroup(ho.o); if (it) sel = sel.filter(s => !G0.includes(s.o)); else for (const q of G0) if (!sel.some(s => s.o === q)) sel.push({ kind: 'obj', o: q }); selUI(); return; }
        if (!it) sel = withGroup(ho.o).map(q => ({ kind: 'obj', o: q })); selUI(); snap(); const gp = ht ? [ht.cx, ht.cz] : [ho.o.x * fO(ho.o), ho.o.z * fO(ho.o)];
        drag = { kind: 'move', g0: gp, base: selObjs().map(o => ({ o, x: o.x, z: o.z })), moved: false }; return; }
      if (tool === 'obj' && ht && ht.inside && objPick) { snap(); const [lev, n] = objPick.split('|'), o = { n, x: 0, z: 0, r: objRnd ? Math.round(Math.random() * 360) : 0 }; o.x = +(ht.cx / fO(o)).toFixed(2); o.z = +(ht.cz / fO(o)).toFixed(2); if (lev !== 'BRR' && lev !== T.base) o.s = lev; T.objs.push(o); sel = [{ kind: 'obj', o }]; selUI(); meshOf(o); drag = { kind: 'move', g0: [ht.cx, ht.cz], base: [{ o, x: o.x, z: o.z }] }; return; }
      if (tool === 'shp' && invPlace && ht && ht.inside) { placeRel(invPlace.objs, ht.cx, ht.cz); return; }
      if (!(e && e.shiftKey)) { sel = []; selUI(); } return; }
    if (tool === 'road') { const hp = hitRoadPoint(px, py); if (hp) { snap(); drag = { kind: 'rpt', i: hp.i }; kjSel = hp.i; kjUI(); return; } const ht = hitTerrain(ray); if (!ht || !ht.inside) return; snap(); addRoadPoint(ht.cx, ht.cz); return; }
    if (tool === 'terr' || tool === 'paint') { const ht = hitTerrain(ray); if (!ht || !ht.inside) return; snap(); drag = { kind: tool, flat: hAt(hf, ht.cx, ht.cz), inv: !!(e && e.shiftKey) }; brushAt(ht.cx, ht.cz, 1 / 60); return; }
  }
  function onMove(nx, ny, e) { if (!drag) return; const dx = nx - (drag.x ?? nx), dy = ny - (drag.y ?? ny);
    if (drag.kind === 'orbit') { cam.yaw -= dx * 0.006; cam.pitch = Math.max(0.08, Math.min(1.5, cam.pitch + dy * 0.005)); drag.x = nx; drag.y = ny; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; }
    else if (drag.kind === 'pan') { const k = cam.dist * 0.0018, rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);   // el suelo sigue al ratón
      cam.t[0] += -dx * k * rx + dy * k * fx; cam.t[2] += -dx * k * rz + dy * k * fz; drag.x = nx; drag.y = ny; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; }
  }
  function onUp(btn, e) { if (!drag) return; const d = drag; drag = null;
    if ((d.kind === 'orbit' || d.kind === 'pan') && d.rclick && !d.moved && T) {   // clic derecho sin arrastrar: quitar el punto del recorrido
      const [px, py] = cursor(); if (tool === 'road') { camMats(); const hp = hitRoadPoint(px, py); if (hp) { snap(); ptRemove(hp.i); roadChanged(true); kjUI(); } } return; }
    if (d.kind === 'terr') { const P = prepare(true); terrAll(); rebuildRoad(P); }
    if (d.kind === 'rpt') roadChanged(true);
    if (d.kind === 'move' || d.kind === 'axis' || d.kind === 'rot' || d.kind === 'scl') selUI();
    if (/^d(move|axis|end|endy|rot)$/.test(d.kind)) { dMagnet = null; dMesh(); dUI(); } }
  function addRoadPoint(cx, cz) { const R0 = pts(), p = [+cx.toFixed(2), +cz.toFixed(2)];
    if (mode === 'mx' || T.open || R0.length < 3) { ptInsert(R0.length, p); kjSel = R0.length - 1; } else { let bi = 0, bd = 1e9; for (let i = 0; i < R0.length; i++) { const a = R0[i], b = R0[(i + 1) % R0.length], d = segDist(p[0], p[1], a, b); if (d < bd) { bd = d; bi = i; } } ptInsert(bi + 1, p); kjSel = bi + 1; }
    roadChanged(true); kjUI(); }
  function zoom(k) { cam.dist = Math.max(8, Math.min(1800, cam.dist * k)); }
  function nudgeY(dy) { const L = selObjs(); if (!L.length) return; snap(); for (const o of L) { const v = Math.max(-30, Math.min(300, (+o.y || 0) + dy)); if (Math.abs(v) > 1e-3) o.y = +v.toFixed(2); else delete o.y; } selUI(); }
  function rotSel(d) { if (mode === 'derby') { dRotSel(d); return; } const L = selObjs(); if (!L.length) return; snap(); for (const o of L) o.r = (((o.r || 0) + d) % 360 + 360) % 360; selUI(); }
  function delSel() { if (mode === 'derby') { dDel(); return; } if (tool === 'road' && drag == null) { const hp = mouse.in ? hitRoadPoint(mouse.x, mouse.y) : null; if (hp) { snap(); ptRemove(hp.i); roadChanged(true); kjUI(); return; } }
    const L = selObjs(); if (!L.length) return; snap(); T.objs = T.objs.filter(o => !L.includes(o)); sel = []; selUI(); }
  function duplicate() { if (mode === 'derby') { dDup(); return; } const L = selObjs(); if (!L.length) return; snap(); const gm = new Map(), nw = L.map(o => ({ ...o, x: +(o.x + 1.5).toFixed(2), z: +(o.z + 1.5).toFixed(2), ...(o.g ? { g: gm.get(o.g) || (gm.set(o.g, gid()), gm.get(o.g)) } : {}) })); T.objs.push(...nw); sel = nw.map(o => ({ kind: 'obj', o })); selUI(); toast('Duplicado: arrástralo donde quieras'); }
  function frameSel() { const G = gizmoFrame(); if (G) { cam.t = G.c.slice(); cam.dist = Math.min(cam.dist, 60); } }
  function onKey(e) {
    const k = e.key, c = e.ctrlKey || e.metaKey; keys[e.code] = true;
    if (c && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; } if (c && (k === 'y' || k === 'Y')) { e.preventDefault(); doRedo(); return; }
    if (c && (k === 's' || k === 'S')) { e.preventDefault(); saveNow(true); return; } if (c && (k === 'd' || k === 'D')) { e.preventDefault(); duplicate(); return; }
    if (k === 'F5') { e.preventDefault(); play(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); delSel(); return; }
    if (k === 'Escape') { sel = []; invPlace = null; invUI(); selUI(); drag = null; return; }
    if (c && (k === 'g' || k === 'G')) { e.preventDefault(); groupSel(); return; } if (c && (k === 'c' || k === 'C')) { e.preventDefault(); copySel(); return; } if (c && (k === 'v' || k === 'V')) { e.preventDefault(); pasteAt(null); return; }
    if (/^[1-7]$/.test(k) && !c) { setTool(['sel', 'terr', 'paint', 'road', 'obj', 'set', 'shp'][+k - 1]); return; }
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
    const P = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; if (!P.length) return;
    { const g0 = P[0], bk = !!(g0.buttons[8] && g0.buttons[8].pressed); if (bk && !bkPrev) { if ($('e3_home').hidden) { saveNow(false); showHome(); } else exit(); } bkPrev = bk; if (!$('e3_home').hidden) return; }   // Back/Select: a la lista de mapas; en la lista, salir. En la lista se navega con el mando como en el menú const g = P[0], b = i => !!(g.buttons[i] && g.buttons[i].pressed), ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : v; };
    const pr = i => b(i) && !padPrev[i]; const any = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15].some(i => b(i)) || Math.abs(ax(0)) + Math.abs(ax(1)) + Math.abs(ax(2)) + Math.abs(ax(3)) > 0 || (g.buttons[6] && g.buttons[6].value > 0.2) || (g.buttons[7] && g.buttons[7].value > 0.2);
    if (any) padMode = true; if (!padMode) { padPrev = {}; for (let i = 0; i < g.buttons.length; i++) padPrev[i] = b(i); return; }
    const sp = cam.dist * 1.1 * dt, lx = ax(0), ly = ax(1); if (lx || ly) { cam.t[0] += (lx * Math.cos(cam.yaw) + ly * Math.sin(cam.yaw)) * sp; cam.t[2] += (-lx * Math.sin(cam.yaw) + ly * Math.cos(cam.yaw)) * sp; }
    cam.yaw -= ax(2) * 2.2 * dt; cam.pitch = Math.max(0.08, Math.min(1.5, cam.pitch + ax(3) * 1.6 * dt));
    const lt = g.buttons[6] ? g.buttons[6].value : 0, rt = g.buttons[7] ? g.buttons[7].value : 0; if (lt > 0.1 || rt > 0.1) zoom(Math.exp((lt - rt) * 1.8 * dt));
    if (pr(0)) onDown(0, null); if (!b(0) && padPrev[0]) onUp(0, null);
    if (pr(1)) { sel = []; selUI(); drag = null; } if (pr(2)) delSel();
    if (pr(3)) { const L = mode === 'derby' ? ['sel', 'set'] : ['sel', 'terr', 'paint', 'road', 'obj', 'shp']; setTool(L[(L.indexOf(tool) + 1) % L.length]); toast(host.querySelector(`[data-t="${tool}"]`).textContent); }
    if (tool === 'sel' || tool === 'obj') { if (pr(4)) rotSel(-15); if (pr(5)) rotSel(15); if (pr(12)) nudgeY(0.5); if (pr(13)) nudgeY(-0.5); }
    else if (tool === 'terr') { const M = ['up', 'down', 'flat', 'smooth', 'noise']; if (pr(4) || pr(5)) { brush.mode = M[(M.indexOf(brush.mode) + (pr(5) ? 1 : M.length - 1)) % M.length]; for (const x of host.querySelectorAll('[data-m]')) x.classList.toggle('on', x.dataset.m === brush.mode); toast(host.querySelector(`[data-m="${brush.mode}"]`).textContent); }
      if (pr(12)) { brush.r = Math.min(40, brush.r + 1); $('e3_r').value = brush.r; } if (pr(13)) { brush.r = Math.max(1, brush.r - 1); $('e3_r').value = brush.r; } if (pr(15)) { brush.str = Math.min(2, brush.str + 0.2); $('e3_s').value = Math.round(brush.str * 5); } if (pr(14)) { brush.str = Math.max(0.2, brush.str - 0.2); $('e3_s').value = Math.round(brush.str * 5); } $('e3_rv').textContent = Math.round(brush.r * CS) + ' m'; }
    else if (tool === 'paint') { if (pr(12)) { brush.pr = Math.min(30, brush.pr + 1); $('e3_pr').value = brush.pr; } if (pr(13)) { brush.pr = Math.max(0, brush.pr - 1); $('e3_pr').value = brush.pr; } if (pr(15) || pr(14)) { brush.tile = (brush.tile + (pr(15) ? 1 : B.nT - 1)) % B.nT; for (const [i, x] of [...$('e3_tiles').children].entries()) x.classList.toggle('on', i === brush.tile); } }
    if (pr(9)) play();
    padPrev = {}; for (let i = 0; i < g.buttons.length; i++) padPrev[i] = b(i);
  }



  // ---------- formas, grupos, copiar y pegar, inventario ----------
  let clip = null, invPlace = null; const INV_KEY = 'brr_inv3d';
  const invGet = () => { try { return JSON.parse(localStorage.getItem(INV_KEY) || '[]'); } catch (e) { return []; } };
  const invSet = L => { try { localStorage.setItem(INV_KEY, JSON.stringify(L)); return true; } catch (e) { toast('No se ha podido guardar el inventario (¿sin espacio?)'); return false; } };
  const gid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const selShape = () => { const L = selObjs(); return L.length === 1 && L[0].n === 'SHAPE' ? L[0] : null; };
  function shpSetup() {
    $('e3_shpadd').innerHTML = Object.entries(BRR.SHAPES ? BRR.SHAPES.TYPES : {}).map(([k, v]) => `<button data-sh="${k}">${{ box: '⬛', cyl: '🛢️', sph: '⚪', cone: '🔺', ramp: '📐', tube: '⭕', pyr: '🔻' }[k] || ''} ${v}</button>`).join('');
    for (const b of $('e3_shpadd').querySelectorAll('[data-sh]')) b.onclick = () => shpAdd(b.dataset.sh);
    for (const id of ['e3_ssx', 'e3_ssy', 'e3_ssz', 'e3_srx', 'e3_srz']) $(id).onchange = () => { const o = selShape(); if (!o) return; snap(); const k = { e3_ssx: 'sx', e3_ssy: 'sy', e3_ssz: 'sz', e3_srx: 'rx', e3_srz: 'rz' }[id], v = +$(id).value || 0; o[k] = k[0] === 's' ? Math.max(0.1, Math.min(400, v || 1)) : Math.max(-90, Math.min(90, v)); };
    $('e3_scol').oninput = () => { const L = selObjs().filter(o => o.n === 'SHAPE'); if (!L.length) return; if (!drag || drag.kind !== 'col') { snap(); drag = { kind: 'col' }; } for (const o of L) { o.col = $('e3_scol').value; meshOf(o); } };
    $('e3_scol').onchange = () => { if (drag && drag.kind === 'col') drag = null; };
    $('e3_ssol').onchange = () => { const L = selObjs().filter(o => o.n === 'SHAPE'); if (!L.length) return; snap(); for (const o of L) { if ($('e3_ssol').checked) delete o.solid; else o.solid = false; } };
    $('e3_grp').onclick = groupSel; $('e3_ungrp').onclick = ungroupSel; $('e3_copy').onclick = copySel; $('e3_paste').onclick = () => pasteAt(null);
    $('e3_invsave').onclick = invSave; invUI(); }
  function screenGround() { camMats(); const d = Math.min(2, devicePixelRatio || 1), ray = rayAt(cv.width / d / 2, cv.height / d / 2), h = hitTerrain(ray); return h && h.inside ? [h.cx, h.cz] : [cam.t[0] / CS, -cam.t[2] / CS]; }
  function shpAdd(sh) { if (!T || !BRR.SHAPES) return; const [cx, cz] = screenGround(); snap(); const o = { ...BRR.SHAPES.def(sh), r: 0 }; o.x = +(cx / fO(o)).toFixed(2); o.z = +(cz / fO(o)).toFixed(2); T.objs.push(o); meshOf(o); sel = [{ kind: 'obj', o }]; selUI(); }
  // elegir uno de un grupo elige el grupo entero
  const withGroup = o => o.g ? T.objs.filter(q => q.g === o.g) : [o];
  function groupSel() { const L = selObjs(); if (L.length < 2) { toast('Elige dos o más (Mayús+clic)'); return; } snap(); const g = gid(); for (const o of L) o.g = g; toast('Agrupados: ahora se mueven juntos'); selUI(); }
  function ungroupSel() { const L = selObjs(); if (!L.some(o => o.g)) return; snap(); for (const o of L) delete o.g; toast('Desagrupados'); selUI(); }
  // copia relativa: posiciones en metros desde el centro (así se puede pegar en mapas con casillas de otro tamaño)
  function relOf(L) { const P = L.map(o => [o.x * fO(o) * CS, o.z * fO(o) * CS]), cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
    return L.map((o, i) => { const q = JSON.parse(JSON.stringify(o)); q.dx = +(P[i][0] - cx).toFixed(2); q.dz = +(P[i][1] - cz).toFixed(2); delete q.x; delete q.z; return q; }); }
  function placeRel(R0, cx, cz) { snap(); const gm = new Map(), out = R0.map(q => { const o = JSON.parse(JSON.stringify(q)), f = fO(o); o.x = +((cx + q.dx / CS) / f).toFixed(3); o.z = +((cz + q.dz / CS) / f).toFixed(3); delete o.dx; delete o.dz; if (o.g) { if (!gm.has(o.g)) gm.set(o.g, gid()); o.g = gm.get(o.g); } return o; });
    if (out.length > 1 && !out.some(o => o.g)) { const g = gid(); for (const o of out) o.g = g; }
    T.objs.push(...out); for (const o of out) meshOf(o); sel = out.map(o => ({ kind: 'obj', o })); selUI(); return out; }
  function copySel() { const L = selObjs(); if (!L.length) return; clip = relOf(L); { const t = BRR.t || (x => x); toast(t('Copiado:') + ' ' + L.length + ' ' + t('(Ctrl+V para pegar donde apunta el ratón)')); } }
  function pasteAt(h) { if (!clip || !T) return; let c = h; if (!c) { camMats(); const ht = mouse.in ? hitTerrain(rayAt(mouse.x, mouse.y)) : null; c = ht && ht.inside ? [ht.cx, ht.cz] : screenGround(); } placeRel(clip, c[0], c[1]); }
  function invUI() { const L = invGet(), el = $('e3_inv'); el.innerHTML = L.length ? L.map(it => `<div class="it${invPlace && invPlace.id === it.id ? ' on' : ''}" data-id="${esc(it.id)}" title="Clic: ponerlo en el mapa">${it.img ? `<img src="${it.img}" alt="">` : '<div style="font-size:30px">🎒</div>'}<span>${esc(it.name)}</span><button class="x" data-del="1" title="Quitar del inventario">✕</button></div>`).join('') : '<p class="small" style="grid-column:1/-1">Vacío. Elige formas u objetos y pulsa «Guardar lo elegido».</p>';
    for (const d of el.querySelectorAll('.it')) d.onclick = e => { const id = d.dataset.id, L2 = invGet(), it = L2.find(x => x.id === id); if (!it) return; if (e.target.dataset.del) { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '¿?'; e.stopPropagation(); return; } invSet(L2.filter(x => x.id !== id)); if (invPlace && invPlace.id === id) invPlace = null; invUI(); return; }
      invPlace = invPlace && invPlace.id === id ? null : it; invUI(); if (invPlace) toast('Clic en el suelo para ponerlo (puedes poner varios; Esc para acabar)'); }; }
  function invSave() { const L = selObjs(); if (!L.length) { toast('Elige antes lo que quieras guardar'); return; } const name = ($('e3_invname').value || '').trim().slice(0, 30) || 'Objeto ' + (invGet().length + 1), rel = relOf(L);
    let img = null; try { const parts = [], c = [0, 0, 0]; let ext = 2; for (const o of rel) { const m = meshOf(o); if (!m || !m.up) continue; const y = +o.y || 0, W = M4().fromRT(rotOf(o), [o.dx, y, -o.dz]); parts.push({ b: m.up, W }); ext = Math.max(ext, Math.hypot(o.dx, o.dz) + (o.n === 'SHAPE' ? Math.max(+o.sx || 1, +o.sy || 1, +o.sz || 1) : (m.r || 2)), y + (o.n === 'SHAPE' ? +o.sy || 1 : (m.h ? m.h[1] * 2 : 3))); }
      if (parts.length) { let top = 0; for (const o of rel) top = Math.max(top, (+o.y || 0) + (o.n === 'SHAPE' ? +o.sy || 1 : 3)); img = R.thumb([], { size: 128, yaw: 0.7, pitch: -0.45, dist: ext * 2.4, target: [0, top / 2, 0], parts }); } } catch (e) { img = null; }
    const L2 = invGet(); L2.unshift({ id: gid(), name, objs: rel, img }); if (invSet(L2)) { $('e3_invname').value = ''; invUI(); toast((BRR.t || (x => x))('Guardado en el inventario:') + ' ' + name); } }
  function shpUI() { const o = selShape(), L = selObjs(), anyS = L.some(q => q.n === 'SHAPE'); if (!$('e3_shpp')) return; for (const id of ['e3_ssx', 'e3_ssy', 'e3_ssz', 'e3_srx', 'e3_srz']) $(id).disabled = !o; $('e3_scol').disabled = $('e3_ssol').disabled = !anyS;
    if (o) { $('e3_ssx').value = +(+o.sx || 1).toFixed(2); $('e3_ssy').value = +(+o.sy || 1).toFixed(2); $('e3_ssz').value = +(+o.sz || 1).toFixed(2); $('e3_srx').value = Math.round(o.rx || 0); $('e3_srz').value = Math.round(o.rz || 0); }
    const s0 = L.find(q => q.n === 'SHAPE'); if (s0) { $('e3_scol').value = /^#[0-9a-f]{6}$/i.test(s0.col) ? s0.col : '#b0b0b0'; $('e3_ssol').checked = s0.solid !== false; }
    $('e3_grp').disabled = L.length < 2; $('e3_ungrp').disabled = !L.some(q => q.g); $('e3_copy').disabled = !L.length; $('e3_paste').disabled = !clip; $('e3_invsave').disabled = !L.length; }
  // asas para estirar la forma elegida (una sola): cubos en las puntas de sus ejes
  function sclHandles() { const o = selShape(); if (!o) return null; const M = rotOf(o), p = objPos(o), col = j => [M[0][j], M[1][j], M[2][j]], c = V().add(p, V().mul(col(1), 0.5));
    return ['x', 'y', 'z'].map((ax, j) => { const v = col(j), L = V().len(v) || 1, u = V().mul(v, 1 / L), e = j === 1 ? V().add(p, v) : V().madd(c, u, L / 2); return { ax, j, u, e: V().madd(e, u, 0.4), o }; }); }
  // ---------- modos: normal, motocross (Baja), Kanjo y Destruction Derby ----------
  let mode = 'normal', kjSel = -1, kjCityOn = false, kjCityDirty = false, kjCity = null, kjDeck = null, kjStub = null, mxUp = null, cylUp = null, dUp = null, dSelUp = null, dSel = -1, waterUp = null, dMagnet = null;
  const modeOf = t => t.derby ? 'derby' : t.mx ? 'mx' : t.kanjo ? 'kanjo' : 'normal';
  const pts = () => mode === 'mx' ? (T.wp || (T.wp = [])) : T.road;
  function kjFix() { if (mode !== 'kanjo') return; const n = T.road.length; T.hs = (T.hs || []).slice(0, n); T.tunP = (T.tunP || []).slice(0, n); while (T.hs.length < n) T.hs.push(T.hs.length ? T.hs[T.hs.length - 1] : 12); while (T.tunP.length < n) T.tunP.push(false); }
  function ptsChanged() { if (mode === 'mx') { const W = T.wp; if (W.length >= 2) { const dx = W[1][0] - W[0][0], dz = W[1][1] - W[0][1], l = Math.hypot(dx, dz) || 1, k = 20 / CS; T.road = [...W.map(p => p.slice()), [+(W[0][0] - dx / l * k).toFixed(2), +(W[0][1] - dz / l * k).toFixed(2)]]; } else T.road = W.map(p => p.slice()); T.open = false; } }   // Baja: salida, waypoints y meta; detrás de la salida, un punto más (la parrilla)
  function ptInsert(i, p) { if (mode === 'kanjo') { kjFix(); const h = T.hs[i - 1] ?? T.hs[i] ?? 12, tn = !!(T.tunP[i - 1]); T.road.splice(i, 0, p); T.hs.splice(i, 0, h); T.tunP.splice(i, 0, tn); } else pts().splice(i, 0, p); ptsChanged(); }
  function ptRemove(i) { pts().splice(i, 1); if (mode === 'kanjo') { T.hs.splice(i, 1); T.tunP.splice(i, 1); if (kjSel >= T.road.length) kjSel = T.road.length - 1; } ptsChanged(); }
  function ptReverse() { const P0 = pts(); P0.reverse(); if (mode === 'kanjo') { kjFix(); const n = T.road.length, h = T.hs.slice().reverse(), tp = T.tunP.slice(); T.hs = h; T.tunP = h.map((_, k) => !!tp[((n - 2 - k) % n + n) % n]); } ptsChanged(); }
  function ptClear() { if (mode === 'mx') T.wp = []; T.road = []; if (mode === 'kanjo') { T.hs = []; T.tunP = []; kjSel = -1; } ptsChanged(); }
  function modeUI() {
    const D = mode === 'derby', MX = mode === 'mx', KJ = mode === 'kanjo';
    for (const t of ['terr', 'paint', 'road', 'obj', 'shp']) host.querySelector(`[data-t="${t}"]`).hidden = D;
    host.querySelector('[data-t="road"]').textContent = MX ? '📍 Waypoints' : '🛣️ Recorrido'; host.querySelector('[data-t="sel"]').textContent = D ? '🧱 Plataformas' : '🖐 Mover';
    $('e3_dbyp').hidden = !D; $('e3_objp').hidden = D; $('e3_mxp').hidden = !MX; $('e3_kjp').hidden = !KJ; $('e3_close').hidden = MX; $('e3_roadhelp').hidden = MX; $('e3_surfrow').hidden = MX || KJ; $('e3_rtilerow').hidden = MX || KJ; $('e3_kindrow').hidden = mode !== 'normal';
    $('e3_w').parentElement.hidden = MX; $('e3_laps').parentElement.hidden = D || MX; if (D && !['sel', 'set'].includes(tool)) tool = 'sel'; }
  // --- Kanjo: el tablero elevado como en el juego (misma función), y la ciudad de vista previa ---
  function kjBuildStub() { if (T.road.length < 3 || !BRR.kanjo) return null; kjFix(); ED.setK(T); const S = ED.spline(T.road); if (S.length < 8) return null;
    const stub = { terrain: (x, z) => { const cx = x / CS, cz = -z / CS; return cx >= 0 && cz >= 0 && cx <= 255 && cz <= 255 ? groundY(cx, cz) : 0; }, surface: () => ({ type: 'asfalto', col: [0.3, 0.3, 0.3] }) };
    try { BRR.kanjo.install(stub, { S }, T, CS); } catch (e) { return null; } return stub; }
  function kjRebuild() { if (kjDeck) R.free(kjDeck); kjDeck = null; kjStub = kjBuildStub(); if (kjCityOn) kjCityDirty = true; if (!kjStub) return; const K = kjStub.kanjo, mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), n = K.n, hw = K.hw;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, tun = BRR.kanjo.inTunnel(K, K.SS[i]), col = tun ? [0.62, 0.5, 0.16] : [0.2, 0.2, 0.23], P = (k, off, dy = 0) => [K.X[k] + K.NX[k] * off, K.Y[k] + dy, K.Z[k] + K.NZ[k] * off];
      for (const q of [[P(i, -hw), P(i, hw), P(j, hw), P(j, -hw)], [P(i, -hw), P(j, -hw), P(j, -hw, 1.1), P(i, -hw, 1.1)], [P(i, hw), P(j, hw), P(j, hw, 1.1), P(i, hw, 1.1)]]) for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...q[k]); g.col.push(...(q[0][1] === q[2][1] ? col : [0.5, 0.5, 0.52])); g.lay.push(0); }
      if (tun) for (const k of [0, 1, 2, 0, 2, 3]) { const q = [P(i, -hw, 6), P(i, hw, 6), P(j, hw, 6), P(j, -hw, 6)][k]; g.pos.push(...q); g.col.push(0.9, 0.72, 0.25); g.lay.push(0); }
      if (i % 14 === 0) { const c = P(i, 0), gy = kjStub.kanjo.ground(c[0], c[2]); if (c[1] - gy > 2) primBar(g, [c[0], gy, c[2]], [c[0], c[1] - 0.6, c[2]], 1.3, [0.42, 0.42, 0.44]); } }
    kjDeck = R.upload(mb); }
  function kjUI() { const ok = mode === 'kanjo' && kjSel >= 0 && kjSel < T.road.length; $('e3_kjh').disabled = $('e3_kjtun').disabled = !ok; if (ok) { kjFix(); $('e3_kjh').value = T.hs[kjSel]; $('e3_kjtun').checked = !!T.tunP[kjSel]; } { const t = BRR.t || (x => x); $('e3_kjinfo').textContent = ok ? t('Punto') + ' ' + (kjSel + 1) + ' ' + t('de') + ' ' + T.road.length : t('Elige un punto del recorrido (clic en su poste)'); } }
  function kjTunFrac() { if (mode !== 'kanjo') return; kjFix(); const S = ED.spline(T.road), n = T.road.length; if (S.length < 8) return; const f = []; let j = 0;
    for (let i = 0; i < n; i++) { const [x, z] = T.road[i]; let bi = j, bd = 1e18; for (let k = j; k < S.length; k++) { const d = (S[k].x - x) ** 2 + (S[k].z - z) ** 2; if (d < bd) { bd = d; bi = k; } } j = bi; f.push(S[bi].s / S.total); }
    const out = []; for (let i = 0; i < n; i++) if (T.tunP[i]) { const a = f[i], b = i + 1 < n ? f[i + 1] : 1; if (b > a) out.push([+a.toFixed(4), +b.toFixed(4)]); } T.tun = out; }
  // --- motocross: línea guía, cilindros de los waypoints, árboles y balas de paja ---
  function mxRebuild() { if (mxUp) freeUp(mxUp); mxUp = null; const W = T.wp || []; if (W.length < 2) return; const S = ED.spline(W, 0.25, true); if (S.length < 2) return; const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR');
    for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1], P = (q, off) => { const x = q.x + q.tz * off / CS, z = q.z + q.tx * off / CS; return toW(x, z, groundY(x, z) + 0.35); };
      const Q = [P(a, -1), P(a, 1), P(b, 1), P(b, -1)]; for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...Q[k]); g.col.push(1, 1, 1); g.lay.push(4); } }
    mxUp = R.upload(mb); }
  function getCyl() { if (cylUp) return cylUp; const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), n = 28; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283, Q = [[Math.cos(a0) * 10, 0, Math.sin(a0) * 10], [Math.cos(a1) * 10, 0, Math.sin(a1) * 10], [Math.cos(a1) * 10, 40, Math.sin(a1) * 10], [Math.cos(a0) * 10, 40, Math.sin(a0) * 10]]; for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...Q[k]); g.col.push(1, 1, 1); g.lay.push(0); } }
    const mk = col => { const m2 = new BRR.MeshBuilder(null), g2 = m2.group('COLOR'); g2.pos = g.pos.slice(); g2.lay = g.lay.slice(); for (let i = 0; i < g.pos.length / 3; i++) g2.col.push(...col); return R.upload(m2); };
    return cylUp = { blue: mk([0.25, 0.55, 1]), yel: mk([1, 0.85, 0.15]) }; }
  function routeDist(cx, cz) { const S = T.wp && T.wp.length >= 2 ? ED.spline(T.wp, 0.5, true) : []; let m = 1e9; for (const q of S) m = Math.min(m, Math.hypot(q.x - cx, q.z - cz)); return m * CS; }
  function mxTrees() { if (!T) return; const env = BRR.envOf(T.base), K2 = Object.keys(BRR.PROC_OBJS || {}).filter(k => /^MXT_/.test(k) && (env === 'SNOW' ? /^MXT_(NI|PI)/.test(k) : env === 'RUF' || env === 'MOON' ? /^MXT_(SE|AM|PI)/.test(k) : !/^MXT_NI/.test(k)));   /* nieve: pinos nevados; desierto: secos */ if (!K2.length) { toast('No hay árboles disponibles'); return; }
    snap(); const S = T.wp && T.wp.length >= 2 ? ED.spline(T.wp, 0.5, true) : [], G = new Map(), key = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8); for (const q of S) { const k = key(q.x, q.z); if (!G.has(k)) G.set(k, []); G.get(k).push(q); }
    const near = (x, z) => { let m = 1e9; const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of G.get((a + i) + ',' + (b + j)) || []) m = Math.min(m, Math.hypot(q.x - x, q.z - z)); return m * CS; };
    let n = 0; for (let k = 0; k < 2400 && n < 260; k++) { const x = 4 + Math.random() * 247, z = 4 + Math.random() * 247; if (near(x, z) < (T.w || 12) + 14) continue; T.objs.push({ n: K2[Math.random() * K2.length | 0], x: +(x * CS / 8).toFixed(2), z: +(z * CS / 8).toFixed(2), r: Math.round(Math.random() * 360), k: +(0.8 + Math.random() * 0.6).toFixed(2) }); n++; }
    for (const o of T.objs.slice(-n)) meshOf(o); toast(n + ' ' + (BRR.t || (x => x))('árboles puestos (Ctrl+Z para quitarlos)')); }
  function mxBales() { if (!T || !T.wp || T.wp.length < 2) { toast('Pon antes los waypoints'); return; } snap(); let n = 0;
    T.wp.forEach((p, i) => { if (i === 0) return; const q = T.wp[i - 1], dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, r = 11 / CS, a = Math.atan2(dx, dz) * 180 / Math.PI;
      for (const sg of [-1, 1]) { T.objs.push({ n: i === T.wp.length - 1 ? 'PACA_R' : 'PACA', x: +((p[0] + nx * r * sg) * CS / 8).toFixed(2), z: +((p[1] + nz * r * sg) * CS / 8).toFixed(2), r: Math.round(a + 90) }); n++; } });
    for (const o of T.objs.slice(-n)) meshOf(o); toast(n + ' ' + (BRR.t || (x => x))('balas de paja (Ctrl+Z para quitarlas)')); }
  // --- Destruction Derby: plataformas { a, b, w, k } sobre el mar (metros desde el centro; el agua a 0) ---
  const DP = () => T.derby.P;
  const dG = p => { const dx = p.b[0] - p.a[0], dz = p.b[2] - p.a[2], L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L; return { L, ux, uz, nx: uz, nz: -ux }; };
  const dAt = (p, t, l, dy = 0) => { const g = dG(p); return [p.a[0] + g.ux * t + g.nx * l, p.a[1] + (p.b[1] - p.a[1]) * Math.max(0, Math.min(1, t / g.L)) + dy, p.a[2] + g.uz * t + g.nz * l]; };
  const dMid = p => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
  function dMesh() { if (dUp) R.free(dUp); dUp = null; const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'); let rs = 4242; const rr = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
    const quad = (A, B2, C, D, col) => { for (const q of [A, B2, C, A, C, D]) { g.pos.push(...q); g.col.push(...col); g.lay.push(0); } };
    const WOOD = [[0.40, 0.27, 0.15], [0.35, 0.235, 0.13], [0.44, 0.30, 0.17]], GREY = [[0.40, 0.41, 0.43], [0.36, 0.37, 0.39]], TH = 0.55;
    for (const p of DP()) { const G = dG(p), hw = p.w / 2, wood = p.k !== 'l', n = Math.max(1, Math.round(G.L / (wood ? 2.6 : 5))), sc = wood ? [0.17, 0.115, 0.065] : [0.2, 0.2, 0.22];
      for (let i = 0; i < n; i++) { const ta = G.L * i / n, tb = G.L * (i + 1) / n; quad(dAt(p, ta, -hw), dAt(p, ta, hw), dAt(p, tb, hw), dAt(p, tb, -hw), wood ? WOOD[Math.floor(rr() * 3)] : GREY[i % 2]);
        for (const sg of [-1, 1]) quad(dAt(p, ta, sg * hw), dAt(p, tb, sg * hw), dAt(p, tb, sg * hw, -TH), dAt(p, ta, sg * hw, -TH), sc); quad(dAt(p, ta, -hw, -TH), dAt(p, tb, -hw, -TH), dAt(p, tb, hw, -TH), dAt(p, ta, hw, -TH), sc.map(v => v * 0.6)); }
      for (const t of [0, G.L]) quad(dAt(p, t, -hw), dAt(p, t, hw), dAt(p, t, hw, -TH), dAt(p, t, -hw, -TH), sc);
      const np = Math.max(1, Math.round(G.L / 28)); for (let i = 0; i < np; i++) { const c = dAt(p, G.L * (i + 0.5) / np, 0, -TH); primBar(g, [c[0], -1, c[2]], c, 0.3, [0.12, 0.085, 0.05]); } }
    if (g.pos.length) dUp = R.upload(mb); dSelMesh(); }
  function dSelMesh() { if (dSelUp) R.free(dSelUp); dSelUp = null; const p = DP()[dSel]; if (!p) return; const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), G = dG(p), hw = p.w / 2 + 0.15, col = [1, 0.85, 0.2];
    const c = [dAt(p, 0, -hw, 0.1), dAt(p, 0, hw, 0.1), dAt(p, G.L, hw, 0.1), dAt(p, G.L, -hw, 0.1)]; for (let k = 0; k < 4; k++) primBar(g, c[k], c[(k + 1) % 4], 0.08, col); dSelUp = R.upload(mb); }
  function dPick(ray) { let best = null; DP().forEach((p, i) => { const G = dG(p), u3 = V().norm(V().sub(p.b, p.a)), nv = [G.nx, 0, G.nz], nrm = V().norm(V().cross(u3, nv)), den = V().dot(nrm, ray.d); if (Math.abs(den) < 1e-6) return;
      const t = V().dot(V().sub(p.a, ray.o), nrm) / den; if (t <= 0) return; const h = V().madd(ray.o, ray.d, t), r = V().sub(h, p.a), along = r[0] * G.ux + r[2] * G.uz, lat = r[0] * G.nx + r[2] * G.nz;
      if (along < -0.5 || along > G.L + 0.5 || Math.abs(lat) > p.w / 2 + 0.3) return; if (!best || t < best.t) best = { i, t, p: h }; }); return best; }
  const rayPlaneY = (ray, y) => { if (Math.abs(ray.d[1]) < 1e-6) return null; const t = (y - ray.o[1]) / ray.d[1]; return t > 0 ? V().madd(ray.o, ray.d, t) : null; };
  function dUI() { const p = DP()[dSel], ok = !!p; for (const id of ['e3_dk', 'e3_dlen', 'e3_dw', 'e3_dy', 'e3_dtilt', 'e3_ddup', 'e3_ddel']) $(id).disabled = !ok;
    if (ok) { const G = dG(p); $('e3_dk').value = p.k === 'l' ? 'l' : 'v'; $('e3_dlen').value = Math.round(G.L * 10) / 10; $('e3_dw').value = p.w; $('e3_dy').value = Math.round(dMid(p)[1] * 10) / 10; $('e3_dtilt').value = Math.round(Math.atan2(p.b[1] - p.a[1], G.L) * 180 / Math.PI); }
    { const t = BRR.t || (x => x); $('e3_dinfo').textContent = DP().length + ' ' + t('plataformas') + (ok ? ' · ' + t('elegida la') + ' ' + (dSel + 1) : ''); } dSelMesh(); }
  function dFromUI() { const p = DP()[dSel]; if (!p) return; snap(); const G = dG(p), c = dMid(p), L = Math.max(2, Math.min(300, +$('e3_dlen').value || G.L)), y = Math.max(1, Math.min(80, +$('e3_dy').value || c[1])), tl = Math.max(-40, Math.min(40, +$('e3_dtilt').value || 0)) * Math.PI / 180, dy = Math.tan(tl) * L / 2;
    p.k = $('e3_dk').value; p.w = Math.max(2, Math.min(60, +$('e3_dw').value || p.w)); p.a = [c[0] - G.ux * L / 2, y - dy, c[2] - G.uz * L / 2]; p.b = [c[0] + G.ux * L / 2, y + dy, c[2] + G.uz * L / 2]; dRound(p); dMesh(); dUI(); }
  const dRound = p => { p.a = p.a.map(v => +v.toFixed(2)); p.b = p.b.map(v => +v.toFixed(2)); };
  function dAdd(kind) { if (!T) return; camMats(); const d = Math.min(2, devicePixelRatio || 1), ray = rayAt(cv.width / d / 2, cv.height / d / 2), hp = dPick(ray), q = hp ? hp.p : rayPlaneY(ray, 8) || [cam.t[0], 8, cam.t[2]], y = hp ? Math.max(1, hp.p[1]) : 8;
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), L = kind === 'slab' ? 16 : kind === 'ramp' ? 20 : 24, w = kind === 'slab' ? 16 : 6; snap();
    const p = { a: [q[0] - rx * L / 2, y, q[2] - rz * L / 2], b: [q[0] + rx * L / 2, y + (kind === 'ramp' ? 5 : 0), q[2] + rz * L / 2], w, k: kind === 'slab' ? 'l' : 'v' }; dRound(p); DP().push(p); dSel = DP().length - 1; dMesh(); dUI(); }
  function dDup() { const p = DP()[dSel]; if (!p) return; snap(); const G = dG(p), o = p.w + 3, q = { ...p, a: [p.a[0] + G.nx * o, p.a[1], p.a[2] + G.nz * o], b: [p.b[0] + G.nx * o, p.b[1], p.b[2] + G.nz * o] }; dRound(q); DP().push(q); dSel = DP().length - 1; dMesh(); dUI(); toast('Duplicada: arrástrala donde quieras'); }
  function dDel() { if (!DP()[dSel]) return; snap(); DP().splice(dSel, 1); dSel = -1; dMesh(); dUI(); }
  // imán: una punta cerca de la punta de otra plataforma se pega a ella (misma altura); encima o al lado de otra, toma su altura (quedan niveladas). Alt: sin imán
  function dMagnetEnd(i, q) { let best = null; DP().forEach((o, j) => { if (j === i) return; for (const e of [o.a, o.b]) { const d = Math.hypot(e[0] - q[0], e[2] - q[2]); if (d < 3.5 && Math.abs(e[1] - q[1]) < 6 && (!best || d < best.d)) best = { d, p: e.slice(), kind: 'punta' }; }
      const G = dG(o), r0 = q[0] - o.a[0], r2 = q[2] - o.a[2], t = r0 * G.ux + r2 * G.uz, l = r0 * G.nx + r2 * G.nz; if (t >= -2 && t <= G.L + 2 && Math.abs(l) <= o.w / 2 + 2.5) { const y = o.a[1] + (o.b[1] - o.a[1]) * Math.max(0, Math.min(1, t / G.L)); if (Math.abs(y - q[1]) < 6 && (!best || best.kind !== 'punta')) best = { d: 0, p: [q[0], y, q[2]], kind: 'borde' }; } });
    return best; }
  function dGizmo() { const p = DP()[dSel]; if (!p) return null; const c = dMid(p); return { p, c, s: V().len(V().sub(eye, c)) * 0.16 }; }
  function dGizmoHit(px, py) { const G = dGizmo(); if (!G) return null; let best = null; const try_ = (h, d, lim) => { if (d < lim && (!best || d < best.d)) best = { ...h, d }; };
    for (const which of ['a', 'b']) { const e = G.p[which], s0 = proj(e); if (s0) try_({ kind: 'end', which }, Math.hypot(s0[0] - px, s0[1] - py), 13); const t1 = proj([e[0], e[1] + G.s * 0.6, e[2]]); if (s0 && t1) try_({ kind: 'endy', which }, segDist(px, py, s0, t1) + 2, 9); }
    const c0 = proj(G.c); if (c0) { for (const [ax, dir] of [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, -1]]]) { const e = proj(V().madd(G.c, dir, G.s)); if (e) try_({ kind: 'ax', ax, dir }, segDist(px, py, c0, e) + 1, 10); }
      let prev = null; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = proj(V().add(G.c, [Math.cos(a) * G.s * 0.72, 0, Math.sin(a) * G.s * 0.72])); if (q && prev) try_({ kind: 'ring' }, segDist(px, py, prev, q) + 3, 9); prev = q; } }
    return best; }
  function dDown(px, py, e) { camMats(); const ray = rayAt(px, py), gh = dGizmoHit(px, py), p = DP()[dSel];
    if (gh && p) { snap(); const base = { a: p.a.slice(), b: p.b.slice() };
      if (gh.kind === 'end') { drag = { kind: 'dend', which: gh.which, base, y: p[gh.which][1] }; return; }
      if (gh.kind === 'endy') { drag = { kind: 'dendy', which: gh.which, base, s0: axisParam(ray, p[gh.which], [0, 1, 0]) }; return; }
      if (gh.kind === 'ax') { drag = { kind: 'daxis', ax: gh.ax, dir: gh.dir, c: dMid(p), base, s0: axisParam(ray, dMid(p), gh.dir) }; return; }
      const c0 = proj(dMid(p)) || [0, 0]; drag = { kind: 'drot', c: dMid(p), base, a0: Math.atan2(py - c0[1], px - c0[0]) }; return; }
    const hp = dPick(ray); if (hp) { dSel = hp.i; dUI(); snap(); const q = DP()[dSel]; drag = { kind: 'dmove', y: hp.p[1], g0: hp.p, base: { a: q.a.slice(), b: q.b.slice() } }; return; }
    dSel = -1; dUI(); }
  function dDrag(ray, px, py) { const p = DP()[dSel]; if (!p || !drag) return; const ctl = keys.ControlLeft || keys.ControlRight, mag = !(keys.AltLeft || keys.AltRight), B0 = drag.base; dMagnet = null;
    if (drag.kind === 'dmove' || drag.kind === 'daxis') { let d = [0, 0, 0];
      if (drag.kind === 'dmove') { const h = rayPlaneY(ray, drag.y); if (!h) return; d = [h[0] - drag.g0[0], 0, h[2] - drag.g0[2]]; } else { const s = axisParam(ray, drag.c, drag.dir); if (s == null) return; const k = s - drag.s0; d = V().mul(drag.dir, k); }
      if (ctl) d = d.map(v => Math.round(v));
      p.a = V().add(B0.a, d); p.b = V().add(B0.b, d); p.a[1] = Math.max(0.5, p.a[1]); p.b[1] = Math.max(0.5, p.b[1]);
      if (mag && drag.kind === 'dmove') { let bm = null; for (const w of ['a', 'b']) { const m = dMagnetEnd(dSel, p[w]); if (m && (!bm || (m.kind === 'punta' && bm.kind !== 'punta') || (m.kind === bm.kind && m.d < bm.d))) bm = { ...m, w }; }
        if (bm) { const off = [bm.kind === 'punta' ? bm.p[0] - p[bm.w][0] : 0, bm.p[1] - p[bm.w][1], bm.kind === 'punta' ? bm.p[2] - p[bm.w][2] : 0]; p.a = V().add(p.a, off); p.b = V().add(p.b, off); dMagnet = bm; } } }
    else if (drag.kind === 'dend') { const h = rayPlaneY(ray, drag.y); if (!h) return; let q = [h[0], drag.y, h[2]]; if (ctl) q = [Math.round(q[0]), q[1], Math.round(q[2])]; if (mag) { const m = dMagnetEnd(dSel, q); if (m) { q = m.kind === 'punta' ? m.p : [q[0], m.p[1], q[2]]; dMagnet = m; } }
      const other = drag.which === 'a' ? p.b : p.a; if (Math.hypot(q[0] - other[0], q[2] - other[2]) > 2) p[drag.which] = q; }
    else if (drag.kind === 'dendy') { const s = axisParam(ray, B0[drag.which], [0, 1, 0]); if (s == null) return; let y = B0[drag.which][1] + s - drag.s0; if (ctl) y = Math.round(y * 2) / 2; let q = [B0[drag.which][0], Math.max(0.5, Math.min(80, y)), B0[drag.which][2]];
      if (mag) { const m = dMagnetEnd(dSel, q); if (m && Math.abs(m.p[1] - q[1]) < 0.8) { q[1] = m.p[1]; dMagnet = m; } } p[drag.which] = q; }
    else if (drag.kind === 'drot') { const c0 = proj(drag.c) || [0, 0]; let a = Math.atan2(py - c0[1], px - c0[0]) - drag.a0; if (ctl) a = Math.round(a / (Math.PI / 12)) * Math.PI / 12; const cs = Math.cos(a), sn = Math.sin(a), rot = v => { const x = v[0] - drag.c[0], z = v[2] - drag.c[2]; return [drag.c[0] + x * cs - z * sn, v[1], drag.c[2] + x * sn + z * cs]; };
      p.a = rot(B0.a); p.b = rot(B0.b); }
    dRound(p); if (!drag.t || performance.now() - drag.t > 70) { drag.t = performance.now(); dMesh(); } }
  function dRotSel(deg) { const p = DP()[dSel]; if (!p) return; snap(); const c = dMid(p), a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), rot = v => { const x = v[0] - c[0], z = v[2] - c[2]; return [c[0] + x * cs - z * sn, v[1], c[2] + x * sn + z * cs]; }; p.a = rot(p.a); p.b = rot(p.b); dRound(p); dMesh(); dUI(); }
  function getWater() { if (waterUp) return waterUp; const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), E = 900, Q = [[-E, 0, -E], [E, 0, -E], [E, 0, E], [-E, 0, E]]; for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...Q[k]); g.col.push(0.06, 0.27, 0.36); g.lay.push(0); }
    for (let x = -200; x <= 200; x += 20) { primBar(g, [x, 0.05, -200], [x, 0.05, 200], 0.08, [0.1, 0.36, 0.46]); primBar(g, [-200, 0.05, x], [200, 0.05, x], 0.08, [0.1, 0.36, 0.46]); } return waterUp = R.upload(mb); }
  function derbyFrame(now, dt, view, P) { const [px, py] = cursor(), ray = rayAt(px, py);
    if (drag && /^d(move|axis|end|endy|rot)$/.test(drag.kind)) dDrag(ray, px, py);
    hover = !drag && dSel >= 0 ? dGizmoHit(px, py) : null;
    R.begin(eye, view, P, 4000, R.hor || [0.6, 0.7, 0.8]); R.draw(getWater()); if (dUp) R.draw(dUp); if (shot) { shot = false; setCover(cv, cv.width, cv.height); return; } if (dSelUp) R.drawGlow(dSelUp, null, 1);
    const G = dGizmo(), pr = getPrims();
    if (G) { const gl = R.gl; gl.disable(gl.DEPTH_TEST); const s = G.s;
      const A = { x: [[0, -s, 0], [s, 0, 0], [0, 0, s]], y: [[s, 0, 0], [0, s, 0], [0, 0, s]], z: [[s, 0, 0], [0, 0, -s], [0, s, 0]] };
      for (const ax of ['x', 'y', 'z']) { const C = A[ax], Rm = [[C[0][0], C[1][0], C[2][0]], [C[0][1], C[1][1], C[2][1]], [C[0][2], C[1][2], C[2][2]]], on = (hover && hover.kind === 'ax' && hover.ax === ax) || (drag && drag.kind === 'daxis' && drag.ax === ax); R.drawGlow(on ? pr.axH : pr.ax[ax], M4().fromRT(Rm, G.c), 1); }
      const onR = (hover && hover.kind === 'ring') || (drag && drag.kind === 'drot'); R.drawGlow(onR ? pr.ringH : pr.ring, M4().fromRT([[s, 0, 0], [0, s, 0], [0, 0, s]], G.c), 1);
      for (const w of ['a', 'b']) { const e = G.p[w], k = s * 0.06, onE = (hover && hover.which === w && hover.kind === 'end') || (drag && drag.which === w && drag.kind === 'dend'), onY = (hover && hover.which === w && hover.kind === 'endy') || (drag && drag.which === w && drag.kind === 'dendy');
        R.drawGlow(pr.box, M4().fromRT([[k, 0, 0], [0, k, 0], [0, 0, k]], [e[0], e[1] - k, e[2]]), onE ? 1.6 : 1); R.drawGlow(onY ? pr.axH : pr.ax.y, M4().fromRT([[s * 0.6, 0, 0], [0, s * 0.6, 0], [0, 0, s * 0.6]], e), 1); }
      if (dMagnet) { const k = s * 0.09; R.drawGlow(pr.box, M4().fromRT([[k, 0, 0], [0, k * 0.2, 0], [0, 0, k]], dMagnet.p), 2); }
      gl.enable(gl.DEPTH_TEST); }
    if (!frame.t || now - frame.t > 200) { frame.t = now; $('e3_stat').textContent = DP().length + ' ' + (BRR.t || (x => x))('plataformas') + (dMagnet ? ' · 🧲 ' + (dMagnet.kind === 'punta' ? (BRR.t || (x => x))('pegada a otra punta') : (BRR.t || (x => x))('nivelada con otra plataforma')) : '') + (dirtySave ? ' · ' + (BRR.t || (x => x))('sin guardar') : ''); } }

  // ---------- cada fotograma ----------
  function frame(now) {
    if (!isOpen) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; if (!T || !R) return;
    pollPad(dt); $('e3_cross').hidden = !padMode;
    // teclado: moverse y girar
    { const sp = cam.dist * 1.1 * dt, f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      if (f || s) { cam.t[0] += (s * Math.cos(cam.yaw) - f * Math.sin(cam.yaw)) * sp; cam.t[2] += (-s * Math.sin(cam.yaw) - f * Math.cos(cam.yaw)) * sp; }
      if (keys.KeyQ) cam.yaw += 1.6 * dt; if (keys.KeyE) cam.yaw -= 1.6 * dt; }
    if (mode === 'derby') { cam.t[0] = Math.max(-700, Math.min(700, cam.t[0])); cam.t[2] = Math.max(-700, Math.min(700, cam.t[2])); cam.t[1] += (8 - cam.t[1]) * Math.min(1, dt * 6); const M = camMats(); derbyFrame(now, dt, M.view, M.proj); return; }
    cam.t[0] = Math.max(-200, Math.min(256 * CS + 200, cam.t[0])); cam.t[2] = Math.max(-256 * CS - 200, Math.min(200, cam.t[2]));
    { const cx = cam.t[0] / CS, cz = -cam.t[2] / CS, gy = cx >= 0 && cz >= 0 && cx <= 255 && cz <= 255 ? groundY(cx, cz) : 0; cam.t[1] += (gy - cam.t[1]) * Math.min(1, dt * 6); }
    const { view, proj: P } = camMats(); const [px, py] = cursor(), ray = rayAt(px, py);
    // arrastres que siguen al cursor
    hoverHit = (mouse.in || padMode) ? hitTerrain(ray) : null;
    if (drag) {
      if ((drag.kind === 'terr' || drag.kind === 'paint') && hoverHit && hoverHit.inside) brushAt(hoverHit.cx, hoverHit.cz, dt);
      else if (drag.kind === 'rpt' && hoverHit && hoverHit.inside) { pts()[drag.i] = [+hoverHit.cx.toFixed(2), +hoverHit.cz.toFixed(2)]; ptsChanged(); if (!drag.t || now - drag.t > 60) { drag.t = now; rebuildRoad(null); } }
      else if (drag.kind === 'move' && hoverHit) { const ctl = keys.ControlLeft || keys.ControlRight; let dx = hoverHit.cx - drag.g0[0], dz = hoverHit.cz - drag.g0[1]; if (ctl) { dx = Math.round(dx * CS) / CS; dz = Math.round(dz * CS) / CS; }
        for (const q of drag.base) { const f = fO(q.o); q.o.x = +Math.max(0, Math.min(255 / f, q.x + dx / f)).toFixed(3); q.o.z = +Math.max(0, Math.min(255 / f, q.z + dz / f)).toFixed(3); } }
      else if (drag.kind === 'axis' && drag.s0 != null) { const s = axisParam(ray, drag.c, drag.dir); if (s != null) { let d = s - drag.s0; if (keys.ControlLeft || keys.ControlRight) d = Math.round(d);
          for (const q of drag.base) { if (drag.ax === 'y') { const v = Math.max(-30, Math.min(300, q.y + d)); if (Math.abs(v) > 1e-3) q.o.y = +v.toFixed(2); else delete q.o.y; } else if (drag.ax === 'x') q.o.x = +Math.max(0, Math.min(255 / fO(q.o), q.x + d / CS / fO(q.o))).toFixed(3); else q.o.z = +Math.max(0, Math.min(255 / fO(q.o), q.z + d / CS / fO(q.o))).toFixed(3); } } }
      else if (drag.kind === 'scl' && drag.s0 != null) { const H = drag.h, s = axisParam(ray, H.e, H.u); if (s != null) { let d = s - drag.s0, k = 's' + H.ax; let v = drag.base[k] + (H.j === 1 ? d : 2 * d); if (keys.ControlLeft || keys.ControlRight) v = Math.round(v * 2) / 2; H.o[k] = +Math.max(0.1, Math.min(400, v)).toFixed(2); } }
      else if (drag.kind === 'rot') { const c0 = proj(drag.c) || [0, 0]; let a = Math.atan2(py - c0[1], px - c0[0]) - drag.a0; let deg = a * 180 / Math.PI * (cam.pitch > 0 ? 1 : -1); if (keys.ControlLeft || keys.ControlRight) deg = Math.round(deg / 15) * 15;
        for (const q of drag.base) q.o.r = +(((q.r - deg) % 360 + 360) % 360).toFixed(1); }
    }
    if (prepDirty && now - prepT > 200) rebuildRoad(prepare(true));
    hover = null; if (!drag && (tool === 'sel' || tool === 'obj' || tool === 'shp') && sel.length) hover = sclHit(px, py) ? { kind: 'scl', ...sclHit(px, py) } : gizmoHit(px, py);
    // dibujo
    R.begin(eye, view, P, 4000, R.hor || [0.6, 0.7, 0.8]);
    for (const c of chunks) if (c) R.draw(c);
    if (roadUp) R.draw(roadUp); if (gateUp) R.drawGlow(gateUp, null, 0.6);
    const pr = getPrims();
    // objetos (los lejanos o detrás de la cámara no se dibujan)
    const fw = V().norm(V().sub(cam.t, eye)), maxD = Math.max(700, cam.dist * 3);
    for (const o of T.objs) { const p = objPos(o), d = V().sub(p, eye), dl = V().len(d); if (dl > maxD) continue; if (V().dot(d, fw) < -40) continue; const m = meshOf(o), W = M4().fromRT(rotOf(o), p);
      if (m && m.up) R.draw(m.up, W); else R.draw(pr.box, W); }
    if (mode === 'kanjo') { if (kjDeck) R.draw(kjDeck); if (kjCityOn && kjCityDirty && !drag && kjStub) { if (kjCity && kjCity.free) kjCity.free(); try { kjCity = BRR.kanjo.build(kjStub, R); } catch (e) { kjCity = null; console.warn('ciudad', e); } kjCityDirty = false; } if (kjCityOn && kjCity) { R.draw(kjCity.city); for (const q of kjCity.chunks) { R.draw(q.up); if (q.glow) R.drawGlow(q.glow, null, 1); } } }
    if (shot) { shot = false; setCover(cv, cv.width, cv.height); return; }   // foto para la portada: antes de dibujar asas y marcas
    // recorrido: postes en los puntos (rojo: la salida)
    if (tool === 'road' || mode === 'mx') pts().forEach((p, i) => { const y = groundY(p[0], p[1]), W = M4().fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], toW(p[0], p[1], mode === 'kanjo' && T.hs ? y + (+T.hs[i] || 12) : y)); if (mode === 'mx' && i > 0) return; R.drawGlow((drag && drag.kind === 'rpt' && drag.i === i) || (mode === 'kanjo' && i === kjSel) ? pr.postH : i === 0 ? pr.postS : pr.post, W, 0.5); });
    if (mode === 'mx') { const C = getCyl(), W0 = T.wp || []; W0.forEach((p, i) => { if (i === 0) return; R.drawBeam(i === W0.length - 1 ? C.yel : C.blue, M4().fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], toW(p[0], p[1], groundY(p[0], p[1]))), drag && drag.kind === 'rpt' && drag.i === i ? 0.6 : 0.3); }); if (mxUp) R.drawGlow(mxUp, null, 0.7); }
    // pincel: aro en el suelo
    if ((tool === 'terr' || tool === 'paint') && hoverHit && hoverHit.inside) { const r = (tool === 'paint' ? brush.pr + 0.5 : brush.r) * CS, n = 40; for (let i = 0; i < n; i++) { const a = i / n * 6.283, cx = hoverHit.cx + Math.cos(a) * r / CS, cz = hoverHit.cz + Math.sin(a) * r / CS; if (cx < 0 || cz < 0 || cx > 255 || cz > 255) continue; R.drawGlow(pr.box, M4().fromRT([[0.25, 0, 0], [0, 0.25, 0], [0, 0, 0.25]], toW(cx, cz, groundY(cx, cz) + 0.1)), 1); } }
    // elegidos: caja y asas (encima de todo)
    const L = selObjs();
    for (const o of L) { const m = meshCache.get(mkey(o)); if (!m) continue; const Rm = rotOf(o), h = m.h, p = objPos(o), c = V().add(p, BRR.mv(Rm, [m.c[0], m.c[1] - h[1], m.c[2]]));
      const S2 = [0, 1, 2].map(i => [0, 1, 2].map(j => Rm[i][j] * [h[0] + 0.15, h[1] * 2 + 0.15, h[2] + 0.15][j])); R.drawGlow(pr.selBox, M4().fromRT(S2, c), 1); }
    const G = gizmoFrame();
    if (G) { const gl = R.gl; gl.disable(gl.DEPTH_TEST); const s = G.s;
      const A = { x: [[0, -s, 0], [s, 0, 0], [0, 0, s]], y: [[s, 0, 0], [0, s, 0], [0, 0, s]], z: [[s, 0, 0], [0, 0, -s], [0, s, 0]] };   // columnas: la flecha (eje Y del modelo) apunta hacia +X, +Y o −Z
      for (const ax of ['x', 'y', 'z']) { const C = A[ax], Rm = [[C[0][0], C[1][0], C[2][0]], [C[0][1], C[1][1], C[2][1]], [C[0][2], C[1][2], C[2][2]]], on = (hover && hover.kind === 'ax' && hover.ax === ax) || (drag && drag.kind === 'axis' && drag.ax === ax);
        R.drawGlow(on ? pr.axH : pr.ax[ax], M4().fromRT(Rm, G.c), 1); }
      const onR = (hover && hover.kind === 'ring') || (drag && drag.kind === 'rot'); R.drawGlow(onR ? pr.ringH : pr.ring, M4().fromRT([[s, 0, 0], [0, s, 0], [0, 0, s]], G.c), 1);
      const H = sclHandles(); if (H) for (const h of H) { const k = V().len(V().sub(eye, h.e)) * 0.012, on = (hover && hover.kind === 'scl' && hover.ax === h.ax) || (drag && drag.kind === 'scl' && drag.h.ax === h.ax); R.drawGlow(pr.box, M4().fromRT([[k, 0, 0], [0, k, 0], [0, 0, k]], [h.e[0], h.e[1] - k, h.e[2]]), on ? 1.8 : 1.1); }
      gl.enable(gl.DEPTH_TEST); }
    // estado
    if (!frame.t || now - frame.t > 200) { frame.t = now; const tx = hoverHit && hoverHit.inside ? `x ${Math.round(hoverHit.cx * CS)} m · z ${Math.round(hoverHit.cz * CS)} m · ${(BRR.t || (x => x))('altura')} ${(groundY(hoverHit.cx, hoverHit.cz)).toFixed(1)} m` : '';
      const t = BRR.t || (x => x); $('e3_stat').textContent = `${T.objs.length} ${t('objetos')} · ${t('recorrido')} ${T.road.length} ${t('puntos')}${tx ? ' · ' + tx : ''}${dirtySave ? ' · ' + t('sin guardar') : ''}`; }
    // miniatura del objeto elegido en el catálogo
    if (tool === 'obj' && othL && othL.frame) { othA += dt * 0.8; const c = othL.frame(othA), g = $('e3_othumb').getContext('2d'); g.clearRect(0, 0, 192, 150); g.drawImage(c, 0, -21); }
  }

  BRR.editor3d = { open, close, homeEl: () => host && !host.hidden && !$('e3_home').hidden ? $('e3_home') : null, isOpen: () => isOpen && !!host && !host.hidden, cur: () => T, _dbg: { cam, proj: p => { camMats(); return proj(p); }, objPos: o => objPos(o), sel: () => selObjs(), gizmo: () => gizmoFrame(), toW, groundY } };
})();
