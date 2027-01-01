// Bucle del juego, menús, entrada y cámara
"use strict";
(function () {
  const BRR = window.BRR, V = BRR.V, $ = id => document.getElementById(id);
  const canvas = $('c'); let R;
  try { R = new BRR.Renderer(canvas); } catch (e) { $('err').textContent = e.message; return; }

  // ---------- opciones ----------
  const DEF = { det: 'auto', reso: '0', autoRes: true, scale: 100, fov: 70, far: 1500, filter: 'smooth', cam: 'cerca', fps: false, vehicle: 'JEEP', level: 'CITY1', team: 1, laps: 0, vsfx: 80, vmusic: 60, vvoice: 100, vmaster: 100, vengine: 80, vui: 70, vamb: 60, modeMusic: 'propia', modeVol: 80, msrc: 'cd', aa: '1', parts: '1', fpslim: '0', hudw: 'full', hudstyle: 'moderno', touch: 'auto', aiPack: 'no', hudsc: 100, speedo: 'dig', hmini: true, hpos: true, htimes: true, hnitro: true, hmsg: true, hnames: false, cabin: true, hhelp: true, spatial: true, rumble: '1', cb: 'no', uiz: '100', assist: '0', rivLook: 'aleatorio', damage: '1', ground: 'suave', vround: 'suave', pers: '', alto: 0, gordo: 0, fxs: 'original', engSnd: 'mejorado', gloss: 'si', ssao: 'si', relief: 'si', bloom: 'si', hora: 'original', clima: 'despejado', clouds: 'nuevas', menuImg: 'hd', autopause: true, menu: 'moderno', horn: 'normal', rivals: 5, diff: 2, light: 'moderna', shadows: 2, players: 1, origAI: true };
  let opt = { ...DEF };
  // perfiles: cada uno guarda sus ajustes, récords, campeonato y estadísticas aparte (claves con @perfil)
  let PROF = ''; try { PROF = localStorage.getItem('brr_profile') || ''; } catch (e) { }
  const pkey = k => PROF ? k + '@' + PROF : k;
  const ST = { get: k => { try { return localStorage.getItem(pkey(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(pkey(k), v); } catch (e) { } },
    keys: () => { try { return Object.keys(localStorage).filter(k => PROF ? k.endsWith('@' + PROF) : !k.includes('@')).map(k => PROF ? k.slice(0, -PROF.length - 1) : k); } catch (e) { return []; } } };
  try { Object.assign(opt, JSON.parse(ST.get('brr_opt') || (PROF ? localStorage.getItem('brr_opt') : null) || '{}')); } catch (e) { }
  // 0.14: las funciones nuevas pasan a estar activadas por defecto (menú nuevo, texturas suavizadas, antialiasing); las ayudas siguen desactivadas
  if (!(opt.cfgv >= 2)) { Object.assign(opt, { menu: 'moderno', filter: 'smooth', aa: '1', light: 'moderna' }); opt.cfgv = 2; try { setTimeout(() => save(), 0); } catch (e) { } }
  // 0.92: carreras justas por defecto: rivales con físicas de verdad (no los grabados, que van «por raíles») y sin pelotón (cada uno a su ritmo)
  if (!(opt.cfgv >= 3)) { Object.assign(opt, { origAI: false, aiPack: 'no' }); opt.cfgv = 3; try { setTimeout(() => save(), 0); } catch (e) { } }
  // Steam Deck (lo indica el programa de escritorio): la primera vez, ajustes pensados para su pantalla de 7" (1280×800) y su gráfica
  const DECK = (() => { try { return new URLSearchParams(location.search).get('deck') === '1'; } catch (e) { return false; } })(); BRR.deck = DECK; if (DECK) document.documentElement.classList.add('deck');
  if (DECK && !opt.deckInit) { Object.assign(opt, { deckInit: 1, autoRes: true, shadows: 1, ssao: 'no', uiz: '115', hudsc: 115, aa: '1' }); try { setTimeout(() => save(), 0); } catch (e) { } }
  if (BRR.HORN_RENAMED && BRR.HORN_RENAMED[opt.horn]) opt.horn = BRR.HORN_RENAMED[opt.horn];
  if (!BRR.HORNS.some(h => h.id === opt.horn)) opt.horn = 'normal';
  if (typeof opt.logo === 'string' && opt.logo.startsWith('x:') && !(BRR.LOGOS_EXTRA || []).some(l => 'x:' + l.id === opt.logo)) opt.logo = 0;
  opt.damage = '1';   // los daños son parte del juego (ya no es una opción)
  opt.menu = 'moderno';   // el menú clásico se retiró: siempre el menú moderno (el juego original sigue en «Juego original (1995)»)
  if (!opt.pers) opt.pers = opt.vround === 'original' ? 'original' : 'nuevos'; if (opt.body === 2) { opt.body = 0; opt.alto = -100; } else if (opt.body === 3) { opt.body = 0; opt.gordo = 100; }   // (cuerpos de niño y grandullón de antes: ahora son la talla)
  // mapas del juego original: cada parte, nueva o como en 1995
  const MAPK = ['mSuelo', 'mArbol', 'mObj', 'mEdif', 'mFondo', 'mAmb'], mapasOn = () => { BRR.MN = Object.fromEntries(MAPK.map(k => [k.slice(1).toLowerCase(), opt[k] !== '1995'])); };
  setTimeout(() => applyAccess(), 0); BRR.texHD = opt.filter !== 'nearest'; BRR.flatGround = opt.ground === 'original'; for (const k of MAPK) if (!opt[k]) opt[k] = opt.ground === 'original' ? '1995' : 'nuevos'; mapasOn(); BRR.roundCars = opt.vround !== 'original'; BRR.newClouds = opt.clouds !== 'originales';   BRR.menuImg = opt.menuImg || 'hd'; document.body.classList.toggle('img-pixel', BRR.menuImg === 'pixel');
  const save = () => ST.set('brr_opt', JSON.stringify(opt));
  function bindOptions() {
    const sync = () => {
      $('o_scale_v').textContent = opt.scale + '%'; $('o_fov_v').textContent = opt.fov + '°'; $('o_far_v').textContent = opt.far + ' m';
    };
    for (const k of ['scale', 'fov', 'far']) { const el = $('o_' + k); el.value = opt[k]; el.oninput = () => { opt[k] = +el.value; sync(); resize(); save(); }; }
    for (const k of ['vsfx', 'vmusic', 'vvoice', 'vmaster', 'vengine', 'vui', 'vamb']) { const el = $('o_' + k); el.value = opt[k]; const sv = () => { const v = $('o_' + k + '_v'); if (v) v.textContent = opt[k] + '%'; }; sv(); el.oninput = () => { opt[k] = +el.value; sv(); applyVol(); save(); }; }
    // ajustes nuevos: listas y casillas que solo se guardan (se leen donde se usan)
    { const el = $('o_lang'); el.innerHTML = Object.entries(BRR.LANGS).map(([k, n]) => `<option value="${k}">${n}</option>`).join(''); el.value = BRR.lang(); el.onchange = () => BRR.setLang(el.value); }
    for (const k of ['ssao', 'relief', 'bloom', 'gloss', 'engSnd', 'fxs', 'aa', 'parts', 'fpslim', 'hudw', 'hudstyle', 'aiPack', 'touch', 'speedo', 'rumble', 'msrc', 'rivLook', 'menuImg', 'cb', 'uiz', 'assist', 'ground', ...MAPK, 'vround', 'pers', 'clouds', 'modeMusic']) { const el = $('o_' + k); el.value = opt[k]; el.onchange = () => { opt[k] = el.value; save(); applyHud(); applyVol(); if (MAPK.includes(k)) mapasOn(); if (k === 'clouds') BRR.newClouds = opt.clouds !== 'originales'; if (k === 'fxs' && fx) fx.orig = opt.fxs !== 'moderno'; if (k === 'ssao') R.ssao = opt.ssao === 'no' ? 0 : 1; if (k === 'relief') R.relief = opt.relief === 'no' ? 0 : 1; if (k === 'bloom') R.bloom = opt.bloom === 'no' ? 0 : opt.bloom === 'fuerte' ? 1.6 : 0.9; if (k === 'vround') { BRR.roundCars = opt.vround !== 'original'; if (typeof qvLoad === 'function') qvLoad(); } if (k === 'pers') { for (const q in front || {}) if (/^(hd|ch)[{\[]/.test(q)) delete front[q]; if (front) makeHeads().then(() => { showTeamHead(); renderHomeProf(); }); } if (k === 'ground') { BRR.flatGround = opt.ground === 'original'; if (BRR.lvlCache) BRR.lvlCache.clear && BRR.lvlCache.clear(); } if (k === 'cb' || k === 'uiz') { applyAccess(); showTeamHead(); renderHomeProf(); } if (k === 'menuImg') { document.body.classList.toggle('img-pixel', opt.menuImg === 'pixel'); $('o_menuImg_n').hidden = false; } if (k === 'aa') R.fxaa = opt.aa === '1'; if (k === 'msrc' && state === 'menu') { if (audio) audio.stopMusic(); menuMusic(); } }; }
    { const el = $('o_modeVol'); el.value = opt.modeVol ?? 80; const sv = () => $('o_modeVol_v').textContent = (opt.modeVol ?? 80) + '%'; sv(); el.oninput = () => { opt.modeVol = +el.value; sv(); save(); if (audio && audio.stream) { audio.streamK = opt.modeVol / 100; audio.setVolumes({}); } }; }
    $('o_modeMusic').addEventListener('change', () => { if (!audio || !(state === 'race' || state === 'pause') || !modeKind(curLevelId)) return; audio.stopMusic(); if (!modeMusic(curLevelId)) audio.playMusic(Math.abs([...String(curLevelId)].reduce((a, c) => a * 31 + c.charCodeAt(0), 0))); });   // se cambia al momento, también en pausa
    { const el = $('o_kjToon'); el.checked = !opt.kjNoToon; el.onchange = () => { opt.kjNoToon = !el.checked; save(); if (R && state === 'race') R.toon = !opt.kjNoToon && isKanjoLevel(curLevelId); }; }   /* cel shading en el Kanjo Loop: activado de serie */
    for (const k of ['noNew', 'noDents', 'noNeon', 'cabin', 'hmini', 'hpos', 'htimes', 'hnitro', 'hmsg', 'hnames', 'hhelp', 'spatial', 'autopause']) { const el = $('o_' + k); el.checked = !!opt[k]; el.onchange = () => { opt[k] = el.checked; save(); applyHud(); }; }
    { const el = $('o_hudsc'); el.value = opt.hudsc; const sv = () => $('o_hudsc_v').textContent = opt.hudsc + '%'; sv(); el.oninput = () => { opt.hudsc = +el.value; sv(); save(); applyHud(); }; }
    for (const b of document.querySelectorAll('.otabs button')) b.onclick = () => { for (const x of document.querySelectorAll('.otabs button')) x.classList.toggle('on', x === b); for (const pg of document.querySelectorAll('.opage')) pg.hidden = pg.dataset.op !== b.dataset.ot; };
    { const el = $('o_reso'), fila = () => { $('o_scale').closest('.opt').style.display = +opt.reso ? 'none' : ''; }; el.value = opt.reso; if (!el.value) el.value = opt.reso = '0'; fila(); el.onchange = () => { opt.reso = el.value; dyn = 1; fila(); resize(); save(); setTimeout(() => $('o_scale').dispatchEvent(new Event('input')), 0); }; }
    $('o_det').value = opt.det; $('o_det').onchange = () => { opt.det = $('o_det').value; save(); detalle(0); };
    R.fxaa = opt.aa === '1'; R.ssao = opt.ssao === 'no' ? 0 : 1; R.relief = opt.relief === 'no' ? 0 : 1; R.bloom = opt.bloom === 'no' ? 0 : opt.bloom === 'fuerte' ? 1.6 : 0.9;
    for (const k of ['filter', 'cam']) { const el = $('o_' + k); el.value = opt[k]; el.onchange = () => { opt[k] = el.value; if (k === 'filter') { R.setFilterAll(opt.filter); BRR.texHD = opt.filter !== 'nearest'; } if (k === 'cam') for (const h of humans) { h.camMode = null; h.cam.init = h.cam.posInit = false; } save(); }; }
    $('o_light').value = opt.light; $('o_light').onchange = () => { opt.light = $('o_light').value; R.mode = opt.light === 'original' ? 0 : 1; R.setShadows(R.mode ? opt.shadows : 0); save(); };
    $('o_shadows').value = opt.shadows; $('o_shadows').onchange = () => { opt.shadows = +$('o_shadows').value; R.setShadows(R.mode ? opt.shadows : 0); save(); };
    $('o_fps').checked = opt.fps; $('o_fps').onchange = () => { opt.fps = $('o_fps').checked; save(); };
    $('o_origai').value = opt.origAI !== false ? '1' : '0'; $('o_origai').onchange = () => { opt.origAI = $('o_origai').value === '1'; save(); };
    $('o_auto').checked = opt.autoRes !== false; $('o_auto').onchange = () => { opt.autoRes = $('o_auto').checked; dyn = 1; resize(); save(); };
    // modo clásico: todo como se veía en 1995 (y vuelta a como lo tenías)
    const CLASSIC = { ssao: 'no', relief: 'no', bloom: 'no', light: 'original', scale: 50, reso: '0', filter: 'nearest', far: 700, aa: '0', gloss: 'no', clouds: 'originales', ground: 'original', mSuelo: '1995', mArbol: '1995', mObj: '1995', mEdif: '1995', mFondo: '1995', mAmb: '1995', shadows: 0, fxs: 'original', hora: 'original', clima: 'despejado', engSnd: 'original', cabin: true, autoRes: false, hudstyle: 'original' };
    const clUI = () => { $('o_classic').textContent = opt.classicPrev ? 'Volver a mis ajustes' : 'Verlo como en 1995'; };
    $('o_classic').onclick = () => { if (opt.classicPrev) { Object.assign(opt, opt.classicPrev); opt.classicPrev = null; } else { const prev = {}; for (const k in CLASSIC) prev[k] = opt[k]; opt.classicPrev = prev; Object.assign(opt, CLASSIC); }
      save(); location.reload(); };
    clUI(); BRR.classicMode = on => { const V = on ? CLASSIC : opt.classicPrev; if (on) { const prev = {}; for (const k in CLASSIC) prev[k] = opt[k]; opt.classicPrev = prev; } else opt.classicPrev = null; for (const k in V) setOpt(k, V[k]); clUI(); save(); };   // sin recargar (preguntas de la primera vez)
    $('o_full').onclick = () => { try { const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => { }); } catch (e) { } };   // (aviso #12: hay móviles sin pantalla completa)
    if (!document.fullscreenEnabled) $('o_full').hidden = true;
    sync();
  }
  function applyVol() { if (!audio) return; audio.musicSource = opt.msrc;
    audio.setVolumes({ master: opt.vmaster / 100, sfx: opt.vsfx / 100, music: opt.vmusic / 100, voice: opt.vvoice / 100, engine: opt.vengine / 100, ui: opt.vui / 100, amb: opt.vamb / 100 }); }
  // marcador: qué se ve, tamaño y ancho (pantallas ultrapanorámicas)
  function applyHud() {
    const st = document.documentElement.style; st.setProperty('--hudsc', opt.hudsc / 100);
    document.body.classList.toggle('hud169', opt.hudw === '169'); document.body.classList.toggle('hud-orig', opt.hudstyle === 'original');
    const cls = { 'hide-mini': !opt.hmini, 'hide-pos': !opt.hpos, 'hide-times': !opt.htimes, 'hide-nitro': !opt.hnitro, 'hide-msg': !opt.hmsg, 'hide-help': !opt.hhelp, 'hide-speed': opt.speedo === 'off', 'speed-ana': opt.speedo === 'ana' };
    for (const [k, v] of Object.entries(cls)) document.body.classList.toggle(k, v);
  }
  let dyn = 1;   // resolución dinámica: baja sola si no se llega a ~55 fps
  let dynDirty = false;   // cambio de resolución pendiente: se hace al empezar el fotograma siguiente (cambiar el tamaño borra la imagen y salía un fotograma en negro)
  // Resolución automática, estable: baja enseguida si de verdad va lento y sube con mucha calma. Si al subir vuelve a ir lento, recuerda que ese tamaño no lo aguanta y no lo reintenta en un buen rato
  // (antes subía y bajaba cada segundo y medio toda la carrera). La meta es 60, o menos si el jugador ha puesto un límite de FPS o su pantalla va a menos.
  const AR = { lo: 0, hi: 0, skip: 0, cap: 1, capT: 0, upT: 0, best: 0, base: null };
  // detalle a lo lejos: con una gráfica buena, los árboles, los objetos pequeños y las sombras se ven completos desde mucho más lejos (sin cambios de calidad a la vista)
  const GPU_BUENA = (() => { try { const g = R.gl, e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); return /RTX|GTX (9[78]|1[06])|RX (5[78]|[6-9]\d)\d|Arc\W.*[AB]\d{3}|Apple M\d/i.test(n); } catch (e) { return false; } })();
  let detBajo = false; function detalle(menos) { if (menos !== undefined) detBajo = !!menos; const m = opt.det === 'max' || (opt.det !== 'normal' && GPU_BUENA && !DECK && !detBajo); R.detK = m ? 2 : 1; R.bosqueK = m ? 8 : 1; R.trozoK = m ? 1e3 : 1; R.setShadows(R.mode ? opt.shadows : 0); }
  function autoRes(f) {
    if (document.hidden || f < 3) return; const now = performance.now() / 1000, lim = +opt.fpslim || 0;
    if (AR.skip > 0) { AR.skip--; return; }                                   // lo de justo después de cambiar o de cargar no cuenta
    AR.best = Math.max(AR.best * 0.9995, Math.min(f, 62)); const goal = Math.min(60, lim || 60, AR.best > 28 && AR.best < 53 && dyn <= 0.52 ? AR.best : 60);
    if (AR.capT && now > AR.capT) { AR.cap = 1; AR.capT = 0; }
    AR.lo = f < goal * 0.93 ? AR.lo + 1 : Math.max(0, AR.lo - 1); AR.hi = f >= goal * 0.965 ? AR.hi + 1 : 0;
    const set = v => { v = Math.round(v * 100) / 100; if (v === dyn) return; dyn = v; dynDirty = true; AR.lo = AR.hi = 0; AR.skip = 2; };
    if (AR.lo >= 3 && opt.det === 'auto' && R.detK > 1) { detalle(1); AR.lo = 0; AR.skip = 2; return; }   // antes de perder nitidez, menos detalle a lo lejos
    if (AR.lo >= 3 && dyn > 0.5) {                                            // 1,5 s por debajo: bajar de golpe lo que haga falta
      if (AR.base != null && dyn < AR.base && f < AR.fBase * 1.07) { set(AR.base); AR.base = null; AR.lockT = now + 150; return; }   // bajar no ha servido (lo que va justo es el procesador, no la gráfica): se devuelve la nitidez
      if (now < (AR.lockT || 0)) { AR.lo = 0; return; }
      if (AR.upT && now - AR.upT < 12) { AR.cap = Math.max(0.5, dyn - 0.06); AR.capT = now + 180; }   // acababa de subir y no lo aguanta
      AR.base = dyn; AR.fBase = f; set(Math.max(0.5, dyn * Math.max(0.72, Math.min(0.92, Math.sqrt(f / goal))))); }
    else if (AR.hi >= 12 && dyn < AR.cap - 0.001) { AR.upT = now; AR.base = null; set(Math.min(AR.cap, dyn + 0.08)); }   // 6 s sobrados: subir un poco
  }
  function resize() {
    const s = (+opt.reso ? +opt.reso / Math.max(1, Math.min(innerWidth, innerHeight)) : Math.min(devicePixelRatio, 1.5) * opt.scale / 100) * (opt.autoRes !== false ? dyn : 1);
    canvas.width = Math.max(64, Math.round(innerWidth * s)); canvas.height = Math.max(64, Math.round(innerHeight * s)); { const e = $('o_res'); if (e) e.textContent = `Resolución interna: ${canvas.width}×${canvas.height}`; }   /* la de verdad (con la automática puede bajar) */
  }
  addEventListener('resize', resize); resize(); bindOptions(); applyHud();

  // ---------- pantallas ----------
  const show = id => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (id !== 'race' && id !== 'hud') { const a = document.getElementById('dbs_btn'), b = document.getElementById('dbstats'); if (a) a.hidden = true; if (b) b.hidden = true; } };
  let ambi = null, pickB = null, terrainB = [], fx = null, props = null, files = null, lvl = null, car = null, statics = [], animDraws = [], LIGHT_SEQ = [3, 5, 6], LIGHT_GO = 6,   /* semáforo de salida: cada bit apaga una luz (1 verde, 2 ámbar, 4 roja) */ horizonB = null, carDraw = null, state = 'folder', race = null, audio = null, snd = {}, rivals = [];
  const TEAM = [null, { n: 'Rojo', c: '#e23b3b', v: 'RED' }, { n: 'Verde', c: '#3bb54a', v: 'GREEN' }, { n: 'Amarillo', c: '#f2d230', v: 'YELLOW' },
    { n: 'Azul', c: '#3b6fe2', v: 'BLUE' }, { n: 'Naranja', c: '#f28c28', v: 'ORANGE' }, { n: 'Morado', c: '#9b4fd6', v: 'PURPLE' }];
  // accesibilidad: colores de equipo que se distinguen con daltonismo (paleta Okabe-Ito) en marcador, minimapa y nombres
  const TEAM_C0 = TEAM.map(t => t && t.c), CB = { deu: ['#d55e00', '#009e73', '#f0e442', '#0072b2', '#e69f00', '#cc79a7'], tri: ['#e8384f', '#2fb36b', '#ffffff', '#1f4e9c', '#f6a6b2', '#7f3c8d'] };
  function applyAccess() {
    for (let t = 1; t <= 6; t++) TEAM[t].c = CB[opt.cb] ? CB[opt.cb][t - 1] : TEAM_C0[t];
    document.documentElement.style.setProperty('--uiz', String((+opt.uiz || 100) / 100));
  }

  // carpeta: File System Access API (recordable) o input webkitdirectory
  const idb = () => new Promise((ok, ko) => { const r = indexedDB.open('brr', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => ok(r.result); r.onerror = ko; });
  const idbSet = async (k, v) => { const db = await idb(); return new Promise(ok => { const t = db.transaction('h', 'readwrite'); t.objectStore('h').put(v, k); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); }); };   // (disco lleno o bloqueado: devuelve false; antes se quedaba esperando para siempre)
  const idbGet = async k => { const db = await idb(); return new Promise(ok => { const r = db.transaction('h').objectStore('h').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); };
  async function filesFromHandle(dir) {
    const out = [];
    // si se elige la carpeta que contiene BIGRED, entramos solo en BIGRED (y leemos la imagen del CD de la raíz)
    let hasBig = false; for await (const [name, h] of dir.entries()) if (h.kind === 'directory' && name.toUpperCase() === 'BIGRED') hasBig = true;
    async function walk(d, prefix, depth) {
      for await (const [name, h] of d.entries()) {
        if (h.kind === 'file') { const f = await h.getFile(); Object.defineProperty(f, 'webkitRelativePath', { value: prefix + name }); out.push(f); }
        else if (depth === 0 && hasBig ? name.toUpperCase() === 'BIGRED' : depth < (hasBig ? 2 : 1)) await walk(h, prefix + name + '/', depth + 1);
      }
    }
    await walk(dir, hasBig ? dir.name + '/' : 'BIGRED/', 0); return out;
  }
  async function useFiles(list) {
    const f = new BRR.Files(list);
    if (!f.list('.LEV').length) { $('folder_msg').textContent = 'En esa carpeta no hay circuitos (.LEV). Elige la carpeta BIGRED del juego.'; return; }
    try { f.setMods(((await idbGet('mods')) || []).filter(m => m.on)); } catch (e) { }
    files = f; audio = new BRR.Audio(files); applyVol(); loadCustomHorn(); loadMyMusic(); buildMenu(); show('menu'); state = 'menu'; go('home');
    // ¿has llegado con un enlace de invitación (?sala=CÓDIGO)? → directo a esa sala online
    try { const code = new URLSearchParams(location.search).get('sala'); if (code && /^[A-Z0-9]{3,12}$/i.test(code) && !useFiles.invited) { useFiles.invited = true;
      setTimeout(async () => { if (orig && orig.on) { try { orig.h.modern(); } catch (e) { } } go('online'); $('n_code').value = code.toUpperCase(); try { await $('n_join').onclick(); } catch (e) { } }, 600); } } catch (e) { }
    $('cdinfo').textContent = files.list('.CUE').length ? 'Música: pistas de audio del CD encontradas (' + files.list('.CUE')[0] + ').' :
      'Música: no encontré la imagen del CD. Elige la carpeta que contiene BIGRED e IMAGE.img para tener la música original.';
  }
  $('pick').onclick = async () => {
    if (window.showDirectoryPicker) {
      try { const h = await showDirectoryPicker({ id: 'bigred', mode: 'read' }); await idbSet('dir', h); await useFiles(await filesFromHandle(h)); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    $('dirinput').click();
  };
  $('dirinput').onchange = e => useFiles([...e.target.files]);
  // en el móvil: un .zip con la carpeta BIGRED (se guarda en el navegador para no tener que elegirlo cada vez)
  async function useZip(z, keep) {
    $('folder_msg').textContent = 'Leyendo el zip…';
    try { const L = await BRR.zipFiles(z); if (!L.some(f => /\.LEV$/i.test(f.name))) { $('folder_msg').textContent = 'En ese zip no hay circuitos (.LEV). Comprime la carpeta BIGRED del juego.'; return; }
      if (keep) { $('folder_msg').textContent = 'Guardando el juego en este navegador…'; try { await idbSet('zip', z); } catch (e) { } }
      $('folder_msg').textContent = ''; useFiles(L); }
    catch (e) { $('folder_msg').textContent = 'No se ha podido leer el zip: ' + e.message; }
  }
  $('pickzip').onclick = () => $('zipinput').click();
  $('zipinput').onchange = e => { const z = e.target.files[0]; if (z) useZip(z, true); };
  (async () => { try { const z = await idbGet('zip'); if (z && z.size) { const b = $('again'); if (!b.hidden) return; b.hidden = false; b.textContent = 'Usar el zip de la última vez (' + Math.round(z.size / 1048576) + ' MB)'; b.onclick = () => useZip(z, false); } } catch (e) { } })();
  let lastDir = null;
  (async () => {
    try {
      const h = lastDir = window.showDirectoryPicker && await idbGet('dir');
      if (h) { $('again').hidden = false; $('again').textContent = 'Usar la carpeta de la última vez (' + h.name + ')';
        $('again').onclick = async () => { if (await h.requestPermission({ mode: 'read' }) === 'granted') useFiles(await filesFromHandle(h)); }; }
    } catch (e) { }
  })();
  // versión de escritorio (Windows/Linux): los archivos se leen del disco a través del programa, sin elegir carpeta en el navegador
  const NAT = window.BRR_NATIVE;
  async function nativeFiles() {
    if (!NAT) return null; const L = await NAT.list(); if (!L || !L.some(f => /\.LEV$/i.test(f.rel))) return null;
    const mk = (f, s, e) => ({ size: e - s, arrayBuffer: () => NAT.read(f.rel, s, e), slice: (a = 0, b = e - s) => mk(f, s + Math.max(0, a), s + Math.min(b, e - s)) });
    return L.map(f => Object.assign(mk(f, 0, f.size), { name: f.rel.split('/').pop(), webkitRelativePath: f.rel }));
  }
  if (NAT) { try { const l = new URLSearchParams(location.search).get('lang'); if (l && BRR.LANGS[l] && BRR.lang() !== l) BRR.setLang(l); } catch (e) { }
    $('pick').onclick = async () => { const d = await NAT.pickDir(); if (!d) return; const L = await nativeFiles(); if (L) useFiles(L); else $('folder_msg').textContent = 'En esa carpeta no hay circuitos (.LEV). Elige la carpeta BIGRED del juego.'; }; }
  // pantalla de inicio (PRESS START): al pulsar, si ya se eligió la carpeta otra vez, se entra directo al menú con su música
  // el grito «Big Red Report» suena una vez al abrir el juego; si el navegador no deja sonar nada sin tocar antes, suena con la primera tecla/clic/mando
  // antes de la portada: «Big Roda presents» (unos 3 s; con cualquier tecla, clic o botón del mando se salta). El grito espera a que salga la portada
  let presenta = !!$('presenta'); const finPresenta = () => { if (!presenta) return; presenta = false; const e = $('presenta'); e.classList.add('fuera'); setTimeout(() => { e.hidden = true; }, 450); startCry(); };
  let cryDone = false; const startCry = () => { if (cryDone || presenta) return; try { const a = new Audio('music/start.mp3'); a.volume = Math.min(1, (+opt.sfxVol || 100) / 100 || 1); a.play().then(() => { cryDone = true; }).catch(() => { }); } catch (e) { cryDone = true; } };
  if (presenta) { setTimeout(finPresenta, Math.max(1300, 3200 - performance.now())); $('presenta').addEventListener('click', finPresenta); addEventListener('keydown', e => { if (presenta && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); finPresenta(); } }, true); } else startCry();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (!presenta) startCry(); }, { capture: true });
  { let gone = false;
    const go1 = async () => { if (gone || $('title').hidden) return; gone = true; $('t_press').style.animation = 'none'; startCry();
      if (NAT) { try { const L = await nativeFiles(); if (L) { await useFiles(L); if (audio) { audio.init && audio.init(); menuMusic(); } return; } } catch (e) { } show('folder'); return; }
      try { if (lastDir && (await lastDir.queryPermission({ mode: 'read' }) === 'granted' || await lastDir.requestPermission({ mode: 'read' }) === 'granted')) { await useFiles(await filesFromHandle(lastDir)); if (audio) { audio.init && audio.init(); menuMusic(); } return; } } catch (e) { }
      if (state === 'folder') show('folder'); };
    $('title').onclick = go1; addEventListener('keydown', e => { if (!$('title').hidden && !e.repeat) go1(); });
    let padOn = false; const padT = () => { if ($('title').hidden) { finPresenta(); return; } const on = pads().some(g => g.buttons.some(b => b.pressed)), nuevo = on && !padOn; padOn = on; if (nuevo && !presenta) go1(); else { if (nuevo) finPresenta(); requestAnimationFrame(padT); } }; requestAnimationFrame(padT); }

  let ttF1 = false;   // contrarreloj: circuito del GP elegido en el recuadro de Fórmula 1
  const LEVEL_NAMES = { CITY: 'Ciudad', DIRT: 'Tierra', MOON: 'Marte', WATER: 'Río', SNOW: 'Nieve', RUF: 'Desierto', RIG: 'Plataforma', CHOPPER: 'Helicóptero', TEST: 'Prueba' };
  const VEH_NAMES = { MINIMO: 'Mínimo 50', PANDA: 'Tofu 86', GT: 'GT Racer', RRULTRA: 'Ultra Rojo', RRAZUL: 'Rayo Azul', RRMANDA: 'Mandarina', RRRYUKYU: 'Ryukyu', KART: 'Go-kart', F1: 'Fórmula', GTS: 'GT Sprint', CIVICO: 'Cívico 6', BAV30: 'B 30', ZETA35: 'Lady350', JEEP: 'Jeep', MINI: 'Mini', BEETLE: 'Escarabajo', ATV: 'Quad 6x6', CAT: 'Dumper', MONS: 'Monster truck', TRUCK: 'Camión', JCB: 'Excavadora', CABBET: 'Escarabajo descapotable', CABMINI: 'Mini descapotable',
    PLOUGH: 'Quitanieves', SNOWCAT: 'Máquina de nieve', BUGGY: 'Buggy lunar', JETCAR: 'Jet car', UFO: 'OVNI', INFLATE: 'Lancha neumática', JETSKI: 'Moto de agua', SNOWBIKE: 'Moto de nieve', QUAD: 'Quad', DIRTBIKE: 'Moto de cross', MONTES: 'Montés 4x4', CYBER: 'Ciberpickup', SUPREMO: 'Supremo', HORIZONTE: 'Horizonte', HOVERBIKE: 'Moto aérea', BAMBINO: 'Bambino', DEFENSOR: 'Defensor', ROTATIVO: 'Rotativo', CIVICO9: 'Cívico 9', CIVICO4: 'Cívico', VILSIA13: 'Vilsia 13', MOWER: 'Hover Mower', AVISPA: 'Avispa', HOVCAR: 'Aerodeslizador', HELI: 'Helicóptero', COPTER: 'Helicóptero ligero' };
  // vehículos de cada circuito (líneas "car" del guion del nivel), como en el original
  const levelCars = {};
  const KANJO_CARS = ['CIVICO4', 'CIVICO', 'CIVICO9', 'SUPREMO', 'HORIZONTE', 'ROTATIVO', 'VILSIA13'];   // Kanjo Loop: el Cívico 6, el Cívico 9, el Supremo, el Horizonte y el Rotativo (mismo manejo)
  // opción «Sin coches nuevos»: en carrera rápida y campeonato (también desde el menú original), solo los vehículos del juego de 1995, sin los añadidos
  const noNewCars = () => !!opt.noNew && !freeMode && (tourMode || fromOrig || qmode === 'quick');
  async function carsFor(id) {
    const L = await carsForAll(id);
    return noNewCars() && !isKanjoLevel(id) && !isDerbyLevel(id) && !isGPLevel(id) && !isKartLevel(id) ? L.filter(n => !(BRR.CUSTOM_CARS || {})[n]) : L;
  }
  async function carsForAll(id) {
    if (isKanjoLevel(id) && files.has('MINI.VHC')) return KANJO_CARS.slice();
    if (isDerbyLevel(id)) return derbyCars();
    if (isGPLevel(id) && files.has('MINI.VHC')) return GP_CARS.slice();
    if (String(id).includes('~') && front && (front.tracks.find(t => t.id === id) || {}).kind === 'drift' && files.has('MINI.VHC')) return DRIFT_CARS.slice();   // circuitos de Grand Prix: con el GT Racer (también en contrarreloj)
    if (String(id).includes('~')) return carsForAll(id.split('~')[0]);   // circuito propio: los vehículos de su tema
    if (levelCars[id]) return levelCars[id];
    try { const A = await files.archive(id + '.LEV'), t = [...A.keys()].find(k => k === id + '.TXT') || [...A.keys()].find(k => k.endsWith('.TXT') && k !== 'VIEW.TXT');
      const txt = BRR.text(A.get(t)).replace(/;[^\n]*/g, '');
      const L = [...txt.matchAll(/^\s*car\s+(\w+)/gm)].map(m => m[1].toUpperCase()).slice(0, 2).filter(n => n !== 'FEHELI' && files.has(n + '.VHC'));
      if (/^MOON[123]$/i.test(id)) { const u = L.indexOf('UFO'); if (u >= 0) L.splice(u, 1); }   // el ovni ya no es de serie en Marte, Venus y la Luna
      if (/^CITY[1-7]$/i.test(id) && files.has('MINI.VHC') && !L.includes('BAMBINO')) L.push('BAMBINO');
      if (/^CITY[1-7]$/i.test(id) && files.has('MINI.VHC') && !L.includes('AVISPA')) L.push('AVISPA');   // y la Avispa (escúter clásico, con el manejo del Mini)   // en la ciudad, también el Bambino (utilitario italiano de los 50)
      if (/^MOON[123]$/i.test(id) && files.has('JETCAR.VHC') && !L.includes('HOVERBIKE')) { const m = L.indexOf('JETCAR'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'HOVERBIKE'); }   // en Marte, Venus y la Luna, también la moto aérea (se maneja como el jet car)
      if (/^RUF[1-5]$/i.test(id) && files.has('CAT.VHC') && !L.includes('CYBER')) { const m = L.indexOf('CAT'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'CYBER'); }   // en el desierto, también la ciberpickup (se conduce como el dumper)
      if (/^CHOPPER\d$/i.test(id) && files.has('COPTER.VHC') && !L.includes('MOWER')) { const m = L.indexOf('COPTER'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'MOWER'); }   // en los circuitos de helicóptero, también el cortacésped aéreo (vuela como el helicóptero ligero)
      if (/^DIRT[1-5]$/i.test(id) && files.has('JEEP.VHC') && !L.includes('QUAD')) { const m = L.indexOf('ATV'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'QUAD'); }   // en los circuitos de tierra, también el quad (pequeño, con la física del jeep)
      if (/^DIRT[1-5]$/i.test(id) && files.has('JEEP.VHC') && !L.includes('MONTES')) L.push('MONTES');
      /* la moto de cross ya no sale en DIRT1-3: es del modo Motocross */   // y el Montés 4x4 (utilitario 4x4, con la física del jeep)
      if (/^SNOW[1-4]$/i.test(id) && files.has('PLOUGH.VHC') && !L.includes('SNOWBIKE')) { const m = L.indexOf('PLOUGH'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'SNOWBIKE'); }   // en la nieve, también la moto de nieve (corre y reacciona como el quitanieves)
      if (/^RIG\d$/i.test(id) && files.has('JEEP.VHC') && !L.includes('DEFENSOR')) L.push('DEFENSOR');   // en las plataformas, también el Defensor (todoterreno clásico, con la física del jeep)
      if (/^WATER[1-6]$/i.test(id) && files.has('INFLATE.VHC') && !L.includes('JETSKI')) { const m = L.indexOf('INFLATE'); L.splice(m >= 0 ? m + 1 : L.length, 0, 'JETSKI'); }   // en los ríos, también la moto de agua (con la física de la lancha) como otro principal
      { const m = L.findIndex(n => n === 'MINI' || n === 'CABMINI'); if (m >= 0 && !L.includes('MINIMO') && files.has('MINI.VHC')) L.splice(m + 1, 0, 'MINIMO'); }   // donde sale el Mini del juego, también el Mínimo 50 (Mini R50) como otro principal
      return levelCars[id] = L;   // el original deja elegir los 2 primeros (el 3º es el helicóptero de cámara u oculto)
    } catch (e) { return levelCars[id] = []; }
  }
  async function fillVehicles() {
    const id = $('m_level').value, TS = qmode === 'tt' || qmode === 'split', own = (qmode === 'f1' || (TS && ttF1 && isGPLevel(id))) && files.has('MINI.VHC') ? ['F1'] : TS && isKartLevel(id) && files.has('MINI.VHC') ? ['KART'] : TS && isKanjoLevel(id) && files.has('MINI.VHC') ? KANJO_CARS.slice() : qmode === 'kart' && files.has('MINI.VHC') ? ['KART'] : qmode === 'kanjo' && files.has('MINI.VHC') ? KANJO_CARS.slice() : (qmode === 'mx' || isMxLevel(id)) && files.has('MINI.VHC') ? ['DIRTBIKE'] : await carsFor(id), vs = $('m_veh'), keep = vs.value || opt.vehicle; vs.innerHTML = '';
    const add = (par, n) => { const o = document.createElement('option'); o.value = n; o.textContent = VEH_NAMES[n] || n; par.appendChild(o); };
    // solo los vehículos del circuito (como en el original)
    // solo los del circuito, salvo en el modo libre (cualquier vehículo en cualquier circuito)
    let list;
    if (qmode === 'free' && own.length) {   // modo libre: los del circuito arriba y marcados, y cualquier otro debajo
      const g1 = document.createElement('optgroup'), g2 = document.createElement('optgroup'); g1.label = 'De este circuito'; g2.label = 'Otros vehículos';
      own.forEach(n => { add(g1, n); g1.lastChild.textContent = '★ ' + (VEH_NAMES[n] || n); }); const rest = BRR.VEHICLES.filter(n => files.has(n + '.VHC') && !own.includes(n)).concat(Object.keys(BRR.CUSTOM_CARS || {}).filter(n => !own.includes(n) && files.has(BRR.CUSTOM_CARS[n].base + '.VHC'))); /* y los añadidos: Kanjo, kart, GP, fórmula y demás */ rest.forEach(n => add(g2, n));
      vs.appendChild(g1); vs.appendChild(g2); list = own.concat(rest);
    } else { list = qmode === 'free' || !own.length ? BRR.VEHICLES.filter(n => files.has(n + '.VHC')).concat(qmode === 'free' ? Object.keys(BRR.CUSTOM_CARS || {}).filter(n => files.has(BRR.CUSTOM_CARS[n].base + '.VHC')) : []) : own; list.forEach(n => add(vs, n)); }
    vs.value = list.includes(keep) ? keep : list[0] || keep;
    if (!vs.value) vs.selectedIndex = 0;
    qvLoad();
  }
  // vehículo elegido dando vueltas junto al nombre del equipo (pantalla de elegir circuito)
  let qvThumb = null, qvKey = '', qvA = 0, qvRun = false;
  async function qvLoad() {
    const v = $('m_veh').value, t = +$('m_team').value || 1, lv = $('m_level').value, key = v + '_' + t + '_' + lv + (opt.paint || '');
    if (!v || !lv || !orig || !front) return; if (key !== qvKey) { qvKey = key; try { qvThumb = await orig.h.carThumb(v, t, lv, t === (opt.team || 1) ? opt.paint : null); } catch (e) { qvThumb = null; } }
    if (qvRun) return; qvRun = true;
    const step = () => { if (state !== 'menu' || $('pane_quick').hidden) { qvRun = false; return; }
      const cv = $('d_vcv'); if (qvThumb && cv) { const g = cv.getContext('2d'), im = qvThumb.frame(qvA += 0.025); g.clearRect(0, 0, cv.width, cv.height); const sz = Math.min(cv.width, cv.height * 1.3); g.drawImage(im, (cv.width - sz) / 2, (cv.height - sz) / 2 - 4, sz, sz); }
      setTimeout(() => requestAnimationFrame(step), 40); };
    step();
  }
  function buildMenu() {
    const ls = $('m_level'); ls.innerHTML = '';
    for (const n of files.list('.LEV').filter(n => !n.startsWith('TEST'))) {
      const id = n.replace('.LEV', ''), env = id.replace(/\d+$/, '');
      const o = document.createElement('option'); o.value = id; o.textContent = `${LEVEL_NAMES[env] || env} ${id.slice(env.length)} (${id})`; ls.appendChild(o);
    }
    ls.value = files.has(opt.level + '.LEV') ? opt.level : ls.options[0].value;
    ls.onchange = fillVehicles; fillVehicles();
    { const H = { normal: 'Gana el primero en terminar las vueltas.', elim_cp: 'Cada pocos controles (según lo grande que sea el circuito) el último en pasar queda eliminado. Gana el que queda.', bomba: 'Libre, sin vueltas (como el pillado): la bomba pasa con solo tocar a otro coche. Cada uno tiene 1 minuto con la bomba encima (su reloj solo corre mientras la lleva); si llega a cero, explota y la bomba pasa al que más tiempo tenga. Gana el último vivo. Puedes saltar (V).', kart: 'Carrera con cajas de objetos en el circuito: mancha de aceite, misil recto, misil que busca al de delante, bomba que dejas detrás y turbo. Se usan con V (o G / cruceta ↑).', polis: 'Sin vueltas: la mitad son polis (con sirena, salen de la salida) y la otra mitad cacos (salen a medio circuito). Los polis eliminan a los cacos chocándolos; si algún caco aguanta 5 minutos, ganan los cacos. Puedes saltar (V).', zombie: 'Sin vueltas: un coche empieza de zombi (verde) y contagia al que toca. Gana el último sin infectar. Puedes saltar (V).' };
      const cz = $('m_crazy'); cz.value = H[opt.crazy] ? opt.crazy : 'normal'; const up = () => { $('m_crazyhelp').textContent = H[cz.value]; $('m_laps').disabled = cz.value !== 'normal' && cz.value !== 'kart'; }; cz.onchange = () => { opt.crazy = cz.value; save(); up(); }; up(); }
    $('m_ghost').value = ['si', 'record', 'ambos', 'no'].includes(opt.ghost) ? opt.ghost : 'ambos'; $('m_ghost').onchange = () => { opt.ghost = $('m_ghost').value; save(); };
    $('m_hora').value = opt.hora || 'original'; $('m_clima').value = opt.clima || 'despejado'; $('m_hora').onchange = () => { opt.hora = $('m_hora').value; save(); }; $('m_clima').onchange = () => { opt.clima = $('m_clima').value; save(); };
    $('m_team').value = opt.team; $('m_rivals').value = opt.rivals; $('m_diff').value = opt.diff; $('m_players').value = opt.players || 1;
    $('t_team').value = opt.team; $('t_diff').value = opt.diff;
    BRR.loadFront(files).then(async F => { front = F; try { await makeHeads(); } catch (e) { console.error(e); } renderFront(); await startOrigMenu(); customRefresh(); }).catch(e => console.error(e));
  }
  // ---------- caras de los pilotos de cada equipo (TEAMS.TEA), renderizadas a imagen ----------
  // personajes: cuerpo (BLOKE/WOMAN + color del equipo) y cabeza (HEAD1x, 2, 3, 4x, 5, 6) de CHARSCN con su paleta (DRIVER.RAW)
  const CHARS = [{ b: 'BLOKE', h: 'HEAD1', v: 1 }, { b: 'WOMAN', h: 'HEAD2' }, { b: 'BLOKE', h: 'HEAD3' }, { b: 'BLOKE', h: 'HEAD4', v: 1 }, { b: 'BLOKE', h: 'HEAD5' }, { b: 'WOMAN', h: 'HEAD6' },
    // cabezas nuevas de mujer hechas con las del original cambiando colores: pelo rubio (los amarillos del rubio) · piel clara y melena castaña (sin el color del equipo)
    { b: 'BLOKE', h: 'HEAD5', r: { 47: 84 } }, { b: 'BLOKE', h: 'HEAD4', v: 1, hide: 1, r: {48: 146, 49: 146, 50: 146, 51: 146, 52: 146, 53: 146, 54: 156, 55: 156, 56: 156, 57: 156, 58: 156, 59: 156, 60: 166, 61: 166, 62: 166, 63: 166, 11: 241, 12: 242, 13: 243, 14: 244, 15: 245} },
    { b: 'BLOKE', h: 'HELMET' }, { b: 'BLOKE', h: 'MXHELMET' }];   /* casco de motocross con gafas (modelo de mxhelmet_data.js) */   // casco de piloto integral, hecho aquí con caras planas como las cabezas del original
  // casco integral (hecho aquí con caras planas, como las cabezas del original): del color del equipo, con más polígonos y detalles:
  // visera oscura con reflejo y marco que sobresale, mentonera con rejillas, franjas por arriba, alerón trasero y cuello cerrado (sin agujeros)
  function helmetModel(team) {
    const NL = 12, NJ = 22, rx = 6.8, ry = 8.6, rz = 7.8, cy = -3.4, verts = [], faces = [], T0 = 32 + 16 * team, thMax = Math.PI * 0.84;
    const WHITE = 32, DARK = 47, VIS = 44;
    verts.push([0, cy - ry, 0]);   // coronilla
    for (let i = 1; i <= NL; i++) { const th = i / NL * thMax; for (let j = 0; j < NJ; j++) { const ph = j / NJ * 2 * Math.PI, bulge = 1 + 0.05 * Math.max(0, Math.sin(ph)) * Math.sin(th);   // un poco más largo por delante (mentonera)
      verts.push([rx * Math.sin(th) * Math.cos(ph), cy - ry * Math.cos(th), rz * bulge * Math.sin(th) * Math.sin(ph)]); } }
    const V = (i, j) => i === 0 ? 0 : 1 + (i - 1) * NJ + ((j % NJ) + NJ) % NJ;
    const inVisor = (fz, y) => fz > 0.55 && y > -0.38 && y < 0.18;
    const colOf = idx => { let x = 0, y = 0, z = 0; for (const k of idx) { x += verts[k][0]; y += verts[k][1]; z += verts[k][2]; } const n = idx.length; x /= n * rx; y = (y / n - cy) / ry; z /= n * rz;
      const lat = Math.hypot(x, z) || 1, fz = z / lat, ax = Math.abs(x / lat);
      if (inVisor(fz, y)) return fz > 0.8 && y < -0.2 && x > -0.1 && x < 0.25 ? WHITE : VIS;   // visera, con un reflejo claro arriba
      if (fz > 0.55 && y >= 0.18 && y < 0.5) return fz > 0.85 && y > 0.26 && y < 0.42 && ax < 0.3 ? DARK : T0 + 9;   // mentonera con rejilla
      if (ax < 0.08 && y < 0.12) return WHITE;   // franja central blanca
      if (ax >= 0.08 && ax < 0.16 && y < 0.1 && fz < 0.55) return T0 + 9;   // filetes oscuros junto a la franja
      if (ax > 0.9 && y > -0.2 && y < 0.15) return T0 + 9;   // pieza lateral (anclaje de la visera)
      return y < -0.55 ? T0 + 2 : y < 0.1 ? T0 + 4 : T0 + 7; };
    for (let j = 0; j < NJ; j++) { const idx = [0, V(1, j + 1), V(1, j)]; faces.push({ color: colOf(idx), idx, two: true }); }
    for (let i = 1; i < NL; i++) for (let j = 0; j < NJ; j++) { const a = V(i, j), b = V(i, j + 1), c = V(i + 1, j + 1), d = V(i + 1, j), col = colOf([a, b, c, d]);
      faces.push({ color: col, idx: [a, b, c], two: true }, { color: col, idx: [a, c, d], two: true }); }   // en triángulos: nada de caras que no sean planas (desaparecían)
    // cuello: anillo acolchado oscuro y tapa en abanico (cerrado, sin agujero)
    const nc = verts.length; verts.push([0, cy - ry * Math.cos(thMax) + 0.6, 0]);
    for (let j = 0; j < NJ; j++) faces.push({ color: DARK, idx: [nc, V(NL, j), V(NL, j + 1)], two: true });
    // marco de la visera: un listón que sobresale todo alrededor del cristal
    const ring = []; for (let j = 0; j < NJ; j++) { const ph = j / NJ * 2 * Math.PI; if (Math.sin(ph) > 0.5) ring.push(ph); }
    const sh = (ph, y, r) => { const yn = y, th = Math.acos(Math.max(-1, Math.min(1, -yn))), b = 1 + 0.05 * Math.sin(ph) * Math.sin(th); return [rx * r * Math.sin(th) * Math.cos(ph), cy + ry * yn, rz * r * b * Math.sin(th) * Math.sin(ph)]; };
    for (const yb of [-0.38, 0.18]) { const e0 = verts.length; for (const ph of ring) verts.push(sh(ph, yb - 0.03, 1.07), sh(ph, yb + 0.05, 1.07));
      for (let k = e0; k + 3 < verts.length; k += 2) faces.push({ color: DARK, idx: [k, k + 2, k + 3], two: true }, { color: DARK, idx: [k, k + 3, k + 1], two: true }); }
    for (const ph of [ring[0], ring[ring.length - 1]]) { const e0 = verts.length; verts.push(sh(ph, -0.38, 1.07), sh(ph, 0.18, 1.07), sh(ph - 0.12 * Math.sign(Math.cos(ph)), 0.18, 1.07), sh(ph - 0.12 * Math.sign(Math.cos(ph)), -0.38, 1.07));
      faces.push({ color: DARK, idx: [e0, e0 + 1, e0 + 2], two: true }, { color: DARK, idx: [e0, e0 + 2, e0 + 3], two: true }); }
    return { radius: 12, boxes: [], verts, faces, texNames: [] }; }
  // casco de motocross (modelo de mxhelmet_data.js): carcasa del color del equipo (más clara arriba), gafas oscuras y cinta en tono oscuro del equipo
  const mxCache = {};
  function mxHelmetModel(team) {
    if (mxCache[team]) return mxCache[team]; const M = BRR.MXHELMET_MESH, b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const Vi = new Int16Array(b(M.v)), F = new Uint16Array(b(M.f)), C = new Uint8Array(b(M.c)), verts = [], faces = [], T0 = 32 + 16 * team;
    for (let i = 0; i < Vi.length; i += 3) verts.push([Vi[i] / M.sc, Vi[i + 1] / M.sc, Vi[i + 2] / M.sc]);
    for (let t = 0; t < C.length; t++) { const idx = [F[t * 3], F[t * 3 + 1], F[t * 3 + 2]], y = (verts[idx[0]][1] + verts[idx[1]][1] + verts[idx[2]][1]) / 3;
      faces.push({ color: C[t] === 1 ? 44 : C[t] === 2 ? T0 + 10 : y < -5 ? T0 + 1 : y < 1 ? T0 + 3 : T0 + 5, idx, two: true }); }
    return mxCache[team] = { radius: 12, boxes: [], verts, faces, texNames: [] };
  }
  const headModel = (A, c, team) => c.h === 'HELMET' ? helmetModel(team | 0) : c.h === 'MXHELMET' && BRR.MXHELMET_MESH ? mxHelmetModel(team | 0) : smoothBody(remapFaces(BRR.parse3DW(A.get(c.h + (c.v ? team : '') + '.3DW')), c.r), 1, 0.6);   /* cabezas con más polígonos (redondeadas, sin perder el pelo ni la gorra) */
  const remapFaces = (m, r) => r ? { ...m, faces: m.faces.map(f => f.color != null && !f.tex && r[f.color] != null ? { ...f, color: r[f.color] } : f) } : m;
  // cabeza y cuerpo por separado: cualquier cabeza con cualquier cuerpo
  const BODIES = ['BLOKE', 'WOMAN'];   // la talla va aparte: al (−1 niño … 1 alto) y go (−1 delgado … 1 grandullón)
  // cuerpos nuevos con el estilo del original: se sacan del cuerpo de hombre deformándolo (niño: bajito y cabezón; grande: ancho y con barriga)
  function morphBody(m, mod) {
    if (!mod) return m; if (mod.k != null) { const K = morphBody(m, 'kid').verts, F = morphBody(m, 'fat').verts, k = Math.max(-0.4, mod.k), g = Math.max(-0.35, mod.g); return { ...m, verts: m.verts.map((v, i) => v && v.map((x, a) => x + (K[i][a] - x) * k + (F[i][a] - x) * g)) }; }   // talla a medida
    const V0 = m.verts.filter(Boolean), y0 = Math.min(...V0.map(v => v[1])), y1 = Math.max(...V0.map(v => v[1])), H = y1 - y0 || 1, hip = y0 + H * 0.5, legH = y1 - hip;
    const verts = m.verts.map(v => { if (!v) return v; const d = y1 - v[1], t = (v[1] - y0) / H;
      if (mod === 'kid') { const dn = d <= legH ? d * 0.62 : legH * 0.62 + (d - legH) * 0.8; return [v[0] * 0.86, y1 - dn, v[2] * 0.86]; }
      if (mod === 'fat') { const k = t < 0.12 ? 1.2 : t < 0.55 ? 1.5 : 1.25, kz = t < 0.12 ? 1.15 : t < 0.25 ? 1.6 : t < 0.58 ? 2.3 : 1.25; return [v[0] * k, v[1] + (t < 0.55 ? H * 0.02 : 0), v[2] * kz]; }
      return v; });
    return { ...m, verts };
  }
  // cuerpos más redondos: subdivisión de Loop (cada triángulo en 4 y suavizado), con los vértices repetidos soldados para que no se abran grietas
  BRR.smoothBody = (...a) => smoothBody(...a);   // también para las carrocerías de los vehículos originales
  function smoothBody(m, levels = 1, kS = 1) {   // kS: cuánto se redondea (1: del todo; menos: conserva más la forma original)
    let P = [], idxOf = new Map(), F = [];
    const weld = v => { const k = v.map(x => Math.round(x * 100)).join(); let i = idxOf.get(k); if (i == null) { i = P.length; P.push(v.slice()); idxOf.set(k, i); } return i; };
    const extra = [];
    for (const f of m.faces) { if (f.tex || f.cond != null || f.sprite || f.idx.length < 3 || f.idx.some(i => !m.verts[i])) { extra.push(f); continue; } const q = f.idx.map(i => weld(m.verts[i])); for (let k = 1; k < q.length - 1; k++) if (q[0] !== q[k] && q[k] !== q[k + 1] && q[0] !== q[k + 1]) F.push({ ...f, idx: [q[0], q[k], q[k + 1]] }); }
    for (let L = 0; L < levels; L++) {
      const E = new Map(), ek = (a, b) => a < b ? a + '_' + b : b + '_' + a, nb = P.map(() => new Set()), bnd = new Set();
      for (const f of F) for (let k = 0; k < 3; k++) { const a = f.idx[k], b = f.idx[(k + 1) % 3], c = f.idx[(k + 2) % 3], key = ek(a, b); let e = E.get(key); if (!e) E.set(key, e = { a, b, opp: [] }); e.opp.push(c); nb[a].add(b); nb[b].add(a); }
      for (const e of E.values()) if (e.opp.length !== 2) { bnd.add(e.a); bnd.add(e.b); }
      const NP = P.map((v, i) => { if (bnd.has(i)) return v.slice(); const n = nb[i].size; if (n < 3) return v.slice(); const be = n > 3 ? 3 / (8 * n) : 3 / 16, o = v.map(x => x * (1 - n * be)); for (const j of nb[i]) for (let a = 0; a < 3; a++) o[a] += P[j][a] * be; return kS === 1 ? o : o.map((x, a) => v[a] + (x - v[a]) * kS); });
      const mid = new Map();
      for (const [key, e] of E) { const A = P[e.a], B = P[e.b]; let v; if (e.opp.length === 2) { const C = P[e.opp[0]], D = P[e.opp[1]]; v = [0, 1, 2].map(a => { const l = (A[a] + B[a]) / 2; return l + (0.375 * (A[a] + B[a]) + 0.125 * (C[a] + D[a]) - l) * kS; }); } else v = [0, 1, 2].map(a => (A[a] + B[a]) / 2); mid.set(key, NP.length); NP.push(v); }
      const NF = []; for (const f of F) { const [a, b, c] = f.idx, ab = mid.get(ek(a, b)), bc = mid.get(ek(b, c)), ca = mid.get(ek(c, a)); NF.push({ ...f, idx: [a, ab, ca] }, { ...f, idx: [ab, b, bc] }, { ...f, idx: [ca, bc, c] }, { ...f, idx: [ab, bc, ca] }); }
      P = NP; F = NF; }
    const base = P.length, verts = P.concat(m.verts), faces = F.concat(extra.map(f => ({ ...f, idx: f.idx.map(i => i + base) })));
    return { ...m, verts, faces };
  }
  const headScale = mod => mod && mod.k != null ? 1 + 0.08 * Math.max(0, mod.k) + 0.06 * Math.max(0, mod.g) : mod === 'kid' ? 1.08 : mod === 'fat' ? 1.06 : 1;
  const charOf = ci => ci && typeof ci === 'object' ? ci : CHARS[(ci | 0) % CHARS.length];
  const specOf = (head, body, sk, hat, gl, al, go) => { if (body === 2) { body = 0; al = -100; } if (body === 3) { body = 0; go = 100; }   /* los cuerpos sueltos de niño y grandullón de las versiones anteriores */
    const H = CHARS[(head | 0) % CHARS.length], o = { h: H.h, v: H.v, r: H.r, b: BODIES[(body | 0) % BODIES.length] }; if (sk != null && sk >= 0) o.sk = sk | 0; if (hat && accOf(hat)) o.hat = hat; if (gl && accOf(gl)) o.gl = gl; if (al) o.al = Math.max(-1, Math.min(1, al / 100)); if (go) o.go = Math.max(-1, Math.min(1, go / 100)); return o; };
  const modOf = c => c.al || c.go ? { k: -(c.al || 0), g: c.go || 0 } : undefined;
  // complementos (gorros, cascos y gafas): mallas de accessories_data.js colocadas sobre la cabeza, con un color por triángulo
  const accOf = id => (BRR.ACCESSORIES || []).find(a => a.id === id) || null, ACC_FIT = window.BRR_ACCFIT || {};
  const accMesh = id => { const A = accOf(id); if (!A) return null; if (A._m) return A._m; const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const v = new Int16Array(b(A.v)), f = new Uint16Array(b(A.f)), c = new Uint8Array(b(A.c)); return (A._m = { v, f, c, sc: A.sc }); };
  // pone el complemento sobre la cabeza (H: puntos de la cabeza ya colocados, en el mismo espacio que out); emit(a, b, c, rgb)
  const ACC_POS = window.BRR_ACCPOS || { hat: { s: 1.2, dy: 0.32, dz: 0 }, glasses: { s: 1.12, eye: 0.95, dz: 0.45 } };
  const ACC_ITEM = window.BRR_ACCITEM || { flatcap: { s: 1.05, dy: 0.18, dz: 0.08 }, flatcap2: { s: 1.05, dy: 0.18, dz: 0.08 }, racingcap: { s: 1.05, top: 0.12 }, vhelmet: { s: 1.1, top: 0.16 }, vhelmet2: { s: 1.1, top: 0.16 }, winter: { dy: 0.25 },
    miner: { dy: 0.28 }, propeller: { dy: 0.22 }, top: { s: 1.05, dy: 0.18 }, leprechaun: { dy: 0.2 }, wizard: { s: 1.1, dy: 0.2 }, viking: { dy: 0.3 }, pirate: { s: 1.2, dy: 0.22 }, crown: { s: 0.95, dy: 0.15 }, crown2: { s: 0.95, dy: 0.12 }, monk: { s: 1.0, dy: 0.15 },
    goggles: { s: 1.05 }, goggles2: { s: 1.05 } };
  const usedV = m => { const u = new Set(); for (const f of m.faces) if (f.els == null && (charPal ? !BRR.isKey(charPal, f.color) || f.tex : true)) for (const i of f.idx) u.add(i); return [...u].map(i => m.verts[i]).filter(Boolean); };   // solo los puntos que se pintan (había puntos sueltos más arriba)
  const skullTop = H => { const mn = Math.min(...H.map(g => g[1])), mx = Math.max(...H.map(g => g[1])), hh = mx - mn, hw = Math.max(...H.map(g => g[0])) - Math.min(...H.map(g => g[0]));
    for (let f = 0; f < 0.6; f += 0.02) { const yA = mx - hh * f, yB = yA - hh * 0.04, B = H.filter(g => g[1] <= yA && g[1] >= yB); if (B.length && Math.max(...B.map(g => g[0])) - Math.min(...B.map(g => g[0])) >= hw * 0.72) return yA; } return mx; };
  // con gorro, el pelo que sobresale por arriba del cráneo (crestas, moños) no se pinta: si no, atravesaba el gorro
  const hatHead = (c, head, xf) => { if (!c.hat) return head; const G = head.verts.map(v => v ? xf(v) : null), sk = skullTop(usedV(head).map(xf)); return { ...head, faces: head.faces.filter(f => !f.idx.every(i => G[i] && G[i][1] > sk - 0.02 * Math.abs(sk))) }; };
  function addAcc(mb, id, H) { const A = accOf(id), M = accMesh(id); if (!A || !M || !H.length || A.kind === 'glasses') return;   /* (gafas: quitadas)*/
    const mn = [0, 1, 2].map(a => Math.min(...H.map(g => g[a]))), mx = [0, 1, 2].map(a => Math.max(...H.map(g => g[a]))), hw = mx[0] - mn[0], hh = mx[1] - mn[1], hd = mx[2] - mn[2];
    const P = { ...ACC_POS[A.kind], ...(ACC_ITEM[id] || {}), ...(ACC_FIT[id] || {}) }, k = hw * (P.s || 1), fz = window.BRR_ACCZ != null ? window.BRR_ACCZ : -1;   // la cara mira hacia -z en el mundo del juego
    // lo alto del cráneo, sin el pelo: la primera franja (de arriba abajo) donde la cabeza ya es ancha (una cresta o un moño son estrechos)
    const sk = skullTop(H);
    const sh = sk - mn[1], cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2 + fz * hd * (P.dz || 0), y0 = P.eye != null ? mn[1] + hw * P.eye - (A.h || 0) * k / 2 : P.top != null ? sk + sh * P.top - (A.h || 0) * k : sk - sh * (P.dy || 0);   // «top»: se coloca por arriba (cascos con correas o con orejeras que cuelgan)
    const g = mb.group('COLOR'), V = i => [cx + fz * M.v[i * 3] / M.sc * k, y0 + M.v[i * 3 + 1] / M.sc * k, cz + fz * M.v[i * 3 + 2] / M.sc * k];
    for (let t = 0; t < M.f.length / 3; t++) { const a = V(M.f[t * 3]), b = V(M.f[t * 3 + 1]), c = V(M.f[t * 3 + 2]), rgb = [M.c[t * 3] / 255, M.c[t * 3 + 1] / 255, M.c[t * 3 + 2] / 255];
      const e = V3s(b, a), h = V3s(c, a), n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], l = Math.hypot(...n) || 1;
      [a, b, c, a, c, b].forEach((q, i) => { g.pos.push(...q); g.lay.push(0); g.col.push(...rgb); if (g.nrm) g.nrm.push(...n.map(v => (i < 3 ? v : -v) / l)); }); } }   // (por las dos caras)
  const V3s = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const addAccs = (mb, c, H) => { if (c.hat) addAcc(mb, c.hat, H); if (c.gl) addAcc(mb, c.gl, H); };
  // tonos de piel (cara, brazos y manos): cambia las dos gamas de piel de la paleta de los pilotos (240-245 clara, 10-15 oscura)
  const SKINS = [[250, 192, 140], [228, 150, 88], [176, 106, 56], [108, 62, 32]], SKIN_N = ['Clara', 'Media', 'Morena', 'Oscura'];
  const skinPal = (P, sk) => { if (sk == null || !SKINS[sk]) return P; const o = Uint8Array.from(P), b = SKINS[sk], f = [1, 0.94, 0.89, 0.84, 0.79, 0.7];
    for (let k = 0; k < 6; k++) for (const i of [240 + k, 10 + k]) for (let c = 0; c < 3; c++) o[i * 3 + c] = Math.min(255, b[c] * f[k]) | 0; return o; };
  const mySkin = () => opt.skin != null && opt.skin >= 0 ? opt.skin : -1;
  const myHead = () => opt.head != null ? opt.head : (opt.char || 0), myBody = () => opt.body != null ? opt.body : Math.max(0, BODIES.indexOf(CHARS[(opt.char || 0) % 6].b));
  const myHat = () => opt.hat || '', myGl = () => '';   /* (las gafas se quitaron: solo gorros) */
  const mySpec = () => specOf(myHead(), myBody(), mySkin(), myHat(), myGl(), opt.alto, opt.gordo);
  const specFrom = e => e.head != null || e.body != null ? specOf(e.head != null ? e.head : e.char || 0, e.body != null ? e.body : BODIES.indexOf(CHARS[(e.char || 0) % 6].b), e.skin, e.hat, e.gl, e.al, e.go) : null;
  let charArc = null, charPal = null; const charCache = new Map();
  // el color del equipo en los pilotos es la gama 32 + 16·equipo de su paleta: con color propio se cambia esa gama
  const charPalFor = (team, paint) => { if (!paint) return charPal; const P = BRR.paintPal(charPal, [], paint, 32 + 16 * team); for (let i = 32 + 16 * team; i < 48 + 16 * team; i++) if (BRR.isKey(P, i)) P[i * 3 + 1] = 12; return P; };   /* un color propio morado/rosa podía caer en el magenta «de recorte» y esa parte (la parte de arriba del casco) no se pintaba */
  // pilotos con modelo propio (personajes.js); con «Personajes: Originales» salen los del juego de 1995
  const nuevos = () => !!BRR.persona && opt.pers !== 'original';
  const EQ_RGB = [[200, 22, 18], [30, 140, 48], [232, 184, 14], [28, 72, 200], [232, 104, 12], [120, 44, 180]];
  const persOf = (c, team, paint, dirty, q) => ({ h: c.h, rubio: c.h === 'HEAD5' && !!c.r, clara: c.h === 'HEAD4' && !!c.r, sk: c.sk != null ? SKINS[c.sk] : null, eq: (paint || EQ_RGB[(team + 5) % 6]).map(v => v / 255), gorro: c.hat, sucio: !!dirty, q });
  async function charMesh(ci, color, dirty, headOnly, paint) {
    const key = [JSON.stringify(ci), color, dirty, headOnly, paint || '', nuevos()].join(); if (charCache.has(key)) return charCache.get(key);
    if (!charArc) { charArc = await files.archive('CHARSCN.SCN'); charPal = BRR.pal6(charArc.get('DRIVER.RAW').subarray(0, 768)); }
    if (nuevos()) { const c = charOf(ci), mb = new BRR.MeshBuilder(null), { H } = BRR.persona(mb, persOf(c, color, paint, dirty, 1), headOnly ? null : BRR.personaPie(BRR.personaTalla(c.b === 'WOMAN', c.al, c.go))), P = mb.group('COLOR').pos; addAccs(mb, c, H);
      if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]); let a = 1e9, b = -1e9, w = 0; for (let i = 0; i < P.length; i += 3) { a = Math.min(a, P[i + 1]); b = Math.max(b, P[i + 1]); w = Math.max(w, Math.abs(P[i]), headOnly ? Math.abs(P[i + 2]) - 0.02 : 0); }
      const out = { up: R.upload(mb), size: headOnly ? Math.max(b - a, w * 2) * 0.7 : Math.max(1.66, b - a) * 1.03, cy: headOnly ? (a + b) / 2 : Math.max(1.6, b - a) / 2 }; charCache.set(key, out); return out; }
    const c = charOf(ci), A = charArc, mb = new BRR.MeshBuilder(skinPal(charPalFor(color, paint), c.sk)), tm = n => A.get(n + '.TM');
    const head = headModel(A, c, color), bf = c.b, mod = modOf(c), hs = headScale(mod) * (c.h === 'MXHELMET' ? 0.78 : 1);
    let top = 0;
    if (!headOnly) { const body = smoothBody(morphBody(BRR.parse3DW(A.get(bf + (dirty ? 'B' : '') + color + '.3DW')), mod)); top = Math.min(...body.verts.filter(Boolean).map(v => v[1])); mb.addModel(body, v => BRR.toGL(v[0], v[1], v[2]), tm); }
    const hb = Math.max(...head.verts.filter(Boolean).map(v => v[1]));
    { const xf = v => BRR.toGL(v[0] * hs, (v[1] - hb) * hs + top + 1, v[2] * hs); mb.addModel(hatHead(c, head, xf), xf, tm); }
    const g0 = mb.group('COLOR').pos.length; addAccs(mb, c, usedV(head).map(v => BRR.toGL(v[0] * hs, (v[1] - hb) * hs + top + 1, v[2] * hs))); const AP = mb.group('COLOR').pos.slice(g0);
    if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]);
    let hsz = head.radius * 1.2 * BRR.S, hcy = 0;
    if (headOnly) { const G = head.verts.filter(Boolean).map(v => BRR.toGL(v[0] * hs, (v[1] - hb) * hs + top + 1, v[2] * hs)), ys = G.map(g => g[1]), xs = G.map(g => g[0]), zs = G.map(g => g[2]);   // encuadre por el contorno real de la cabeza (las de mujer salían pequeñas)
      for (let i = 0; i < AP.length; i += 9) ys.push(AP[i + 1]); hcy = (Math.max(...ys) + Math.min(...ys)) / 2;   /* (con el gorro dentro) */ hsz = Math.max(Math.max(...ys) - Math.min(...ys), Math.max(...xs) - Math.min(...xs)) * 0.7; }   // por la altura de la cara, no por la coleta o la melena
    const out = { up: R.upload(mb), size: headOnly ? hsz : (Math.max(56, Math.abs(top)) + 18) * BRR.S, cy: headOnly ? hcy : (Math.max(56, Math.abs(top)) + 14) * 0.5 * BRR.S };
    charCache.set(key, out); return out;
  }
  // cabeza del piloto elegido para llevarla en el coche (en el sitio "head" del vehículo), a tamaño real (~30 cm)
  const driverCache = new Map();
  // postura del piloto según el vehículo (null: vehículo cerrado, no se le ve; ahorra subir a la gráfica una figura que no se dibuja)
  // dónde va cada cosa en los vehículos en los que se ve al piloto entero (metros, en el sitio del vehículo; medido sobre su malla): asiento [alto, fondo], puño o volante [lado, alto, fondo] y suelo del estribo o pedal
  const RIDER = window.BRR_RIDER || {
    AVISPA: { seat: [-0.05, 0.2], grip: [0.29, 0.2, -0.21], foot: [0.12, -0.46, -0.06], lean: 0.1, knee: 0.25 },
    DIRTBIKE: { seat: [0.1, 0.12], grip: [0.28, 0.3, -0.24], foot: [0.15, -0.45, 0.14], lean: 0.35, knee: 0.35, elbow: 0.9, toe: -0.1 },
    SNOWBIKE: { seat: [0.13, 0.4], grip: [0.35, 0.4, 0.06], foot: [0.28, -0.07, -0.02], lean: 0.22, knee: 0.35 },
    PLOUGH: { seat: [0.27, 0.4], grip: [0.143, 0.56, -0.03], foot: [0.13, 0.03, -0.17], lean: 0, knee: 0.15, toe: 0.35 },
    INFLATE: { seat: [0.235, 0.72], x: -0.68, manos: [[-0.43, 0.43, 1.09], [-0.5, 0.3, 0.42]], pies: [[-0.2, -0.05, 0.86], [-0.22, -0.05, 0.52]], lean: 0.08, knee: 0.1 },   /* sentado en el flotador, con la caña del motor en una mano y la otra en la rodilla */
    JETSKI: { seat: [0.4, 0.17], grip: [0.27, 0.6, -0.26], foot: [0.32, 0.13, 0.1], lean: 0.2, knee: 0.45 },
    QUAD: { seat: [0.07, 0.12], grip: [0.23, 0.23, -0.24], foot: [0.21, -0.26, -0.04], lean: 0.2, knee: 0.45, elbow: 0.7 },
    HOVERBIKE: { seat: [0.5, 0.38], grip: [0.23, 0.6, 0.02], foot: [0.21, 0.2, 0.42], lean: 0.5, knee: 0.4, toe: -0.35 },
    KART: { seat: [-0.585, 0.19], grip: [0.118, -0.345, -0.18], foot: [0.12, -0.56, -0.62], lean: -0.2, knee: 0.25, elbow: 0.7, toe: 0.7 },
    F1: { seat: [-0.555, 0.02], grip: [0.12, -0.2, -0.56], foot: [0.09, -0.4, -1.0], lean: -0.25, knee: 0.15, elbow: 0.5, toe: 0.7 },
    MOWER: { seat: [0.71, 0.82], grip: [0.14, 1.0, 0.33], foot: [0.24, 0.38, 0.46], lean: 0, knee: 0.35 } };
  const riderT = def => { const T = def && RIDER[def.name]; if (!T || !def.esc) return T; const s = def.esc([0, T.seat[0], T.seat[1]]); return { ...T, seat: [s[1], s[2]], grip: def.esc(T.grip), foot: def.esc(T.foot) }; };   // (vehículos a escala)
  // articulaciones de los dos cuerpos del juego (hombro, codo, puño, cadera, rodilla y tobillo), en las unidades del modelo y contando la altura desde arriba
  const JOINTS = { BLOKE: [[11, 3, -2], [14.5, 15, -4.5], [13.5, 32, -3], [5, 26, -0.5], [8, 41, 0], [8.5, 53, -1.5]], WOMAN: [[8, 3, -1.5], [16.5, 12, -4.5], [7, 24.5, 0], [5, 30, -1], [8.3, 48, 0], [11.5, 64, -1]] };
  function pilotoNuevo(c, team, paint, def) {
    const C = BRR.personaTalla(c.b === 'WOMAN', c.al, c.go), T = riderT(def), mb = new BRR.MeshBuilder(null); let J;
    if (T) { const hp = def.headPos, rk = def.riderK || 1, hy = def.headYaw || 0, ch = Math.cos(hy), sh = Math.sin(hy), loc = q => { const d = q.map((v, a) => (v - hp[a]) / rk); return hy ? [d[0] * ch - d[2] * sh, d[1], d[0] * sh + d[2] * ch] : d; }, grip = s => T.manos ? loc(T.manos[s > 0 ? 0 : 1]) : loc([T.grip[0] * s, T.grip[1], T.grip[2]]), cad = loc([T.x || 0, T.seat[0], T.seat[1]]); cad[1] += 0.085; let inc = T.lean || 0;
      const lejos = i => { const y = C.sy - C.cy, S = [C.sx, cad[1] + y * Math.cos(i), cad[2] - y * Math.sin(i)], g = grip(1); return Math.hypot(S[0] - g[0], S[1] - g[1], S[2] - g[2]) > (C.b1 + C.b2) * 0.96; }; while (inc < 0.95 && lejos(inc)) inc += 0.03;   // si no llega con los brazos, se echa hacia delante
      const vol = /KART|F1|MOWER|PLOUGH/.test(def.name), toe = T.toe || 0;
      J = BRR.personaJ(C, { cadera: cad, inc, mano: s => grip(s), polo: s => [s * (T.elbow || 0.45), -1, 0.35], eje: vol ? s => [-s * 0.25, 0.9, 0.35] : s => [-s, 0.05, -0.12], pie: s => { const f = T.pies ? loc(T.pies[s > 0 ? 0 : 1]) : loc([T.foot[0] * s, T.foot[1], T.foot[2]]); f[1] += 0.074 * Math.cos(toe); f[2] += 0.074 * Math.sin(toe); return f; }, rod: s => [s * (T.knee || 0.3), 0.55, -1], punta: s => [s * 0.08, Math.sin(toe), -Math.cos(toe)], arriba: [0, Math.cos(toe), Math.sin(toe)] });
      for (const L of J.lados) L.palma = vol ? [-L.s, 0, 0.2] : [0, -1, 0.2];
    } else { const cad = [0, -0.2 - (C.ny - C.cy), 0.02], V = def && def.vol, cw = V && V.c.map((v, a) => (v - def.headPos[a]) / (def.riderK || 1)), mano = V ? s => [cw[0] + s * V.r * 0.95, cw[1] + 0.02, cw[2] + 0.012] : s => [s * 0.13, cad[1] + (C.sy - C.cy) - 0.13, -0.43 * (1 - 0.25 * C.nin)];
      let inc = 0; if (V) { const y = C.sy - C.cy; while (inc < 0.32 && Math.hypot(C.sx - Math.abs(mano(1)[0]), cad[1] + y * Math.cos(inc) - mano(1)[1], cad[2] - y * Math.sin(inc) - mano(1)[2]) > (C.b1 + C.b2) * 0.97) inc += 0.03; }   // con las manos en el volante del coche
      // sentado al volante, con las piernas estiradas hacia delante
      J = BRR.personaJ(C, { cadera: cad, inc, mano, polo: s => [s * 0.6, -1, 0.2], eje: s => [-s * 0.25, 0.9, 0.35], pie: s => [s * 0.1, cad[1] - 0.05, cad[2] - (C.m1 + C.m2) * 0.93], rod: s => [s * 0.15, 1, 0], punta: s => [s * 0.1, 0.75, -0.65], arriba: [0, 0.65, 0.75] }); for (const L of J.lados) L.palma = [-L.s, 0, 0.2]; }
    const { H } = BRR.persona(mb, persOf(c, team, paint, false, 0.55), J); addAccs(mb, c, H); return R.upload(mb);
  }
  async function driverHead(ci, team, paint, def) {
    if (def && !def.headPos) return null; const pose = (def && RIDER[def.name] && (nuevos() || !RIDER[def.name].manos)) ? 'ik:' + def.name : def && def.vol && nuevos() ? 'sit:' + def.name : 'sit';
    const key = JSON.stringify(ci) + '_' + team + '_' + (paint || '') + '_' + pose + '_' + nuevos(); if (driverCache.has(key)) return driverCache.get(key);
    let out = null;
    if (nuevos()) { try { out = pilotoNuevo(charOf(ci), team, paint, def); } catch (e) { console.warn('piloto', e); } driverCache.set(key, out); return out; }
    try {
      if (!charArc) { charArc = await files.archive('CHARSCN.SCN'); charPal = BRR.pal6(charArc.get('DRIVER.RAW').subarray(0, 768)); }
      const c = charOf(ci), A = charArc, head = headModel(A, c, team), bf = c.b, mod = modOf(c), HK = c.h === 'MXHELMET' ? 0.78 : 1, hs = headScale(mod) * HK, raw = BRR.parse3DW(A.get(bf + team + '.3DW')), JN = pose.startsWith('sit') ? null : JOINTS[bf] || JOINTS.BLOKE, rTop = Math.min(...raw.verts.filter(Boolean).map(v => v[1]));
      if (JN) raw.verts = raw.verts.concat(JN.map(q => [q[0], rTop + q[1], q[2]]));   // (las articulaciones se deforman con el cuerpo: niño, grande)
      const body = smoothBody(morphBody(raw, mod)), body0 = mod && JN ? smoothBody(raw) : body;   // body0: el cuerpo sin deformar, para saber qué es brazo y qué es pierna
      // como en el menú: la cabeza encima del cuerpo; en el coche solo se ve de cintura para arriba
      const top = Math.min(...body.verts.filter(Boolean).map(v => v[1])), hb = Math.max(...head.verts.filter(Boolean).map(v => v[1]));
      const hxf = v => BRR.toGL(v[0] * hs, (v[1] - hb) * hs + top + 1, v[2] * hs), bxf = v => BRR.toGL(v[0], v[1], v[2]);
      const H = head.verts.filter(Boolean).map(hxf), B = body.verts.filter(Boolean).map(bxf);
      const hmn = [0, 1, 2].map(a => Math.min(...H.map(g => g[a]))), hmx = [0, 1, 2].map(a => Math.max(...H.map(g => g[a])));
      const bmn = Math.min(...B.map(g => g[1])), bmx = Math.max(...B.map(g => g[1])), waist = bmn + (bmx - bmn) * 0.5;
      const k = 0.3 * HK / Math.max(1e-3, hmx[1] - hmn[1]),   /* (el casco de motocross, más pequeño: el cuerpo no cambia) */ cx = (hmn[0] + hmx[0]) / 2, cz = (hmn[2] + hmx[2]) / 2;
      const place = g => [(g[0] - cx) * k, (g[1] - hmn[1]) * k - 0.2, (g[2] - cz) * k];
      // sentado: las piernas se doblan en la cadera (muslos hacia delante) y las espinillas siguen estiradas hacia delante, como en un kart, en vez de ir de pie atravesando el coche
      const oy = body.verts.filter(Boolean).map(v => v[1]), y0 = Math.min(...oy), y1 = Math.max(...oy), hip = y0 + (y1 - y0) * 0.52, L = y1 - hip;
      // brazos al volante: los brazos (lo que sobresale a los lados por debajo del hombro) giran en el hombro hacia delante y un poco hacia dentro
      const xm = Math.max(...body.verts.filter(Boolean).map(v => Math.abs(v[0]))), ax = xm * 0.6, sy = y0 + (hip - y0) * 0.17, AL = Math.max(1, hip - sy), th = 0.97, cT = Math.cos(th), sT = Math.sin(th);
      const mkArm = (th, inw) => { const cT = Math.cos(th), sT = Math.sin(th); return v => { if (!v || v[1] <= sy || v[1] >= hip + AL * 0.42 || Math.abs(v[0]) < (v[1] > sy + AL * 0.45 ? xm * 0.53 : ax)) return v;   /* bajo la axila, todo el brazo hasta la mano (antes la cara de dentro del antebrazo y el final de la mano se quedaban pegados al cuerpo y se estiraban) */ const sx = Math.sign(v[0]), rx = v[0] - sx * ax, ry = v[1] - sy, rz = v[2], t = Math.min(1, ry / AL);
        return [sx * ax + rx * 0.8 - sx * xm * inw * t, sy + ry * cT - rz * sT, ry * sT + rz * cT]; }; };
      const arm = mkArm(th, 0.32);
      const torso = { ...body, verts: body.verts.map(v => { v = arm(v); if (!v || v[1] <= hip) return v; const d = v[1] - hip; return d <= L * 0.5 ? [v[0], hip + d * 0.12, v[2] + d] : [v[0], hip + L * 0.06 + (d - L * 0.5) * 0.18, v[2] + d]; }) };
      const pal = skinPal(charPalFor(team, paint), c.sk), tm = n => A.get(n + '.TM'), mk = t => { const mb = new BRR.MeshBuilder(pal); mb.addModel(t, v => place(bxf(v)), tm); mb.addModel(hatHead(c, head, v => place(hxf(v))), v => place(hxf(v)), tm); addAccs(mb, c, usedV(head).map(v => place(hxf(v)))); return R.upload(mb); };
      if (!JN) out = mk(torso); else {
        // postura con articulaciones: la cadera va al asiento, las manos a los puños y los pies a los estribos; codos y rodillas salen de lo que miden sus brazos y piernas (vale para cualquier personaje)
        const T = riderT(def), hp = def.headPos, rk = def.riderK || 1, loc = q => q.map((v, a) => (v - hp[a]) / rk), P0 = v => place(bxf(v)), V0 = body.verts, U0 = body0.verts.length === V0.length ? body0.verts : V0, J = V0.slice(-6), I = U0.slice(-6), u = Math.abs(P0([0, 1, 0])[1] - P0([0, 0, 0])[1]);
        const add = (a, b, f = 1) => a.map((v, i) => v + b[i] * f), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
        const rx = (q, a) => [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a), q[1] * Math.sin(a) + q[2] * Math.cos(a)];
        const turn = (A, B) => { const a = unit(A), b = unit(B), w = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(-0.999, c)); return q => { const wq = cross(w, q), ww = cross(w, wq); return [0, 1, 2].map(i => q[i] + wq[i] + ww[i] * k); }; };   // giro más corto que lleva A a B
        const bend = (A, C, l1, l2, pole) => { const d0 = sub(C, A), d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.99, len(d0))), n = unit(d0), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = unit(sub(pole, n.map(v => v * dot(pole, n)))); return [add(add(A, n, a), p, h), add(A, n, d)]; };   // codo o rodilla
        const Jp = sd => J.map(q => P0([q[0] * sd, q[1], q[2]])), hip0 = P0([0, J[3][1], J[3][2]]), seat = loc([0, T.seat[0], T.seat[1]]), hipT = add(seat, [0, u * 5, 0]), mv = sub(hipT, hip0);
        let lean = T.lean || 0; const arms = [1, -1].map(Jp), l1 = len(sub(arms[0][1], arms[0][0])), l2 = len(sub(arms[0][2], arms[0][1])), shoulder = (q, l) => add(rx(sub(q, hip0), -l), hipT);
        while (lean < 0.95 && len(sub(loc(T.grip), shoulder(arms[0][0], lean))) > (l1 + l2) * 0.96) lean += 0.03;   // si no llega con los brazos, se echa hacia delante
        const L = [1, -1].map((sd, k) => { const q = arms[k], S = shoulder(q[0], lean), g = loc([T.grip[0] * sd, T.grip[1], T.grip[2]]), [E, W] = bend(S, g, l1, l2, [sd * (T.elbow || 0.45), -1, 0.35]), H = add(q[3], mv), f = add(loc([T.foot[0] * sd, T.foot[1], T.foot[2]]), [0, Math.abs(P0([0, y1, 0])[1] - q[5][1]), 0]), [K, F] = bend(H, f, len(sub(q[4], q[3])), len(sub(q[5], q[4])), [sd * (T.knee || 0.3), 0.55, -1]);
          return { q, S, E, W, H, K, F, a1: turn(sub(q[1], q[0]), sub(E, S)), a2: turn(sub(q[2], q[1]), sub(W, E)), t1: turn(sub(q[4], q[3]), sub(K, H)), t2: turn(sub(q[5], q[4]), sub(F, K)) }; });
        // qué vértices son del brazo: los que se alcanzan por la malla desde el codo sin pasar por el tronco (en el cuerpo de mujer las manos van apoyadas en la cadera)
        const nb = V0.map(() => []), hA = I[0][1]; for (const f of body.faces) if (f.idx) for (let k = 0; k < f.idx.length; k++) { const a = f.idx[k], b = f.idx[(k + 1) % f.idx.length]; nb[a].push(b); nb[b].push(a); }
        const xB = bf === 'WOMAN' ? 7.35 : 8.3, isArm = new Uint8Array(V0.length), wall = v => v[1] < hA + (I[1][1] - hA) * 0.9 && Math.abs(v[0]) < xB, st = []; const WM = bf === 'WOMAN'; U0.forEach((v, i) => { if (v && nb[i].length && (WM ? v[0] : Math.abs(v[0])) > I[1][0] * 0.88 && Math.abs(v[1] - I[1][1]) < 5) { isArm[i] = 1; st.push(i); } });
        while (st.length) { const i = st.pop(); for (const j of nb[i]) if (!isArm[j] && U0[j] && (WM || !wall(U0[j]))) { isArm[j] = 1; st.push(j); } }
        if (WM) { const RA = U0.filter((v, i) => isArm[i]); U0.forEach((v, i) => { if (v && nb[i].length && v[0] < 0 && RA.some(r => (r[0] + v[0]) ** 2 + (r[1] - v[1]) ** 2 + (r[2] - v[2]) ** 2 < (v[0] < -8.5 && v[1] > hA + 2 && v[1] < hA + 17 ? 12 : 2.5))) isArm[i] = 1; }); }   // la mano izquierda está soldada a la cadera: ese brazo se reconoce por ser el reflejo del derecho
        const arms0 = i => isArm[i], cl = new Map(), clone = i => { if (!cl.has(i)) { cl.set(i, V0.length); V0.push(V0[i]); if (U0 !== V0) U0.push(U0[i]); } return cl.get(i); }, skin = f => { const q = f.color * 3; return f.color >= 240 && f.color < 246 || f.color >= 10 && f.color < 16 || !f.tex && Math.min(pal[q], pal[q + 1], pal[q + 2]) > 90; };   // piel o puño blanco
        const pants = (body.faces.find(f => f.idx && !f.tex && f.idx.every(i => U0[i] && U0[i][1] > I[3][1] + 4 && U0[i][1] < I[4][1])) || {}).color;
        const faces = body.faces.map(f => { if (!WM || !f.idx || f.idx.some(i => !U0[i] || U0[i][1] < hA + 14)) return f; const n = f.idx.filter(arms0).length; if (n === f.idx.length || !n && !(skin(f) && f.idx.every(i => U0[i][1] < hA + 26))) return f; return { ...f, color: skin(f) ? pants : f.color, idx: f.idx.map(i => isArm[i] ? clone(i) : i) }; });   // donde la mano tocaba la cadera: esas caras se quedan en el pantalón
        if (WM && pants != null) { const b = V0.length, cy = I[3][1] - 3, Q = [[6.1, cy, -1], [-6.1, cy, -1], [0, cy - 5, -1], [0, cy + 5, -1], [0, cy, 1.8], [0, cy, -3.8]]; for (const q of Q) { V0.push(q); if (U0 !== V0) U0.push(q); } for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) faces.push({ idx: [b + x, b + y, b + z], color: pants, two: true }); }   // relleno por dentro: a la malla le falta un trocito debajo de la mano derecha
        const kn = I[4][1], an = I[5][1], hy = I[3][1], torsoX = (v, q) => add(rx(sub(q, hip0), -lean * sm((hy + 1 - v[1]) / 11)), hipT), foot = q => rx(q, T.toe || 0);
        const NV = V0.map((v0, i) => { if (!v0) return v0; const v = U0[i] || v0, p = P0(v0), t = torsoX(v, p);
          if (isArm[i]) { const l = L[v[0] >= 0 ? 0 : 1], q = l.q, a = add(l.a1(sub(p, q[0])), l.S), b = add(l.a2(sub(p, q[1])), l.E), al = [0, 1, 2].reduce((s, k) => s + (I[2][k] - I[1][k]) * ((k ? v[k] : Math.abs(v[0])) - I[1][k]), 0) / Math.max(1, len(sub(I[2], I[1]))), w = sm((al + 1.8) / 3.6);
            return mix(t, mix(a, b, w), v[1] < hA + 8 ? sm((Math.abs(v[0]) - xB) / 2.2) : 1); }
          const leg = l => { const q = l.q, a = add(l.t1(sub(p, q[3])), l.H), b = add(l.t2(sub(p, q[4])), l.K), c = add(foot(sub(p, q[5])), l.F); return mix(mix(a, b, sm((v[1] - kn + 2.2) / 4.4)), c, sm((v[1] - an + 1.5) / 2.5)); }, wl = sm((v[1] - hy + 2) / 6);
          return wl <= 0 ? t : mix(t, mix(leg(L[1]), leg(L[0]), sm((v[0] + 1.2) / 2.4)), wl); });
        const n0 = P0([0, top, 0]), n1 = add(rx(sub(n0, hip0), -lean), hipT), hl = -lean * 0.25, hf = v => add(rx(sub(place(hxf(v)), n0), hl), n1), id = v => v;
        const mb = new BRR.MeshBuilder(pal); mb.addModel({ ...body, faces, verts: NV }, id, tm); mb.addModel(hatHead(c, head, hf), hf, tm); addAccs(mb, c, usedV(head).map(hf)); out = R.upload(mb); }
    } catch (e) { console.warn('piloto', e); }
    driverCache.set(key, out); return out;
  }
  async function makeHeads() {
    front.heads = {}; if (!files.has('CHARSCN.SCN')) return;
    for (let t = 1; t <= 6; t++) { const m = await charMesh(t - 1, t, false, true); front.heads[t] = R.thumb(m.up, { size: 128, yaw: Math.PI + 0.4, pitch: -0.12, dist: m.size * 3.4, target: [0, m.cy || 0, 0] }); }
  }
  const headImg = (team, sz = 22) => front && front.heads && front.heads[team] ? `<img src="${front.heads[team]}" style="width:${sz}px;height:${sz}px;vertical-align:middle;margin-right:6px;background:${TEAM[team].c}33;border-radius:50%">` : `<span class="dot" style="background:${TEAM[team].c}"></span>`;
  // piloto de cuerpo entero con el nombre del equipo (el equipo y el color se eligen en Piloto y escudería)
  async function showTeamHead() { const t = opt.team || 1; $('m_team').value = t; $('t_team').value = t; const tok = showTeamHead.tok = (showTeamHead.tok || 0) + 1;
    const nm = '<b style="color:' + (opt.paint || TEAM[t].c) + '">' + (myTeamName() ? esc(myTeamName()) : 'Equipo ' + TEAM[t].n) + '</b>';
    let body = null; try { if (front && files.has('CHARSCN.SCN')) body = await charURL(mySpec(), t); } catch (e) { }
    if (tok !== showTeamHead.tok) return;
    $('d_head').innerHTML = (body ? `<img src="${body}" alt="" style="height:96px;width:auto">` : headImg(t, 54)) + nm; }
  $('m_team').addEventListener('change', showTeamHead); $('m_team').addEventListener('change', qvLoad); $('m_veh').addEventListener('change', qvLoad); $('m_veh').addEventListener('change', () => { if (qmode === 'tt' && isGPLevel($('m_level').value)) { drawLB(); showTTBest(); } });   /* GP y F1 comparten circuito: cada uno con sus tiempos */
  // ---------- menú original (pantallas .SCN del juego) ----------
  let orig = null, fromOrig = false;
  async function startOrigMenu() {
    if (!files.has('ALWAYS.WAP') || !files.has('TOURN.WAP') || !BRR.OrigMenu) return;
    if (orig) { if (opt.menu !== 'moderno') { orig.open(); } return; }
    const vehCache = new Map();
    orig = new BRR.OrigMenu(files, {
      front: () => front, level: () => opt.level, team: opt.team, diff: opt.diff, rivals: opt.rivals, audio,
      teamName: t => TEAM[t].n, vehName: v => VEH_NAMES[v] || v,
      narrate: t => { if (audio && audio.ctx && t.intro) audio.narrate(t.intro); },
      vol: () => ({ vmusic: opt.vmusic, vsfx: opt.vsfx, vvoice: opt.vvoice }),
      setVol: v => { Object.assign(opt, v); applyVol(); save(); for (const k of ['vsfx', 'vmusic', 'vvoice']) $('o_' + k).value = opt[k]; },
      options: () => { $('optpanel').hidden = false; },
      modern: () => { opt.menu = 'moderno'; save(); orig.close(); show('menu'); state = 'menu'; renderTourn(); go('home'); },
      charThumb: async (ci, color, dirty, paint, ho) => { const m = await charMesh(ci, color, dirty, !!ho, paint), cv = document.createElement('canvas');
        return { frame: (a, pt = -0.12) => R.thumb(m.up, { size: 192, yaw: Math.PI + a, pitch: pt, dist: m.size * 3.1, target: [0, m.cy, 0], canvas: cv }) }; },
      tournNext: () => { const T = tget() || tnew(); if (T.over) return null; return front.tracks.find(x => x.id === front.series[T.series].use[T.idx]); },
      carThumb: async (veh, team, level, paint, gar) => {
        gar = BRR.garLimpia(veh, gar);
        const key = veh + team + level + (paint || '') + (gar ? JSON.stringify(gar) : ''); let up = vehCache.get(key);
        if (!up) {
          const A = await files.archive(String(level).split('~')[0] + '.LEV'), colk = [...A.keys()].find(k => k.endsWith('.COL'));
          const fake = { pal: BRR.pal6((colk && !/^RIG/i.test(String(level)) ? A.get(colk) : (await files.archive('ALWAYS.WAP')).get('DEFAULT.COL')).subarray(0, 768)), find: n => A.get(n) || null };
          const d = await BRR.loadVehicle(files, veh, fake, team, { paint: hexRGB(paint), glass: gar ? garGlass(gar) : null, gar: gar || null });
          const rw = gar ? rimWheels(d, { ...gar, paint }) : null;   // garaje: llantas
          if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]);
          // carrocería + ruedas (en su sitio, apoyadas) + piezas decorativas (hélices, orugas, timones)
          const parts = d.wheels.map((w, i) => d.wheelMeshes[i] ? { b: (rw && rw[i]) || R.upload(d.wheelMeshes[i]), W: BRR.M4.fromRT((a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]])(gar && gar.camber > 0 ? Math.sign(w.c[0]) * Math.min(12, gar.camber) * Math.PI / 180 : 0).map(r => r.map(v => v * (d.wheelK || 1))), [w.dx != null ? w.dx : w.c[0], (w.dy ?? (w.dk1 ? w.dy0 + (w.c[1] - w.dy0) * w.dk1 : w.c[1])) + (gar && gar.low > 0 ? Math.min(0.1, gar.low / 100) : 0), w.dz ?? w.c[2]]) } : null).filter(Boolean);
          for (const x of d.decoParts) parts.push({ b: R.upload(x.mesh), W: BRR.M4.fromRT(x.R, x.p) });
          // tamaño y centro: lo que ocupa el modelo entero (carrocería, ruedas y piezas sueltas), para que salga entero y centrado en cualquier miniatura
          const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], caja = (mb, o) => { for (const g of mb.groups.values()) for (let i = 0; i < g.pos.length; i++) { const k = i % 3, v = g.pos[i] + o[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } };
          caja(d.mesh, [0, 0, 0]); d.wheels.forEach((w, i) => { if (d.wheelMeshes[i]) caja(d.wheelMeshes[i], [w.dx ?? w.c[0], w.dy ?? w.c[1], w.dz ?? w.c[2]]); }); for (const x of d.decoParts) caja(x.mesh, x.p);
          const cen = [0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], ext = Math.max(-lo[0], hi[0], (hi[2] - lo[2]) / 2, (hi[1] - lo[1]) / 2 * 1.55, Math.hypot(hi[0] - lo[0], hi[2] - lo[2], (hi[1] - lo[1]) * 1.3) * .44);
          up = { body: R.upload(d.mesh), parts, len: ext * 2, cen, suelo: lo[1], bz: d.box.c[2], bw: d.box.h[0], bl: d.box.h[2] };
          vehCache.set(key, up);
        }
        const cv = document.createElement('canvas');
        return { frame: (a, px = 192) => { const all = [...up.body]; R.thumb(all, { size: px, yaw: a, pitch: px > 192 ? -0.26 : -0.32, dist: up.len * 2.1, target: up.cen, canvas: cv, parts: up.parts }); return cv; },
          // neón en el suelo, con la misma forma y la misma vista que el coche: g, dibujo; x, y, sz: dónde está la imagen del coche
          neon: (a, g, x, y, sz, col, k) => { const P = -0.26, D = up.len * 2.1, T = up.cen, e = [Math.sin(a) * Math.cos(P) * D, -Math.sin(P) * D, Math.cos(a) * Math.cos(P) * D], f = V.norm(V.mul(e, -1)), rt = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(rt, f), F = 1 / Math.tan(.25);
            const pr = (X, Z) => { const q = [X - e[0], up.suelo - T[1] - e[1], Z + up.bz - T[2] - e[2]], w = V.dot(q, f); return [x + sz * (.5 + V.dot(q, rt) / w * F / 2), y + sz * (.5 - V.dot(q, u) / w * F / 2)]; };
            g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = col; const n = 40; for (let i = 0; i < n; i++) { const o = -.15 + .9 * (i / (n - 1)) ** 1.25, W = up.bw + o, L = up.bl + o, r0 = Math.min(W, .3 + Math.max(0, o)); g.globalAlpha = Math.min(1, .085 * k * (1.02 - i / n) ** 1.3); g.beginPath();
              for (const [cx, cz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let j = 0; j <= 6; j++) { const t = (a0 + j / 6) * Math.PI / 2, q = pr(cx * (W - r0) + Math.cos(t) * r0, cz * (L - r0) + Math.sin(t) * r0); g.lineTo(q[0], q[1]); } g.closePath(); g.fill(); } g.restore(); } };
      },
      start: cfg => { fromOrig = true; if (orig.st.logo != null && typeof opt.logo !== 'string') opt.logo = orig.st.logo; if (orig.st.char != null && orig.st.char !== opt.char) { opt.char = orig.st.char; delete opt.head; delete opt.body; } tourMode = cfg.tourn; opt.rivals = cfg.rivals; opt.diff = cfg.diff; opt.players = cfg.players; save();
        if (audio) { audio.stopNarration(); } crazyPick = 'normal'; startRace(cfg.level, cfg.veh, cfg.team, 0, cfg.players); },
    });
    await orig.init(); if (orig.wantOpen) { orig.wantOpen = false; if (!orig.on) { state = 'origmenu'; orig.open(); } }
    if (opt.menu !== 'moderno') { state = 'origmenu'; orig.open(); }
  }
  addEventListener('keydown', e => { if (e.code === 'F2' && state === 'menu' && !(orig && orig.on) && !(BRR.DosGame && BRR.DosGame.on)) { e.preventDefault(); e.stopImmediatePropagation(); setTimeout(() => dosOpen(), 0); } });   // F2: el juego original de verdad (la misma pulsación no debe llegar a nada más)
  // ---------- el juego original de 1995 en el emulador DOS (ver dosgame.js) ----------
  function dosOpen() {
    if (!files || !BRR.DosGame) return; if (!files.has('RACING.EXE')) { frToast('Para el juego original hace falta RACING.EXE en tu carpeta BIGRED.', []); return; }
    if (orig && orig.on) orig.close();
    if (audio) { audio.stopMusic(); audio.stopNarration && audio.stopNarration(); if (audio.ctx) audio.ctx.suspend(); }
    state = 'dos'; show('none');
    BRR.DosGame.open(files, { filter: opt.dosFilter || 'pixel', setFilter: v => { opt.dosFilter = v; save(); },
      onExit: () => { state = 'menu'; show('menu'); go('home'); if (audio && audio.ctx) audio.ctx.resume(); menuMusic(); } });
  }   // la misma pulsación no debe llegar al menú original (lo cerraría al momento)
  // ---------- menú con las tarjetas originales de los circuitos y torneo ----------
  let front = null, tourMode = false; let customKinds = [], curLevelId = null;
  const DIFF = ['', 'Fácil', 'Mediana', 'Difícil'];
  const tname = t => (t && t.place ? t.place : '') || (t ? t.id : '');
  // mapas con varias rutas (una sola tarjeta en el selector y la ruta se elige aparte): los de baja (-r1, -r2…) y el loop de Osaka del Kanjo (completo, medio, corto)
  const KJ_ROUTES = { 'brrkanjo-osaka': ['brrkanjo-osaka', 'Completo · 10,3 km'], 'brrkanjo-osaka-medio': ['brrkanjo-osaka', 'Medio · 4,9 km'], 'brrkanjo-osaka-corto': ['brrkanjo-osaka', 'Corto · 3,3 km'],
    'brrkanjo-c1tokyo': ['brrkanjo-c1tokyo', 'Exterior · 13,8 km'], 'brrkanjo-c1tokyo-in': ['brrkanjo-c1tokyo', 'Interior · 13,8 km'] };   // (Tokio: los dos sentidos de la circular)
  const routeGroup = id => { id = String(id || ''); if (/~brrbaja-/.test(id)) return id.replace(/-r\d+$/, ''); const k = id.split('~')[1]; return k && KJ_ROUTES[k] ? id.split('~')[0] + '~' + KJ_ROUTES[k][0] : null; };
  const routeName = t => { const k = String(t.id).split('~')[1]; return KJ_ROUTES[k] ? (BRR.t ? BRR.t(KJ_ROUTES[k][1]) : KJ_ROUTES[k][1]) : (t.place.split(' · ')[1] || t.place); };
  /* los circuitos del GP y de la F1 son los mismos, pero cada modo tiene su portada (portadas_data.js) */
  const conF1 = t => t.viewF1 ? { ...t, view: t.viewF1 } : t;
  function card(t, extra = '') {
    return `<div class="tcard" data-id="${t.id}">${t.view ? `<img src="${t.view}" alt="">` : `<div style="padding:30px 10px">${t.id}</div>`}<div class="tag"><b${t.custom && !t.builtin ? ' data-notr' : ''}>${t.custom ? esc(tname(t)) : tname(t)}</b><span${t.custom && !t.builtin ? ' data-notr' : ''}>${t.custom ? esc(t.comment || t.desc.split(' · ').pop()) : t.id}</span></div>${extra}</div>`;
  }
  function selectTrack(id, narrate) {
    const t = front.tracks.find(x => x.id === id); if (!t) return;
    $('m_level').value = id; if (qmode === 'gp' || qmode === 'f1') opt.gpLevel = id; else if (qmode === 'drift') opt.driftLevel = id; else if (qmode === 'kart') opt.kartLevel = id; else if (qmode === 'kanjo') opt.kanjoLevel = id; else if (qmode === 'mx') opt.mxLevel = id; else if (qmode === 'derby') opt.derbyLevel = id; else opt.level = id; save(); fillVehicles();
    for (const c of document.querySelectorAll('#tracks .tcard, #tracks_gp .tcard, #tracks_f1 .tcard, #tracks_k .tcard, #tracks_kj .tcard, #tracks_bj .tcard, #tracks_dr .tcard, #tracks_db .tcard, #tracks_c .tcard')) c.classList.toggle('on', c.dataset.id === id && (!!c.closest('#tracks_f1') === ttF1 || !c.closest('#tracks_f1, #tracks_gp')));
    { const bm = routeGroup(id), KJr = bm && !/~brrbaja-/.test(id), R = bm ? front.tracks.filter(x => routeGroup(x.id) === bm) : [];   /* baja y loop de Osaka: elegir la ruta de este mapa */
      $('q_bjr').hidden = R.length < 2 || (qmode === 'free' && !KJr); if (R.length > 1) { const sel = $('m_bjroute'); sel.innerHTML = R.map(x => '<option value="' + x.id + '">' + routeName(x) + '</option>').join(''); sel.value = id; opt.bjRoute = { ...(opt.bjRoute || {}), [bm]: id }; save();
        for (const c of document.querySelectorAll('#tracks .tcard, #tracks_kj .tcard, #tracks_bj .tcard')) if (routeGroup(c.dataset.id)) c.classList.toggle('on', routeGroup(c.dataset.id) === bm); } }
    $('d_img').src = (qmode === 'f1' || ((qmode === 'tt' || qmode === 'split') && ttF1) ? conF1(t).view : t.view) || ''; $('d_place').textContent = ''; $('d_name').textContent = (t.place || t.id) + (t.pais && t.pais !== t.place ? ' · ' + t.pais : ''); if (t.custom && !t.builtin) $('d_name').setAttribute('data-notr', ''); else $('d_name').removeAttribute('data-notr');   // solo el país (sin el nombre interno del mapa)
    $('d_diff').textContent = DIFF[t.diff] || ''; $('d_diff').className = 'diff d' + t.diff;
    $('d_desc').textContent = (t.comment ? t.comment + '\n' : '') + (t.desc || '') + (t.laps ? `\n${t.laps} vueltas.` : '');
    let rec = null; try { for (const k of ST.keys()) if (k.startsWith('brr_rec_' + recId(id) + '_')) { const r = JSON.parse(ST.get(k)); if (r.lap && (!rec || r.lap < rec)) rec = r.lap; } } catch (e) { }
    $('d_rec').textContent = rec ? 'Tu mejor vuelta aquí: ' + fmt(rec) : '';
    showTTBest();
    if (narrate && audio && audio.ctx && t.intro) audio.narrate(t.intro);
    if (qmode === 'tt' && view === 'tt') refreshLB();
    $('d_img').classList.toggle('cust', !!t.custom); $('d_img').hidden = !t.custom; if (globeD && t.custom) { $('d_globe').hidden = t.lon == null; if (t.lon != null) { globeD.map = front.world; globeD.noMarks = false; globeD.sel = null; globeD.focus(t.lon, t.lat); } }
    if (globeD && !t.custom) { const pl = t.planet > 0 && front.planets && front.planets[t.planet]; $('d_globe').hidden = t.planet > 0 && !pl; globeD.map = pl || front.world; globeD.noMarks = !!pl;
      if (pl) { globeD.sel = null; globeD.focus(globeD.lon + 60, 15); } else { globeD.sel = globeD.marks.find(m => m.id === id); globeD.focus(t.lon, t.lat); } }
  }
  // contrareloj: tu mejor tiempo en el circuito (con las vueltas elegidas y cualquier vehículo)
  function showTTBest() {
    const el = $('d_ttbest'); if (!el) return; if (qmode !== 'tt') { el.hidden = true; return; }
    const id = $('m_level').value, laps = +$('m_laps').value || 3; let best = null, lap = null;
    try { for (const k of ST.keys()) { const m = k.match(/^brr_rec_(.+)_([A-Z0-9]+)_(\d+)$/); if (!m || m[1] !== recId(id)) continue; if (isGPLevel(id) && (m[2] === 'F1') !== ($('m_veh').value === 'F1')) continue; const r = JSON.parse(ST.get(k));
      if (+m[3] === laps && r.total && (!best || r.total < best.t)) best = { t: r.total, v: m[2] }; if (r.lap && (!lap || r.lap < lap.t)) lap = { t: r.lap, v: m[2] }; } } catch (e) { }
    el.hidden = false;
    const vn = v => '<span>' + esc(VEH_NAMES[v] || v) + '</span>';
    el.innerHTML = '<div class="small"><span>Tu récord</span> · ' + laps + ' <span>vueltas</span></div><div class="ttb">' + (best ? fmt(best.t) : '—') + '</div>' + (best ? '<div class="small">' + vn(best.v) + '</div>' : '<div class="small"><span>Aún no tienes tiempo aquí</span></div>') + (lap ? '<div class="small"><span>Mejor vuelta</span> ' + fmt(lap.t) + ' · ' + vn(lap.v) + '</div>' : '');
  }
  $('m_laps').addEventListener('change', showTTBest);
  let globeD = null, globeT = null, globeN = null;
  function makeGlobes() {
    if (!front.world) return;
    const marks = front.tracks.filter(t => !(t.planet > 0) && t.lon != null).map(t => ({ id: t.id, lon: t.lon, lat: t.lat, name: t.pais || t.place || t.id }));
    globeD = new BRR.Globe($('d_globe'), front.world); globeD.marks = marks;
    globeT = new BRR.Globe($('t_globe'), front.world); globeT.marks = marks;
  }
  function renderFront() {
    if (!front) return;
    if (front.bg.menu) $('menu').style.backgroundImage = `url(${front.bg.menu})`;
    // vídeo de fondo del menú (brasas): solo se reproduce mientras el menú está a la vista
    { const v = $('menufondo'), F = v && BRR.fondoMenu && BRR.fondoMenu(v); if (F) { const mira = () => F.on(!$('menu').hidden && !document.hidden); mira(); setInterval(mira, 400); } }   /* el humo solo se mueve con el menú a la vista */
    makeGlobes();
    if (front.bg.load) $('loading').style.backgroundImage = `url(${front.bg.load})`;
    $('tracks').innerHTML = front.tracks.map(t => card(t)).join('');
    for (const c of document.querySelectorAll('#tracks .tcard')) { c.tabIndex = 0; c.onclick = () => { menuBeep(); selectTrack(c.dataset.id, true); }; }
    selectTrack(front.tracks.find(t => t.id === opt.level) ? opt.level : front.tracks[0].id, false);
    renderTourn(); menuMusic(); showTeamHead(); renderHomeProf(); if (state === 'menu') go(view || 'home', true);
  }
  // al cambiar de idioma: nombres y descripciones originales de los circuitos en ese idioma, sin reiniciar
  BRR.onLang = l => { loadNews(); if (!front || !front.setLang) return; front.setLang(l); for (const c of document.querySelectorAll('#menu .tcard[data-id]')) { const t = front.tracks.find(x => x.id === c.dataset.id), b = c.querySelector('.tag b'); if (t && !t.custom && b) b.textContent = tname(t); }
    for (const g of [globeD, globeT, globeN]) if (g && g.marks) for (const m of g.marks) { const t = front.tracks.find(x => x.id === m.id); if (t) m.name = t.pais || t.place || t.id; } if ($('m_level').value) selectTrack($('m_level').value, false); renderTourn(); };
  function menuBeep() { if (audio) { audio.init(); audio.play('SAMPLES/BEEP3.WAV', { vol: 0.5, bus: 'ui' }); menuMusic(); } }
  // el navegador no deja sonar nada hasta que el jugador toca algo: a la primera tecla/clic/botón del mando, arranca la música del menú
  const wakeAudio = () => { if (!audio) return; audio.init(); if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume(); if (state === 'menu' || state === 'bye') menuMusic(); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, wakeAudio, { capture: true });
  setInterval(() => { if (state === 'menu' && audio && (!audio.ctx || !audio.musicTrack) && pads().some(g => g.buttons.some(b => b.pressed))) wakeAudio(); }, 300);
  // música de los modos Grand Prix, drift, Kanjo y motocross (la original si así se elige en Opciones)
  function modeKind(level) { const id = String(level || '').split('~')[1], ck = netRace ? netRace.crazy : crazyPick;
    if (ck === 'drift' || (id && (kindOfId(id) === 'drift' || customKinds.some(c => c.id === id && c.kind === 'drift')))) return 'drift';
    if (isKanjoLevel(level)) return 'kanjo'; if (ck === 'mx' || isMxLevel(level)) return 'mx'; if (ck === 'gp' || isGPLevel(level)) return 'gp'; return null; }   // motocross: music/mx.mp3 («Born To Run», de Infraction, sin copyright)
  function modeMusic(level) { const k = modeKind(level); if (!k || !audio || opt.modeMusic === 'original') return false; audio.playStream('music/' + k + '.mp3', (opt.modeVol ?? 80) / 100); $('trackinfo').textContent = ''; return true; }
  // música del menú: la propia del port (music/menu.mp3, «Racing» de MokkaMusic, sin copyright); con «música original» o la tuya, la pista 2 del CD como antes
  function menuMusic() { if (!audio || !audio.ctx || state !== 'menu') return;
    if (opt.modeMusic === 'original' || opt.msrc === 'mias') return audio.playTrack(2);
    if (audio.stream && audio.musicTrack === 'stream' && audio.stream._menu && !audio.stream.paused) return;   // ya suena (no se reinicia con cada clic)
    if (audio.playStream('music/menu.mp3', (opt.modeVol ?? 80) / 100) && audio.stream) audio.stream._menu = true; }
  // ---------- menú principal: pantallas y navegación ----------
  const VIEWS = {
    home: { pane: 'home', col: 'h_main', title: '' }, single: { pane: 'home', col: 'h_single', title: 'Un jugador', back: 'home' }, multi: { pane: 'home', col: 'h_multi', title: 'Multijugador', back: 'home' },
    quick: { pane: 'quick', title: 'Carrera rápida', back: 'single' }, gp: { pane: 'quick', title: 'Grand Prix', back: 'single' }, f1: { pane: 'quick', title: 'Fórmula 1', back: 'single' }, kart: { pane: 'quick', title: 'Karting', back: 'single' }, kanjo: { pane: 'quick', title: 'Kanjo Loop', back: 'single' }, mx: { pane: 'quick', title: 'Motocross', back: 'single' }, derby: { pane: 'quick', title: 'Destruction Derby', back: 'single' }, drift: { pane: 'quick', title: 'Drift', back: 'single' }, tt: { pane: 'quick', title: 'Contrareloj', back: 'single' }, free: { pane: 'quick', title: 'Modo libre', back: 'single' }, split: { pane: 'quick', title: 'Pantalla partida', back: 'multi' },
    tourn: { pane: 'tourn', title: 'Campeonato', back: 'single' }, online: { pane: 'online', title: 'Online', back: 'multi' }, lan: { pane: 'online', title: 'Red local (LAN)', back: 'multi' },
    mods: { pane: 'mods', title: 'Mods', back: 'home' }, maps: { pane: 'maps', title: 'Circuitos y editor', back: 'home' }, profile: { pane: 'profile', title: 'Piloto y escudería', back: 'home' } };
  let view = 'home', qmode = 'quick', ttMode = false, freeMode = false, kjLibre = false, driftMode = false, driftNet = null;
  const sfx = n => { if (audio) { audio.init(); audio.play('SAMPLES/' + n + '.WAV', { vol: 0.5, bus: 'ui' }); } };
  // primera vez: el perfil necesita un nombre (sale en el chat, las salas online y las clasificaciones; antes salía «Piloto» y unas letras)
  let nuevoHoy = false, encPend = false; const navRoot0 = () => ['askdlg', 'padkb', 'namedlg', 'bienv'].some(i => document.getElementById(i)) || !$('optpanel').hidden;
  if ($('o_encu')) $('o_encu').onclick = () => { sfx('BEEP4'); BRR.encuesta.abrir(navFocus); };
  function askName() {
    if (opt.netName && opt.bienv === BIENV && !nuevoHoy && BRR.encuesta) { if (!BRR.encuesta.vista()) { if (state === 'menu' && view === 'home' && !$('menu').hidden && $('loading').hidden && !navRoot0()) BRR.encuesta.abrir(navFocus); } else if (!encPend) { encPend = true; BRR.encuesta.pendiente(); } }   // después de actualizar: la encuesta, una sola vez (a quien juega por primera vez, otro día)
    if (opt.netName && opt.bienv !== BIENV) { nuevoHoy = true; welcome(); }   // después de una actualización grande (o si se cerró el juego a medias): las preguntas, una sola vez
    if ((opt.netName || '').trim() || document.getElementById('namedlg')) return;
    const W = ['Rayo', 'Turbo', 'Nitro', 'Trueno', 'Bólido', 'Cometa', 'Halcón', 'Lobo', 'Tifón', 'Pistón'], sug = W[Math.random() * W.length | 0] + (10 + (Math.random() * 90 | 0));
    const d = document.createElement('div'); d.id = 'namedlg'; d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = '<div style="background:#16181d;border:1px solid #3a3f4a;border-radius:12px;padding:22px;max-width:380px;width:100%;color:#eee;font-family:inherit"><h3 style="margin:0 0 8px">¿Cómo te llamas?</h3><p class="small" style="margin:0 0 14px;opacity:.8">Tu nombre de piloto sale en el chat, en las partidas online y en las clasificaciones. Lo puedes cambiar luego en tu perfil.</p><input id="namedlg_i" class="inp" maxlength="20" style="width:100%;box-sizing:border-box;font-size:18px"><div style="text-align:right;margin-top:14px"><button id="namedlg_ok" class="hbtn small2" style="width:auto">Aceptar</button></div></div>';
    document.body.appendChild(d); const i = $('namedlg_i'), ok = $('namedlg_ok'); i.value = sug; setTimeout(() => { i.focus(); i.select(); }, 50);
    const done = () => { const n = i.value.replace(/[<>]/g, '').trim().slice(0, 20); if (!n) { i.focus(); return; } opt.netName = n; if (BRR_net.p2p) BRR_net.p2p.name = n; opt.bienv = 'falta'; nuevoHoy = true; save(); d.remove(); setTimeout(welcome, 150); try { $('pf_name').value = n; renderHomeProf(); } catch (e) { } };
    ok.onclick = done; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(); };
  }
  // primera vez, después del nombre: preguntas para dejar el juego al gusto (bienvenida.js). Se aplican con los mismos controles de Opciones
  const BIENV = '1.7';   // versión de las preguntas: al subirla, vuelven a salir una vez a todo el mundo
  function welcome() { if (!BRR.bienvenida || state !== 'menu' || document.getElementById('bienv')) return;
    BRR.bienvenida({ graf: opt.light === 'original' ? '0' : '1', veh: opt.vround === 'original' ? '0' : '1', pers: opt.pers === 'original' ? '0' : '1', coches: opt.noNew ? '0' : '1', ...Object.fromEntries(MAPK.map(k => [k, opt[k] === '1995' ? '0' : '1'])), marc: opt.hudstyle === 'original' ? '0' : '1', ayuda: String(opt.assist || 0) }, r => { opt.bienv = BIENV; save(); if (!r) return;
      if ((r.graf === '0') !== !!opt.classicPrev && BRR.classicMode) BRR.classicMode(r.graf === '0');
      for (const k of MAPK) setOpt(k, r[k] === '0' ? '1995' : 'nuevos');
      setOpt('vround', r.veh === '0' ? 'original' : 'suave'); setOpt('pers', r.pers === '0' ? 'original' : 'nuevos'); setOpt('noNew', r.coches === '0'); setOpt('hudstyle', r.marc === '0' ? 'original' : 'moderno'); setOpt('assist', r.ayuda); save(); navFocusFirst(navRoot()); }, navFocus); }
  function setOpt(k, v) { const e = $('o_' + k); if (e) { if (e.type === 'checkbox') e.checked = !!v; else e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); } opt[k] = v; }
  // «Un jugador»: cada modo es una tarjeta con la imagen de uno de sus circuitos
  function modeCards() { if (!front || !front.tracks) return; const O = front.tracks.filter(t => !t.custom && t.view), K = k => front.tracks.filter(t => t.kind === k && t.view), pick = (L, i) => L.length ? L[i % L.length].view : null;
    const IMG = { quick: pick(O, 0), tourn: pick(O, 6), tt: pick(O, 11), free: pick(O, 3), drift: pick(K('drift'), 0), gp: pick(K('gp'), 0), f1: pick(K('gp'), 4), kart: pick(K('kart'), 0), kanjo: pick(K('kanjo'), 0), mx: pick(K('mx'), 0), derby: pick(K('derby'), 0), reto: pick(O, 16) };
    for (const b of document.querySelectorAll('#h_single .hbtn[data-go], #h_multi .hbtn[data-go]')) { const own = (BRR.MODE_COVERS || {})[b.dataset.go], im = own || IMG[b.dataset.go]; if (!(b.dataset.go in IMG) && !own) continue; b.classList.add('mc'); b.classList.toggle('own', !!own);   /* portada propia del modo si la hay; si no, la de uno de sus circuitos */ b.style.backgroundImage = 'linear-gradient(to top, rgba(0,0,0,.88), rgba(0,0,0,.25) 55%, rgba(0,0,0,.1))' + (im ? ', url("' + im + '")' : ''); } }
  function go(v, silent) {
    if (v === 'home') { setTimeout(askName, 400); setTimeout(() => { try { retoHome(); } catch (e) { } }, 600); }
    if (v === 'single' || v === 'multi') try { modeCards(); } catch (e) { }
    if (v === 'options') { $('optpanel').hidden = false; setTimeout(() => navFocusFirst($('optpanel')), 0); return; }
    if (v === 'dos') { dosOpen(); return; }
    if (v === 'orig') { if (orig) { opt.menu = 'original'; save(); orig.open(); } return; }
    if (v === 'reto') { retoOpen(); return; }
    if (v === 'friends') { frOpen(); return; }
    if (v === 'comm') v = 'maps';
    if (v === 'editor') { if (!BRR.editor) return; BRR.editor.open(); return; }
    if (v === 'replays') { $('rplist').hidden = false; rpRenderList(); setTimeout(() => navFocusFirst($('rplist')), 0); return; }
    if (v === 'garage') { $('garage').hidden = false; garSel = opt.vehicle; garRender(); setTimeout(() => navFocusFirst($('garage')), 0); return; }
    if (v === 'donate') { $('donate').hidden = false; setTimeout(() => navFocusFirst($('donate')), 0); return; }
    if (v === 'exit') { show('bye'); state = 'bye'; if (audio) audio.stopMusic(); try { window.close(); } catch (e) { } if (NAT) setTimeout(() => window.close(), 300); return; }
    if (v === 'back') v = (VIEWS[view] || {}).back || 'home';
    const W = VIEWS[v]; if (!W) return; view = v;
    for (const p of ['home', 'quick', 'tourn', 'online', 'mods', 'profile', 'maps']) $('pane_' + p).hidden = p !== W.pane;
    for (const c of ['h_main', 'h_single', 'h_multi']) $(c).hidden = c !== W.col;
    $('m_back').hidden = v === 'home'; $('m_title').textContent = W.title; $('menu').classList.toggle('homeview', W.pane === 'home');
    if (W.pane === 'quick') { setQuickMode(v); setTimeout(qvLoad, 0); }
    if (v === 'online') onlineEnter(); if (v === 'lan') lanEnter(); if (v === 'profile') { renderProfile(); renderHorns(); renderProfiles(); renderStats(); renderAch(); } if (v === 'mods') renderMods(); if (v === 'maps') mpRender(); if (W.pane === 'home') renderHomeProf();
    if (globeT) { globeT.drawn = false; globeT.start(); } if (globeD) { globeD.drawn = false; globeD.start(); }
    setTimeout(() => navFocusFirst(W.pane === 'home' ? $(W.col) : $('pane_' + W.pane)), 0);
  }
  $('dn_close').onclick = () => { $('donate').hidden = true; }; $('donate').onclick = e => { if (e.target.id === 'donate') $('donate').hidden = true; };
  $('m_back').onclick = () => { sfx('BEEP2'); go('back'); };
  for (const b of document.querySelectorAll('.hbtn')) b.onclick = () => { sfx(b.dataset.go === 'back' ? 'BEEP2' : 'BEEP4'); go(b.dataset.go); };
  $('bye_back').onclick = () => { state = 'menu'; show('menu'); go('home'); menuMusic(); };
  function setQuickMode(v) {
    qmode = v; const tt = v === 'tt', split = v === 'split', free = v === 'free', GPm = v === 'gp' || v === 'f1' || v === 'kart', DRm = v === 'drift', KJm = v === 'kanjo', DBm = v === 'derby', kjT = opt.kjType || 'carrera';
    $('m_rivals').parentElement.hidden = tt || free || DRm || (KJm && kjT !== 'carrera'); $('m_diff').parentElement.hidden = tt || free || DRm || (KJm && kjT !== 'carrera'); $('m_laps').parentElement.hidden = free || DRm || DBm || (KJm && kjT === 'libre'); $('m_crazy').parentElement.parentElement.style.display = tt || free || GPm || DRm || KJm || DBm ? 'none' : ''; { const ko = $('m_crazy').querySelector('option[value="kart"]'); if (ko) ko.hidden = v === 'mx'; if (v === 'mx' && $('m_crazy').value === 'kart') $('m_crazy').value = 'normal'; }   /* Motocross: con sus modos extra (eliminación, bomba, zombis, polis y cacos), pero no el kart */ $('q_db').hidden = !DBm; if (DBm) $('m_dbtime').value = String(opt.dbTime || 300); $('q_kj').hidden = !KJm; if (KJm) { $('q_kjtr').hidden = kjT === 'tt'; $('m_kjtype').value = kjT; $('m_kjtraf').value = opt.kjTraffic || 'normal'; $('m_laps').value = String(opt.kjLaps || 1); }   /* lo normal en el loop: 1 vuelta (10,3 km) */ $('q_gp').hidden = !GPm; $('q_dr').hidden = !DRm; $('m_dphys').value = /^[AB]$/.test(opt.drPhys || '') ? opt.drPhys : 'N'; $('m_ghost').parentElement.hidden = !tt; $('m_laps').disabled = !(tt || free) && $('m_crazy').value !== 'normal' && $('m_crazy').value !== 'kart';
    $('m_players').parentElement.parentElement.hidden = !split;
    const pl = $('m_players'); for (const o of pl.options) o.hidden = split && o.value === '1';
    if (split && +pl.value < 2) pl.value = String(Math.max(2, opt.players || 2)); if (!split) pl.value = '1';
    if (tt && $('m_laps').value === '0') $('m_laps').value = '3';
    $('go').textContent = tt ? 'Salir a por el récord' : split ? 'Correr (pantalla partida)' : free ? 'Conducir' : DBm ? '💥 A destrozar' : KJm ? (kjT === 'tt' ? 'Salir a por el récord' : kjT === 'libre' ? 'Conducir' : 'Correr') : DRm ? '▶ Derrapar' : GPm ? 'CARRERA RÁPIDA' : 'Correr';
    renderGrid(); if (GPm) { $('m_laps').value = String(opt.gpLaps || 0); $('m_rivals').value = String(opt.gpRiv || 5); $('m_diff').value = String(opt.gpDiff || 2); gpChampRender(); }
    fillVehicles();
    $('d_lb').hidden = !tt; if (tt) refreshLB(); showTTBest(); showTeamHead();
  }
  // perfil: piloto (6 personajes del original) y escudería (13 logos × 6 colores)
  async function headURL(ci, team) { const pt = hexRGB(opt.paint), k = 'hd' + JSON.stringify(ci) + '_' + team + '_' + (opt.paint || ''); if (front[k]) return front[k]; const m = await charMesh(ci, team, false, true, pt);
    return front[k] = R.thumb(m.up, { size: 128, yaw: Math.PI + 0.4, pitch: -0.12, dist: m.size * 3.4, target: [0, m.cy || 0, 0] }); }
  async function charURL(ci, team) { const pt = hexRGB(opt.paint), k = 'ch' + JSON.stringify(ci) + '_' + team + '_' + (opt.paint || ''); if (front[k]) return front[k]; const m = await charMesh(ci, team, false, false, pt);
    return front[k] = R.thumb(m.up, { size: 128, yaw: Math.PI + 0.35, pitch: -0.1, dist: m.size * 1.75, target: [0, m.cy, 0] }); }
  async function renderProfile() {
    if (!front) return; const team = opt.team || 1; $('pf_name').value = opt.netName || '';
    $('pf_title').textContent = myTeamName() || (opt.paint ? 'Tu escudería' : 'Escudería ' + TEAM[team].n); $('pf_tname').value = opt.teamName || ''; $('pf_tname').placeholder = 'Equipo ' + TEAM[team].n; $('pf_title').style.color = carColOpt();
    const heads = []; for (let i = 0; i < CHARS.length; i++) if (!CHARS[i].hide || myHead() === i) heads.push(`<div class="pitem${myHead() === i ? ' on' : ''}" tabindex="0" data-hd="${i}"><img src="${await headURL(specOf(i, myBody(), mySkin()), team).catch(() => '')}"></div>`);
    $('pf_heads').innerHTML = heads.join('');
    $('pf_skins').innerHTML = [-1, 0, 1, 2, 3].map(i => `<div class="pitem pskin${mySkin() === i ? ' on' : ''}" tabindex="0" data-sk="${i}" title="${i < 0 ? 'La de cada cabeza' : SKIN_N[i]}"><span style="background:${i < 0 ? 'linear-gradient(90deg,#f5c89a 50%,#7a4a26 50%)' : 'rgb(' + SKINS[i].join(',') + ')'}"></span><div>${i < 0 ? 'Original' : SKIN_N[i]}</div></div>`).join('');
    // complementos: gorros/cascos y gafas (con la cabeza elegida debajo)
    for (const [kind, box, cur] of [['hat', 'pf_hats', myHat()]]) { const L = ['', ...(BRR.ACCESSORIES || []).filter(a => a.kind === kind).map(a => a.id)], cells = [];
      for (const id of L) cells.push(`<div class="pitem${cur === id ? ' on' : ''}" tabindex="0" data-acc="${kind}" data-id="${id}" title="${id ? esc(accOf(id).name) : 'Ninguno'}"><img src="${await headURL(specOf(myHead(), myBody(), mySkin(), kind === 'hat' ? id : myHat(), kind === 'glasses' ? id : myGl()), team).catch(() => '')}"><div>${id ? esc(accOf(id).name) : 'Ninguno'}</div></div>`);
      $(box).innerHTML = cells.join(''); }
    const chars = []; for (let i = 0; i < BODIES.length; i++) chars.push(`<div class="pitem${myBody() === i ? ' on' : ''}" tabindex="0" data-bd="${i}"><img src="${await charURL(specOf(myHead(), i, mySkin(), null, null, opt.alto, opt.gordo), team).catch(() => '')}"><div>${['Hombre', 'Mujer'][i]}</div></div>`);
    $('pf_chars').innerHTML = chars.join('');
    for (const [id, k] of [['pf_alto', 'alto'], ['pf_gordo', 'gordo']]) { const el = $(id); el.value = opt[k] || 0; el.oninput = () => { opt[k] = +el.value; clearTimeout(tallaT); tallaT = setTimeout(() => profSpin(opt.team || 1), 60); }; el.onchange = () => { opt[k] = +el.value; save(); showTeamHead(); renderHomeProf(); renderProfile(); }; }   // talla del piloto
    const logos = []; for (let i = 0; i < BRR.NLOGOS(); i++) logos.push(`<div class="pitem${(opt.logo || 0) === i ? ' on' : ''}" tabindex="0" data-l="${i}"><img src="${orig ? await orig.logoURL(i, team, hexRGB(opt.paint)).catch(() => '') : ''}"></div>`);
    const framed = async src => (orig && orig.frameURL ? await orig.frameURL(src, team, hexRGB(opt.paint)).catch(() => null) : null);   /* los logos añadidos y el propio, con el mismo recuadro que los originales */
    for (const L of BRR.LOGOS_EXTRA || []) { const fu = await framed(L.src); logos.push(`<div class="pitem${opt.logo === 'x:' + L.id ? ' on' : ''}" tabindex="0" data-x="${L.id}" title="${esc(L.n)}"><img src="${fu || L.src}" style="${fu ? '' : 'background:' + carColOpt() + ';'}image-rendering:auto"></div>`); }
    { const fu = opt.customLogo ? await framed(opt.customLogo) : null; logos.push(`<div class="pitem${opt.logo === 'custom' ? ' on' : ''}" tabindex="0" data-custom="1" title="Tu propio logo (PNG)">${opt.customLogo ? `<img src="${fu || opt.customLogo}" style="${fu ? '' : 'background:' + carColOpt() + ';'}image-rendering:auto">` : '<div style="font-size:42px;line-height:72px">＋</div>'}<div>Logo propio</div></div>`); }
    const cols = [];
    cols.push(`<div class="pitem${opt.paint ? ' on' : ''}" tabindex="0" data-paint="1" title="Color propio (RGB)"><div style="height:40px;border-radius:8px;background:${opt.paint || 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)'}"></div>${opt.paint ? 'Color propio' : 'Color RGB…'}</div>`);
    cols.push(...[1, 2, 3, 4, 5, 6].map(t => `<div class="pitem${team === t && !opt.paint ? ' on' : ''}" tabindex="0" data-t="${t}" style="background:${TEAM[t].c}55"><div style="height:40px;border-radius:8px;background:${TEAM[t].c}"></div>${TEAM[t].n}</div>`));
    $('pf_logos').innerHTML = logos.join(''); $('pf_colors').innerHTML = cols.join('');
    for (const el of document.querySelectorAll('#pane_profile .pitem')) el.onclick = () => { sfx('BEEP4');
      if (el.dataset.paint) { const inp = document.createElement('input'); inp.type = 'color'; inp.value = opt.paint || TEAM[opt.team || 1].c;
        inp.oninput = inp.onchange = () => { opt.paint = inp.value; save(); achUnlock('t_color'); renderProfile(); renderHomeProf(); }; inp.click(); return; }
      if (el.dataset.t != null) opt.paint = null;   // elegir un color de equipo quita el color propio
      if (el.dataset.custom) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const im = new Image(); im.src = URL.createObjectURL(f); await im.decode();
          const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d'), k = Math.min(40 / im.width, 40 / im.height);
          g.drawImage(im, (40 - im.width * k) / 2, (40 - im.height * k) / 2, im.width * k, im.height * k);
          const N = 256, cv2 = document.createElement('canvas'); cv2.width = cv2.height = N; const g2 = cv2.getContext('2d'), k2 = Math.min(N / im.width, N / im.height); g2.imageSmoothingQuality = 'high';
          g2.drawImage(im, (N - im.width * k2) / 2, (N - im.height * k2) / 2, im.width * k2, im.height * k2);
          opt.customLogo = cv2.toDataURL('image/png'); for (const q of [0.9, 0.75, 0.6]) if (opt.customLogo.length > 180000) opt.customLogo = cv2.toDataURL('image/webp', q); /* siempre por debajo del límite que se acepta en online */ delete opt.customLogoHi; opt.logo = 'custom'; save(); renderProfile(); renderHomeProf(); };
        if (opt.customLogo && opt.logo !== 'custom') { opt.logo = 'custom'; save(); renderProfile(); renderHomeProf(); } else inp.click(); return; }
      if (el.dataset.acc) { if (el.dataset.acc === 'hat') opt.hat = el.dataset.id || null; else opt.glasses = el.dataset.id || null; }
      if (el.dataset.hd != null) opt.head = +el.dataset.hd; if (el.dataset.bd != null) opt.body = +el.dataset.bd; if (el.dataset.sk != null) opt.skin = +el.dataset.sk; if (el.dataset.l != null) opt.logo = +el.dataset.l; if (el.dataset.x != null) opt.logo = 'x:' + el.dataset.x; if (el.dataset.t != null) opt.team = +el.dataset.t;
      if (orig) Object.assign(orig.st, { char: opt.char || 0, logo: typeof opt.logo === 'number' ? opt.logo : 0, team: opt.team });
      $('m_team').value = opt.team; $('t_team').value = opt.team; showTeamHead(); save(); const k = ['hd', 'bd', 'sk', 'l', 'x', 'id', 't'].find(q => el.dataset[q] != null) || 't'; renderProfile().then(() => { const n = document.querySelector(`#pane_profile .pitem[data-${k}="${el.dataset[k]}"]`); if (n) n.focus(); }); };
    // vista grande: el piloto girando
    profSpin(team);
  }
  // mis canciones (lista de reproducción guardada en el navegador)
  async function loadMyMusic() { try { const L = (await idbGet('music')) || []; if (audio) audio.userTracks = L; $('o_mymusic_n').textContent = L.length ? L.length + ' canciones' : 'ninguna'; } catch (e) { } }
  $('o_mymusic').onclick = () => $('o_mymusic_in').click();
  $('o_mymusic_in').onchange = async e => { const add = [...e.target.files].map(f => ({ name: f.name, blob: f })); e.target.value = ''; if (!add.length) return;
    const L = ((await idbGet('music')) || []).concat(add).slice(0, 200); await idbSet('music', L); await loadMyMusic(); if (opt.msrc === 'cd') { opt.msrc = 'mias'; $('o_msrc').value = 'mias'; save(); applyVol(); } if (audio) { audio.stopMusic(); menuMusic(); } };
  $('o_mymusic_clear').onclick = async () => { await idbSet('music', []); await loadMyMusic(); if (audio) { audio.stopMusic(); menuMusic(); } };
  // estadísticas que se van sumando mientras se conduce
  const statAcc = { km: 0, t: 0, veh: null };
  function statsFlush() { if (!statAcc.t) return; const a = { ...statAcc }; statAcc.km = 0; statAcc.t = 0; statsAdd(S => { S.km = (S.km || 0) + a.km; S.time = (S.time || 0) + a.t; S.veh = S.veh || {}; if (a.veh) S.veh[a.veh] = (S.veh[a.veh] || 0) + a.km + 0.001; }); }
  // rivales con color RGB y bocina al azar (opción "Aspecto de los rivales"); los colores se separan entre sí y del jugador
  const hueOf = h => { const c = hexRGB(h); if (!c) return null; const [r, g, b] = c.map(x => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.15) return null;
    return (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; };
  const hslHex = (h, s2, l) => { const f = n => { const k = (n + h / 30) % 12, a = s2 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  function rivalLooks(n, avoid) {
    const out = [], names = RIVAL_TEAMS.filter(n => n !== myTeamName()).sort(() => Math.random() - 0.5), hues = avoid.filter(x => x != null), horns = BRR.HORNS.map(x => x.id).filter(x => x !== 'propia').sort(() => Math.random() - 0.5);
    // logos distintos para cada rival (los 13 del original y los añadidos), sin repetir el del jugador
    const mine = typeof opt.logo === 'number' ? opt.logo : opt.logo, logos = [...Array.from({ length: BRR.NLOGOS() }, (_, i) => i), ...(BRR.LOGOS_EXTRA || []).map(l => 'x:' + l.id)].filter(l => l !== mine).sort(() => Math.random() - 0.5);
    for (let k = 0; k < n; k++) { let best = 0, bd = -1;
      for (let t = 0; t < 40; t++) { const h = Math.random() * 360, d = Math.min(360, ...hues.map(q => Math.min(Math.abs(h - q), 360 - Math.abs(h - q)))); if (d > bd) { bd = d; best = h; } }
      hues.push(best); out.push({ paint: hslHex(best, 0.7 + Math.random() * 0.3, 0.42 + Math.random() * 0.16), horn: horns[k % horns.length], teamName: names[k % names.length], logo: logos[k % logos.length], gar: garRandom() }); }
    return out; }
  const carCol = c => c.paintHex || TEAM[c.team].c;
  // logo elegido como imagen: el propio del jugador o uno de los añadidos al port ('x:id')
  const extraLogo = id => (BRR.LOGOS_EXTRA || []).find(l => l.id === id);
  const myLogoData = () => opt.logo === 'custom' ? opt.customLogo || null : typeof opt.logo === 'string' && opt.logo.startsWith('x:') ? (extraLogo(opt.logo.slice(2)) || {}).src || null : null;
  const carColOpt = () => opt.paint || TEAM[opt.team || 1].c;
  // nombre del equipo: el que se pone el jugador (o el que eligen los rivales al azar); si no, el color
  const RIVAL_TEAMS = ['Dust Devils', 'Mud Monkeys', 'Thunder Pigs', 'Rusty Bolts', 'Nitro Nuts', 'Gravel Gang', 'Bumper Bros', 'Skid Kings', 'Crazy Hogs', 'Big Wheels', 'Rocket Rats', 'Diesel Dogs', 'Wild Sheep', 'Mad Moles', 'Los Locos', 'Turbo Turtles'];
  const cleanTeamName = v => String(v || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24);
  const myTeamName = () => cleanTeamName(opt.teamName);
  const teamLabel = c => c.teamName || 'Equipo ' + TEAM[c.team].n;
  const hexRGB = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  // bocinas
  function renderHorns() {
    $('pf_horns').innerHTML = BRR.HORNS.map(h => `<button data-h="${h.id}" class="${opt.horn === h.id ? 'on' : ''}"${h.id === 'propia' && !customHornOk ? ' disabled title="Carga antes tu sonido"' : ''}>📯 <span>${esc(h.n)}</span></button>`).join('');
    for (const b of document.querySelectorAll('#pf_horns button')) b.onclick = () => { opt.horn = b.dataset.h; save(); if (opt.horn !== 'normal') achUnlock('t_claxon'); if (audio) { audio.init(); if (hornPrev && hornPrev.cut) hornPrev.cut(); hornPrev = BRR.playHorn(audio, opt.horn, 1, 0.8, { dur: 0.6 }); } renderHorns(); const n = document.querySelector(`#pf_horns [data-h="${opt.horn}"]`); if (n) n.focus(); };
    $('pf_hornname').textContent = customHornOk ? 'Tienes una bocina propia cargada.' : '';
  }
  let customHornOk = false;
  async function loadCustomHorn() { try { const f = await idbGet('horn'); if (!f || !audio) return; audio.init(); audio.customHorn = await audio.ctx.decodeAudioData(await f.arrayBuffer()); customHornOk = true; } catch (e) { } }
  $('pf_hornfile').onclick = () => $('pf_hornin').click();
  $('pf_hornin').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 1024 * 1024) { $('pf_hornname').textContent = 'Ese archivo pesa más de 1 MB: recórtalo o elige otro.'; return; }
    try { audio.init(); const b = await audio.ctx.decodeAudioData(await f.arrayBuffer()); if (b.duration > 4.2) { $('pf_hornname').textContent = 'Dura más de 4 segundos: recórtalo o elige otro.'; return; }
      await idbSet('horn', f); audio.customHorn = b; customHornOk = true; opt.horn = 'propia'; save(); renderHorns(); BRR.playHorn(audio, 'propia', 1, 0.8); }
    catch (x) { $('pf_hornname').textContent = 'No se ha podido leer ese sonido.'; } };
  // perfiles
  const profList = () => { try { return JSON.parse(localStorage.getItem('brr_profiles') || '[]'); } catch (e) { return []; } };
  function renderProfiles() {
    const L = profList(); $('pf_prof').innerHTML = `<option value="">Principal</option>` + L.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''); $('pf_prof').value = PROF;
    $('pf_pdel').disabled = !PROF;
  }
  $('pf_prof').onchange = () => { try { localStorage.setItem('brr_profile', $('pf_prof').value); } catch (e) { } location.reload(); };
  $('pf_pnew').onclick = () => { $('pf_pnewrow').hidden = false; $('pf_pname').focus(); };
  $('pf_pok').onclick = () => { const n = $('pf_pname').value.trim().replace(/[@]/g, '').slice(0, 16); if (!n) return; const L = profList(); if (!L.includes(n)) L.push(n);
    try { localStorage.setItem('brr_profiles', JSON.stringify(L)); localStorage.setItem('brr_profile', n); } catch (e) { } location.reload(); };
  $('pf_pdel').onclick = () => { if (!PROF) return; if ($('pf_pdel').dataset.sure !== '1') { $('pf_pdel').dataset.sure = '1'; $('pf_pdel').textContent = '¿Seguro? Pulsa otra vez'; return; }
    try { for (const k of Object.keys(localStorage)) if (k.endsWith('@' + PROF)) localStorage.removeItem(k); localStorage.setItem('brr_profiles', JSON.stringify(profList().filter(x => x !== PROF))); localStorage.setItem('brr_profile', ''); } catch (e) { } location.reload(); };
  // estadísticas del piloto
  const statsGet = () => { try { return JSON.parse(ST.get('brr_stats')) || {}; } catch (e) { return {}; } };
  function statsAdd(f) { const S = statsGet(); f(S); ST.set('brr_stats', JSON.stringify(S)); }
  // ---------- logros ----------
  const ACH = [
    ['f1_corre', '🏁', 'Monoplaza', 'Termina una carrera de Fórmula 1'], ['f1_podio', '🥉', 'Champán', 'Acaba entre los tres primeros en Fórmula 1'], ['f1_gana', '🏆', 'Pole y victoria', 'Gana una carrera de Fórmula 1'],
    ['f1_campeon', '👑', 'Campeón del mundo', 'Gana el campeonato de Fórmula 1'], ['f1_todos', '🗺️', 'Gira mundial', 'Corre en todos los circuitos de Fórmula 1'],
    ['k_corre', '🛞', 'Piloto de kart', 'Termina una carrera de karting'], ['k_podio', '🥉', 'Podio en el kartódromo', 'Acaba entre los tres primeros en karting'], ['k_gana', '🏆', 'Rey del kartódromo', 'Gana una carrera de karting'],
    ['k_campeon', '👑', 'Campeón de karting', 'Gana el campeonato de karting'], ['k_todos', '🗺️', 'De pista en pista', 'Corre en todos los circuitos de karting'],
    ['kj_corre', '🌃', 'Bienvenido al loop', 'Termina una carrera del Kanjo Loop'], ['kj_gana', '🏆', 'Rey del loop', 'Gana una carrera del Kanjo Loop'], ['kj_limpio', '✨', 'Sin un rasguño', 'Termina una carrera del Kanjo Loop sin tocar el tráfico'],
    ['reto_top3', '🥉', 'Podio semanal', 'Termina un reto semanal entre los tres primeros'], ['db_tira', '💦', 'Al agua', 'Tira a un rival al agua en el Destruction Derby'], ['db_gana', '💥', 'Último en pie', 'Gana un Destruction Derby'], ['db_5', '🦈', 'Tiburón', 'Tira a 5 rivales al agua en un mismo Destruction Derby'],
    ['kj_tt', '⏱️', 'Contra el reloj', 'Termina la contrarreloj del Kanjo Loop'], ['kj_libre', '🌙', 'Noche larga', 'Recorre 50 km en el modo libre del Kanjo Loop'],
    ['m_elim', '✂️', 'El último en pie', 'Gana una carrera de eliminación'], ['m_bomba', '💣', 'Patata caliente', 'Sobrevive a la bomba caliente'],
    ['m_zombi', '🧟', 'Superviviente', 'Sé el último sin infectar en infección zombi'], ['m_poli', '🚨', 'Ley y orden', 'Pilla a todos los cacos siendo poli'],
    ['m_caco', '💰', 'Fuga perfecta', 'Aguanta hasta el final siendo caco'], ['m_kart', '🏎️', 'Rey del kart', 'Gana una carrera en modo kart'],
    ['m_misil', '🎯', 'Francotirador', 'Acierta 10 misiles en modo kart'],
    ['primera', '🏁', 'Primera carrera', 'Termina una carrera'], ['victoria', '🏆', 'Primera victoria', 'Gana una carrera con rivales'],
    ['sinnitro', '🐢', 'A pelo', 'Gana una carrera sin usar el nitro'], ['remontada', '🚀', 'Remontada', 'Gana después de haber ido último'],
    ['ovejas', '🐑', 'Esquilador', 'Aplasta 10 ovejas'], ['destrozos', '💥', 'Elefante en una cacharrería', 'Derriba 100 objetos'],
    ['vuelo', '🛫', 'Vuelo sin motor', 'Pasa más de 2 segundos en el aire'], ['vuelco', '🙃', 'Patas arriba', 'Vuelca el coche'],
    ['bocinazos', '📯', 'Pesado', 'Toca la bocina 50 veces'], ['foto', '📷', 'Paparazzi', 'Guarda una foto en el modo foto'],
    ['record', '⏱️', 'Contra el reloj', 'Bate un récord de vuelta en la contrareloj'], ['serie', '🎖️', 'Serie superada', 'Supera una serie del torneo'],
    ['torneo', '👑', 'Campeón del mundo', 'Gana el torneo completo'], ['km100', '🛣️', 'Kilómetros', 'Conduce 100 km en total'],
    ['veterano', '🎗️', 'Veterano', 'Termina 50 carreras'], ['turista', '🗺️', 'Turista', 'Corre en todos los circuitos'],
    ['online', '🌐', 'Conectado', 'Termina una carrera online'], ['onlinewin', '🥇', 'Rey de la red', 'Gana una carrera online'],
    ['fiesta', '🎉', 'Fiesta en casa', 'Corre en pantalla partida con 2 o más jugadores'], ['estilo', '🎨', 'Con estilo', 'Ponle nombre y color propio a tu escudería'],
    ['libre', '🌄', 'Domingo', 'Pasea 5 minutos en el modo libre'],
    ['garaje', '🚙', 'Coleccionista', 'Conduce todos los vehículos'], ['rampero', '🛹', 'Rampero', 'Pon 10 rampas en el modo libre'],
    ['mapa', '🛠️', 'Arquitecto', 'Crea un circuito en el editor'], ['publica', '🌐', 'A la comunidad', 'Publica un circuito en la comunidad'], ['voto', '👍', 'Crítico', 'Vota un circuito de la comunidad'],
    ['reto', '⭐', 'Retado', 'Termina un reto semanal'],
    ['gp_corre', '🏎️', 'Gran turismo', 'Termina una carrera del Grand Prix'], ['gp_podio', '🥉', 'Al podio', 'Acaba entre los tres primeros en el Grand Prix'], ['gp_gana', '🏆', 'Victoria en el GP', 'Gana una carrera del Grand Prix'],
    ['gp_campeon', '👑', 'Campeón del Grand Prix', 'Gana el campeonato del Grand Prix'], ['fin_mundo', '🪧', 'El fin del mundo', 'Encuentra el cartel de «The end of the world» escondido en Italia'], ['gp_todos', '🗺️', 'Gira mundial', 'Corre en todos los circuitos del Grand Prix'],
    ['drift_10k', '💨', 'De lado', 'Consigue 10.000 puntos de drift en una sesión'], ['drift_100k', '🔥', 'Rey del drift', 'Consigue 100.000 puntos de drift en una sesión'], ['drift_combo', '🌀', 'Combo largo', 'Encadena un derrape de 5.000 puntos'], ['drift_todos', '🗺️', 'Derrapando por el mundo', 'Derrapa en todos los circuitos de drift'],
    ['t_llantas', '🛞', 'Llantas nuevas', 'Cambia las llantas en el garaje'], ['t_neon', '🌈', 'Luces de neón', 'Ponle neones a un coche'], ['t_cristal', '🕶️', 'Lunas tintadas', 'Cambia los cristales de un coche'],
    ['mx_corre', '🏍️', 'Polvo en la cara', 'Termina una carrera de motocross'], ['mx_podio', '🥉', 'Podio en la Baja', 'Acaba entre los tres primeros en motocross'], ['mx_gana', '🏆', 'Rey de la Baja', 'Gana una carrera de motocross'],
    ['mx_limpio', '✨', 'Sin morder el polvo', 'Termina una carrera de motocross sin caerte'], ['mx_salto', '🦅', 'Supercross', 'Pasa más de 3 segundos en el aire con la moto de cross'], ['mx_saltos', '🛫', 'Saltamontes', 'Haz 50 saltos de más de un segundo con la moto de cross'],
    ['mx_caballito', '🐴', 'Caballito', 'Aguanta 3 segundos haciendo el caballito'], ['mx_online', '🌐', 'Motocross en red', 'Termina una carrera de motocross online'], ['mx_todos', '🗺️', 'Todo terreno', 'Corre en todos los mapas de Baja'],
    ['t_claxon', '📣', 'Bocina propia', 'Cambia el claxon'], ['t_color', '🎨', 'A tu gusto', 'Pinta tu coche de un color propio'],
  ];
  BRR.achHook = id => achUnlock(id);   // para el editor
  // un logro por circuito («Visita Italia»…), con la imagen del circuito como icono: se añaden al cargar el juego
  function addVisitAch() { if (!front || !front.tracks || ACH.some(a => a[0].startsWith('v_'))) return;
    for (const t of front.tracks.filter(t => !t.custom)) ACH.push(['v_' + t.id, t.view ? { img: t.view } : '📍', 'Visita ' + (t.place || t.id), 'Corre en ' + t.id]); }
  // novedades: las últimas versiones (de las notas del proyecto en GitHub), en un recuadro discreto arriba a la derecha del menú
  async function loadNews() { const el = $('h_news'); if (!el) return; const NF = BRR.lang() === 'es' ? 'NOTAS.md' : 'CHANGELOG.md';   // (en inglés para el resto de idiomas)
    try { const r = await fetch('https://raw.githubusercontent.com/BigRedReport/bigredreport/main/' + NF, { cache: 'no-cache' }); if (!r.ok) return; const md = await r.text(), out = [];
      const re = /\*\*(?:Novedades de la|What's new in) ([\d.]+)\*\*\n((?:- .*\n?)+)/g; let m; while ((m = re.exec(md)) && out.length < 4) { const first = m[2].split('\n')[0].replace(/^- /, ''), tit = (first.match(/^\*\*(.+?)\*\*/) || [])[1], txt = first.replace(/\*\*/g, '');
        out.push(`<div class="nv"><b>${esc(m[1])}</b> · <span>${esc(tit ? tit.replace(/:$/, '') : txt.length > 90 ? txt.slice(0, 88) + '…' : txt)}</span></div>`); }
      if (!out.length) return; el.innerHTML = '<h4>📰 ' + BRR.t('Novedades') + '</h4>' + out.join('') + '<a href="https://github.com/BigRedReport/bigredreport/blob/main/' + NF + '" target="_blank" rel="noopener">' + BRR.t('Ver todas las novedades') + '</a>'; el.setAttribute('data-notr', ''); el.hidden = false; } catch (e) { } }
  setTimeout(loadNews, 2500);
  // ---------- chat general (menú principal) ----------
  // por los buzones públicos de siempre (sin servidor propio). Sin HTML (solo texto), 200 letras, un mensaje cada 3 s,
  // palabrotas tapadas con asteriscos y «silenciar» a quien moleste (clic en su nombre). Se guardan los últimos 100 mensajes, sin caducidad.
  (function chatInit() {
    const log = $('hc_log'), inp = $('hc_in'), box = $('h_chat'); if (!log || !BRR.cloud || !BRR.cloud.chatSend) return;
    const seen = new Set(), msgs = [], MUTE_K = 'brr_chatmute'; let mute = []; try { mute = JSON.parse(localStorage.getItem(MUTE_K)) || []; } catch (e) { }
    const BAD = /\b(put[ao]s?|cabr[oó]n(es)?|gilipollas|maric[oó]n(es)?|hijo ?de ?puta|subnormal|mierda|cojones|co[nñ]o|polla|zorra|fuck(ing|er)?|shit|bitch|cunt|nigg(er|a)s?|fag(got)?s?|asshole|dick|whore|retard(ed)?)\b/gi;
    const clean = t => String(t).replace(/[\u0000-\u001f‪-‮]/g, ' ').replace(BAD, w => w[0] + '*'.repeat(Math.max(2, w.length - 1)));
    const ok = m => m && typeof m.mid === 'string' && typeof m.text === 'string' && typeof m.t === 'number' && m.text.trim() && m.text.length <= 200 && m.t > 1.7e12 && m.t - Date.now() < 300000;   // ya no caducan a las 24 h: se quedan hasta que los empujan los nuevos
    const tr = s => BRR.t ? BRR.t(s) : s; let edita = null, menu = null;
    const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    function render() { const atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 30; log.textContent = '';
      const L = msgs.filter(m => !m.del && !mute.includes(m.pid)).slice(-80); if (!L.length) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = BRR.t ? BRR.t('Todavía no hay mensajes. ¡Saluda!') : 'Todavía no hay mensajes. ¡Saluda!'; log.appendChild(d); }
      for (const m of L) { const d = document.createElement('div'); d.className = 'cm' + (m.pid === BRR.cloud.id ? ' me' : ''); const tm = document.createElement('time'); tm.textContent = hhmm(m.t);
        const b = document.createElement('b'); b.textContent = clean(m.name || 'Piloto').slice(0, 20) + ': '; b.title = m.pid === BRR.cloud.id ? '' : (BRR.t ? BRR.t('Clic: añadir como amigo o silenciar') : 'Clic: añadir como amigo o silenciar');
        if (m.pid !== BRR.cloud.id) { b.style.cursor = 'pointer'; b.onclick = () => playerMenu(m.pid, m.name || 'Piloto', () => { mute.push(m.pid); try { localStorage.setItem(MUTE_K, JSON.stringify(mute.slice(-200))); } catch (e) { } render(); }); }
        const sp = document.createElement('span'); sp.textContent = clean(m.text); d.append(tm, b, sp); if (m.e) { const s2 = document.createElement('small'); s2.className = 'ced'; s2.textContent = ' (' + tr('editado') + ')'; d.append(s2); }
        if (m.mid === (edita && edita.mid)) d.classList.add('edi'); if (m.pid === BRR.cloud.id) { d.title = tr('Clic derecho: editar o borrar'); d.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); menuDe(m, e.clientX, e.clientY); }; } log.appendChild(d); }
      if (atEnd) log.scrollTop = log.scrollHeight; }
    // el mismo mensaje otra vez: es su autor corrigiéndolo o borrándolo (vale lo último). De los borrados queda la marca, por si otro buzón todavía tiene el texto viejo
    const cambia = m => { const q = msgs.find(x => x.mid === m.mid); if (!q || q.pid !== m.pid) return false; if (q.s == null && m.s != null) q.s = m.s; if (!q.hs && m.hs) q.hs = m.hs; if (!((m.e || 0) > (q.e || 0))) return false; q.e = m.e; q.del = m.del ? 1 : 0; q.text = m.del ? '' : m.text; return true; };
    function add(m) { if (BRR.cloud.chatSeen) BRR.cloud.chatSeen(m); if (m && m.del && typeof m.mid === 'string' && typeof m.t === 'number') { if (seen.has(m.mid)) return cambia(m); seen.add(m.mid); msgs.push({ mid: m.mid, pid: m.pid, t: m.t, e: m.e, s: m.s, hs: m.hs, del: 1, text: '' }); msgs.sort((a, b) => a.t - b.t); return true; }
      if (!ok(m)) return false; if (seen.has(m.mid)) return cambia(m); seen.add(m.mid); msgs.push(m); msgs.sort((a, b) => a.t - b.t); if (msgs.length > 100) msgs.splice(0, msgs.length - 100); return true; }
    const st = n => { $('hc_st').textContent = n ? '' : (BRR.t ? BRR.t('(conectando…)') : '(conectando…)'); };
    let started = false; const start = () => { if (started) return; started = true; st(0);
      BRR.cloud.chatHistory().then(r => { r.rows.forEach(add); render(); }).catch(() => render());
      BRR.cloud.chatListen(m => { if (add(m)) render(); }, st); };
    setTimeout(start, 3000);
    try { if (localStorage.getItem('brr_chatmin') === '1') box.classList.add('min'); } catch (e) { }
    $('hc_min').onclick = () => { box.classList.toggle('min'); try { localStorage.setItem('brr_chatmin', box.classList.contains('min') ? '1' : '0'); } catch (e) { } };
    for (const ev of ['keydown', 'keyup', 'keypress']) inp.addEventListener(ev, e => e.stopPropagation());   // escribir no mueve el menú ni toca la bocina
    // clic derecho (o pulsación larga) en un mensaje propio: editarlo o borrarlo
    const fuera = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !(menu && menu.contains(e.target))) { if (e.type === 'keydown') e.stopImmediatePropagation(); cierra(); } }, cierra = () => { if (menu) menu.remove(); menu = null; for (const ev of ['pointerdown', 'wheel', 'keydown']) removeEventListener(ev, fuera, true); };
    const noVa = () => { const d = document.createElement('div'); d.className = 'sys'; d.textContent = tr('Sin conexión: no se ha podido enviar.'); log.appendChild(d); log.scrollTop = log.scrollHeight; };
    const manda = (m, t) => BRR.cloud.chatEdit(m, t).then(o => { if (o) { cambia(o); render(); } else noVa(); }, noVa);
    function editar(m) { edita = m; inp.value = m ? m.text : ''; $('hc_ed').hidden = !m; render(); if (m) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
    function menuDe(m, x, y) { cierra(); menu = document.createElement('div'); menu.className = 'hcmenu'; menu.setAttribute('data-notr', ''); const bt = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => f(b); menu.appendChild(b); };
      bt('✏️ ' + tr('Editar'), () => { cierra(); editar(m); }); bt('🗑 ' + tr('Borrar'), b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '🗑 ' + tr('¿Seguro?'); return; } cierra(); if (edita === m) editar(null); manda(m, null); });
      document.body.appendChild(menu); const r = menu.getBoundingClientRect(); menu.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px'; menu.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px'; for (const ev of ['pointerdown', 'wheel', 'keydown']) addEventListener(ev, fuera, true); }
    $('hc_edx').onclick = () => editar(null); inp.addEventListener('keydown', e => { if (e.key === 'Escape' && edita) { e.preventDefault(); editar(null); } });
    let last = 0, lastTxt = '';
    $('hc_form').onsubmit = e => { e.preventDefault(); const t = inp.value.trim().slice(0, 200); if (!t) return;
      if (edita) { const m = edita; if (m.del || t === m.text) { editar(null); return; } editar(null); manda(m, t); return; }
      if (Date.now() - last < 3000 || t === lastTxt) { inp.classList.add('err'); setTimeout(() => inp.classList.remove('err'), 400); return; }
      last = Date.now(); lastTxt = t; inp.value = ''; const name = (opt.netName || '').trim() || ('Piloto ' + BRR.cloud.id.slice(0, 4)), mid = Math.random().toString(36).slice(2, 10);
      const mio = { mid, pid: BRR.cloud.id, name, text: t, t: last }; BRR.cloud.chatSend(name, t, mid, (s, t2) => { mio.s = s; mio.t = t2; }).then(n => { if (!n) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = BRR.t ? BRR.t('Sin conexión: no se ha podido enviar.') : 'Sin conexión: no se ha podido enviar.'; log.appendChild(d); } });
      add(mio); render(); };
  })();
  const achIco = i => i && i.img ? `<img src="${i.img}" alt="">` : i;
  const achGet = () => { try { return JSON.parse(ST.get('brr_ach')) || {}; } catch (e) { return {}; } };
  const achQ = []; let achShowing = false;
  function achUnlock(id) {
    const A = achGet(); if (A[id]) return; const a = ACH.find(x => x[0] === id); if (!a) return;
    A[id] = Date.now(); ST.set('brr_ach', JSON.stringify(A)); achQ.push(a); achNext();
  }
  function achNext() {
    if (achShowing || !achQ.length) return; achShowing = true; const a = achQ.shift(), el = $('achtoast');
    el.innerHTML = `<span class="ai">${achIco(a[1])}</span><div><small>Logro conseguido</small><b>${a[2]}</b><span>${a[3]}</span></div>`; el.hidden = false; el.classList.remove('out');
    if (audio && audio.ctx) audio.play('GEN/CHECKPOI.WAV', { vol: 0.6, bus: 'ui' });
    setTimeout(() => el.classList.add('out'), 3600); setTimeout(() => { el.hidden = true; achShowing = false; achNext(); }, 4100);
  }
  function achCount(k, n, id) { let v = 0; statsAdd(S => { S[k] = v = (S[k] || 0) + 1; }); if (v >= n) achUnlock(id); }
  function renderAch() { addVisitAch(); const A = achGet(), n = ACH.filter(a => A[a[0]]).length;
    $('pf_achn').textContent = n + ' / ' + ACH.length;
    // por secciones, de lo básico a lo más difícil
    const SEC = [['Primeros pasos', ['primera', 'victoria', 'estilo', 'foto', 'bocinazos']], ['Carreras', ['sinnitro', 'remontada', 'record', 'vuelo', 'vuelco', 'ovejas', 'destrozos']],
      ['Campeonato', ['serie', 'torneo']], ['Modos extra', ['m_elim', 'm_bomba', 'm_zombi', 'm_poli', 'm_caco', 'm_kart', 'm_misil']], ['Modo libre', ['libre', 'rampero']], ['Grand Prix', ACH.filter(x => x[0].startsWith('gp_')).map(x => x[0])], ['Fórmula 1', ['f1_corre', 'f1_podio', 'f1_gana', 'f1_campeon', 'f1_todos']], ['Karting', ['k_corre', 'k_podio', 'k_gana', 'k_campeon', 'k_todos']], ['Drift', ['drift_10k', 'drift_combo', 'drift_100k', 'drift_todos']], ['Kanjo Loop', ['kj_corre', 'kj_gana', 'kj_limpio', 'kj_tt', 'kj_libre']], ['Motocross', ['mx_corre', 'mx_podio', 'mx_gana', 'mx_limpio', 'mx_salto', 'mx_saltos', 'mx_caballito', 'mx_online', 'mx_todos']], ['Destruction Derby', ['db_tira', 'db_gana', 'db_5']],
      ['Multijugador', ['fiesta', 'online', 'onlinewin']], ['Constancia', ['km100', 'veterano', 'garaje', 'turista']], ['Circuitos', ACH.filter(x => x[0].startsWith('v_')).map(x => x[0])]];
    const used = new Set(SEC.flatMap(x => x[1])); const rest = ACH.filter(x => !used.has(x[0])).map(x => x[0]); if (rest.length) SEC.push(['Otros', rest]);
    const card = a => `<div class="ach${A[a[0]] ? ' on' : ''}" title="${a[3]}"><span class="ai">${A[a[0]] ? achIco(a[1]) : '🔒'}</span><div><b>${a[2]}</b><span>${a[3]}</span></div></div>`;
    $('pf_ach').innerHTML = SEC.map(([t, ids]) => { const L = ids.map(id => ACH.find(x => x[0] === id)).filter(Boolean); if (!L.length) return '';
      return `<div class="achsec"><span>${t}</span> <small>${L.filter(a => A[a[0]]).length} / ${L.length}</small></div>` + L.map(card).join(''); }).join(''); }
  function renderStats() {
    const S = statsGet(), fav = Object.entries(S.veh || {}).sort((a, b) => b[1] - a[1])[0], hrs = (S.time || 0) / 3600;
    const cell = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    $('pf_stats').innerHTML = cell(S.races || 0, 'carreras') + cell(S.wins || 0, 'victorias') + cell(S.podiums || 0, 'podios') + cell(S.recLaps || 0, 'récords de vuelta') +
      cell(((S.km || 0)).toFixed(1), 'km recorridos') + cell(hrs >= 1 ? hrs.toFixed(1) + ' h' : Math.round(hrs * 60) + ' min', 'conduciendo') + cell(S.champs || 0, 'campeonatos ganados') + cell(fav ? (VEH_NAMES[fav[0]] || fav[0]) : '–', 'vehículo favorito');
    const R0 = []; for (const k of ST.keys()) { const m = k.match(/^brr_rec_(.+)_([A-Z0-9]+)_(\d+)$/); if (!m || recId(m[1]) !== m[1]) continue; m[1] = Object.keys(BRR.MAPAS || {}).find(q => BRR.MAPAS[q].rec === m[1]) || m[1];   /* (también los circuitos de GP, F1, karting y Kanjo Loop: su nombre lleva «~») */ try { const r = JSON.parse(ST.get(k)); if (r.lap) R0.push([m[1], m[2], r.lap, r.total, +m[3]]); } catch (e) { } }
    R0.sort((a, b) => a[0].localeCompare(b[0]) || a[2] - b[2]);
    { const kindOf = r => isKanjoLevel(r[0]) ? 'Kanjo Loop' : isKartLevel(r[0]) ? 'Karting' : isGPLevel(r[0]) ? (r[1] === 'F1' ? 'Fórmula 1' : 'Grand Prix') : r[0].includes('~') ? 'Circuitos propios' : 'Juego original';   // récords por modo
      const by = {}; for (const r of R0) { const key = kindOf(r) + '|' + r[0], b = by[key] || (by[key] = { lap: r, tot: null }); if (r[2] < b.lap[2]) b.lap = r; if (r[3] && (!b.tot || r[3] < b.tot[3])) b.tot = r; }
      const SECS = ['Juego original', 'Grand Prix', 'Fórmula 1', 'Karting', 'Kanjo Loop', 'Circuitos propios'];
      $('pf_recs').innerHTML = R0.length ? SECS.map(sec => { const ks = Object.keys(by).filter(k => k.startsWith(sec + '|')).sort(); if (!ks.length) return '';
        return '<h4 style="margin:10px 0 4px">' + esc(sec) + '</h4><table class="lbt">' + ks.map(key => { const b = by[key], id = b.lap[0], t = front && front.tracks.find(x => x.id === id); return `<tr><td>${esc(t ? tname(t) : id.split('~')[0])}${id.includes('~') ? '' : ' · ' + id}</td><td>vuelta ${fmt(b.lap[2])} <span class="small">(${VEH_NAMES[b.lap[1]] || b.lap[1]})</span></td><td>${b.tot ? 'carrera (' + b.tot[4] + ' v.) ' + fmt(b.tot[3]) + ' <span class="small">(' + (VEH_NAMES[b.tot[1]] || b.tot[1]) + ')</span>' : ''}</td></tr>`; }).join('') + '</table>'; }).join('') : 'Aún no tienes récords: ¡a correr!'; }
    if (0) $('pf_recs').innerHTML = R0.length ? '<table class="lbt">' + R0.map(r => `<tr><td>${esc(tname(front.tracks.find(t => t.id === r[0]) || { id: r[0] }))} · ${r[0]}</td><td>${VEH_NAMES[r[1]] || r[1]}</td><td>vuelta ${fmt(r[2])}</td><td>${r[3] ? 'carrera (' + r[4] + ' v.) ' + fmt(r[3]) : ''}</td></tr>`).join('') + '</table>' : 'Aún no tienes récords: ¡a correr!';
  }
  $('pf_tname').onchange = () => { opt.teamName = cleanTeamName($('pf_tname').value); save(); renderProfile(); renderHomeProf(); if (BRR_net.room) BRR_net.data(myData()); };
  $('pf_name').onchange = () => { opt.netName = $('pf_name').value.trim().slice(0, 20); BRR_net.p2p && (BRR_net.p2p.name = opt.netName || 'Piloto'); save(); renderHomeProf(); };
  let spinT = 0;
  let tallaT = 0;
  async function profSpin(team) { const tok = ++spinT; let m; try { m = await charMesh(mySpec(), team, false, false, hexRGB(opt.paint)); } catch (e) { return; } const cv = $('pf_view'), g = cv.getContext('2d'); let a = 0;
    const step = () => { if (tok !== spinT || view !== 'profile' || state !== 'menu') return; a += 0.03; const im = R.thumb(m.up, { size: 192, yaw: Math.PI + a, pitch: -0.1, dist: m.size * 1.85, target: [0, m.cy, 0], canvas: document.createElement('canvas') });
      g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); setTimeout(step, 50); }; step(); }
  // logo propio (PNG/JPG del jugador), guardado en el navegador como imagen de 40×40
  async function logoRGBAOf(v) {
    if (typeof v === 'string' && v.startsWith('x:')) v = (extraLogo(v.slice(2)) || {}).src || null;
    try { if (typeof v === 'string' && v.startsWith('data:image')) { if (v.length > 200000) return null; const im = new Image(); im.src = v; await im.decode(); if (im.width > 2048 || im.height > 2048) return null; const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 40, 40); return g.getImageData(0, 0, 40, 40).data; }
      if (typeof v === 'number' && orig) return await orig.logoRGBA(v); } catch (e) { } return null; }
  // logo propio en alta resolución (256×256) para la calcomanía del coche
  async function logoHiOf(v) {
    try { if (typeof v === 'string' && v.startsWith('data:image')) { if (v.length > 200000) return null; const im = new Image(); im.src = v; await im.decode(); if (im.width > 2048 || im.height > 2048) return null; const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
      const k = Math.min(N / im.width, N / im.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, (N - im.width * k) / 2, (N - im.height * k) / 2, im.width * k, im.height * k); return { w: N, h: N, data: new Uint8Array(g.getImageData(0, 0, N, N).data.buffer) }; } } catch (e) { } return null; }
  async function myLogoRGBA() {
    try {
      if (myLogoData()) { const im = new Image(); im.src = myLogoData(); await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = 40; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 40, 40); return g.getImageData(0, 0, 40, 40).data; }
      if (typeof opt.logo === 'number' && orig) return await orig.logoRGBA(opt.logo);
    } catch (e) { console.warn(e); }
    return null;
  }
  async function logoImgURL(team) { if (myLogoData()) return myLogoData(); return orig ? orig.logoURL(opt.logo || 0, team, hexRGB(opt.paint)).catch(() => null) : null; }
  async function renderHomeProf() {
    if (!front) return; const t = opt.team || 1, tok = (renderHomeProf.tok = (renderHomeProf.tok || 0) + 1);
    const u = await logoImgURL(t), body = await charURL(mySpec(), t).catch(() => null); if (tok !== renderHomeProf.tok) return;   // solo la última llamada pinta (evita el logo repetido)
    $('h_prof').innerHTML = `${body ? `<img class="hbody" src="${body}" style="background:${carColOpt()}33">` : front.heads && front.heads[t] ? `<img src="${front.heads[t]}" style="background:${TEAM[t].c}33;border-radius:50%">` : ''}<div><b style="color:${carColOpt()}">${esc(opt.netName || 'Piloto')}</b><br><span class="small" style="color:${carColOpt()}">${myTeamName() ? esc(myTeamName()) : 'Escudería ' + TEAM[t].n}</span></div>` + (u ? `<img src="${u}" style="border-radius:6px">` : '');   // el logo con sus propios colores (sin fondo del equipo)
  }
  // ---------- mods (guardados en el navegador) ----------
  async function modsGet() { return (await idbGet('mods')) || []; }
  async function modsSet(m) { await idbSet('mods', m); if (files) files.setMods(m.filter(x => x.on)); levelCars && Object.keys(levelCars).forEach(k => delete levelCars[k]); }
  async function renderMods() {
    const M = await modsGet();
    $('mod_list').innerHTML = M.length ? M.map((m, i) => `<div class="modrow"><label style="flex:1"><input type="checkbox" data-i="${i}" ${m.on ? 'checked' : ''}> <b>${esc(m.name)}</b> <span class="small">${m.files.length} archivos</span></label><button data-up="${i}" title="Subir">▲</button><button data-del="${i}">Borrar</button></div>`).join('') : 'Ninguno.';
    for (const c of document.querySelectorAll('#mod_list input')) c.onchange = async () => { const M2 = await modsGet(); M2[+c.dataset.i].on = c.checked; await modsSet(M2); sfx('BEEP4'); };
    for (const b of document.querySelectorAll('#mod_list [data-del]')) b.onclick = async () => { const M2 = await modsGet(); if (!await ask('¿Borrar el mod "' + M2[+b.dataset.del].name + '"?')) return; M2.splice(+b.dataset.del, 1); await modsSet(M2); renderMods(); };
    for (const b of document.querySelectorAll('#mod_list [data-up]')) b.onclick = async () => { const i = +b.dataset.up; if (!i) return; const M2 = await modsGet(); [M2[i - 1], M2[i]] = [M2[i], M2[i - 1]]; await modsSet(M2); renderMods(); };
  }
  $('mod_add').onclick = () => $('mod_input').click();
  $('mod_input').onchange = async e => {
    const list = [...e.target.files]; if (!list.length) return;
    const root = (list[0].webkitRelativePath || '').split('/')[0];
    const mod = { name: $('mod_name').value.trim() || root || 'Mod', on: true, files: list.map(f => ({ rel: (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, blob: f })) };
    const M = await modsGet(); M.push(mod); await modsSet(M); $('mod_msg').textContent = 'Mod "' + mod.name + '" instalado y activado (' + mod.files.length + ' archivos).'; $('mod_name').value = ''; e.target.value = ''; renderMods();
  };
  // ---------- contrareloj: clasificación local y online por circuito ----------
  const recId = id => BRR.cloud ? BRR.cloud.recId(id) : id;   // los mapas con el trazado rehecho guardan sus marcas con otro nombre (empiezan de cero)
  const lbKey = id => 'brr_lb_' + recId(id);
  const lbLocal = id => { try { return JSON.parse(ST.get(lbKey(id))) || []; } catch (e) { return []; } };
  function lbAddLocal(id, row) { const L = lbLocal(id), o = L.find(r => r.veh === row.veh && r.name === row.name); if (o) { if (row.lap < o.lap) Object.assign(o, row); } else L.push(row); L.sort((a, b) => a.lap - b.lap); ST.set(lbKey(id), JSON.stringify(L.slice(0, 10))); }
  let lbOnline = null;
  // clasificación online: buzones públicos (BRR.cloud); si hay servidor dedicado configurado, también se manda allí
  async function refreshLB() {
    const id = $('m_level').value, tok = refreshLB.tok = (refreshLB.tok || 0) + 1; $('d_lbsrc').textContent = '(conectando…)'; drawLB();
    let r = null; try { r = await BRR.cloud.lbGet(id); } catch (e) { }
    if (tok !== refreshLB.tok || $('m_level').value !== id) return;
    if (r && r.rows.length) lbOnline = r.rows; else if (!r || !r.online) lbOnline = lbOnline && lbOnline.level === id ? lbOnline : null;   // sin conexión: se conserva lo que ya se veía
    else lbOnline = [];
    if (lbOnline) lbOnline.level = id;
    $('d_lbsrc').textContent = r && r.online ? '(online)' : '(sin conexión: tus tiempos y los últimos vistos)'; drawLB();
  }
  function drawLB() {
    const id = $('m_level').value, mine = lbLocal(id).map(r => ({ ...r, name: r.name || 'Tú', pid: BRR.cloud && BRR.cloud.id })), on = lbOnline && lbOnline.level === id ? lbOnline : [];
    const best = new Map(); for (const r of on.concat(mine)) { const k = (r.pid || r.name) + '|' + (r.veh || ''); const o = best.get(k); if (!o || r.lap < o.lap) best.set(k, r); }
    const gpF1 = isGPLevel(id) ? $('m_veh').value === 'F1' : null;   /* GP y F1 usan los mismos circuitos: solo los tiempos del modo elegido */
    const rows = [...best.values()].filter(r => gpF1 === null || (r.veh === 'F1') === gpF1).sort((a, b) => a.lap - b.lap);
    const fr = new Set(frList().map(f => f.id)), me = BRR.cloud && BRR.cloud.id, tr = (r, i) => `<tr${r.pid === me ? ' class="me"' : fr.has(r.pid) ? ' class="fr"' : ''}><td>${i + 1}. ${fr.has(r.pid) ? '👫 ' : ''}${esc(r.name || '?')} <span class="small">${esc(VEH_NAMES[r.veh] || r.veh || '')}</span></td><td>${fmt(r.lap)}</td></tr>`;
    const extra = rows.map((r, i) => [r, i]).filter(([r, i]) => i >= 10 && (fr.has(r.pid) || r.pid === me)).slice(0, 6);   // tus amigos (y tú) aunque no estéis entre los 10 primeros
    $('d_lbt').innerHTML = rows.length ? rows.slice(0, 10).map(tr).join('') + (extra.length ? '<tr><td class="small">…</td><td></td></tr>' + extra.map(([r, i]) => tr(r, i)).join('') : '') : '<tr><td class="small">Aún no hay tiempos. ¡Sé el primero!</td></tr>';
  }
  async function lbSubmit(id, veh, lap, total) {
    const row = { name: opt.netName || 'Piloto', veh, lap, total, team: opt.team, t: Date.now() }; lbAddLocal(id, row);
    try { await BRR.cloud.lbPut(id, row); } catch (e) { }
    if (opt.netUrl && /^wss?:/.test(opt.netUrl) && BRR_net.connected && BRR_net.mode === 'server') BRR_net.send({ t: 'lbput', level: id, row });
  }
  // ---------- navegación con mando y flechas por cualquier menú (A aceptar, B atrás, cruceta/stick moverse) ----------
  const NAV_CLOSE = { picker: 'pk_cancel', gpm: 'gp_close', comm: 'cm_close', rplist: 'rpl_close', friends: 'fr_close', garage: 'gr_close', reto: 'rt_close', donate: 'dn_close' };   // ventanas encima del menú y el botón que las cierra
  const navOver = () => Object.keys(NAV_CLOSE).find(id => $(id) && !$(id).hidden);
  function navRoot() {
    for (const id of ['askdlg', 'padkb', 'namedlg', 'bienv', 'encu']) if (document.getElementById(id)) return document.getElementById(id);
    if (photo && !$('photo').hidden) return null;
    if (!$('optpanel').hidden) return $('optpanel');
    { const id = navOver(); if (id) return $(id); }
    if (state === 'results' && !$('results').hidden) return $('results');
    if (!$('vehpick').hidden) return $('vehpick');
    if (state === 'pause' || !$('pause').hidden) return $('pause');
    if (state === 'bye') return $('bye');
    if (BRR.editor3d && BRR.editor3d.isOpen()) return BRR.editor3d.homeEl();   // editor 3D abierto: el mando es suyo (salvo en su lista de mapas, que se maneja como el menú)
    if (state === 'menu') return $('menu');
    if (state === 'folder') return $('folder');
    return null;
  }
  const visible = el => !!(el.offsetParent || el.getClientRects().length) && !el.closest('[hidden]') && !el.disabled;
  const navList = root => [...root.querySelectorAll('button, select, input:not([type=file]), .tcard, .pitem, a[href], summary')].filter(visible);
  function navFocus(el) { if (!el) return; for (const x of document.querySelectorAll('.padfocus')) x.classList.remove('padfocus'); el.focus({ preventScroll: true }); if (navPadUsed) el.classList.add('padfocus'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function navFocusFirst(root) { if (!root || !navPadUsed) return; const L = navList(root); navFocus(L.find(e => e.classList.contains('on')) || L[0]); }
  function navMove(dir) {
    const root = navRoot(); if (!root) return; const L = navList(root); if (!L.length) return;
    let cur = document.activeElement; if (!L.includes(cur)) { navFocus(L[0]); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, med = (dir === 'up' || dir === 'down' ? a.height : a.width) / 2; let best = null, bs = 1e9;
    for (const e of L) { if (e === cur) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, dx = bx - ax, dy = by - ay;
      const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx, side = dir === 'up' || dir === 'down' ? Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(dx) * 0.15 : Math.max(0, b.top - a.bottom, a.top - b.bottom) + Math.abs(dy) * 0.6;   // (cuenta el hueco entre los dos, no la distancia entre centros: así no se salta los controles estrechos)
      if (along <= 12) continue; const sc = along + side * 2.2 + (along < med ? 1500 : 0);   /* lo que de verdad está a ese lado va primero: la tarjeta elegida se desplaza unos píxeles y la de debajo parecía quedar a su izquierda (no se podía volver) */ if (sc < bs) { bs = sc; best = e; } }
    if (best) { navFocus(best); sfx('BEEP3'); }
  }
  function navAdjust(el, d) {   // izquierda/derecha cambian selects y deslizadores
    if (el.tagName === 'SELECT') { const opts = [...el.options].filter(o => !o.hidden); let i = opts.indexOf(el.selectedOptions[0]) + d; if (i < 0 || i >= opts.length) return false; el.value = opts[i].value; el.dispatchEvent(new Event('change')); sfx('BEEP3'); return true; }
    if (el.type === 'range') { el.value = +el.value + d * (+el.step || Math.max(1, (el.max - el.min) / 20)); el.dispatchEvent(new Event('input')); return true; }
    return false;
  }
  // con mando no hay teclado: uno en pantalla para escribir (nombre, códigos, chat…) y una paleta para los colores
  function padKb(el) {
    const color = el.type === 'color', d = document.createElement('div'); d.id = 'padkb'; let v = el.value, up = !v || /code|fr_add/.test(el.id);
    const max = el.maxLength > 0 ? el.maxLength : 200, row = () => ['1234567890', 'qwertyuiop', 'asdfghjklñ', 'zxcvbnm-_.', ":/@!?,'()+"].join('').split(''), lab = (el.closest('div,label') && el.closest('.grrow,.series,div').querySelector('h3,label,b') || {}).textContent || '';
    const end = ok => { d.remove(); if (ok && el.isConnected) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } sfx(ok ? 'BEEP4' : 'BEEP2'); if (el.isConnected) navFocus(el); };
    const COL = ['#ffffff', '#c8ccd2', '#8a9099', '#3a3f48', '#101114', '#e23b3b', '#a01818', '#ff6a3a', '#ff8a1f', '#ffb020', '#f2d230', '#fff27a', '#b8e03a', '#3bb54a', '#14702a', '#19c8a0', '#22d3ee', '#4aa8ff', '#2f6fe0', '#1a2f8a', '#6a4dff', '#9b4dff', '#d24dff', '#ff5fb0', '#ff2f7a', '#8a5a34', '#c9a26a', '#f3e3c0'];
    d.innerHTML = '<div class="card"><h3 style="margin:0 0 8px"></h3>' + (color ? `<div class="pkc" data-notr>${COL.map(c => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}</div><button data-x="no" style="width:100%;margin-top:12px">Cancelar</button>`
      : `<div class="pkv" data-notr></div><div class="pkg" data-notr></div><div class="grid3" style="margin-top:8px"><button data-x="up">⇧ Mayúsculas</button><button data-x="sp">Espacio</button><button data-x="del">⌫ Borrar</button></div><div class="grid2" style="margin-top:8px"><button class="main" data-x="ok">Aceptar</button><button data-x="no">Cancelar</button></div>`) + '</div>';
    document.body.appendChild(d); d.querySelector('h3').textContent = el.placeholder || lab.trim() || (color ? 'Color' : 'Escribe');
    const show = () => { if (color) return; d.querySelector('.pkv').textContent = el.type === 'password' ? '•'.repeat(v.length) : v; for (const b of d.querySelectorAll('.pkg button')) b.textContent = up ? b.dataset.k.toUpperCase() : b.dataset.k; };
    if (!color) d.querySelector('.pkg').innerHTML = row().map(k => `<button data-k="${k}"></button>`).join('');
    d.key = k => { if (k === 'ok') return end(true); if (k === 'no') return end(false); if (k === 'up') up = !up; else if (k === 'del') v = [...v].slice(0, -1).join(''); else if (v.length < max) { const cap = up && !/code|fr_add/.test(el.id); v += k === 'sp' ? ' ' : up ? k.toUpperCase() : k; if (cap) up = false; } show(); };
    d.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) { v = b.dataset.c; end(true); } else d.key(b.dataset.x || b.dataset.k); };
    show(); navFocus(d.querySelector(color ? `[data-c="${v}"]` : '[data-k="q"]') || d.querySelector('button'));
  }
  // preguntas de sí o no dentro del juego (las del navegador no se pueden contestar con el mando)
  function ask(q) { return new Promise(ok => { const d = document.createElement('div'); d.id = 'askdlg'; d.innerHTML = '<div class="card"><p style="margin:0 0 16px;font-size:17px"></p><div class="grid2"><button class="main" data-r="1">Sí</button><button data-r="0">No</button></div></div>'; d.querySelector('p').textContent = q;
    const back = document.activeElement; d.end = r => { d.remove(); if (back && back.isConnected) navFocus(back); ok(r); }; d.onclick = e => { const b = e.target.closest('button'); if (b) d.end(b.dataset.r === '1'); }; document.body.appendChild(d); navFocus(d.querySelector('[data-r="0"]')); }); }
  function navBack() {
    { const a = $('askdlg'), k = $('padkb'), n = $('namedlg'); if (a) { a.end(false); return; } if (k) { k.key('no'); return; } if (n) { $('namedlg_ok').click(); return; } if ($('bienv')) { $('bienv').atras(); return; } if ($('encu')) { $('encu').atras(); return; } }
    if (!$('optpanel').hidden) { $('optpanel').hidden = true; sfx('BEEP2'); navFocusFirst(navRoot()); return; }
    { const id = navOver(); if (id) { $(NAV_CLOSE[id]).click(); return; } }
    if (!$('vehpick').hidden) { $('vp_back').click(); return; }
    if (state === 'menu' && !$('n_new').hidden && !$('pane_online').hidden && visible($('n_cancel'))) { $('n_cancel').click(); return; }
    if (state === 'pause' || !$('pause').hidden) { togglePause(); return; }
    if (state === 'results' && !$('results').hidden) { $('r_menu').click(); return; }
    if (state === 'menu' && view !== 'home') { sfx('BEEP2'); go('back'); }
  }
  function navPress() { const el = document.activeElement; if (!el || !navRoot() || !navRoot().contains(el)) return;
    if (el.tagName === 'SELECT') { if (!el.options.length) return; navAdjust(el, 1) || (el.value = el.options[0].value, el.dispatchEvent(new Event('change'))); return; }   /* (desplegable vacío: nada) */
    if (el.tagName === 'INPUT' && el.type === 'range') return;
    if (el.tagName === 'INPUT' && el.type !== 'checkbox') { if (navPadUsed) { sfx('BEEP4'); padKb(el); } else el.focus(); return; }
    sfx('BEEP4'); el.click(); }
  // el foco del mando no se pierde: si la pantalla se redibuja o se cierra una ventana, vuelve al mismo sitio (o al más parecido)
  const navMem = new Map();
  function navKeep(root) { const a = document.activeElement, k = root.id || 'x'; if (a && a !== root && root.contains(a) && visible(a)) { const L = navList(root), i = L.indexOf(a); if (i >= 0) navMem.set(k, { el: a, id: a.id, i }); return; }
    const L = navList(root), m = navMem.get(k); if (!L.length) return; navFocus(m ? (m.el.isConnected && L.includes(m.el) ? m.el : m.id && L.find(e => e.id === m.id) || L[Math.min(m.i, L.length - 1)]) : L.find(e => e.classList.contains('on')) || L[0]); }
  let navHintT = '';
  function navHint(root) { let h = $('padhint'); const on = !!(root && navPadUsed); if (!h) { if (!on) return; h = document.createElement('div'); h.id = 'padhint'; document.body.appendChild(h); } h.hidden = !on; if (!on) return;
    const t = root.id === 'padkb' && root.querySelector('.pkg') ? [['A', 'Elegir'], ['X', 'Borrar'], ['Y', 'Espacio'], ['Menú', 'Aceptar'], ['B', 'Cancelar']] : [['A', 'Elegir'], ['B', 'Volver'], ...(root.id === 'optpanel' ? [['LB RB', 'Pestaña']] : state === 'menu' && root.id === 'menu' && VIEWS[view] && VIEWS[view].pane === 'quick' ? [['LB RB', 'Circuito'], ['Menú', 'Correr']] : state === 'menu' && root.id === 'menu' && view === 'home' ? [['X', 'Opciones']] : []), ['R', 'Desplazar']];
    const k = JSON.stringify(t); if (k !== navHintT) { navHintT = k; h.innerHTML = t.map(([b, n]) => `<span><b data-notr>${b}</b><span>${n}</span></span>`).join(''); } }
  // repetición con mando: A pausa · B salir · ←→ atrás/adelante · LB/RB otro coche · Y cámara · X velocidad
  let navRpB = {};
  function navReplay(b) { const was = navRpB; navRpB = b; if (state !== 'replay' || !rp) return; const e = i => b[i] && !was[i], c = id => { const x = $(id); if (x && !x.hidden && x.onclick) x.onclick(); };
    if (e(0)) c('rp_play'); else if (e(1)) c('rp_exit'); else if (e(14)) c('rp_back'); else if (e(15)) c('rp_fwd'); else if (e(4)) c('rp_prev'); else if (e(5)) c('rp_next'); else if (e(3)) c('rp_cam'); else if (e(2)) c('rp_speed'); }
  function navScroll(root, y) { let e = document.activeElement; const can = x => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY); while (e && e !== document.body && !can(e)) e = e.parentElement; if (!e || e === document.body) e = [root, ...root.querySelectorAll('.card,.tlist,.tcol,.detail,.pane')].find(x => can(x)); if (e) e.scrollTop += y * 16; }
  let navPadUsed = false, navPrev = {}, navHold = { d: null, t: 0 };
  function navPoll() {
    requestAnimationFrame(navPoll);
    const root = navRoot(), P = pads();
    // sin menú en pantalla (en carrera) se siguen apuntando los botones pulsados: así el mismo Start que abre la pausa no la vuelve a cerrar
    if (!root || (orig && orig.on) || !$('splobby').hidden) { const b0 = {};   /* (pantalla partida: cada mando maneja su recuadro, no el menú) */ for (const gp of P) gp.buttons.forEach((b, i) => { if (b.pressed) b0[i] = true; }); navPrev = b0; navHint(null); if (photo && b0[1] && !navPhB && !$('photo').hidden) togglePhoto(); navPhB = !!b0[1]; navReplay(b0); return; }
    if (!P.length) { navHint(null); return; } for (const gp of P) padSeen(gp);
    const now = performance.now(), btn = {}; let dir = null;
    for (const gp of P) { gp.buttons.forEach((b, i) => { if (b.pressed) btn[i] = true; });
      const I0 = padSeen(gp), rel = i => { const v = gp.axes[i] || 0, r = I0.ax[i] || 0; return Math.abs(r) > 0.5 ? 0 : v; };   /* ejes que en reposo están en un extremo (pedales): no mueven el menú */
      const x = rel(0), y = rel(1); if (Math.abs(x) > 0.6 || Math.abs(y) > 0.6) dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'); }
    if (btn[12]) dir = 'up'; if (btn[13]) dir = 'down'; if (btn[14]) dir = 'left'; if (btn[15]) dir = 'right';
    const edge = i => btn[i] && !navPrev[i]; navHint(root);
    { const I = P.map(g => [g, padSeen(g)]).map(([g, q]) => Math.abs(q.ax[3] || 0) > 0.5 || g.mapping !== 'standard' ? 0 : g.axes[3] || 0).find(v => Math.abs(v) > 0.25); if (I && navPadUsed) navScroll(root, I); }
    if (navPadUsed && !(BRR.editor3d && BRR.editor3d.isOpen())) navKeep(root);
    if (Object.keys(btn).length || dir) { if (!navPadUsed) { navPadUsed = true; if (!root.contains(document.activeElement)) { navFocusFirst(root); navPrev = btn; return; } } }
    if (dir) { if (navHold.d !== dir || now > navHold.t) { const el = document.activeElement;
        if ((dir === 'left' || dir === 'right') && el && root.contains(el) && (el.tagName === 'SELECT' || el.type === 'range') && navAdjust(el, dir === 'left' ? -1 : 1)) { }
        else navMove(dir);
        navHold.t = now + (navHold.d === dir ? 110 : 380); navHold.d = dir; } } else navHold.d = null;
    if (root.id === 'padkb' && root.querySelector('.pkg')) { if (edge(2)) root.key('del'); if (edge(3)) root.key('sp'); if (edge(9)) { root.key('ok'); navPrev = btn; return; } }
    if (root.id === 'optpanel' && (edge(4) || edge(5))) { const T = [...document.querySelectorAll('#optpanel .otabs button')].filter(visible), i = T.findIndex(b => b.classList.contains('on')), n = T[(i + (edge(5) ? 1 : -1) + T.length) % T.length]; if (n) { n.click(); navFocus(n); } navPrev = btn; return; }
    if (edge(9) && root.id === 'menu' && state === 'menu' && VIEWS[view] && VIEWS[view].pane === 'quick' && visible($('go'))) { navPrev = btn; sfx('BEEP4'); $('go').click(); return; }
    if (edge(0)) { navPrev = btn; navPress(); } else if (edge(1)) { navPrev = btn; navBack(); }
    if (edge(9) && state === 'pause' && performance.now() - pauseAt > 250) togglePause();
    if (edge(2) && root.id === 'menu' && state === 'menu' && view === 'home') go('options');
    if (state === 'menu' && VIEWS[view] && VIEWS[view].pane === 'quick' && root.id === 'menu' && (edge(4) || edge(5)) && front) {   // LB/RB: circuito anterior/siguiente (la bola gira)
      const T = front.tracks, i = T.findIndex(t => t.id === $('m_level').value), n = T[(i + (edge(5) ? 1 : -1) + T.length) % T.length]; sfx('BEEP3'); selectTrack(n.id, false);
      const c = document.querySelector(`#tracks .tcard[data-id="${n.id}"]`); if (c) navFocus(c); }
    navPrev = btn;
  }
  requestAnimationFrame(navPoll);
  addEventListener('mousemove', () => { if (navPadUsed) { navPadUsed = false; navHint(null); for (const x of document.querySelectorAll('.padfocus')) x.classList.remove('padfocus'); } });
  addEventListener('keydown', e => {
    if (!navRoot() || (orig && orig.on)) return; const el = document.activeElement, typing = el && el.tagName === 'INPUT' && !['checkbox', 'range'].includes(el.type);
    const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
    if (m && (!typing || m === 'up' || m === 'down')) { e.preventDefault(); if ((m === 'left' || m === 'right') && el && (el.tagName === 'SELECT' || el.type === 'range') && navAdjust(el, m === 'left' ? -1 : 1)) return; navMove(m); }
    if (e.code === 'Backspace' && !typing && state === 'menu') navBack();
    if (e.code === 'Enter' && el && el.classList && (el.classList.contains('tcard') || el.classList.contains('pitem'))) el.click();
  });
  // torneo: series en orden, hay que ganar 'need' carreras de la serie para pasar a la siguiente; puntos 10-5-3-2-1-0
  const TKEY = 'brr_tourn';
  const tget = () => { let T; try { T = JSON.parse(ST.get(TKEY)) || null; } catch (e) { T = null; } if (!T || !front || !front.series || !front.series.length) return T;
    /* progreso guardado que ya no encaja con las series actuales (serie o carrera de más): se ajusta en vez de romper el botón */
    if (!(T.series >= 0)) T.series = 0; if (T.series >= front.series.length) { T.series = front.series.length - 1; T.over = true; }
    const se = front.series[T.series]; if (!se || !se.use || !(T.idx >= 0) || T.idx >= se.use.length) { T.idx = se && se.use ? Math.max(0, Math.min(T.idx | 0, se.use.length - 1)) : 0; } return T; };
  const tset = T => ST.set(TKEY, JSON.stringify(T));
  const tnew = () => ({ series: 0, idx: 0, wins: 0, pts: {}, done: {}, over: false });
  function renderTourn() {
    if (!front || !front.series.length) { $('t_list').innerHTML = '<p>No encuentro TOURN.WAP en la carpeta.</p>'; return; }
    const T = tget() || tnew();
    $('t_list').innerHTML = front.series.map((se, i) => {
      const st = i < T.series ? 'Superada' : i === T.series ? (T.over ? 'Completada' : `Carrera ${Math.min(T.idx + 1, se.use.length)} de ${se.use.length} · gana la serie para pasar`) : 'Bloqueada';
      return `<div class="series${i === T.series ? ' cur' : ''}"><h3>Serie ${i + 1}<small>${st}</small></h3><div class="row4">` + se.use.map((id, k) => {
        const t = front.tracks.find(x => x.id === id) || { id }, r = T.done[id];
        return card(t, (i > T.series ? '<div class="lock">🔒</div>' : '') + (r ? `<div class="won">${r}º</div>` : '') + (i === T.series && k === T.idx && !T.over ? '<div class="won" style="background:var(--red);color:#fff">SIGUIENTE</div>' : ''));
      }).join('') + '</div></div>';
    }).join('');
    const pts = Object.entries(T.pts).sort((a, b) => b[1] - a[1]);
    $('t_info').innerHTML = pts.length ? '<label class="row">Clasificación de la serie</label>' + pts.map(([tm, p]) => `<div style="display:flex;justify-content:space-between;align-items:center;margin:2px 0"><span>${headImg(tm, 26)}${+tm === +($('t_team').value) ? 'Tú' : 'Equipo ' + TEAM[tm].n}</span><b>${p}</b></div>`).join('') : '';
    $('t_go').textContent = T.over ? '¡Torneo completado!' : 'Siguiente carrera: ' + tname(front.tracks.find(x => x.id === front.series[T.series].use[T.idx]));
    $('t_go').disabled = T.over;
    if (globeT) { const nt = front.tracks.find(x => x.id === front.series[T.series].use[T.idx]); if (nt && !(nt.planet > 0)) { globeT.sel = globeT.marks.find(m => m.id === nt.id); globeT.focus(nt.lon, nt.lat); } }
  }
  $('t_reset').onclick = async () => { if (await ask('¿Empezar un torneo nuevo? Se pierde el progreso.')) { tset(tnew()); renderTourn(); } };
  $('t_go').onclick = () => {
    if (!front || !front.series || !front.series.length) return;   // (aún no han cargado los datos del juego)
    const T = tget() || tnew(); if (T.over || !front.series[T.series]) return; tset(T);
    const id = front.series[T.series].use[T.idx], t = front.tracks.find(x => x.id === id);
    if (audio) audio.init(); tourMode = true; opt.rivals = 5; opt.diff = +$('t_diff').value;
    startRace(id, (t && t.cars && t.cars[0]) || 'JEEP', +$('t_team').value, 0);
  };
  function tournResult(myPos) {
    // cada serie es un campeonato: se corren TODAS sus carreras y suman puntos repartidos (25-18-15-12-10-8-6-4-2-1).
    // Al terminar la serie, el que más puntos tenga gana; si eres tú, pasas a la siguiente serie, si no, la repites
    const T = tget() || tnew(), se = front.series[T.series], id = se.use[T.idx], P = GP_PTS, me = +$('t_team').value || opt.team || 1;
    order.forEach((o, i) => { T.pts[o.car.team] = (T.pts[o.car.team] || 0) + (P[i] || 0); });
    T.done[id] = myPos; if (myPos === 1) T.wins++; T.idx++;
    const st = Object.entries(T.pts).sort((a, b) => b[1] - a[1]), pos = st.findIndex(x => +x[0] === me) + 1, mine = T.pts[me] || 0;
    let msg = `Serie ${T.series + 1}: carrera ${T.idx} de ${se.use.length} · +${P[myPos - 1] || 0} puntos, vas ${pos}º con ${mine}.`;
    if (T.idx >= se.use.length) {
      if (pos === 1) { T.series++; T.idx = 0; T.wins = 0; T.pts = {}; msg = `¡Campeón de la serie con ${mine} puntos!` + (T.series >= front.series.length ? ' ¡HAS GANADO EL TORNEO!' : ` Pasas a la serie ${T.series + 1}.`); achUnlock('serie');
        if (T.series >= front.series.length) { achUnlock('torneo'); T.over = true; T.series = front.series.length - 1; statsAdd(S => S.champs = (S.champs || 0) + 1); } }
      else { T.idx = 0; T.wins = 0; T.pts = {}; for (const u of se.use) delete T.done[u]; msg = `Serie terminada: quedas ${pos}º con ${mine} puntos. Hay que ganarla para pasar: repite la serie ${T.series + 1}.`; } }
    tset(T); return msg;
  }
  // ---------- pantalla partida: un recuadro por jugador (uno por mando conectado) con su coche girando, equipo, color, logo, llantas y claxon ----------
  let splitCfg = null, splLoop = 0;
  const SPL_FIELDS = ['veh', 'team', 'paint', 'logo', 'rim', 'horn'];
  const splLogos = () => [...Array.from({ length: BRR.NLOGOS() }, (_, i) => ({ v: i, n: 'Logo ' + (i + 1) })), ...(BRR.LOGOS_EXTRA || []).map(l => ({ v: 'x:' + l.id, n: l.n }))];
  const splDev = (i, n) => { const P = pads(), cnt = P.filter(g => padSeen(g).active).length || P.length, kbN = Math.min(2, Math.max(0, n - cnt)); return i < kbN ? (kbN === 1 ? '⌨️ Teclado' : i === 0 ? '⌨️ Teclado (flechas)' : '⌨️ Teclado (WASD)') : '🎮 Mando ' + (i - kbN + 1); };
  const splThumbCache = new Map();
  async function splThumb(veh, team, paint, rim) {   // la carrocería con sus ruedas, como en el menú original
    const level = $('m_level').value, key = [veh, team, paint, rim, level].join('|'); let up = splThumbCache.get(key);
    if (!up) { const A = await files.archive(String(level).split('~')[0] + '.LEV'), colk = [...A.keys()].find(k => k.endsWith('.COL'));
      const fake = { pal: BRR.pal6((colk && !/^RIG/i.test(String(level)) ? A.get(colk) : (await files.archive('ALWAYS.WAP')).get('DEFAULT.COL')).subarray(0, 768)), find: n => A.get(n) || null };
      const gar = { ...garCfg(veh), rim, paint }, d = await BRR.loadVehicle(files, veh, fake, team, { paint: hexRGB(paint), gar }), rw = rimWheels(d, gar);
      if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]);
      const parts = d.wheels.map((w, i) => d.wheelMeshes[i] ? { b: (rw && rw[i]) || R.upload(d.wheelMeshes[i]), W: BRR.M4.fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(r => r.map(v => v * (d.wheelK || 1))), w.dx != null ? [w.dx, w.dy ?? (w.dk1 ? w.dy0 + (w.c[1] - w.dy0) * w.dk1 : w.c[1]), w.dz ?? w.c[2]] : w.c) } : null).filter(Boolean);
      let ext = Math.max(d.box.h[0], d.box.h[2]); for (const g of d.mesh.groups.values()) for (let i = 0; i < g.pos.length; i += 3) ext = Math.max(ext, Math.abs(g.pos[i]), Math.abs(g.pos[i + 2]));
      up = { body: R.upload(d.mesh), parts, len: ext * 2 }; splThumbCache.set(key, up); if (splThumbCache.size > 40) splThumbCache.delete(splThumbCache.keys().next().value); }
    return up; }
  function splDefaults(i) { const P = opt.splitP || (opt.splitP = []); const cars = [...$('m_veh').options].map(o => o.value), T = [opt.team || 1, ...[1, 2, 3, 4, 5, 6].filter(t => t !== (opt.team || 1))][i % 6];
    const d = P[i] || (i === 0 ? { veh: $('m_veh').value, team: opt.team || 1, paint: opt.paint || '', logo: opt.logo ?? 0, rim: garCfg($('m_veh').value).rim || 'orig', horn: opt.horn || 'normal' } : { veh: cars[0], team: T, paint: '', logo: i % 13, rim: 'orig', horn: ['aguda', 'grave', 'payaso', 'claxon', 'trombon', 'camion', 'boing', 'laser'][i % 8] });
    if (!cars.includes(d.veh)) d.veh = cars.includes($('m_veh').value) ? $('m_veh').value : cars[0]; P[i] = d; return d; }
  function splRender() {
    const n = splitCfg.n, cars = [...$('m_veh').options].map(o => [o.value, o.textContent]), opt2 = (L, v) => L.map(([k, t]) => `<option value="${esc(String(k))}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
    $('spl_grid').innerHTML = Array.from({ length: n }, (_, i) => { const d = splDefaults(i), on = splitCfg.ready[i];
      return `<div class="spl" data-i="${i}" style="border:2px solid ${on ? '#3bb54a' : 'var(--line)'};border-radius:12px;padding:10px;background:rgba(0,0,0,.25)">
        <div style="display:flex;justify-content:space-between;align-items:center"><b style="color:${d.paint || TEAM[d.team].c}">Jugador ${i + 1}</b><span class="small" data-notr>${splDev(i, n)}</span></div>
        <canvas class="spl_cv" width="220" height="140" style="width:100%;height:auto;display:block"></canvas>
        ${[['veh', 'Coche', cars], ['team', 'Equipo', [1, 2, 3, 4, 5, 6].map(t => [t, TEAM[t].n])], ['paint', 'Color', [['', 'El del equipo'], ['#e23b3b', 'Rojo'], ['#2f6fe0', 'Azul'], ['#3bb54a', 'Verde'], ['#f2d230', 'Amarillo'], ['#ff8a1f', 'Naranja'], ['#9b4dff', 'Morado'], ['#ff5fb0', 'Rosa'], ['#f4f4f4', 'Blanco'], ['#202024', 'Negro'], ['#9aa3ad', 'Plata']]],
          ['logo', 'Logo', splLogos().map(l => [l.v, l.n])], ['rim', 'Llantas', Object.entries(RIM_STYLES)], ['horn', 'Claxon', BRR.HORNS.filter(h => h.id !== 'propia').map(h => [h.id, h.n])]]
          .map(([f, lab, L], k) => `<label class="row" style="margin:4px 0 0;display:flex;gap:6px;align-items:center;${splitCfg.sel[i] === k ? 'color:#ffd23f' : ''}"><span style="width:62px;flex:none">${lab}</span><select data-f="${f}" style="flex:1;min-width:0">${opt2(L, d[f])}</select></label>`).join('')}
        <button class="spl_ok" style="margin-top:8px;width:100%">${on ? '✔ Listo' : 'Listo'}</button></div>`; }).join('');
    for (const el of document.querySelectorAll('#spl_grid .spl')) { const i = +el.dataset.i;
      for (const s of el.querySelectorAll('select')) s.onchange = () => { const d = opt.splitP[i], f = s.dataset.f; d[f] = f === 'team' ? +s.value : f === 'logo' ? (/^\d+$/.test(s.value) ? +s.value : s.value) : s.value; save(); if (f === 'horn' && audio) { audio.init(); BRR.playHorn(audio, d.horn, 1, 0.7, { dur: 0.6 }); } splRender(); };
      el.querySelector('.spl_ok').onclick = () => { splitCfg.ready[i] = !splitCfg.ready[i]; splRender(); }; }
    $('spl_less').disabled = n <= 2; $('spl_more').disabled = n >= 8;
  }
  function openSplitLobby() {
    const P = pads(), cnt = P.filter(g => padSeen(g).active).length || P.length;
    splitCfg = { n: Math.max(2, Math.min(8, Math.max(cnt, +$('m_players').value || 2))), ready: [], sel: [], pads: cnt, prev: {} }; $('splobby').hidden = false; splRender();
    const tok = ++splLoop; let a = 0;
    const loop = async () => { if (tok !== splLoop || $('splobby').hidden) return; a += 0.025;
      // nuevos mandos: otro recuadro
      const P2 = pads(), c2 = P2.filter(g => padSeen(g).active).length || P2.length; if (c2 > splitCfg.pads && splitCfg.n < 8) { splitCfg.n = Math.min(8, Math.max(splitCfg.n, c2)); splitCfg.pads = c2; splRender(); } splitCfg.pads = c2;
      // cada mando maneja su recuadro: ↑↓ campo, ←→ valor, A listo
      const n = splitCfg.n, kbN = Math.min(2, Math.max(0, n - c2)), act = P2.filter(g => padSeen(g).active), L = (act.length ? act : P2).slice().sort((x, y) => x.index - y.index);
      L.forEach((g, k) => { const i = kbN + k; if (i >= n) return; const pv = splitCfg.prev[g.index] || {}, b = j => !!(g.buttons[j] && g.buttons[j].pressed), ax = g.axes || [], st = { x: b(1), u: b(12) || ax[1] < -0.6, d: b(13) || ax[1] > 0.6, l: b(14) || ax[0] < -0.6, r: b(15) || ax[0] > 0.6, a: b(0), s: b(9) };
        const el = document.querySelector(`#spl_grid .spl[data-i="${i}"]`); if (el && splitCfg.prev[g.index]) {   /* (el botón con el que se ha entrado aún está pulsado: no cuenta) */ let k2 = splitCfg.sel[i] || 0;
          if (st.u && !pv.u) { splitCfg.sel[i] = Math.max(0, k2 - 1); splRender(); } if (st.d && !pv.d) { splitCfg.sel[i] = Math.min(5, k2 + 1); splRender(); }
          if ((st.l && !pv.l) || (st.r && !pv.r)) { const s = el.querySelectorAll('select')[splitCfg.sel[i] || 0]; if (s) { s.selectedIndex = (s.selectedIndex + (st.r ? 1 : -1) + s.options.length) % s.options.length; s.onchange(); } }
          if (st.x && !pv.x) { if (splitCfg.ready[i]) { splitCfg.ready[i] = false; splRender(); } else { navPrev[1] = true; $('spl_back').click(); return; } }
          if (st.a && !pv.a) { splitCfg.ready[i] = !splitCfg.ready[i]; splRender(); } if (st.s && !pv.s) $('spl_go').click(); }
        splitCfg.prev[g.index] = st; });
      // los coches girando
      const cvs = document.querySelectorAll('#spl_grid .spl_cv');
      for (let i = 0; i < cvs.length; i++) { const d = opt.splitP[i]; if (!d) continue; try { const up = await splThumb(d.veh, d.team, d.paint || null, d.rim); if (tok !== splLoop) return; const cv = R.thumb([...up.body], { size: 192, yaw: a + i * 0.7, pitch: -0.3, dist: up.len * 2.1, target: [0, 0, 0], canvas: document.createElement('canvas'), parts: up.parts }); const g2 = cvs[i].getContext('2d'); g2.clearRect(0, 0, 220, 140); g2.drawImage(cv, 0, (cv.height - cv.width * 140 / 220) / 2, cv.width, cv.width * 140 / 220, 0, 0, 220, 140); } catch (e) { } }
      requestAnimationFrame(loop); };
    loop();
  }
  $('spl_back').onclick = () => { $('splobby').hidden = true; splLoop++; };
  $('spl_less').onclick = () => { splitCfg.n = Math.max(2, splitCfg.n - 1); splRender(); };
  $('spl_more').onclick = () => { splitCfg.n = Math.min(8, splitCfg.n + 1); splRender(); };
  $('spl_go').onclick = () => { $('splobby').hidden = true; splLoop++; $('m_players').value = String(splitCfg.n); splitCfg.go = true; $('go').click(); };
  $('go').onclick = () => {
    if (qmode === 'split' && !(splitCfg && splitCfg.go)) { openSplitLobby(); return; }
    if (splitCfg) splitCfg.go = false;
    if (qmode === 'gp' || qmode === 'f1' || qmode === 'kart' || qmode === 'drift') { const id = String($('m_level').value).split('~')[1]; if (qmode === 'drift') { if (DRIFT_CARS.includes($('m_veh').value)) { opt.driftCar = $('m_veh').value; save(); } driftStart(id); return; }
      opt.gpLaps = +$('m_laps').value; opt.gpRiv = +$('m_rivals').value; opt.gpDiff = +$('m_diff').value; save(); const C = opt[chK()]; if (C && !C.done && C.i < C.list.length && C.list[C.i] === id) { delete opt[chK()]; save(); } gpStart(id); return; }   // carrera suelta: no cuenta para el campeonato
    const KJ = qmode === 'kanjo', kjT = KJ ? (opt.kjType = $('m_kjtype').value) : ''; if (KJ) opt.kjTraffic = $('m_kjtraf').value; if (KJ) opt.kjLaps = Math.max(1, +$('m_laps').value || 1);
    tourMode = false; ttMode = qmode === 'tt' || kjT === 'tt'; freeMode = qmode === 'free'; kjLibre = kjT === 'libre';   /* Kanjo libre: como una carrera sin fin (con el Cívico, sin rampas ni cambios de coche) */ if (audio) audio.init();
    if (!ttMode && !freeMode) { opt.rivals = +$('m_rivals').value; opt.diff = +$('m_diff').value; }
    const pl = qmode === 'split' ? Math.max(2, +$('m_players').value) : 1; if (qmode === 'split') opt.players = pl; save();
    crazyPick = ttMode || freeMode || KJ ? 'normal' : $('m_crazy').value; if (crazyPick === 'drift' || crazyPick === 'gp' || (qmode === 'mx' && crazyPick === 'kart')) crazyPick = 'normal';
    if (qmode === 'split') { const k = (front.tracks.find(t => t.id === $('m_level').value) || {}).kind; if (k === 'drift') crazyPick = 'drift'; if (k === 'derby') opt.dbTime = opt.dbTime || 300; }   /* pantalla partida en un circuito de drift: modo drift */
    if (qmode === 'derby') { crazyPick = 'derby'; opt.dbTime = +$('m_dbtime').value || 300; save(); }   /* Destruction Derby: sin vueltas, el último que quede arriba */
    startRace($('m_level').value, $('m_veh').value, +$('m_team').value, freeMode || kjLibre || (crazyPick !== 'normal' && crazyPick !== 'kart') ? 99 : +$('m_laps').value, pl);
  };

  // ======================= carrera (1 a 4 jugadores en pantalla partida) =======================
  // Cada jugador humano tiene su coche, su carrera, su cámara, su marcador y su mando/teclado.
  // (La entrada de cada jugador pasa por un "control" — el día de mañana un jugador en red será otro tipo de control.)
  let humans = [];
  const NAMES = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7', 'J8'];
  function newHuman(i, c, rc, team) {
    const el = $('phud_t').content.firstElementChild.cloneNode(true); $('phuds').appendChild(el);
    const q = k => el.querySelector('.' + k);
    return { i, car: c, race: rc, team, hud: el, q, msgT: 0, cam: { init: false, posInit: false, pos: [0, 0, 0], yaw: 0, look: [0, 0, 0], lookYaw: 0, lookPitch: 0, up: [0, 1, 0] },
      inp: null, nPrev: false, padPrev: {}, steerKb: 0, snd: {}, done: false };
  }
  async function startRace(level, veh, team, laps = opt.laps, nPlayers = 1, net = null) {
    if (!net && crazyPick === 'kart' && !ttMode && !freeMode && files.has('MINI.VHC') && opt.kartVeh !== 'otro') veh = 'KART';   // modo kart: el go-kart (se conduce como un coche normal)
    { const g0 = !laps && [...(BRR.GP_TRACKS || []), ...(BRR.KART_TRACKS || [])].find(g => level.endsWith('~' + g.id)); if (g0) laps = g0.laps; }   // «Original» en un circuito del Grand Prix: sus vueltas
    curLevelId = level; if (!freeMode && isGPLevel(level) && files.has('MINI.VHC') && !net && !GP_CARS.includes(veh) && veh !== 'F1') veh = GP_CARS[0]; if (!freeMode && isKartLevel(level) && files.has('MINI.VHC') && !net) veh = 'KART'; if (!freeMode && isKanjoLevel(level) && files.has('MINI.VHC') && !KANJO_CARS.includes(veh)) veh = 'CIVICO';   /* modo libre: cualquier vehículo también en los circuitos de GP, karting y Kanjo */ if (isKanjoLevel(level) && ttMode && !(laps >= 1 && laps <= 2)) laps = 1; if (!freeMode && isMxLevel(level) && files.has('MINI.VHC')) veh = 'DIRTBIKE'; if (isMxLevel(level) && laps !== 99) laps = 1;   /* baja: de la salida a la meta, una sola pasada (también en contrarreloj) */   /* Motocross: todos en moto de cross */   /* contrarreloj del loop: 1 o 2 vueltas */   // Kanjo Loop: siempre el Cívico   // circuitos de karts: siempre en go-kart
    const dbyMap = BRR.derby ? BRR.derby.mapOf(level) : null; if (dbyMap && !net) crazyPick = 'derby'; if (dbyMap && !derbyCars().includes(veh)) veh = derbyCars()[0] || veh;   /* Destruction Derby: una arena sobre el mar de un nivel original (no es un circuito del editor) */
    const custom = level.includes('~') && !dbyMap; if (!custom && !dbyMap) { opt.level = level; opt.vehicle = veh; opt.team = team; opt.laps = laps; save(); }
    nPlayers = Math.max(1, Math.min(8, nPlayers | 0)); if (tourMode || net) nPlayers = 1;
    netRace = net; netWait = !!net; netLoaded = new Set(); netT = 0;
    show('loading'); state = 'loading';
    try {
      $('load_msg').textContent = 'Cargando ' + level + '…';
      await new Promise(r => setTimeout(r, 30));
      const cT = custom ? (edTrack && BRR.editor.levelOf(edTrack) === level ? edTrack : await BRR.editor.byLevel(level)) : null; if (custom && !cT) throw new Error('No tienes ese circuito (' + level + ')');
      lvl = custom ? await BRR.loadCustomLevel(files, cT, s => $('load_msg').textContent = 'Cargando ' + (cT.name || level) + ': ' + s + '…') : await BRR.loadLevel(files, dbyMap ? BRR.derby.BASE : level, s => $('load_msg').textContent = 'Cargando ' + (dbyMap ? dbyMap.name : level) + ': ' + s + '…');
      if (cT) lvl.title = cT.name; if (dbyMap) { BRR.derby.install(lvl, dbyMap); lvl.title = dbyMap.name; }
      trackPipes = []; if (cT) for (const o of cT.objs || []) if (o.n === 'HALFPIPE') { const S8 = 512 * BRR.S, x = o.x * S8, z = -o.z * S8, a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);   // half pipes puestos en el editor
        trackPipes.push({ p: [x, lvl.terrain(x, z) - 0.03, z], R: [[c, 0, -sn], [0, 1, 0], [sn, 0, c]] }); }
      if (cT && BRR.vallasReady) await BRR.vallasReady;
      trackProcs = []; trackSem = []; trackMerge = []; if (cT) for (const o of cT.objs || []) { if (o.n === 'SHAPE' && BRR.SHAPES) { const S8 = 512 * BRR.S, x = o.x * S8, z = -o.z * S8, K = BRR.SHAPES.mesh(R, o.sh, o.col); trackProcs.push({ n: o.sh === 'ramp' ? 'RAMP' : 'FORMA', p: [x, lvl.terrain(x, z) + (+o.y || 0), z], R: BRR.SHAPES.mat(o), up: K.up, tris: o.solid === false ? [] : K.tris }); continue; }   /* formas del editor 3D (sólidas o de adorno) */
        const D = BRR.PROC_OBJS && BRR.PROC_OBJS[o.n]; if (!D) continue; const S8 = 512 * BRR.S, x = o.x * S8, z = -o.z * S8, a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);   // gradas, boxes, humo…
        if (o.n === 'SEMAFORO') { const k = o.k || 1, y0 = lvl.terrain(x, z) - 0.03 + (+o.y || 0); for (let i = 0; i < 5; i++) for (const y of [5.55, 6.25]) trackSem.push({ p: [x + c * (i - 2) * 1.1 * k, y0 + y * k, z + sn * (i - 2) * 1.1 * k], n: [-sn, 0, c], r: 0.24 * k, e: 0.28 * k }); }
        if (D.merge) { trackMerge.push({ n: o.n, x, z, c, sn, k: o.k || 1, y: +o.y || 0 }); continue; }   // vallas: se unen en bloques (abajo)
        trackProcs.push({ n: o.n, p: [x, lvl.terrain(x, z) - 0.03 + (+o.y || 0), z], R: [[c, 0, -sn], [0, 1, 0], [sn, 0, c]], up: procMesh(o.n).up, smoke: D.smoke }); }
      for (const q of [...(trackBridges || []), ...(Array.isArray(trackFences) ? trackFences : [])]) if (q && q.up) R.free(q.up); if (trackDerby && trackDerby.up) R.free(trackDerby.up); trackFences = [];   // vallas, puentes y arena de la carrera anterior
      trackBridges = cT && cT.bridge && BRR.editor && BRR.editor.spline ? buildBridges(cT) : [];
      trackDerby = lvl.derby && BRR.derby ? BRR.derby.build(lvl, R) : null;
      if (trackKanjo && trackKanjo.free) trackKanjo.free(); if (trackTraffic && trackTraffic.free) trackTraffic.free(); trackKanjo = lvl.kanjo && BRR.kanjo ? BRR.kanjo.build(lvl, R) : null; trackTraffic = trackKanjo ? BRR.kanjo.traffic(lvl, R, netRace ? (netRace.kjTraffic || 'normal') : ttMode ? 'normal' : opt.kjTraffic || 'normal')   /* contrarreloj: siempre con tráfico medio (misma dificultad para todos los tiempos) */ : null;   // modo Kanjo: tablero elevado, muros, farolas y ciudad
      if (cT && trackMerge.length && BRR.editor && BRR.editor.spline) {   // ninguna valla encima de la carretera (cruces) ni debajo de un puente
        const S = BRR.editor.spline(cT.road), HM = BRR.editor.halfs(cT, S), half = (cT.w || 14) / 2, G = new Map(), key = (x, z) => Math.floor(x / 24) + ',' + Math.floor(z / 24);
        S.forEach((p, i) => { const x = p.x * 8 * (cT.cellK || 1), z = -p.z * 8 * (cT.cellK || 1), k = key(x, z); if (!G.has(k)) G.set(k, []); G.get(k).push([x, z, HM[i] - half]); });
        for (const b of trackBridges) for (const q of b.axis) { const k = key(q[0], q[1]); if (!G.has(k)) G.set(k, []); G.get(k).push([q[0], q[1], q[2]]); }
        const near = (x, z) => { let m = 1e9; const cx = Math.floor(x / 24), cz = Math.floor(z / 24); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const q of G.get((cx + a) + ',' + (cz + c)) || []) { const d = Math.hypot(x - q[0], z - q[1]) - (q[2] || 0); if (d < m) m = d; } return m; };
        trackMerge = trackMerge.filter(o => !/^(VALLA|NEUMAT|BARRERA)$/.test(o.n) || near(o.x, o.z) > half + 0.8); }
      // motocross: árboles, cactus, palmeras y piedras con los modelos nuevos (salvo si se han elegido los de siempre); el choque es el mismo
      if (cT && cT.mx && cT._img && cT._img.suelo) trackMerge = trackMerge.filter(o => !/^(MXT_|PALMERA|CACTUS)/.test(o.n) || !cT._img.suelo.agua(o.x, o.z));   // ningún árbol dentro del mar
      { const nv = cT && (cT.mx || cT.hd) && BRR.MN.arbol && BRR.Bosque ? trackMerge.filter(o => BRR.Bosque.vale(o.n)) : []; for (const o of nv) o.nuevo = 1;
        bosque = nv.length ? new BRR.Bosque(R, nv.map(o => ({ ...o, y: lvl.terrain(o.x, o.z) + (o.y || 0) })), n => { const P = procKit(n).mb.groups.get('COLOR').pos; let r = 0, h = 0; for (let i = 0; i < P.length; i += 3) { r = Math.max(r, Math.hypot(P[i], P[i + 2])); h = Math.max(h, P[i + 1]); } return [r, h]; }) : null; }
      { const PR = !cT && ((BRR.MAPAS || {})[level] || {}).propias; if (PR && BRR.VALLAS) { await BRR.vallasReady; for (const q of PR) trackMerge.push({ n: q.n, x: q.x, z: q.z, c: q.c, sn: q.sn, k: q.k, y: 0 }); } }   // mapas nuevos: algunas vallas de Big Red Report entre las del juego (mapas.js)
      const PRt = (!cT && ((BRR.MAPAS || {})[level] || {}).propias) || [];
      trackFences = buildMerged(trackMerge); trackMerge = [];
      if (trackFences.length) for (const q of PRt) { const P = [[-4, 0], [4, 0], [4, 2.1], [-4, 2.1]].map(([a, h]) => { const x = q.x + q.c * a, z = q.z + q.sn * a; return [x, lvl.terrain(x, z) + h, z]; }); trackFences[0].tris.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]); }   /* chocan como las del juego */
      // pórticos de los controles en los circuitos propios (la pancarta de salida queda solo en la meta)
      if (cT) for (const g of lvl.checkpoints || []) { if (g.num === 0 && !cT.mx || cT.mx) continue;   /* (motocross: sin pórticos; los checkpoints son haces de luz, ver cpBeams) */ const M = [[g.ax[0], 0, g.az[0]], [0, 1, 0], [g.ax[2], 0, g.az[2]]], y = lvl.terrain(g.c[0], g.c[2]);
        const GW = cT.mx ? (cT.w || 12) + 10 : cT.ws && lvl.halfAt ? Math.round(lvl.halfAt(g.c[0], g.c[2]) * 2) : cT.w || 14, chk = !!cT.mx && g.num === 0;   /* motocross: postes más separados (la pista es ancha y con saltos) y la salida a cuadros */
        { const hw = GW / 2, px = hw + 1, onRoad = sx => lvl.roadDist && lvl.roadDist(g.c[0] + g.ax[0] * px * sx, g.c[2] + g.ax[2] * px * sx) < hw + 0.9; if (onRoad(1) || onRoad(-1)) continue; }   // un poste que caería sobre otro tramo de pista (tramos juntos, curvas cerradas): ese pórtico no se pone
        const gx = GW / 2 + 1, ty = t => lvl.terrain(g.c[0] + g.ax[0] * t, g.c[2] + g.ax[2] * t) - y, yl = cT.mx ? ty(-gx) : 0, yr = cT.mx ? ty(gx) : 0; let yt = 0; if (cT.mx) for (let t = -gx; t <= gx; t += 2) yt = Math.max(yt, ty(t));   /* motocross: cada poste hasta su suelo y la viga por encima del terreno */
        trackProcs.push({ n: 'GANTRY', w: GW, chk, yl, yr, yt, p: [g.c[0], y - 0.05, g.c[2]], R: M, up: gantryMesh(GW, chk, yl, yr, yt).up }); }
      freeCars(); R.free(statics); R.free(terrainB); for (const d of animDraws) R.free(d.b); animDraws = []; if (horizonB) R.free(horizonB); horizonB = null; if (props && props.models) for (const m of props.models.values()) { if (m && m.fr) for (const f of m.fr.values()) R.free(f); else if (m && typeof m[Symbol.iterator] === 'function') R.free(m); }   /* (las banderas animadas: una malla por fotograma) */   // fuera de la tarjeta gráfica el circuito anterior
      R.allTex = []; statics = R.upload(lvl.mesh, true); if (lvl.meshN) statics = statics.concat(R.upload(lvl.meshN, true)); terrainB = R.upload(lvl.terrainMesh, true);
      for (const m of [lvl.mesh, lvl.meshN, lvl.terrainMesh]) if (m) { m.groups.clear(); m.textures.clear(); }   // ya están en la tarjeta gráfica: se libera la copia (100-200 MB en los mapas grandes)
      if (ambi) ambi.free(); ambi = BRR.Ambiente && BRR.AMBIENTE[lvl.name] && !lvl.custom && (BRR.MN.amb || BRR.MN.fondo || lvl.giros) ? new BRR.Ambiente(lvl, R) : null;
      animDraws = (lvl.animMeshes || []).map(m => ({ a: m.a, v: m.v, b: R.upload(m.mb) })); horizonB = lvl.horizon ? R.upload(lvl.horizon) : null;   // piezas animadas (tele, público) y la Tierra del cielo de la Luna
      detalle();
      R.setEnvironment(lvl.sun, lvl.sky, lvl.skyGrad); R.toon = !opt.kjNoToon && isKanjoLevel(level);   /* Kanjo Loop: estilo dibujo */ R.starK = /MOON3/.test(String(level).split('~')[0]) ? 1 : 0;   /* la Luna: estrellas y Vía Láctea de fondo */ { const at = makeAtmos(level, lvl.sun, lvl.sky, lvl.skyGrad); R.setAtmos(at.A); lvl.atmosInfo = at; } R.setPalAnim(lvl.palAnim, lvl.pal); R.mode = opt.light === 'original' ? 0 : 1; R.setShadows(R.mode ? opt.shadows : 0);
      // jugadores humanos: el equipo elegido para J1 y los siguientes colores para los demás
      $('phuds').innerHTML = ''; humans = [];
      const teams = [team, ...[1, 2, 3, 4, 5, 6].filter(t => t !== team)];
      let def0 = null;
      const SP = nPlayers > 1 && !net && splitCfg && opt.splitP ? opt.splitP : null, okCars = SP ? await carsFor(level) : null;   // pantalla partida: lo que eligió cada jugador en su recuadro
      for (let i = 0; i < nPlayers; i++) {
        const sp = SP && SP[i] ? SP[i] : null; if (sp) { const vv = (okCars.includes(sp.veh) || [...$('m_veh').options].some(o => o.value === sp.veh)) ? sp.veh : veh, tm = sp.team || teams[i % 6], gar = { ...garCfg(vv), rim: sp.rim || 'orig', paint: sp.paint || null };
          const d = await BRR.loadVehicle(files, vv, lvl, tm, { gar, glass: garGlass(gar), logo: await logoRGBAOf(sp.logo), paint: hexRGB(sp.paint) }); if (!def0) def0 = d; const c = new BRR.Car(d, lvl); c.team = tm; c.isPlayer = true; c.human = i; if (sp.paint) c.paintHex = sp.paint;
          c.headDraw = await driverHead(...(c.headArgs = [i === 0 ? mySpec() : (i % 6), tm, hexRGB(sp.paint)]), d); const h = newHuman(i, c, new BRR.Race(lvl, laps || lvl.laps), tm); h.draw = R.upload(d.mesh); h.dd = withRims(vehDraw(d), d, gar); h.hornType = sp.horn; humans.push(h); continue; }
        const d = await BRR.loadVehicle(files, veh, lvl, teams[i % 6], i === 0 ? { glass: garGlass(garMine(veh)), gar: garMine(veh), logo: await myLogoRGBA(), logoHi: opt.logo === 'custom' ? await logoHiOf(opt.customLogoHi || opt.customLogo) : myLogoData() ? await logoHiOf(myLogoData()) : null, paint: hexRGB(opt.paint) } : {}); if (!def0) def0 = d;
        const c = new BRR.Car(d, lvl); c.team = teams[i % 6]; c.isPlayer = true; c.human = i; if (i === 0 && opt.paint) c.paintHex = opt.paint; if (i === 0 && myTeamName()) c.teamName = myTeamName(); c.headDraw = await driverHead(...(c.headArgs = [i === 0 ? mySpec() : (i % 6), teams[i % 6], i === 0 ? hexRGB(opt.paint) : null]), d);
        const h = newHuman(i, c, new BRR.Race(lvl, laps || lvl.laps), teams[i % 6]); h.draw = R.upload(d.mesh); h.dd = vehDraw(d); humans.push(h);
      }
      car = humans[0].car; race = humans[0].race;
      carDraw = humans[0].dd && SP ? { body: humans[0].draw, ...humans[0].dd } : { body: humans[0].draw, ...vehDraw(def0) }; if (!SP) { const rw = rimWheels(def0, garMine(def0.name)); if (rw) carDraw = { ...carDraw, wheels: carDraw.wheels.map((w, i) => rw[i] || w) }; }   // llantas del garaje
      // rivales de la máquina: los demás equipos, con el mismo vehículo
      rivals = []; const kjFree = kjLibre && !net && isKanjoLevel(level) && files.has('MINI.VHC'), nR = kjFree ? 6 : ttMode || freeMode || ed3d || crazyPick === 'drift' ? 0 : Math.min(12 - nPlayers, opt.rivals | 0),   /* Kanjo Loop libre: otros Cívicos dando vueltas, cada uno a su aire */ skill = ([0, 0.86, 0.95, 1.0, 1.06][opt.diff] || 0.95) * (isMxLevel(level) ? [0, 0.82, 0.85, 0.9, 0.95][opt.diff] || 0.85 : 1), /* motocross: los rivales no fallan ni un salto; a la misma velocidad que en pista no había quien les ganara */ lanes = [-0.45, 0.45, -0.15, 0.15, 0, -0.3, 0.3, -0.6, 0.6, -0.05, 0.05];
      const profiles = ['experto', 'agresivo', 'torpe', 'prudente', 'imprevisible'].sort(() => Math.random() - .5); while (profiles.length < 11) profiles.push(profiles[profiles.length % 5]);
      if (rpLoad) {   // repetición guardada: todos los coches son marionetas que mueve la grabación (el tuyo no corre)
        for (const e of rpLoad.cars) { $('load_msg').textContent = 'Cargando ' + (e.name || 'coche') + '…';
          const t = e.team || 1, vn = ghostVeh(e.veh) ? e.veh : veh, d = await BRR.loadVehicle(files, vn, lvl, t, { logo: e.logo != null ? await logoRGBAOf(e.logo) : null, logoHi: typeof e.logo === 'string' ? await logoHiOf(e.logo) : null, paint: hexRGB(e.paint), glass: e.gar ? garGlass(e.gar) : null, gar: e.gar || null }), c = new BRR.Car(d, lvl);
          c.team = t; if (e.paint) c.paintHex = e.paint; if (e.tname) c.teamName = e.tname; if (e.gar) garApply(c, e.gar); c.puppet = true;
          const ent = { name: e.name, car: c, race: null, ai: null, draw: R.upload(d.mesh), dd: e.gar ? withRims(vehDraw(d), d, { ...e.gar, paint: e.paint }) : vehDraw(d), inp: null, remote: true };
          ent.race = puppetRace(ent, laps || lvl.laps); rivals.push(ent); }
      }
      if (net) {   // online: los demás jugadores (y en los invitados, los rivales del anfitrión) son "marionetas" movidas por la red
        let ak = 0;
        for (const e of net.order) {
          if (e.id === net.myId) continue;
          $('load_msg').textContent = 'Cargando ' + (e.name || 'rival') + '…';
          const t = e.team || 1, d = await BRR.loadVehicle(files, e.veh || veh, lvl, t, { logo: e.logo != null ? await logoRGBAOf(e.logo) : null, logoHi: typeof e.logo === 'string' ? await logoHiOf(e.logo) : null, paint: hexRGB(e.paint), glass: e.gar ? garGlass(e.gar) : null, gar: e.gar || null }), c = new BRR.Car(d, lvl); c.team = t; c.paintHex = e.paint || null; c.teamName = cleanTeamName(e.teamName) || null; c.headDraw = await driverHead(specFrom(e) || (e.char != null ? e.char : t - 1), t, hexRGB(e.paint), d);
          if (e.gar) garApply(c, e.gar);
          const rr = new BRR.Race(lvl, laps || lvl.laps), ent = { id: e.id, name: e.name, car: c, race: rr, ai: null, draw: R.upload(d.mesh), dd: e.gar ? withRims(vehDraw(d), d, { ...e.gar, paint: e.paint }) : vehDraw(d), inp: null, isAI: !!e.ai, hornType: e.horn || null };
          if (e.ai && net.role === 'host') ent.ai = new BRR.AIDriver(c, rr, (skill) * (0.97 + 0.03 * Math.random()), lanes[ak % lanes.length], e.profile || profiles[ak % profiles.length]);
          else { ent.remote = true; c.puppet = true; ent.race = puppetRace(ent, laps || lvl.laps); }
          if (e.ai) ak++; ent.lk = { logo: e.logo, paint: e.paint, gar: e.gar };
          rivals.push(ent);
        }
      }
      // rivales originales: reproducen las carreras grabadas del juego (como en 1995); si se piden más, el resto con la IA nueva
      replayBand = null;
      const looks = !net && opt.rivLook !== 'clasico' ? rivalLooks(12, [hueOf(opt.paint || TEAM[humans[0].team].c), ...humans.slice(1).map(h => hueOf(TEAM[h.team].c))]) : [];
      const recs = !net && !rpLoad && opt.origAI !== false && !['bomba', 'zombie', 'polis', 'kart', 'derby'].includes(crazyPick) ? BRR.loadReplays(lvl) : [];   // modos libres: rivales con físicas (los grabados no pueden salirse de su vuelta)
      if (recs.length) {
        const free = Math.max(0, Math.max(6, lvl.gridSlots.length) - nPlayers);
        while (recs.length > Math.min(nR, free)) recs.splice(Math.random() * recs.length | 0, 1);   // el original deja fuera una al azar (orden "spos")
        const cars = [...(lvl.script || '').matchAll(/^car\s+(\w+)/gm)].map(m => m[1].toUpperCase());
        const used = new Set(humans.map(h => h.team));
        replayBand = new BRR.ReplayBand(recs.speed, [0, 0.9, 1, 1.07, 1.14][opt.diff] || 1);
        const per = [];
        for (const rec of recs) {
          $('load_msg').textContent = 'Cargando rivales… ' + (rivals.length + 1) + '/' + nR;
          let t = rec.team + 1; if (used.has(t)) t = [1, 2, 3, 4, 5, 6].find(x => !used.has(x)) || t; used.add(t);
          const lk = looks[rivals.length] || {}, pt = hexRGB(lk.paint);
          const vn = cars[rec.veh] || veh, d = await BRR.loadVehicle(files, files.path(vn + '.VHC') ? vn : veh, lvl, t, { paint: pt, glass: lk.gar ? garGlass(lk.gar) : null, gar: lk.gar || null, logo: lk.logo != null ? await logoRGBAOf(lk.logo) : null }), c = new BRR.Car(d, lvl); if (lk.gar) garApply(c, lk.gar); c.team = t; c.paintHex = lk.paint || null; c.teamName = lk.teamName || null; c.headDraw = await driverHead(t - 1, t, pt, d);
          const rr = new BRR.Race(lvl, laps || lvl.laps);
          per.push(BRR.replayPace(rec) * BRR.S / (0.88 * c.topSpeed));
          rivals.push({ car: c, race: rr, ai: null, replay: new BRR.ReplayDriver(c, rr, rec, replayBand, 0.23), draw: R.upload(d.mesh), dd: lk.gar ? withRims(vehDraw(d), d, { ...lk.gar, paint: lk.paint }) : vehDraw(d), inp: null, hornType: lk.horn || null, lk });
        }
        per.sort((a, b) => a - b); const T = Math.max(0.12, Math.min(0.4, per[per.length >> 1]));
        for (const r of rivals) if (r.replay) r.replay.period = T;
      }
      // IA nueva: sigue las trazadas y el ritmo de las grabaciones originales (una distinta por rival) si el circuito las tiene
      const allRecs = !net && !rpLoad ? BRR.loadReplays(lvl) : [], recLines = []; lvl.recLines = recLines;
      if (allRecs.length) { const Tn = rivals.find(r => r.replay) ? rivals.find(r => r.replay).replay.period : 0.24;
        const S = BRR.S, a = -lvl.start.yaw, gx = lvl.start.x / S, gz = -lvl.start.z / S, fw = [Math.sin(a), Math.cos(a)], rt = [Math.cos(a), -Math.sin(a)];
        for (const rec of allRecs) { const sl = lvl.gridSlots[rec.slot] || [0, 0, 0]; const L = BRR.replayLine(lvl, rec, gx + rt[0] * sl[0] + fw[0] * sl[1], gz + rt[1] * sl[0] + fw[1] * sl[1], (lvl.start.a16 || 0) + (sl[2] || 0), Tn); if (L) recLines.push(L); }
        for (const L of recLines) BRR.lineRoom(lvl, L);
        const good = recLines.filter(L => !BRR.lineMisses(lvl, L)); if (good.length && good.length < recLines.length) recLines.splice(0, recLines.length, ...good); }   // (alguna grabación del original se salta un control: con ella el rival tenía que dar otra vuelta entera)
      // cada rival elige libremente entre los coches principales del circuito (en F1, kart y los modos locos, todos con el mismo)
      const aiPool = isMxLevel(level) && files.has('MINI.VHC') ? ['DIRTBIKE'] : (!crazyPick || crazyPick === 'normal' || crazyPick === 'gp') && !isKartLevel(level) ? (await carsFor(level)).filter(n => BRR.CUSTOM_CARS && BRR.CUSTOM_CARS[n] ? files.has(BRR.CUSTOM_CARS[n].base + '.VHC') : files.has(n + '.VHC')) : [];
      for (let k = rivals.length; k < (net || rpLoad ? 0 : nR); k++) {
        $('load_msg').textContent = 'Cargando rivales… ' + (k + 1) + '/' + nR;
        const vk = aiPool.length ? aiPool[(Math.random() * aiPool.length) | 0] : veh, lk = vk === veh ? looks[k] || {} : { paint: (looks[k] || {}).paint }, pt = hexRGB(lk.paint);
        const t = teams[(nPlayers + k) % 6], d = await BRR.loadVehicle(files, vk, lvl, t, { paint: pt, glass: lk.gar ? garGlass(lk.gar) : null, gar: lk.gar || null, logo: lk.logo != null ? await logoRGBAOf(lk.logo) : null }), c = new BRR.Car(d, lvl); if (lk.gar) garApply(c, lk.gar); c.team = t; c.paintHex = lk.paint || null; c.teamName = lk.teamName || null; c.headDraw = await driverHead(t - 1, t, pt, d);
        const rr = new BRR.Race(lvl, laps || lvl.laps), ai = new BRR.AIDriver(c, rr, skill * (0.97 + 0.03 * Math.random()), lanes[k], profiles[k]);
        if (recLines.length) ai.line = recLines[k % recLines.length];
        rivals.push({ car: c, race: rr, ai, draw: R.upload(d.mesh), dd: lk.gar ? withRims(vehDraw(d), d, { ...lk.gar, paint: lk.paint }) : vehDraw(d), inp: null, hornType: lk.horn || null, lk });
      }
      const firstAI = lvl.derby ? null : rivals.find(r => r.ai); if (firstAI) { const md = BRR.aiMode(firstAI.car);
      if (kjFree && lvl.kanjo) { const K = lvl.kanjo; rivals.forEach((r, k) => { if (!r.ai) return; const sv = (k + 0.6) / rivals.length * K.total; let i2 = 0; while (i2 < K.n - 2 && K.SS[i2] < sv) i2++; const j2 = i2 + 1, dx = K.X[j2] - K.X[i2], dz = K.Z[j2] - K.Z[i2], l = Math.hypot(dx, dz) || 1, o = ((k % 4) - 1.5) * 3.75;
          r.kjSpot = [K.X[i2] + K.NX[i2] * o, K.Z[i2] + K.NZ[i2] * o, Math.atan2(-dx / l, -dz / l), K.Y[i2] + 0.4, dx / l * 25, dz / l * 25]; r.ai.kjCruise = 0.5 + 0.5 * Math.random(); }); }   // repartidos por el loop (se colocan al empezar), cada uno a su ritmo
        if (!(lvl.aiLines || {})[md] && !(await BRR.loadAILine(lvl, md))) { $('load_msg').textContent = 'Preparando a los pilotos (solo la primera vez)…'; await new Promise(r => setTimeout(r, 30)); BRR.buildAILine(lvl, firstAI.race, md); BRR.saveAILine(lvl, md); } 
        // las grabaciones que atraviesan vallas o casetas (el original lo permitía) dejaban a su rival empujando contra ellas: esos corren por otra que esté libre o por la calculada
        const cal = (lvl.aiLines || {})[md]; if (lvl.rampas && lvl.rampas.length && !lvl.custom) for (const L of [...recLines, cal]) if (L && L.pts) BRR.lineRamps(lvl, L); if (md === 'fly') for (const L of recLines) BRR.lineFly(lvl, L); if (md !== 'fly' && recLines.length && cal && cal.pts) { const all = [...recLines, cal].map(L => [L, BRR.lineBlocked(lvl, L).length + BRR.lineMisses(lvl, L) * 5]), mn = Math.min(...all.map(x => x[1])), ok0 = all.filter(x => x[1] <= mn).map(x => x[0]), okL = ok0.some(L => L !== cal) ? ok0.filter(L => L !== cal) : ok0; let q = 0;
          for (const r of rivals) if (r.ai && r.ai.line && !okL.includes(r.ai.line)) r.ai.line = okL[q++ % okL.length]; } }
      if (humans.some(h => h.car.K.fly)) { let G = recLines; if (!G.length && !rpLoad && !lvl.custom) { const S = BRR.S, a = -lvl.start.yaw, gx = lvl.start.x / S, gz = -lvl.start.z / S, fw = [Math.sin(a), Math.cos(a)], rt = [Math.cos(a), -Math.sin(a)];
          G = (BRR.loadReplays(lvl) || []).map(rec => { const sl = lvl.gridSlots[rec.slot] || [0, 0, 0]; return BRR.replayLine(lvl, rec, gx + rt[0] * sl[0] + fw[0] * sl[1], gz + rt[1] * sl[0] + fw[1] * sl[1], (lvl.start.a16 || 0) + (sl[2] || 0), 0.24); }).filter(L => L && !BRR.lineMisses(lvl, L)); }   /* online */
        for (const L of G) BRR.lineFly(lvl, L); lvl.guiaFly = G.filter(L => L.alt); if (!lvl.guiaFly.length) lvl.guiaFly = null; }   // también sin rivales (contrarreloj)
      props = new BRR.Props(lvl, R); fx = new BRR.Effects(R.gl, lvl);
      fx.orig = opt.fxs !== 'moderno';   // humo y polvo: los sprites animados del original (o los modernos)
      try { const E = files.has(lvl.env + '.ENV') ? await files.archive(lvl.env + '.ENV') : null, tm = E && E.get('SPOTFX2.TM'), tm2 = E && E.get('SPOTFX.TM'); if (tm) { const a2 = BRR.tmRGBA(tm, lvl.pal), b2 = tm2 ? BRR.tmRGBA(tm2, lvl.pal) : null, all = new Uint8Array(256 * 384 * 4);
        if (b2) for (let y = 12; y < 80; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4; if (!b2[k + 3]) continue; const l = Math.max(b2[k], b2[k + 1], b2[k + 2]); b2[k] = Math.min(255, l * 0.62 + 40); b2[k + 1] = Math.min(255, l * 0.8 + 45); b2[k + 2] = Math.min(255, l * 0.95 + 55); } /* agua: azul blanquecino (con algunas paletas salía verde) */
        all.set(a2, 0); if (b2) all.set(b2, 256 * 192 * 4); fx.setSprites({ w: 256, h: b2 ? 384 : 192, data: b2 ? all : a2 }); } } catch (e) { }   // SPOTFX2 (humo, polvo) + SPOTFX (agua, chispas)
      if ((net && net.role === 'spec') || rpLoad) humans[0].car.spec = true;
      placeGrid(); layoutViews();
      R.setFilterAll(opt.filter);
      // sin parpadeo negro: los primeros fotogramas (que suben texturas y compilan sombreadores) se dibujan aún tapados por la pantalla de carga
      $('results').hidden = true; state = 'race';
      for (let k = 0; k < 4; k++) await new Promise(r => requestAnimationFrame(r));
      if (!rpLoad) await ghostLoad(); show('hud'); window.BRR_READY = true;
      if (net && net.role === 'spec') { netWait = false; $('netbar').hidden = true; $('phuds').style.visibility = 'hidden'; $('help').hidden = true; $('specbar').hidden = false; specT = 0; specUI(); }
      // logros: visitar el circuito y conducir todos los vehículos
      if (crazyPick === 'drift' && !net) { const S0 = statsGet(), D0 = S0.drT || {}; D0[curLevelId] = 1; statsAdd(S2 => S2.drT = D0); if ((BRR.DRIFT_TRACKS || []).length && BRR.DRIFT_TRACKS.every(g => D0[g.base ? g.base + '~' + g.id : g.id] || Object.keys(D0).some(k => k.endsWith('~' + g.id)))) achUnlock('drift_todos'); }   // logro: derrapar en todos los circuitos de drift
      if (!net || true) { addVisitAch(); achUnlock('v_' + lvl.name); let nv = 0; statsAdd(S2 => { S2.vehs = S2.vehs || {}; S2.vehs[humans[0].car.def.name] = 1; nv = Object.keys(S2.vehs).length; });
        if (nv >= BRR.VEHICLES.filter(n => files.has(n + '.VHC')).length) achUnlock('garaje'); }
      $('help').hidden = false; clearTimeout(helpT); helpT = setTimeout(() => $('help').hidden = true, 9000);
      prepMinimap(); await startSounds(level, def0);
      if (net && net.role !== 'spec') { BRR_net.game({ k: 'loaded' }); netLoaded.add(net.myId); $('netbar').hidden = false; $('netbar').textContent = 'Esperando a los demás jugadores…'; }
    } catch (e) { console.error(e); $('load_msg').textContent = 'Error: ' + e.message; }
  }
  let helpT = 0, replayBand = null;
  const vdCache = new Map();
  // al empezar una carrera, fuera de la gráfica los coches, pilotos y efectos de la anterior. Los pilotos se guardaban para siempre
  // (uno nuevo por cada color al azar de los rivales): tras muchas carreras seguidas los móviles se quedaban sin memoria de vídeo
  function freeCars() {
    for (const o of [...humans, ...rivals]) { R.free(o.draw); o.draw = []; } for (const m of driverCache.values()) R.free(m); driverCache.clear();
    for (const { v } of vdCache.values()) { R.free(v.brake); for (const w of v.wheels) R.free(w); for (const x of v.deco) R.free(x.draw); } vdCache.clear(); for (const I of cabUps) { R.free(I.body); if (I.front) R.free(I.front); if (I.steer) R.free(I.steer.draw); for (const n of I.needles || []) R.free(n.draw); if (I.fp) R.free(I.fp); I.def = null; } cabUps.length = 0;
    for (const [k, q] of rimCache) if (q.lvl !== lvl) rimCache.delete(k); if (fx && fx.dispose) fx.dispose(); carDraw = null; humans = []; rivals = [];
  }
  // cabina de un coche: se prepara y se sube a la gráfica la primera vez que se mira por dentro
  const cabUps = [];
  function cabOf(c) { const D = c.def.interior; if (!D) return null; if (c._cab && c._cab.def === D) return c._cab; const S = D.lazy ? D.lazy() : D;
    const I = c._cab = { def: D, src: S, body: R.upload(S.mesh), front: S.front ? R.upload(S.front) : null, needles: S.needles ? S.needles.map(n => ({ ...n, draw: R.upload(n.mesh) })) : null, steer: S.steer ? { ...S.steer, draw: R.upload(S.steer.mesh) } : null, fp: S.fp ? R.upload(S.fp) : null, disp: S.disp ? { ...S.disp } : null }; cabUps.push(I); return I; }
  // pantallas digitales de las cabinas (unas 15 veces por segundo)
  function dispFrame(c, I) { const D = I.disp; if (!D) return; const now = performance.now(); if (now - (D.t || 0) < 66) return; D.t = now; const b = [...I.body, ...(I.steer ? I.steer.draw : [])].find(q => q.key === 'tex:KITLCD'); if (!b || !b.tex) return;
    if (!D.cv) { D.cv = document.createElement('canvas'); D.cv.width = 256; D.cv.height = 128; D.g = D.cv.getContext('2d'); } const h = humans.find(q => q.car === c), rc = h && h.race, v = c.speed(), top = c.topSpeed || 40, laps = rc && rc.laps > 0 && rc.laps < 90 ? '/' + rc.laps : '';
    D.fn(D.g, { kmh: Math.round(Math.abs(v) * 3.6), rpm: Math.max(0, Math.min(1, c.rpm() / 255)), gear: v < -0.5 ? 'R' : Math.abs(v) < 0.8 ? 'N' : String(Math.max(1, Math.min(6, 1 + Math.floor(Math.abs(v) / top * 5.99)))), lap: rc ? Math.max(1, Math.min(rc.laps || 99, (rc.lap || 0) + 1)) + laps : '-', t: rc ? Math.max(0, rc.t || 0) : 0 }, D.S);
    const gl = R.gl; gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, D.cv); gl.generateMipmap(gl.TEXTURE_2D); }
  function vehDraw(d) { const k = d.name; if (vdCache.has(k) && vdCache.get(k).lvl === lvl) return vdCache.get(k).v;
    const v = { brake: d.brake ? R.upload(d.brake) : null, wheels: d.wheelMeshes.map(m => m ? R.upload(m) : null), deco: d.decoParts.map(x => ({ ...x, draw: R.upload(x.mesh) })) }; vdCache.set(k, { lvl, v }); return v; }
  // carrera de una marioneta de red: lo que se sabe de ella llega en sus mensajes
  function puppetRace(ent, laps) { return { laps, lapTimes: [], ev: [], phase: 'race', get finishT() { return ent.fin; }, score: () => ent.sc || 0, reset() { ent.fin = null; ent.sc = 0; }, update() { } }; }
  // ---------- online: estado ----------
  let netRace = null, netWait = false, netLoaded = new Set(), netT = 0;
  const BRR_net = new BRR.NetMux();
  // vistas: 1 = pantalla completa · 2 = arriba/abajo · 3-4 = cuatro cuartos
  function viewRects(n) {
    if (n === 1) return [[0, 0, 1, 1]];
    if (n === 2) return [[0, 0, 1, .5], [0, .5, 1, .5]];
    if (n <= 4) return [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]].slice(0, n);
    const cols = n <= 6 ? 3 : 4, out = [];   // 5-8 jugadores: rejilla de 3×2 o 4×2 (pantallas grandes)
    for (let i = 0; i < n; i++) out.push([(i % cols) / cols, Math.floor(i / cols) / 2, 1 / cols, .5]); return out;
  }
  function layoutViews() {
    const rs = viewRects(humans.length);
    humans.forEach((h, i) => { const [x, y, w, hh] = rs[i]; h.rect = rs[i];
      Object.assign(h.hud.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' });
      h.hud.classList.toggle('small', humans.length > 1); h.hud.classList.toggle('solo', humans.length === 1); h.q('pname').textContent = humans.length > 1 ? NAMES[i] : ''; h.q('pname').style.color = TEAM[h.team].c; });
  }
  // parrilla: plazas del script (lateral, atrás, giro); los jugadores salen detrás
  function groundY(x, z) { const h = BRR.raycast(lvl, [x, 200, z], [0, -1, 0], 400); return h ? 200 - h.t : lvl.terrain(x, z); }
  // mapas cuya parrilla no era una parrilla (San Francisco, en una sola fila; los planetas, en corro): de tres en tres. [primera fila (m desde la salida), separación entre columnas, entre filas]
  const PARR3 = { CITY3: [6, 5.6, 8], MOON1: [-10, 6.3, 7], MOON2: [2, 6.2, 7.5], MOON3: [-3, 6.2, 7.5] };
  // cajones pintados en el suelo: uno por coche (como poco, los 6 del original), en los mapas que los traían
  let cajUp = null;
  function pintaCajones(slots, fw, rt, gx, gz) {
    if (cajUp) { R.free(cajUp); cajUp = null; } if (!lvl.cajones) return; const S = BRR.S, mb = new BRR.MeshBuilder(null), g = mb.group('COLOR#meta'), col = lvl.env === 'SNOW' ? [.10, .17, .30] : [.80, .80, .78], an = .22; g.uv = null; g.col = g.col || []; g.nrm = g.nrm || [];   /* en la nieve, azul oscuro: en blanco no se verían */
    const xs = [...new Set(slots.map(q => Math.round(q[0] / 64)))].sort((a, b) => a - b), sep = xs.length > 1 ? Math.min(...xs.slice(1).map((v, i) => v - xs[i]).filter(v => v > 2)) : 8, m = Math.min(3.7, Math.max(2, sep / 2 - .5)), del = /^RIG/.test(lvl.name) ? 3.4 : 2.6;
    for (const [dx, dz, da = 0] of slots) { if (Math.abs(da) > 1000) continue; const cx = (gx + rt[0] * dx + fw[0] * dz) * S, cz = -(gz + rt[1] * dx + fw[1] * dz) * S;
      const pinta = (x0, x1, y0, y1) => { const nx = Math.ceil((x1 - x0) / .5), ny = Math.ceil((y1 - y0) / .5); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => { const a = x0 + (x1 - x0) * p / nx, b = y0 + (y1 - y0) * q / ny, x = cx + rt[0] * a + fw[0] * b, z = cz - rt[1] * a - fw[1] * b; return [x, lvl.terrain(x, z) + (lvl.sube || .02) + .01, z]; }); for (const k of [0, 1, 2, 0, 2, 3]) { g.pos.push(...P[k]); g.nrm.push(0, 1, 0); g.col.push(...col); g.lay.push(1); } } };
      pinta(-m, m, del - an, del); pinta(-m, -m + an, del - 1.4, del - an); pinta(m - an, m, del - 1.4, del - an); }
    if (g.pos.length) cajUp = R.upload(mb, true); }
  function placeGrid() {
    if (lvl.collider.clearDyn) lvl.collider.clearDyn(); for (const h of humans) { h.ramp = null; h.pipe = null; h.stunt = null; } netRamps.clear();
    trackPipes.forEach((q, k) => lvl.collider.setDyn('tp' + k, makePipe().tris.map(t => t.map(v => V.add(q.p, BRR.mv(q.R, v)))), 'RAMP'));
    trackFences.forEach((q, k) => lvl.collider.setDyn('pf' + k, q.tris, 'VALLA'));
    trackBridges.forEach((q, k) => lvl.collider.setDyn('pb' + k, q.tris, 'PUENTE'));
    if (trackKanjo) trackKanjo.chunks.forEach((q, k) => lvl.collider.setDyn('kj' + k, q.tris, 'MURO'));
    if (trackDerby) lvl.collider.setDyn('dby', trackDerby.tris, 'PUENTE');
    trackProcs.forEach((q, k) => { const T = q.tris ? q.tris : q.n === 'GANTRY' ? gantryMesh(q.w, q.chk, q.yl, q.yr, q.yt).tris : procMesh(q.n).tris; if (T.length) lvl.collider.setDyn('pp' + k, T.map(t => t.map(v => V.add(q.p, BRR.mv(q.R, v)))), q.n); });
    const S = BRR.S, a = -lvl.start.yaw, gx = lvl.start.x / S, gz = -lvl.start.z / S;
    const fw = [Math.sin(a), Math.cos(a)], rt = [Math.cos(a), -Math.sin(a)];
    const all = netRace ? netRace.order.map(e => e.id === netRace.myId ? humans[0].car : (rivals.find(r => r.id === e.id) || {}).car).filter(Boolean) : [...rivals.map(r => r.car), ...humans.map(h => h.car).reverse()];
    // plazas que faltan: se sigue el mismo dibujo de la parrilla (lado alterno, 4 m más atrás cada una), sin salirse por un lado
    const slots = lvl.gridSlots.length ? lvl.gridSlots.slice() : [[256, 0, 0], [-256, -256, 0]]; if (slots.length < 2) slots.push([-slots[0][0] || -256, slots[0][1] - 256, 0]);
    /* de la séptima en adelante: la misma parrilla del mapa, hacia atrás (mismas columnas y misma separación). Si ahí no hay sitio (un hangar detrás, una cuesta, orilla), la plaza libre más cercana que sí lo tenga.
       Antes iban de tres en tres, a cuatro metros unos de otros, y con 12 coches salían pegados o encima */
    const P3 = PARR3[lvl.name], conRec = !netRace && rivals.some(r => r.replay); if (P3 && !conRec) { slots.length = 0; for (let k = 0; k < all.length + 2; k++) slots.push([[0, -P3[1], P3[1]][k % 3] * 64, (P3[0] - (k / 3 | 0) * P3[2]) * 64, 0]); }   // de tres en tres, unos detrás de otros
    { const n0 = slots.length, U = 64, need = all.length + 2, y0 = groundY(lvl.start.x, lvl.start.z), W = (dx, dz) => [(gx + rt[0] * dx + fw[0] * dz) * S, -(gz + rt[1] * dx + fw[1] * dz) * S], t0 = (lvl.surface(...W(slots[0][0], slots[0][1])) || {}).type;
      const vale = (dx, dz) => { const [x, z] = W(dx, dz); if (slots.some(q => Math.abs(q[0] - dx) < 5.5 * U && Math.abs(q[1] - dz) < 6.5 * U && Math.hypot(q[0] - dx, q[1] - dz) < 6.5 * U)) return false; const g = lvl.terrain(x, z); if (Math.abs(g - y0) > 2.2 || lvl.hole && lvl.hole(x, z) || (lvl.surface(x, z) || {}).type !== t0) return false;
        const h = BRR.raycast(lvl, [x, g + 6, z], [0, -1, 0], 9); if (h && h.t < 5.6) return false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (BRR.objRay(lvl, [x, g + .8, z], [a, 0, b], 3) < 3) return false; return true; };
      const recta = slots.every(q => !q[2] || Math.abs(q[2]) < 2500) && n0 >= 4 && Math.abs(slots[n0 - 1][1] - slots[0][1]) > 8 * U, paso = recta ? Math.max(8 * U, Math.abs(slots[n0 - 1][1] - slots[n0 - 3][1])) : 8 * U;
      while (slots.length < need) { const p = recta ? slots[slots.length - 2] : null; let q = null; if (p && vale(p[0], p[1] - paso)) q = [p[0], p[1] - paso, p[2] || 0];
        if (!q) { let mejor = 1e9; for (let f = -60; f <= 12; f += 2) for (let c = -18; c <= 18; c += 2) { const coste = (f > 0 ? 40 + f * 4 : -f) + Math.abs(c) * .7; if (coste < mejor && vale(c * U, f * U)) { mejor = coste; q = [c * U, f * U, recta ? 0 : slots[0][2] && Math.abs(c) > 6 ? 0 : 0]; } } }
        slots.push(q || [[-256, 256][slots.length % 2], Math.min(...slots.map(v => v[1])) - 512, 0]); } }
    // los rivales grabados salen de la plaza en la que se grabaron; los demás ocupan las plazas libres por orden
    const taken = new Set(), slotOf = new Map();
    for (const r of rivals) if (r.replay && !netRace) { slotOf.set(r.car, r.replay.rec.slot); taken.add(r.replay.rec.slot); }
    let nx = 0; for (const c of all) if (!slotOf.has(c)) { while (taken.has(nx)) nx++; slotOf.set(c, nx); taken.add(nx); }
    const gy0 = groundY(lvl.start.x, lvl.start.z);
    all.forEach(c => { let [dx, dz, da = 0] = slots[slotOf.get(c)];
      if (!P3 || conRec) for (let t = 0; t < 6; t++) { const ox2 = gx + rt[0] * dx + fw[0] * dz, oz2 = gz + rt[1] * dx + fw[1] * dz; if (Math.abs(groundY(ox2 * S, -oz2 * S) - gy0) < 3) break; dx *= 0.5; dz = dz * 0.7; }   // no salir fuera de la plataforma/pista
      const ox = gx + rt[0] * dx + fw[0] * dz, oz = gz + rt[1] * dx + fw[1] * dz;
      c.reset(ox * S, -oz * S, lvl.start.yaw - da * 2 * Math.PI / 65536, P3 && !conRec ? lvl.terrain(ox * S, -oz * S) : undefined);   /* (en Marte, dentro del túnel y no en el techo) */
      const r = rivals.find(q => q.car === c); if (r && r.replay) r.replay.setStart(ox, oz, (lvl.start.a16 || 0) + da); });
    pintaCajones(slots.slice(0, Math.max(6, all.length)), fw, rt, gx, gz);
    if (replayBand) replayBand.reset();
    for (const r of rivals) { r.race.reset(); if (r.ai) r.ai.reset(); r.hornStart = r.hornFin = false; r.rankWas = null; }
    for (const h of humans) { h.race.reset(); h.cam.init = false; h.cam.posInit = false; h.done = false; h.q('done').hidden = true; h.q('msg').hidden = true; }
    for (const c of all) { dentReset(c); c.hitV = 0; c.dmg = 0; c.broken = 0; c.nitros = c.gpMode ? 0 : lvl.nitros; c.nitroInf = freeMode && c.isPlayer && !c.gpMode; }
    if (humans[0]) garApply(humans[0].car, garMine(humans[0].car.def.name));   // modo libre: turbo sin límite
    if (props) props.reset(); if (fx) fx.reset(); crazyInit(); rpStart();
  }
  function restart() {
    if (!lvl) return; placeGrid(); leader = null; for (const h of humans) h.gRec = []; for (const g of ghosts) g.i = 0;
    $('results').hidden = true; state = 'race'; show('hud'); last = performance.now();
  }
  // ---------- sonido ----------
  const pickV = n => snd && typeof snd.pickVoice === 'function' ? snd.pickVoice(n) : null;   // voces del locutor (aún sin cargar: nada)
  async function startSounds(level, def) {
    if (!audio || !audio.ctx) return;
    audio.stopAll(); audio.loops = [];
    const lvS = level === 'CITY3' ? 'CITY2' : ((BRR.MAPAS || {})[level] || {}).voz || level;   /* San Francisco: las voces y sonidos de la otra ciudad de EE. UU. */
    snd.voices = files.listDir(lvS).filter(n => n.endsWith('.WAV')).map(n => lvS + '/' + n);
    snd.pickVoice = pre => { const l = snd.voices.filter(v => v.split('/')[1].startsWith(pre)); return l.length ? l[Math.random() * l.length | 0] : null; };
    snd.bangs = files.listDir('GEN').filter(n => /^BANG\d+\.WAV$/.test(n)).map(n => 'GEN/' + n);
    // por jugador: motor, derrape y rodadura según la superficie (los de varios jugadores suenan más bajos)
    const SK = { asfalto: 'SKD_TM', tierra: 'SKD_GRAV', arena: 'SKD_GRAV', nieve: 'SKD_GRAV', agua: 'SKD_WATR', roca: 'SKD_ROCK' };
    const GR = { tierra: 'DRV_GRAV', arena: 'SAND', nieve: 'SNOW2', agua: 'DRV_WAT', hierba: 'GRASS', roca: 'DRV_ROCK' };
    for (const h of humans) {
      const S2 = h.snd = { skidL: {}, groundL: {} };
      S2.engine = def.engineWav ? (opt.engSnd === 'original' ? await audio.loop(def.engineWav, 0, 'engine') : def.name === 'KART' ? audio.twoStroke() : /^CIVICO[49]?$/.test(def.name) ? (await audio.civic() || await audio.engine(def.engineWav)) : def.name === 'DIRTBIKE' ? (await audio.dirt() || await audio.engine(def.engineWav)) : await audio.engine(def.engineWav)) : null;   /* (el Cívico usa el motor grabado del juego; el sintetizado sonaba mal) */   // el go-kart: motor de dos tiempos
      { const md = netRace ? netRace.crazy : crazyPick; if (['gp', 'f1', 'kartgp', 'drift'].includes(md) || isGPLevel(level) || isKartLevel(level) || isKanjoLevel(level) || kindOfId(String(level).split('~')[1]) === 'drift') S2.skidNew = audio.skid(); }   // GP, F1, karting y drift: derrape nuevo
      for (const [k, n] of Object.entries(SK)) if (files.path('GEN/' + n + '.WAV')) S2.skidL[k] = await audio.loop('GEN/' + n + '.WAV', 0);
      for (const [k, n] of Object.entries(GR)) if (files.path('GEN/' + n + '.WAV')) S2.groundL[k] = await audio.loop('GEN/' + n + '.WAV', 0);
      audio.loops.push(S2.engine, S2.skidNew, ...Object.values(S2.skidL), ...Object.values(S2.groundL));
    }
    snd.rivEng = []; if (def.engineWav && rivals.length) for (let k = 0; k < Math.min(3, rivals.length); k++) { const l = def.name === 'KART' && opt.engSnd !== 'original' ? audio.twoStroke('engine', [0, 0, 0]) : def.name === 'DIRTBIKE' && opt.engSnd !== 'original' ? await audio.dirt('engine', [0, 0, 0]) || await audio.loop(def.engineWav, 0, 'engine', [0, 0, 0]) : /^CIVICO[49]?$/.test(def.name) && opt.engSnd !== 'original' ? await audio.civic('engine', [0, 0, 0]) || await audio.loop(def.engineWav, 0, 'engine', [0, 0, 0]) :  await audio.loop(def.engineWav, 0, 'engine', [0, 0, 0]); snd.rivEng.push(l); audio.loops.push(l); }
    snd.city = isKanjoLevel(level) ? await audio.city() : null; if (snd.city) audio.loops.push(snd.city);   /* Kanjo Loop: ambiente de ciudad de fondo, además de la música */
    snd.crowd = []; snd.crowdAt = trackProcs.filter(o => o.n === 'GRADA').map(o => V.add(o.p, BRR.mv(o.R, [0, 4, 0])));   /* gradas con público: suenan al pasar por delante (sonido 3D) */
    for (let k = 0; k < Math.min(3, snd.crowdAt.length); k++) { const l = await audio.crowd(snd.crowdAt[k]); if (l) { snd.crowd.push(l); audio.loops.push(l); } }
    snd.nextGeneral = 18 + Math.random() * 15;
    audio.stopNarration(); audio.stopMusic();
    const tm = front && front.tracks.find(t => t.id === level);
    let seed = 0; for (const ch of level) seed = seed * 31 + ch.charCodeAt(0);
    // la música que pide el circuito; si esa pista dura menos de un minuto es una presentación hablada (WATER2: «This is wet and wild…»), no música
    if (modeMusic(level)) return;   // Grand Prix y drift: su propia música
    (async () => { let mt = tm && tm.music; try { const cd = await audio.cdTracks(), tr = cd && mt && cd.audio.find(t => t.n === mt); if (tr && tr.end - tr.start < 44100 * 4 * 60) mt = 0; } catch (e) { }
      return mt ? audio.playTrack(mt) : audio.playMusic(Math.abs(seed)); })().then(n => { if (n) $('trackinfo').textContent = 'CD pista ' + n; });
  }
  function soundFrame(dt) {
    if (!audio || !audio.ctx) return;
    const paused = state !== 'race', mix = humans.length > 1 ? 0.6 : 1;
    for (const h of humans) {
      const c = h.car, S2 = h.snd; if ((c.lastHit || 0) > (h.rbHit || 0)) h.rbHit = c.lastHit; if (c.landed) h.rbLand = Math.max(h.rbLand || 0, c.landed); if (!S2) continue;
      { const thr = h.inp ? h.inp.throttle : 0, air = !c.W.some(w => w.contact), tgt = air && thr > 0.3 ? 255 : c.rpm();   // en el aire, acelerando: se revoluciona
        S2.rpmS = S2.rpmS == null ? tgt : S2.rpmS + (tgt - S2.rpmS) * Math.min(1, dt * (tgt > S2.rpmS ? 6 : 3.5)); S2.thrS = (S2.thrS || 0) + (thr - (S2.thrS || 0)) * Math.min(1, dt * 8);
        if (S2.engine) S2.engine.set(paused ? 0 : (0.33 + 0.27 * S2.thrS) * mix, 0.8 + S2.rpmS / 255 * 1.1, S2.thrS); }
      let slip = 0; const cnt = {}; let nc = 0;
      for (const w of c.W) if (w.contact) { slip = Math.max(slip, w.slip); let t = w.surface || 'asfalto'; if (t === 'tierra' && w.green) t = 'hierba'; cnt[t] = (cnt[t] || 0) + 1; nc++; }
      const spd = Math.abs(c.speed()), surf = nc ? Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] : null;
      // derrape: solo cuando de verdad se derrapa durante un rato (no el deslizamiento normal de las ruedas)
      const sk = slip > 0.32 && spd > 5; S2.skidT = sk ? (S2.skidT || 0) + dt : Math.max(0, (S2.skidT || 0) - dt * 3);
      const skV = S2.skidT > 0.35 ? Math.min(0.6, (slip - 0.32) * 1.8) * Math.min(1, (S2.skidT - 0.35) * 4) * Math.min(1, spd / 10) : 0;
      const dB = c.driftMode && spd > 5 ? Math.min(0.6, Math.max(0, Math.abs(c.beta || 0) - 0.15) * 1.4) * Math.min(1, spd / 12) : 0;   // drift: suena mientras va de lado
      if (S2.skidNew) { const v = Math.max(skV, dB); S2.skidNew.set(paused || surf !== 'asfalto' ? 0 : v * mix * 1.1, 0.9 + Math.min(0.3, spd / 120)); }
      for (const [k, l] of Object.entries(S2.skidL || {})) l && l.set(paused || k !== surf || k === 'agua' || c.K.boat || c.K.floats || (S2.skidNew && k === 'asfalto') ? 0 : skV * mix, 1);   // en el agua no hay derrape (el sonido de agua era una voz del juego)
      // rodadura sobre el suelo (grava, arena, nieve...): suave y solo con velocidad; no debe sonar a derrape
      for (const [k, l] of Object.entries(S2.groundL || {})) l && l.set(paused || k !== surf ? 0 : Math.min(0.22, Math.max(0, spd - 4) / 90) * (c.K.fly ? 0 : 1) * mix, 0.8 + Math.min(0.5, spd / 60));
      if (paused) continue;
      if (c.landed && surf === 'agua') audio.play('GEN/SPLASH.WAV', { vol: Math.min(1, c.landed / 8) });
      if (c.nitroT <= 0 && S2.nitroOn) audio.play('GEN/NOTTURB.WAV', { vol: 0.7 }); S2.nitroOn = c.nitroT > 0;
      if (c.lastHit > 3) { const B = snd.bangs || [], b = B[Math.random() * B.length | 0]; if (b) audio.play(b, { vol: Math.min(1, c.lastHit / 12) });
        if (c.lastHit > 9) { const v = pickV('CRASH') || pickV('CRAS'); if (v) audio.voice(v); } }
      c.lastHit = 0;
      if (c.landed) { audio.play('GEN/BIG.WAV', { vol: Math.min(1, c.landed / 10) }); c.landed = 0;
        if (c.lastAir > 1.0) { const v = pickV('JUMP'); if (v) audio.voice(v); } if (c.isPlayer && c.human === 0 && c.lastAir > 2) achUnlock('vuelo');
          if (c.isPlayer && c.human === 0 && c.def.agile && isMxLevel(curLevelId)) { if (c.lastAir > 3) achUnlock('mx_salto'); if (c.lastAir > 1) achCount('mxJumps', 50, 'mx_saltos'); } }
      const up = c.R[1][1]; if (up < 0.1 && !S2.rolled) { S2.rolled = true; if (c.isPlayer && c.human === 0 && state === 'race') { achUnlock('vuelco'); c.mxFell = true; } const v = pickV('ROLL'); if (v) audio.voice(v); } if (up > 0.8) S2.rolled = false;
    }
    if (snd.city) snd.city.set(paused ? 0 : 0.5, humans[0] && humans[0].car.kjTun);
    if (snd.crowd && snd.crowd.length) {   // las 3 gradas más cercanas a la cámara; se animan más cuando pasan coches cerca
      const cams = humans.map(h => h.cam.pos), dc = p => Math.min(...cams.map(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
      const near = snd.crowdAt.map(p => ({ p, d: dc(p) })).sort((a, b) => a.d - b.d), cars = [...humans.map(h => h.car), ...rivals.map(r => r.car)];
      snd.crowd.forEach((l, k) => { const n = near[k]; if (!n) { l.set(0); return; } const busy = cars.some(c => Math.hypot(c.p[0] - n.p[0], c.p[2] - n.p[2]) < 50) ? 1 : 0;
        l.set(paused || state !== 'race' ? 0 : (0.9 + 0.5 * busy) * Math.max(0, 1 - n.d / 280) ** (audio.spatial ? 1 : 2), n.p); });
    }
    if (snd.rivEng && snd.rivEng.length) {
      const dmin = c => Math.min(...humans.map(h => Math.hypot(c.p[0] - h.cam.pos[0], c.p[1] - h.cam.pos[1], c.p[2] - h.cam.pos[2])));
      const near = rivals.map(r => ({ c: r.car, d: dmin(r.car) })).sort((a, b) => a.d - b.d);
      snd.rivEng.forEach((l, k) => { const n = near[k]; if (!l || !n) return; l.set(paused ? 0 : 0.3 * Math.max(0, 1 - n.d / 90) ** (audio.spatial ? 1 : 2), 0.8 + n.c.rpm() / 255 * 1.1, n.c.p); });
    }
    if (!paused && race.phase === 'race') { snd.nextGeneral -= dt; if (snd.nextGeneral < 0) { snd.nextGeneral = 20 + Math.random() * 20; const v = pickV('GENRAL'); if (v) audio.voice(v); } }
  }
  // ---------- eventos de carrera -> marcador y sonido ----------
  const fmt = t => { if (t == null || !isFinite(t)) return '–:––.––'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  // ---------- marcador original de 1995: los dibujos de INGAME.WAP (GAMESVGA.SPR, pensados para 640×480) en un lienzo encima ----------
  // posición grande (1st…), vueltas, nitro en cuadraditos, DAMAGE:% y avisos (WRONG WAY, FINAL LAP, MISSED CHECK)
  let OH = null;
  async function ohudLoad() {
    OH = { ok: false }; try {
      const A = await files.archive('INGAME.WAP'), pal = (await files.archive('ALWAYS.WAP')).get('DEFAULT.COL'), d = A.get('GAMESVGA.SPR'); if (!d || !pal) return;
      const dv = new DataView(d.buffer, d.byteOffset, d.byteLength), n = dv.getUint16(0, true), S = [];
      for (let i = 0; i < n; i++) { const o = dv.getUint32(2 + i * 4, true), w = dv.getUint16(o, true), hh = dv.getUint16(o + 2, true), px = d.subarray(o + 8, o + 8 + w * hh);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh);
        for (let k = 0; k < w * hh; k++) { const c = px[k]; if (!c) continue; im.data[k * 4] = pal[c * 3] * 4.05; im.data[k * 4 + 1] = pal[c * 3 + 1] * 4.05; im.data[k * 4 + 2] = pal[c * 3 + 2] * 4.05; im.data[k * 4 + 3] = 255; }
        g.putImageData(im, 0, 0); S.push(cv); }
      OH = { ok: S.length >= 41, S };
    } catch (e) { OH = { ok: false }; }
  }
  function ohudDraw(h, dt) {
    const cv = h.q('ohud'); if (!cv) return; const on = opt.hudstyle === 'original' && !freeMode && !crazyR();
    h.hud.classList.toggle('orig', on); if (!on) return; if (!OH) ohudLoad(); if (!OH.ok) { h.hud.classList.remove('orig'); return; }
    const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = opt.filter !== 'nearest'; g.imageSmoothingQuality = 'high';
    const S = OH.S, k = Math.min(W / 640, H / 480) * (opt.hudsc / 100), c = h.car, rc = h.race, m = 10 * k;
    const put = (i, x, y, sc = 1) => { const s = S[i]; g.drawImage(s, x, y, s.width * k * sc, s.height * k * sc); return s.width * k * sc; };
    const num = (v, x, y, base, sc = 1, gap = -2) => { for (const ch of String(v)) x += put(base + (+ch), x, y, sc) + gap * k * sc; return x; };
    // posición
    if (opt.hpos && order.length > 1) { const pos = Math.max(1, order.findIndex(o => o.h === h) + 1), suf = pos % 100 >= 11 && pos % 100 <= 13 ? 13 : pos % 10 === 1 ? 10 : pos % 10 === 2 ? 11 : pos % 10 === 3 ? 12 : 13;
      const x = num(pos, m, m, 0); put(suf, x + 2 * k, m, 0.72); }
    // vueltas (cifras pequeñas y una barra inclinada)
    if (opt.hpos && rc.laps > 1) { const y = m + 50 * k, sc = 0.62, x = num(rc.phase === 'finished' ? rc.laps : Math.min(rc.lap + 1, rc.laps), m + 4 * k, y, 27, sc);
      g.save(); g.lineCap = 'round'; g.strokeStyle = '#000'; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(x + 12 * k, y + 4 * k); g.lineTo(x + 2 * k, y + 24 * k); g.stroke(); g.strokeStyle = '#f2f2f2'; g.lineWidth = 3.2 * k; g.stroke(); g.restore();
      num(rc.laps, x + 14 * k, y, 27, sc); }
    // nitro: una «r» por lata; con el turbo puesto, giran, se enciende el piloto y la barra se va vaciando
    let RX = W - m; { const mi = h.q('mini'); if (opt.hmini && mi && mi.offsetParent) { const a = mi.getBoundingClientRect(); if (a.top - r.top < H / dpr * 0.4 && a.left > r.left + r.width / 2) RX = Math.min(RX, (a.left - r.left) * dpr - m); } }   // a la izquierda del minimapa
    // nitro: cuadraditos (uno por lata), como en el marcador moderno; el que se está gastando parpadea
    if (opt.hnitro && c.nitroBar != null) { const q = 15 * k, Wd = 120 * k, x = RX - Wd; g.fillStyle = '#000'; g.fillRect(x - 2 * k, m - 2 * k, Wd + 4 * k, q * 1.5 + 4 * k); g.fillStyle = '#3a1210'; g.fillRect(x, m, Wd, q * 1.5); g.fillStyle = c.nitroT > 0 ? '#ffd23f' : '#e2231a'; g.fillRect(x, m, Wd * c.nitroBar, q * 1.5); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, m, Wd * c.nitroBar, q * 0.35); }
    else if (opt.hnitro) { const n = c.nitroInf ? 0 : Math.max(0, Math.min(12, c.nitros | 0)), act = c.nitroT > 0, q = 15 * k, gp = 5 * k;
      const tot = n + (act && !c.nitroInf ? 1 : 0); let x = RX - tot * (q + gp);
      for (let i = 0; i < tot; i++, x += q + gp) { const burn = act && i === tot - 1 && !c.nitroInf; if (burn && (performance.now() / 120 | 0) % 2) continue;
        g.fillStyle = '#000'; g.fillRect(x - 2 * k, m - 2 * k, q + 4 * k, q * 1.5 + 4 * k); g.fillStyle = burn ? '#ffd23f' : '#e2231a'; g.fillRect(x, m, q, q * 1.5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, m, q, q * 0.35); }
      if (c.nitroInf) { g.font = `900 ${26 * k}px system-ui`; g.textAlign = 'right'; g.lineWidth = 4 * k; g.strokeStyle = '#000'; g.fillStyle = act ? '#ffd23f' : '#fff'; g.strokeText('N₂O ∞', RX, m + 24 * k); g.fillText('N₂O ∞', RX, m + 24 * k); g.textAlign = 'left'; } }
    // daños
    if ((opt.damage !== '0' || trackTraffic) && !netRace) { const d = Math.min(100, Math.round(c.dmg || 0)), sc = 0.6, y = H - m - 42 * k * sc; let x = m + put(25, m, y, sc); x = num(d, x + 4 * k, y, 27, sc); put(26, x, y, sc);
      if (d >= 80) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = d >= 95 ? 'rgba(255,40,30,.5)' : 'rgba(255,170,40,.35)'; g.fillRect(0, y, x + 40 * k, 42 * k); g.globalCompositeOperation = 'source-over'; } }
    // avisos
    let msg = null; if (h.oMsg && (h.oMsg.t -= dt) > 0) msg = h.oMsg.k; if (rc.wrong && (performance.now() / 400 | 0) % 2 === 0) msg = 20;
    if (msg != null && opt.hmsg) { const s = S[msg], sc = 1.1; put(msg, (W - s.width * k * sc) / 2, H * 0.3, sc); }
  }
  function flash(h, text, secs = 2, cls = '') { const e = h.q('msg'); e.textContent = text; e.className = 'msg ' + cls; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; e.hidden = false; h.msgT = secs; }
  const recKey = h => 'brr_rec_' + recId(lvl.name) + '_' + h.car.def.name + '_' + h.race.laps;
  function getRec(h) { try { return JSON.parse(ST.get(recKey(h)) || '{}'); } catch (e) { return {}; } }
  function handleEvents(h) {
    const first = h === humans[0];   // los sonidos comunes (cuenta atrás) solo una vez
    for (const e of h.race.ev.splice(0)) {
      if (crazyNoLaps() && (e.type === 'check' || e.type === 'missed' || e.type === 'wrong' || e.type === 'lap')) continue;   // sin vueltas: nada de avisos de controles
      if (e.type === 'beep' && first && isKanjoLevel(curLevelId) && e.n >= 1 && e.n <= 3) { try { const v = new Audio('music/kj_' + e.n + '.mp3'); v.volume = Math.min(1, ((+opt.vvoice || 100) / 100) * ((+opt.vmaster || 100) / 100)); v.play().catch(() => { }); } catch (er) { } }   /* Kanjo Loop: «san, ni, ichi» en japonés con el 3, 2, 1 */
      if (e.type === 'beep') { const kj = isKanjoLevel(curLevelId) && e.n >= 1 && e.n <= 3; flash(h, kj ? '一二三'[e.n - 1] : String(e.n), 1, 'big cnt n' + e.n + (kj ? ' kanji' : ''));   /* Kanjo Loop: 三 二 一 */ if (first && audio) { audio.play('SAMPLES/BEEP3.WAV'); if (e.n === 3 && snd.pickVoice) { const v = pickV('READYGO'); if (v) audio.voice(v, true); } } }
      if (e.type === 'go') { if (isKanjoLevel(curLevelId)) flash(h, '行', 1, 'big cnt go kanji'); else flash(h, '¡YA!', 1, 'big cnt go');   /* Kanjo Loop: 行 (¡vamos!) */ if (first && audio) audio.play('SAMPLES/BEEP4.WAV'); }
      if (e.type === 'check') { flash(h, `Control ${e.num}/${e.of}  ·  ${fmt(e.split)}`, 2); if (audio) audio.play('GEN/CHECKPOI.WAV'); }
      if (e.type === 'missed' && driftMode) continue;
      if (e.type === 'missed') { if (opt.hudstyle === 'original') h.oMsg = { k: 40, t: 2.5 }; else flash(h, '¡Te has saltado un control! Vuelve atrás', 2.5, 'warn'); if (audio) audio.play('GEN/CHCKMIS.WAV'); }
      if (e.type === 'wrong') { if (audio) audio.play('GEN/WRGWAY.WAV'); if (h === humans[0]) say(['WRONG', 'WRGWAY', 'BACKW'], 0.7, false); }
      if (e.type === 'lap' || e.type === 'finish') { if (!h.testRun) ghostLap(h, e.lapTime); }
      if (e.type === 'lap') {
        const rec = getRec(h), best = !h.testRun && (!rec.lap || e.lapTime < rec.lap); if (best) { rec.lap = e.lapTime; ST.set(recKey(h), JSON.stringify(rec)); }
        flash(h, `Vuelta ${e.lap}: ${fmt(e.lapTime)}${best ? '  ·  ¡récord!' : ''}${e.final ? '  ·  ÚLTIMA VUELTA' : ''}`, 3); if (e.final && opt.hudstyle === 'original') h.oMsg = { k: 21, t: 3 };
        if (ttMode && !netRace && humans.length === 1 && h.race.lapTimes.length && e.lapTime <= Math.min(...h.race.lapTimes)) { lbSubmit(lvl.name, h.car.def.name, e.lapTime, null); if (false && reto) lbSubmit(reto.id, h.car.def.name, e.lapTime, null); }   // contrarreloj y reto: cada vuelta buena cuenta ya (aunque no termines)
        if (audio) audio.play(e.final ? 'GEN/FINLAP.WAV' : 'GEN/LAPCOM.WAV'); if (e.final && h === humans[0]) setTimeout(() => say(['LASTLAP', 'LAST', 'FINAL'], 0.9), 900); else if (best && h === humans[0]) say(['RECORD', 'FAST', 'BEST'], 0.5, false);
      }
      if (e.type === 'finish' && isKanjoLevel(curLevelId)) { try { const v = new Audio('music/kj_fin.mp3'); v.volume = Math.min(1, ((+opt.vvoice || 100) / 100) * ((+opt.vmaster || 100) / 100)); v.play().catch(() => { }); } catch (er) { } }   /* Kanjo Loop: grito al cruzar la meta */
      if (e.type === 'finish') humanFinished(h, e);
    }
  }
  function humanFinished(h, e) {
    const rec = getRec(h); h.newLap = !rec.lap || e.lapTime < rec.lap; h.newTotal = !rec.total || e.total < rec.total;
    if (h.newLap) rec.lap = e.lapTime; if (h.newTotal) rec.total = e.total;
    if (!h.testRun) ST.set(recKey(h), JSON.stringify(rec));
    h.done = true; h.total = e.total; updatePositions(0); h.pos = order.findIndex(o => o.h === h) + 1;
    if (h === humans[0] && crazy && crazy.mode === 'kart' && h.pos === 1 && order.length > 1) achUnlock('m_kart');
    if (h === humans[0] && !freeMode) { const withRivals = order.length > 1; statsAdd(S => { S.races = (S.races || 0) + 1; if (withRivals && h.pos === 1) S.wins = (S.wins || 0) + 1; if (withRivals && h.pos <= 3) S.podiums = (S.podiums || 0) + 1; if (h.newLap) S.recLaps = (S.recLaps || 0) + 1; }); statsFlush(); }
    if (humans.length > 1) { h.q('done').textContent = h.pos === 1 ? '¡1º! ¡GANADOR!' : h.pos + 'º'; h.q('done').hidden = false; }
    if (h === humans[0] && !freeMode) { const withR = order.length > 1, win = withR && h.pos === 1;
      achUnlock('primera'); if (win) achUnlock('victoria'); if (win && !h.usedNitro) achUnlock('sinnitro'); if (win && h.wasLast) achUnlock('remontada');
      if (ttMode && h.newLap) achUnlock('record'); if (netRace) { achUnlock('online'); if (win) achUnlock('onlinewin'); }
      if (isKanjoLevel(curLevelId) && !kjLibre) { achUnlock('kj_corre'); if (win) achUnlock('kj_gana'); if (!h.car.kjHit) achUnlock('kj_limpio'); if (ttMode) achUnlock('kj_tt'); }   // Kanjo Loop
      if (isMxLevel(curLevelId)) { achUnlock('mx_corre'); if (withR && h.pos <= 3) achUnlock('mx_podio'); if (win) achUnlock('mx_gana'); if (!h.car.mxFell) achUnlock('mx_limpio'); if (netRace) achUnlock('mx_online');   // motocross
        const mp = String(curLevelId).split('~')[1].replace(/-r\d+$/, ''), S0 = statsGet(), M = S0.mxT || {}; M[mp] = 1; statsAdd(S2 => S2.mxT = M); if ((BRR.MX_TRACKS || []).every(g => M[g.id.replace(/-r\d+$/, '')])) achUnlock('mx_todos'); }
      if (humans.length >= 2) achUnlock('fiesta'); if (opt.paint && myTeamName()) achUnlock('estilo');
      const S = statsGet(); if ((S.races || 0) >= 50) achUnlock('veterano'); if ((S.km || 0) >= 100) achUnlock('km100');
      statsAdd(S2 => { S2.tracks = S2.tracks || {}; if (!lvl.custom) S2.tracks[lvl.name] = 1; if (front && front.tracks && Object.keys(S2.tracks).length >= front.tracks.filter(t => !t.custom).length) achUnlock('turista'); }); }
    if (audio) { const v = snd.pickVoice && (pickV('FINISH') || pickV('GAMEOVER')); if (v) audio.voice(v, true); }
    // resultados cuando han llegado todos los jugadores (o 45 s después del primero)
    if (humans.every(x => x.done) && rivals.filter(r => r.remote && !r.isAI).every(r => r.fin != null)) setTimeout(showResults, 1500);
    else if (netRace) { const iv = setInterval(() => { if (state !== 'race' || !netRace) return clearInterval(iv); if (rivals.filter(r => r.remote && !r.isAI).every(r => r.fin != null)) { clearInterval(iv); setTimeout(showResults, 1000); } }, 500); if (!finishTimer) finishTimer = setTimeout(showResults, 45000); }
    else if (!finishTimer) finishTimer = setTimeout(() => { for (const x of humans) if (!x.done) { x.done = true; x.dnf = true; } showResults(); }, 45000);
  }
  let finishTimer = null, netResT = null;
  function showResults() {
    { const sb = document.getElementById('specbar'); if (sb) sb.hidden = true; }
    clearTimeout(finishTimer); finishTimer = null; if (state !== 'race' && state !== 'results') return;
    updatePositions(0);
    const multi = humans.length > 1, h0 = humans[0], rec = getRec(h0), bestLap = h0.race.lapTimes.length ? Math.min(...h0.race.lapTimes) : null;
    const who = o => o.h ? (multi ? 'Jugador ' + (o.h.i + 1) : 'Tú') : o.name && !o.isAI ? esc(o.name) + ' <small style="color:var(--mut)">(online)</small>' : teamLabel(o.car);   // sin el tipo de piloto de la IA
    const posRows = (rivals.length || multi) ? `<tr class="hdr"><td colspan="2">Clasificación</td></tr>` + order.map((o, i) => `<tr${o.h ? ' class="me"' : ''}><td>${headImg(o.car.team, 26)}${i + 1}. ${who(o)}</td><td>${crazyR() ? (crazy.mode === 'derby' ? (o.car.out ? '💦 al agua' : '🏆 en pie') + (o.car.dbK ? ' · 💥 ' + o.car.dbK : '') : crazy.loser && crazy.loser.car === o.car ? '💣 ¡bum!' : o.car.cop ? '🚨 poli' : o.car.robber && o.car.out ? '💰 pillado' : o.car.robber ? '💰 caco libre' : o.car.zombie ? '🧟 zombi' : o.car.out ? 'eliminado' : 'superviviente') : o.race.finishT != null ? fmt(o.race.finishT) : 'en carrera'}</td></tr>`).join('') : '';
    const laps = multi || crazyR() ? '' : `<tr class="hdr"><td colspan="2">Tus vueltas</td></tr>` + h0.race.lapTimes.map((t, i) => `<tr${t === bestLap ? ' class="best"' : ''}><td>Vuelta ${i + 1}</td><td>${fmt(t)}</td></tr>`).join('') + `<tr class="tot"><td>Total</td><td>${fmt(h0.total)}</td></tr>`;
    $('r_list').innerHTML = posRows + laps;
    const myPos = h0.pos || order.findIndex(o => o.h === h0) + 1;
    $('r_rec').textContent = crazyR() ? CRAZY_NAME[crazy.mode] + ' · ' + order.filter(o => o.car.out).length + ' eliminados' : multi ? '' : (h0.newTotal ? '¡Nuevo récord de carrera! ' : 'Récord de carrera: ' + fmt(rec.total) + '. ') + (h0.newLap ? '¡Nueva mejor vuelta!' : 'Mejor vuelta: ' + fmt(rec.lap) + '.');
    const winner = order[0];
    const lvlN = () => { const t = front && front.tracks && front.tracks.find(x => x.id === curLevelId); return lvl.title || (t ? tname(t) : lvl.name); };   // el nombre del circuito (Australia), no su archivo (CITY1)
    $('r_title').textContent = multi ? (winner.h ? '¡Gana el Jugador ' + (winner.h.i + 1) + '!' : (winner.car.teamName ? '¡Gana ' + winner.car.teamName + '!' : 'Gana el equipo ' + TEAM[winner.car.team].n)) + ' · ' + lvlN()
      : rivals.length ? (myPos === 1 ? '¡Has ganado!' : `Has quedado ${myPos}º`) + ' · ' + lvlN() : 'Carrera terminada · ' + lvl.name;
    if (crazyR() && !multi) { const me = h0.car; $('r_title').textContent = (crazy.mode === 'bomba' ? (me.out ? '¡Bum! Has perdido' : '¡Último superviviente!') : crazy.mode === 'zombie' ? (me.zombie ? 'Te han infectado' : '¡Has sobrevivido!') : crazy.mode === 'polis' ? (crazy.team === 'cops' ? '¡Ganan los polis!' : '¡Ganan los cacos!') + ((crazy.team === 'cops') === me.cop ? ' · ¡HAS GANADO!' : ' · has perdido') : myPos === 1 ? '¡Último superviviente!' : 'Eliminado · ' + myPos + 'º') + ' · ' + lvlN(); }
    if (ttMode && !multi && bestLap) { lbSubmit(lvl.name, car.def.name, bestLap, h0.total); $('r_title').textContent = 'Contrareloj · ' + lvlN() + ' · mejor vuelta ' + fmt(bestLap);
      if (reto && reto.level === curLevelId) { if (h0.total && !h0.dnf) { lbSubmit(reto.id, car.def.name, h0.total, h0.total); achUnlock('reto'); } $('r_title').textContent = '⭐ Reto semanal · ' + lvlN() + ' · tiempo total ' + fmt(h0.total); } }   // el reto: tiempo total de todas las vueltas
    if (tourMode && rivals.length) { $('r_rec').textContent += ' ' + tournResult(myPos); $('r_again').hidden = true; $('r_menu').textContent = 'Volver al torneo'; }
    else if (gpRace && !netRace) { $('r_rec').textContent = gpResult(myPos); $('r_again').hidden = !!opt[chK()]; $('r_menu').textContent = isF1() ? 'Volver a Fórmula 1' : isKart() ? 'Volver al karting' : 'Volver al Grand Prix'; gpBack = 'gp'; }
    else { $('r_again').hidden = false; $('r_menu').textContent = 'Menú'; }
    if (netRace) { $('r_again').hidden = !BRR_net.isHost; $('r_again').textContent = 'Revancha'; $('r_again').onclick = BRR_net.isHost ? () => { toMenu(); setTimeout(() => { if (BRR_net.isHost && BRR_net.room) netLaunch(); }, 900); } : null; }
    else { $('r_again').textContent = 'Repetir'; $('r_again').onclick = restart; }
    if (netRace) { netRace.resultIds = order.map(o => o.h ? { id: BRR_net.id, name: opt.netName || 'Piloto' } : { id: o.id, name: o.name || 'IA' }).filter(x => x.id);
      clearTimeout(netResT); netResT = setTimeout(() => { if (state === 'results' && netRace) toMenu(); }, 12000); $('r_menu').textContent = 'Volver a la sala'; }
    if (front && front.bg.results) $('results').style.backgroundImage = `url(${front.bg.results})`;
    state = 'results';
    if (orig && fromOrig && opt.menu !== 'moderno') {   // resultados en la pantalla original (RESULSCN)
      const rows = order.slice(0, 6).map((o, i) => `${i + 1}. ${o.h ? (multi ? 'JUGADOR ' + (o.h.i + 1) : 'TU') : (o.car.teamName ? o.car.teamName.toUpperCase() : 'EQUIPO ' + TEAM[o.car.team].n.toUpperCase())}  ${o.race.finishT != null ? fmt(o.race.finishT) : '--'}`);
      if (audio) { audio.stopAll(); audio.playTrack(2); }
      orig.results(rows, $('r_title').textContent.replace(' · ', ' - ').toUpperCase().slice(0, 26), $('r_rec').textContent.toUpperCase().slice(0, 48), () => { orig.close(); toMenu(); });
      return;
    }
    $('r_replay').hidden = !rpRec || rpRec.frames.length < 10; { const b = $('r_rpsave'); b.hidden = $('r_replay').hidden; b.disabled = !!(rpRec && rpRec.savedId); b.textContent = rpRec && rpRec.savedId ? '✓ Repetición guardada' : '💾 Guardar repetición'; } $('results').hidden = false;
  }
  $('r_again').onclick = restart;
  function toMenu() { if (R) R.toon = false;
    { const sb = document.getElementById('specbar'); if (sb) sb.hidden = true; const ph = document.getElementById('phuds'); if (ph) ph.style.visibility = ''; }   /* fuera la barra de espectador (derby: al morir se pasa a espectador) */
    if (netRace) { const ids = netRace.resultIds; netRace = null; netWait = false; clearTimeout(netResT); $('netbar').hidden = true; if (BRR_net.isHost && BRR_net.room) netAfterRace(ids); fromOrig = false; if (orig) orig.close(); opt.menu = 'moderno';
      setTimeout(() => { go(BRR_net.lanUrl ? 'lan' : 'online'); netRenderRoom(); }, 50); }
    statsFlush(); clearTimeout(finishTimer); finishTimer = null; $('results').hidden = true; if (audio) { audio.stopAll(); audio.stopMusic(); }
    retoEnd(); if (crazyPick === 'drift' || crazyPick === 'gp' || crazyPick === 'kartgp' || crazyPick === 'derby') crazyPick = 'normal'; if (driftMode && lvl) for (const h of humans) { const D = h.drift; if (D && D.chain > 0) { D.total += Math.round(D.chain * D.mult); D.chain = 0; if (D.total > D.best) { D.best = D.total; if (!netRace) ST.set(driftKey(), String(D.best)); } } }   /* al salir se cobra el combo en curso (derrapando sin parar no se cobraba nunca) */ driftMode = false; driftNet = null; gpMode = false; gpRace = false; state = 'menu'; show('menu'); if (gpBack) { gpBack = false; } if (edBack) { edBack = false; setTimeout(() => { if (BRR.editor3d && BRR.editor && BRR.editor._from3d) { BRR.editor._from3d = false; BRR.editor3d.open(edTrack); } else if (BRR.editor) BRR.editor.open(edTrack); }, 30); } renderTourn(); selectTrack(opt.level, false); tourMode = false; ttMode = false; freeMode = false; kjLibre = false; go(view, true); if (qmode === 'tt' && view === 'tt') refreshLB();
    if (orig && fromOrig && opt.menu !== 'moderno') { fromOrig = false; state = 'origmenu'; if (!orig.on) { orig.on = true; orig.root.hidden = false; orig.loop(); } if (audio) audio.playTrack(2); orig.globe(); }
    else menuMusic();
  }
  $('r_menu').onclick = toMenu;
  $('r_replay').onclick = () => rpOpen();
  // ---------- minimapa (recorrido + controles + coches) ----------
  let mm = null, mmPath = null;
  function prepMinimap() {
    // el dibujo del recorrido: la trazada real de una vuelta grabada del original (los coches van justo por ahí); si no hay, el .CSE
    if (lvl.derby) { const D = lvl.derby; let R0 = 1; for (const q of D.PC) for (const e of [q.a, q.b]) R0 = Math.max(R0, Math.abs(e[0] - D.c[0]) + q.w, Math.abs(e[2] - D.c[2]) + q.w); mm = { cx: D.c[0], cz: D.c[2], sz: R0 * 2.1 }; mmPath = null; return; }   // derbi: la arena vista desde arriba
    let P = lvl.course;
    try { const recs = BRR.loadReplays(lvl), S = BRR.S, a = -lvl.start.yaw, gx = lvl.start.x / S, gz = -lvl.start.z / S, fw = [Math.sin(a), Math.cos(a)], rt = [Math.cos(a), -Math.sin(a)];
      for (const rec of recs) { const sl = lvl.gridSlots[rec.slot] || [0, 0, 0], L = BRR.replayLine(lvl, rec, gx + rt[0] * sl[0] + fw[0] * sl[1], gz + rt[1] * sl[0] + fw[1] * sl[1], (lvl.start.a16 || 0) + (sl[2] || 0), 0.25);
        if (L) { P = L.pts.map(q => q.p); break; } } } catch (e) { }
    mm = null; if (!P.length) return; mmPath = P;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    const sz = Math.max(x1 - x0, z1 - z0) * 1.15 || 1; mm = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, sz };
  }
  function drawMinimap(h) {
    const c = h.q('mini'); c.hidden = !mm; if (!mm) return; const g = c.getContext('2d'), W = c.width, s = W / mm.sz;
    const X = p => W / 2 + (p[0] - mm.cx) * s, Y = p => W / 2 + (p[2] - mm.cz) * s;
    g.clearRect(0, 0, W, W); g.lineJoin = 'round';
    if (lvl.derby) { g.lineCap = 'butt'; const D = lvl.derby, ys = D.PC.map(q => q.a[1] + q.b[1]), y0 = Math.min(...ys), y1 = Math.max(...ys) + 0.01;
      for (const q of D.PC.slice().sort((a, b) => (a.a[1] + a.b[1]) - (b.a[1] + b.b[1]))) { const t = ((q.a[1] + q.b[1]) - y0) / (y1 - y0), w = Math.max(3, q.w * s), A = [q.a[0] - q.ux * q.e, 0, q.a[2] - q.uz * q.e], B = [q.b[0] + q.ux * q.e, 0, q.b[2] + q.uz * q.e];
        g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(X(A), Y(A)); g.lineTo(X(B), Y(B)); g.stroke(); g.strokeStyle = `rgba(${150 + 90 * t | 0},${120 + 90 * t | 0},${80 + 90 * t | 0},.92)`; g.lineWidth = w; g.stroke(); } }
    else {
    g.beginPath(); (mmPath || lvl.course).forEach((p, i) => i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))); g.closePath();
    const rw = Math.max(11, s * 16);   // ancho de la carretera a escala (unos 16 m), para que los coches caigan dentro
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = rw + 6; g.stroke(); g.strokeStyle = 'rgba(235,240,248,.88)'; g.lineWidth = rw; g.stroke();
    // controles: una raya amarilla que cruza la carretera (la meta en blanco y negro); el siguiente, más gruesa y brillante
    g.lineCap = 'butt';
    for (const gt of h.race.gates) {
      const nx = gt.num === h.race.expected, ax = gt.ax || [1, 0, 0], al = Math.hypot(ax[0], ax[2]) || 1, L = rw / 2 + (nx ? 6 : 4), dx = ax[0] / al * L, dy = ax[2] / al * L, x = X(gt.c), y = Y(gt.c);
      const line = (w, col, dash) => { g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke(); };
      if (gt.num === 0) { line(7, '#000'); line(5, '#fff', [4, 4]); }
      else { line(nx ? 7 : 5, 'rgba(0,0,0,.6)'); line(nx ? 4.5 : 2.5, nx ? '#ffd23f' : 'rgba(255,210,63,.55)'); }
    }
    }
    g.setLineDash([]);
    const dot = c2 => { g.fillStyle = c2.zombie ? '#46cd3c' : c2.cop ? '#2f5cff' : carCol(c2); g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(X(c2.p), Y(c2.p), 6, 0, 7); g.fill(); g.stroke(); };
    for (const r of rivals) if (!r.car.out) dot(r.car); for (const o of humans) if (o !== h && !o.car.out) dot(o.car);
    const cc = h.car, f = cc.forward(), a = Math.atan2(f[0], -f[2]);
    g.save(); g.translate(X(cc.p), Y(cc.p)); g.rotate(a); g.fillStyle = carCol(cc); g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
  }

  // ---------- entrada ----------
  // Controles: con 1 jugador vale todo (teclado completo + cualquier mando).
  // Con varios: cada mando conectado es un jugador; si faltan mandos, los primeros juegan con teclado
  // (J1: WASD, Espacio freno de mano, Mayús izq. nitro · J2: flechas, Ctrl dcho. freno de mano, Intro nitro).
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Escape' && photo) { togglePhoto(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    if (state === 'race' && e.code === 'KeyO') toggleLight();
    if ((state === 'race' || photo) && e.code === 'KeyF' && document.activeElement.tagName !== 'INPUT') togglePhoto();
    if (state === 'race') {
      for (const h of humans) { const K = h.ctl && h.ctl.kb && KB[h.ctl.kb]; if (!K || e.repeat) continue;
        if (K.cam.includes(e.code)) cycleCam(h); if (K.reset.includes(e.code)) recoverHuman(h); }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace'].includes(e.code)) e.preventDefault();
    }
  });
  addEventListener('keyup', e => keys[e.code] = false);
  const CAMS = ['cerca', 'lejos', 'alta', 'capo', 'parachoques', 'tv', 'cenital'], CAM_N = { cerca: 'persecución cerca', lejos: 'persecución lejos', alta: 'persecución alta', capo: 'cabina', parachoques: 'parachoques', tv: 'televisión', cenital: 'cenital (miniaturas)' };
  function cycleCam(h = humans[0]) { const cur = h.camMode || opt.cam, nx = CAMS[(CAMS.indexOf(cur) + 1) % CAMS.length]; h.camMode = nx; h.cam.init = h.cam.posInit = false; if (h.i === 0) { opt.cam = nx; $('o_cam').value = nx; save(); } flash(h, 'Cámara: ' + CAM_N[nx], 1.2); }
  // comparador: iluminación original de 1995 / moderna, en plena carrera
  function toggleLight() { opt.light = opt.light === 'original' ? 'moderna' : 'original'; $('o_light').value = opt.light; R.mode = opt.light === 'original' ? 0 : 1; R.setShadows(R.mode ? opt.shadows : 0); save();
    for (const h of humans) flash(h, opt.light === 'original' ? 'Iluminación original (1995)' : 'Iluminación moderna', 1.4); }
  // pausa automática al cambiar de ventana o de pestaña (o al suspender el ordenador)
  const autoPause = () => { if (opt.autopause !== false && state === 'race' && !netRace && !photo) togglePause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); }); addEventListener('blur', autoPause);
  addEventListener('pagehide', () => { try { if (BRR_net.room) BRR_net.leave(); } catch (e) { } });   // al cerrar la pestaña se avisa a los demás (el anfitrión pasa el testigo)
  // ---------- modo foto: la carrera se congela y la cámara vuela libre ----------
  let photo = null;
  function togglePhoto() {
    $('ph_cover').hidden = true;
    if (photo && ed3d) { photo = null; ed3d = false; $('photo').hidden = true; document.body.classList.remove('photo'); R.exposure = 0; R.dof = 0; if (document.pointerLockElement) document.exitPointerLock(); toMenu(); return; }   // vista 3D del editor: al salir, de vuelta al editor
    if (photo) { photo = null; $('photo').hidden = true; R.exposure = 0; R.dof = 0; document.body.classList.remove('photo'); $('hud').hidden = false; if (document.pointerLockElement) document.exitPointerLock(); last = performance.now(); return; }
    if (state !== 'race' || netRace || !humans.length) return;
    const cam = humans[0].cam, f = V.norm(V.sub(cam.look, cam.pos));
    photo = { p: cam.pos.slice(), yaw: Math.atan2(-f[0], -f[2]), pitch: Math.asin(Math.max(-1, Math.min(1, f[1]))) };
    $('photo').hidden = false; $('ph_hud').checked = false; $('hud').hidden = true; $('ph_exp').value = 0; $('ph_dof').value = 0;
  }
  $('ph_exit').onclick = togglePhoto; $('ph_cover').onclick = () => { coverShot = true; };
  $('ph_hud').onchange = () => { $('hud').hidden = !$('ph_hud').checked; };
  $('ph_exp').oninput = () => R.exposure = +$('ph_exp').value / 100 * 1.5;
  $('ph_dof').oninput = () => R.dof = +$('ph_dof').value / 100;
  let photoShot = false; $('ph_shot').onclick = () => { photoShot = true; };
  $('ph_fix').onclick = () => { for (const h of humans) { dentReset(h.car); h.car.hitV = 0; } };   /* modo foto: quitar las abolladuras (el % de daño se queda como está) */
  canvas.addEventListener('click', () => { if (photo && canvas.requestPointerLock) canvas.requestPointerLock(); });
  addEventListener('mousemove', e => { if (photo && document.pointerLockElement === canvas) { photo.yaw -= e.movementX * 0.0025; photo.pitch = Math.max(-1.45, Math.min(1.45, photo.pitch - e.movementY * 0.0025)); } });
  function photoFrame(dt) {
    const P = photo; let mx = 0, mz = 0, my = 0, fast = keys.ShiftLeft || keys.ShiftRight;
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyE) my += 1; if (keys.KeyQ) my -= 1;
    const gp = pads()[0]; if (gp) { const dz = v => Math.abs(v) < 0.15 ? 0 : v; mx += dz(gp.axes[0] || 0); mz -= dz(gp.axes[1] || 0); P.yaw -= dz(gp.axes[2] || 0) * 2 * dt; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dz(gp.axes[3] || 0) * 2 * dt));
      my += (gp.buttons[7] ? gp.buttons[7].value : 0) - (gp.buttons[6] ? gp.buttons[6].value : 0); if (gp.buttons[0] && gp.buttons[0].pressed) fast = true; }
    const sp = (fast ? 30 : 8) * dt, cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), cp = Math.cos(P.pitch), spp = Math.sin(P.pitch);
    P.p = [P.p[0] + (-sy * mz + cy * mx) * sp, P.p[1] + my * sp, P.p[2] + (-cy * mz - sy * mx) * sp];
    const g = lvl.terrain(P.p[0], P.p[2]) + 0.3; if (P.p[1] < g) P.p[1] = g;
    const cam = humans[0].cam; cam.pos = P.p; cam.look = [P.p[0] - sy * cp, P.p[1] + spp, P.p[2] - cy * cp]; cam.up = [0, 1, 0];
    // enfoque automático en tu coche
    const d = Math.max(0.5, V.len(V.sub(humans[0].car.p, P.p))), F = opt.far, n = 0.3; R.focusZ = (F / (F - n)) * (1 - n / d);
  }
  let pauseAt = 0, navPhB = false;
  // ---------- controles táctiles (móvil / tablet): aparecen al tocar la pantalla durante la carrera ----------
  const TOUCH = { on: false, k: {}, was: false };
  (function touchSetup() {
    const root = document.createElement('div'); root.id = 'touch'; root.hidden = true;
    root.innerHTML = `<div class="tl"><button data-k="left" aria-label="Izquierda">◀</button><button data-k="right" aria-label="Derecha">▶</button></div>
      <div class="tr"><button data-k="act" class="sm" aria-label="Objeto / salto">★</button><button data-k="nitro" class="sm" aria-label="Nitro">N₂O</button><button data-k="hb" class="sm" aria-label="Freno de mano">⊓</button>
        <button data-k="brake" aria-label="Freno">▼</button><button data-k="gas" class="big" aria-label="Acelerar">▲</button></div>
      <div class="rot">⟳ Gira el móvil para jugar en horizontal</div><div class="tt"><button data-t="pause" aria-label="Pausa">⏸</button><button data-t="cam" aria-label="Cámara">🎥</button><button data-t="reset" aria-label="Volver a la pista">↺</button><button data-k="horn" aria-label="Bocina">📯</button></div>`;
    document.body.appendChild(root);
    const set = (b, on) => { const k = b.dataset.k; if (k) { TOUCH.k[k] = on; b.classList.toggle('on', on); } };
    for (const b of root.querySelectorAll('button')) {
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { } set(b, true);
        const t = b.dataset.t; if (t === 'pause') togglePause(); else if (t === 'cam' && humans[0]) cycleCam(humans[0]); else if (t === 'reset' && humans[0]) recoverHuman(humans[0]);
        if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) { } });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => set(b, false));
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    // se activan con el primer toque (o en pantallas táctiles) y solo se ven en carrera
    const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    TOUCH.on = coarse || opt.touch === 'si'; if (opt.touch === 'no') TOUCH.on = false;
    window.addEventListener('touchstart', () => { TOUCH.lastT = Date.now(); if (opt.touch !== 'no' && !TOUCH.on) TOUCH.on = true; }, { passive: true });
    setInterval(() => { if (pads().some(g => g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > 0.4))) TOUCH.padT = Date.now();   // jugando con mando: los botones táctiles se esconden hasta que vuelvas a tocar la pantalla
      const on = opt.touch === 'si' || (opt.touch !== 'no' && TOUCH.on && !((TOUCH.padT || 0) > (TOUCH.lastT || 0)));
      const vis = on && state === 'race' && !photo && humans.length === 1; if (root.hidden === vis) root.hidden = !vis; document.body.classList.toggle('touchui', vis); if (!vis) for (const k in TOUCH.k) TOUCH.k[k] = false; }, 200);
  })();
  function togglePause() { pauseAt = performance.now();
    if (netRace && state === 'race') { $('pause').hidden = !$('pause').hidden; return; }
    if (state === 'race') { state = 'pause'; show('pause'); if (audio && audio.ctx) audio.ctx.suspend();
      $('p_swap').hidden = !((freeMode || driftSwap()) && humans.length === 1 && !netRace); }
    else if (state === 'pause') { state = 'race'; show('hud'); last = performance.now(); if (audio && audio.ctx) audio.ctx.resume(); }
  }
  $('p_resume').onclick = togglePause;
  $('p_photo').onclick = () => { if (state === 'pause') togglePause(); if (state === 'race' && !photo) togglePhoto(); };
  const driftSwap = () => crazyPick === 'drift' && !netRace && humans.length === 1;   /* modo drift: también se puede cambiar, entre los coches de drift */
  // modo libre: cambiar de vehículo sin salir (aparece en el mismo sitio, mirando hacia donde ibas)
  async function swapVehicle(veh) {
    const h = humans[0]; if (!h || !lvl || !veh || veh === h.car.def.name || !ghostVeh(veh)) return;   // (aviso de la 0.53: vehículo vacío)
    const old = h.car, d = await BRR.loadVehicle(files, veh, lvl, old.team, { glass: garGlass(garMine(veh)), gar: garMine(veh), logo: await myLogoRGBA(), logoHi: opt.logo === 'custom' ? await logoHiOf(opt.customLogoHi || opt.customLogo) : myLogoData() ? await logoHiOf(myLogoData()) : null, paint: hexRGB(opt.paint) });
    const c = new BRR.Car(d, lvl); Object.assign(c, { team: old.team, isPlayer: true, human: 0, paintHex: old.paintHex, teamName: old.teamName, headArgs: old.headArgs, headDraw: old.headArgs ? await driverHead(...old.headArgs, d) : null, gpMode: old.gpMode, driftMode: old.driftMode, nitros: old.nitros, nitroInf: old.nitroInf }); driftGear(c);
    const f = old.forward(); c.reset(old.p[0], old.p[2], Math.atan2(-f[0], -f[2]), old.p[1]);
    garApply(c, garMine(veh));
    h.car = c; if (h === humans[0]) car = c; h.draw = R.upload(d.mesh); h.dd = vehDraw(d); if (h === humans[0]) carDraw = { body: h.draw, ...vehDraw(d) }; { const rw = rimWheels(d, garMine(d.name)); if (rw) carDraw = { ...carDraw, wheels: carDraw.wheels.map((w, i) => rw[i] || w) }; } h.cam.init = h.cam.posInit = false; if (fx) fx.reset();
    try { await startSounds(lvl.name, d); } catch (e) { }
    if (driftSwap()) opt.driftCar = veh; else opt.vehicle = veh; save();
  }
  // menú de vehículos (desde la pausa del modo libre): cuadrícula con la foto de cada uno; los del circuito, primero y marcados
  $('p_swap').onclick = async () => {
    show('vehpick'); const DS = driftSwap(), cur = humans[0].car.def.name, own = DS ? [] : await carsFor(lvl.name), all = DS ? DRIFT_CARS.filter(ghostVeh) : BRR.VEHICLES.filter(n => files.has(n + '.VHC')).concat(own.filter(n => BRR.CUSTOM_CARS && BRR.CUSTOM_CARS[n])), list = own.filter(n => all.includes(n)).concat(all.filter(n => !own.includes(n)));
    $('vp_grid').innerHTML = list.map(n => `<div class="pitem${n === cur ? ' on' : ''}" tabindex="0" data-v="${n}"><img alt=""><span>${esc(VEH_NAMES[n] || n)}</span>${own.includes(n) ? '<small>★ <span>De este circuito</span></small>' : ''}</div>`).join('');
    for (const el of $('vp_grid').querySelectorAll('.pitem')) el.onclick = async () => { el.style.opacity = 0.5; try { await swapVehicle(el.dataset.v); } finally { show('pause'); togglePause(); } };
    setTimeout(() => navFocusFirst($('vehpick')), 0);
    for (const el of $('vp_grid').querySelectorAll('.pitem')) { if ($('vehpick').hidden) break; try { const t = await orig.h.carThumb(el.dataset.v, humans[0].car.team || 1, lvl.name, opt.paint); el.querySelector('img').src = t.frame(0.75).toDataURL(); } catch (e) { } }
  };
  $('vp_back').onclick = () => { show('pause'); setTimeout(() => navFocusFirst($('pause')), 0); };
  $('p_menu').onclick = () => { if (audio && audio.ctx) audio.ctx.resume(); toMenu(); };
  $('p_restart').onclick = () => { if (audio && audio.ctx) audio.ctx.resume(); restart(); };
  for (const b of document.querySelectorAll('.optbtn')) b.onclick = () => { $('optpanel').hidden = !$('optpanel').hidden; };
  const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.connected);
  // mandos "de verdad": se apunta cómo está cada uno al aparecer (algunos aparatos virtuales o volantes tienen ejes o botones fijos);
  // se da por bueno en cuanto se pulsa un botón o se mueve un eje respecto a ese reposo
  const padInfo = new Map();
  function padSeen(gp) {
    let I = padInfo.get(gp.index); if (!I || I.id !== gp.id) { I = { id: gp.id, ax: [...gp.axes], bt: gp.buttons.map(b => b.pressed), active: false }; padInfo.set(gp.index, I); }
    if (!I.active && (gp.buttons.some((b, i) => b.pressed && !I.bt[i]) || gp.axes.some((v, i) => Math.abs(v - (I.ax[i] || 0)) > 0.5))) I.active = true;
    return I;
  }
  const padsFor = ctl => { if (ctl.pad == null) return []; const P = pads(); if (ctl.pad !== 'all') return P.filter(g => g.index === ctl.pad);
    const A = P.filter(g => padSeen(g).active); return A.length ? A : P; };
  function assignControls() {
    const P = pads(), n = humans.length;
    // 1 jugador: valen TODOS los mandos a la vez (en muchos PC el sistema enseña varios aparatos: el mando de verdad no siempre es el primero)
    if (n === 1) { humans[0].ctl = { kb: 'all', pad: 'all' }; return; }
    P.sort((a, b) => (padSeen(b).active ? 1 : 0) - (padSeen(a).active ? 1 : 0) || a.index - b.index);   // primero los que se han usado de verdad
    const cnt = P.filter(g => padSeen(g).active).length || P.length, kbN = Math.min(2, Math.max(0, n - cnt)); let pi = 0;
    humans.forEach((h, i) => { h.ctl = i < kbN ? { kb: kbN === 1 ? 'all' : (i === 0 ? 'A' : 'B'), pad: null } : { kb: null, pad: P[pi] ? P[pi++].index : null }; });
  }
  const KB = {
    all: { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], hb: ['Space'], nitro: ['ShiftLeft', 'KeyN'], horn: ['KeyH'], cam: ['KeyC'], reset: ['KeyR'], ramp: ['KeyT'], pipe: ['KeyG'], jump: ['KeyV'], item: ['KeyE', 'KeyX'], climb: ['KeyE'], dive: ['KeyQ'], lookL: ['KeyJ'], lookR: ['KeyL'], lookB: ['KeyK'] },
    A: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], hb: ['Space'], nitro: ['ShiftLeft'], horn: ['KeyH'], cam: ['KeyC'], reset: ['KeyR'], ramp: ['KeyT'], pipe: ['KeyG'], jump: ['KeyV'], item: ['KeyE'], climb: ['KeyE'], dive: ['KeyQ'], lookL: [], lookR: [], lookB: [] },
    B: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], hb: ['ControlRight'], nitro: ['Enter', 'ShiftRight'], horn: ['Numpad0', 'Backslash'], cam: [], reset: ['Backspace'], ramp: ['Numpad1', 'Period'], pipe: ['Numpad2', 'Comma'], jump: ['Numpad3', 'Slash'], item: ['Numpad4', 'Quote'], climb: ['PageUp'], dive: ['PageDown'], lookL: [], lookR: [], lookB: [] },
  };
  // controles a gusto (Opciones → Controles): se guardan en opt.keys / opt.pad y se aplican encima de los de fábrica
  const KB_DEF = JSON.parse(JSON.stringify(KB));
  const PAD_DEF = { throttle: [7, 0], brake: [6, 2], hb: [1], item: [5], nitro: [4], horn: [10], lookB: [11], reset: [3], cam: [8], ramp: [14], pipe: [15], jump: [12], climb: [12], dive: [13] };
  let PAD = { ...PAD_DEF };
  function applyBindings() {
    for (const L of Object.keys(KB_DEF)) for (const a of Object.keys(KB_DEF[L])) KB[L][a] = ((opt.keys || {})[L] || {})[a] || KB_DEF[L][a].slice();
    PAD = {}; for (const a of Object.keys(PAD_DEF)) PAD[a] = (opt.pad || {})[a] || PAD_DEF[a].slice();
    if (!(opt.pad || {}).lookB && PAD.horn.includes(11)) PAD.horn = PAD.horn.filter(x => x !== 11);   // antes L3 y R3 eran la bocina: R3 pasa a mirar atrás
  }
  applyBindings();
  // pantalla de controles
  const K_ACT = [['up', 'Acelerar'], ['down', 'Frenar / marcha atrás'], ['left', 'Girar a la izquierda'], ['right', 'Girar a la derecha'], ['hb', 'Freno de mano'], ['nitro', 'Nitro'], ['horn', 'Bocina'],
    ['cam', 'Cámara'], ['reset', 'Recolocar'], ['ramp', 'Poner rampa (modo libre)'], ['pipe', 'Poner half pipe (modo libre)'], ['jump', 'Saltar (modo libre y modos extra)'], ['item', 'Usar objeto (kart)'], ['climb', 'Subir (helicóptero)'], ['dive', 'Bajar (helicóptero)'], ['lookL', 'Mirar a la izquierda'], ['lookR', 'Mirar a la derecha'], ['lookB', 'Mirar atrás']];
  const P_ACT = [['throttle', 'Acelerar'], ['brake', 'Frenar / marcha atrás'], ['hb', 'Freno de mano'], ['nitro', 'Nitro'], ['horn', 'Bocina'], ['lookB', 'Mirar atrás'], ['reset', 'Recolocar'], ['cam', 'Cámara'], ['ramp', 'Poner rampa (modo libre)'], ['pipe', 'Poner half pipe (modo libre)'], ['jump', 'Saltar (modo libre y modos extra)'], ['item', 'Usar objeto (kart)'], ['climb', 'Subir (helicóptero)'], ['dive', 'Bajar (helicóptero)']];
  const PAD_N = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menú', 'L3', 'R3', 'Cruceta ↑', 'Cruceta ↓', 'Cruceta ←', 'Cruceta →'];
  const keyName = c => !c ? '—' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'Num ' + c.slice(6) : ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', ShiftLeft: 'Mayús izq.', ShiftRight: 'Mayús dcha.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl dcha.', AltLeft: 'Alt', AltRight: 'Alt Gr', Enter: 'Intro', Backspace: 'Retroceso', Backslash: '\\', PageUp: 'Re Pág', PageDown: 'Av Pág', Tab: 'Tab', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '<', CapsLock: 'Bloq Mayús', Escape: 'Esc', Delete: 'Supr', Insert: 'Ins', Home: 'Inicio', End: 'Fin' }[c] || c);
  let kWait = null;
  function renderKeys() {
    const L = $('k_layout').value, pad = L === 'pad', acts = pad ? P_ACT : K_ACT, cur = pad ? PAD : KB[L];
    $('k_wheel').hidden = !pad; if (pad) renderWheel();
    $('k_list').innerHTML = acts.map(([a, n]) => `<span>${n}</span>` + [0, 1].map(i => { const v = (cur[a] || [])[i]; return `<button data-a="${a}" data-i="${i}">${pad ? (v != null ? PAD_N[v] || 'Botón ' + v : '—') : keyName(v)}</button>`; }).join('')).join('');
    for (const b of $('k_list').querySelectorAll('button')) b.onclick = () => { if (kWait) kWait.b.classList.remove('wait'); kWait = { L, pad, a: b.dataset.a, i: +b.dataset.i, b }; b.classList.add('wait'); b.textContent = pad ? 'Pulsa un botón…' : 'Pulsa una tecla…'; if (pad) padListen(); };
  }
  function setBind(w, v) {
    const store = w.pad ? (opt.pad = opt.pad || {}) : ((opt.keys = opt.keys || {})[w.L] = (opt.keys || {})[w.L] || {});
    const list = (w.pad ? PAD[w.a] : KB[w.L][w.a]).slice(); if (v == null) list.splice(w.i, 1); else list[w.i] = v;
    store[w.a] = list.filter(x => x != null); save(); applyBindings(); kWait = null; renderKeys();
  }
  /* menú: Esc hace lo mismo que el botón «Volver» (o «Cerrar») visible de la ventana que esté por encima */
  addEventListener('keydown', e => { if (e.code !== 'Escape' || e.repeat || state !== 'menu' || kWait) return; if ($('encu')) { e.preventDefault(); $('encu').atras(); return; }
    const vis = el => el && !el.hidden && !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
    const B = [...document.querySelectorAll('button')].filter(b => vis(b) && (/^◀/.test(b.textContent.trim()) || /_(back|close)$/.test(b.id) || b.dataset.go === 'back' || b.textContent.trim() === 'Cerrar' || (b.classList.contains('optbtn') && b.classList.contains('main'))));
    if (B.length) { e.preventDefault(); B[B.length - 1].click(); } });
  addEventListener('keydown', e => { if (!kWait || kWait.pad) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape') { kWait = null; renderKeys(); return; } setBind(kWait, e.code === 'Delete' ? null : e.code); }, true);
  function padListen() { const w = kWait, prev = new Set(); for (const g of pads()) g.buttons.forEach((b, i) => { if (b.pressed) prev.add(g.index + ':' + i); });
    const tick = () => { if (kWait !== w) return; for (const g of pads()) g.buttons.forEach((b, i) => { const k = g.index + ':' + i; if (b.pressed && !prev.has(k) && kWait === w) setBind(w, i); else if (!b.pressed) prev.delete(k); }); if (kWait === w) requestAnimationFrame(tick); }; tick(); }
  // ---------- volante y pedales: ejes asignables (opt.wheel = { on, sens, steer, thr, brk }; cada eje: { id, ax, rest, full }) ----------
  const W_ACT = [['steer', 'Dirección'], ['thr', 'Acelerador'], ['brk', 'Freno']];
  const wCfg = () => (opt.wheel = opt.wheel || { on: false, sens: 1 });
  const wPad = a => { if (!a) return null; const P = pads(); return P.find(g => g.id === a.id) || P[0] || null; };
  const wVal = a => { const g = wPad(a); if (!g || g.axes[a.ax] == null) return null; const v = g.axes[a.ax]; if (a.full == null) return v; const d = a.full - a.rest; return Math.max(0, Math.min(1, d ? (v - a.rest) / d : 0)); };
  let wDetect = null;
  function renderWheel() {
    const C = wCfg(); $('w_on').value = C.on ? '1' : '0'; $('w_sens').value = String(C.sens || 1);
    $('w_axes').innerHTML = W_ACT.map(([k, n]) => `<span>${n}</span><button data-w="${k}">${wDetect === k ? 'Muévelo…' : C[k] ? 'Eje ' + C[k].ax : k === 'steer' ? 'Eje 0' : '—'}</button><span class="small" id="w_v_${k}"></span>`).join('');
    for (const b of $('w_axes').querySelectorAll('button')) b.onclick = () => { const k = b.dataset.w; if (wDetect === k) { wDetect = null; renderWheel(); return; } wDetect = k; renderWheel();
      const rest = pads().map(g => ({ id: g.id, ax: [...g.axes] })); let best = null;
      const tick = () => { if (wDetect !== k) return; for (const g of pads()) { const r = rest.find(x => x.id === g.id); if (!r) continue; g.axes.forEach((v, i) => { const d = v - (r.ax[i] || 0); if (Math.abs(d) > 0.6 && (!best || Math.abs(d) > Math.abs(best.d))) best = { id: g.id, ax: i, rest: r.ax[i] || 0, d }; }); }
        if (best && Math.abs(best.d) > 0.9) { const C = wCfg(); C[k] = k === 'steer' ? { id: best.id, ax: best.ax } : { id: best.id, ax: best.ax, rest: best.rest, full: best.rest > 0.5 ? -1 : best.rest < -0.5 ? 1 : Math.sign(best.d) };
          if (k !== 'steer') C.on = true; save(); wDetect = null; renderWheel(); return; }
        requestAnimationFrame(tick); }; setTimeout(tick, 300); };
  }
  $('w_on').onchange = () => { wCfg().on = $('w_on').value === '1'; save(); };
  $('w_sens').onchange = () => { wCfg().sens = +$('w_sens').value || 1; save(); };
  (function wLive() { requestAnimationFrame(wLive); if ($('k_wheel').hidden || $('k_wheel').offsetParent == null) return; const C = wCfg();
    for (const [k] of W_ACT) { const el = $('w_v_' + k); if (!el) continue; const v = wVal(C[k] || (k === 'steer' ? { ax: 0 } : null)); el.textContent = v == null ? '' : k === 'steer' ? (v * 100).toFixed(0) + ' %' : (v * 100).toFixed(0) + ' %'; } })();
  $('k_layout').onchange = () => { kWait = null; renderKeys(); };
  $('k_reset').onclick = () => { const L = $('k_layout').value; if (L === 'pad') delete opt.pad; else if (opt.keys) delete opt.keys[L]; save(); applyBindings(); renderKeys(); };
  renderKeys();
  function readInput(h, dt) {
    const inp = { steer: 0, throttle: 0, brake: 0, handbrake: false, pitchAir: 0, lookX: 0, lookY: 0 }, ctl = h.ctl || {};
    const any = l => l.some(k => keys[k]);
    if (ctl.kb) {
      const K = KB[ctl.kb], kbSteer = (any(K.right) ? 1 : 0) - (any(K.left) ? 1 : 0);
      h.steerKb += (kbSteer - h.steerKb) * Math.min(1, dt * (kbSteer ? 6 : 10)); inp.steer = h.steerKb;
      inp.throttle = any(K.up) ? 1 : 0; inp.brake = any(K.down) ? 1 : 0; inp.handbrake = any(K.hb); inp.pitchAir = inp.throttle - inp.brake;
      if (any(K.lookL) || any(K.lookR)) inp.lookX = (any(K.lookR) ? 1 : 0) - (any(K.lookL) ? 1 : 0); if (any(K.lookB)) inp.lookBack = true;
      if (K.ramp && any(K.ramp)) inp.ramp = true; if (K.pipe && any(K.pipe)) inp.pipe = true; if (K.jump && any(K.jump)) inp.jump = true; if (K.item && any(K.item)) inp.item = true; if (any(K.nitro)) inp.nitro = true; if (K.horn && any(K.horn)) inp.horn = true; if (any(K.climb) || any(K.dive)) inp.climb = (any(K.climb) ? 1 : 0) - (any(K.dive) ? 1 : 0);
    }
    for (const gp of padsFor(ctl)) {
      const prev = (h.padPrevs || (h.padPrevs = {}))[gp.index] || {};
      const dz = (v, z = .12) => Math.abs(v) < z ? 0 : (v - Math.sign(v) * z) / (1 - z);
      const b = i => gp.buttons[i] ? gp.buttons[i].value : 0, pressed = i => gp.buttons[i] && gp.buttons[i].pressed;
      const WC = opt.wheel && opt.wheel.on ? opt.wheel : null;
      if (WC) { const sa = WC.steer || { id: gp.id, ax: 0 }, s = sa.id === gp.id ? gp.axes[sa.ax] || 0 : 0; if (Math.abs(s) > 0.004) inp.steer = Math.max(-1, Math.min(1, s * (WC.sens || 1)));   /* volante: lineal, sin zona muerta */
        for (const [k, f] of [['thr', 'throttle'], ['brk', 'brake']]) { const a = WC[k]; if (!a || a.id !== gp.id) continue; const v = wVal(a); if (v > 0.03) inp[f] = Math.max(inp[f], (v - 0.03) / 0.97); } }
      else { const sx = dz(gp.axes[0] || 0); if (sx) inp.steer = Math.sign(sx) * sx * sx * 0.4 + sx * 0.6; }
      const bv = L => Math.max(0, ...L.map(b)), bp = L => L.some(pressed);
      inp.throttle = Math.max(inp.throttle, bv(PAD.throttle)); inp.brake = Math.max(inp.brake, bv(PAD.brake));
      inp.handbrake = inp.handbrake || bp(PAD.hb); if (!WC) { inp.pitchSt = dz(gp.axes[1] || 0) * -1; inp.pitchAir = inp.pitchSt || inp.pitchAir; inp.wheelie = Math.max(inp.wheelie || 0, dz(gp.axes[1] || 0));   /* stick izquierdo hacia abajo: caballito (motos de cross) */
      inp.lookX = dz(gp.axes[2] || 0, 0.15) || inp.lookX; inp.lookY = dz(gp.axes[3] || 0, 0.15); } else inp.pitchAir = inp.throttle - inp.brake;   /* con volante, los pedales no mueven la cámara */   // stick derecho: mirar alrededor
      if (bp(PAD.nitro)) inp.nitro = true; if (bp(PAD.ramp)) inp.ramp = true; if (PAD.pipe && bp(PAD.pipe)) inp.pipe = true; if (PAD.jump && bp(PAD.jump)) inp.jump = true; if (PAD.item && bp(PAD.item)) inp.item = true;
      if (bp(PAD.horn)) inp.horn = true; if (PAD.lookB && bp(PAD.lookB)) inp.lookBack = true;   // R3: cámara fija mirando atrás mientras se aprieta
      if (bp(PAD.climb) || bp(PAD.dive)) inp.climb = (bp(PAD.climb) ? 1 : 0) - (bp(PAD.dive) ? 1 : 0);
      const edge = i => pressed(i) && !prev[i];
      if (edge(9) && state === 'race' && performance.now() - pauseAt > 250) togglePause();
      // View/Select: suelto = cambiar de cámara · mantenido + Y = iluminación original/moderna · mantenido + X = modo foto
      if (pressed(8) && edge(3)) { toggleLight(); h.selCombo = true; } else if (state === 'race' && PAD.reset.some(edge) && !photo) recoverHuman(h);
      if (pressed(8) && edge(2) && h.i === 0) { togglePhoto(); h.selCombo = true; }
      if (!pressed(8) && prev[8]) { if (!h.selCombo && state === 'race' && !photo && PAD.cam.includes(8)) cycleCam(h); h.selCombo = false; }
      if (state === 'race' && !photo && PAD.cam.some(i => i !== 8 && edge(i))) cycleCam(h);
      const nx = {}; gp.buttons.forEach((x, i) => nx[i] = x.pressed); h.padPrevs[gp.index] = nx; h.padPrev = nx;
    }
    if (h.i === 0 && TOUCH.on) {   // controles táctiles (jugador 1)
      const T = TOUCH.k, ts = (T.right ? 1 : 0) - (T.left ? 1 : 0);
      if (ts || TOUCH.was) { h.steerT = (h.steerT || 0) + (ts - (h.steerT || 0)) * Math.min(1, dt * (ts ? 6 : 10)); if (ts || Math.abs(h.steerT) > 0.01) inp.steer = h.steerT; } TOUCH.was = !!ts;
      if (T.gas) inp.throttle = 1; if (T.brake) inp.brake = 1; if (T.gas || T.brake) inp.pitchAir = inp.throttle - inp.brake; if (T.hb) inp.handbrake = true; if (T.nitro) inp.nitro = true;
      if (T.act) { if (kart) inp.item = true; else inp.jump = true; if (freeMode) inp.ramp = true; } if (T.horn) inp.horn = true;
    }
    if (h.i === 0 && window.BRR_TEST_INPUT) Object.assign(inp, window.BRR_TEST_INPUT);
    if (+opt.assist && h.race.phase === 'race' && !netRace) assist(h, inp, dt, +opt.assist);
    if (h.race.phase === 'countdown') { inp.throttle = 0; inp.brake = 0; inp.nitro = false; inp.climb = 0; inp.handbrake = true; }   // en la cuenta atrás no se mueve (ni marcha atrás)
    if (h.race.phase === 'finished') { const sp = h.car.speed(); inp.throttle = 0; inp.brake = sp > 1.2 ? 0.4 : 0; inp.handbrake = sp <= 1.2; inp.steer = 0; }
    if (h.car.broken > 0 || h.car.kSpin > 0) { inp.throttle = 0; inp.nitro = false; inp.brake = 0; }
    if (h.car.out && lvl && lvl.derby) { for (const k in inp) inp[k] = typeof inp[k] === 'number' ? 0 : false; inp.handbrake = true; }   /* derbi: en el agua (de espectador) ya no se conduce, ni pita ni hay turbo */   // destrozado: unos segundos sin control
    h.inp = inp; return inp;
  }
  setInterval(() => { const P = pads(); $('pad').textContent = P.length ? 'Mandos: ' + P.map(g => (padSeen(g).active ? '✓ ' : '') + (g.id.replace(/\(.*?\)/g, '').trim().slice(0, 28) || 'Mando') + (g.mapping === 'standard' ? '' : ' (modo DirectInput)')).join(' · ') : 'Mando: conéctalo y pulsa un botón para que el navegador lo detecte.'; }, 1500);

  // recolocar: en el último control pasado, mirando hacia el siguiente (o en la salida)
  // ---------- modo libre: rampa que pone cada jugador y acrobacias con puntos ----------
  let rampDef = null;
  async function loadRamp() {
    if (rampDef !== null) return rampDef;
    try { const A = await files.archive('CITY1.LEV'), m = BRR.parse3DW(A.get('RAMP.3DW')), colk = [...A.keys()].find(k => k.endsWith('.COL'));
      const pal = BRR.pal6((colk ? A.get(colk) : (await files.archive('ALWAYS.WAP')).get('DEFAULT.COL')).subarray(0, 768)), mb = new BRR.MeshBuilder(pal), tris = [];
      mb.addModel(m, v => BRR.toGL(v[0], v[1], v[2]), n => A.get(n + '.TM'), (a, b, c) => tris.push([a, b, c]));
      // eje de subida de la rampa (de lo bajo a lo alto) y su base
      const P = tris.flat(), mn = [0, 1, 2].map(i => Math.min(...P.map(q => q[i]))), mx = [0, 1, 2].map(i => Math.max(...P.map(q => q[i]))), top = P.reduce((a, q) => q[1] > a[1] ? q : a);
      const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2], ax = (mx[0] - mn[0]) > (mx[2] - mn[2]) ? [Math.sign(top[0] - c[0]) || 1, 0, 0] : [0, 0, Math.sign(top[2] - c[2]) || 1];
      rampDef = { up: R.upload(mb), tris: tris.map(t => t.map(q => V.sub(q, c))), ax, len: Math.max(mx[0] - mn[0], mx[2] - mn[2]) };
    } catch (e) { console.warn('rampa', e); rampDef = false; }
    return rampDef;
  }
  async function placeRamp(h) {
    const D = await loadRamp(); if (!D) return; const c = h.car, f0 = c.forward(), f = V.norm([f0[0], 0, f0[2]]);
    const dist = Math.max(9, Math.min(28, 9 + Math.abs(c.speed()) * 0.45)) + D.len / 2, p = [c.p[0] + f[0] * dist, 0, c.p[2] + f[2] * dist];
    const n = [0, 1, 0]; p[1] = lvl.terrain(p[0], p[2], n);
    const fw = V.norm(V.sub(f, V.mul(n, V.dot(f, n)))), rt = V.norm([fw[2] * n[1] - fw[1] * n[2], fw[0] * n[2] - fw[2] * n[0], fw[1] * n[0] - fw[0] * n[1]]);
    // matriz: el eje de subida del modelo apunta a donde va el coche, su "arriba" sigue al suelo
    const A = D.ax, side = [A[2], 0, -A[0]];
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i][j] = rt[i] * side[j] + n[i] * (j === 1 ? 1 : 0) + fw[i] * A[j];
    h.ramp = { R: M, p: [p[0], p[1] - 0.05, p[2]], up: D.up }; if (netRace && h.i === 0) BRR_net.game({ k: 'ramp', t: 'ramp', p: h.ramp.p, R: M });
    lvl.collider.setDyn('ramp' + h.i, D.tris.map(t => t.map(q => V.add(h.ramp.p, BRR.mv(M, q)))), 'RAMP');
    if (audio) audio.play('GEN/SIGN.WAV', { vol: 0.6 }); flash(h, 'Rampa', 1, 'stunt'); if (h.i === 0) achCount('ramps', 10, 'rampero');
  }
  // half pipe (un solo lado, como un quarter pipe): una pared curva delante de ti que acaba en vertical, para salir disparado hacia arriba
  let pipeDef = null;
  function makePipe() {
    if (pipeDef) return pipeDef;
    const W = 8, lead = 1.5, Rr = 4.6, deck = 1.3, segs = 10, mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), tris = [];
    // perfil (d, y): d = distancia hacia delante desde la entrada
    const prof = [[0, 0.02], [lead, 0.02]]; for (let k = 1; k <= segs; k++) { const a = k / segs * Math.PI / 2; prof.push([lead + Math.sin(a) * Rr, 0.02 + (1 - Math.cos(a)) * Rr]); }
    prof.push([lead + Rr + deck, Rr + 0.02], [lead + Rr + deck, 0]);
    const L = lead + Rr + deck, Z = d => L / 2 - d;   // +z del modelo apunta hacia el coche
    const wood = k => k % 2 ? [0.62, 0.43, 0.24] : [0.7, 0.5, 0.29], edge = [0.85, 0.15, 0.1], sideC = [0.5, 0.34, 0.19];
    const tri = (a, b, c, col) => { tris.push([a, b, c]); for (const order of [[0, 1, 2], [0, 2, 1]]) for (const j of order) { g.pos.push(...[a, b, c][j]); g.col.push(...col); g.lay.push(0); } };
    for (let k = 0; k < prof.length - 1; k++) { const [d0, y0] = prof[k], [d1, y1] = prof[k + 1], col = k === prof.length - 3 ? edge : wood(k);
      for (let x = -W / 2; x < W / 2 - 1e-6; x += W / 4) { const a = [x, y0, Z(d0)], b = [x + W / 4, y0, Z(d0)], c = [x + W / 4, y1, Z(d1)], d = [x, y1, Z(d1)]; tri(a, b, c, col); tri(a, c, d, col); } }
    // laterales cerrados (abanico desde el pie de la pared vertical)
    for (const sx of [-W / 2, W / 2]) { const base = [sx, 0, Z(L)]; for (let k = 1; k < prof.length - 2; k++) { const [d0, y0] = prof[k], [d1, y1] = prof[k + 1]; tri(base, [sx, y0, Z(d0)], [sx, y1, Z(d1)], sideC); } }
    pipeDef = { up: R.upload(mb), tris, ax: [0, 0, 1], len: L }; return pipeDef;
  }
  function placePipe(h) {
    const D = makePipe(), c = h.car, f0 = c.forward(), f = V.norm([f0[0], 0, f0[2]]);
    const dist = Math.max(9, Math.min(28, 9 + Math.abs(c.speed()) * 0.45)) + D.len / 2, p = [c.p[0] + f[0] * dist, 0, c.p[2] + f[2] * dist];
    const n = [0, 1, 0]; p[1] = lvl.terrain(p[0], p[2], n);
    const fw = V.norm(V.sub(f, V.mul(n, V.dot(f, n)))), rt = V.norm(V.cross(fw, n));
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) { M[i][0] = rt[i]; M[i][1] = n[i]; M[i][2] = -fw[i]; }
    h.pipe = { R: M, p: [p[0], p[1] - 0.03, p[2]], up: D.up }; if (netRace && h.i === 0) BRR_net.game({ k: 'ramp', t: 'pipe', p: h.pipe.p, R: M });
    lvl.collider.setDyn('pipe' + h.i, D.tris.map(t => t.map(q => V.add(h.pipe.p, BRR.mv(M, q)))), 'RAMP');
    if (audio) audio.play('GEN/SIGN.WAV', { vol: 0.6 }); flash(h, 'Half pipe', 1, 'stunt'); if (h.i === 0) achCount('ramps', 10, 'rampero');
  }
  // rampas de los demás jugadores (online): se ven y se puede saltar con ellas
  const netRamps = new Map(); let bosque = null, trackPipes = [], trackProcs = [], trackSem = [] /* luces de los pórticos «SEMAFORO» del creador de circuitos */, trackMerge = [], trackFences = [], trackBridges = [], trackKanjo = null, trackTraffic = null, trackDerby = null;
  // muchos objetos pequeños iguales (vallas): una malla por bloque de ~100 m, cada vértice pegado al terreno
  function buildMerged(list) {
    const blocks = new Map(), BS = 100;
    for (const o of list) { const k = Math.floor(o.x / BS) + ',' + Math.floor(o.z / BS); let b = blocks.get(k); if (!b) blocks.set(k, b = []); b.push(o); }
    const out = [];
    for (const L of blocks.values()) { const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), tris = []; let cx = 0, cz = 0;
      for (const o of L) { const K = procKit(o.n), src = K.mb.groups.get('COLOR'), tx = K.mb.groups.get('tex:VALLAS'), drape = o.n === 'VALLA' || o.n === 'NEUMAT' || o.n === 'BARRERA' || !!BRR.PROC_OBJS[o.n].drape, y0 = lvl.terrain(o.x, o.z) - 0.03, kk = o.k || 1, at = (v) => { const x = o.x + (o.c * v[0] - o.sn * v[2]) * kk, z = o.z + (o.sn * v[0] + o.c * v[2]) * kk; return [x, (drape ? lvl.terrain(x, z) - 0.03 : y0) + v[1] * kk + (o.y || 0), z]; };   /* k: tamaño (árboles del motocross) */   // la valla se pega al terreno; los árboles, rectos
        if (!o.nuevo) { for (let i = 0; i < src.pos.length; i += 3) g.pos.push(...at([src.pos[i], src.pos[i + 1], src.pos[i + 2]])); g.col.push(...src.col); g.lay.push(...src.lay); } if (tx) { mb.textures.set('VALLAS', K.mb.textures.get('VALLAS')); const gt = mb.group('tex:VALLAS'); for (let i = 0; i < tx.pos.length; i += 3) gt.pos.push(...at([tx.pos[i], tx.pos[i + 1], tx.pos[i + 2]])); gt.uv.push(...tx.uv); gt.lay.push(...tx.lay); } for (const t of K.tris) tris.push(t.map(at)); cx += o.x; cz += o.z; }
      out.push({ up: R.upload(mb, true), tris, c: [cx / L.length, 0, cz / L.length] }); }
    return out;
  }
  const FENCE_M = BRR.M4.fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0]);
  // cruce a distinto nivel (Suzuka): donde la carretera se cruza consigo misma, el tramo que va después en la vuelta pasa por encima
  // en un puente (rampas suaves, tablero de 6,5 m de alto, muretes y pilares fuera de la carretera de abajo)
  function buildBridges(T) {
    const S = BRR.editor.spline(T.road), n = S.length, HM = BRR.editor.halfs(T, S), out = []; if (n < 20) return out;
    const CK = 8 * (T.cellK || 1), W = p => [p.x * CK, 0, -p.z * CK], used = [];
    const X = (a, b, c, d) => { const r = (o, p, q) => (p.x - o.x) * (q.z - o.z) - (p.z - o.z) * (q.x - o.x), d1 = r(c, d, a), d2 = r(c, d, b), d3 = r(a, b, c), d4 = r(a, b, d); return d1 * d2 < 0 && d3 * d4 < 0 ? d1 / (d1 - d2) : null; };
    for (let i = 0; i < n; i++) for (let j = i + 12; j < n; j++) { if (i < 6 && j > n - 6) continue; if (used.some(u => Math.abs(u - j) < 60)) continue;
      const t0 = X(S[j], S[(j + 1) % n], S[i], S[(i + 1) % n]); if (t0 == null) continue; used.push(j);
      // cruce: el tramo j (más tarde en la vuelta) va arriba; con «bridgeFirst», el que se pasa primero desde la salida (Oriokart)
      const F = !!T.bridgeFirst, hi = F ? i : j, li = F ? j : i, t = F ? X(S[i], S[(i + 1) % n], S[j], S[(j + 1) % n]) : t0;
      const half = Math.max(HM[i], HM[j]), ang = Math.abs(Math.asin(Math.max(-1, Math.min(1, S[i].tx * S[j].tz - S[i].tz * S[j].tx)))) || 0.5;
      const SH = !!T.bridgeShort, sc = S[hi].s + t * (S[(hi + 1) % n].s - S[hi].s), { H, Lf, Lr, DK } = BRR.editor.bridgeDims(T, half, ang), TOT = S.total;   // «bridgeShort»: puente de kart, bajo y corto; «bridgeH»: los puentes del editor, altos (se pasa por debajo con cualquier coche)
      const hAt = ds => { const a = Math.abs(ds); if (a <= Lf) return H; if (a >= Lf + Lr) return 0; const u = 1 - (a - Lf) / Lr; return H * u * u * (3 - 2 * u); };
      const dist = (a, b) => { let d = a - b; if (d > TOT / 2) d -= TOT; if (d < -TOT / 2) d += TOT; return d; };
      const lowD = (x, z) => { let m = 1e9; for (let k = -40; k <= 40; k++) { const p = S[(li + k + n) % n], q = W(p); m = Math.min(m, Math.hypot(x - q[0], z - q[2])); } return m; };
      const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'), tris = [], asph = T.deck ? [0.135, 0.128, 0.128] : [0.3, 0.3, 0.32], line = [0.92, 0.92, 0.9], conc = [0.7, 0.7, 0.68], dark = [0.45, 0.45, 0.47];
      const quad = (a, b, c, d, col, solid) => { for (const [x, y, z] of [[a, b, c], [a, c, d]]) { for (const v of [x, y, z]) { g.pos.push(...v); g.col.push(...col); g.lay.push(0); } for (const v of [x, z, y]) { g.pos.push(...v); g.col.push(...col); g.lay.push(0); } if (solid) tris.push([x, y, z]); } };
      const box = (x0, y0, z0, x1, y1, z1, col) => { const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) quad(...f.map(k => V[k]), col, true); };
      const pts = []; for (let k = 0; k < n; k++) { const p = S[k], d = dist(p.s, sc); if (Math.abs(d) <= Lf + Lr) pts.push({ p, d, w: HM[k] + 0.8 }); } pts.sort((a, b) => a.d - b.d);
      const dkY = (x, z, y0) => { let m = 1e9, r = y0, D = T.deck; for (let k = 0; k + 1 < D.length; k++) { const a = D[k], b = D[k + 1], ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1; if (l2 > 900) continue; const u = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / l2)), e = (a[0] + ux * u - x) ** 2 + (a[1] + uz * u - z) ** 2; if (e < m) { m = e; r = a[2] + (b[2] - a[2]) * u; } } return m < 64 ? r + 0.06 : y0; };   // circuitos «hd»: la rasante del puente viene dibujada (lisa), no depende del terreno de debajo
      const sec = pts.map(({ p, d, w }) => { const c = W(p), nx = p.tz, nz = p.tx, h = hAt(d), t0 = lvl.terrain(c[0], c[2]) + 0.06, y = T.deck ? Math.max(t0, dkY(c[0], c[2], t0 + h)) : t0 + h; return { c, nx, nz, h, y, d, w, at: (o, dy = 0) => [c[0] + nx * o, y + dy, c[2] + nz * o] }; });
      for (let k = 0; k + 1 < sec.length; k++) { const A = sec[k], B = sec[k + 1];
        quad(A.at(-A.w), A.at(A.w), B.at(B.w), B.at(-B.w), asph, true);   // tablero (se conduce encima)
        for (const f of [q => -q.w + 1.2, q => q.w - 1.4]) quad(A.at(f(A), 0.02), A.at(f(A) + 0.2, 0.02), B.at(f(B) + 0.2, 0.02), B.at(f(B), 0.02), line, false);   // líneas blancas
        if (Math.max(A.h, B.h) > 0.6) { for (const sd of [-1, 1]) { const o = sd * A.w, o2 = sd * B.w, e = sd * 0.35; quad(A.at(o), B.at(o2), B.at(o2, 1.1), A.at(o, 1.1), conc, true); quad(A.at(o, 1.1), B.at(o2, 1.1), B.at(o2 + e, 1.1), A.at(o + e, 1.1), conc, false); quad(A.at(o + e, -DK), B.at(o2 + e, -DK), B.at(o2 + e, 1.1), A.at(o + e, 1.1), dark, false); }   // muretes y cantos
          quad(A.at(-A.w - 0.35, -DK), A.at(A.w + 0.35, -DK), B.at(B.w + 0.35, -DK), B.at(-B.w - 0.35, -DK), dark, false); } }   // panza del tablero
      let lastP = -1e9; for (const q of sec) { if (q.h < 2.2 || Math.abs(q.d - lastP) < 14) continue;   // pilares (nunca sobre la carretera de abajo)
        let ok = true; const P = [-q.w + 0.6, q.w - 0.6].map(o => q.at(o)); for (const v of P) if (lowD(v[0], v[2]) < half + 2.5) ok = false; if (!ok) continue; lastP = q.d;
        for (const v of P) { const gy = lvl.terrain(v[0], v[2]); box(v[0] - 0.6, gy - 0.2, v[2] - 0.6, v[0] + 0.6, q.y - DK, v[2] + 0.6, conc); } }
      const m = sec[sec.length >> 1]; out.push({ up: R.upload(mb, true), tris, c: m ? m.c : [0, 0, 0], axis: sec.map(q => [q.c[0], q.c[2], q.w + 2 - (T.w || 14) / 2]) }); }
    return out;
  }
  const kitCache = new Map(); function procKit(n) { let K = kitCache.get(n); if (!K) kitCache.set(n, K = BRR.PROC_OBJS[n].build()); return K; }
  // objetos propios del editor (procobjs.js): malla subida una vez por tipo
  const procCache = new Map();
  function procMesh(n) { let m = procCache.get(n); if (!m) { const K = BRR.PROC_OBJS[n].build(); m = { up: R.upload(K.mb), tris: K.tris }; procCache.set(n, m); } return m; }
  function gantryMesh(w, chk, yl = 0, yr = 0, yt = 0) { const k = 'G' + Math.round(w) + (chk ? 'c' : '') + (yl || yr || yt ? '_' + yl.toFixed(1) + '_' + yr.toFixed(1) + '_' + yt.toFixed(1) : ''); let m = procCache.get(k); if (!m) { const K = BRR.gantry(w, chk, yl, yr, yt); m = { up: R.upload(K.mb), tris: K.tris }; procCache.set(k, m); } return m; }
  // emisores de humo de colores del editor
  function smokeFrame(dt) { if (!fx) return; for (const q of trackProcs) { if (!q.smoke || camDist(q.p) > 160 || Math.random() > dt * 9) continue;
    fx.puff([q.p[0] + (Math.random() - 0.5) * 0.3, q.p[1] + 1.2, q.p[2] + (Math.random() - 0.5) * 0.3], [(Math.random() - 0.5) * 0.8, 2.4 + Math.random(), (Math.random() - 0.5) * 0.8], [...q.smoke, 0.6], 0.7, 4 + Math.random() * 2, 3.2, 1, 0.5); } }
  async function placeNetRamp(id, kind, p, M) {
    if (!lvl || !freeMode) return; const D = kind === 'pipe' ? makePipe() : await loadRamp(); if (!D) return;
    netRamps.set(id + kind, { up: D.up, R: M, p }); lvl.collider.setDyn('net' + kind + id, D.tris.map(t => t.map(q => V.add(p, BRR.mv(M, q)))), 'RAMP');
  }
  // ---------- ambiente: hora del día y clima (bloque 3) ----------
  // 'original' deja la luz del circuito; el resto cambia sol, cielo, niebla y nubes. Los faros se encienden de noche, con niebla y con lluvia
  const HORAS = { original: 'Original', manana: 'Amanecer', dia: 'Mediodía', tarde: 'Atardecer', noche: 'Noche', azar: 'Al azar' };
  const CLIMAS = { despejado: 'Despejado', nublado: 'Nublado', niebla: 'Niebla', lluvia: 'Lluvia', nieve: 'Nieve', azar: 'Al azar' };
  function pickAtmos(level) {
    const env = BRR.envOf(level); let h = opt.hora || 'original', c = opt.clima || 'despejado';
    { const cT2 = lvl && lvl.custom && lvl.name === level ? lvl.custom : null; if (cT2 && cT2.hora && h === 'original') h = cT2.hora; if (cT2 && cT2.clima && c === 'despejado') c = cT2.clima; }   // circuitos del editor: la hora y el clima que fijó su autor (si el jugador no ha elegido otros)
    if (isDerbyLevel(level)) h = 'noche';   // el derbi, de noche sobre el mar
    if (isKanjoLevel(level)) { h = 'noche'; if (c === 'nieve' || c === 'azar') c = 'despejado'; }   // el loop, siempre de noche
    if (h === 'azar') h = ['manana', 'dia', 'tarde', 'noche', 'original'][Math.random() * 5 | 0];
    if (c === 'azar') c = env === 'MOON' ? 'despejado' : env === 'SNOW' ? ['despejado', 'nieve', 'niebla'][Math.random() * 3 | 0] : env === 'RUF' ? ['despejado', 'despejado', 'nublado'][Math.random() * 3 | 0] : ['despejado', 'nublado', 'niebla', 'lluvia'][Math.random() * 4 | 0];
    if (env === 'MOON') c = 'despejado';   // en Marte y Venus no llueve ni hay nubes
    return { h, c, env };
  }
  function makeAtmos(level, sun, sky, grad) {
    const { h, c, env } = pickAtmos(level); const MA = h === 'original' && BRR.MAPAS && BRR.MAPAS[level] && BRR.MAPAS[level].ambiente; if (h === 'original' && c === 'despejado' && !MA) return { h, c, A: { cloudK: env === 'MOON' ? 0 : 0.22, cloudC: [0.97, 0.97, 0.99], sunCol: [1, 0.9, 0.7] } };
    const az = Math.atan2(sun[2], sun[0]), el = d => { const e = d * Math.PI / 180; return [Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)]; };
    const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), mul = (a, k) => a.map(x => x * k);
    let A = { cloudK: 0.22, cloudC: [0.97, 0.97, 0.99], sunCol: [1, 0.9, 0.7], fogK: 1, wet: 0, night: 0, lights: false };
    const base = { zen: sky.map(x => x * 0.78), hor: sky.map(x => Math.min(1, x * 0.85 + 0.2)), skyC: sky.map(x => 0.6 + x * 0.55), sunC: [1.05, 0.98, 0.88], gndC: [0.45, 0.4, 0.34] };
    if (grad && grad.length) { base.hor = grad[0].map(x => x / 255); base.zen = grad[grad.length - 1].map(x => x / 255); }   /* cielo con degradado del original */
    Object.assign(A, base);
    if (h === 'manana') Object.assign(A, { L: el(11), zen: [0.36, 0.48, 0.7], hor: [0.98, 0.74, 0.56], skyC: [0.78, 0.7, 0.68], sunC: [1.18, 0.8, 0.52], sunCol: [1, 0.7, 0.42], cloudC: [1, 0.86, 0.78] });
    if (h === 'dia') Object.assign(A, { L: el(58), zen: [0.24, 0.45, 0.82], hor: [0.7, 0.8, 0.93], skyC: [0.76, 0.83, 0.96], sunC: [1.12, 1.04, 0.94] });
    if (h === 'tarde') Object.assign(A, { L: el(7).map((x, i) => i === 1 ? x : -x), zen: [0.3, 0.3, 0.52], hor: [1, 0.56, 0.36], skyC: [0.68, 0.52, 0.56], sunC: [1.25, 0.62, 0.34], sunCol: [1, 0.52, 0.28], cloudC: [1, 0.66, 0.55] });
    if (h === 'noche') Object.assign(A, { L: el(38), zen: [0.012, 0.02, 0.06], hor: [0.05, 0.065, 0.12], skyC: [0.15, 0.17, 0.27], sunC: [0.24, 0.28, 0.42], gndC: [0.05, 0.05, 0.07], sunCol: [0.6, 0.65, 0.8], cloudC: [0.12, 0.13, 0.18], night: 1, lights: true });
    if (MA) Object.assign(A, { ...MA, L: el(MA.sol) });   // mapas con su propia luz (la noche polar de Suecia)
    if (isDerbyLevel(level)) Object.assign(A, { skyC: [0.30, 0.33, 0.46], sunC: [0.52, 0.56, 0.74], gndC: [0.10, 0.10, 0.14] });   /* derbi: luna llena, para ver por dónde van las vigas */
    const dark = h === 'noche' ? 0.35 : MA && MA.night ? 0.5 : 1;
    if (c === 'nublado') Object.assign(A, { cloudK: 0.82, sunC: mul(A.sunC, 0.55), skyC: mix(A.skyC, [0.7, 0.72, 0.75].map(x => x * dark), 0.5), zen: mix(A.zen, [0.55, 0.58, 0.62].map(x => x * dark), 0.65), hor: mix(A.hor, [0.72, 0.74, 0.77].map(x => x * dark), 0.6), cloudC: mix(A.cloudC, [0.78, 0.8, 0.83].map(x => x * dark), 0.6) });
    if (c === 'niebla') { const g = [0.74, 0.76, 0.78].map(x => x * dark); Object.assign(A, { cloudK: 0, fogK: 11, sunC: mul(A.sunC, 0.6), hor: mix(A.hor, g, 0.92), zen: mix(A.zen, g, 0.85), skyC: mix(A.skyC, g, 0.5), lights: true }); }
    if (c === 'lluvia') Object.assign(A, { cloudK: 0.95, fogK: 2.4, wet: 0.7, sunC: mul(A.sunC, 0.42), skyC: mix(A.skyC, [0.55, 0.58, 0.62].map(x => x * dark), 0.6), zen: mix(A.zen, [0.4, 0.42, 0.46].map(x => x * dark), 0.75), hor: mix(A.hor, [0.56, 0.58, 0.62].map(x => x * dark), 0.7), cloudC: [0.5, 0.52, 0.56].map(x => x * dark), rain: 1, lights: true });
    if (c === 'nieve') Object.assign(A, { cloudK: 0.85, fogK: 2, sunC: mul(A.sunC, 0.55), skyC: mix(A.skyC, [0.8, 0.82, 0.86].map(x => x * dark), 0.6), zen: mix(A.zen, [0.7, 0.72, 0.76].map(x => x * dark), 0.7), hor: mix(A.hor, [0.84, 0.86, 0.9].map(x => x * dark), 0.7), cloudC: [0.82, 0.84, 0.88].map(x => x * dark), snow: 1 });
    if (env === 'MOON') A.cloudK = 0;
    return { h, c, A };
  }
  // faros de los coches cercanos a la cámara (para la luz) y su brillo
  function headlightsFrame(cam) {
    const A = R.atmos; if (!A || !A.lights || !R.mode) { R.headl = null; return; }
    const cars = [...humans.map(h => h.car), ...rivals.map(r => r.car)].filter(c => V.len(V.sub(c.p, cam)) < 90).sort((a, b) => V.len(V.sub(a.p, cam)) - V.len(V.sub(b.p, cam))).slice(0, 8), H = [];
    for (const c of cars) { const Rm = visR(c), b = c.def.box, d = V.norm(BRR.mv(Rm, [0, -0.1, -1]));
      const lt = c.lightT || 0, gc = [[1, 0.95, 0.8], [0.82, 0.9, 1], [1, 0.96, 0.88], [1, 0.78, 0.32]][lt];   // color de las luces del garaje
      const hls = c.def.headl || [-1, 1].map(sx => [b.c[0] + sx * b.h[0] * 0.62, b.c[1], b.c[2] - b.h[2] * 0.98]); for (const q of hls) { const p = V.add(c.p, BRR.mv(Rm, q)); H.push({ p, d, k: hls.length > 1 ? 2.4 : 4, t: lt });   // (coches con malla 3D: los faros donde están en la malla)
        if (fx && V.len(V.sub(c.p, cam)) > 1.7) { fx.glow(p, [gc[0], gc[1], gc[2], 0.5], 0.42); fx.glow(p, [Math.min(1, gc[0] + 0.05), Math.min(1, gc[1] + 0.05), Math.min(1, gc[2] + 0.1), 0.8], 0.14); } } }
    R.headl = H;
  }
  // lluvia y nieve alrededor de la cámara
  function weatherFrame(cam, dt) { const A = R.atmos; if (!A || !fx || !R.mode) return; if (A.rain) fx.weather(cam, 'rain', dt, A.rain); if (A.snow) fx.weather(cam, 'snow', dt, A.snow); }
  // salto con carga: un toque = saltito; mantenido 2 s = más alto; 5 s = más alto todavía (salta al soltar)
  const JUMP_LV = [[0, 4.2, 'Saltito'], [0.7, 6.2, 'Salto'], [1.5, 8.4, 'Supersalto']];   // un toque · ~0,7 s · ~1,5 s
  function jumpCharge(h, down) {
    const now = performance.now() / 1000;
    if (down && !h.jumpPrev) h.jumpHold = now;
    if (down && h.jumpHold != null) { const held = now - h.jumpHold, lv = JUMP_LV.filter(l => held >= l[0]).pop();
      if (held > 0.35 && lv !== h.jumpLv) { h.jumpLv = lv; flash(h, lv[2] + (lv === JUMP_LV[2] ? ' ▮▮▮' : lv === JUMP_LV[1] ? ' ▮▮▯' : ' ▮▯▯'), 9, 'stunt'); if (audio) audio.play('SAMPLES/BEEP3.WAV', { vol: 0.25 }); } }
    if (!down && h.jumpPrev && h.jumpHold != null) { const held = now - h.jumpHold; h.jumpHold = null; h.jumpLv = null; h.msgT = Math.min(h.msgT, 0.3); carJump(h, JUMP_LV.filter(l => held >= l[0]).pop()[1]); }
  }
  function carJump(h, vy) {
    const c = h.car; if (c.K.fly || c.out) return; const now = performance.now();
    if (now - (h.jumpT || 0) < 600 || c.W.filter(w => w.contact).length < 2) return; h.jumpT = now;
    const up = BRR.mv(c.R, [0, 1, 0]), u = up[1] > 0.5 ? up : [0, 1, 0]; c.v = V.madd(c.v, u, vy); c.v[1] = Math.max(c.v[1], vy * 0.85);
    if (audio) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.3 });
  }
  // ---------- daños (como el original): golpes y aterrizajes fuertes suman; humo al 80/90/95 % y al 100 % explota ----------
  function damageFrame(c, dt) {
    const r = rivals.find(q => q.car === c); if (r && (r.replay || r.remote)) return;
    const k = 100 / Math.max(30, c.def.tough || 100); c.dmg = c.dmg || 0;
    if (c.broken > 0) { c.broken -= dt; if (Math.random() < dt * 25) fx.puff(V.add(c.p, [0, 0.6, 0]), [0, 2.2, 0], [0.1, 0.1, 0.1, 0.5], 0.7, 2.5, 3, 1, 0.5);
      if (c.broken <= 0) { c.dmg = 0; dentReset(c); const h = humans.find(q => q.car === c); if (h) recoverHuman(h); else c.v = V.mul(c.v, 0.2); } return; }
    // daño (v0.70): los roces y los toques de lado quitan poco pero algo (rozar una pared un rato, un 1-2 % por segundo);
    // un golpe a ~30 km/h ≈ 1 %, a ~70 km/h ≈ 4 %, a ~110 km/h ≈ 8 %; como mucho un 15 % por golpe
    const hit = c.lastHit || 0, tnow = performance.now(); c.dmgScr = c.dmgScr || 0;   // desde ~10 km/h ya se nota (≈0,4 %)
    if (hit > 1.2 && hit !== c.dmgHit && (hit > 4 || tnow - c.dmgScr > 200)) { c.dmg += Math.min(20, (0.25 + Math.pow(hit - 1.2, 1.3) * 0.1) * k * 1.35) * (trackTraffic && !c.isPlayer ? 0.4 : 1);   /* Kanjo Loop: a los rivales el tráfico les castiga menos (lo esquivan peor que una persona) */   /* daños un 35 % más altos */ if (hit <= 4) c.dmgScr = tnow; } c.dmgHit = hit;   // roces: como mucho 5 veces por segundo
    if ((c.landEv || 0) > 14) c.dmg += Math.min(13, (c.landEv - 14) * 0.5 * k * 1.35); c.landEv = 0;
    const R = c.R;
    for (const lv of [80, 90, 95]) if (c.dmg >= lv && Math.random() < dt * (lv === 80 ? 6 : lv === 90 ? 10 : 16)) { const q = c.def.dmgFx && c.def.dmgFx[lv] || [0, 0.4, 0];
      fx.puff(V.add(c.p, BRR.mv(R, q)), [c.v[0] * 0.5, 1.4, c.v[2] * 0.5], lv < 95 ? [0.55, 0.55, 0.58, 0.35] : [0.15, 0.15, 0.15, 0.5], 0.35, 1.8, 2.6, 1, 0.4); }
    if (c.dmg >= 100) {   // ¡bum!
      const q = c.def.dmgFx && c.def.dmgFx[100] || [0, 0.4, 0], p = V.add(c.p, BRR.mv(R, q)); fx.sparks(p, 40);
      for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; fx.puff(p, [Math.cos(a) * 4, 2 + Math.random() * 3, Math.sin(a) * 4], [1, 0.45 + Math.random() * 0.3, 0.1, 0.8], 0.6, 0.9, 3, 1, 0.5); }
      c.v = V.add(V.mul(c.v, 0.3), [0, 6, 0]); c.w = V.add(c.w, [(Math.random() - .5) * 4, 0, (Math.random() - .5) * 4]); c.broken = 2.6; c.dmg = 100; debris(c);
      if (audio && audio.ctx && camDist(c.p) < 120) audio.play('GEN/EXPLODE.WAV', { vol: c.isPlayer ? 1 : 0.7, pos: c.isPlayer ? null : c.p });
      if (c.isPlayer) { const h = humans.find(q => q.car === c); if (h) flash(h, '¡Vehículo destrozado!', 2.2, 'warn'); }
    }
  }
  function stuntFrame(h, dt) {
    const c = h.car, S = h.stunt || (h.stunt = { pts: 0, best: 0, air: 0, pitch: 0, roll: 0, yaw: 0, combo: 0 });
    if (h.race.phase !== 'race') return;
    const onG = c.W.some(w => w.contact), R = c.R, right = [R[0][0], R[1][0], R[2][0]], fwd = [R[0][2], R[1][2], R[2][2]], up = [R[0][1], R[1][1], R[2][1]];
    if (!onG) { S.air += dt; S.pitch += V.dot(c.w, right) * dt; S.roll += V.dot(c.w, fwd) * dt; S.yaw += V.dot(c.w, up) * dt; return; }
    if (S.air > 0.6) {
      const turns = a => Math.floor((Math.abs(a) + 0.6) / (2 * Math.PI)), flips = turns(S.pitch), rolls = turns(S.roll), spins = turns(S.yaw), upright = up[1] > 0.6;
      if (upright) {
        let pts = Math.round(S.air * 120) + flips * 600 + rolls * 500 + spins * 250; S.combo++; pts = Math.round(pts * (1 + Math.min(4, S.combo - 1) * 0.25));
        const what = [flips && (flips > 1 ? flips + ' mortales' : 'Mortal'), rolls && (rolls > 1 ? rolls + ' vueltas de campana' : 'Vuelta de campana'), spins && (spins > 1 ? spins + ' trompos en el aire' : 'Trompo en el aire')].filter(Boolean);
        S.pts += pts; flash(h, (what.length ? what.join(' + ') : 'Salto ' + S.air.toFixed(1) + ' s') + '  +' + pts + (S.combo > 1 ? '  ×' + S.combo : ''), 2, 'stunt');
        if (h.i === 0 && flips + rolls >= 1) achUnlock('vuelco');
        const k = 'brr_stunt_' + recId(lvl.name), best = +(ST.get(k) || 0); if (S.pts > best && h.i === 0) { ST.set(k, String(S.pts)); S.rec = true; }
      } else { S.combo = 0; flash(h, '¡Aterrizaje fallido!', 1.5, 'stunt warn'); }
    } else if (S.air < 0.05 && Math.abs(c.speed()) < 2) S.combo = 0;
    S.air = 0; S.pitch = S.roll = S.yaw = 0;
  }
  // ayudas de conducción (principiantes): corrige un poco la dirección hacia la trazada, frena antes de las curvas y
  // recoloca solo si te quedas atascado o fuera de la pista
  function assist(h, inp, dt, lv) {
    const c = h.car, md = BRR.aiMode(c); if (c.K.fly) return;
    let line = (lvl.aiLines || {})[md]; if (!line) { if (h.asBuilding) return; h.asBuilding = true; setTimeout(() => { try { BRR.buildAILine(lvl, h.race, md); } catch (e) { } }, 0); return; }
    const pj = BRR.aiProject(line, c.p, h.asLi); if (pj.d > 900) { h.asLi = null; return; } h.asLi = pj.i;
    const v = Math.max(0, c.speed()), s = pj.i * line.step, tg = BRR.aiAt(line, s + 7 + v * 0.5), d = V.sub(tg.p, c.p), fw = c.forward();
    const err = Math.atan2(fw[0] * d[2] - fw[2] * d[0], fw[0] * d[0] + fw[2] * d[2]), want = Math.max(-1, Math.min(1, err * 2.2));
    const k = (lv === 1 ? 0.3 : 0.6) * (1 - Math.min(1, Math.abs(inp.steer) * 1.5));   // si el jugador gira fuerte, manda él
    inp.steer += (want - inp.steer) * k;
    if (!h.asProf || h.asProf.line !== line) h.asProf = { line, v: BRR.aiProfile(line, c, { pace: 1.05, corner: lv === 1 ? 1.25 : 1.12 }) };
    const i0 = Math.floor(s / line.step); let vp = 1e9; for (let q = 0; q < 6; q++) vp = Math.min(vp, h.asProf.v[(i0 + q) % line.N]);
    if (v > vp + (lv === 1 ? 5 : 3)) { inp.throttle = Math.min(inp.throttle, 0.3); inp.brake = Math.max(inp.brake, Math.min(lv === 1 ? 0.4 : 0.7, (v - vp - 2) / 8)); inp.nitro = false; }
    // atascado o volcado: recolocar
    h.asStuck = (v < 1.5 && inp.throttle > 0.5) || c.R[1][1] < 0.2 ? (h.asStuck || 0) + dt : 0;
    if (h.asStuck > (lv === 1 ? 4 : 2.5)) { h.asStuck = 0; recoverHuman(h); }
  }
  // «Probar desde aquí» (editor): tu coche empieza en el punto de la pista más cercano a donde estaba la cámara; no cuenta para los récords
  function testFrom([x, z]) { const h = humans[0], c = h.car, rc = h.race; if (lvl.derby) return; const q = lvl.kanjo || !lvl.roadNear ? null : lvl.roadNear(x, z), pr = rc.project([x, 0, z], {}), n = rc.P.length, a = rc.P[pr.i], u = pr.s - rc.cum[pr.i];
    const px = q && q.d < 1e8 ? q.x : a[0] + pr.t[0] * u, pz = q && q.d < 1e8 ? q.z : a[2] + pr.t[2] * u, ED = BRR.editor, T = lvl.custom; let y = lvl.terrain(px, pz);
    if (T && T.bridge && ED.lifts) { const S = ED.spline(T.road), LF = ED.lifts(T, S, ED.halfs(T, S)); let b = 0, m = 1e9; S.forEach((p, i) => { const d = Math.hypot(p.x * 8 * (T.cellK || 1) - px, p.z * 8 * (T.cellK || 1) + pz); if (d < m) { m = d; b = i; } }); y += LF[b]; }
    c.reset(px, pz, Math.atan2(-pr.t[0], -pr.t[2]), y + 1); rc.seg = pr.i; rc.prev = c.p.slice(); let best = null; for (const g of rc.gates) { let d = g.s - pr.s; if (d < 0) d += rc.total; if (!best || d < best.d) best = { d, num: g.num }; }
    if (best) rc.expected = best.num; rc.armed = rc.expected !== 0; h.testRun = true; h.cam.init = false; for (const r of [h, ...rivals]) if (r.race && r.race.phase === 'countdown') r.race.cd = Math.min(r.race.cd, 1.1); }
  function recoverHuman(h) {
    if (lvl && lvl.derby) return;   // en el derbi no hay vuelta a la pista
    const g = h.race.lastGate, c = h.car;
    if (!g) { const s = lvl.start; c.reset(s.x, s.z, s.yaw); }
    else { const f = V.mul(g.az, g.fwdSign || 1); c.reset(g.c[0] + f[0] * 4, g.c[2] + f[2] * 4, Math.atan2(-f[0], -f[2]), g.c[1] + 1); }
    h.race.prev = c.p.slice(); h.cam.init = false;
  }
  // ======================= online =======================
  // Cada jugador simula su coche y manda su estado 20 veces por segundo; el anfitrión además simula y manda los rivales de la IA.
  // Los coches de los demás son "marionetas": se colocan suavemente donde dice la red (con extrapolación por su velocidad).
  let netWaitT = 0, netLastStart = null, specT = 0;
  const specList = () => rivals.filter(r => !r.gone && !r.car.out);
  function specCamera(dt) { const L = specList(); if (!L.length) return; const r = L[((specT % L.length) + L.length) % L.length], h = humans[0];
    updateCamera({ i: 1, car: r.car, cam: h.cam, camMode: h.specCam || 'tv', inp: {}, race: h.race }, dt); }
  function specUI() { const L = specList(), r = L[((specT % Math.max(1, L.length)) + L.length) % Math.max(1, L.length)]; $('sp_name').textContent = r ? (r.name && !r.isAI ? r.name : r.car.teamName || 'IA') : '–'; $('sp_cam').textContent = '🎥 ' + (CAM_N[humans[0] && humans[0].specCam || 'tv'] || ''); }
  (function specSetup() {
    const bar = document.createElement('div'); bar.id = 'specbar'; bar.hidden = true;
    bar.innerHTML = `<b>👀 ESPECTADOR</b><button id="sp_prev">◀</button><span id="sp_name"></span><button id="sp_next">▶</button><button id="sp_cam"></button><button id="sp_exit">✕ Salir</button>`;
    document.body.appendChild(bar); const q = id => bar.querySelector('#' + id), CY = ['tv', 'cerca', 'lejos', 'alta', 'cenital'];
    q('sp_prev').onclick = () => { specT--; humans[0].cam.init = false; specUI(); }; q('sp_next').onclick = () => { specT++; humans[0].cam.init = false; specUI(); };
    q('sp_cam').onclick = () => { const h = humans[0]; h.specCam = CY[(CY.indexOf(h.specCam || 'tv') + 1) % CY.length]; h.cam.init = false; specUI(); };
    q('sp_exit').onclick = () => { $('specbar').hidden = true; $('phuds').style.visibility = ''; toMenu(); };
    addEventListener('keydown', e => { if (!((netRace && netRace.role === 'spec') || derbySpec()) || state !== 'race') return; if (e.code === 'ArrowRight' || e.code === 'ArrowUp') q('sp_next').onclick(); else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') q('sp_prev').onclick(); else if (e.code === 'KeyC') q('sp_cam').onclick(); }, true);
    /* mando: las flechas izquierda/derecha de la cruceta cambian de piloto */
    let padPrev = {}; setInterval(() => { if (!((netRace && netRace.role === 'spec') || derbySpec()) || state !== 'race') { padPrev = {}; return; } const now = {};
      for (const g of pads()) { const b = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0; now.l = now.l || b(14) || (g.mapping !== 'standard' && ax < -0.7); now.r = now.r || b(15) || (g.mapping !== 'standard' && ax > 0.7); }
      if (now.l && !padPrev.l) q('sp_prev').onclick(); if (now.r && !padPrev.r) q('sp_next').onclick(); padPrev = now; }, 60);
  })();
  function specLeave() { netRace = null; netWait = false; $('specbar').hidden = true; $('phuds').style.visibility = ''; state = 'menu'; }
  const R3 = a => a.map(x => Math.round(x * 1000) / 1000);
  function netFrame(dt) {
    netT += dt; if (netT < (BRR_net.room && BRR_net.room.info && BRR_net.room.info.hz ? 1 / BRR_net.room.info.hz : 0.05)) return; netT = 0;   // sala oficial: 12 por segundo (el plan gratuito del servidor cuenta los mensajes)
    const h = humans[0], c = h.car;
    if (netRace.role === 'spec') return;   // espectador: no tiene coche en la carrera
    BRR_net.game({ k: 's', p: R3(c.p), q: R3(c.q), v: R3(c.v), st: +c.steerAng.toFixed(3), n: c.nitroT > 0 ? 1 : 0, sc: +h.race.score().toFixed(3), f: h.race.finishT, lap: h.race.lap });
    if (netRace.role === 'host') {
      const ai = rivals.filter(r => r.ai);
      if (ai.length) BRR_net.game({ k: 'ai', a: ai.map(r => ({ id: r.id, p: R3(r.car.p), q: R3(r.car.q), v: R3(r.car.v), st: +r.car.steerAng.toFixed(3), sc: +r.race.score().toFixed(3), f: r.race.finishT })) });
      if (netWait) { netWaitT += 0.05; const need = netRace.order.filter(e => !e.ai).map(e => e.id);
        if (need.every(id => netLoaded.has(id)) || netWaitT > 30) { BRR_net.game({ k: 'go' }); netGo(); } }
    }
  }
  function netGo() { netWait = false; netWaitT = 0; for (const h of humans) h.race.reset(); for (const r of rivals) { r.race.reset(); if (r.ai) r.ai.reset(); } $('netbar').hidden = true; last = performance.now(); }
  // coches de los demás: se dibujan 0,12 s "en el pasado" interpolando entre los dos últimos estados recibidos (movimiento suave
  // aunque la red tenga tirones); si falta información, se extrapola con su velocidad un máximo de 0,3 s
  const NET_DELAY = 0.12;
  function netPush(e, d, now) { const b = e.buf || (e.buf = []); b.push({ ...d, time: now }); while (b.length > 8) b.shift(); e.tgt = b[b.length - 1]; }
  function puppets(dt) {
    const now = performance.now() / 1000, rt = now - NET_DELAY;
    for (const r of rivals) { if (!r.remote || !r.buf || !r.buf.length) continue; const B = r.buf, c = r.car;
      let a = null, b = null; for (let i = B.length - 1; i > 0; i--) if (B[i - 1].time <= rt && B[i].time >= rt) { a = B[i - 1]; b = B[i]; break; }
      let tp, q, v, st, n;
      if (a && b) { const u = (rt - a.time) / Math.max(1e-3, b.time - a.time); tp = a.p.map((x, i) => x + (b.p[i] - x) * u);
        let qb = b.q; if (a.q[0] * qb[0] + a.q[1] * qb[1] + a.q[2] * qb[2] + a.q[3] * qb[3] < 0) qb = qb.map(x => -x);
        q = a.q.map((x, i) => x + (qb[i] - x) * u); v = a.v.map((x, i) => x + (b.v[i] - x) * u); st = (a.st || 0) + ((b.st || 0) - (a.st || 0)) * u; n = b.n; }
      else { const L = B[B.length - 1], age = Math.max(0, Math.min(0.3, rt - L.time)); tp = [L.p[0] + L.v[0] * age, L.p[1] + L.v[1] * age, L.p[2] + L.v[2] * age]; q = L.q; v = L.v; st = L.st || 0; n = L.n; }
      const k = Math.min(1, dt * 20);
      if (V.len(V.sub(tp, c.p)) > 15) c.p = tp; else c.p = V.add(c.p, V.mul(V.sub(tp, c.p), k));
      if (c.q[0] * q[0] + c.q[1] * q[1] + c.q[2] * q[2] + c.q[3] * q[3] < 0) q = q.map(x => -x);
      const nq = c.q.map((x, i) => x + (q[i] - x) * k), l = Math.hypot(...nq) || 1; c.q = nq.map(x => x / l);
      c.v = v; c.steerAng = st; if (n && !(c.nitroT > 0)) nitroFx(c); c.nitroT = n ? 0.1 : 0;
      const sp = V.dot(c.v, c.forward()); for (const w of c.W) { w.spin += sp / (w.radius || 0.3) * dt; w.len = 0.3; }
    }
  }
  const netEnt = id => rivals.find(r => r.id === id);
  BRR_net.on('g', m => {
    const d = m.d || {};
    if (d.k === 'rtc') { rtcSignal(m.from, d); return; }
    if (d.k === 'ramp' && Array.isArray(d.p) && Array.isArray(d.R) && d.p.length === 3 && d.R.length === 3) { placeNetRamp(m.from, d.t === 'pipe' ? 'pipe' : 'ramp', d.p.map(Number), d.R.map(r => r.map(Number))); return; }
    if (d.k === 'hn') { const e = rivals.find(r => r.id === m.from); if (!e || !audio || !audio.ctx || typeof d.t !== 'string' || d.t === 'propia' || !BRR.HORNS.some(x => x.id === d.t)) return; const info = BRR.hornInfo(d.t);
      if (d.on) { if (e.hornH) e.hornH.stop(); e.hornH = audio.horn(1, 0.7, null, d.t, e.car.p); } else if (e.hornH && info.hold) { e.hornH.stop(); e.hornH = null; } return; }
    if (d.k === 'trkreq' && typeof d.id === 'string' && BRR.editor) { (async () => { const t = await BRR.editor.get(d.id.slice(0, 40)); if (!t) return; const s2 = await BRR.editor.pack(t), CH = 12000, n = Math.ceil(s2.length / CH);
        for (let i = 0; i < n; i++) { BRR_net.game({ k: 'trkd', id: d.id, i, n, d: s2.slice(i * CH, (i + 1) * CH) }, m.from); await new Promise(r => setTimeout(r, 30)); } })(); return; }
    if (d.k === 'trkd' && typeof d.id === 'string' && trkWant.has(d.id)) { const w = trkWant.get(d.id); if (!(d.n > 0 && d.n < 400 && d.i >= 0 && d.i < d.n && typeof d.d === 'string')) return; w.parts[d.i] = d.d; w.n = d.n;
      if (w.parts.filter(x => x != null).length === d.n) { const sj = w.parts.join(''); trkWant.delete(d.id); BRR.editor.unpack(sj).then(async t => { if (t.id !== d.id) t.id = d.id; await BRR.editor.saveDownload(t, false); w.ok(true); }, () => w.ok(false)); } return; }
    if (d.k === 'dsc' && driftNet && typeof d.s === 'number') { driftNet.sc.set(m.from, { name: String(d.n || 'Piloto').slice(0, 20), s: Math.max(0, Math.min(1e9, d.s | 0)) }); return; }
    if (d.k === 'dend' && driftNet) { driftEnd(); return; }
    if (d.k === 'start') { if (netRace && netRace.role === 'spec' && !d.spec) specLeave(); if (!netRace && state !== 'race') netStart(d); return; }
    if (d.k === 'spec') { if (BRR_net.isHost && netRace && netLastStart && state === 'race') BRR_net.game({ ...netLastStart, spec: 1 }, m.from); return; }
    if (!netRace) return;
    const now = performance.now() / 1000;
    if (d.k === 'loaded') netLoaded.add(m.from);
    else if (d.k === 'go') { if (netRace.role !== 'host') netGo(); }
    else if (d.k === 's') { const e = netEnt(m.from); if (e) { netPush(e, d, now); e.sc = d.sc; e.fin = d.f; } }
    else if (d.k === 'cz' || d.k === 'czh') crazyNetMsg(m.from, d);
    else if (d.k === 'kt' || d.k === 'ktx') kartNet(m.from, d);
    else if (d.k === 'ai') { for (const a of d.a || []) { const e = netEnt(a.id); if (e && e.remote) { netPush(e, a, now); e.sc = a.sc; e.fin = a.f; } } }
  });
  BRR_net.on('closed', m => { if (netRace && state === 'race') { netRace.lost = true; $('netbar').hidden = false; $('netbar').textContent = m.why || 'Partida cerrada'; } netRenderRoom(); });
  BRR_net.on('disconnect', () => { $('n_status').textContent = 'Desconectado (se reintentará al volver a Online).'; $('n_room').hidden = true; if (netRace && state === 'race') { $('netbar').hidden = false; $('netbar').textContent = 'Conexión perdida con el servidor'; } });
  // circuito propio en una partida online: si no lo tienes, se lo pide al anfitrión (y si no, a la nube) antes de empezar
  const trkWant = new Map();
  async function ensureTrack(level) {
    if (!String(level || '').includes('~') || !BRR.editor) return true; if (await BRR.editor.byLevel(level)) return true;
    const id = level.split('~')[1]; if (trkWant.has(id)) return trkWant.get(id).p;
    const w = { parts: [], n: 0 }; w.p = new Promise(ok => { w.ok = ok; }); trkWant.set(id, w);
    const host = (BRR_net.members || []).find(x => x.host); if (host && host.id !== BRR_net.id) BRR_net.game({ k: 'trkreq', id }, host.id);
    const res = await Promise.race([w.p, new Promise(r => setTimeout(() => r(null), 20000))]);
    if (res) return true; trkWant.delete(id);
    try { await BRR.editor.download(id, false); return true; } catch (e) { return false; }
  }
  async function netStart(d) {
    if (String(d.level || '').includes('~') && !isDerbyLevel(d.level)) { $('netbar').hidden = false; $('netbar').textContent = 'Descargando el circuito…'; const ok = await ensureTrack(d.level); if (!ok) { $('netbar').textContent = 'No se ha podido descargar el circuito de esta partida'; return; } }
    const me = BRR_net.id; let e = d.order.find(x => x.id === me); if (!e && !d.spec) return;
    if (!e) e = { veh: (d.order.find(x => !x.ai) || d.order[0] || {}).veh || 'JEEP', team: 1 };   // espectador: un coche invisible para la cámara
    clearTimeout(netResT); $('results').hidden = true; netRace = null;
    tourMode = false; fromOrig = false; opt.diff = d.diff || 2; freeMode = !!d.free; ttMode = false; kjLibre = d.crazy === 'kanjo' && d.kjm === 'libre';   /* Kanjo libre online: carrera sin fin con puntos por roces */
    if (orig && orig.on) orig.close();
    startRace(d.level, e.veh, e.team, d.laps || 0, 1, { role: d.spec ? 'spec' : BRR_net.isHost ? 'host' : 'client', myId: me, order: d.order, crazy: typeof d.crazy === 'string' && CRAZY_NAME[d.crazy] ? d.crazy : null, kjTraffic: ['poco', 'normal', 'mucho'].includes(d.kjt) ? d.kjt : 'normal', dbTime: Math.max(60, Math.min(900, +d.dbt || 300)) });
  }
  // ---------- lobby online ----------
  // circuitos para el online: cada modo con los suyos (Grand Prix solo los de GP, drift solo los de drift, el resto sin ninguno de esos)
  const kindOfT = t => t ? t.kind || 'normal' : 'normal', kindOfRoom = info => info && info.mx ? 'mx' : info && (info.crazy === 'gp' || info.crazy === 'f1') ? 'gp' : info && info.crazy === 'drift' ? 'drift' : info && info.crazy === 'kartgp' ? 'kart' : info && info.crazy === 'kanjo' ? 'kanjo' : info && info.crazy === 'mx' ? 'mx' : info && info.crazy === 'derby' ? 'derby' : 'normal';
  function netTracks(k) { const L = front ? front.tracks : []; return k ? L.filter(t => kindOfT(t) === k) : L; }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const myLogo = () => myLogoData() || (typeof opt.logo === 'number' ? opt.logo : null);
  const myData = () => ({ gar: garMine($('n_veh').value || opt.vehicle), team: +$('n_team').value, veh: $('n_veh').value, ready: $('n_ready').checked, logo: myLogo(), char: opt.char || 0, head: myHead(), body: myBody(), skin: mySkin() >= 0 ? mySkin() : null, hat: myHat() || null, al: opt.alto || 0, go: opt.gordo || 0, gl: myGl() || null, paint: opt.paint || null, teamName: myTeamName() || null });
  const tById = id => netTracks().find(x => x.id === id);
  const tLabel = id => { const t = tById(id); return t ? (t.place || t.id) + ' · ' + t.id : id || '?'; };
  $('n_url').value = opt.netUrl && /^wss?:/.test(opt.netUrl) ? opt.netUrl : '';
  let listT = null;
  // ---------- red local (LAN): mismas salas que el online, a través del servidor que lleva el programa de escritorio ----------
  let lanT = 0;
  function lanUI(on) { $('l_home').hidden = !on; $('n_home').hidden = on || !!BRR_net.room; if (on && !BRR_net.lanUrl) $('n_home').hidden = true; }
  async function lanConnect(url) {
    $('l_status').textContent = 'Conectando…'; if (BRR_net.room) BRR_net.leave();
    try { BRR_net.use('server'); await BRR_net.connect(url, opt.netName || 'Piloto'); BRR_net.lanUrl = url; $('l_status').textContent = 'Conectado a ' + url; $('n_home').hidden = false; $('n_status').textContent = 'Red local: ' + url; BRR_net.list(); return true; }
    catch (e) { $('l_status').textContent = e.message; return false; }
  }
  async function lanEnter() {
    $('n_team').value = opt.team || 1; lanUI(true); $('l_host').hidden = !(NAT && NAT.lanHost);
    if (!(NAT && NAT.lanList)) $('l_list').innerHTML = 'Desde el navegador no se pueden buscar partidas de la red: abre el juego con el programa de Windows o Linux, o escribe abajo la dirección del ordenador que la crea.';
    clearInterval(lanT); const scan = async () => { if (view !== 'lan' || state !== 'menu') return clearInterval(lanT); if (!(NAT && NAT.lanList)) return;
      const L = await NAT.lanList().catch(() => []);
      $('l_list').innerHTML = L.length ? L.map((s, i) => `<div class="rrow"><span><b>${esc(s.name)}</b> · ${esc(s.ip)}${s.rooms.length ? ' · ' + s.rooms.map(r => esc(r.name) + ' (' + (r.players | 0) + '/' + (r.max | 0) + ')').join(', ') : ' · <span>sin partidas aún</span>'}</span><button data-i="${i}">Ver</button></div>`).join('') : 'Buscando… (no hay ninguna todavía)';
      for (const b of $('l_list').querySelectorAll('button')) b.onclick = () => { const s = L[+b.dataset.i]; lanConnect('ws://' + s.ip + ':' + s.port); }; };
    scan(); lanT = setInterval(scan, 2000);
    netRenderRoom();
  }
  $('l_host').onclick = async () => { $('l_host').disabled = true; try { const r = await NAT.lanHost(); if (await lanConnect('ws://127.0.0.1:' + r.port)) { $('l_status').textContent = 'Tu partida se ve en la red como ' + (r.ips.map(ip => 'ws://' + ip + ':' + r.port).join(' · ') || 'este PC'); $('n_newbtn').onclick(); } } finally { $('l_host').disabled = false; } };
  $('l_conn').onclick = () => { const u = $('l_url').value.trim(); if (/^wss?:\/\//.test(u)) lanConnect(u); else $('l_status').textContent = 'La dirección empieza por ws:// (ej. ws://192.168.1.20:7777)'; };
  async function onlineEnter() {
    lanUI(false); if (BRR_net.lanUrl) { if (BRR_net.room) BRR_net.leave(); try { BRR_net.srv.close(); } catch (e) { } BRR_net.lanUrl = null; BRR_net.use(opt.netUrl && /^wss?:/.test(opt.netUrl) ? 'server' : 'p2p'); }
    $('n_team').value = opt.team || 1;
    if (!BRR_net.connected) { $('n_status').textContent = 'Conectando…';
      try { await BRR_net.connect(opt.netUrl && /^wss?:/.test(opt.netUrl) ? opt.netUrl : null, opt.netName || 'Piloto'); $('n_status').textContent = BRR_net.mode === 'server' ? 'Conectado al servidor ' + opt.netUrl : 'Conectado. Tu nombre: ' + (opt.netName || 'Piloto'); }
      catch (e) { $('n_status').textContent = e.message; } }
    officialStatus(); BRR_net.list(); clearInterval(listT); listT = setInterval(() => { if ((view === 'online' || view === 'lan') && state === 'menu') BRR_net.list(); else clearInterval(listT); }, 4000);
    netRenderRoom();
  }
  $('n_conn').onclick = async () => { opt.netUrl = $('n_url').value.trim(); save(); if (BRR_net.room) BRR_net.leave(); BRR_net.use(/^wss?:/.test(opt.netUrl) ? 'server' : 'p2p');
    $('n_status').textContent = 'Conectando…'; try { await BRR_net.connect(opt.netUrl || null, opt.netName || 'Piloto'); $('n_status').textContent = 'Conectado' + (opt.netUrl ? ' a ' + opt.netUrl : '') + '.'; BRR_net.list(); } catch (e) { $('n_status').textContent = e.message; } };
  $('n_refresh').onclick = () => BRR_net.list();
  // lista de partidas públicas: circuito, modo (y modo extra), jugadores y señal (ida y vuelta hasta el anfitrión)
  const roomPing = new Map();
  const sigHTML = ms => { if (ms == null) return '<span class="sig" title="Midiendo señal…">📶 …</span>'; const n = ms < 120 ? 4 : ms < 250 ? 3 : ms < 500 ? 2 : 1;
    return `<span class="sig s${n}" title="Señal: ${ms} ms">${'▮'.repeat(n)}${'▯'.repeat(4 - n)} ${ms} ms</span>`; };
  BRR_net.on('pong', m => { if (!m.id) return; roomPing.set(m.id, { ms: m.ms, at: Date.now() }); const el = document.querySelector(`#n_list [data-sig="${CSS.escape(m.id)}"]`); if (el) el.innerHTML = sigHTML(m.ms); });
  // ---------- servidor oficial (Cloudflare): sala permanente para 12 con bots y votación; su dirección la deja GitHub en datos/servidor.json ----------
  let official = null, officialAt = 0;
  async function officialStatus() {
    if (Date.now() - officialAt < 3500) return official; officialAt = Date.now();
    try { if (!official || !official.url) { const r = await fetch('https://bigredreport.github.io/bigredreport/datos/servidor.json', { cache: 'no-cache' }); const j = r.ok ? await r.json() : null; if (!j || !/^wss?:\/\//.test(j.url || '')) return official = null; official = { url: j.url, http: j.http }; }
      const r = await fetch(official.http, { cache: 'no-store' }); const j = r.ok ? await r.json() : null; official.st = j && j.official; official.ok = !!official.st; } catch (e) { if (official) official.ok = false; }
    renderOfficial(); return official; }
  function renderOfficial() { const el = $('n_official'); if (!el) return; const o = official; el.hidden = !(o && o.ok) || !!BRR_net.room; if (el.hidden) return; const st = o.st;
    el.innerHTML = `<div class="rrow off"><span><b>🌐 Servidor oficial</b> · ${esc(tLabel((st.info || {}).level))}<br><small>🎮 <span>Carreras con bots y votación del siguiente circuito</span> · 👥 ${st.players}/${st.max} <span>jugadores</span>${st.state === 'racing' ? ' · <span>en carrera</span>' : ''}</small></span><button class="main" id="n_offjoin">Unirse</button></div>`;
    $('n_offjoin').onclick = officialJoin; }
  async function officialJoin() { const o = await officialStatus(); if (!o || !o.ok) { $('n_status').textContent = 'El servidor oficial no responde ahora mismo.'; return; }
    if (BRR_net.room) BRR_net.leave(); $('n_status').textContent = 'Conectando con el servidor oficial…';
    try { BRR_net.use('server'); if (!(BRR_net.lanUrl === o.url && BRR_net.connected)) await BRR_net.connect(o.url, opt.netName || 'Piloto'); BRR_net.lanUrl = o.url; BRR_net.join('OFICIAL', '', myData()); }
    catch (e) { $('n_status').textContent = 'El servidor oficial no responde ahora mismo.'; BRR_net.lanUrl = null; BRR_net.use('p2p'); } }
  BRR_net.on('list', m => {
    officialStatus();
    const L = (m.rooms || []).filter(r => !r.official);
    for (const r of L) { const q = roomPing.get(r.id); if (!q || Date.now() - q.at > 8000) BRR_net.ping(r.id); }
    const modeOf = info => { const cz0 = info.crazy && info.crazy !== 'normal' && CRAZY_NAME[info.crazy], cz = info.mx && info.crazy !== 'mx' && cz0 ? 'Motocross · ' + cz0 : cz0; return '<span>' + (MODE_N[info.mode] || '') + '</span>' + (cz ? ' · <b>' + cz + (info.crazy === 'kanjo' && info.kjMode === 'tt' ? ' (contrarreloj)' : info.crazy === 'kanjo' && info.kjMode === 'libre' ? ' (libre)' : '') + '</b>' : ''); };
    $('n_list').innerHTML = L.length ? L.map(r => `<div class="rrow"><span><b>${esc(r.name)}</b> · ${esc(r.host)} · ${esc(tLabel((r.info || {}).level))}<br><small>🎮 ${modeOf(r.info || {})} · 👥 ${r.players}/${r.max} <span>jugadores</span>${r.pass ? ' · 🔒' : ''}${r.state === 'racing' ? ' · <span>en carrera</span>' : ''} · <span data-sig="${esc(r.id)}">${sigHTML((roomPing.get(r.id) || {}).ms)}</span></small></span><button data-id="${r.id}" data-pass="${r.pass ? 1 : ''}">Unirse</button></div>`).join('') : 'No hay partidas públicas ahora mismo. ¡Crea una!';
    for (const b of $('n_list').querySelectorAll('button')) b.onclick = () => { $('n_code').value = b.dataset.id; if (b.dataset.pass && !$('n_pass').value) { $('n_pass').focus(); $('n_status').textContent = 'Esa partida tiene contraseña: escríbela y pulsa Unirse.'; return; } $('n_join').onclick(); };
  });
  $('n_join').onclick = async () => { const id = $('n_code').value.trim().toUpperCase(); if (!id) return; if (!BRR_net.connected) await onlineEnter(); $('n_status').textContent = 'Conectando con la partida ' + id + '…'; BRR_net.join(id, $('n_pass').value, myData()); };
  BRR_net.on('error', m => { $('n_status').textContent = m.msg; });
  // ---------- crear partida ----------
  const MODE_N = { single: 'Una carrera', list: 'Lista de carreras', champ: 'Campeonato', rotate: 'Circuito al azar', vote: 'Votación', free: 'Modo libre' };
  let newMaps = [];
  $('n_newbtn').onclick = () => { $('n_home').hidden = true; $('n_new').hidden = false; $('n_rname').value = (opt.netName || 'Piloto') + ' - partida'; newMaps = [opt.level || (netTracks('normal')[0] || {}).id].filter(Boolean);
    $('n_series').innerHTML = (front && front.series || []).map((se, i) => `<option value="${i}">Serie ${i + 1}: ${se.use.map(id => (tById(id) || {}).place || id).join(', ')}</option>`).join('');
    newModeUI(); navFocusFirst($('n_new')); };
  $('n_cancel').onclick = () => { $('n_new').hidden = true; $('n_home').hidden = false; };
  const newKind = () => { const m = $('n_mode').value; return m === 'gp' || m === 'f1' ? 'gp' : m === 'drift' ? 'drift' : m === 'kartgp' ? 'kart' : m === 'kanjo' ? 'kanjo' : m === 'mx' ? 'mx' : m === 'derby' ? 'derby' : 'normal'; };
  let lastNewMode = null;
  function newModeUI() { const m = $('n_mode').value, K = newKind(); $('n_kjrow').hidden = m !== 'kanjo'; $('n_dbrow').hidden = m !== 'derby';
    $('n_mapsrow').hidden = m === 'rotate' || m === 'champ'; $('n_seriesrow').hidden = m !== 'champ'; const kjT = m === 'kanjo' ? $('n_kjtype').value : null; $('n_laps').parentElement.hidden = m === 'free' || m === 'drift' || m === 'derby' || m === 'mx' || kjT === 'libre'; $('n_ai').parentElement.hidden = $('n_diff').parentElement.hidden = m === 'free' || m === 'drift' || (kjT && kjT !== 'carrera'); $('n_crazy').parentElement.hidden = m === 'free' || m === 'drift' || m === 'gp' || m === 'f1' || m === 'kartgp' || m === 'kanjo' || m === 'derby'; { const ko = $('n_crazy').querySelector('option[value="kart"]'); if (ko) ko.hidden = m === 'mx'; if (m === 'mx' && $('n_crazy').value === 'kart') $('n_crazy').value = 'normal'; }   /* Kanjo Loop: sus propios modos (carrera, contrarreloj, libre), no los modos extra */
    if (kjT === 'tt') $('n_kjtraf').value = 'normal'; $('n_kjtraf').disabled = kjT === 'tt';   /* contrarreloj: siempre con tráfico medio */
    newMaps = newMaps.filter(id => kindOfT(tById(id)) === K); if (!newMaps.length) { const f = netTracks(K)[0]; if (f) newMaps = [f.id]; }   // solo circuitos de ese modo
    if (m !== lastNewMode) { if (/^(gp|f1|kartgp)$/.test(m) || /^(gp|f1|kartgp)$/.test(lastNewMode || '')) $('n_laps').value = '0'; lastNewMode = m; }   // Grand Prix online: las vueltas de cada circuito (se pueden cambiar)
    if (m !== 'list' && m !== 'gp' && m !== 'f1' && m !== 'kartgp' && m !== 'derby' && newMaps.length > 1) newMaps = newMaps.slice(0, 1);
    $('n_mapshint').textContent = m === 'list' || m === 'gp' || m === 'f1' || m === 'kartgp' || m === 'derby' ? '(en orden; puedes elegir varios)' : m === 'vote' ? '(la primera carrera; luego se vota)' : '';
    $('n_maps').innerHTML = newMaps.map((id, i) => `${m === 'list' ? (i + 1) + '. ' : ''}${esc(tLabel(id))}`).join('<br>') || '—'; }
  $('n_mode').onchange = newModeUI; $('n_kjtype').onchange = newModeUI;
  $('n_pickmaps').onclick = async () => { const r = await pickMaps({ multi: /^(list|gp|f1|kartgp|derby)$/.test($('n_mode').value), sel: newMaps, kind: newKind() }); if (r && r.length) { newMaps = r; newModeUI(); } };
  $('n_create').onclick = async () => {
    if (!BRR_net.connected) await onlineEnter();   // sin conexión con el buscador también se puede jugar (solo con la máquina)
    BRR_net.use(BRR_net.mode === 'server' && BRR_net.connected ? 'server' : 'p2p');
    const m0 = $('n_mode').value, K = newKind(), mode = m0 === 'gp' || m0 === 'f1' || m0 === 'kartgp' || m0 === 'derby' ? 'list' : m0 === 'drift' || m0 === 'kanjo' || m0 === 'mx' ? 'single' : m0, T = netTracks(K); let maps = newMaps.filter(id => kindOfT(tById(id)) === K);
    if (mode === 'champ') maps = ((front.series || [])[+$('n_series').value] || { use: [] }).use.filter(id => tById(id));
    if (mode === 'rotate') maps = [T[Math.random() * T.length | 0].id];
    if (!maps.length) maps = [T[0].id];
    const subMx = m0 === 'mx' && ['elim_cp', 'bomba', 'zombie', 'polis'].includes($('n_crazy').value) ? $('n_crazy').value : null;   /* Motocross online con un modo extra */
    const crazy = subMx ? subMx : m0 === 'f1' ? 'f1' : m0 === 'kartgp' ? 'kartgp' : K !== 'normal' ? K : ($('n_crazy').value === 'gp' || $('n_crazy').value === 'drift' ? 'normal' : $('n_crazy').value);
    const info = { mode, maps, idx: 0, level: maps[0], laps: +$('n_laps').value, crazy, ...(m0 === 'mx' ? { mx: 1 } : {}), ...(crazy === 'derby' ? { dbTime: +$('n_dbtime').value || 300 } : {}), ...(crazy === 'kanjo' ? { kjMode: $('n_kjtype').value, kjTraffic: $('n_kjtype').value === 'tt' ? 'normal' : $('n_kjtraf').value } : {}), ai: +$('n_ai').value, diff: +$('n_diff').value, pts: {}, names: {}, race: 1 };
    BRR_net.create({ name: $('n_rname').value.trim() || (opt.netName || 'Piloto') + ' - partida', pub: $('n_pub').value === '1', pass: $('n_rpass').value, max: +$('n_max').value, info, data: myData() });
    $('n_new').hidden = true; $('n_home').hidden = false;
  };
  // ---------- selector de circuitos (tarjetas originales); multi = varios en orden ----------
  function pickMaps({ multi = false, sel = [], title, kind = 'normal' } = {}) {
    return new Promise(ok => {
      let S = sel.slice(); $('pk_title').textContent = title || (multi ? 'Elige los circuitos (en el orden en que se correrán)' : 'Elige circuito');
      const draw = () => { $('pk_grid').innerHTML = netTracks(kind).map(t => card(t, S.includes(t.id) ? `<div class="num">${multi ? S.indexOf(t.id) + 1 : '✓'}</div>` : '')).join('');
        for (const c of $('pk_grid').querySelectorAll('.tcard')) { c.tabIndex = 0; c.classList.toggle('on', S.includes(c.dataset.id)); c.onclick = () => { sfx('BEEP3'); const id = c.dataset.id;
          if (multi) S = S.includes(id) ? S.filter(x => x !== id) : [...S, id]; else S = [id]; draw(); const n = $('pk_grid').querySelector(`.tcard[data-id="${id}"]`); if (n) navFocus(n); if (!multi) { /* un clic basta */ } }; } };
      draw(); $('picker').hidden = false; setTimeout(() => navFocusFirst($('picker')), 0);
      const end = r => { $('picker').hidden = true; sfx(r ? 'BEEP4' : 'BEEP2'); ok(r); };
      $('pk_ok').onclick = () => end(S); $('pk_cancel').onclick = () => end(null); pickerClose = () => end(null);
    });
  }
  let pickerClose = null;
  // ---------- editor de circuitos (no en Android): probar el circuito con tu coche y los rivales, y al salir se vuelve al editor ----------
  let edTrack = null, edBack = false, ed3d = false, coverShot = false; const objCache = new Map(); if (/Android/i.test(navigator.userAgent)) document.documentElement.classList.add('android');   // el editor no está en el móvil
  if (BRR.editor) BRR.editor.init({ files: () => files,
    objThumb: async (lev, name) => {   // miniatura girando del objeto elegido (como la de los coches)
      const key = lev + '|' + name; let up = objCache.get(key);
      if (!up && BRR.PROC_OBJS && BRR.PROC_OBJS[name]) { const K = BRR.PROC_OBJS[name].build(); if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of K.mb.groups.values()) for (let i = 0; i < g.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.pos[i + k]); hi[k] = Math.max(hi[k], g.pos[i + k]); }
        up = { body: R.upload(K.mb), c: lo.map((v, k) => (v + hi[k]) / 2), r: Math.max(0.5, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2), size: hi.map((v, k) => v - lo[k]) }; objCache.set(key, up); }
      if (!up && name === 'HALFPIPE') { const D = makePipe(); if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]); up = { body: D.up, c: [0, 2.3, 0], r: 5, size: [8, 4.6, D.len] }; objCache.set(key, up); }
      if (!up) { const A = await files.archive(lev + '.LEV'), sc = BRR.text(A.get(lev + '.TXT')), mp = (sc.match(/^map\s+(\w+)/m) || [0, 'MAP'])[1].toUpperCase(), env = BRR.envOf(lev), E = files.has(env + '.ENV') ? await files.archive(env + '.ENV') : new Map();
        const col = A.get(mp + '.COL') || E.get('CARSEL.RAW'), pal = BRR.pal6(col.subarray(0, 768)), raw = A.get(name + '.3DW'); if (!raw) return null;
        const m = BRR.parse3DW(raw), mb = new BRR.MeshBuilder(pal); mb.addModel(m, v => BRR.toGL(v[0], v[1], v[2]), n => A.get(n + '.TM') || E.get(n + '.TM') || null);
        let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of mb.groups.values()) for (let i = 0; i < g.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.pos[i + k]); hi[k] = Math.max(hi[k], g.pos[i + k]); }
        if (!(hi[0] > lo[0])) return null; if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]);
        up = { body: R.upload(mb), c: lo.map((v, k) => (v + hi[k]) / 2), r: Math.max(0.5, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2), size: hi.map((v, k) => v - lo[k]) }; objCache.set(key, up); }
      const cv = document.createElement('canvas');
      return { size: up.size, frame: a => { R.thumb(up.body, { size: 192, yaw: a, pitch: -0.35, dist: up.r * 2.5, target: up.c, canvas: cv }); return cv; } };
    },
    view3d: async T => { if (!files) return; edTrack = T; edBack = true; ed3d = true; BRR.editor.close(); if (audio) { audio.init(); audio.stopMusic(); } ttMode = false; freeMode = false; kjLibre = false; tourMode = false;
      await startRace(BRR.editor.levelOf(T), 'JEEP', opt.team || 1, 1, 1); if (state !== 'race') { ed3d = false; return; }
      humans[0].car.out = true; $('help').hidden = true; togglePhoto(); $('ph_cover').hidden = false; $('ph_cover').textContent = '🖼 Usar como portada'; if (photo) { const c = humans[0].car, f = c.forward(); photo.p = [c.p[0] - f[0] * 30, c.p[1] + 28, c.p[2] - f[2] * 30]; photo.yaw = Math.atan2(-f[0], -f[2]); photo.pitch = -0.55; } },
    play: async T => { if (!files) return; edTrack = T; edBack = true; ed3d = false; BRR.editor.close(); if (audio) { audio.init(); audio.stopMusic(); } ttMode = false; freeMode = false; kjLibre = false; tourMode = false;
      const veh = files.has(opt.vehicle + '.VHC') && !/^(FEHELI|HELI|COPTER|INFLATE|HOVCAR)$/.test(opt.vehicle) ? opt.vehicle : 'JEEP'; await startRace(BRR.editor.levelOf(T), veh, opt.team || 1, T.laps || 3, 1);
      const at = BRR.editor.testAt; BRR.editor.testAt = null; if (at && state === 'race' && humans[0] && lvl) testFrom(at); }, author: () => opt.netName || 'Piloto', themeInfo: id => { const t = front && front.tracks.find(x => x.id === id && !x.custom); return t ? { img: t.view || '', place: t.place || '', kind: LEVEL_NAMES[BRR.envOf(id)] || '' } : null; }, close: () => customRefresh(), exit: () => setTimeout(() => cmOpen('mine'), 50) });
  // ---------- modo drift: Mini de propulsión trasera con más par, sin rivales (u online contra otros), puntos por derrapar y combos ----------
  // un derrape cuenta con el coche de lado (12°-75°) y avanzando; puntos según velocidad y ángulo; cada derrape nuevo antes de 1,6 s sube el combo;
  // si pasan más de 1,6 s sin derrapar, se cobran los puntos (× combo); si chocas, se pierden los del combo en curso
  const DRIFT_LV = () => { const t = (BRR.BUILTIN_TRACKS || [])[0]; return t ? t.base + '~' + t.id : null; }, DRIFT_GAP = 1.6;
  async function driftStart(id) {
    const g = gpTracks('drift').find(x => x.id === id), lv = g ? gpLv(g) : DRIFT_LV(); if (!files || !lv) return; gpBack = 'drift'; if (audio) { audio.init(); audio.stopMusic(); }
    tourMode = false; ttMode = false; freeMode = false; kjLibre = false; crazyPick = 'drift'; fromOrig = false;
    await startRace(lv, files.has('MINI.VHC') ? (opt.driftCar || 'PANDA') : opt.vehicle, opt.team || 1, 99, 1);   // el coche del modo drift (carrocería propia sobre el Mini)
  }
  // ---------- Grand Prix: circuitos largos de verdad, todo más rápido; carrera suelta o campeonato con puntos ----------
  const GP_CARS = ['RRULTRA', 'RRAZUL', 'RRMANDA', 'RRRYUKYU'];   /* los coches del Grand Prix (el GT Racer se retiró; si queda guardado en algún sitio, sale el primero) */
  // en el modo drift, los coches del Kanjo (Supremo, Rotativo) llevan el motor de los coches de drift (mucho par, menos punta)
  function driftGear(c) { if (c.driftMode && c.def.gearDrift && c.def.gearF !== c.def.gearDrift) { c.def = { ...c.def, gearF: c.def.gearDrift }; c._top = 0; } }
  const DRIFT_CARS = ['PANDA', 'BAV30', 'ZETA35', 'SUPREMO', 'ROTATIVO', 'VILSIA13'], GP_PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  const isF1 = () => qmode === 'f1' || crazyPick === 'f1', isKart = () => qmode === 'kart' || crazyPick === 'kartgp', chK = () => isF1() ? 'f1Ch' : isKart() ? 'kartCh' : 'gpCh', chKind = () => isKart() ? 'kart' : 'gp';   // la Fórmula 1 y el karting tienen su propio campeonato   // el modo Fórmula 1 tiene su propio campeonato
  let gpMode = false, gpRace = false, gpBack = false, gpSel = null, gpCur = null, gpKind = 'gp', gpSelD = null;   // gpKind: la misma ventana sirve para el Grand Prix y para el modo drift
  const gpTracks = (k = 'gp') => { const L = ((k === 'drift' ? BRR.DRIFT_TRACKS : k === 'kart' ? BRR.KART_TRACKS : k === 'kanjo' ? BRR.KANJO_TRACKS : k === 'mx' ? BRR.MX_TRACKS : BRR.GP_TRACKS) || []).filter(g => (BRR.BUILTIN_TRACKS || []).some(t => t.id === g.id)).map(g => ({ ...g, t: BRR.BUILTIN_TRACKS.find(t => t.id === g.id) }));
    return L.concat(customKinds.filter(c => c.kind === k && !L.some(g => g.id === c.id))); };   // de serie + los tuyos y descargados de ese tipo
  const gpLv = g => g.t.base + '~' + g.t.id, gpCars = (k = 'gp') => (k === 'drift' ? DRIFT_CARS : GP_CARS).filter(n => BRR.CUSTOM_CARS[n] ? files.has(BRR.CUSTOM_CARS[n].base + '.VHC') : files.has(n + '.VHC'));
  const gpPrev = t => { try { const r = typeof t.road === 'string' ? JSON.parse(t.road) : t.road; return BRR.editor.preview(r.map(q => [q[0], q[1]]), t.base); } catch (e) { return ''; } };   // sin portada: el dibujo del trazado
  function gpOpen(kind) {
    if (!files) return; if (kind) gpKind = kind; const D = gpKind === 'drift', L = gpTracks(gpKind); let sel = D ? gpSelD : gpSel; if (!sel || !L.some(g => g.id === sel)) sel = L[0] && L[0].id; if (D) gpSelD = sel; else gpSel = sel;
    $('gp_title').textContent = D ? '💨 Drift' : '🏎️ Grand Prix'; $('gp_desc').textContent = D ? 'Libre y sin final: derrapa, encadena combos y bate tu récord en cada circuito.' : 'Circuitos largos inspirados en circuitos reales. En este modo todos los coches van mucho más rápido, frenan más y tienen más agarre.';
    $('gp_lapsw').hidden = $('gp_cup').hidden = D; $('gp_rowB').style.display = D ? 'none' : ''; $('gp_race').textContent = D ? '▶ Derrapar' : '▶ Carrera';
    $('gp_tracks').innerHTML = L.map(g => `<button class="gptrack${g.id === sel ? ' on' : ''}" data-gp="${g.id}"><img src="${(BRR.GP_COVERS || {})[g.id] || g.t.cover || gpPrev(g.t)}" alt=""><b data-notr>${esc(g.name)}</b><span class="small">${(g.t.len ? (g.t.len / 1000).toFixed(1) + ' km' : '')}</span></button>`).join('') || '<p class="small">No hay circuitos.</p>';
    for (const b of $('gp_tracks').querySelectorAll('[data-gp]')) b.onclick = () => { if (D) gpSelD = b.dataset.gp; else gpSel = b.dataset.gp; gpOpen(); };
    const cs = gpCars(gpKind), cur = cs.includes(D ? opt.driftCar : opt.gpCar) ? (D ? opt.driftCar : opt.gpCar) : cs[0]; $('gp_car').innerHTML = cs.map(n => `<option value="${n}"${n === cur ? ' selected' : ''}>${VEH_NAMES[n] || n}</option>`).join('');
    $('gp_laps').value = String(opt.gpLaps || 0); $('gp_riv').value = String(opt.gpRiv || 5); $('gp_diff').value = String(opt.gpDiff || 2);
    const C = D ? null : opt.gpCh; if (C && C.list && C.i < C.list.length) { const nx = L.find(g => g.id === C.list[C.i]), st = Object.entries(C.pts).sort((a, b) => b[1] - a[1]);
      $('gp_champ').innerHTML = `<label class="row">Campeonato · carrera ${C.i + 1} de ${C.list.length}</label>` + (st.length ? '<table>' + st.map(([k, p], i) => `<tr${k === 'me' ? ' class="me"' : ''}><td>${i + 1}. ${k === 'me' ? 'Tú' : esc(C.names[k] || k)}</td><td>${p}</td></tr>`).join('') + '</table>' : '');
      $('gp_cup').textContent = '🏆 Siguiente: ' + (nx ? nx.name : '?'); $('gp_champ').insertAdjacentHTML('beforeend', '<button id="gp_quit" style="margin-top:6px">Abandonar el campeonato</button>'); $('gp_quit').onclick = () => { delete opt.gpCh; save(); gpOpen(); }; }
    else if (D) $('gp_champ').innerHTML = (() => { const b = +(ST.get('brr_drift_' + (L.find(g => g.id === sel) ? L.find(g => g.id === sel).t.base + '~' + sel : '')) || 0); return b ? `<label class="row">Tu récord aquí: ${b.toLocaleString()} pts</label>` : ''; })();
    else { $('gp_champ').innerHTML = opt.gpCh && opt.gpCh.done ? '<label class="row">Último campeonato</label><table>' + Object.entries(C.pts).sort((a, b) => b[1] - a[1]).map(([k, p], i) => `<tr${k === 'me' ? ' class="me"' : ''}><td>${i + 1}. ${k === 'me' ? 'Tú' : esc(C.names[k] || k)}</td><td>${p}</td></tr>`).join('') + '</table>' : ''; $('gp_cup').textContent = '🏆 Campeonato (' + L.length + ' circuito' + (L.length === 1 ? '' : 's') + ')'; }
    $('gpm').hidden = false; setTimeout(() => navFocusFirst($('gpm')), 0);
    // portadas al día: si su autor ha publicado una versión nueva (con otra portada), se cambia en cuanto llega
    for (const g of L) if (!g.custom && !(BRR.GP_COVERS || {})[g.id] && BRR.editor) BRR.editor.builtinRefresh(g.id).then(() => BRR.editor.builtin(g.id)).then(t => { if (!t || !t.cover) return; const im = $('gp_tracks').querySelector(`[data-gp="${g.id}"] img`); if (im && im.src !== t.cover) im.src = t.cover; }).catch(() => { });
  }
  function gpChampRender() {
    { const C0 = opt[chK()], OLD = GP_VIEJOS; if (C0 && C0.list) C0.list = C0.list.map(i => OLD[i] ? 'brrgp-' + OLD[i] : i); }   // campeonato a medias con los circuitos de antes: sigue en los rehechos
    const C = opt[chK()], L = gpTracks(chKind()), tab = C => '<table>' + Object.entries(C.pts).sort((a, b) => b[1] - a[1]).map(([k, p], i) => `<tr${k === 'me' ? ' class="me"' : ''}><td>${i + 1}. ${k === 'me' ? 'Tú' : esc(C.names[k] || k)}</td><td>${p}</td></tr>`).join('') + '</table>';
    if (C && C.list && !C.done && C.i < C.list.length) { const nx = L.find(g => g.id === C.list[C.i]); $('q_gpchamp').innerHTML = `<label class="row">Campeonato · carrera ${C.i + 1} de ${C.list.length}</label>` + (Object.keys(C.pts).length ? tab(C) : ''); $('q_cup').textContent = 'CAMPEONATO'; $('q_gpchamp').insertAdjacentHTML('afterbegin', `<p class="small" style="margin:0 0 4px">Siguiente: <b data-notr>${esc(nx ? nx.name : '?')}</b></p>`); $('q_quit').hidden = false; }
    else { $('q_gpchamp').innerHTML = C && C.done ? '<label class="row">Último campeonato</label>' + tab(C) : ''; $('q_cup').textContent = 'CAMPEONATO'; $('q_quit').hidden = true; } }
  $('m_dphys').onchange = () => { opt.drPhys = $('m_dphys').value; save(); };
  $('m_bjroute').onchange = () => { menuBeep(); selectTrack($('m_bjroute').value, false); };
  $('m_kjtype').onchange = () => { opt.kjType = $('m_kjtype').value; save(); setQuickMode('kanjo'); }; $('m_kjtraf').onchange = () => { opt.kjTraffic = $('m_kjtraf').value; save(); };
  $('q_quit').onclick = () => { delete opt[chK()]; save(); gpChampRender(); };
  $('q_cup').onclick = () => { opt.gpLaps = +$('m_laps').value; opt.gpRiv = +$('m_rivals').value; opt.gpDiff = +$('m_diff').value; let C = opt[chK()]; if (!C || C.done || C.i >= C.list.length) { C = opt[chK()] = { list: gpTracks(chKind()).map(g => g.id), i: 0, pts: {}, names: {} }; } save(); gpStart(C.list[C.i]); };
  function gpSaveOpts() { if (gpKind === 'drift') { opt.driftCar = $('gp_car').value; save(); return; } opt.gpCar = $('gp_car').value; opt.gpLaps = +$('gp_laps').value; opt.gpRiv = +$('gp_riv').value; opt.gpDiff = +$('gp_diff').value; save(); }
  async function gpStart(id) {
    const KT = qmode === 'kart', g = gpTracks(KT ? 'kart' : 'gp').find(x => x.id === id); if (!g) return; $('gpm').hidden = true; if (audio) { audio.init(); audio.stopMusic(); }
    const F = qmode === 'f1'; tourMode = false; ttMode = false; freeMode = false; kjLibre = false; fromOrig = false; crazyPick = F ? 'f1' : KT ? 'kartgp' : 'gp'; gpRace = true; gpCur = g.id; gpBack = 'gp'; opt.rivals = opt.gpRiv || 5; opt.diff = opt.gpDiff || 2;
    await startRace(gpLv(g), F ? 'F1' : KT ? 'KART' : GP_CARS.includes($('m_veh').value) ? $('m_veh').value : GP_CARS[0], +$('m_team').value || opt.team || 1, opt.gpLaps || g.laps || g.t.laps || 2, 1);
  }
  function gpResult(myPos) {
    { const P = isF1() ? 'f1_' : isKart() ? 'k_' : 'gp_', SK = isF1() ? 'f1T' : isKart() ? 'kT' : 'gpT'; achUnlock(P + 'corre'); if (myPos <= 3) achUnlock(P + 'podio'); if (myPos === 1) achUnlock(P + 'gana');   // logros de cada modo (GP, Fórmula 1, karting)
      const S = statsGet(), G = S[SK] || {}; G[gpCur || ''] = 1; statsAdd(S2 => S2[SK] = G); if (gpTracks(isKart() ? 'kart' : 'gp').every(g => G[g.id])) achUnlock(P + 'todos'); }
    const C = opt[chK()], pts = GP_PTS[myPos - 1] || 0; if (!C || C.done || C.list[C.i] !== gpCur) { return (isF1() ? 'Fórmula 1' : isKart() ? 'Karting' : 'Grand Prix') + ` · ${myPos}º` + (pts ? ` (${pts} puntos en un campeonato)` : ''); }
    order.forEach((o, i) => { const ri = rivals.indexOf(o), k = o.h ? 'me' : 'r' + ri; C.pts[k] = (C.pts[k] || 0) + (GP_PTS[i] || 0); if (!o.h) { const same = rivals.filter((r, j) => j < ri && r.car.team === o.car.team).length; C.names[k] = teamLabel(o.car) + (same ? ' ' + (same + 1) : ''); } });   // cada piloto su casilla (antes, dos rivales del mismo color sumaban juntos)
    C.i++; const st = Object.entries(C.pts).sort((a, b) => b[1] - a[1]), me = st.findIndex(x => x[0] === 'me') + 1; let msg = `Campeonato: +${pts} puntos, vas ${me}º con ${C.pts.me || 0}.`;
    if (C.i >= C.list.length) { C.done = true; if (me === 1) achUnlock(isF1() ? 'f1_campeon' : isKart() ? 'k_campeon' : 'gp_campeon'); msg = me === 1 ? (isKart() ? `¡CAMPEÓN DE KARTING con ${C.pts.me} puntos!` : `¡CAMPEÓN DEL GRAND PRIX con ${C.pts.me} puntos!`) : `Campeonato terminado: quedas ${me}º con ${C.pts.me || 0} puntos.`; if (me === 1) statsAdd(S => S.champs = (S.champs || 0) + 1); }
    gpCur = null; save(); return msg;
  }
  $('gp_close').onclick = () => { $('gpm').hidden = true; };
  for (const id of ['gp_car', 'gp_laps', 'gp_riv', 'gp_diff']) $(id).onchange = gpSaveOpts;
  $('gp_race').onclick = () => { gpSaveOpts(); if (gpKind === 'drift') { $('gpm').hidden = true; driftStart(gpSelD); return; } const C = opt.gpCh; if (C && !C.done && C.i < C.list.length && C.list[C.i] === gpSel) { delete opt.gpCh; save(); } gpStart(gpSel); };   // carrera suelta: no cuenta para el campeonato
  $('gp_cup').onclick = () => { gpSaveOpts(); let C = opt.gpCh; if (!C || C.done || C.i >= C.list.length) { C = opt.gpCh = { list: gpTracks().map(g => g.id), i: 0, pts: {}, names: {} }; save(); } gpStart(C.list[C.i]); };
  const driftKey = () => 'brr_drift_' + (lvl ? lvl.name : '');
  // ayudas del drift: no salirse de la pista (física B) e «imán» del tándem: si otro coche derrapa cerca y en el mismo sentido,
  // se mantiene a una distancia buena (ni se pegan ni se separan); solo entre coches que van en tándem
  // drift nuevo: cómo es la pista ahí delante (cuánto gira) y, cerca del borde, una ayuda suave para volver hacia dentro
  function driftRoad(h) { const c = h.car, S = lvl.roadSS; if (!S || !lvl.roadSeg) { c.drRoad = null; return; } const n = S.length, CSm = (lvl.custom && lvl.custom.cellK || 1) * 8, x = c.p[0], z = c.p[2], hv = Math.hypot(c.v[0], c.v[2]); if (hv < 2) { c.drRoad = null; return; }
    let q = h._dk == null ? null : lvl.roadSeg(x, z, h._dk, 14); if (!q || q.d > 30) { h._dk = lvl.roadSegFirst(x, z); q = lvl.roadSeg(x, z, h._dk, 14); } h._dk = q.k; if (q.d > 40) { c.drRoad = null; return; }
    if (!lvl._dkv) { const W = 5, K = new Float32Array(n), O = new Float32Array(n); for (let i = 0; i < n; i++) { let l = 0; for (let k = -W; k < W; k++) { const a = S[(i + k + n) % n], b = S[(i + k + 1 + n) % n]; l += Math.hypot(b.x - a.x, b.z - a.z) * CSm; } const a = S[(i - W + n) % n], b = S[(i + W) % n]; K[i] = -Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / Math.max(1, l); } for (let i = 0; i < n; i++) { let t = 0; for (let k = -4; k <= 4; k++) t += K[(i + k + n) % n]; O[i] = t / 9; } lvl._dkv = O; lvl._dks = S.total / n; }   // curvatura (1/m, + a la derecha)
    const p = S[q.k], tx = p.tx, tz = -p.tz, sg = c.v[0] * tx + c.v[2] * tz >= 0 ? 1 : -1, at = m => { const k = ((q.k + sg * Math.round(m / lvl._dks)) % n + n) % n; return lvl._dkv[k] * sg; };
    const k = at(hv * 0.15) * 0.4 + at(hv * 0.45) * 0.4 + at(hv * 0.75) * 0.2;
    // a qué lado del centro va (+ derecha de la marcha) y dónde estará dentro de un momento
    const rx = -tz * sg, rz = tx * sg, lat = (x - p.x * CSm) * rx + (z + p.z * CSm) * rz, lv = c.v[0] * rx + c.v[2] * rz, half = c._dh && h._dhk === q.k ? c._dh : (h._dhk = q.k, c._dh = lvl.halfAt ? lvl.halfAt(x, z) : (lvl.roadHalf || 7));
    const pr = lat + lv * 0.95, ed = half - 2.4, ex = Math.max(0, Math.abs(pr) - ed), push = -Math.sign(pr) * Math.min(11, ex * (1.8 + Math.max(0, hv - 17) * .16)); const kv = Math.max(Math.abs(k), Math.abs(at(hv * 1.1)) * .92, Math.abs(at(hv * 1.5)) * .8); c.drRoad = { k, kv, push }; }   // kv: la curva más cerrada que viene (para no llegar pasado)
  function driftAssist(h) {
    const c = h.car; let a = [0, 0, 0]; if (!driftMode || h.race.phase !== 'race') { c.drAssist = c.drRoad = null; return; } if (c.driftN) driftRoad(h);
    const sp = Math.hypot(c.v[0], c.v[2]); if (sp < 4) { c.drAssist = null; return; }
    if (c.driftB) { const line = h.aiLine || (h.aiLine = BRR.buildAILine(lvl, h.race, BRR.aiMode(c))), pj = { s: BRR.aiProject(line, c.p, null).i * line.step }, q = BRR.aiAt(line, pj.s), n = [-q.t[2], 0, q.t[0]], lat = (c.p[0] - q.p[0]) * n[0] + (c.p[2] - q.p[2]) * n[2], edge = Math.max(2, (q.w || 14) / 2 - 1.5);
      if (Math.abs(lat) > edge) a = V.madd(a, n, -Math.sign(lat) * Math.min(3.5, (Math.abs(lat) - edge) * 1.6)); }
    const dir = V.mul([c.v[0], 0, c.v[2]], 1 / sp), drifting = Math.abs(c.beta || 0) > 0.2;
    if (drifting) for (const o of [...humans.map(x => x.car), ...rivals.map(r => r.car)]) { if (o === c || o.out) continue; const d = V.sub(o.p, c.p), dist = Math.hypot(d[0], d[2]), os = Math.hypot(o.v[0], o.v[2]); if (dist > 16 || dist < 0.5 || os < 4) continue;
      if ((o.v[0] * dir[0] + o.v[2] * dir[2]) / os < 0.75) continue; const ah = d[0] * dir[0] + d[2] * dir[2], side = -d[0] * dir[2] + d[2] * dir[0];
      if (Math.abs(side) > 6) continue; const want = 6.5;   // distancia buena del tándem
      if (dist < want - 1.5) a = V.madd(a, V.mul(d, 1 / dist), -Math.min(4, (want - dist) * 1.4));   // demasiado cerca: separarse (sin chocar)
      else if (ah > 0 && dist > want + 1.5) a = V.madd(a, dir, Math.min(2.2, (dist - want) * 0.35)); }   // el de detrás se queda atrás: un empujoncito para seguirle
    c.drAssist = a[0] || a[2] ? a : null; }
  function driftFrame(h, dt) {
    driftAssist(h);
    if (!driftMode || h.race.phase !== 'race') return; const c = h.car, D = h.drift || (h.drift = { total: 0, chain: 0, mult: 1, seg: 0, gap: 99, on: false, best: +(ST.get(driftKey()) || 0), bestChain: 0, msg: 0, last: '' });
    const R = c.R, fwd = BRR.mv(R, [0, 0, -1]), right = BRR.mv(R, [1, 0, 0]), vf = V.dot(c.v, fwd), vs = V.dot(c.v, right), sp = Math.hypot(c.v[0], c.v[2]), ang = Math.atan2(Math.abs(vs), Math.max(0.1, vf));
    const on = c.grounded && sp > 7 && vf > 1.5 && ang > 0.21 && ang < 1.31 && !c.out;
    if (c.hitV > 6 && D.chain > 0) { D.chain = 0; D.mult = 1; D.seg = 0; D.gap = 99; D.last = 'lost'; D.msg = 1.6; c.hitV = 0; }   // choque: combo perdido
    if (on) { if (!D.on) { if (D.gap < DRIFT_GAP && D.chain > 0) { D.seg++; D.mult = Math.min(10, 1 + D.seg * 0.5); } else { D.seg = 0; D.mult = 1; } }
      D.chain += sp * 3.6 * Math.min(1, ang / 0.7) * dt * 1.2; D.gap = 0; D.angle = ang; }
    else { D.gap += dt; if (D.chain > 0 && D.gap >= DRIFT_GAP) { const got = Math.round(D.chain * D.mult); D.total += got; D.bestChain = Math.max(D.bestChain, got); if (got >= 5000) achUnlock('drift_combo'); if (D.total + 0 >= 10000) achUnlock('drift_10k'); if (D.total >= 100000) achUnlock('drift_100k'); D.last = '+' + got.toLocaleString(); D.msg = 1.8; D.chain = 0; D.mult = 1; D.seg = 0;
        if (D.total > D.best) { D.best = D.total; if (!netRace) ST.set(driftKey(), String(D.best)); } } }
    D.on = on; D.msg = Math.max(0, D.msg - dt);
    // marcador grande: el derrape en curso (puntos × combo) o lo último cobrado
    let el = h.dEl; if (!el) { el = h.dEl = document.createElement('div'); el.className = 'driftbig'; h.hud.appendChild(el); }
    const txt = D.chain > 0 ? `<b>${Math.round(D.chain).toLocaleString()}</b>${D.mult > 1 ? `<i>×${D.mult.toFixed(1).replace('.0', '')}</i>` : ''}<span>${on ? 'DERRAPE ' + Math.round(((D.angle || 0) + Math.abs(visAng(c))) * 57.3) + '°' : 'COMBO ' + Math.max(0, DRIFT_GAP - D.gap).toFixed(1) + ' s'}</span>`
      : D.msg > 0 ? (D.last === 'lost' ? '<b class="lost">¡Choque!</b><span>combo perdido</span>' : `<b class="got">${D.last}</b><span>puntos</span>`) : '';
    if (el.dataset.t !== txt) { el.dataset.t = txt; el.innerHTML = txt; } el.hidden = !txt;
    // online: puntos de todos (cada uno manda los suyos), libre como en solitario
    if (driftNet && h.i === 0) { driftNet.t += dt; driftNet.sendT -= dt; driftNet.sc.set(BRR_net.id, { name: opt.netName || 'Piloto', s: D.total });
      if (driftNet.sendT <= 0) { driftNet.sendT = 1.5; BRR_net.game({ k: 'dsc', s: D.total, n: opt.netName || 'Piloto' }); }   // libre, sin final: se sale desde la pausa
    }
  }
  function driftHud(h) { const D = h.drift || { total: 0, best: +(ST.get(driftKey()) || 0), mult: 1 };
    h.q('h_time').textContent = D.total.toLocaleString() + ' pts'; h.q('h_cur').textContent = D.chain > 0 ? '×' + D.mult.toFixed(1).replace('.0', '') : '–';
    if (driftNet) { const L = [...driftNet.sc.values()].sort((a, b) => b.s - a.s), me = L.findIndex(x => x.name === (opt.netName || 'Piloto') && x.s === D.total) + 1;
      h.q('h_best').textContent = L[0] ? (L[0].name.length > 10 ? L[0].name.slice(0, 10) + '…' : L[0].name) + ' ' + L[0].s.toLocaleString() : '–'; h.q('h_pos').textContent = (me || 1) + '/' + Math.max(1, L.length); }
    else h.q('h_best').textContent = (D.best || 0).toLocaleString() + ' pts'; }
  function driftEnd() {
    if (!driftNet || driftNet.over) return; driftNet.over = true; const h0 = humans[0]; if (h0 && !driftNet.sc.has(BRR_net.id)) driftNet.sc.set(BRR_net.id, { name: opt.netName || 'Piloto', s: (h0.drift && h0.drift.total) || 0 }); if (h0 && h0.drift && h0.drift.chain > 0) { h0.drift.total += Math.round(h0.drift.chain * h0.drift.mult); h0.drift.chain = 0; driftNet.sc.set(BRR_net.id, { name: opt.netName || 'Piloto', s: h0.drift.total }); BRR_net.game({ k: 'dsc', s: h0.drift.total, n: opt.netName || 'Piloto' }); }
    setTimeout(() => { const L = [...driftNet.sc.entries()].sort((a, b) => b[1].s - a[1].s);
      state = 'results'; $('r_title').textContent = 'Drift · ' + (L[0] && L[0][0] === BRR_net.id ? '¡Has ganado!' : 'gana ' + (L[0] ? L[0][1].name : '?'));
      $('r_list').innerHTML = L.map(([id, x], i) => `<tr${id === BRR_net.id ? ' class="me"' : ''}><td>${i + 1}. ${esc(x.name)}</td><td>${x.s.toLocaleString()} pts</td></tr>`).join(''); $('r_rec').textContent = '';
      $('r_replay').hidden = true; $('r_rpsave').hidden = true; $('r_again').hidden = true; $('results').hidden = false; }, 1200); }
  // ---------- circuitos propios y de la comunidad: en las listas de carrera (rápida, contrarreloj, online) y la ventana para descargarlos ----------
  // tipo de cada circuito hecho con el editor: normal, Grand Prix o drift (los de serie del GP y del drift lo traen de fábrica)
  const kindOfId = id => (BRR.GP_TRACKS || []).some(g => g.id === id) ? 'gp' : (BRR.DRIFT_TRACKS || []).some(g => g.id === id) ? 'drift' : (BRR.KART_TRACKS || []).some(g => g.id === id) ? 'kart' : (BRR.KANJO_TRACKS || []).some(g => g.id === id) ? 'kanjo' : (BRR.MX_TRACKS || []).some(g => g.id === id) ? 'mx' : null;
  function isKartLevel(level) { const id = String(level || '').split('~')[1]; return !!id && (kindOfId(id) === 'kart' || customKinds.some(c => c.id === id && c.kind === 'kart')); }
  // Kanjo: rebufo. Pegado detrás de otro coche a más de 110 km/h se gana punta (hasta un 7 %, unos 15 km/h) y al salirse dura un par de segundos, lo justo para adelantar.
  // La dificultad cambia además la punta de los rivales: en la autopista casi todo es ir a fondo y, si no, daba igual cuál se eligiera.
  const KJ_TOP = [0, 0.93, 0.97, 1, 1.02];
  function kjTow(cars, dt) { const ai = new Set(rivals.filter(r => r.ai && r.ai.kjCruise == null).map(r => r.car));
    for (const c of cars) { const hv = Math.hypot(c.v[0], c.v[2]); let t = 0; if (hv > 30) { const fx = c.v[0] / hv, fz = c.v[2] / hv;
        for (const o of cars) { if (o === c || !o.v) continue; const dx = o.p[0] - c.p[0], dz = o.p[2] - c.p[2], a = dx * fx + dz * fz, s = Math.abs(dz * fx - dx * fz); if (a < 3 || a > 45 || s > 2.1 || Math.abs(o.p[1] - c.p[1]) > 3 || Math.hypot(o.v[0], o.v[2]) < 25) continue; t = Math.max(t, Math.min(1, (45 - a) / 22) * Math.min(1, (2.1 - s) / 0.7)); } }
      c.tow = (c.tow || 0) + (t - (c.tow || 0)) * Math.min(1, dt * (t > (c.tow || 0) ? 1.6 : 0.55)); c.vmul = (ai.has(c) ? KJ_TOP[opt.diff] || 0.97 : 1) * (1 + 0.07 * c.tow); } }
  BRR.kjTow = kjTow;
  // Kanjo Loop, modo libre: puntos por adelantar al tráfico rozándolo. Cada roce seguido sube el multiplicador (hasta x8); un golpe lo devuelve a x1
  function kjScore(h) { const c = h.car, m = trackTraffic.miss; h.kjPts = h.kjPts || 0; h.kjChain = h.kjChain || 0;
    if ((c.kjHit || 0) !== (h.kjHit0 || 0) || c.lastHit > 5) { h.kjHit0 = c.kjHit || 0; if (h.kjChain) flash(h, 'Multiplicador perdido', 1.2, 'warn'); h.kjChain = 0; }
    if (m) { const mult = Math.min(8, 1 + Math.floor(h.kjChain / 3)), got = Math.round((60 + 140 * Math.max(0, 1 - m.cl / 1.25) + m.dv * 3) / 10) * 10 * mult; h.kjChain++; h.kjPts += got; flash(h, 'Roce: +' + got, 1);
      const best = +(ST.get('brr_kjlibre') || 0); if (h.kjPts > best) ST.set('brr_kjlibre', String(h.kjPts)); } }
  function isDerbyLevel(level) { return !!(BRR.derby && BRR.derby.mapOf(level)); }
  const derbyCars = () => (BRR.derby ? BRR.derby.CARS : []).filter(n => files.has(n + '.VHC'));
  function isMxLevel(level) { const id = String(level || '').split('~')[1]; return !!id && ((BRR.MX_TRACKS || []).some(g => g.id === id) || customKindOf(id) === 'mx'); }
  const customKindOf = id => { const c = customKinds.find(q => q.id === id); if (c) return c.kind; if (edTrack && edTrack.id === id) return edTrack.derby ? 'derby' : edTrack.mx ? 'mx' : edTrack.kanjo ? 'kanjo' : edTrack.kind || 'normal'; return null; };   // los hechos en el editor (también el que se está probando)
  function isKanjoLevel(level) { const id = String(level || '').split('~')[1]; return !!id && ((BRR.KANJO_TRACKS || []).some(g => g.id === id) || customKindOf(id) === 'kanjo'); }
  function isGPLevel(level) { const id = String(level || '').split('~')[1]; return !!id && (kindOfId(id) === 'gp' || customKinds.some(c => c.id === id && c.kind === 'gp')); }
  // circuitos de Grand Prix de antes (hechos con el editor): los de serie, rehechos, los sustituyen. Quien los tenga guardados o descargados ya no los ve en las listas
  const GP_VIEJOS = { 'g5zetbp5-mvvjc981': 'suzuka', 'g5zetbp5-mvvjwczc': 'cartagena', 'g5zetbp5-mvvi8189': 'jerez', 'g5zetbp5-mvwbsydt': 'donington', 'g5zetbp5-mvwchmt1': 'brands', 'g5zetbp5-mvwd69ze': 'mugello', 'g5zetbp5-mvwdi3dx': 'fuentealamo', 'g5zetbp5-mvy32c83': 'indianapolis' };
  let retoListo = false;   // el recuadro del reto espera a que estén todos los circuitos
  async function customRefresh() {
    if (!front || !BRR.editor) return; let A = []; try { A = await BRR.editor.active(); } catch (e) { }
    front.tracks = front.tracks.filter(t => !t.custom); customKinds = [];
    for (const r of A) { if (GP_VIEJOS[r.id]) continue; const t = await BRR.editor.get(r.id);
      if (t && t.derby && BRR.derby) { if (!(t.derby.P || []).length) continue; const m = BRR.derby.setCustom(t); customKinds.push({ id: t.id, name: t.name, t, kind: 'derby', custom: true });   // arenas de derby hechas en el editor 3D
        front.tracks.push({ id: BRR.editor.levelOf(t), custom: true, kind: 'derby', place: t.name, view: t.cover || BRR.derby.preview(m), diff: 2, laps: 0, cars: derbyCars(), planet: 0, comment: t.desc || '', desc: (r.mine ? 'Tu arena' : 'Arena de ' + (t.author || 'la comunidad')) + ' · Destruction Derby' }); continue; }
      if (!t || !t.road || t.road.length < 3 || t.open) continue; const b = front.tracks.find(x => x.id === t.base) || {}, kind = kindOfId(t.id) || t.kind || 'normal';
      if (kind !== 'normal') customKinds.push({ id: t.id, name: t.name, laps: t.laps, t, kind, custom: true });
      front.tracks.push({ id: BRR.editor.levelOf(t), custom: true, kind, place: t.name, view: t.cover || BRR.editor.preview(t.road, t.base), diff: 1, laps: t.laps, cars: kind === 'gp' ? GP_CARS.slice() : kind === 'drift' ? DRIFT_CARS.slice() : kind === 'kart' ? ['KART'] : b.cars || ['JEEP'], planet: 0, lon: t.lon, lat: t.lat, comment: t.desc || '',
        desc: (r.mine ? 'Tu circuito' : 'Circuito de ' + (t.author || 'la comunidad')) + ' · ' + (t.placeName || LEVEL_NAMES[BRR.envOf(t.base)] || t.base) }); }
    for (const g of [...gpTracks('gp'), ...gpTracks('drift').map(x => ({ ...x, drift: 1 })), ...gpTracks('kart').map(x => ({ ...x, kart: 1 })), ...gpTracks('kanjo').map(x => ({ ...x, kanjo: 1 })), ...gpTracks('mx').map(x => ({ ...x, mx: 1 }))]) { const lv = gpLv(g); if (front.tracks.some(x => x.id === lv)) continue;   // los de serie del Grand Prix, del drift y del karting
      front.tracks.push({ id: lv, custom: true, builtin: true, kind: g.drift ? 'drift' : g.kart ? 'kart' : g.kanjo ? 'kanjo' : g.mx ? 'mx' : 'gp', ...(g.mx && g.t.baja ? { baja: 1 } : {}), place: g.name, view: (BRR.GP_COVERS || {})[g.id] || g.t.cover || gpPrev(g.t), ...((BRR.GP_COVERS || {})[g.id] ? { viewF1: g.t.cover } : {}), diff: 2, laps: g.laps, cars: g.drift ? DRIFT_CARS.slice() : g.kart ? ['KART'] : g.kanjo ? KANJO_CARS.slice() : g.mx ? ['DIRTBIKE'] : GP_CARS.slice(), planet: 0, lon: g.t.lon, lat: g.t.lat, comment: g.t.desc || '', ...(g.t.lon == null && g.place && BRR.editor.PLACES ? (P => P ? { lon: P[1], lat: P[2] } : {})(BRR.editor.PLACES.find(q => q[0] === g.place)) : {}), desc: (g.drift ? 'Drift' : g.kart ? 'Karting · ' + (g.place || '') : g.mx ? (g.t.baja ? 'Baja' : 'Motocross') + (g.t.author ? ' · pista de ' + g.t.author : '') : g.kanjo ? (g.id === 'brrkanjo-c1tokyo' ? 'Ruta C1 · 13,8 km' : g.id === 'brrkanjo-c1tokyo-in' ? 'Ruta C1 · interior · 13,8 km' : g.id === 'brrkanjo-osaka-medio' ? 'Kanjo Loop · recorrido medio · 4,9 km' : g.id === 'brrkanjo-osaka-corto' ? 'Kanjo Loop · recorrido corto · 3,3 km' : 'Kanjo Loop · 10,3 km') : 'Grand Prix') + (g.t.len ? ' · ' + (g.t.len / 1000).toFixed(1) + ' km' : '') }); }
    if (BRR.derby && front.tracks.some(t => t.id === BRR.derby.BASE)) for (const m of BRR.derby.MAPS) { const lv = BRR.derby.levelOf(m); if (front.tracks.some(x => x.id === lv)) continue;   // Destruction Derby: sus arenas
      front.tracks.push({ id: lv, custom: true, builtin: true, kind: 'derby', place: m.name, view: m.view || (m.view = (BRR.DERBY_COVERS || {})[m.id] || BRR.derby.preview(m)), diff: 2, laps: 0, cars: derbyCars(), planet: 0, comment: '', desc: 'Destruction Derby · ' + m.desc }); }
    const ls = $('m_level'); [...ls.querySelectorAll('.cust')].forEach(o => o.remove());
    for (const [lab, C] of [['Circuitos propios y de la comunidad', front.tracks.filter(t => t.custom && t.kind !== 'gp' && t.kind !== 'drift' && t.kind !== 'kart' && t.kind !== 'kanjo' && t.kind !== 'mx' && t.kind !== 'derby')], ['Grand Prix', front.tracks.filter(t => t.kind === 'gp')], ['Drift', front.tracks.filter(t => t.kind === 'drift')], ['Karting', front.tracks.filter(t => t.kind === 'kart')], ['Kanjo Loop', front.tracks.filter(t => t.kind === 'kanjo')], ['Motocross', front.tracks.filter(t => t.kind === 'mx')], ['Destruction Derby', front.tracks.filter(t => t.kind === 'derby')]]) if (C.length) { const g = document.createElement('optgroup'); g.className = 'cust'; g.label = lab; for (const t of C) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.place; g.appendChild(o); } ls.appendChild(g); }
    const cur = $('m_level').value;
    renderGrid(cur); if (!retoListo) { retoListo = true; try { retoHome(); } catch (e) { } }
  }
  // rejilla de circuitos según el modo: en Grand Prix y drift solo los suyos; en los demás, los normales y los de Grand Prix en su recuadro
  function renderGrid(cur) {
    if (!front) return; cur = cur || $('m_level').value; const M = qmode === 'gp' || qmode === 'f1' ? 'gp' : qmode === 'drift' ? 'drift' : qmode === 'kart' ? 'kart' : qmode === 'kanjo' ? 'kanjo' : qmode === 'mx' ? 'mx' : qmode === 'derby' ? 'derby' : null;
    const badge = t => t.custom && !t.builtin ? '<span class="cbadge">' + (t.desc.startsWith('Tu') ? '🛠' : '🌐') + '</span>' : '';
    // orden: los originales; debajo el recuadro de Grand Prix; debajo los propios y descargados (en Grand Prix y drift, solo los suyos: los de serie arriba y los propios debajo)
    const TT = qmode === 'tt' || qmode === 'split', SP = qmode === 'split', DRT = SP ? front.tracks.filter(t => t.kind === 'drift' && t.builtin) : [], DBT = SP ? front.tracks.filter(t => t.kind === 'derby') : [], F1T = TT ? front.tracks.filter(t => t.kind === 'gp' && t.builtin) : [], FR = qmode === 'free', KT = TT || FR ? front.tracks.filter(t => t.kind === 'kart' && t.builtin) : [], KJT = TT || FR ? front.tracks.filter(t => t.kind === 'kanjo') : [];   // modo libre: también los de karting y del Kanjo Loop   // contrarreloj: también los recuadros de Fórmula 1 (los circuitos del GP con el fórmula) y de karting
    const oneRoute = (t, i, L) => { const g = routeGroup(t.id); return !g || /~brrbaja-/.test(t.id) || L.findIndex(u => routeGroup(u.id) === g) === i; };   // loop de Osaka: una tarjeta (la ruta se elige aparte)
    if (KJT.length) KJT.splice(0, KJT.length, ...KJT.filter(oneRoute));
    const main = front.tracks.filter(t => M ? t.kind === M && (!t.custom || t.builtin) : !t.custom).filter(oneRoute), QK = qmode === 'quick', GPT = M || QK ? [] : front.tracks.filter(t => t.kind === 'gp' && t.builtin), CUS = QK ? [] : front.tracks.filter(t => t.custom && !t.builtin && (M ? t.kind === M : t.kind !== 'drift' && t.kind !== 'kart' && t.kind !== 'kanjo' && t.kind !== 'mx' && t.kind !== 'derby'));
    const MXB = M === 'mx' ? main.filter(t => t.baja) : FR || TT ? front.tracks.filter(t => t.baja) : [],   /* (modo libre general y contrarreloj: también los mapas de baja) */ bjMap = id => String(id).replace(/-r\d+$/, ''), MXC = MXB.filter((t, i) => MXB.findIndex(u => bjMap(u.id) === bjMap(t.id)) === i);   /* baja: una tarjeta por mapa (la ruta se elige aparte) */ if (M === 'mx') main.splice(0, main.length, ...main.filter(t => !t.baja)); $('tracks_mxh').hidden = M !== 'mx' || !main.length; $('tracks_bj').innerHTML = MXC.map(t => card({ ...t, place: t.place.split(' · ')[0] }, '')).join(''); $('tracks_bjw').hidden = !MXB.length;   /* motocross: los circuitos arriba y la baja en su recuadro */
    $('tracks').innerHTML = main.map(t => card(qmode === 'f1' ? conF1(t) : t, badge(t))).join(''); $('tracks_gp').innerHTML = GPT.map(t => card(t, badge(t))).join(''); $('tracks_gpw').hidden = !GPT.length; $('tracks_f1').innerHTML = F1T.map(t => card(conF1(t), '')).join(''); $('tracks_f1w').hidden = !F1T.length; $('tracks_k').innerHTML = KT.map(t => card(t, '')).join(''); $('tracks_kw').hidden = !KT.length; $('tracks_kj').innerHTML = KJT.map(t => card(t, '')).join(''); $('tracks_kjw').hidden = !KJT.length; $('tracks_dr').innerHTML = DRT.map(t => card(t, '')).join(''); $('tracks_drw').hidden = !DRT.length; $('tracks_db').innerHTML = DBT.map(t => card(t, '')).join(''); $('tracks_dbw').hidden = !DBT.length;   /* pantalla partida: los recuadros de todos los modos */
    $('tracks_c').innerHTML = CUS.map(t => card(t, badge(t))).join(''); $('tracks_cw').hidden = !CUS.length;
    for (const c of document.querySelectorAll('#tracks .tcard, #tracks_gp .tcard, #tracks_f1 .tcard, #tracks_k .tcard, #tracks_kj .tcard, #tracks_bj .tcard, #tracks_dr .tcard, #tracks_db .tcard, #tracks_c .tcard')) { c.tabIndex = 0; c.onclick = () => { menuBeep(); ttF1 = !!c.closest('#tracks_f1'); const gr = routeGroup(c.dataset.id), last = gr && (opt.bjRoute || {})[gr]; selectTrack(last && front.tracks.some(t => t.id === last) ? last : c.dataset.id, true); if (qmode === 'gp' || qmode === 'f1' || qmode === 'kart') gpChampRender(); }; }
    const ok = id => (routeGroup(id) && [...main, ...KJT].some(t => routeGroup(t.id) === routeGroup(id)) && front.tracks.some(t => t.id === id)) || main.some(t => t.id === id) || MXB.some(t => t.id === id) || GPT.some(t => t.id === id) || KT.some(t => t.id === id) || KJT.some(t => t.id === id) || DRT.some(t => t.id === id) || DBT.some(t => t.id === id) || CUS.some(t => t.id === id), last = M === 'gp' ? opt.gpLevel : M === 'drift' ? opt.driftLevel : M === 'kart' ? opt.kartLevel : M === 'kanjo' ? opt.kanjoLevel : M === 'mx' ? opt.mxLevel : M === 'derby' ? opt.derbyLevel : opt.level;
    const f0 = main[0] || MXB[0], pick = ok(cur) ? cur : ok(last) ? last : f0 && f0.id; if (pick) selectTrack(pick, false);
  }
  let cmTab = 'com', cmCache = null;
  // circuitos que su autor ha borrado o retirado: fuera también de los descargados de todos
  async function cmPurge(dels) { if (!dels || !dels.length || !BRR.editor) return; const D = await BRR.editor.downloads(), gone = D.filter(r => dels.includes(r.id)); for (const r of gone) await BRR.editor.delDownload(r.id); if (gone.length) await customRefresh(); }
  setTimeout(async () => { try { if (BRR.editor && BRR.cloud && BRR.cloud.trackList && (await BRR.editor.downloads()).length) { const R = await BRR.cloud.trackList(); await cmPurge(R.dels); } } catch (e) { } }, 15000);
  function cmOpen(tab) { cmCache = null; if (tab) mpTab = tab; if (state === 'menu') go('maps'); }   // (antes una ventana; ahora una pantalla del menú como la de elegir circuito)
  async function cmPlay(level) { await customRefresh(); $('comm').hidden = true; go('quick'); setTimeout(() => selectTrack(level, false), 60); }
  async function cmRender() {
    for (const b of document.querySelectorAll('#comm [data-ct]')) b.classList.toggle('on', b.dataset.ct === cmTab);
    const el = $('cm_body'), ED = BRR.editor, theme = b => LEVEL_NAMES[BRR.envOf(b)] || b, row = (img, title, sub, btns, id) => `<div class="cmrow" data-id="${esc(id)}"><img src="${img}" alt=""><div class="cminfo"><b data-notr>${esc(title)}</b><span class="small">${sub}</span></div><div class="rplb">${btns}</div></div>`;
    $('cm_search').hidden = cmTab !== 'com';
    if (cmTab === 'com') {
      el.innerHTML = '<p class="small">Buscando circuitos…</p>'; let R = cmCache; if (!R || Date.now() - R.at > 60000) { try { const [a, v] = await Promise.all([BRR.cloud.trackList(), BRR.cloud.votesAll ? BRR.cloud.votesAll().catch(() => new Map()) : new Map()]); R = a; R.votes = v; R.at = Date.now(); cmCache = R; } catch (e) { R = { rows: [], online: false }; } }
      if (cmTab !== 'com') return; await cmPurge(R.dels); const dl = new Set((await ED.downloads()).map(x => x.id)), mine = new Set((await ED.listTracks()).map(x => x.id)), q = $('cm_search').value.trim().toLowerCase();
      const VT = R.votes || new Map(), vOf = id => VT.get(id) || { up: 0, down: 0, mine: 0 }, score = id => { const v = vOf(id); return v.up - v.down; };
      const rows = R.rows.filter(r => !q || (r.name + ' ' + r.author).toLowerCase().includes(q)).sort((a, b) => score(b.id) - score(a.id) || b.t - a.t);   // los más votados arriba
      const vbtn = id => { const v = vOf(id); return `<span class="cvote"><button data-a="vup" class="vup${v.mine > 0 ? ' on' : ''}" title="Me gusta">▲ ${v.up}</button><button data-a="vdn" class="vdn${v.mine < 0 ? ' on' : ''}" title="No me gusta">▼ ${v.down}</button></span>`; };
      el.innerHTML = !R.online && !rows.length ? '<p class="small">No se puede conectar con la nube de circuitos (¿sin Internet?).</p>' : !rows.length ? '<p class="small">Todavía no hay circuitos publicados. ¡Publica el primero desde el editor!</p>' :
        rows.map(r => row(typeof r.c === 'string' && /^data:image\/jpeg;base64,/.test(r.c) ? r.c : ED.preview((r.path || []).map(p => [p[0], p[1]]), r.base), r.name, `de ${esc(r.author || '?')} · ${esc(theme(r.base))} · ${r.len || '?'} m · ${new Date(r.t).toLocaleDateString()}` + (r.kind === 'gp' ? ' · 🏎️ GP' : r.kind === 'drift' ? ' · 💨 Drift' : '') + (r.desc ? `<br><i data-notr>${esc(String(r.desc).slice(0, 80))}</i>` : ''),
          mine.has(r.id) || (r.pid && BRR.cloud && r.pid === BRR.cloud.id) ? vbtn(r.id) + '<span class="small">Tuyo</span>' + (mine.has(r.id) ? '<button data-a="play" class="main">▶ Correr</button>' : '<button data-a="get" class="main">⬇ Descargar</button>') + '<button data-a="unpubc" title="Retirar de la comunidad">Retirar</button>' : vbtn(r.id) + (dl.has(r.id) ? '<button data-a="play" class="main">▶ Correr</button><button data-a="get" title="Volver a descargar">⟳</button>' : '<button data-a="get" class="main">⬇ Descargar</button>'), r.id)).join('');
    } else if (cmTab === 'dl') {
      const L = await ED.downloads(); el.innerHTML = !L.length ? '<p class="small">No has descargado ninguno. Mira en «Comunidad».</p>' : (await Promise.all(L.map(async r => { const t = await ED.get(r.id); return t ? row(t.cover || ED.preview(t.road, t.base), r.name, `de ${esc(r.author || '?')} · ${esc(theme(r.base))} · ${r.len || '?'} m`,
        `<label class="small"><input type="checkbox" data-a="on" ${r.on ? 'checked' : ''}> En las listas</label><button data-a="play" class="main">▶</button><button data-a="del" title="Borrar">🗑</button>`, r.id) : ''; }))).join('');
    } else {
      const L = await ED.listTracks(); el.innerHTML = !L.length ? '<p class="small">Aún no has hecho ninguno. Ábrelo con «Abrir el editor».</p>' : (await Promise.all(L.map(async r => { const t = await ED.get(r.id); return t ? row(t.cover || ED.preview(t.road, t.base), r.name, `${esc(theme(r.base))} · ${r.len || '?'} m${t.pub ? ' · 🌐 publicado' + (t.pub.rev < t.rev - 1 ? ' (hay cambios sin publicar)' : '') : ''}`,
        `<label class="small"><input type="checkbox" data-a="mon" ${r.off ? '' : 'checked'}> En las listas</label><button data-a="play" class="main">▶</button><button data-a="edit" title="Editar">✏️</button><button data-a="pub">${t.pub ? '🌐 Actualizar' : '🌐 Publicar'}</button>${t.pub ? '<button data-a="unpub" title="Retirar de la comunidad">Retirar</button>' : ''}<button data-a="delmine" title="Borrar (si está publicado, se retira también de la comunidad)">🗑</button>`, r.id) : ''; }))).join('');
    }
    for (const b of el.querySelectorAll('[data-a]')) { const id = b.closest('.cmrow').dataset.id, a = b.dataset.a, ev = b.tagName === 'INPUT' ? 'onchange' : 'onclick';
      b[ev] = async () => { try {
        if (a === 'get') { b.disabled = true; b.textContent = 'Descargando…'; await ED.download(id, true); await customRefresh(); cmRender(); }
        else if (a === 'play') { if (GP_VIEJOS[id]) { $('comm').hidden = true; opt.gpLevel = 'CITY1~brrgp-' + GP_VIEJOS[id]; go('gp'); return; } const t = await ED.get(id); if (!t) return; if (t.src === 'com') await ED.setDownloadOn(id, true); else await ED.setMineOn(id, true); const kd = kindOfId(t.id) || t.kind; if (kd === 'drift' || kd === 'gp') { await customRefresh(); $('comm').hidden = true; if (kd === 'gp') opt.gpLevel = ED.levelOf(t); else opt.driftLevel = ED.levelOf(t); go(kd); } else cmPlay(ED.levelOf(t)); }
        else if (a === 'on') { await ED.setDownloadOn(id, b.checked); customRefresh(); }
        else if (a === 'mon') { await ED.setMineOn(id, b.checked); customRefresh(); }
        else if (a === 'del') { if (b.dataset.sure) { await ED.delDownload(id); await customRefresh(); cmRender(); } else { b.dataset.sure = 1; b.textContent = '¿Borrar?'; } }
        else if (a === 'edit') { const t = await ED.get(id); $('comm').hidden = true; BRR.editor.open(t); }
        else if (a === 'pub') { const t = await ED.get(id); b.disabled = true; b.textContent = 'Publicando…'; await ED.publish(t, opt.netName || 'Piloto'); achUnlock('publica'); cmCache = null; cmRender(); }
        else if (a === 'unpubc') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Retirar?'; return; } b.disabled = true; await BRR.cloud.trackDel(id); const t = await ED.get(id); if (t && t.pub) { delete t.pub; await ED.saveTrack(t); } cmCache = null; cmRender(); }
        else if (a === 'delmine') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Borrar?'; return; } await ED.delTrack(id); cmCache = null; await customRefresh(); cmRender(); }
        else if (a === 'vup' || a === 'vdn') { achUnlock('voto'); const VT = cmCache && cmCache.votes; if (!VT) return; const o = VT.get(id) || { up: 0, down: 0, mine: 0 }, want = a === 'vup' ? 1 : -1, nv = o.mine === want ? 0 : want;   // otra vez el mismo: se quita
          if (o.mine > 0) o.up--; else if (o.mine < 0) o.down--; if (nv > 0) o.up++; else if (nv < 0) o.down++; o.mine = nv; VT.set(id, o);
          const sp = b.parentNode; sp.querySelector('.vup').className = 'vup' + (nv > 0 ? ' on' : ''); sp.querySelector('.vup').textContent = '▲ ' + o.up; sp.querySelector('.vdn').className = 'vdn' + (nv < 0 ? ' on' : ''); sp.querySelector('.vdn').textContent = '▼ ' + o.down;
          BRR.cloud.voteSet(id, nv); }
        else if (a === 'unpub') { const t = await ED.get(id); b.disabled = true; await ED.unpublish(t); cmCache = null; cmRender(); }
      } catch (e) { b.disabled = false; b.textContent = '✗ ' + (e.message || e); } }; }
  }
  (function cmSetup() {
    for (const b of document.querySelectorAll('#comm [data-ct]')) b.onclick = () => { cmTab = b.dataset.ct; cmRender(); };
    $('cm_close').onclick = () => { $('comm').hidden = true; }; $('comm').onclick = e => { if (e.target.id === 'comm') $('comm').hidden = true; };
    $('cm_editor').onclick = () => { $('comm').hidden = true; BRR.editor && BRR.editor.open(); };
    let st = 0; $('cm_search').oninput = () => { clearTimeout(st); st = setTimeout(cmRender, 250); }; $('cm_search').addEventListener('keydown', e => e.stopPropagation());
  })();

  // ---------- «Circuitos y editor»: pantalla como la de elegir circuito (tarjetas a la izquierda, ficha a la derecha) ----------
  let mpTab = 'com', mpKind = '', mpSel = null, mpItems = [];
  const MP_KIND = { normal: '🏁 Normal', gp: '🏎️ Grand Prix', drift: '💨 Drift', kart: '🛞 Karting', mx: '🏍️ Motocross', kanjo: '🌃 Kanjo', derby: '💥 Derby' };
  const mpKindOf = t => t.derby ? 'derby' : t.mx ? 'mx' : t.kanjo ? 'kanjo' : (kindOfId(t.id) || t.kind || 'normal');
  const imgOfT = t => t.cover || (t.derby && BRR.derby ? BRR.derby.preview({ P: t.derby.P || [] }) : BRR.editor.preview(t.mx && t.wp ? t.wp : t.road || [], t.base));
  async function mpLoad() {
    const ED = BRR.editor, theme = b => LEVEL_NAMES[BRR.envOf(b)] || b, out = [];
    if (mpTab === 'com') { let R = cmCache; if (!R || Date.now() - R.at > 60000) { try { const [a, v] = await Promise.all([BRR.cloud.trackList(), BRR.cloud.votesAll ? BRR.cloud.votesAll().catch(() => new Map()) : new Map()]); R = a; R.votes = v; R.at = Date.now(); cmCache = R; } catch (e) { R = { rows: [], online: false, votes: new Map() }; } }
      await cmPurge(R.dels); const dl = new Set((await ED.downloads()).map(x => x.id)), mine = new Set((await ED.listTracks()).map(x => x.id)), VT = R.votes || new Map();
      for (const r of R.rows) { const v = VT.get(r.id) || { up: 0, down: 0, mine: 0 }; out.push({ id: r.id, src: 'com', name: r.name, author: r.author || '?', img: typeof r.c === 'string' && /^data:image\/jpeg;base64,/.test(r.c) ? r.c : ED.preview((r.path || []).map(p => [p[0], p[1]]), r.base), kind: r.kind || 'normal',
        sub: `de ${esc(r.author || '?')} · ${esc(theme(r.base))} · ${r.len || '?'} m · ${new Date(r.t).toLocaleDateString()}`, desc: r.desc || '', votes: v, mineT: mine.has(r.id), ownCloud: !!(r.pid && BRR.cloud && r.pid === BRR.cloud.id), downloaded: dl.has(r.id), t: r.t }); }
      out.sort((a, b) => (b.votes.up - b.votes.down) - (a.votes.up - a.votes.down) || b.t - a.t); mpItems.online = R.online; }
    else if (mpTab === 'dl') { for (const r of await ED.downloads()) { const t = await ED.get(r.id); if (t) out.push({ id: r.id, src: 'dl', name: r.name, author: r.author || '?', img: imgOfT(t), kind: mpKindOf(t), sub: `de ${esc(r.author || '?')} · ${esc(theme(r.base))} · ${r.len || '?'} m`, desc: t.desc || '', on: r.on, t: r.date || 0 }); } }
    else { for (const r of await ED.listTracks()) { const t = await ED.get(r.id); if (t) out.push({ id: r.id, src: 'mine', name: r.name, img: imgOfT(t), kind: mpKindOf(t), sub: `${t.derby ? 'Destruction Derby' : esc(theme(r.base))}${r.len ? ' · ' + r.len + ' m' : ''} · ${new Date(r.updated).toLocaleDateString()}` + (t.pub ? ' · 🌐 publicado' + (t.pub.rev < t.rev - 1 ? ' (hay cambios sin publicar)' : '') : ''), desc: t.desc || '', on: !r.off, pub: !!t.pub, special: BRR.editor.special(t), derby: !!t.derby, t: r.updated }); } }
    return out; }
  async function mpRender(keepSel) {
    for (const b of document.querySelectorAll('#mp_tabs [data-mt]')) b.classList.toggle('on', b.dataset.mt === mpTab);
    for (const b of document.querySelectorAll('#mp_kinds [data-mk]')) b.classList.toggle('on', b.dataset.mk === mpKind);
    if (!BRR.editor) return; const tab = mpTab; $('mp_msg').textContent = mpTab === 'com' ? 'Buscando mapas…' : ''; let L = [];
    try { L = await mpLoad(); } catch (e) { L = []; } if (tab !== mpTab) return; mpItems = L;
    const q = $('mp_search').value.trim().toLowerCase(), V = L.filter(it => (!mpKind || it.kind === mpKind) && (!q || (it.name + ' ' + (it.author || '')).toLowerCase().includes(q)));
    $('mp_grid').innerHTML = V.map(it => `<div class="tcard" data-id="${esc(it.id)}"><img src="${it.img}" alt=""><span class="mpb">${(MP_KIND[it.kind] || '').split(' ')[0]}</span>${it.votes ? `<span class="mpv">▲ ${it.votes.up}</span>` : ''}<div class="tag"><b data-notr>${esc(it.name)}</b><span data-notr>${esc(it.author ? it.author : '')}</span></div></div>`).join('');
    $('mp_msg').textContent = V.length ? '' : mpTab === 'com' ? (mpItems.online === false ? 'No se puede conectar con la nube de mapas (¿sin Internet?).' : L.length ? 'Ninguno coincide con la búsqueda.' : 'Todavía no hay mapas publicados. ¡Publica el primero!') : mpTab === 'dl' ? (L.length ? 'Ninguno coincide con la búsqueda.' : 'No has descargado ninguno. Mira en «Comunidad».') : (L.length ? 'Ninguno coincide con la búsqueda.' : 'Aún no has hecho ninguno. Pulsa «➕ Nuevo mapa».');
    for (const c of $('mp_grid').querySelectorAll('.tcard')) { c.tabIndex = 0; c.onclick = () => { menuBeep(); mpSelect(c.dataset.id); }; c.ondblclick = () => mpAct('play', c.dataset.id); }
    const pick = keepSel && V.find(it => it.id === mpSel) ? mpSel : V.length ? V[0].id : null; mpSelect(pick); }
  function mpSelect(id) { mpSel = id; for (const c of $('mp_grid').querySelectorAll('.tcard')) c.classList.toggle('on', c.dataset.id === id); const it = mpItems.find(x => x.id === id);
    $('mp_img').src = it ? it.img : ''; $('mp_img').style.display = it ? '' : 'none'; $('mp_kind').style.display = it ? '' : 'none'; $('mp_name').textContent = it ? it.name : ''; $('mp_kind').textContent = it ? MP_KIND[it.kind] || '' : ''; $('mp_sub').innerHTML = it ? it.sub : ''; $('mp_desc').textContent = it ? it.desc : '';
    const v = it && it.votes; $('mp_votes').innerHTML = v ? `<span class="cvote"><button data-a="vup" class="vup${v.mine > 0 ? ' on' : ''}" title="Me gusta">▲ ${v.up}</button><button data-a="vdn" class="vdn${v.mine < 0 ? ' on' : ''}" title="No me gusta">▼ ${v.down}</button></span>` : '';
    let A = ''; const AND = document.documentElement.classList.contains('android');
    if (it && it.src === 'com') A = (it.mineT ? '<button data-a="play" class="main">▶ Correr</button>' : it.downloaded ? '<button data-a="play" class="main">▶ Correr</button><button data-a="get" title="Volver a descargar">⟳ Descargar otra vez</button>' : '<button data-a="get" class="main">⬇ Descargar</button>') + (it.mineT || it.ownCloud ? '<span class="small">Tuyo</span><button data-a="unpubc" title="Retirar de la comunidad">Retirar</button>' : '');
    else if (it && it.src === 'dl') A = `<button data-a="play" class="main">▶ Correr</button><label class="small"><input type="checkbox" data-a="on" ${it.on ? 'checked' : ''}> En las listas</label><button data-a="del" title="Borrar">🗑 Borrar</button>`;
    else if (it) A = `<button data-a="play" class="main">▶ Correr</button>${AND ? (it.special ? '' : '<button data-a="edit">✏️ Editar</button>') : '<button data-a="edit3d">✏️ Editar</button>'}<button data-a="pub">${it.pub ? '🌐 Actualizar' : '🌐 Publicar'}</button><button data-a="exp" title="Guardar el mapa en un archivo">⬇ Exportar</button>${it.pub ? '<button data-a="unpub" title="Retirar de la comunidad">Retirar</button>' : ''}<label class="small"><input type="checkbox" data-a="mon" ${it.on ? 'checked' : ''}> En las listas</label><button data-a="delmine" title="Borrar (si está publicado, se retira también de la comunidad)">🗑 Borrar</button>`;
    $('mp_acts').innerHTML = A;
    for (const b of document.querySelectorAll('#mp_acts [data-a], #mp_votes [data-a]')) b[b.tagName === 'INPUT' ? 'onchange' : 'onclick'] = () => mpAct(b.dataset.a, id, b); }
  async function mpAct(a, id, b) { const ED = BRR.editor; if (!id) return; try {
      if (a === 'get') { if (b) { b.disabled = true; b.textContent = 'Descargando…'; } await ED.download(id, true); await customRefresh(); mpRender(true); }
      else if (a === 'play') { if (GP_VIEJOS[id]) { $('comm').hidden = true; opt.gpLevel = 'CITY1~brrgp-' + GP_VIEJOS[id]; go('gp'); return; } const t = await ED.get(id); if (!t) { if (mpTab === 'com') { await ED.download(id, true); return mpAct('play', id); } return; } if (t.src === 'com') await ED.setDownloadOn(id, true); else await ED.setMineOn(id, true); await customRefresh();
        const kd = mpKindOf(t), lv = ED.levelOf(t), KEY = { gp: 'gpLevel', drift: 'driftLevel', kart: 'kartLevel', mx: 'mxLevel', kanjo: 'kanjoLevel', derby: 'derbyLevel' }[kd];
        if (KEY) { opt[KEY] = lv; save(); go(kd); setTimeout(() => selectTrack(lv, false), 60); } else { go('quick'); setTimeout(() => selectTrack(lv, false), 60); } }
      else if (a === 'exp') { const t = await ED.get(id); if (t) ED.exportTrack(t); }
      else if (a === 'on') { await ED.setDownloadOn(id, b.checked); customRefresh(); }
      else if (a === 'mon') { await ED.setMineOn(id, b.checked); customRefresh(); }
      else if (a === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Borrar?'; return; } await ED.delDownload(id); await customRefresh(); mpRender(); }
      else if (a === 'edit') { const t = await ED.get(id); if (t) ED.open(t); }
      else if (a === 'edit3d') { const t = await ED.get(id); if (t && BRR.editor3d) { if (ED.hide) ED.hide(); BRR.editor3d.open(t); } }
      else if (a === 'pub') { const t = await ED.get(id); b.disabled = true; b.textContent = 'Publicando…'; await ED.publish(t, opt.netName || 'Piloto'); achUnlock('publica'); cmCache = null; mpRender(true); }
      else if (a === 'unpubc') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Retirar?'; return; } b.disabled = true; await BRR.cloud.trackDel(id); const t = await ED.get(id); if (t && t.pub) { delete t.pub; await ED.saveTrack(t); } cmCache = null; mpRender(); }
      else if (a === 'unpub') { const t = await ED.get(id); b.disabled = true; await ED.unpublish(t); cmCache = null; mpRender(true); }
      else if (a === 'delmine') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Borrar?'; return; } await ED.delTrack(id); cmCache = null; await customRefresh(); mpRender(); }
      else if (a === 'vup' || a === 'vdn') { achUnlock('voto'); const VT = cmCache && cmCache.votes, it = mpItems.find(x => x.id === id); if (!VT || !it) return; const o = VT.get(id) || { up: 0, down: 0, mine: 0 }, want = a === 'vup' ? 1 : -1, nv = o.mine === want ? 0 : want;
        if (o.mine > 0) o.up--; else if (o.mine < 0) o.down--; if (nv > 0) o.up++; else if (nv < 0) o.down++; o.mine = nv; VT.set(id, o); it.votes = o; BRR.cloud.voteSet(id, nv); mpSelect(id); const c = $('mp_grid').querySelector(`.tcard[data-id="${CSS.escape(id)}"] .mpv`); if (c) c.textContent = '▲ ' + o.up; }
    } catch (e) { if (b) { b.disabled = false; b.textContent = '✗ ' + (e.message || e); } } }
  (function mpSetup() {
    for (const b of document.querySelectorAll('#mp_tabs [data-mt]')) b.onclick = () => { mpTab = b.dataset.mt; mpRender(); };
    for (const b of document.querySelectorAll('#mp_kinds [data-mk]')) b.onclick = () => { mpKind = b.dataset.mk; mpRender(); };
    let st = 0; $('mp_search').oninput = () => { clearTimeout(st); st = setTimeout(() => mpRender(), 250); }; $('mp_search').addEventListener('keydown', e => e.stopPropagation());
    $('mp_new').onclick = () => { BRR.editor && BRR.editor.open(); }; $('mp_imp').onclick = () => $('mp_file').click(); $('mp_file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !BRR.editor) return; try { await BRR.editor.importFile(f); mpTab = 'mine'; await customRefresh(); mpRender(); } catch (x) { $('mp_msg').textContent = '✗ ' + (x.message || x); } }; $('mp_editor').onclick = () => { BRR.editor && BRR.editor.open(); };
  })();
  // ---------- amigos: código de amigo (tu id), lista guardada, quién está conectado y en qué sala, invitaciones ----------
  const frCode = id => String(id || '').toUpperCase().replace(/^(.{4})(.+)$/, '$1-$2');
  // pinchar el nombre de otro jugador en un chat: añadirle como amigo (o silenciarle, en el chat general)
  function playerMenu(id, name, onMute) {
    const me = BRR.cloud && BRR.cloud.id; if (!id || id === me) return; const nm = esc(String(name || 'Piloto').slice(0, 24)), known = frList().some(f => f.id === id), B = [];
    if (!known) B.push(['👫 Añadir como amigo', async () => { if (frList().some(f => f.id === id)) return; frList().push({ id, name: String(name || 'Piloto').slice(0, 24) }); opt.friendsUsed = true; save(); try { frRender(); } catch (e) { } frStart();
      try { await BRR.cloud.send(id, { k: 'add', n: opt.netName || 'Piloto' }); } catch (e) { } frToast(`👫 <b>${nm}</b> añadido. Le avisamos para que te añada también.`, [['Vale']]); }]);
    if (onMute) B.push(['🔇 Silenciar', onMute]); B.push(['Cancelar']);
    frToast(`<b>${nm}</b>` + (known ? ' · ya es tu amigo' : '') + ` <span class="small">(${frCode(id)})</span>`, B); }
  const frId = c => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let frPres = {}, frStarted = false, frT = 0;
  function frList() { return Array.isArray(opt.friends) ? opt.friends : (opt.friends = []); }
  function frMyRoom() { const r = BRR_net.room; return r && BRR_net.mode === 'p2p' && !BRR_net.lanUrl ? r : null; }
  function frStatus() { const r = frMyRoom(); return { n: opt.netName || 'Piloto', st: state === 'race' || state === 'results' || state === 'replay' ? 'carrera' : 'menu', lv: state === 'race' && lvl ? lvl.name : null, room: r ? r.id : null, rn: r ? String(r.name || '').slice(0, 30) : null, rp: r ? r.players : null, rm: r ? r.max : null, ver: BRR.VERSION || '' }; }
  function frStart() {   // solo si usas amigos: tu estado cada minuto y tu buzón abierto
    if (frStarted || !BRR.cloud || !BRR.cloud.inbox) return; frStarted = true; opt.friendsUsed = 1; save();
    BRR.cloud.inbox(frMsg);
    const pub = () => { if (opt.friendsShow !== false && document.visibilityState !== 'hidden') BRR.cloud.presence(frStatus()).catch(() => { }); };
    pub(); setInterval(pub, 60000); BRR_net.on('room', () => { clearTimeout(frT); frT = setTimeout(pub, 1500); });
    addEventListener('pagehide', () => { if (opt.friendsShow !== false) BRR.cloud.presence({ n: opt.netName || 'Piloto', off: 1 }).catch(() => { }); });
  }
  function frToast(html, btns) {
    let el = $('ftoast'); if (!el) { el = document.createElement('div'); el.id = 'ftoast'; document.body.appendChild(el); }
    const d = document.createElement('div'); d.className = 'ft'; d.innerHTML = html + '<div class="ftb"></div>'; for (const [t, f] of btns) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { d.remove(); f && f(); }; d.querySelector('.ftb').appendChild(b); }
    el.appendChild(d); setTimeout(() => d.remove(), 30000); if (audio && audio.ctx) audio.play('SAMPLES/BEEP2.WAV', { vol: 0.4, bus: 'ui' });
  }
  async function frJoin(code, pass) {
    if (state !== 'menu') return; $('friends').hidden = true; if (orig && orig.on) { try { orig.h.modern(); } catch (e) { } } go('online');
    if (BRR_net.room && BRR_net.room.id === code) return; if (BRR_net.room) BRR_net.leave(); $('n_code').value = code; $('n_pass').value = pass || ''; try { await $('n_join').onclick(); } catch (e) { }
  }
  function frMsg(m) {
    const name = esc(String(m.n || 'Piloto').slice(0, 24)), known = frList().find(f => f.id === m.from);
    if (m.k === 'inv' && /^[A-Z0-9]{3,12}$/.test(m.room || '')) frToast(`👫 <b>${name}</b> te invita a su partida${m.rn ? ' «' + esc(String(m.rn).slice(0, 30)) + '»' : ''}`, [['Unirse', () => frJoin(m.room, typeof m.pw === 'string' ? m.pw.slice(0, 40) : '')], ['Ahora no']]);
    else if (m.k === 'add' && !known) frToast(`👫 <b>${name}</b> te ha añadido como amigo (${frCode(m.from)})`, [['Añadir también', () => { frList().push({ id: m.from, name: String(m.n || 'Piloto').slice(0, 24) }); save(); frRender(); }], ['Ignorar']]);
    else if (m.k === 'add' && known) { known.name = String(m.n || known.name).slice(0, 24); save(); }
  }
  const ago = t => { const s2 = (Date.now() - t) / 1000; return s2 < 3600 ? 'hace ' + Math.max(1, Math.round(s2 / 60)) + ' min' : s2 < 86400 ? 'hace ' + Math.round(s2 / 3600) + ' h' : 'hace ' + Math.round(s2 / 86400) + ' días'; };
  async function frRefresh() { const L = frList(); if (!L.length || !BRR.cloud) return; try { frPres = { ...frPres, ...(await BRR.cloud.presenceGet(L.map(f => f.id))) }; } catch (e) { } frRender(); }
  function frRender() {
    $('fr_code').textContent = frCode(BRR.cloud ? BRR.cloud.id : '—'); $('fr_show').checked = opt.friendsShow !== false;
    const L = frList(), mine = frMyRoom();
    if (!L.length) { $('fr_list').innerHTML = '<p class="small">Aún no tienes amigos añadidos. Pásales tu código o pídeles el suyo.</p>'; return; }
    const row = f => { const p = frPres[f.id], on = p && !p.off && Date.now() - p.t < 150000; if (p && p.n) f.name = String(p.n).slice(0, 24);
      const st = !p ? 'Sin datos todavía' : !on ? 'Desconectado · ' + ago(p.t) : p.room ? 'En la sala «' + esc(p.rn || p.room) + '»' + (p.rp ? ' (' + (p.rp | 0) + '/' + (p.rm | 0) + ')' : '') : p.st === 'carrera' ? 'Corriendo' + (p.lv ? ' en ' + esc(p.lv) : '') : 'En el menú';
      return `<div class="frow" data-id="${esc(f.id)}"><span class="fdot ${on ? 'on' : ''}"></span><div class="fmain"><b>${esc(f.name || 'Piloto')}</b> <span class="small">${frCode(f.id)}</span><br><span class="small">${st}</span></div><div class="rplb">
        ${on && p.room && (!mine || mine.id !== p.room) ? '<button class="main" data-a="join">Unirse</button>' : ''}${on && mine && p.room !== mine.id ? '<button data-a="inv">Invitar</button>' : ''}<button data-a="del" title="Quitar">🗑</button></div></div>`; };
    const sorted = L.slice().sort((a, b) => { const on = f => { const p = frPres[f.id]; return p && !p.off && Date.now() - p.t < 150000 ? 1 : 0; }; return on(b) - on(a) || String(a.name).localeCompare(String(b.name)); });
    $('fr_list').innerHTML = sorted.map(row).join('');
    for (const b of $('fr_list').querySelectorAll('button')) b.onclick = async () => { const id = b.closest('.frow').dataset.id, a = b.dataset.a, p = frPres[id];
      if (a === 'join' && p) frJoin(p.room);
      else if (a === 'inv') { const r = frMyRoom(); if (!r) return; await BRR.cloud.send(id, { k: 'inv', n: opt.netName || 'Piloto', room: r.id, rn: r.name, pw: BRR_net.isHost && BRR_net.p2p && BRR_net.p2p.host ? BRR_net.p2p.host.pass || '' : '' }); b.textContent = '✓ Invitado'; b.disabled = true; }
      else if (a === 'del') { if (b.dataset.sure) { opt.friends = frList().filter(f => f.id !== id); save(); frRender(); } else { b.dataset.sure = 1; b.textContent = '¿Quitar?'; } } };
  }
  function frOpen() { frStart(); $('friends').hidden = false; frRender(); frRefresh(); clearInterval(frOpen.t); frOpen.t = setInterval(() => { if ($('friends').hidden) clearInterval(frOpen.t); else frRefresh(); }, 15000); setTimeout(() => navFocusFirst($('friends')), 0); }
  (function frSetup() {
    $('fr_close').onclick = () => { $('friends').hidden = true; }; $('friends').onclick = e => { if (e.target.id === 'friends') $('friends').hidden = true; };
    $('fr_copy').onclick = async () => { try { await navigator.clipboard.writeText(frCode(BRR.cloud.id)); $('fr_copy').textContent = '✓ Copiado'; } catch (e) { } };
    $('fr_show').onchange = () => { opt.friendsShow = $('fr_show').checked; save(); if (!opt.friendsShow && BRR.cloud) BRR.cloud.presence({ n: opt.netName || 'Piloto', off: 1 }).catch(() => { }); };
    const add = async () => { const id = frId($('fr_add').value), msg = $('fr_msg');
      if (!/^[a-z0-9]{6,12}$/.test(id)) { msg.textContent = 'Ese código no es válido (son 8 letras y números, como ' + frCode(BRR.cloud.id) + ').'; return; }
      if (BRR.cloud && id === BRR.cloud.id) { msg.textContent = 'Ese es tu propio código.'; return; }
      if (frList().some(f => f.id === id)) { msg.textContent = 'Ya lo tienes en la lista.'; return; }
      frList().push({ id, name: 'Piloto' }); save(); $('fr_add').value = ''; msg.textContent = 'Añadido. Le avisamos para que te añada también.'; frRender();
      try { await BRR.cloud.send(id, { k: 'add', n: opt.netName || 'Piloto' }); } catch (e) { } frRefresh(); };
    $('fr_addb').onclick = add; $('fr_add').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') add(); });
    if (opt.friendsUsed && frList().length) setTimeout(frStart, 4000);   // si ya usas amigos: conectado desde el principio para recibir invitaciones
  })();
  // ---------- sala ----------
  $('n_change').onclick = async () => { const r = BRR_net.room; if (!r || !BRR_net.isHost) return; const info = { ...r.info };
    const sel = await pickMaps({ multi: info.mode === 'list', sel: info.mode === 'list' ? info.maps : [info.level], kind: kindOfRoom(info) }); if (!sel || !sel.length) return;
    if (info.mode === 'list') { info.maps = sel; info.idx = 0; info.level = sel[0]; } else { info.level = sel[0]; info.maps = [sel[0]]; } info.vote = null; info.autoAt = null; BRR_net.info(info); };
  const sendChat = () => { const t = $('n_msg').value.trim(); if (!t) return; BRR_net.chat(t); $('n_msg').value = ''; };
  $('n_send').onclick = sendChat;
  $('n_msg').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } e.stopPropagation(); });
  // ---------- red: avisos de reconexión y cambio de anfitrión; silenciar y expulsar ----------
  const muted = new Set();
  BRR_net.on('netstate', m => { $('n_status').textContent = m.msg; if (state === 'race' || state === 'results') { $('netbar').hidden = false; $('netbar').textContent = m.msg; if (m.ok) setTimeout(() => { if ($('netbar').textContent === m.msg) $('netbar').hidden = true; }, 3000); }
    if (m.ok && micStream) for (const x of BRR_net.members) if (x.id !== BRR_net.id && !peers.has(x.id) && !muted.has(x.id)) rtcCall(x.id); });
  BRR_net.on('becamehost', ev => {
    if (netRace && ev && ev.prevMembers) { const keep = new Set(ev.prevMembers.map(x => x.id)); for (const r of rivals) if (!r.isAI && r.id && !keep.has(r.id)) { r.buf = null; r.car.p = [0, -500, 0]; r.car.v = [0, 0, 0]; r.gone = true; } }
    $('netbar').hidden = false; $('netbar').textContent = 'Ahora eres el anfitrión de la partida'; setTimeout(() => { $('netbar').hidden = true; }, 4000);
    if (netRace) { netRace.role = 'host'; const skill = ([0, 0.86, 0.95, 1.0, 1.06][opt.diff] || 0.95) * (isMxLevel(curLevelId) ? [0, 0.82, 0.85, 0.9, 0.95][opt.diff] || 0.85 : 1);
      // los rivales de la máquina los llevaba el anfitrión anterior: ahora los conduce este ordenador
      rivals.forEach((r, k) => { if (r.isAI && r.remote) { r.remote = false; r.buf = null; r.car.puppet = false;
        // su "carrera" era la de una marioneta: se crea una de verdad con los controles que ya llevaba pasados
        const pr = r.race, rr = new BRR.Race(lvl, pr.laps || lvl.laps), done = Math.max(0, Math.floor(pr.score ? pr.score() : 0)), N = rr.maxNum + 1, e0 = rr.expected;
        rr.phase = 'race'; rr.cd = 0; rr.t = humans[0] ? humans[0].race.t : 0; rr.passed = done; rr.expected = (e0 + done) % N; rr.lap = Math.floor((done + (e0 === 0 ? N : e0) - 1) / N); rr.lapStart = rr.t; rr.armed = true; r.race = rr;
        r.ai = new BRR.AIDriver(r.car, r.race, skill, [-0.4, 0.4, 0, -0.2, 0.2][k % 5], ['experto', 'agresivo', 'imprevisible', 'prudente', 'torpe'][k % 5]); r.race.phase = 'race'; } }); }
    if (micStream) setTimeout(() => { for (const x of BRR_net.members) if (x.id !== BRR_net.id && !peers.has(x.id)) rtcCall(x.id); }, 3000);
    netRenderRoom();
  });
  BRR_net.on('left', m => { if (!m || !m.id || !netRace) return; const r = rivals.find(x => x.id === m.id && !x.isAI); if (r) { r.buf = null; r.car.p = [0, -500, 0]; r.car.v = [0, 0, 0]; } });
  BRR_net.on('chat', m => { if (m.id && muted.has(m.id)) return; const c = $('n_chat'); c.insertAdjacentHTML('beforeend', `<div><b data-nid="${esc(m.id || '')}" style="cursor:pointer">${esc(m.from)}:</b> ${esc(m.text)}</div>`); { const b = c.lastElementChild.querySelector('b'); b.onclick = () => { const cid = netCid.get(m.id); if (m.id === BRR_net.id) return; if (cid) playerMenu(cid, m.from); else frToast('Este jugador tiene una versión antigua del juego: pídele su código de amigo.', [['Vale']]); }; } c.scrollTop = c.scrollHeight; if (audio && view === 'online') audio.play('SAMPLES/BEEP3.WAV', { vol: 0.3 }); });
  $('n_leave').onclick = () => { BRR_net.leave(); $('n_room').hidden = true; $('n_chat').innerHTML = ''; $('n_new').hidden = true; $('n_home').hidden = false; BRR_net.list(); go('home'); };   // salir de la partida: directo al menú principal
  BRR_net.on('room', () => netRenderRoom());
  BRR_net.on('left', () => netRenderRoom());
  BRR_net.on('closed', m => { $('n_status').textContent = m.why || 'La partida se ha cerrado.'; netRenderRoom(); });
  let lastLevel = null, lastFree = false;
  function netRenderRoom() {
    renderOfficial();
    { const lv = BRR_net.room && BRR_net.room.info && BRR_net.room.info.level; if (lv && String(lv).includes('~') && !BRR_net.isHost) ensureTrack(lv); }   // circuito propio del anfitrión: se descarga ya en la sala
    const r = BRR_net.room; $('n_room').hidden = !r; $('pane_online').classList.toggle('inroom', !!r); if (!r) return;
    if (r.state === 'racing' && !netRace && !BRR_net.isHost) $('n_modeinfo').textContent = 'Hay una carrera en curso: entrarás en la siguiente.';
    $('n_spec').hidden = !(r.state === 'racing' && !netRace && !BRR_net.isHost);
    const host = BRR_net.isHost, info = r.info || {}, T = netTracks();
    if (!T.length) { setTimeout(netRenderRoom, 500); return; }
    $('n_rtitle').textContent = r.name; $('n_rcode').textContent = r.players + '/' + r.max + ' jugadores · ' + (host ? 'eres el anfitrión 👑' : 'anfitrión: ' + r.host) + ' · ' + (MODE_N[info.mode] || 'Una carrera');
    $('n_codebox').innerHTML = `<span class="small">Código para tus amigos:</span><br><span class="code">${esc(r.id)}</span> <button id="n_copy">Copiar</button>`;
    $('n_copy').onclick = () => { try { navigator.clipboard.writeText(r.id); $('n_copy').textContent = '¡Copiado!'; } catch (e) { } };
    if (BRR_net.mode === 'p2p') {   // enlace de invitación: abre el juego en el navegador y entra directo en esta sala
      const b = document.createElement('button'); b.id = 'n_invite'; b.textContent = 'Copiar invitación'; b.style.marginLeft = '6px'; $('n_codebox').appendChild(b);
      b.onclick = () => { const url = 'https://bigredreport.github.io/bigredreport/juego/BigRedRacing.html?sala=' + encodeURIComponent(r.id);
        try { if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) navigator.share({ title: 'Big Red Report', text: '¡Échate una carrera conmigo!', url }); else navigator.clipboard.writeText('¡Échate una carrera conmigo en Big Red Report! ' + url); b.textContent = '¡Enlace copiado!'; } catch (e) { } }; }
    const pts = info.pts || {};
    $('n_members').innerHTML = BRR_net.members.map(m => `<div class="mrow">${headImg(m.data.team || 1, 24)}<b>${esc(m.name)}</b>${m.host ? ' 👑' : ''}${m.lost ? ' <span class="small" style="color:#ffd23f">reconectando…</span>' : ''} <span class="small">${esc(VEH_NAMES[m.data.veh] || m.data.veh || '')}</span>${pts[m.id] ? ` <span class="small">${pts[m.id]} pts</span>` : ''} <span style="margin-left:auto">${m.data.ready || m.host ? '✅' : '⏳'}</span>${m.id !== BRR_net.id ? `<button class="mbtn" data-mute="${m.id}" title="No ver sus mensajes ni oír su voz">${muted.has(m.id) ? '🔇' : '🔈'}</button>${host ? `<button class="mbtn" data-kick="${m.id}" title="Expulsar de la partida">✖</button>` : ''}` : ''}</div>`).join('');
    for (const b of $('n_members').querySelectorAll('[data-mute]')) b.onclick = () => { const id = b.dataset.mute; if (muted.has(id)) muted.delete(id); else { muted.add(id); rtcClose(id); } netRenderRoom(); };
    for (const b of $('n_members').querySelectorAll('[data-kick]')) b.onclick = () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro?'; return; } BRR_net.kick(b.dataset.kick); };
    const lv = info.level || T[0].id, t = tById(lv);
    if (front && front.world && t) { if (!globeN) { globeN = new BRR.Globe($('n_globe'), front.world); globeN.marks = globeD ? globeD.marks : []; }   // bola del mundo del circuito elegido
      const pl = t.planet > 0 && front.planets && front.planets[t.planet]; globeN.map = pl || front.world; globeN.noMarks = !!pl; if (pl) { globeN.sel = null; globeN.focus(globeN.lon + 60, 15); } else { globeN.sel = globeN.marks.find(m => m.id === t.id); globeN.focus(t.lon, t.lat); } globeN.drawn = false; globeN.start(); }
    $('n_timg').src = (t && (info.crazy === 'f1' ? conF1(t) : t).view) || ''; $('n_tname').textContent = tLabel(lv); $('n_levelinfo').textContent = t ? (t.desc || '') : '';
    const n = (info.maps || []).length;
    $('n_modeinfo').textContent = (info.mode === 'list' || info.mode === 'champ') ? `Carrera ${Math.min(n, (info.idx || 0) + 1)} de ${n}` + (info.done ? ' · ¡terminado! (la siguiente empieza de nuevo)' : '') : info.mode === 'rotate' ? 'Tras cada carrera, otro circuito al azar' : info.mode === 'vote' ? 'Tras cada carrera se vota el siguiente circuito' : '';
    if (info.autoAt && !info.vote) $('n_modeinfo').textContent += ` · siguiente carrera en ${Math.max(0, Math.ceil((info.autoAt - Date.now()) / 1000))} s`;
    if (info.crazy && info.crazy !== 'normal' && CRAZY_NAME[info.crazy]) { const rest = $('n_modeinfo').textContent; $('n_modeinfo').innerHTML = '<b>' + esc(CRAZY_NAME[info.crazy]) + '</b>' + (rest ? ' · <span>' + esc(rest) + '</span>' : ''); }
    $('n_change').hidden = true; const tr = document.querySelector('#n_room .ntrack'); tr.classList.toggle('pick', host); tr.title = host ? 'Pulsa para elegir circuito' : '';
    tr.onclick = host ? () => $('n_change').onclick() : null; tr.tabIndex = host ? 0 : -1;
    if (host) $('n_tname').textContent += '  ✎';
    // votación
    const vt = info.vote; $('n_vote').hidden = !vt;
    if (vt) { const cnt = {}; for (const k in vt.votes || {}) cnt[vt.votes[k]] = (cnt[vt.votes[k]] || 0) + 1; const mine = (vt.votes || {})[BRR_net.id];
      $('n_vote').innerHTML = `<label class="row">Vota el siguiente circuito · quedan ${Math.max(0, Math.ceil((vt.until - Date.now()) / 1000))} s</label>` + vt.opts.map(id => { const t0 = tById(id) || { id }, tt = info.crazy === 'f1' ? conF1(t0) : t0;
        return `<button class="vopt${mine === id ? ' main' : ''}" data-v="${esc(id)}"><img src="${tt.view || ''}"><span>${esc(tLabel(id))}</span><b style="margin-left:auto">${cnt[id] || 0} 🗳</b></button>`; }).join('');
      for (const b of $('n_vote').querySelectorAll('[data-v]')) b.onclick = () => { sfx('BEEP4'); if (host) netVote(BRR_net.id, b.dataset.v); else BRR_net.game({ k: 'vote', map: b.dataset.v }); }; }
    // clasificación de la partida
    const ranks = Object.entries(pts).sort((a, b) => b[1] - a[1]);
    $('n_stand').innerHTML = ranks.length ? '<label class="row">Clasificación</label>' + ranks.map(([id, p], i) => `<div style="display:flex;justify-content:space-between"><span>${i + 1}. ${esc((info.names || {})[id] || id)}</span><b>${p}</b></div>`).join('') : '';
    const freeR = info.mode === 'free';
    if (lv !== lastLevel || !$('n_veh').options.length || freeR !== lastFree) { lastLevel = lv; lastFree = freeR; const own = (t && t.cars && t.cars.length) ? t.cars : ['JEEP'], cars = freeR ? own.concat(BRR.VEHICLES.filter(n => files.has(n + '.VHC') && !own.includes(n))) : own, keep = $('n_veh').value;
      $('n_veh').innerHTML = cars.map(v => `<option value="${v}">${VEH_NAMES[v] || v}</option>`).join(''); if (cars.includes(keep)) $('n_veh').value = keep; BRR_net.data(myData()); }
    vpickLoad();
    $('n_start').hidden = !host; $('n_start').textContent = BRR_net.members.length === 1 ? ((info.ai | 0) ? 'Empezar (tú y ' + info.ai + ' de la máquina)' : 'Empezar tú solo') : BRR_net.members.every(m => m.data.ready || m.host) ? 'Empezar carrera' : 'Empezar (no todos están listos)';
    if (!BRR_net.connected && host) $('n_rcode').textContent += ' · sin conexión con el buscador: nadie más puede entrar';
  }
  for (const id of ['n_veh', 'n_team', 'n_ready']) $(id).onchange = () => { BRR_net.data(myData()); if (id !== 'n_ready') vpickLoad(); };
  // selector de vehículo con el coche girando en 3D (como en el menú original, en pequeño)
  let vpThumb = null, vpKey = '', vpA = 0, vpRun = false;
  async function vpickLoad() {
    const v = $('n_veh').value, lv = (BRR_net.room && BRR_net.room.info && BRR_net.room.info.level) || opt.level, key = v + '_' + $('n_team').value + '_' + lv + (opt.paint || '');
    $('n_vname').textContent = VEH_NAMES[v] || v || ''; if (!v || key === vpKey || !orig) return; vpKey = key;
    try { vpThumb = await orig.h.carThumb(v, +$('n_team').value, lv, opt.paint); } catch (e) { vpThumb = null; }
    if (!vpRun) { vpRun = true; const step = () => { if ((view !== 'online' && view !== 'lan') || state !== 'menu' || $('n_room').hidden) { vpRun = false; return; }
        if (vpThumb) { const cv = $('n_vcv'), g = cv.getContext('2d'), im = vpThumb.frame(vpA += 0.025); g.clearRect(0, 0, cv.width, cv.height); const sz = Math.min(cv.width, cv.height * 1.25); g.drawImage(im, (cv.width - sz) / 2, (cv.height - sz) / 2 - 5, sz, sz); }
        setTimeout(() => requestAnimationFrame(step), 40); }; step(); }
  }
  const vpStep = d => { const o = [...$('n_veh').options]; if (o.length < 2) return; const i = (o.findIndex(x => x.value === $('n_veh').value) + d + o.length) % o.length; $('n_veh').value = o[i].value; sfx('BEEP3'); $('n_veh').onchange(); };
  $('n_vprev').onclick = () => vpStep(-1); $('n_vnext').onclick = () => vpStep(1);
  function netVote(id, map) { const r = BRR_net.room; if (!r || !BRR_net.isHost || !r.info.vote) return; const info = { ...r.info, vote: { ...r.info.vote, votes: { ...r.info.vote.votes, [id]: map } } };
    if (BRR_net.members.every(m => info.vote.votes[m.id])) info.vote.until = Math.min(info.vote.until, Date.now() + 1500); BRR_net.info(info); }
  // el anfitrión: votaciones, cuenta atrás y salida automática entre carreras
  setInterval(() => {
    const r = BRR_net.room; if (!r) return; if ((view === 'online' || view === 'lan') && state === 'menu') netRenderRoom();
    if (!BRR_net.isHost || r.state !== 'lobby') return; const info = r.info || {}, now = Date.now();
    if (info.vote && now > info.vote.until) { const cnt = {}; for (const k in info.vote.votes) cnt[info.vote.votes[k]] = (cnt[info.vote.votes[k]] || 0) + 1;
      const best = info.vote.opts.slice().sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0) || Math.random() - .5)[0]; BRR_net.info({ ...info, level: best, vote: null, autoAt: now + 8000 }); return; }
    if (info.autoAt && now > info.autoAt && state === 'menu') { BRR_net.info({ ...info, autoAt: null }); netLaunch(); }
  }, 500);
  // al volver de una carrera (anfitrión): puntos y siguiente circuito según el modo
  function netAfterRace(ids) {
    const r = BRR_net.room; if (!r || !BRR_net.isHost) return; const info = { ...r.info }, T = netTracks(kindOfRoom(r.info)), P = GP_PTS;   // los mismos puntos que en los campeonatos
    info.pts = info.done ? {} : { ...(info.pts || {}) }; info.names = { ...(info.names || {}) }; info.done = false;
    (ids || []).forEach((e, i) => { info.pts[e.id] = (info.pts[e.id] || 0) + (P[i] || 0); info.names[e.id] = e.name; });
    if (info.mode === 'list' || info.mode === 'champ') { info.idx = (info.idx || 0) + 1; if (info.idx >= info.maps.length) { info.idx = 0; info.done = true; } info.level = info.maps[info.idx]; }
    else if (info.mode === 'rotate') { const o = T.filter(t => t.id !== info.level); info.level = o[Math.random() * o.length | 0].id; }
    else if (info.mode === 'vote') { const o = T.filter(t => t.id !== info.level).sort(() => Math.random() - .5).slice(0, 3).map(t => t.id); info.vote = { opts: o, votes: {}, until: Date.now() + 20000 }; }
    info.autoAt = info.mode === 'single' ? null : info.mode === 'vote' ? null : Date.now() + 12000; info.race = (info.race || 1) + 1;
    BRR_net.info(info, 'lobby');
  }
  function netLaunch() {
    const r = BRR_net.room; if (!r || !BRR_net.isHost) return; const info = r.info || {};
    const players = BRR_net.members.map(m => ({ id: m.id, name: m.name, team: m.data.team || 1, veh: m.data.veh, logo: m.data.logo || null, char: m.data.char || 0, paint: m.data.paint || null, gar: m.data.gar || null, head: m.data.head ?? null, body: m.data.body ?? null, skin: m.data.skin ?? null, hat: m.data.hat || null, al: m.data.al || 0, go: m.data.go || 0, teamName: m.data.teamName || null }));
    { const K = kindOfRoom(info); if (mpKindOf(tById(info.level)) !== K) { const f = netTracks(K)[0]; if (f) info.level = f.id; } }   // nunca un circuito de otro modo
    const t = tById(info.level), cars = (t && t.cars && t.cars.length) ? t.cars : ['JEEP'];
    const freeR = info.mode === 'free'; for (const p of players) if (!freeR && !cars.includes(p.veh) || !p.veh) p.veh = cars[0];
    const used = new Set(players.map(p => p.team)), free = [1, 2, 3, 4, 5, 6].filter(x => !used.has(x)), prof = ['experto', 'agresivo', 'imprevisible', 'prudente', 'torpe'];
    const aiLooks = opt.rivLook !== 'clasico' ? rivalLooks(12, players.map(e => hueOf(e.paint || TEAM[e.team || 1].c))) : [];
    const ais = Array.from({ length: freeR ? 0 : Math.min(info.ai || 0, 12 - players.length) }, (_, k) => ({ id: 'ai' + k, ai: true, name: 'IA ' + (k + 1), team: free[k % Math.max(1, free.length)] || (k % 6) + 1, veh: cars[k % cars.length], profile: prof[k % 5], ...(aiLooks[k] || {}) }));
    const cz = !freeR && info.crazy && info.crazy !== 'normal' ? info.crazy : null; if (cz === 'drift') { ais.length = 0; players.forEach((p, i) => { const v = ((BRR_net.members[i] || {}).data || {}).veh; p.veh = files.has('MINI.VHC') ? (DRIFT_CARS.includes(v) ? v : 'PANDA') : p.veh; }); }
    if (cz === 'kart' && files.has('MINI.VHC')) { for (const p of players) p.veh = 'KART'; ais.forEach(a => a.veh = 'KART'); }   // kart online: todos en go-kart
    if (cz === 'f1' && files.has('MINI.VHC')) { for (const p of players) p.veh = 'F1'; ais.forEach(a => a.veh = 'F1'); }
    if ((cz === 'mx' || info.mx) && files.has('MINI.VHC')) { for (const p of players) p.veh = 'DIRTBIKE'; ais.forEach(a => a.veh = 'DIRTBIKE'); }   // Motocross online: todos en moto de cross
    if (cz === 'kanjo' && files.has('MINI.VHC')) { for (const p of players) if (!KANJO_CARS.includes(p.veh)) p.veh = 'CIVICO'; ais.forEach((a, k) => a.veh = KANJO_CARS[k % KANJO_CARS.length]); }   // Kanjo Loop online: cada uno con su coche del Kanjo (Cívico, Supremo u Horizonte)
    if (cz === 'derby') { const DC = derbyCars(), v0 = DC.includes($('n_veh').value) ? $('n_veh').value : DC[0]; if (v0) { for (const p of players) p.veh = v0; ais.forEach(a => a.veh = v0); } }   // Destruction Derby online: todos con el coche del anfitrión
    if (cz === 'kartgp' && files.has('MINI.VHC')) { for (const p of players) p.veh = 'KART'; ais.forEach(a => a.veh = 'KART'); }   // karting online: todos en go-kart   // Fórmula 1 online: todos en F1
    if (cz === 'gp') { const GC = gpCars(); players.forEach((p, i) => { const v = ((BRR_net.members[i] || {}).data || {}).veh; p.veh = GC.includes(v) ? v : GC[0]; }); ais.forEach((a, k) => a.veh = GC[k % GC.length]); }   // GP online: solo sus coches   // drift online: todos con el coche de drift y sin IA
    const kjM = cz === 'kanjo' ? (['carrera', 'tt', 'libre'].includes(info.kjMode) ? info.kjMode : 'carrera') : null; if (kjM && kjM !== 'carrera') ais.length = 0;   /* Kanjo contrarreloj y libre: solo personas */
    const d = { k: 'start', level: info.level, laps: freeR || kjM === 'libre' || (cz && !/^(kart|kartgp|gp|f1|kanjo|mx)$/.test(cz)) ? 99 : cz === 'mx' ? 1 : info.laps || 0,   /* los modos locos y el drift, sin vueltas; Grand Prix, F1 y karting, sus vueltas */ diff: info.diff || 2, free: freeR ? 1 : 0, crazy: cz, ...(cz === 'derby' ? { dbt: info.dbTime || 300 } : {}), ...(cz === 'kanjo' ? { kjt: kjM === 'tt' ? 'normal' : info.kjTraffic || 'normal', kjm: kjM } : {}), order: [...ais, ...players.reverse()] };
    netLastStart = d; BRR_net.info(info, 'racing'); BRR_net.game(d); netStart(d);
  }
  $('n_start').onclick = netLaunch;
  BRR_net.on('room', () => { if (netRace && netRace.role === 'spec' && BRR_net.room && BRR_net.room.state === 'lobby' && state === 'race') { $('specbar').hidden = true; $('phuds').style.visibility = ''; toMenu(); } });
  $('n_spec').onclick = () => { $('n_spec').textContent = 'Conectando…'; BRR_net.game({ k: 'spec' }); setTimeout(() => { $('n_spec').textContent = '👀 Ver la carrera en curso'; }, 5000); };
  BRR_net.on('g', m => { const d = m.d || {}; if (d.k === 'vote' && BRR_net.isHost) netVote(m.from, d.map); if (d.k === 'cid' && typeof d.c === 'string' && /^[a-z0-9]{6,12}$/.test(d.c)) { const nw = !netCid.has(m.from); netCid.set(m.from, d.c); if (nw) netCidSend(); } });
  // código de amigo de cada uno en la sala (para añadirle como amigo pinchando su nombre en el chat)
  const netCid = new Map(); let netCidN = 0;
  const netCidSend = () => { if (BRR.cloud && BRR.cloud.id && BRR_net.room) try { BRR_net.game({ k: 'cid', c: BRR.cloud.id }); } catch (e) { } };
  BRR_net.on('room', () => { const n = (BRR_net.members || []).length; if (n !== netCidN) { netCidN = n; setTimeout(netCidSend, 800); } });

  // ---------- chat de voz (WebRTC entre los jugadores de la sala; el servidor solo pasa los mensajes de conexión) ----------
  let micStream = null; const peers = new Map();
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
  function rtcPeer(id) {
    let P = peers.get(id); if (P) return P;
    const pc = new RTCPeerConnection(ICE); P = { pc, audio: null }; peers.set(id, P);
    if (micStream) for (const t of micStream.getTracks()) pc.addTrack(t, micStream);
    pc.onicecandidate = e => { if (e.candidate) BRR_net.game({ k: 'rtc', ice: e.candidate }, id); };
    pc.ontrack = e => { if (!P.audio) { P.audio = new Audio(); P.audio.autoplay = true; } P.audio.srcObject = e.streams[0]; P.audio.play().catch(() => { }); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) rtcClose(id); };
    return P;
  }
  function rtcClose(id) { const P = peers.get(id); if (!P) return; try { P.pc.close(); } catch (e) { } if (P.audio) P.audio.srcObject = null; peers.delete(id); }
  async function rtcCall(id) { rtcClose(id); const P = rtcPeer(id); const o = await P.pc.createOffer({ offerToReceiveAudio: true }); await P.pc.setLocalDescription(o); BRR_net.game({ k: 'rtc', sdp: P.pc.localDescription }, id); }
  async function rtcSignal(from, d) {
    if (muted.has(from)) return;
    try {
      if (d.sdp && d.sdp.type === 'offer') { rtcClose(from); const P = rtcPeer(from); await P.pc.setRemoteDescription(d.sdp); const a = await P.pc.createAnswer(); await P.pc.setLocalDescription(a); BRR_net.game({ k: 'rtc', sdp: P.pc.localDescription }, from); }
      else if (d.sdp && d.sdp.type === 'answer') { const P = peers.get(from); if (P) await P.pc.setRemoteDescription(d.sdp); }
      else if (d.ice) { const P = peers.get(from); if (P) await P.pc.addIceCandidate(d.ice).catch(() => { }); }
      else if (d.hello && micStream) rtcCall(from);   // alguien nuevo con micro: le llamo para que también me oiga
    } catch (e) { console.warn('voz', e); }
  }
  $('n_mic').onclick = async () => {
    if (micStream) { for (const t of micStream.getTracks()) t.stop(); micStream = null; for (const id of [...peers.keys()]) rtcClose(id); $('n_mic').textContent = '🎤 Micro: no'; return; }
    try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { alert('No se puede usar el micrófono: ' + e.message); return; }
    $('n_mic').textContent = '🎤 Micro: SÍ';
    for (const m of BRR_net.members) if (m.id !== BRR_net.id) rtcCall(m.id);
    BRR_net.game({ k: 'rtc', hello: 1 });
  };
  BRR_net.on('left', m => { if (m && m.id) rtcClose(m.id); });
  BRR_net.on('lb', m => { if (m.level === $('m_level').value && (m.rows || []).length) { lbOnline = (lbOnline && lbOnline.level === m.level ? lbOnline : []).concat(m.rows); lbOnline.level = m.level; drawLB(); } });
  BRR_net.on('closed', () => { for (const id of [...peers.keys()]) rtcClose(id); });
  // ---------- cámara (sin temblor: muelle crítico + rumbo suavizado) ----------
  function updateCamera(h, dt) {
    const cam = h.cam, car = h.car;
    if (window.BRR_CAMOVR && h.i === 0) { const o = window.BRR_CAMOVR(car); cam.pos = o.pos; cam.look = o.look; cam.up = [0, 1, 0]; return; }
    const Rm = car.R, fwd = BRR.mv(Rm, [0, 0, -1]), li = h.inp || {};
    const tY = (li.lookX || 0) * Math.PI, tP = -(li.lookY || 0) * 0.6, k = 1 - Math.exp(-dt * ((li.lookX || li.lookY) ? 7 : 4));
    if (li.lookBack) { cam.lookYaw = Math.PI; cam.lookPitch = 0; cam.back = true; }   // mirar atrás: cámara fija hacia atrás al momento, sin girar
    else if (cam.back) { cam.lookYaw = 0; cam.lookPitch = 0; cam.back = false; }
    else { cam.lookYaw += (tY - cam.lookYaw) * k; cam.lookPitch += (tP - cam.lookPitch) * k; }
    const mode = h.camMode || opt.cam;
    if (mode === 'capo' || mode === 'parachoques') {   // cabina (sitio de la cabeza) o parachoques (delante y abajo)
      const hd = eyeOf(car.def), b = car.def.box, e = V.add(car.p, BRR.mv(Rm, mode === 'capo' ? [hd[0], hd[1] + 0.25, hd[2]] : [b.c[0], b.c[1] - b.h[1] * 0.35, b.c[2] - b.h[2] - 0.15])); cam.pos = e;
      const cy = Math.cos(cam.lookYaw), sy = Math.sin(cam.lookYaw), cp = Math.cos(cam.lookPitch), sp = Math.sin(cam.lookPitch);
      cam.look = V.add(e, BRR.mv(Rm, [sy * cp, (mode === 'capo' ? (opt.cabin !== false && (car.def.interior || car.def.openCab) ? (car.def.name === 'F1' ? -0.14 : car.def.openCab ? -0.3 : -0.1) : -0.05) : 0.02) + sp, -cy * cp])); cam.up = BRR.mv(Rm, [0, 1, 0]); return;
    }
    if (mode === 'cenital') {   // vista desde muy arriba, casi vertical, como los juegos de coches en miniatura (Micro Machines): mira un poco por delante del coche
      const v = car.v, ahead = V.add(car.p, [v[0] * 0.45, 0, v[2] * 0.45]), tgt = [ahead[0], car.p[1], ahead[2]];
      cam.mm = cam.mm && cam.posInit ? V.add(cam.mm, V.mul(V.sub(tgt, cam.mm), 1 - Math.exp(-dt * 3.5))) : tgt; cam.posInit = true;
      cam.pos = [cam.mm[0], cam.mm[1] + 46, cam.mm[2] + 11]; cam.look = cam.mm; cam.up = [0, 1, 0]; return; }
    if (mode === 'tv' && lvl.fixcams && lvl.fixcams.length) {   // cámaras de televisión del original: la más cercana que ve el coche
      const dd = q => Math.hypot(q[0] - car.p[0], q[2] - car.p[2]), cur = cam.tv;
      const best = lvl.fixcams.slice().sort((a, b) => dd(a) - dd(b))[0];
      if (!cur || dd(cur) > 140 || (best !== cur && dd(best) < dd(cur) * 0.6)) cam.tv = best;
      cam.pos = cam.tv; const tgt = V.add(car.p, [0, 1, 0]); cam.look = cam.look && cam.tvLast === cam.tv ? V.add(cam.look, V.mul(V.sub(tgt, cam.look), 1 - Math.exp(-dt * 8))) : tgt; cam.tvLast = cam.tv; cam.up = [0, 1, 0]; return;
    }
    let target = Math.atan2(-fwd[0], -fwd[2]);
    if (car.driftMode && car.driftN) { const vh = Math.hypot(car.v[0], car.v[2]); let q = Math.atan2(-car.v[0], -car.v[2]) - target; while (q > Math.PI) q -= 2 * Math.PI; while (q < -Math.PI) q += 2 * Math.PI; if (vh > 4 && Math.abs(q) < 1.4) target += q * 0.5 * Math.min(1, (vh - 4) / 6); }   // drift: la cámara mira a medio camino entre el morro y hacia donde va el coche (se ve la salida de la curva)
    const cs = Math.max(0.62, Math.min(1.5, car.def.box.h[2] * 2 / 4.8)), [dist, hgt] = (mode === 'lejos' ? [12, 4.2] : mode === 'alta' ? [12, 6.5] : [8, 2.8]).map(x => x * cs);   // distancia según el tamaño del vehículo
    if (!cam.init) { cam.yaw = target; cam.init = true; }
    let d = target - cam.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    cam.yaw += d * (1 - Math.exp(-dt * 5));
    const oy = cam.yaw - cam.lookYaw, pc = Math.cos(cam.lookPitch), ps = Math.sin(cam.lookPitch);
    const back = [Math.sin(oy), 0, Math.cos(oy)];
    let want = V.add(car.p, [back[0] * dist * pc, hgt + dist * Math.max(-0.2, ps) * 0.9, back[2] * dist * pc]);
    const g = lvl.terrain(want[0], want[2]); if (want[1] < g + 0.8) want[1] = g + 0.8;
    { const from = V.add(car.p, [0, 1.4, 0]), dv = V.sub(want, from), L = V.len(dv);
      if (L > 0.5) { const hh = BRR.raycast(lvl, from, V.mul(dv, 1 / L), L); if (hh && hh.surf === 1) want = V.madd(from, dv, Math.max(0.15, (hh.t - 0.6) / L)); } }
    if (!cam.posInit) { cam.pos = want; cam.posInit = true; }
    const a = 1 - Math.exp(-dt * (Math.abs(cam.lookYaw) > 0.05 ? 20 : 12)); cam.pos = V.add(cam.pos, V.mul(V.sub(want, cam.pos), a));
    cam.look = mode === 'alta' ? V.add(car.p, [fwd[0] * 6, 0.5 * cs, fwd[2] * 6]) : V.add(car.p, [0, 1.2 * cs, 0]); cam.up = [0, 1, 0];
  }
  const EYE_Z = { QUAD: 0.45, DIRTBIKE: 0.4, KART: 0.3, F1: -0.1, SNOWBIKE: 0, JETSKI: 0, MOWER: 0 };
  // primera persona de motos, karts y cortacésped: los ojos se ponen respecto al sitio real de su manillar o volante (alto, fondo), para que el nuevo quede encima de la moto y no flotando
  const EYE = { AVISPA: [0.59, 0.37], DIRTBIKE: [0.69, 0.32], QUAD: [0.61, 0.35], SNOWBIKE: [0.78, 0.68], JETSKI: [0.99, 0.32], HOVERBIKE: [1.0, 0.55], KART: [0.08, 0.28], MOWER: [1.4, 0.83] };
  const eyeOf = d => EYE[d.name] && d.openCab ? (d.esc || (q => q))([0, EYE[d.name][0] - 0.25, EYE[d.name][1]]) : d.openCab && d.headPos ? [d.headPos[0], d.headPos[1] + 0.02, d.headPos[2] + (EYE_Z[d.name] ?? 0.1)] : d.head;   // sitio de los ojos (en karts, fórmulas y motos, donde va el casco)
  function camShare() { BRR.aiCams = humans.map(h => { const f = V.sub(h.cam.look, h.cam.pos), L = V.len(f) || 1; return { p: h.cam.pos, f: V.mul(f, 1 / L) }; }); }
  const mm3 = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  // interior original (cámara de cabina): el salpicadero y el volante, colocados en la cabeza del piloto
  window.BRR_INTK = window.BRR_INTK || [1, 0, 0, 0];   // escala y desplazamiento del interior (ajustado a ojo)
  // agujas del velocímetro y del cuentarrevoluciones: se pintan en la hoja del salpicadero (20 veces por segundo)
  function dialsFrame(c, I) {
    const S0 = I.src; if (!S0 || !S0.dashBase || !S0.dials || !S0.dials.some(d => d.kind !== 'pill')) return; const now = performance.now(); if (now - (I.dT || 0) < 50) return; I.dT = now;
    const bt = I.body.find(b => b.key === 'tex:' + S0.dash); if (!bt || !bt.tex) return;
    const W = 256, H = S0.dashBase.length / 1024, buf = I.buf || (I.buf = new Uint8Array(S0.dashBase.length)); buf.set(S0.dashBase); const pal = S0.pal;
    const px = (x, y, rgb) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const k = (y * W + x) * 4; buf[k] = rgb[0]; buf[k + 1] = rgb[1]; buf[k + 2] = rgb[2]; buf[k + 3] = 255; };
    for (const d of S0.dials) { if (d.kind === 'pill') continue;
      // la esfera de la izquierda es el cuentarrevoluciones y la de la derecha el velocímetro (como se ven dibujadas)
      const fr = d.kind === 'speed' ? c.rpm() / 255 : Math.abs(c.speed()) / (BRR.SPEED_K || 1) / 45000, a = d.a0 + d.ar * Math.max(0, Math.min(1.02, fr)), sx = Math.sin(a), sy = -Math.cos(a);
      for (let r = d.r0; r <= d.r1; r += 0.5) { const x = d.cx + sx * r, y = d.cy + sy * r; px(x + sy * 0.8, y - sx * 0.8, [70, 10, 6]); px(x - sy * 0.8, y + sx * 0.8, [70, 10, 6]); px(x, y, [255, 70, 40]); } }
    const gl = R.gl; gl.bindTexture(gl.TEXTURE_2D, bt.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); gl.generateMipmap(gl.TEXTURE_2D);
  }
  let cabVP = null;   // proyección de la cabina y la del mundo (se ponen en cada vista)
  function drawInterior(c, I, Rm = c.R, P0 = c.p) {   // (P0: sitio del vehículo ya inclinado, en las motos)
    const hd = eyeOf(c.def), [k, ox, oy, oz] = window.BRR_INTK, e = V.add(P0, BRR.mv(Rm, [hd[0] + ox, hd[1] + 0.25 + oy, hd[2] + oz])), Ks = Rm.map(r => r.map(x => x * k));
    const cab = (z0, z1, d, W) => R.cabin(cabVP[0], z0, z1, () => R.drawGlow(d, W, 10));
    dialsFrame(c, I); dispFrame(c, I); cab(0.004, 0.008, I.body, BRR.M4.fromRT(Ks, e));
    const rX = t => { const a = Math.cos(t), b = Math.sin(t); return [[1, 0, 0], [0, a, -b], [0, b, a]]; }, St = I.steer, SP = St && V.add(e, BRR.mv(Rm, St.pos.map(x => x * k))); let SM = null;
    if (St) { const a = St.bar ? -c.steerAng * St.bar * 1.5 : -c.steerAng * (St.gain || 2.5), ca = Math.cos(a), sa = Math.sin(a); SM = mm3(Rm, mm3(rX(St.tilt), St.bar ? [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]] : [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]])); }   // manillar: gira sobre la tija; volante: sobre su eje
    if (St) cab(I.front ? 0.0006 : I.needles ? 0.002 : 0, I.front ? 0.0022 : 0.004, St.draw, BRR.M4.fromRT(SM.map(r => r.map(x => x * k)), SP));   // el volante, siempre delante del salpicadero (el original lo pintaba el último)
    if (I.front) cab(0.0023, 0.0036, I.front, BRR.M4.fromRT(Ks, e));   // palancas, brazos y retrovisor: delante de la malla original
    if (I.needles) for (const N of I.needles) { const fr = Math.max(0, Math.min(1.03, N.kind === 'rpm' || N.kind === 'rpm0' ? c.rpm() / 255 : N.kind === 'speed0' ? Math.abs(c.speed()) / (BRR.SPEED_K || 1) / 45000 : Math.abs(c.speed()) * 3.6 / N.max)); N.v = N.v == null ? fr : N.v + (fr - N.v) * 0.25;   // agujas de verdad
      const on = N.on === 'steer' && SM, B = on ? SM : Rm, a = N.a0 + N.ar * N.v, ca = Math.cos(a), sa = Math.sin(a), Z = [[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]], T0 = N.basis && [0, 1, 2].map(r => [0, 1, 2].map(q => N.basis[q][r])), M = mm3(B, T0 ? mm3(T0, Z) : N.tilt ? mm3(rX(-N.tilt), Z) : Z).map(r => r.map(x => x * k)), P = V.add(on ? SP : e, BRR.mv(B, N.pos.map(x => x * k))); if (on) cab(0.0018, 0.0036, N.draw, BRR.M4.fromRT(M, P)); else cab(I.front && !N.basis ? 0.00228 : I.front ? 0.0036 : 0.003, I.front && !N.basis ? 0.00355 : 0.0045, N.draw, BRR.M4.fromRT(M, P)); }
    R.gl.uniformMatrix4fv(R.U.VP, false, cabVP[1]);
  }
  // modo drift: el coche se DIBUJA más de lado de lo que va (solo se ve: la conducción, los choques y los puntos usan el ángulo de verdad). Ruedas, sombra, humo, marcas y luces van con el dibujo
  const VIS_K = 0.6, VIS_MAX = 1.22;
  // lo que se ve: el ángulo del coche respecto a su marcha va con un muelle amortiguado, sin latigazos al cruzarse ni al cambiar de lado (la conducción no se entera)
  function visAng(c) { const e = visAng0(c); if (!c || !driftMode || c.driftMode && !c.driftN) return e; const M = c.R, vf = -(c.v[0] * M[0][2] + c.v[1] * M[1][2] + c.v[2] * M[2][2]), vs = c.v[0] * M[0][0] + c.v[1] * M[1][0] + c.v[2] * M[2][0], sp = Math.hypot(vf, vs), b = Math.atan2(vs, vf), t = performance.now() / 1000, use = c.grounded !== 0 && Math.abs(b) < 1.5 ? Math.max(0, Math.min(1, (sp - 3) / 5)) : 0;
    if (c._vT === undefined || !use) { c._vT = t; c._vA = use ? b + e : Math.abs(b) < 1.5 ? b : 0; c._vW = 0; return 0; }
    let d = Math.min(0.25, t - c._vT); if (d > 0) { c._vT = t; for (; d > 0; d -= 0.01) { const h = Math.min(0.01, d); c._vW += ((b + e - c._vA) * 17 - c._vW * 7.6) * h; c._vA += c._vW * h; } }
    const x = Math.max(-1, Math.min(1, c._vA - b)) * use; return Math.abs(x) < 0.002 && Math.abs(c._vA) < 0.05 ? 0 : x || 0.0001; }
  function visAng0(c) { if (!driftMode || !c || c.driftMode && !c.driftN || c.grounded === 0) return 0; const M = c.R, vf = -(c.v[0] * M[0][2] + c.v[1] * M[1][2] + c.v[2] * M[2][2]), vs = c.v[0] * M[0][0] + c.v[1] * M[1][0] + c.v[2] * M[2][0], sp = Math.hypot(vf, vs); if (sp < 3 || vf < 0) return 0;
    const b = Math.atan2(vs, vf), ab = Math.abs(b), k = Math.max(0, Math.min(1, (ab - 0.06) / 0.14)) * Math.min(1, (sp - 3) / 5); return Math.sign(b) * Math.max(0, Math.min(ab * VIS_K, VIS_MAX - ab)) * k; }
  function visR(c) { const e = visAng(c); if (!e) return c.R; const ca = Math.cos(e), sa = Math.sin(e); return mm3(c.R, [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]); }
  BRR.visR = visR;
  function drawCar(c, body, hide, dd = carDraw) {
    let Rm = hide ? c.R : visR(c); if (c.out) return; const vA = hide ? 0 : visAng(c), M0 = c.R, vB = vA ? vA + Math.atan2(c.v[0] * M0[0][0] + c.v[1] * M0[1][0] + c.v[2] * M0[2][0], -(c.v[0] * M0[0][2] + c.v[1] * M0[1][2] + c.v[2] * M0[2][2])) : 0, stV = vA ? c.steerAng * 0.3 + Math.max(-0.66, Math.min(0.66, vB)) * Math.min(1, Math.abs(vB) * 3) : c.steerAng;   /* stV: de lado, las ruedas de delante miran hacia donde va el coche (contravolante) */
    // escúter: se inclina hacia dentro en las curvas (gira la carrocería y el piloto sobre el suelo, alrededor del eje de la marcha)
    let leanP = null;
    if (c.def.lean) { const sp = Math.hypot(c.v[0], c.v[2]), tgt = Math.max(-0.42, Math.min(0.42, -(c.steerAng || 0) * Math.min(1, sp / 9) * (window.BRR_LEANK || 1.4) * (c.def.leanK || 1)));
      c.leanA = (c.leanA || 0) + (tgt - (c.leanA || 0)) * 0.12; const a = c.leanA, ca = Math.cos(a), sa = Math.sin(a), g0 = c.def.groundY || 0, g = hide === 'capo' ? g0 + (eyeOf(c.def)[1] + 0.25 - g0) * 0.65 : g0;   // (desde dentro gira más arriba, para que el manillar no se vaya de delante)
      Rm = mm3(Rm, [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]); leanP = V.add(c.p, V.sub(BRR.mv(c.R, [0, g, 0]), BRR.mv(Rm, [0, g, 0]))); }
    const cp = leanP || c.p;
    if (hide) { const I = hide === 'capo' && opt.cabin !== false ? cabOf(c) : null; if (I) drawInterior(c, I, Rm, cp); /* en las motos, el manillar y los brazos se inclinan con la moto, en una pieza; la cámara no se mueve */ if (hide !== 'capo' || !c.def.openCab) return; if (I && I.fp) body = I.fp; }
    const GA = c.gar || null, low = GA && GA.low > 0 ? Math.min(0.1, GA.low / 100) : 0, pb = low ? V.add(cp, BRR.mv(Rm, [0, -low, 0])) : cp, fin = (GA && GA.finish) || 'normal', camb = GA && GA.camber > 0 ? Math.min(12, GA.camber) * Math.PI / 180 : 0;   // garaje: coche rebajado, acabado de la pintura y caída de las ruedas
    if (R.drawCarBody) R.drawCarBody(body, BRR.M4.fromRT(Rm, pb), opt.gloss !== 'no' && R.mode && fin !== 'mate' ? (fin === 'metal' ? 1.9 : fin === 'perla' ? 2.7 : 1) : 0); else R.draw(body, BRR.M4.fromRT(Rm, pb));   // reflejos en la carrocería
    if (c.headDraw && c.def.headPos && !hide) { const hy = c.def.headYaw || 0, rk = c.def.riderK || 1, HR0 = hy ? mm3(Rm, [[Math.cos(hy), 0, Math.sin(hy)], [0, 1, 0], [-Math.sin(hy), 0, Math.cos(hy)]]) : Rm, HR = rk !== 1 ? HR0.map(r => r.map(v => v * rk)) : HR0;   /* riderK: piloto más grande (motos de cross) */   /* (lancha neumática: sentado de lado, junto al motor) */
      R.draw(c.headDraw, BRR.M4.fromRT(HR, V.add(cp, BRR.mv(Rm, c.def.headPos)))); }   // el piloto
    if (dd.brake && c.brakeLight) { R.drawGlow(dd.brake, BRR.M4.fromRT(Rm, pb), 1.7);   // luces de freno, con halo de luz
      if (fx && c.def.brakeSpots) for (const q of c.def.brakeSpots) { const p = V.add(cp, BRR.mv(Rm, [q[0], q[1], q[2] + 0.05])); fx.glow(p, [1, 0.12, 0.08, 0.55], 0.45); fx.glow(p, [1, 0.55, 0.45, 0.6], 0.16); } }
    for (const d of dd.deco) {   // hélices, rotores, timones y orugas
      const a = d.spin ? (c.decoA || 0) * d.spin * (0.4 + Math.min(1, Math.abs(c.speed()) / 20 + (c.K.fly ? 1 : 0))) : 0, ca = Math.cos(a), sa = Math.sin(a);
      R.draw(d.draw, BRR.M4.fromRT(mm3(Rm, mm3(d.R, [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]])), V.add(cp, BRR.mv(Rm, d.p))));
    }
    c.W.forEach((w, i) => {
      const wd = dd.wheels[i]; if (!wd) return;
      const cc = [w.dx != null ? w.dx : w.c[0], w.dy != null ? w.dy : w.dk1 ? w.dy0 + (w.c[1] + 0.3 - w.len - w.dy0) * w.dk1 : w.c[1] + 0.3 - w.len, w.dz != null ? w.dz : w.c[2]];   /* (dx: motos, la rueda se dibuja en el centro) */
      const sa = -stV * (w.steerK != null ? w.steerK : w.steer ? 1 : 0) * (c.def.steerVis || 1), cs = Math.cos(sa), sn = Math.sin(sa), cx = Math.cos(w.spin * (w.dk || 1)), sx = Math.sin(w.spin * (w.dk || 1));
      const WK = c.def.wheelK || 1, Ry = [[cs * WK, 0, sn * WK], [0, WK, 0], [-sn * WK, 0, cs * WK]], Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];   // (wheelK: ruedas dibujadas más grandes en los coches que lo piden)
      if (camb) { const a = Math.sign(w.c[0]) * camb, ca = Math.cos(a), sa2 = Math.sin(a); R.draw(wd, BRR.M4.fromRT(mm3(Rm, mm3(Ry, mm3([[ca, -sa2, 0], [sa2, ca, 0], [0, 0, 1]], Rx))), V.add(cp, BRR.mv(Rm, cc)))); return; }
      R.draw(wd, BRR.M4.fromRT(mm3(Rm, mm3(Ry, Rx)), V.add(cp, BRR.mv(Rm, cc))));
    });
  }
  // primeros segundos tras la salida: choques suaves entre coches
  const softStart = () => { const r0 = humans[0] && humans[0].race; return !!r0 && r0.phase === 'race' && r0.t < 4.5; };
  const camDist = p => Math.min(...humans.map(h => Math.hypot(p[0] - h.cam.pos[0], p[2] - h.cam.pos[2])));
  // bocinas: el jugador con H / L3 / R3; la máquina pita si la golpeas, al caer de un salto grande o si vuelca
  let hornPrev = null;
  const RIVAL_HORNS = ['normal', 'aguda', 'grave', 'payaso', 'claxon', 'camion', 'boing'];
  const humanHorn = h => h.hornType ? h.hornType : h.i === 0 ? (opt.horn || 'normal') : ['aguda', 'grave', 'payaso', 'claxon', 'trombon', 'camion', 'boing', 'laser'][h.i % 8];
  function hornFrame(dt) {
    if (!audio || !audio.ctx || state !== 'race') { for (const h of humans) if (h.horn) { h.horn.stop(); h.horn = null; } return; }
    for (const h of humans) { const on = !!(h.inp && h.inp.horn), was = !!h.hornWas; h.hornWas = on; if (on === was) continue;
      const type = humanHorn(h), info = BRR.hornInfo(type), vol = humans.length > 1 ? 0.6 : 0.8;
      if (on) { if (h.horn) (h.horn.cut || h.horn.stop).call(h.horn); h.horn = BRR.playHorn(audio, type, 1, vol); if (h.i === 0) achCount('horns', 50, 'bocinazos'); }
      else if (h.horn && info.hold) { h.horn.stop(); h.horn = null; }
      if (netRace && h.i === 0) BRR_net.game({ k: 'hn', t: type === 'propia' ? 'normal' : type, on: on ? 1 : 0 });
      if (on) for (const r of rivals) if (!r.remote && V.len(V.sub(r.car.p, h.car.p)) < 25) r.honked = performance.now() / 1000;   // les has pitado: a veces contestan
    }
    const now = performance.now() / 1000;
    for (const r of rivals) { const c = r.car; if (r.remote) continue;
      if ((r.hornCd || 0) > now) continue;
      let why = null;
      if (c.bumpT && now - c.bumpT < 0.35 && c.bumpBy) { why = c.bumpBy.isPlayer || Math.random() < 0.5 ? 'golpe' : null; c.bumpT = 0; }
      // más motivos para pitar: al salir, al adelantar, cuando alguien lento le tapa y al cruzar la meta
      const rk = order.findIndex(o => o.car === c);
      if (!why && r.race.phase === 'race' && r.race.t < 2.5 && !r.hornStart) { r.hornStart = true; if (Math.random() < 0.35) why = 'salida'; }
      if (!why && r.rankWas != null && rk >= 0 && rk < r.rankWas) { const ov = order[rk + 1]; if (ov && V.len(V.sub(ov.car.p, c.p)) < 18 && Math.random() < 0.45) why = 'adelanta'; }
      if (rk >= 0) r.rankWas = rk;
      if (!why && rk > 0) { const a = order[rk - 1].car, d2 = V.sub(a.p, c.p), dl = V.len(d2); if (dl < 9 && V.dot(d2, c.forward()) > dl * 0.8 && Math.abs(a.speed()) < Math.abs(c.speed()) + 1) { r.blockT = (r.blockT || 0) + dt; if (r.blockT > 1.2) { why = 'tapon'; r.blockT = 0; } } else r.blockT = 0; }
      if (!why && r.race.finishT != null && !r.hornFin) { r.hornFin = true; if (Math.random() < 0.6) why = 'meta'; }
      if ((c.landed || 0) > 7) { why = why || 'salto'; c.landed = 0; }
      if (c.R[1][1] < 0.25) { r.flipT = (r.flipT || 0) + dt; if (r.flipT > 0.6) why = 'vuelco'; } else r.flipT = 0;
      if (r.honked && now - r.honked < 0.6 && now - r.honked > 0.3) { why = why || 'respuesta'; r.honked = 0; }
      if (!why || Math.random() > (why === 'golpe' ? 0.7 : 0.5)) { if (why) r.hornCd = now + 1.5; continue; }
      const d = camDist(c.p); if (d > 110) continue;
      const type = r.hornType || (r.hornType = RIVAL_HORNS[(c.team || 1) % RIVAL_HORNS.length]), hold = BRR.hornInfo(type).hold;
      const p = 0.9 + ((c.team || 1) % 3) * 0.06, v = 0.6 * (audio.spatial ? 1 : (1 - d / 110));
      if (why === 'vuelco' && Math.random() < 0.4) audio.horn(1, v, null, 'trombon', c.p);
      else if (!hold) audio.horn(p, v, null, type, c.p);
      else if (why === 'vuelco' || why === 'golpe') { audio.horn(p, v, 0.18, type, c.p); setTimeout(() => audio.horn(p, v, 0.18, type, c.p), 260); if (why === 'vuelco') setTimeout(() => audio.horn(p, v, 0.45, type, c.p), 520); }
      else audio.horn(p, v, 0.35, type, c.p);
      r.hornCd = now + 1.5 + Math.random() * 2.5;
    }
  }
  function nitroFx(c) {
    if (!audio || !audio.ctx) return;
    c.boostT = 0.6;   // llamarada grande y halo al encenderlo
    const d = c.isPlayer ? 0 : camDist(c.p); if (d > 140) return; const k = c.isPlayer ? 1 : Math.max(0.25, 1 - d / 140);
    audio.play('GEN/TUR.WAV', { vol: c.isPlayer ? 0.9 : 0.85 * k, pos: c.isPlayer ? null : c.p }); audio.boost(c.isPlayer ? 0.7 : 0.75 * k, c.isPlayer ? null : c.p.slice());
  }
  function propSound(hit) {
    if (hit.car && hit.car.isPlayer && hit.car.human === 0 && state === 'race') { achCount('props', 100, 'destrozos'); if (BRR.isCritter(hit.o)) achCount('sheep', 10, 'ovejas'); }
    if (!audio || !audio.ctx) return;
    const d = camDist(hit.o.pos); if (d > 120) return;
    const f = /CONE/.test(hit.o.name) ? 'GEN/CONE.WAV' : hit.o.cls === 4 || BRR.isCritter(hit.o) ? 'GEN/SPLAT.WAV' : 'GEN/SIGN.WAV';
    audio.play(f, { vol: Math.min(1, hit.speed / 15) * Math.max(0.15, 1 - d / 120), pos: hit.o.pos });
  }
  // ---------- posiciones ----------
  let order = [], leader = null, leaderT = 0;
  // comentarista: voces del CD por nombre (se prueban varios); si no hay una concreta, a veces un comentario general
  function say(prefs, chance = 1, general = true) {
    if (!audio || !snd.pickVoice || Math.random() > chance) return; const now = performance.now() / 1000; if (now < (snd.sayT || 0)) return;
    let v = null; for (const p of prefs) if ((v = pickV(p))) break; if (!v && general && Math.random() < 0.4) v = pickV('GENRAL');
    if (v) { audio.voice(v); snd.sayT = now + 6; snd.nextGeneral = Math.max(snd.nextGeneral || 0, 12); }
  }
  function updatePositions(dt) {
    const all = [...humans.map(h => ({ car: h.car, race: h.race, h })), ...rivals];
    order = all.map(o => ({ o, s: o.car.out ? -1e7 + o.car.outN : o.car.zombie ? -1e6 + o.car.zN : o.car.cop && crazy ? -5e5 : o.race.finishT != null ? 1e6 - o.race.finishT : crazy && crazy.mode === 'derby' ? (o.car.dbK || 0) * 100 - (o.car.dmg || 0) * 0.01 : o.remote && o.sc != null ? o.sc : o.race.score() })).sort((a, b) => b.s - a.s).map(x => x.o);
    for (const h of humans) { const pos = order.findIndex(o => o.h === h) + 1; const alive = order.filter(o => !o.car.out).length; h.q('h_pos').textContent = order.length > 1 ? (h.car.out ? `${pos}/${order.length}` : `${pos}/${alive}`) : '–';   // eliminación: el total baja con los eliminados
      if (!h.done) { if (race.phase === 'race' && race.t > 5 && h.pos && order.length > 1 && humans.length === 1) { if (pos < h.pos) say(['OVERTAK', 'OVERTK', 'PASS', 'OVER'], 0.55); else if (pos > h.pos) say(['PASSED', 'BEHIND', 'LOSE'], 0.25, false); } h.pos = pos; } }
    const lt = order[0].car.team; leaderT += dt;
    if (race.phase === 'race' && race.t > 6 && lt !== leader && leaderT > 4 && order.length > 1 && snd.pickVoice) {
      leaderT = 0; const v = pickV(TEAM[lt].v); if (v && audio) audio.voice(v);
    }
    if (race.phase === 'race') leader = lt;
  }

  // ---------- modos locos: eliminación por tiempo · eliminación por controles · bomba ----------
  // el que se elimina desaparece (sin física, sin choques, sin dibujo); gana el último que queda
  let crazy = null, crazyId = 0, crazyPick = 'normal';   // crazyPick: solo lo pone «Correr» del menú moderno
  const BOMB_T = 60, ZOMBIE_T = 300, COPS_T = 300;
  const CRAZY_NAME = { drift: 'Drift', gp: 'Grand Prix', f1: 'Fórmula 1', elim_cp: 'Eliminación', bomba: 'Bomba caliente', zombie: 'Infección zombi', polis: 'Polis y cacos', kart: 'Modo kart', kartgp: 'Karting', kanjo: 'Kanjo Loop', mx: 'Motocross', derby: 'Destruction Derby' };
  const crazyR = () => crazy && crazy.mode !== 'kart';   // modos con eliminados/ganadores propios (el kart es una carrera normal)
  const crazyNoLaps = () => crazyJump() || !!(crazy && crazy.mode === 'derby') || !!(lvl && lvl.derby);   // sin vueltas ni controles
  const crazyJump = () => crazy && (crazy.mode === 'bomba' || crazy.mode === 'zombie' || crazy.mode === 'polis' || crazy.mode === 'derby');   // (en el derbi también)   // modos sin vueltas: se puede saltar
  function crazyInit() {
    const mode = ttMode || tourMode || rpLoad ? 'normal' : netRace ? (netRace.crazy || 'normal') : !freeMode ? crazyPick : 'normal';
    for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { c.out = !!c.spec; c.outN = 0; c.vmul = 1; c.bombLeft = BOMB_T; c.cop = false; c.robber = false; }
    if (!(netRace && netRace.role === 'spec')) $('specbar').hidden = true; if (lvl.derby) derbySpawn();   /* Destruction Derby: cada uno en su sitio de la arena */
    crazyId++; crazy = null; kart = null; driftMode = mode === 'drift'; for (const h of humans) { h.car.driftMode = driftMode; driftGear(h.car); h.drift = null; }
    for (const h of humans) { h.car.driftN = driftMode && !/^[AB]$/.test(opt.drPhys || ''); h.car.driftB = driftMode && opt.drPhys === 'B'; }   // física del drift: la nueva, o las antiguas A y B
    gpMode = mode === 'gp' || mode === 'f1' || isGPLevel(curLevelId) || isKanjoLevel(curLevelId); const kartReal = mode === 'kartgp' || isKartLevel(curLevelId); for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { c.gpMode = gpMode; c._top = 0; if (gpMode) c.nitros = 0; c.kartMode = kartReal && c.def.name === 'KART'; if (kartReal) c.nitros = 0; if (c.kartMode) c.vmul = 0.82; }   // karting: punta de ~85 km/h, igual para todos   // karting: punta de ~85 km/h (el «crazy kart» va como siempre)   // karting: física propia del kart (en el modo «crazy kart» se conduce como siempre)   // GP: sin nitros (es el «gran turismo» de Big Red Racing)   // Grand Prix: todos más rápidos (también la IA) driftNet = driftMode && netRace ? { sc: new Map(), t: 0, sendT: 0, over: false } : null;
    if (driftMode || gpMode || mode === 'kartgp' || !CRAZY_NAME[mode] || humans.length + rivals.length < 2) return;
    if (mode === 'derby' && !(lvl && lvl.derby)) return;   // derby sin arena (p. ej. un mapa que no es de derby): carrera normal en vez de fallar
    // eliminación por controles según el tamaño del circuito: pequeño → cada vuelta; mediano → cada media vuelta; grande → cada ~1 km de controles
    const rc = humans[0].race, G = rc.maxNum + 1, L = rc.total;
    // controles juntos (mapa pequeño) → cada 2 controles; separados (mapa largo) → cada control; y que con muchos coches no pase de unas 2 vueltas
    const nCars = humans.length + rivals.length, spacing = L / Math.max(1, G); let step = spacing < 380 ? 2 : 1; step = Math.max(1, Math.min(step, Math.floor(2 * G / Math.max(1, nCars - 1))));
    crazy = { mode, id: crazyId, n: 0, cpStep: step, cpNext: step, bomb: null, bombT0: 3, over: false, zT0: 3, zLeft: ZOMBIE_T, zN: 0, copsLeft: COPS_T, dbLeft: netRace ? (netRace.dbTime || 300) : (opt.dbTime || 300) };
    crazy.net = netRace ? (netRace.role === 'host' ? 'host' : 'client') : null; crazy.sendT = 0; crazy.hitT = new Map();
    if (mode === 'polis' && crazy.net !== 'client') copsSetup();
    if ((mode === 'zombie' || mode === 'bomba') && humans[0]) { const L0 = [...humans.map(h => ({ car: h.car, race: h.race, h })), ...(crazy.net === 'client' ? [] : rivals.filter(r => !r.remote))]; roamSpawns(L0, null, mode === 'bomba' ? 15 : 40, mode === 'bomba' ? 140 : 320); }
    if (mode === 'kart') kartInit();
    for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { c.zombie = false; if (c.drawN) { const o = humans.find(h => h.car === c) || rivals.find(r => r.car === c); if (o) o.draw = c.drawN; c.drawN = null; } }
  }
  const crazyWho = o => o.h ? (humans.length > 1 ? NAMES[o.h.i] : 'Tú') : (o.name && !o.isAI ? o.name : o.car.teamName || ('Equipo ' + TEAM[o.car.team].n));
  function crazyBoom(c) {
    const p = V.add(c.p, [0, 0.6, 0]); fx.sparks(p, 50);
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283; fx.puff(p, [Math.cos(a) * 5, 2 + Math.random() * 4, Math.sin(a) * 5], [1, 0.4 + Math.random() * 0.35, 0.1, 0.85], 0.7, 1.1, 3.5, 1, 0.5); }
    for (let i = 0; i < 10; i++) fx.puff(p, [(Math.random() - .5) * 3, 2.5, (Math.random() - .5) * 3], [0.12, 0.12, 0.12, 0.6], 0.8, 2.5, 4, 1, 0.5);
    if (audio && audio.ctx) audio.play('GEN/EXPLODE.WAV', { vol: c.isPlayer ? 1 : Math.max(0.25, 1 - camDist(c.p) / 160), pos: c.isPlayer ? null : c.p });
  }
  function eliminate(o, quiet, msg) {
    const c = o.car; if (c.out) return; crazy.n++; c.out = true; c.outN = crazy.n; crazyBoom(c); c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.nitroT = 0; if (quiet) return;
    const who = crazyWho(o);
    for (const x of humans) if (!x.car.out || x === o.h) flash(x, x === o.h ? (msg || '¡ELIMINADO!') : who + (msg ? ' · ¡pillado!' : ' · ¡eliminado!'), 2.5, x === o.h ? 'big warn' : 'warn');
    if (o.h) { o.h.done = true; if (humans.length > 1) { o.h.q('done').textContent = 'Eliminado'; o.h.q('done').hidden = false; } }
    if (!crazy.net && humans.every(x => x.car.out) && !crazy.over) { crazy.over = true; const id = crazy.id; setTimeout(() => { if (crazy && crazy.id === id) showResults(); }, 3000); }
  }
  function crazyEnd(win, loser, team) {
    if (crazy.over && !loser) return; crazy.over = true; crazy.bomb = null; crazy.team = team; crazy.win = win || null; if (loser) crazy.loser = loser; const id = crazy.id;
    if (crazy.net === 'host') { crazy.sendT = 0; crazyNetSend(0); }
    for (const x of humans) { x.done = true; flash(x, team ? ((team === 'cops') === x.car.cop ? (team === 'cops' ? '¡Ganan los polis!' : '¡Ganan los cacos!') + ' · ¡HAS GANADO!' : (team === 'cops' ? '¡Ganan los polis!' : '¡Ganan los cacos!') + ' · has perdido') : loser ? (loser.h === x ? '¡BUM! Te ha explotado la bomba: pierdes' : '¡BUM! ' + crazyWho(loser) + ' pierde · ¡te has librado!') : win && win.h === x ? '¡ÚLTIMO SUPERVIVIENTE!' : win ? '¡Gana ' + crazyWho(win) + '!' : crazy.mode === 'zombie' ? '¡Tiempo! Ganan los que no son zombis' : 'Fin', 3, 'big'); }
    if (audio) { const v = pickV('FINISH') || pickV('GAMEOVER'); if (v) audio.voice(v, true); }
    if (humans.length === 1 && ((win && win.h === humans[0]) || (team && (team === 'cops') === humans[0].car.cop))) achUnlock('victoria');
    { const me = humans[0] && humans[0].car; if (me) { const won = (win && win.h === humans[0]) || (!win && !team && !me.out && !me.zombie);
      if (crazy.mode === 'elim_cp' && won) achUnlock('m_elim'); if (crazy.mode === 'derby' && won) achUnlock('db_gana'); if (crazy.mode === 'bomba' && !me.out) achUnlock('m_bomba'); if (crazy.mode === 'zombie' && !me.zombie) achUnlock('m_zombi');
      if (crazy.mode === 'polis' && team === 'cops' && me.cop) achUnlock('m_poli'); if (crazy.mode === 'polis' && team === 'robbers' && me.robber && !me.out) achUnlock('m_caco'); } }
    setTimeout(() => { if (crazy && crazy.id === id) showResults(); }, 2500);
  }
  function bombGive(car, prev) {
    crazy.bomb.car = car; crazy.bomb.cool = 1.5; const h = humans.find(x => x.car === car);
    if (h) flash(h, '¡Tienes la bomba! Choca con otro para pasarla', 2.5, 'warn');
    if (prev) { const hp = humans.find(x => x.car === prev); if (hp) flash(hp, '¡Bomba pasada!', 1.5); }
    if (audio && audio.ctx) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.8 });
  }
  // bomba caliente (sin vueltas): cada coche tiene 2 minutos de vida con la bomba encima; su reloj solo corre mientras la lleva.
  // Se pasa al chocar. Si a uno se le acaba, explota (eliminado) y la bomba pasa al más cercano. Gana el último que queda.
  // ¿se tocan? (basta un roce: distancia entre los coches menor que su tamaño)
  const touching = (a, b) => { const ha = (a.def.hitBox || a.def.box).h, hb = (b.def.hitBox || b.def.box).h, ra = Math.hypot(ha[0], ha[2]) * 0.72, rb = Math.hypot(hb[0], hb[2]) * 0.72; return V.len(V.sub(a.p, b.p)) < ra + rb + 0.3; };
  const touchOf = (c, alive, ok) => alive.find(o => o.car !== c && !o.car.out && ok(o.car) && touching(c, o.car));
  // bomba caliente (sin vueltas, libre): cada coche tiene 1 minuto con la bomba encima (su reloj solo corre mientras la lleva); se pasa con solo tocar a otro.
  // Si a uno se le acaba, explota (eliminado) y la bomba pasa al que más tiempo le quede (si empatan, a uno al azar). Gana el último vivo.
  function bombFrame(dt, alive) {
    let B = crazy.bomb;
    if (!B) { crazy.bombT0 -= dt; if (crazy.bombT0 <= 0) { crazy.bomb = { car: null, cool: 0 }; bombGive(alive[Math.random() * alive.length | 0].car); } return; }
    B.cool -= dt; const c = B.car; c.bombLeft = Math.max(0, c.bombLeft - dt); B.t = c.bombLeft;
    for (const x of alive) x.car.vmul = x.car === c ? 1 + (20 / 3.6) / Math.max(8, x.car.topSpeed) : 1;   // el que lleva la bomba corre 20 km/h más
    if (B.cool <= 0) { const t = touchOf(c, alive, () => true) || (c.hitBy && !c.hitBy.out ? { car: c.hitBy } : null); c.hitBy = null; if (t) { bombGive(t.car, c); return; } }
    if (Math.random() < dt * 40) fx.sparks(V.add(c.p, [0, 2.4, 0]), 2);   // la mecha
    if (c.bombLeft < 10 && Math.ceil(c.bombLeft) !== Math.ceil(c.bombLeft + dt) && audio && audio.ctx) audio.play('SAMPLES/BEEP3.WAV', { vol: 0.6 });
    if (c.bombLeft <= 0) { const o = alive.find(x => x.car === c); if (o) eliminate(o); const rest = alive.filter(x => x.car !== c && !x.car.out);
      if (rest.length > 1) { const mx = Math.max(...rest.map(x => x.car.bombLeft)), top = rest.filter(x => x.car.bombLeft >= mx - 0.05); bombGive(top[Math.random() * top.length | 0].car); }
      else { crazy.bomb = null; crazyEnd(rest[0]); } }
  }
  // polis y cacos (sin vueltas): la mitad son polis (salen de la salida, con sirena) y la otra mitad cacos (salen a medio circuito).
  // Un poli que choca a un caco lo elimina. Ganan los polis si pillan a todos; los cacos, si alguno aguanta 5 minutos.
  function copsSetup() {
    const all = [...humans.map(h => ({ car: h.car, race: h.race, h })), ...rivals], n = all.length, nCops = Math.max(1, Math.floor(n / 2));
    // los humanos: el J1 al azar y los demás alternando; luego se completan con la IA (los grabados, de polis: no se pueden mover de su trazada)
    const r0 = Math.random() < 0.5; humans.forEach((h, i) => { h.car.cop = (i % 2 === 0) === r0; });
    let cops = humans.filter(h => h.car.cop).length;
    const ais = rivals.slice().sort((a, b) => (b.replay ? 1 : 0) - (a.replay ? 1 : 0) || Math.random() - 0.5);
    for (const r of ais) { r.car.cop = cops < nCops || (!!r.replay && cops < n - 1); if (r.car.cop) cops++; }
    if (!all.some(o => !o.car.cop)) { const o = all.find(o => !o.replay && !o.h) || all[0]; o.car.cop = false; }
    for (const o of all) o.car.robber = !o.car.cop;
    // los cacos, a medio circuito, uno detrás de otro
    let k = 0; for (const o of all) { if (!o.car.robber) continue; o.car.sk = k; if (!o.remote) spawnRobber(o, k); k++; }
  }
  function spawnRobber(o, k) {   // los cacos salen repartidos por la zona más lejana de la salida (cada uno en un sitio)
    const P = o.race.P, sp = lvl.startPos; let fi = 0, fd = -1; P.forEach((q, i) => { const d = (q[0] - sp[0]) ** 2 + (q[2] - sp[2]) ** 2; if (d > fd) { fd = d; fi = i; } });
    roamSpawns([o], P[fi], 5 + k * 6, 170);
  }

  function crazySirens() {   // sirena de los polis: rojo y azul alternando sobre el techo (también en la cuenta atrás)
    if (!crazy || crazy.mode !== 'polis') return; const blink = (performance.now() / 250 | 0) % 2;
    for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { if (!c.cop || c.out) continue;
      const top = (c.def.box ? c.def.box.c[1] + c.def.box.h[1] : 1.2) + 0.05;
      fx.glow(V.add(c.p, BRR.mv(c.R, [-0.5, top, 0])), blink ? [1, 0.12, 0.1, 1] : [1, 0.12, 0.1, 0.2], 0.55);
      fx.glow(V.add(c.p, BRR.mv(c.R, [0.5, top, 0])), blink ? [0.15, 0.35, 1, 0.2] : [0.15, 0.35, 1, 1], 0.55); }
  }
  function copsFrame(dt, alive) {
    crazy.copsLeft -= dt;
    for (const o of alive) { const c = o.car; if (!c.cop) continue;
      const t = c.hitBy && c.hitBy.robber && !c.hitBy.out ? alive.find(x => x.car === c.hitBy) : touchOf(c, alive, x => x.robber); c.hitBy = null; if (t) eliminate(t, false, '¡Pillado!'); }
    const left = order.filter(o => !o.car.out && o.car.robber);
    if (!left.length) crazyEnd(null, null, 'cops'); else if (crazy.copsLeft <= 0) crazyEnd(null, null, 'robbers');
  }
  // infección zombi: sin vueltas (libre); un coche empieza de zombi (verde) y contagia al que toca; gana el último sin contagiar
  const zMesh = new Map();
  async function zombify(o) {
    const c = o.car; if (c.zombie) return; c.zombie = true; crazy.zN++; c.zN = crazy.zN; const id = crazy.id;
    for (let i = 0; i < 16; i++) fx.puff(V.add(c.p, [0, 1, 0]), [(Math.random() - .5) * 5, 1.5 + Math.random() * 2, (Math.random() - .5) * 5], [0.3, 0.95, 0.25, 0.7], 0.6, 1.2, 3, 1, 0.5);
    const who = crazyWho(o); for (const x of humans) flash(x, x === o.h ? '¡Te han infectado! Ahora eres zombi: contagia a los demás' : who + ' · ¡infectado!', 2.5, x === o.h ? 'big warn' : 'warn');
    if (audio && audio.ctx) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.8 });
    const k = c.def.name; let m = zMesh.get(k);
    if (!m) { try { const d = await BRR.loadVehicle(files, k, lvl, c.team, { paint: [70, 205, 60] }); m = R.upload(d.mesh); zMesh.set(k, m); } catch (e) { return; } }
    if (!crazy || crazy.id !== id || !c.zombie) return; c.drawN = o.draw; o.draw = m; if (o.h) o.h.draw = m;
  }
  function zombieFrame(dt, alive) {
    if (!crazy.zN) { crazy.zT0 -= dt; if (crazy.zT0 <= 0) zombify(alive[Math.random() * alive.length | 0]); return; }
    crazy.zLeft -= dt; const now = performance.now() / 1000;
    for (const o of alive) { const c = o.car; if (!c.zombie) continue; if (Math.random() < dt * 6) fx.puff(V.add(c.p, [0, 1.2, 0]), [0, 1.2, 0], [0.3, 0.9, 0.25, 0.4], 0.4, 1.5, 2.2, 1, 0.4);
      const t = c.hitBy && !c.hitBy.zombie && !c.hitBy.out ? alive.find(x => x.car === c.hitBy) : touchOf(c, alive, x => !x.zombie); c.hitBy = null; if (t) zombify(t); }
    const free = alive.filter(o => !o.car.zombie);
    if (free.length <= 1 || crazy.zLeft <= 0) crazyEnd(free.length === 1 ? free[0] : null);
  }
  // la IA que lleva la bomba o es zombi persigue al coche más cercano (si lo tiene a tiro)
  function crazyChase(r) {
    if (!crazy || crazy.over || !r.inp || r.car.out) return; const c = r.car;
    const hunt = crazy.mode === 'bomba' ? crazy.bomb && crazy.bomb.car === c && crazy.bomb.cool <= 0 : crazy.mode === 'zombie' ? c.zombie : crazy.mode === 'polis' && c.cop; if (!hunt) return;
    let best = null, bd = (c.cop ? 110 : 70) ** 2; for (const o of order) { const x = o.car; if (x === c || x.out || x.zombie || (c.cop && !x.robber)) continue; const d = (x.p[0] - c.p[0]) ** 2 + (x.p[2] - c.p[2]) ** 2; if (d < bd) { bd = d; best = x; } }
    if (!best) return; const fw = c.forward(), d = V.sub(V.madd(best.p, best.v, 0.4), c.p), err = Math.atan2(fw[0] * d[2] - fw[2] * d[0], fw[0] * d[0] + fw[2] * d[2]);
    r.inp.steer = Math.max(-1, Math.min(1, err * 2.5)); r.inp.throttle = 1; r.inp.brake = 0; r.inp.handbrake = Math.abs(err) > 1.4;
  }
  function crazyFrame(dt) {
    if (crazy && crazy.mode === 'kart') return;
    if (crazy && crazy.net === 'client') return crazyClientFrame(dt);
    if (crazy && crazy.mode === 'derby' && state === 'race') derbyPicks(dt);
    if (!crazy || crazy.over || state !== 'race' || humans[0].race.phase !== 'race') return;
    const alive = order.filter(o => !o.car.out);
    if (alive.length <= 1) return crazyEnd(alive[0]);
    else if (crazy.mode === 'elim_cp') {   // el último en llegar a la marca de controles queda fuera
      const behind = alive.filter(o => (o.remote ? (o.sc != null ? Math.ceil(o.sc) - 1 : 0) : o.race.passed) < crazy.cpNext);
      if (behind.length <= 1) { if (behind.length) eliminate(behind[0]); crazy.cpNext += crazy.cpStep; }
    } else if (crazy.mode === 'bomba') bombFrame(dt, alive);
    else if (crazy.mode === 'zombie') return zombieFrame(dt, alive);
    else if (crazy.mode === 'polis') return copsFrame(dt, alive);
    else if (crazy.mode === 'derby') return derbyFrame(dt, alive);
    const left = order.filter(o => !o.car.out); if (left.length <= 1 && !crazy.over && crazy.mode !== 'bomba') crazyEnd(left[0]);
  }
  // ---------- modos extra en online: el anfitrión decide (bomba, contagios, pillados, eliminaciones) y manda el estado;
  // cada jugador avisa al anfitrión de con quién ha chocado su coche
  const czId = c => c === humans[0].car ? netRace.myId : (rivals.find(r => r.car === c) || {}).id;
  const czObj = id => id === netRace.myId ? { car: humans[0].car, race: humans[0].race, h: humans[0] } : rivals.find(r => r.id === id);
  function crazyNetSend(dt) {   // anfitrión: 5 veces por segundo
    if (!crazy || crazy.net !== 'host' || crazy.mode === 'kart') return; crazy.sendT -= dt; if (crazy.sendT > 0) return; crazy.sendT = 0.2;
    const all = [humans[0].car, ...rivals.map(r => r.car)];
    BRR_net.game({ k: 'cz', cars: all.map(c => [czId(c), c.out ? 1 : 0, c.zombie ? 1 : 0, c.cop ? 1 : c.robber ? 2 : 0, c.sk ?? -1, +(c.bombLeft || 0).toFixed(1), c.dbK || 0, c.dbById || null]), b: crazy.bomb && crazy.bomb.car ? czId(crazy.bomb.car) : null,
      zl: +crazy.zLeft.toFixed(1), cl: +crazy.copsLeft.toFixed(1), dl: +crazy.dbLeft.toFixed(1), cp: crazy.cpNext, z: crazy.zN, over: crazy.over ? { w: crazy.win ? czId(crazy.win.car) : null, l: crazy.loser ? czId(crazy.loser.car) : null, t: crazy.team || null } : null });
  }
  function crazyNetHits() {   // jugador (no anfitrión): sus choques, al anfitrión
    if (!crazy || crazy.net !== 'client' || crazy.over) return; const c = humans[0].car, t = c.hitBy; if (!t) return; const id = czId(t), now = performance.now();
    if (!id || now - (crazy.hitT.get(id) || 0) < 300) return; crazy.hitT.set(id, now); BRR_net.game({ k: 'czh', by: id });
  }
  function crazyNetMsg(from, d) {
    if (!crazy || !netRace) return;
    if (d.k === 'czh' && crazy.net === 'host') { const a = czObj(from), b = czObj(d.by); if (a && b && a !== b) { a.car.hitBy = b.car; b.car.hitBy = a.car; } return; }
    if (d.k !== 'cz' || crazy.net !== 'client' || !Array.isArray(d.cars)) return;
    for (const [id, out, zb, role, sk, bl, dk, by] of d.cars) { const o = czObj(id); if (!o) continue; const c = o.car; c.dbK = dk || 0;
      if (crazy.mode === 'derby') { if (out && !c.out) derbyOut(o, by ? czObj(by) : null, true); continue; }
      c.cop = role === 1; c.robber = role === 2; c.bombLeft = +bl || 0;
      if (c.robber && sk >= 0 && c.sk == null) { c.sk = sk; if (o.h) spawnRobber(o, sk); }
      if (zb && !c.zombie) zombify(o); if (out && !c.out) eliminate(o); }
    const bc = d.b != null && czObj(d.b);
    if (bc) { if (!crazy.bomb) crazy.bomb = { car: null, cool: 0 }; if (crazy.bomb.car !== bc.car) { const prev = crazy.bomb.car; bombGive(bc.car, prev); } } else if (crazy.bomb && !d.over) crazy.bomb = null;
    crazy.zLeft = d.zl ?? crazy.zLeft; crazy.copsLeft = d.cl ?? crazy.copsLeft; crazy.dbLeft = d.dl ?? crazy.dbLeft; crazy.cpNext = d.cp ?? crazy.cpNext;
    if (d.over && !crazy.over) { const w = d.over.w && czObj(d.over.w), l = d.over.l && czObj(d.over.l); crazy.loser = l || null; crazyEnd(w || null, l || null, d.over.t || null); }
  }
  function crazyClientFrame(dt) {   // jugador: solo lo que se ve (relojes y efectos) entre mensajes del anfitrión
    if (crazy.over || state !== 'race' || humans[0].race.phase !== 'race') return;
    const B = crazy.bomb; if (B && B.car) { B.car.bombLeft = Math.max(0, B.car.bombLeft - dt); B.t = B.car.bombLeft; if (Math.random() < dt * 40) fx.sparks(V.add(B.car.p, [0, 2.4, 0]), 2); }
    if (crazy.mode === 'zombie') { crazy.zLeft -= dt; for (const c of [humans[0].car, ...rivals.map(r => r.car)]) if (c.zombie && !c.out && Math.random() < dt * 6) fx.puff(V.add(c.p, [0, 1.2, 0]), [0, 1.2, 0], [0.3, 0.9, 0.25, 0.4], 0.4, 1.5, 2.2, 1, 0.4); }
    if (crazy.mode === 'polis') crazy.copsLeft -= dt;
    if (crazy.mode === 'derby') { crazy.dbLeft -= dt; derbyPicks(dt); const h = humans[0], c = h.car; if (!c.out && c.p[1] < lvl.derby.waterY + 4.5 && (h.race.t || 0) < 5) derbyPut({ car: c, race: h.race, h }); }   /* protección de salida */
  }
  // ---------- Destruction Derby: arenas sobre el mar; el que cae al agua queda fuera y gana el último (o, si se acaba el tiempo, el que más ha tirado) ----------
  const derbySpec = () => !!(crazy && crazy.mode === 'derby' && humans.length === 1 && humans[0].car.out && specList().length);
  function derbyPut(o, k = o.car.dbSpot || 0) { const D = lvl.derby, s = D.spawns[k % D.spawns.length]; o.car.reset(s.p[0], s.p[2], s.yaw, s.p[1] + 1); o.car.dbSpot = k; if (o.race) o.race.prev = o.car.p.slice(); if (o.h) o.h.cam.init = o.h.cam.posInit = false; }
  function derbySpawn() {   // online: el sitio de cada uno sale de su puesto en la lista de la partida (igual para todos); solo, al azar
    const ids = netRace ? netRace.order.map(e => e.id) : null, rot = ids ? 0 : Math.floor(Math.random() * 16);
    const L = [...humans.map(h => ({ car: h.car, race: h.race, h, id: netRace ? netRace.myId : null })), ...rivals.filter(r => !r.remote)];
    L.forEach((o, i) => { const c = o.car; c.dbK = 0; c.dbBy = null; c.dbById = null; derbyPut(o, ids ? Math.max(0, ids.indexOf(o.id)) : i * 3 + rot); });
    for (const r of rivals) { r.car.dbK = 0; r.dby = null; } for (const q of lvl.derby.picks) q.off = 0;
    for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { c.nitros = 0; c.nitroBar = 1; c.derbyMode = true; c.gpMode = false; }
  }
  function derbyAI(r, dt) {
    if (r.race.phase === 'countdown' || humans[0].race.phase === 'countdown') return { steer: 0, throttle: 0, brake: 0, handbrake: true, pitchAir: 0 };
    const inp = BRR.derby.ai(r, order.map(o => o.car), dt, [0, 0.85, 0.95, 1.05, 1.15][opt.diff] || 0.95), c = r.car;
    // salto de la IA: para esquivar a uno que le embiste o para pasar por encima del que tiene delante (solo si al caer hay suelo)
    const now = performance.now() / 1000; if (c.out || now < (r.dbJT || 0)) return inp;
    const sp = Math.hypot(c.v[0], c.v[2]), fw = c.forward(), D = lvl.derby, land = t => { const x = c.p[0] + c.v[0] * t, z = c.p[2] + c.v[2] * t, f = D.floor(x, z, c.p[1] + 3); return f != null && f > D.waterY + 1; };
    for (const o of order) { const b = o.car; if (b === c || b.out) continue; const dx = b.p[0] - c.p[0], dz = b.p[2] - c.p[2], d = Math.hypot(dx, dz); if (d > 10 || d < 0.5 || Math.abs(b.p[1] - c.p[1]) > 1.5) continue;
      const ux = dx / d, uz = dz / d, close = -((b.v[0] - c.v[0]) * ux + (b.v[2] - c.v[2]) * uz), toMe = -(b.v[0] * ux + b.v[2] * uz), ahead = fw[0] * ux + fw[2] * uz;
      if (d < 8 && close > 10 && toMe > 8 && Math.abs(ahead) < 0.8) { r.dbJT = now + 1.2; if (Math.random() < 0.55 && land(0.9) && aiJump(c, 6.2)) return inp; break; }   // esquivar
      if (d < 7 && ahead > 0.9 && sp > 13 && close > 5) { r.dbJT = now + 1.5; if (Math.random() < 0.3 && land(1.2) && aiJump(c, 7.4)) return inp; break; } }   // por encima
    return inp;
  }
  function derbySplash(c) { const p = [c.p[0], lvl.derby.waterY + 0.2, c.p[2]];
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 5; fx.puff(p, [Math.cos(a) * s, 4 + Math.random() * 7, Math.sin(a) * s], [0.82, 0.92, 1, 0.75], 0.5, 1.4, 3.2, 1, 0.6); }
    if (audio && audio.ctx) audio.play('GEN/SPLASH.WAV', { vol: c.isPlayer ? 1 : Math.max(0.3, 1 - camDist(c.p) / 200), pos: c.isPlayer ? null : c.p }); }
  function derbyOut(o, by, fromNet, why) {
    const c = o.car; if (c.out) return; crazy.n++; c.out = true; c.outN = crazy.n; if (why !== 'afk') derbySplash(c); c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.nitroT = 0;
    if (by && by.car === c) by = null; if (by && !fromNet) { by.car.dbK = (by.car.dbK || 0) + 1; c.dbById = netRace ? czId(by.car) : null; }
    const who = crazyWho(o), kw = by ? crazyWho(by) : null;
    for (const x of humans) { const mine = x === o.h, myKill = !!by && by.h === x;
      flash(x, why === 'afk' ? (mine ? '💣 ¡BUM! Demasiado tiempo quieto' : who + ' · 💣 ¡bum! (quieto)') : mine ? (kw ? '¡AL AGUA! Te ha tirado ' + kw : '¡AL AGUA!') : myKill ? '¡Has tirado a ' + who + '!' : kw ? kw + ' ha tirado a ' + who : who + ' · ¡al agua!', 2.5, mine ? 'big warn' : myKill ? 'big' : 'warn'); }
    if (crazy.n === 1 && why !== 'afk') { try { const v = new Audio('music/primera.mp3'); v.volume = Math.min(1, ((+opt.vvoice || 100) / 100) * ((+opt.vmaster || 100) / 100)); v.play().catch(() => { }); } catch (er) { }   // el primero que cae de la partida: primera sangre
      for (const x of humans) if (x !== o.h) flash(x, (kw ? kw + ' · ' : who + ' · ') + '¡primera sangre!', 2, 'big'); }
    if (by && why !== 'afk') { const tk = performance.now() / 1000, bc = by.car;   // avisos (suenan para todos): dos tirados seguidos o a la vez (< 4 s) → multi; si no, el 2.º de la partida → doble, el 3.º → triple, 4.º imparable, 5.º dominando, 6.º arrasando y del 7.º en adelante, madre mía
      const quick = tk - (bc.dbLastK ?? -99) < 4, nk = bc.dbKs = (bc.dbKs || 0) + 1; bc.dbLastK = tk;   // (cuenta propia: igual en el anfitrión y en los demás)
      const snd = quick ? ['multi', '¡MULTI!', ' · ¡multi!'] : nk === 2 ? ['doble', '¡DOBLE!', ' · ¡doble!'] : nk === 3 ? ['triple', '¡TRIPLE!', ' · ¡triple!'] : nk === 4 ? ['imparable', '¡IMPARABLE!', ' · ¡imparable!'] : nk === 5 ? ['dominando', '¡DOMINANDO!', ' · ¡dominando!'] : nk === 6 ? ['arrasando', '¡ARRASANDO!', ' · ¡arrasando!'] : nk >= 7 ? ['madremia', '¡MADRE MÍA!', ' · ¡madre mía!'] : null;
      if (snd) { try { const v = new Audio('music/' + snd[0] + '.mp3'); v.volume = Math.min(1, ((+opt.vvoice || 100) / 100) * ((+opt.vmaster || 100) / 100)); v.play().catch(() => { }); } catch (er) { }
        for (const x of humans) flash(x, by.h === x ? snd[1] : kw + snd[2], 2, 'big'); } }
    if (by && by.h === humans[0] && humans.length === 1) { achUnlock('db_tira'); if (by.car.dbK >= 5) achUnlock('db_5'); }
    if (o.h) { o.h.done = true; if (humans.length > 1) { o.h.q('done').textContent = 'Eliminado'; o.h.q('done').hidden = false; }
      else { const L = specList(), k = by ? L.findIndex(r => r.car === by.car) : -1; specT = k >= 0 ? k : 0; if (!o.h.specCam) o.h.specCam = 'lejos'; if (L.length > 1) { $('specbar').hidden = false; specUI(); } } }
    else if (derbySpec()) specUI();
  }
  function derbyFrame(dt, alive) {
    const D = lvl.derby, wy = D.waterY, now = performance.now() / 1000, t = humans[0].race.t || 0; crazy.dbLeft -= dt;
    // quién ha tocado a quién hace poco: así se sabe quién ha tirado a cada uno
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) { const a = alive[i].car, b = alive[j].car; if (Math.abs(a.p[1] - b.p[1]) < 2.5 && touching(a, b)) { a.dbBy = alive[j]; a.dbT = now; b.dbBy = alive[i]; b.dbT = now; } }
    // quieto mucho tiempo (30 s sin moverse 6 m): cuenta atrás de 10 s en rojo y, si sigue sin moverse, explota
    for (const o of alive) { const c = o.car; if (!c.dbA || Math.hypot(c.p[0] - c.dbA[0], c.p[2] - c.dbA[2]) > 6 || Math.abs(c.p[1] - c.dbA[1]) > 3) { c.dbA = c.p.slice(); c.dbIdle = 0; } else c.dbIdle = (c.dbIdle || 0) + dt;
      if (c.dbIdle > 40 && !o.remote) { crazyBoom(c); derbyOut(o, null, false, 'afk'); } }
    for (const o of alive) { const c = o.car; if (c.out || c.p[1] > wy + 4.5) continue;
      if (t < 5) { if (!o.remote) derbyPut(o); continue; }   // 5 s de protección al salir: si te caes, vuelves a tu sitio
      // te tira el último que te haya tocado en los últimos 10 s (aunque él ya esté fuera); si nadie te ha tocado en 10 s, la caída es tuya
      let by = c.dbBy, bt = c.dbT || -1e9; if (c.dbHitCar && (c.dbHitT || -1e9) > bt) { by = alive.find(q => q.car === c.dbHitCar) || [...humans.map(h => ({ car: h.car, h })), ...rivals].find(q => q.car === c.dbHitCar) || by; bt = c.dbHitT; }
      derbyOut(o, by && by !== o && by.car !== c && now - bt < 10 ? by : null); }
    const left = order.filter(o => !o.car.out);
    if (left.length <= 1) return crazyEnd(left[0]);
    if (crazy.dbLeft <= 0) return crazyEnd(left.slice().sort((a, b) => (b.car.dbK || 0) - (a.car.dbK || 0) || (a.car.dmg || 0) - (b.car.dmg || 0))[0]);   // tiempo: gana el que más ha tirado
    if (!crazy.net && humans.every(h => h.car.out)) crazy.dbLeft = Math.min(crazy.dbLeft, 45);   // ya no juegas: lo que queda, rápido
  }
  function derbyPicks(dt) {   // objetos flotando en las vigas: reparar (verde) y nitro (azul); vuelven a salir al rato
    const D = lvl.derby; if (!D) return; const mine = [...humans.map(h => ({ car: h.car, h })), ...rivals.filter(r => !r.remote)];
    for (const q of D.picks) { if (q.off > 0) { q.off -= dt; continue; }
      const y = q.p[1] + Math.sin(performance.now() / 350 + q.p[0]) * 0.22; fx.glow([q.p[0], y, q.p[2]], q.t === 'rep' ? [0.25, 1, 0.4, 0.4] : [0.3, 0.65, 1, 0.3], 0.75);
      for (const o of mine) { const c = o.car; if (c.out || Math.hypot(c.p[0] - q.p[0], c.p[2] - q.p[2]) > 2.6 || Math.abs(c.p[1] - q.p[1]) > 2.5) continue; q.off = 25;
        if (q.t === 'rep') { c.dmg = 0; c.broken = 0; dentReset(c); c.hitV = 0; } else c.nitroBar = Math.min(1, (c.nitroBar || 0) + 0.5);
        if (o.h) { flash(o.h, q.t === 'rep' ? '🔧 Coche reparado' : '🔥 Nitro', 1.5); if (audio && audio.ctx) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.7 }); } break; } }
  }
  const dbPadPrev = {};
  addEventListener('keydown', e => { if (e.code === 'Tab' && state === 'race' && crazy && crazy.mode === 'derby') { e.preventDefault(); if (!e.repeat) derbyStats($('dbstats').hidden); } });
  $('dbs_btn').onclick = () => derbyStats($('dbstats').hidden);
  function derbyStats(show) {   // marcador: cuántos ha tirado cada uno
    const el = $('dbstats'); if (show != null) el.hidden = !show; if (el.hidden || !crazy || crazy.mode !== 'derby') return;
    const L = order.map(o => ({ o, n: crazyWho(o), k: o.car.dbK || 0, out: !!o.car.out, d: Math.round(o.car.dmg || 0), on: o.car.outN || 0 })).sort((a, b) => (a.out - b.out) || b.k - a.k || (b.on - a.on));
    $('dbs_t').textContent = fmt(Math.max(0, crazy.dbLeft)).slice(0, -3);
    $('dbs_tab').innerHTML = '<tr><th style="text-align:left">Piloto</th><th>💥 Tirados</th><th>Daño</th><th></th></tr>' + L.map(r => `<tr${r.o.h ? ' class="me"' : ''}><td style="color:${carCol(r.o.car)}" data-notr>${esc(r.n)}</td><td style="text-align:center">${r.k}</td><td style="text-align:center">${r.d}%</td><td>${r.out ? '💦' : '🚗'}</td></tr>`).join(''); }
  function crazyHud(h) {
    if (crazy.mode === 'derby') { { let el = h.dbEl; if (!el) { el = h.dbEl = document.createElement('div'); el.className = 'dbafk'; h.hud.appendChild(el); } const c = h.car, left = 40 - (c.dbIdle || 0); el.hidden = c.out || left > 10; if (!el.hidden) el.textContent = '⚠ ¡Muévete! ' + Math.ceil(left); }
      $('dbs_btn').hidden = true; derbyStats();   /* sin el botón 📊 en el marcador: Tab o la cruceta abajo del mando (Select es la cámara) */ const n = order.filter(o => !o.car.out).length; return '🚗 ' + n + ' · ' + fmt(Math.max(0, crazy.dbLeft)).slice(0, -3) + (h.car.dbK ? ' · 💥' + h.car.dbK : ''); }
    if (crazy.mode === 'elim_cp') { const left = crazy.cpNext - h.race.passed; return h.car.out ? '–' : left > 0 ? '🏁 ' + left : '✔'; }
    if (crazy.mode === 'zombie') { const n = order.filter(o => !o.car.out && !o.car.zombie).length; return (h.car.zombie ? '🧟 ' : '🙂 ') + n + ' · ' + fmt(Math.max(0, crazy.zLeft)).slice(0, -3); }
    if (crazy.mode === 'polis') { const n = order.filter(o => !o.car.out && o.car.robber).length; return (h.car.cop ? '🚨 ' : '💰 ') + n + ' · ' + fmt(Math.max(0, crazy.copsLeft)).slice(0, -3); }
    const B = crazy.bomb; return h.car.out ? '💥' : '💣 ' + fmt(Math.max(0, h.car.bombLeft)).slice(0, -3) + (B && B.car === h.car ? ' ¡TÚ!' : '');
  }

  // ---------- modo kart: cajas de objetos en el circuito y objetos para usar (V o G / cruceta ↑) ----------
  // 🛢️ mancha de aceite (detrás, hace trompear) · 🟢 misil recto · 🔴 misil que busca al de delante · 💣 bomba (detrás, explota) · ⚡ turbo
  const KITEMS = { oil: { e: '🛢️', n: 'Mancha de aceite' }, mg: { e: '🟢', n: 'Misil recto' }, mr: { e: '🔴', n: 'Misil buscador' }, bomb: { e: '💣', n: 'Bomba' }, turbo: { e: '🚀', n: 'Turbo extra' }, rayo: { e: '⚡', n: 'Rayo' } };
  let kMesh = null;
  function kartMeshes() {
    if (kMesh) return kMesh;
    const mk = fill => { const mb = new BRR.MeshBuilder(null), g = mb.group('COLOR'); fill((a, b, c, col) => { for (const v of [a, b, c, a, c, b]) { g.pos.push(...v); g.col.push(...col); g.lay.push(0); } }); return R.upload(mb); };
    const box = (T, c, h, cols) => { const [x, y, z] = c, [a, b, d] = h, P = (i, j, k) => [x + i * a, y + j * b, z + k * d];
      const F = [[P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], [P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)],
        [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], [P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)]];
      F.forEach((q, i) => { const col = cols[i % cols.length]; T(q[0], q[1], q[2], col); T(q[0], q[2], q[3], col); }); };
    kMesh = {
      box: mk(T => { box(T, [0, 0, 0], [0.75, 0.75, 0.75], [[1, 0.25, 0.2], [0.25, 0.6, 1], [1, 0.85, 0.2], [0.3, 0.9, 0.35], [0.85, 0.3, 1], [1, 0.55, 0.15]]); box(T, [0, 0, 0], [0.8, 0.12, 0.8], [[1, 1, 1]]); }),
      mg: mk(T => { box(T, [0, 0, 0], [0.32, 0.32, 0.9], [[0.2, 0.85, 0.3]]); box(T, [0, 0, -1.05], [0.2, 0.2, 0.2], [[0.95, 0.95, 0.95]]); box(T, [0, 0, 0.7], [0.6, 0.06, 0.25], [[0.1, 0.5, 0.15]]); }),
      mr: mk(T => { box(T, [0, 0, 0], [0.32, 0.32, 0.9], [[0.95, 0.15, 0.12]]); box(T, [0, 0, -1.05], [0.2, 0.2, 0.2], [[0.95, 0.95, 0.95]]); box(T, [0, 0, 0.7], [0.6, 0.06, 0.25], [[0.55, 0.05, 0.05]]); }),
      bomb: mk(T => { box(T, [0, 0.45, 0], [0.55, 0.45, 0.55], [[0.12, 0.12, 0.14]]); box(T, [0, 1.0, 0], [0.12, 0.12, 0.12], [[0.9, 0.7, 0.2]]); box(T, [0, 0.45, 0], [0.57, 0.08, 0.57], [[0.9, 0.1, 0.1]]); }),
      oil: mk(T => { const n = 14, col = [0.04, 0.04, 0.06]; for (let i = 0; i < n; i++) { const a0 = i / n * 6.283, a1 = (i + 1) / n * 6.283, r0 = 1.6 + 0.6 * Math.sin(i * 2.3), r1 = 1.6 + 0.6 * Math.sin((i + 1) * 2.3);
        T([0, 0.04, 0], [Math.cos(a0) * r0, 0.04, Math.sin(a0) * r0], [Math.cos(a1) * r1, 0.04, Math.sin(a1) * r1], col); } }),
    };
    return kMesh;
  }
  let kart = null;
  function kartInit() {
    kart = null; if (!crazy || crazy.mode !== 'kart') return; kartMeshes();
    const rc = humans[0].race, P = rc.P, boxes = [], gap = Math.max(160, Math.min(320, rc.total / 6));
    const line = (rivals.find(r => r.ai && r.ai.line) || {}).ai?.line || (lvl.aiLines || {})[BRR.aiMode ? BRR.aiMode(humans[0].car) : 'wheels'];
    for (let s = 90; s < rc.total - 40; s += gap) { let c0, t;
      if (line) { const tg = BRR.aiAt(line, s / rc.total * (line.total || rc.total)); t = tg.t; const nrm = [-t[2], 0, t[0]], off = ((tg.roomR || 6) - (tg.roomL || 6)) / 2; c0 = V.madd(tg.p, nrm, off); }   // centro del hueco libre de la carretera
      else { const j = Math.max(0, rc.cum.findIndex(x => x >= s) - 1), a = P[j], b = P[(j + 1) % P.length], u = (s - rc.cum[j]) / Math.max(1, rc.cum[j + 1] - rc.cum[j]); t = V.norm([b[0] - a[0], 0, b[2] - a[2]]); c0 = [a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u]; }
      for (const side of [-6.25, -3.75, -1.25, 1.25, 3.75, 6.25]) { const x = c0[0] - t[2] * side, z = c0[2] + t[0] * side; boxes.push({ p: [x, groundY(x, z) + 1.3, z], off: 0 }); } }
    kart = { boxes, objs: [], seq: 0, a: 0 };
    for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { c.kItem = null; c.kSpin = 0; c.kHold = 0; c.kImm = 0; }
  }
  const kAll = () => [...humans.map(h => ({ car: h.car, race: h.race, h })), ...rivals];
  function kRoll(c) {
    const rank = order.findIndex(o => o.car === c), n = Math.max(2, order.length), f = rank < 0 ? 0.5 : rank / (n - 1);
    // justo: el primero nunca recibe misil buscador ni turbo; los de delante, sobre todo defensas (aceite, bomba, rayo); los de atrás, ataque y turbo
    const W = { oil: 3 * (1 - f) + 1, bomb: 2 * (1 - f) + 0.6, rayo: 1.6 * (1 - f) + 0.6, mg: 1.5 + f, mr: rank === 0 ? 0 : 0.3 + 3.2 * f * f, turbo: rank === 0 ? 0 : 0.3 + 3.2 * f }; let r = Math.random() * Object.values(W).reduce((a, b) => a + b, 0);
    for (const k in W) { r -= W[k]; if (r <= 0) return k; } return 'mg';
  }
  // los objetos se lanzan con un evento (también por la red); cada coche comprueba los golpes que recibe él
  function kSpawn(type, owner, p, d, id) {
    const o = { id: id || (czIdSafe(owner) + ':' + (kart.seq++)), type, owner, p: p.slice(), d: d.slice(), t: 0, live: type === 'oil' ? 30 : type === 'bomb' ? 40 : type === 'mg' ? 4 : 7 };
    if (type === 'mr') o.target = kTarget(owner); kart.objs.push(o); return o;
  }
  const czIdSafe = c => netRace ? czId(c) || 'x' : String(kAll().findIndex(o => o.car === c));
  const kById = id => { if (netRace) { const o = czObj(id); return o && o.car; } const o = kAll()[+id]; return o && o.car; };
  function kTarget(owner) { const i = order.findIndex(o => o.car === owner); for (let k = i - 1; k >= 0; k--) if (!order[k].car.out) return order[k].car;
    let best = null, bd = 1e18; const f = owner.forward(); for (const o of order) { const c = o.car; if (c === owner) continue; const d = V.sub(c.p, owner.p); if (V.dot(d, f) < 0) continue; const l = V.dot(d, d); if (l < bd) { bd = l; best = c; } } return best; }
  function kUse(c) {
    const it = c.kItem; if (!it || !kart) return; c.kItem = null; const f0 = c.forward(), f = V.norm([f0[0], 0, f0[2]]);
    if (it === 'turbo') { c.nitroT = Math.max(c.nitroT || 0, 2.4); nitroFx(c); if (audio && audio.ctx) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.5 }); return; }
    if (it === 'rayo') { c.kZap = 6; c.kZapped = new Set(); if (audio && audio.ctx) audio.play('SAMPLES/BEEP4.WAV', { vol: 0.6, pos: c.isPlayer ? null : c.p }); if (netRace) BRR_net.game({ k: 'kt', id: czIdSafe(c) + ':z' + (kart.seq++), ty: 'rayo', o: czId(c), p: R3(c.p), d: [0, 0, 0], sp: 0 }); return; }
    const back = it === 'oil' || it === 'bomb', p = V.add(c.p, V.mul(f, back ? -3.5 : 3)); p[1] = groundY(p[0], p[2]) + (back ? 0 : 0.7);
    const o = kSpawn(it, c, p, it === 'mg' || it === 'mr' ? f : [0, 0, 0]); o.sp = it === 'mg' ? Math.max(0, c.speed()) + 42 : it === 'mr' ? Math.max(0, c.speed()) + 32 : 0;
    if (netRace) BRR_net.game({ k: 'kt', id: o.id, ty: it, o: czId(c), p: R3(o.p), d: R3(o.d), sp: o.sp, tg: o.target ? czId(o.target) : null });
    if (audio && audio.ctx) audio.play(back ? 'GEN/SIGN.WAV' : 'SAMPLES/BEEP4.WAV', { vol: 0.6, pos: c.isPlayer ? null : c.p });
  }
  function kHit(c, kind) {   // efecto en el coche que recibe: trompo (aceite) o salto por los aires (misil, bomba)
    if (c.kImm > 0) return; c.kImm = 1.6;
    const h = humans.find(x => x.car === c);
    if (kind === 'oil') { c.kSpin = 1.3; c.v = V.mul(c.v, 0.7); if (h) flash(h, '¡Aceite!', 1.2, 'warn'); }
    else { c.kSpin = 1.5; c.v = [c.v[0] * 0.25, 7.5, c.v[2] * 0.25]; c.w = V.add(c.w, BRR.mv(c.R, [(Math.random() - .5) * 4, 3, 5])); crazyBoom(c); if (h) flash(h, kind === 'bomb' ? '¡Bomba!' : '¡Misil!', 1.2, 'warn'); }
  }
  function kartFrame(dt) {
    if (!kart || state !== 'race') return; kart.a += dt * 2;
    const all = kAll(), racing = humans[0].race.phase === 'race', host = !netRace || netRace.role === 'host';
    for (const o of all) { const c = o.car; c.kImm = Math.max(0, (c.kImm || 0) - dt);
      if (c.kSpin > 0) { c.kSpin -= dt; const up = BRR.mv(c.R, [0, 1, 0]); c.w = V.add(V.sub(c.w, V.mul(up, V.dot(c.w, up))), V.mul(up, 9)); c.v = V.mul(c.v, 1 - Math.min(0.9, dt * 1.2)); } }
    if (!racing) return;
    // rayo: durante 6 s, a quien se acerque (menos de 9 m) le cae una descarga que lo frena
    for (const o of all) { const c = o.car; if (!(c.kZap > 0)) continue; c.kZap -= dt; if (Math.random() < dt * 14) fx.glow(V.add(c.p, [(Math.random() - .5) * 2.4, 0.6 + Math.random(), (Math.random() - .5) * 2.4]), [0.55, 0.75, 1, 0.9], 0.35);
      for (const q of all) { const v = q.car; if (v === c || v.out || c.kZapped.has(v) || V.len(V.sub(v.p, c.p)) > 9) continue; c.kZapped.add(v);
        for (let i = 0; i <= 8; i++) { const u = i / 8, p = V.add(V.add(c.p, V.mul(V.sub(v.p, c.p), u)), [(Math.random() - .5) * 0.8, 1 + Math.sin(u * 3.1) * 0.8, (Math.random() - .5) * 0.8]); fx.glow(p, [0.7, 0.85, 1, 1], 0.28); }
        if (!q.remote) { v.v = V.mul(v.v, 0.45); v.kSpin = Math.max(v.kSpin || 0, 0.5); } fx.sparks(V.add(v.p, [0, 1, 0]), 16); if (q.h) flash(q.h, '¡Rayo!', 1.2, 'warn'); } }
    // la IA salta para esquivar misiles que le vienen y manchas o bombas que tiene delante
    if (host) for (const r of rivals) { const c = r.car; if (!r.ai || c.out || c.kSpin > 0) continue; const fw = c.forward();
      for (const o of kart.objs) { if (o.owner === c) continue; const d = V.sub(o.p, c.p), l = V.len(d);
        const danger = (o.type === 'mg' || o.type === 'mr') ? l < 14 && V.dot(o.d, V.mul(d, -1 / Math.max(1, l))) > 0.6 : l < 9 && V.dot(d, fw) > l * 0.8;
        if (danger && Math.random() < 0.5) { aiJump(c); break; } } }
    // cajas: se recogen pasando por encima y vuelven a los 4 s (cada uno comprueba las suyas: humanos, y la IA en el anfitrión)
    for (const b of kart.boxes) { if (b.off > 0) { b.off -= dt; continue; }
      for (const o of all) { const c = o.car; if (o.remote || c.out || c.kItem) continue; const dx = c.p[0] - b.p[0], dz = c.p[2] - b.p[2];
        if (dx * dx + dz * dz < 6.5 && Math.abs(c.p[1] - b.p[1]) < 3.5) { b.off = 4; c.kItem = kRoll(c); c.kHold = 0.8 + Math.random() * 3; fx.sparks(b.p, 14);
          if (o.h) { flash(o.h, KITEMS[c.kItem].n, 1.5, 'stunt'); if (audio && audio.ctx) audio.play('SAMPLES/BEEP3.WAV', { vol: 0.6 }); } break; } } }
    // la IA (en el anfitrión): usa lo que tiene cuando le conviene
    if (host) for (const r of rivals) { const c = r.car; if (!r.ai || !c.kItem || c.kSpin > 0) continue; c.kHold -= dt; if (c.kHold > 0) continue;
      const it = c.kItem, f = c.forward(); let go = false;
      if (it === 'turbo') go = Math.abs(r.inp ? r.inp.steer : 0) < 0.2;
      else if (it === 'rayo') go = order.some(o => o.car !== c && !o.car.out && V.len(V.sub(o.car.p, c.p)) < 12);
      else if (it === 'mr') go = !!kTarget(c);
      else if (it === 'mg') go = order.some(o => o.car !== c && !o.car.out && (() => { const d = V.sub(o.car.p, c.p), l = V.len(d); return l < 70 && V.dot(d, f) > l * 0.95; })());
      else go = order.some(o => o.car !== c && !o.car.out && (() => { const d = V.sub(o.car.p, c.p), l = V.len(d); return l < 40 && V.dot(d, f) < -l * 0.7; })()) || c.kHold < -8;
      if (go) kUse(c); else c.kHold = 0.4; }
    // objetos en el suelo y misiles
    const mine = o => !o.remote && (!netRace || o.h || host);   // de quién comprueba los golpes este ordenador
    for (let i = kart.objs.length - 1; i >= 0; i--) { const o = kart.objs[i]; o.t += dt; let dead = o.t > o.live;
      if (o.type === 'mg' || o.type === 'mr') {
        if (o.type === 'mr' && o.target && !o.target.out) { const want = V.norm([o.target.p[0] - o.p[0], 0, o.target.p[2] - o.p[2]]), k = Math.min(1, dt * 3.5); o.d = V.norm(V.add(V.mul(o.d, 1 - k), V.mul(want, k))); }
        const step = o.sp * dt, eye = [o.p[0], o.p[1] + 0.2, o.p[2]];
        if (o.type === 'mg' && BRR.objRay(lvl, eye, o.d, step + 0.8) < step + 0.8) dead = true;   // el recto choca con las paredes
        o.p = [o.p[0] + o.d[0] * step, 0, o.p[2] + o.d[2] * step]; o.p[1] = groundY(o.p[0], o.p[2]) + 0.7;
        if (Math.random() < dt * 30) fx.puff(V.sub(o.p, V.mul(o.d, 1.2)), [0, 0.6, 0], o.type === 'mg' ? [0.6, 1, 0.6, 0.5] : [1, 0.6, 0.5, 0.5], 0.35, 0.6, 2, 1, 0.2);
        fx.glow(V.sub(o.p, V.mul(o.d, 1.1)), o.type === 'mg' ? [0.4, 1, 0.4, 1] : [1, 0.35, 0.25, 1], 0.6);
      }
      if (o.type === 'bomb') fx.glow(V.add(o.p, [0, 1.15, 0]), (kart.a * 2 | 0) % 2 ? [1, 0.2, 0.1, 1] : [1, 0.2, 0.1, 0.25], 0.35);
      if (!dead) for (const q of all) { const c = q.car; if (c.out || !mine(q)) continue; if (c === o.owner && o.t < (o.type === 'oil' || o.type === 'bomb' ? 1.2 : 0.5)) continue;
        const dx = c.p[0] - o.p[0], dz = c.p[2] - o.p[2], R2 = o.type === 'oil' ? 4.8 : 5.5; if (dx * dx + dz * dz > R2 || Math.abs(c.p[1] - o.p[1]) > 3) continue;
        kHit(c, o.type === 'oil' ? 'oil' : o.type === 'bomb' ? 'bomb' : 'mis'); dead = true; if ((o.type === 'mg' || o.type === 'mr') && humans[0] && o.owner === humans[0].car && c !== o.owner) achCount('misiles', 10, 'm_misil'); if (netRace) BRR_net.game({ k: 'ktx', id: o.id, v: czId(c), ty: o.type }); break; }
      if (dead) { if (o.type !== 'oil' && o.t <= o.live) fx.sparks(o.p, 20); kart.objs.splice(i, 1); }
    }
  }
  function kartNet(from, d) {   // objetos de los demás y golpes que han recibido
    if (!kart) return;
    if (d.k === 'kt' && d.ty === 'rayo') { const own = kById(d.o); if (own) { own.kZap = 6; own.kZapped = new Set(); } return; }
    if (d.k === 'kt' && KITEMS[d.ty] && Array.isArray(d.p) && Array.isArray(d.d)) { if (kart.objs.some(o => o.id === d.id)) return; const own = kById(d.o); if (!own) return;
      const o = kSpawn(d.ty, own, d.p.map(Number), d.d.map(Number), String(d.id)); o.sp = +d.sp || 0; if (d.tg) o.target = kById(d.tg) || o.target; return; }
    if (d.k === 'ktx') { const i = kart.objs.findIndex(o => o.id === d.id); if (i >= 0) { fx.sparks(kart.objs[i].p, 20); kart.objs.splice(i, 1); }
      const v = kById(d.v); if (v && !v.isPlayer && d.ty !== 'oil') crazyBoom(v); }
  }
  function kartDraw() {
    if (!kart) return; const M = kMesh, a = kart.a;
    const rot = ang => [[Math.cos(ang), 0, Math.sin(ang)], [0, 1, 0], [-Math.sin(ang), 0, Math.cos(ang)]];
    for (const b of kart.boxes) if (b.off <= 0) R.draw(M.box, BRR.M4.fromRT(rot(a + b.p[0] * 0.1), [b.p[0], b.p[1] + Math.sin(a * 1.3 + b.p[2]) * 0.2, b.p[2]]));
    for (const o of kart.objs) { if (o.type === 'oil' || o.type === 'bomb') { R.draw(M[o.type], BRR.M4.fromRT(BRR.M3I || (BRR.M3I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]), o.p)); continue; }
      const d = o.d, rt = [-d[2], 0, d[0]], Rm = [[rt[0], 0, -d[0]], [rt[1], 1, -d[1]], [rt[2], 0, -d[2]]]; R.draw(M[o.type], BRR.M4.fromRT(Rm, o.p)); }
  }
  function kartHud(h) {   // el objeto que llevas (arriba en el centro)
    let el = h.kEl; if (!el) { el = h.kEl = document.createElement('div'); el.className = 'kitem'; h.hud.appendChild(el); }
    const it = kart && h.car.kItem; const on = !!kart; el.hidden = !on; if (!on) return;
    const k = it || ''; if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = it ? `<b>${KITEMS[it].e}</b><span>${KITEMS[it].n}</span><small>RB · E</small>` : '<b style="opacity:.35">?</b>'; }
  }

  // ---------- fantasmas en contrarreloj: tu mejor vuelta (azul) y la del récord online (dorado) ----------
  // tu vuelta se graba (20 muestras por segundo) y, si mejora la guardada, se queda como tu fantasma (y se sube a la nube para los demás)
  let ghosts = [];   // [{ t, veh, f: Float32Array [t, x,y,z, qx,qy,qz,qw]..., car, draw, dd, mine, name }]
  const ghostKey = (lv, veh) => 'ghost_' + recId(lv) + '_' + veh;
  const ghostMine = () => ghosts.find(g => g.mine);
  // el fantasma es del circuito, no del coche: sale tu mejor vuelta con el coche que fuera. (En los circuitos que comparten el GP y la F1, primero los de tu modo; si no hay, el del otro)
  const ghostVeh = v => !!v && files.has((((BRR.CUSTOM_CARS || {})[v] || {}).base || v) + '.VHC');   /* también los vehículos añadidos (van sobre uno del original) */
  const ghostSame = (id, a, b) => !isGPLevel(id) || (a === 'F1') === (b === 'F1');
  async function ghostBest(id, veh) { const pre = 'ghost_' + recId(id) + '_', db = await idb();
    const L = await new Promise(ok => { const r = db.transaction('h').objectStore('h').getAll(IDBKeyRange.bound(pre, pre + '\uffff')); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); });
    return L.filter(g => g && g.f && g.f.length >= 16 && g.t && (!g.lvl || g.lvl === id) && ghostVeh(g.veh) && ghostFits(g)).sort((a, b) => ghostSame(id, b.veh, veh) - ghostSame(id, a.veh, veh) || a.t - b.t)[0] || null; }
  async function ghostCar(veh) {   // coche del fantasma: el tuyo o, si es otro vehículo, cargado aparte
    const h = humans[0]; if (veh === h.car.def.name) { const c = new BRR.Car(h.car.def, lvl); c.headDraw = h.car.headDraw; return { car: c, draw: h.draw, dd: carDraw }; }
    const d = await BRR.loadVehicle(files, veh, lvl, 1); const c = new BRR.Car(d, lvl); return { car: c, draw: R.upload(d.mesh), dd: { body: null, ...vehDraw(d) } };
  }
  // ¿es de este trazado? (los circuitos rehechos guardan las marcas de antes, pero su fantasma iría por la pista vieja o al revés)
  function ghostFits(g) { const S = lvl && lvl.custom && lvl.custom.hd && lvl.roadSS; if (!S || !S.length) return true; const k = lvl.size / 256, f = g.f, m = f.length >> 3; let bad = 0, all = 0;
    for (let q = 1; q < 40; q++) { const i = Math.floor(q * (m - 2) / 40) * 8, x = f[i + 1], z = f[i + 3], vx = f[i + 9] - x, vz = f[i + 11] - z; let d = 1e18, b = 0; for (let j = 0; j < S.length; j += 2) { const e = (S[j].x * k - x) ** 2 + (S[j].z * k + z) ** 2; if (e < d) { d = e; b = j; } } all++; if (d > (lvl.roadHalf + 6) ** 2 || Math.hypot(vx, vz) > .05 && vx * S[b].tx - vz * S[b].tz < 0) bad++; }
    return bad < all * .2; }
  async function ghostLoad() {
    ghosts = []; const RT = reto && reto.level === curLevelId, mode = RT ? 'ambos' : opt.ghost || 'ambos'; if (!ttMode || !humans[0] || mode === 'no') return; const veh = humans[0].car.def.name, id = RT ? reto.id : lvl.name;   /* reto semanal: siempre contra tu fantasma y el del mejor tiempo online (de la carrera entera) */
    if (mode === 'si' || mode === 'ambos') { try { const g = await ghostBest(id, veh); if (g) ghosts.push({ ...g, ...(await ghostCar(g.veh)), i: 0, mine: true }); } catch (e) { } }
    if ((mode === 'record' || mode === 'ambos') && BRR.cloud) {   // el del primero de la clasificación online (si no eres tú)
      (async () => { try { const L = await BRR.cloud.lbGet(id), all = (L.rows || []).filter(r => r.pid), same = all.filter(r => ghostSame(id, r.veh, veh)), rows = (same.length ? same : all).filter(r => ghostVeh(r.veh));
        if (!rows.length || rows[0].pid === BRR.cloud.id) return; const still = () => ttMode && humans[0] && (RT ? reto && reto.id === id : lvl.name === id);
        for (const [n, top] of rows.filter(r => r.pid !== BRR.cloud.id).slice(0, 4).entries()) {   /* si el primero no llegó a subir su fantasma, el siguiente que lo tenga */
          const g = await BRR.cloud.ghostGet(id, top.veh, top.pid); if (!still()) return; if (!g || !ghostFits(g)) continue; const gc = await ghostCar(g.veh); if (!still()) return;
          ghosts = ghosts.filter(x => x.mine); ghosts.push({ ...g, ...gc, i: 0, mine: false, name: top.name }); for (const h of humans) flash(h, (n ? 'Fantasma de ' : RT ? 'Fantasma del mejor del reto: ' : 'Fantasma del récord: ') + (top.name || 'Piloto') + ' · ' + fmt(g.t), 3, 'stunt'); return; } } catch (e) { } })();
    }
  }
  function ghostRecord(h) {   // después de la lógica de carrera de ese fotograma
    if (!ttMode || h !== humans[0]) return; const rc = h.race; if (rc.phase !== 'race') return;
    const RT = reto && reto.level === curLevelId, t = RT ? rc.t : rc.t - rc.lapStart, Rr = h.gRec || (h.gRec = []); if (Rr.length && t - Rr[Rr.length - 8] < 0.05) return; const c = h.car;
    Rr.push(t, c.p[0], c.p[1], c.p[2], c.q[0], c.q[1], c.q[2], c.q[3]);
  }
  async function ghostLap(h, lapTime) {   // al cerrar una vuelta: ¿mejor que tu fantasma?
    if (!ttMode || h !== humans[0]) return; const RT = reto && reto.level === curLevelId; if (RT && !h.race.finished && h.race.phase !== 'finished') { if (h.race.lap < h.race.laps) return; }
    if (RT) { const tot = h.race.t, Rr2 = h.gRec || []; h.gRec = []; const c = h.car; Rr2.push(tot, c.p[0], c.p[1], c.p[2], c.q[0], c.q[1], c.q[2], c.q[3]); const key = ghostKey(reto.id, c.def.name), old = await idbGet(key).catch(() => null);   // reto: el fantasma es la carrera entera
      const ref = ghosts.find(g => !g.mine) || ghostMine(); if (ref && ref.t) { const d = tot - ref.t; setTimeout(() => flash(h, (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + ' s · ' + (ref.mine === false ? 'mejor del reto' : 'tu fantasma'), 2.5, d < 0 ? 'stunt' : ''), 1600); }
      if (Rr2.length < 16 || Rr2[0] > 1 || (old && old.t && tot >= old.t)) return; const g = { t: tot, veh: c.def.name, lvl: reto.id, f: new Float32Array(Rr2), date: Date.now() };
      try { await idbSet(key, g); } catch (e) { } try { if (BRR.cloud) BRR.cloud.ghostPut(reto.id, c.def.name, { ...g, name: opt.netName || 'Piloto' }); } catch (e) { } await ghostNew(g); return; }
    const Rr = h.gRec || []; h.gRec = [];
    const c = h.car; Rr.push(lapTime, c.p[0], c.p[1], c.p[2], c.q[0], c.q[1], c.q[2], c.q[3]);
    const mine = { t: (await idbGet(ghostKey(lvl.name, c.def.name)).catch(() => null) || {}).t };   /* (se guarda la mejor de cada coche; en pantalla, la mejor del circuito) */
    const ref = ghosts.find(g => !g.mine) || ghostMine() || mine; if (ref && ref.t) { const d = lapTime - ref.t; setTimeout(() => flash(h, (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2) + ' s · ' + (ref.mine === false ? 'récord' : 'fantasma'), 2.2, d < 0 ? 'stunt' : ''), 1600); }
    if (Rr.length < 16 || Rr[0] > 1 || (mine && mine.t && lapTime >= mine.t)) return;
    const g = { t: lapTime, veh: c.def.name, lvl: lvl.name, f: new Float32Array(Rr), date: Date.now() };
    try { await idbSet(ghostKey(lvl.name, c.def.name), g); } catch (e) { }
    try { if (BRR.cloud) BRR.cloud.ghostPut(lvl.name, c.def.name, { ...g, name: opt.netName || 'Piloto' }); } catch (e) { }
    if (opt.ghost === 'no' || opt.ghost === 'record') return;
    await ghostNew(g);
  }
  async function ghostNew(g) {   // tu fantasma pasa a ser esta vuelta, si mejora la que se veía
    const old = ghostMine(); if (old && ghostSame(g.lvl, old.veh, g.veh) && old.t <= g.t) return; const same = old && old.veh === g.veh ? { car: old.car, draw: old.draw, dd: old.dd } : await ghostCar(g.veh);
    ghosts = ghosts.filter(x => !x.mine); ghosts.push({ ...g, ...same, i: 0, mine: true });
  }
  function ghostFrame() {   // coloca cada fantasma en el tiempo de la vuelta actual
    if (!ghosts.length || !humans[0]) return; const rc = humans[0].race, RT = reto && reto.level === curLevelId, t = rc.phase === 'race' ? (RT ? rc.t : rc.t - rc.lapStart) : 0;
    for (const g of ghosts) { const F = g.f, n = F.length / 8; g.show = rc.phase !== 'finished' && t <= g.t + 0.3; if (!g.show) continue;
      let i = Math.min(g.i, n - 2); if (F[i * 8] > t) i = 0; while (i < n - 2 && F[(i + 1) * 8] < t) i++; g.i = i;
      const a = i * 8, b = a + 8, u = Math.max(0, Math.min(1, (t - F[a]) / Math.max(1e-3, F[b] - F[a]))), c = g.car;
      const p0 = c.p ? c.p.slice() : null; c.p = [0, 1, 2].map(k => F[a + 1 + k] + (F[b + 1 + k] - F[a + 1 + k]) * u);
      let q = [0, 1, 2, 3].map(k => F[a + 4 + k]), qb = [0, 1, 2, 3].map(k => F[b + 4 + k]); if (q[0] * qb[0] + q[1] * qb[1] + q[2] * qb[2] + q[3] * qb[3] < 0) qb = qb.map(x => -x);
      q = q.map((x, k) => x + (qb[k] - x) * u); const l = Math.hypot(...q) || 1; c.q = q.map(x => x / l);
      const sp = p0 ? Math.hypot(c.p[0] - p0[0], c.p[2] - p0[2]) : 0; for (const w of c.W) { w.spin += sp / (w.radius || 0.3); w.len = 0.3; } c.v = [0, 0, 0]; }
  }
  /* Motocross: el siguiente checkpoint como en las carreras de San Andreas: un cilindro de luz de color (20 m de ancho) desde el suelo hasta el cielo y, dentro, una flecha que apunta al siguiente */
  let beamM = null;
  function beamMeshes() { if (beamM) return beamM; const mk = (col, fn) => { const mb = new BRR.MeshBuilder(lvl.mesh.pal), g = mb.group('COLOR'), P = (x, y, z) => { g.pos.push(x, y, z); g.col.push(...col); g.lay.push(0); }; fn(P); return R.upload(mb); };
    const cyl = col => mk(col, P => { const n = 32, r = 10, h = 160; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, x1 = Math.cos(b) * r, z1 = Math.sin(b) * r; P(x0, -3, z0); P(x1, -3, z1); P(x1, h, z1); P(x0, -3, z0); P(x1, h, z1); P(x0, h, z0); } });
    const ring = col => mk(col, P => { const n = 32, r0 = 9.1, r1 = 10; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, c = Math.cos, s = Math.sin; P(c(a) * r0, 0, s(a) * r0); P(c(b) * r1, 0, s(b) * r1); P(c(a) * r1, 0, s(a) * r1); P(c(a) * r0, 0, s(a) * r0); P(c(b) * r0, 0, s(b) * r0); P(c(b) * r1, 0, s(b) * r1); } });
    const arrow = col => mk(col, P => { const q = [[0, -3.2], [2.6, 0.4], [1, 0.4], [1, 3], [-1, 3], [-1, 0.4], [-2.6, 0.4]].map(([x, z]) => [x * 2, z * 2]), T = [[0, 1, 2], [0, 2, 6], [0, 6, 5], [2, 3, 4], [2, 4, 5]], th = 0.35;   // flecha plana con algo de grosor; la punta hacia -z
      for (const [a, b, c] of T) for (const y of [0, th]) { for (const k of y ? [a, c, b] : [a, b, c]) P(q[k][0], y, q[k][1]); }
      for (let i = 0; i < q.length; i++) { const A = q[i], B = q[(i + 1) % q.length]; P(A[0], 0, A[1]); P(B[0], 0, B[1]); P(B[0], th, B[1]); P(A[0], 0, A[1]); P(B[0], th, B[1]); P(A[0], th, A[1]); } });
    return beamM = { cyl: cyl([1, 0.12, 0.08]), cylF: cyl([1, 0.85, 0.1]), ring: ring([1, 0.2, 0.15]), ringF: ring([1, 0.9, 0.2]), arrow: arrow([1, 0.92, 0.25]) }; }
  function cpBeams(h) {
    if (!lvl || !lvl.custom || !lvl.custom.mx || !h.race || h.race.phase === 'finished' || roamMode() || freeMode) return;   /* (bomba, zombis, polis y modo libre: sin checkpoints) */
    const rc = h.race, g = rc.gates.find(q => q.num === rc.expected); if (!g) return; const M = beamMeshes(), fin = rc.expected === 0, y = lvl.terrain(g.c[0], g.c[2]);
    const nx = fin ? null : rc.gates.find(q => q.num === (rc.expected >= rc.maxNum ? 0 : rc.expected + 1)), t = performance.now() / 1000;
    if (nx) { const dx = nx.c[0] - g.c[0], dz = nx.c[2] - g.c[2], a = Math.atan2(-dx, -dz), ca = Math.cos(a), sa = Math.sin(a);
      R.drawGlow(M.arrow, BRR.M4.fromRT([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]], [g.c[0], y + 2.6 + Math.sin(t * 3) * 0.35, g.c[2]]), 1.1); }   /* (sin sombrear: se ve bien de lejos) */
    R.draw(fin ? M.ringF : M.ring, BRR.M4.fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [g.c[0], y + 0.08, g.c[2]]));
    R.drawBeam(fin ? M.cylF : M.cyl, BRR.M4.fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], [g.c[0], y, g.c[2]]), h.cam && h.cam.pos ? 0.05 + 0.27 * Math.max(0, Math.min(1, (Math.hypot(h.cam.pos[0] - g.c[0], h.cam.pos[2] - g.c[2]) - 25) / 90)) : 0.32);   /* de cerca, casi transparente: no tapa a los rivales ni el terreno */
  }
  function ghostDraw(h) {
    if (!ghosts.length || h !== humans[0]) return;
    for (const g of ghosts) { if (!g.show) continue; const c = g.car; if (V.len(V.sub(c.p, h.cam.pos)) < 2.5) continue;   // no tapar la cámara
      const raw = R.draw, a = g.mine ? 0.5 : 1.5; R.draw = (b, W) => R.drawGhost(b, W, a);   // >1: dorado (el récord)
      try { drawCar(c, g.draw, false, g.dd); } finally { R.draw = raw; } }
  }

  // ---------- repeticiones: se graba la carrera (20 veces por segundo, todos los coches) y al acabar se puede ver con cualquier cámara,
  // a cámara lenta o rápida, rebobinar y grabarla en vídeo (.webm) ----------
  let rpRec = null, rp = null;
  const RP_N = 11;   // por coche: posición (3), giro (4), dirección, nitro|freno|fuera, velocidad, ruedas
  function rpStart() { if (rpLoad) return; rpRec = { cars: [...humans.map(h => h.car), ...rivals.map(r => r.car)], frames: [], t: 0, next: 0, info: rpInfo() }; }
  // ---------- repeticiones guardadas (IndexedDB): coches (vehículo, equipo, pintura, logo, garaje, nombre) + fotogramas ----------
  let rpLoad = null;
  const rpKindName = k => ({ carrera: 'Carrera', tt: 'Contrarreloj', camp: 'Campeonato', online: 'Online', reto: 'Reto semanal' })[k] || CRAZY_LBL(k) || k;
  const CRAZY_LBL = k => ({ elim_cp: 'Eliminación', bomba: 'Bomba', zombie: 'Zombi', polis: 'Polis y cacos', kart: 'Kart' })[k] || '';
  function rpInfo() {
    const nm = c => { const h = humans.find(x => x.car === c); if (h) return { name: humans.length > 1 ? NAMES[h.i] : (opt.netName || 'Tú'), logo: h.i === 0 ? myLogo() : null, tname: c.teamName || null };
      const r = rivals.find(x => x.car === c) || {}, lk = r.lk || {}; return { name: r.name && !r.isAI ? r.name : c.teamName || ('Equipo ' + TEAM[c.team].n), logo: lk.logo != null ? lk.logo : null, tname: c.teamName || null }; };
    const cars = [...humans.map(h => h.car), ...rivals.map(r => r.car)].map(c => ({ veh: c.def.name, team: c.team, paint: c.paintHex || null, gar: c.gar || null, ...nm(c) }));
    const kind = netRace ? 'online' : crazyR() ? crazy.mode : ttMode ? 'tt' : tourMode ? 'camp' : reto ? 'reto' : 'carrera';
    return { level: lvl.name, laps: humans[0] ? humans[0].race.laps : 1, kind, cars };
  }
  async function rpList() { return (await idbGet('rp_list')) || []; }
  async function rpSave() {
    if (!rpRec || rpRec.frames.length < 10 || rpRec.savedId) return rpRec && rpRec.savedId; const F = rpRec.frames, st = F[0].length, all = new Float32Array(F.length * st); F.forEach((f, i) => all.set(f, i * st));
    const id = Date.now().toString(36), info = rpRec.info || rpInfo(), h0 = humans[0], pos = h0 ? Math.max(1, order.findIndex(o => o.h === h0) + 1) : 0;
    const rec = { v: 1, id, date: Date.now(), ...info, stride: st, n: F.length, frames: all, dur: F[F.length - 1][0] - F[0][0], pos, time: h0 && h0.race.finishT != null ? h0.race.finishT : null };
    if (!await idbSet('rp_' + id, rec)) throw new Error('disco'); let L = await rpList(); L.unshift({ id, date: rec.date, level: rec.level, kind: rec.kind, laps: rec.laps, n: rec.cars.length, dur: rec.dur, pos, time: rec.time, veh: rec.cars[0] && rec.cars[0].veh, size: all.byteLength });
    while (L.length > 40) { const old = L.pop(); try { await idbSet('rp_' + old.id, null); } catch (e) { } }
    await idbSet('rp_list', L); rpRec.savedId = id; return id;
  }
  async function rpWatch(id, rec) {
    rec = rec || await idbGet('rp_' + id); if (!rec || !rec.frames || !rec.cars) return; $('rplist').hidden = true;
    const st = rec.stride, F = []; for (let i = 0; i < rec.n; i++) F.push(rec.frames.subarray(i * st, (i + 1) * st));
    rpLoad = rec; ttMode = false; freeMode = false; kjLibre = false; tourMode = false;
    try { await startRace(rec.level, rec.cars[0].veh, rec.cars[0].team || 1, rec.laps, 1, null); } finally { rpLoad = null; }
    if (state !== 'race') return; if (audio) audio.stopMusic();
    rpRec = { cars: rivals.map(r => r.car), frames: F, names: rec.cars.map(c => c.name), saved: true, savedId: rec.id, info: rec }; humans[0].car.out = true; $('help').hidden = true; rpOpen();
  }
  const rpB64 = u8 => { let s2 = ''; for (let i = 0; i < u8.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s2); };
  async function rpExport(id) { const rec = await idbGet('rp_' + id); if (!rec) return;
    const j = JSON.stringify({ ...rec, frames: rpB64(new Uint8Array(rec.frames.buffer, rec.frames.byteOffset, rec.frames.byteLength)), brr: 'replay' }), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = 'BigRedReport_' + rec.level + '_' + new Date(rec.date).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.brrrep'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  async function rpImport(file) {
    const j = JSON.parse(await file.text()); if (j.brr !== 'replay' || !j.frames || !Array.isArray(j.cars) || !j.level) throw new Error('No es una repetición de Big Red Report');
    const b = atob(j.frames), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    const rec = { ...j, frames: new Float32Array(u.buffer), id: Date.now().toString(36) }; delete rec.brr; if (rec.frames.length < rec.stride * rec.n) throw new Error('Repetición incompleta');
    rec.cars = rec.cars.slice(0, 16).map(c => ({ veh: String(c.veh || '').replace(/[^A-Z0-9_]/gi, '').slice(0, 12), team: Math.max(1, Math.min(6, c.team | 0)), paint: /^#[0-9a-f]{6}$/i.test(c.paint || '') ? c.paint : null, gar: c.gar && typeof c.gar === 'object' ? c.gar : null, logo: typeof c.logo === 'number' || typeof c.logo === 'string' ? c.logo : null, name: String(c.name || '').slice(0, 24), tname: c.tname ? String(c.tname).slice(0, 24) : null }));
    if (!await idbSet('rp_' + rec.id, rec)) throw new Error('disco'); const L = await rpList(); L.unshift({ id: rec.id, date: rec.date || Date.now(), level: rec.level, kind: rec.kind, laps: rec.laps, n: rec.cars.length, dur: rec.dur, pos: rec.pos, time: rec.time, veh: rec.cars[0] && rec.cars[0].veh, size: rec.frames.byteLength, imported: 1 }); await idbSet('rp_list', L.slice(0, 60));
  }
  async function rpRenderList() {
    const L = await rpList(), el = $('rpl_body');
    if (!L.length) { el.innerHTML = '<p class="small">Aún no has guardado ninguna. Al terminar una carrera pulsa «💾 Guardar repetición».</p>'; return; }
    el.innerHTML = L.map(r => `<div class="rpl" data-id="${esc(r.id)}"><div><b>${esc((LEVEL_NAMES[String(r.level).replace(/\d+$/, '')] || '') + ' ' + String(r.level).replace(/^\D+/, ''))}</b> <span class="small">(${esc(r.level)})</span> · ${esc(rpKindName(r.kind))}${r.pos ? ' · ' + r.pos + 'º' : ''}<br><span class="small">${new Date(r.date).toLocaleString()} · ${esc(VEH_NAMES[r.veh] || r.veh || '')} · ${r.n} coches · ${fmt(r.dur || 0)}${r.time ? ' · ' + fmt(r.time) : ''}</span></div>
      <div class="rplb"><button data-a="ver" class="main">▶ Ver</button><button data-a="exp" title="Exportar archivo">⬇</button><button data-a="del" title="Borrar">🗑</button></div></div>`).join('');
    for (const b of el.querySelectorAll('button')) b.onclick = async () => { const id = b.closest('.rpl').dataset.id, a = b.dataset.a;
      if (a === 'ver') rpWatch(id); else if (a === 'exp') rpExport(id);
      else if (a === 'del') { if (b.dataset.sure) { await idbSet('rp_' + id, null); await idbSet('rp_list', (await rpList()).filter(x => x.id !== id)); rpRenderList(); } else { b.dataset.sure = 1; b.textContent = '¿Borrar?'; } } };
  }
  function rpRecord(dt) {
    if (!rpRec || netWait || photo) return; if (!humans[0] || humans[0].race.phase === 'countdown') return;
    rpRec.t += dt; if (rpRec.t < rpRec.next || rpRec.frames.length > 20 * 60 * 15) return; rpRec.next = rpRec.t + 0.05;
    const C = rpRec.cars, F = new Float32Array(1 + C.length * RP_N); F[0] = rpRec.t;
    C.forEach((c, k) => { const o = 1 + k * RP_N; F.set([c.p[0], c.p[1], c.p[2], c.q[0], c.q[1], c.q[2], c.q[3], c.steerAng || 0, (c.nitroT > 0 ? 1 : 0) | (c.brakeLight ? 2 : 0) | (c.out ? 4 : 0), c.speed ? c.speed() : 0, c.W && c.W[0] ? c.W[0].len : 0.3], o); });
    rpRec.frames.push(F);
  }
  function rpOpen() {
    if (!rpRec || rpRec.frames.length < 10) return; $('results').hidden = true; for (const h of humans) if (h.horn) { h.horn.stop(); h.horn = null; }
    rp = { t: rpRec.frames[0][0], t0: rpRec.frames[0][0], t1: rpRec.frames[rpRec.frames.length - 1][0], i: 0, speed: 1, play: true, target: 0, cam: 'tv', rec: null,
      save: rpRec.cars.map(c => ({ p: c.p.slice(), q: c.q.slice(), v: c.v.slice(), w: c.w.slice(), out: c.out })) };
    state = 'replay'; $('phuds').style.visibility = 'hidden'; $('replaybar').hidden = false; { const b = $('rp_save'); b.hidden = !!rpRec.saved; b.disabled = !!rpRec.savedId; b.textContent = rpRec.savedId ? '✓' : '💾'; } rpUI(); last = performance.now();
  }
  function rpClose() {
    if (!rp) return; if (rp.rec) rpVideoStop();
    rpRec.cars.forEach((c, k) => { const s0 = rp.save[k]; c.p = s0.p; c.q = s0.q; c.v = s0.v; c.w = s0.w; c.out = s0.out; });
    if (rpRec.saved) { rp = null; $('replaybar').hidden = true; $('phuds').style.visibility = ''; rpRec = null; toMenu(); setTimeout(() => { $('rplist').hidden = false; rpRenderList(); }, 60); return; }
    rp = null; $('replaybar').hidden = true; $('phuds').style.visibility = ''; state = 'results'; $('results').hidden = false; humans[0].cam.init = false;
  }
  function rpFrame(dt) {
    const F = rpRec.frames, n = F.length; if (rp.play) { rp.t += dt * rp.speed; if (rp.t >= rp.t1) { rp.t = rp.t1; rp.play = false; if (rp.rec) rpVideoStop(); rpUI(); } }
    let i = Math.min(rp.i, n - 2); if (F[i][0] > rp.t) i = 0; while (i < n - 2 && F[i + 1][0] < rp.t) i++; rp.i = i;
    const A = F[i], B = F[i + 1], u = Math.max(0, Math.min(1, (rp.t - A[0]) / Math.max(1e-3, B[0] - A[0])));
    rpRec.cars.forEach((c, k) => { const o = 1 + k * RP_N, L = j => A[o + j] + (B[o + j] - A[o + j]) * u;
      const p0 = c.p; c.p = [L(0), L(1), L(2)]; let qa = [0, 1, 2, 3].map(j => A[o + 3 + j]), qb = [0, 1, 2, 3].map(j => B[o + 3 + j]); if (qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3] < 0) qb = qb.map(x => -x);
      const q = qa.map((x, j) => x + (qb[j] - x) * u), l = Math.hypot(...q) || 1; c.q = q.map(x => x / l); c.steerAng = L(7);
      const fl = A[o + 8] | 0; if (fl & 1 && !(c.nitroT > 0) && rp.play && rp.speed > 0 && rp.speed <= 2) nitroFx(c); c.nitroT = fl & 1 ? 0.1 : 0; c.brakeLight = !!(fl & 2); c.out = !!(fl & 4); c.v = V.mul(c.forward(), L(9));
      const sp = Math.hypot(c.p[0] - p0[0], c.p[2] - p0[2]) * Math.sign(L(9) || 1); for (const w of c.W) { w.spin += sp / (w.radius || 0.3); w.len = L(10) || 0.3; } });
    for (const c of rpRec.cars) if (c.boostT > 0) c.boostT -= dt;
    for (const c of rpRec.cars) if (c.nitroT > 0 && !c.out) { const tc = c._tint || (c._tint = (hexRGB(carCol(c)) || [255, 140, 30]).map(x => x / 255)); fx.flame(V.add(c.p, BRR.mv(c.R, c.def.nitro || [0, 0.4, c.def.box.c[2] + c.def.box.h[2]])), V.mul(c.forward(), -4), c.v, tc, (c.boostT || 0) > 0 ? 1.7 : 1.2); }
    rpRec.cars.forEach((c, k) => fx.car(c, dt * (rp.play ? rp.speed : 0), 'rp' + k)); fx.update(dt * (rp.play ? rp.speed : 0));
    $('rp_time').value = String(Math.round((rp.t - rp.t0) / Math.max(0.01, rp.t1 - rp.t0) * 1000)); $('rp_clock').textContent = fmt(rp.t - rp.t0);
  }
  function rpCamera(dt) {   // la cámara sigue al coche elegido (con la del modo elegido; por defecto, las de televisión del original)
    const h = humans[0], c = rpRec.cars[rp.target] || h.car, fh = { i: 1, car: c, cam: h.cam, camMode: rp.cam, inp: {}, race: h.race };
    updateCamera(fh, dt * Math.max(0.25, rp.play ? rp.speed : 1));
  }
  const RP_CAMS = ['tv', 'cerca', 'lejos', 'alta', 'cenital', 'capo'];
  function rpUI() {
    if (!rp) return; $('rp_play').textContent = rp.play ? '⏸' : '▶'; $('rp_speed').textContent = (rp.speed < 1 ? '½' : rp.speed) + '×';
    $('rp_cam').textContent = '🎥 ' + (CAM_N[rp.cam] || rp.cam); const c = rpRec.cars[rp.target], hh = humans.find(x => x.car === c), r = rivals.find(x => x.car === c);
    $('rp_car').textContent = rpRec.names ? rpRec.names[rp.target] || '' : hh ? (humans.length > 1 ? NAMES[hh.i] : 'Tú') : r ? (r.name && !r.isAI ? r.name : c.teamName || ('Equipo ' + TEAM[c.team].n)) : '';
    $('rp_rec').textContent = rp.rec ? '⏹ Parar vídeo' : '⏺ Grabar vídeo'; $('rp_rec').classList.toggle('on', !!rp.rec);
  }
  function rpSeek(d) { rp.t = Math.max(rp.t0, Math.min(rp.t1, rp.t + d)); rp.i = 0; if (fx) fx.reset(); humans[0].cam.init = false; }
  function rpVideoStart() {   // vídeo de lo que se ve (desde donde está la repetición hasta el final o hasta que se pare)
    try { const st = canvas.captureStream(30); try { if (audio && audio.ctx && audio.gMaster) { const d = audio.ctx.createMediaStreamDestination(); audio.gMaster.connect(d); d.stream.getAudioTracks().forEach(t => st.addTrack(t)); rp.aDest = d; } } catch (e) { }
      const mt = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)); if (!mt) throw new Error('Este navegador no puede grabar vídeo');
      const mr = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: 8e6 }), chunks = []; mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = () => { const b = new Blob(chunks, { type: 'video/webm' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'BigRedReport_' + lvl.name + '_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.webm'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
      mr.start(500); rp.rec = mr; rp.play = true; if (rp.t >= rp.t1 - 0.1) rpSeek(-1e9); } catch (e) { $('rp_clock').textContent = e.message; }
    rpUI();
  }
  function rpVideoStop() { const mr = rp && rp.rec; if (!mr) return; rp.rec = null; try { mr.stop(); } catch (e) { } try { if (rp.aDest && audio.gMaster) audio.gMaster.disconnect(rp.aDest); } catch (e) { } rpUI(); }
  (function rplSetup() {
    $('rpl_close').onclick = () => { $('rplist').hidden = true; };
    $('rpl_imp').onclick = () => $('rpl_file').click();
    $('rpl_file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await rpImport(f); rpRenderList(); } catch (x) { $('rpl_body').insertAdjacentHTML('afterbegin', '<p class="small" style="color:#ff6a5a">' + esc(x.message || x) + '</p>'); } };
    $('r_rpsave').onclick = async () => { const b = $('r_rpsave'); b.disabled = true; try { await rpSave(); b.textContent = '✓ Repetición guardada'; } catch (x) { b.disabled = false; b.textContent = 'No se ha podido guardar'; } };
  })();
  (function rpSetup() {
    const bar = document.createElement('div'); bar.id = 'replaybar'; bar.hidden = true;
    bar.innerHTML = `<div class="rpt"><b>REPETICIÓN</b> <span id="rp_clock">0:00.00</span></div><input type="range" id="rp_time" min="0" max="1000" value="0">
      <div class="rpb"><button id="rp_back" title="Atrás 10 s">⏪</button><button id="rp_play">⏸</button><button id="rp_fwd" title="Adelante 10 s">⏩</button><button id="rp_speed">1×</button>
      <button id="rp_prev" title="Coche anterior">◀</button><span id="rp_car"></span><button id="rp_next" title="Coche siguiente">▶</button><button id="rp_cam"></button><button id="rp_rec"></button><button id="rp_save" title="Guardar repetición">💾</button><button id="rp_exit">✕ Salir</button></div>`;
    document.body.appendChild(bar);
    const $b = id => bar.querySelector('#' + id);
    $b('rp_play').onclick = () => { rp.play = !rp.play; if (rp.play && rp.t >= rp.t1) rpSeek(-1e9); rpUI(); };
    $b('rp_back').onclick = () => rpSeek(-10); $b('rp_fwd').onclick = () => rpSeek(10);
    $b('rp_speed').onclick = () => { const S = [0.25, 0.5, 1, 2, 4], i = S.indexOf(rp.speed); rp.speed = S[(i + 1) % S.length]; rpUI(); };
    $b('rp_prev').onclick = () => { rp.target = (rp.target - 1 + rpRec.cars.length) % rpRec.cars.length; humans[0].cam.init = false; rpUI(); };
    $b('rp_next').onclick = () => { rp.target = (rp.target + 1) % rpRec.cars.length; humans[0].cam.init = false; rpUI(); };
    $b('rp_cam').onclick = () => { rp.cam = RP_CAMS[(RP_CAMS.indexOf(rp.cam) + 1) % RP_CAMS.length]; humans[0].cam.init = false; rpUI(); };
    $b('rp_rec').onclick = () => rp.rec ? rpVideoStop() : rpVideoStart();
    $b('rp_exit').onclick = () => rpClose();
    $b('rp_save').onclick = async () => { const b = $b('rp_save'); b.disabled = true; try { await rpSave(); b.textContent = '✓'; } catch (e) { b.textContent = '✗'; b.disabled = false; } };
    $b('rp_time').oninput = e => { rp.t = rp.t0 + (+e.target.value / 1000) * (rp.t1 - rp.t0); rp.i = 0; if (fx) fx.reset(); };
    addEventListener('keydown', e => { if (state !== 'replay' || !rp) return; const k = e.code;
      if (k === 'Space') { e.preventDefault(); $b('rp_play').onclick(); } else if (k === 'ArrowLeft') rpSeek(-5); else if (k === 'ArrowRight') rpSeek(5);
      else if (k === 'ArrowUp') $b('rp_next').onclick(); else if (k === 'ArrowDown') $b('rp_prev').onclick(); else if (k === 'KeyC') $b('rp_cam').onclick(); else if (k === 'Escape') rpClose(); }, true);
  })();

  // ---------- reto semanal: cada semana (de lunes a domingo) el mismo circuito, vehículo, hora y clima para todos, con su clasificación ----------
  let reto = null;   // reto en curso (contrarreloj con esas condiciones)
  function retoWeek(now = Date.now()) {
    const MON = Date.UTC(2024, 0, 1), W = 7 * 864e5, k = Math.floor((now - MON) / W);   // 1-ene-2024 fue lunes
    let x = (k * 2654435761) >>> 0; const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
    // circuitos originales y los del Grand Prix; el vehículo, uno de los permitidos en ese circuito (en el GP, el GT Racer)
    if (!front || !(front.tracks || []).some(t => t.builtin && t.kind === 'gp')) return null;   // la lista aún no está completa: saldría otro circuito
    const T = front.tracks.filter(t => !t.custom ? files.has(t.id + '.LEV') : t.builtin && t.kind === 'gp' && !/brrgp-monaco$/.test(t.id)).filter(t => !t.nuevo || k >= (t.nuevo.reto || 156));   /* (Mónaco, fuera: con otro circuito en la lista cambiaría el reto de esta semana; los mapas nuevos entran a partir del 28 de diciembre) */ if (!T.length) return null;
    const t = T[Math.floor(rnd() * T.length)];
    const all = BRR.VEHICLES.filter(n => files.has(n + '.VHC') && !/HELI|COPTER|UFO/.test(n)), own = t.kind === 'gp' ? GP_CARS.slice() : (t.cars || []).filter(n => all.includes(n));
    const veh = own.length ? own[Math.floor(rnd() * own.length)] : 'JEEP'; rnd();
    const laps = /^(gp|f1|kanjo)$/.test(t.kind) ? 1 : 1 + (k % 2);   // los de Grand Prix, F1 y Kanjo son largos: siempre 1 vuelta; los demás, una semana 1 y la siguiente 2 (igual para todos)
    const H = ['dia', 'manana', 'tarde', 'noche', 'original'], C = ['despejado', 'despejado', 'nublado', 'niebla', 'lluvia', 'nieve'];
    return { k, id: 'RETOL' + k + (t.kind === 'gp' ? 'n1' : '') + (k === 156 ? 'm' : '') + (recId(t.id) !== t.id ? 'v2' : '') + (k >= 158 ? 'p' + T.length : ''),   /* (p: cuántos circuitos entran esa semana; con otra versión del juego puede tocar otro distinto) */   /* (m: esa semana, quien no haya actualizado corre otro circuito; así no se mezclan los tiempos) */   /* (n: circuitos del Grand Prix rehechos; n1: además, a 1 vuelta, sin mezclarse con los tiempos a 2) */   /* clasificación nueva desde que son a 1-2 vueltas (no se mezclan con las de 3) */ level: t.id, track: t, veh, hora: H[Math.floor(rnd() * H.length)], clima: /SNOW/.test(t.id) ? 'nieve' : C[Math.floor(rnd() * C.length)], laps, ends: MON + (k + 1) * W };   // cuenta el tiempo total de la carrera
  }
  const HORA_N = { original: 'Original', manana: 'Amanecer', dia: 'Mediodía', tarde: 'Atardecer', noche: 'Noche' }, CLIMA_N = { despejado: 'Despejado', nublado: 'Nublado', niebla: 'Niebla', lluvia: 'Lluvia', nieve: 'Nieve' };
  async function retoPodium() {   // al acabar cada reto: si quedaste entre los tres primeros, logro
    try { const w = retoWeek(); if (!w || !BRR.cloud) return; const done = JSON.parse(ST.get('brr_retopod') || '{}'); let ch = false;
      for (let k = w.k - 1; k >= w.k - 4; k--) { const nv = [...ST.keys()].find(q => new RegExp('^brr_lb_RETOL' + k + '(n1)?(v2)?p\\d+$').test(q)), id = nv ? nv.slice(7) : 'RETOL' + k + (lbLocal('RETOL' + k + 'v2').length ? 'v2' : lbLocal('RETOL' + k + 'n1m').length ? 'n1m' : lbLocal('RETOL' + k + 'm').length ? 'm' : lbLocal('RETOL' + k + 'n1').length ? 'n1' : lbLocal('RETOL' + k + 'n').length ? 'n' : ''); if (done[id] || !lbLocal(id).length) continue; const L = await BRR.cloud.lbGet(id); if (!L || !L.online) continue;
        const by = new Map(); for (const r of (L.rows || [])) { const kk = r.pid || r.name; const o = by.get(kk); if (!o || r.lap < o.lap) by.set(kk, r); }
        const rank = [...by.values()].sort((a, b) => a.lap - b.lap).findIndex(r => r.pid === BRR.cloud.id); done[id] = rank >= 0 ? rank + 1 : 99; ch = true; if (rank >= 0 && rank < 3) achUnlock('reto_top3'); }
      if (ch) ST.set('brr_retopod', JSON.stringify(done)); } catch (e) { } }
  setTimeout(retoPodium, 15000);
  async function retoOpen() {
    const w = retoWeek(); if (!w) return; $('reto').hidden = false; const left = w.ends - Date.now(), d = Math.floor(left / 864e5), hh = Math.floor(left % 864e5 / 36e5);
    $('rt_body').innerHTML = `<img class="rtimg" alt="" src="${(w.track && (w.veh === 'F1' ? conF1(w.track) : w.track).view) || ''}"><div class="rtgrid"><span>Circuito</span><b data-notr>${esc(tname(w.track))}${w.track && w.track.custom ? '' : ' · ' + esc(w.level)}</b><span>Vehículo</span><b>${esc(VEH_NAMES[w.veh] || w.veh)}</b><span>Vueltas</span><b>${w.laps} (cuenta el tiempo total)</b>
      <span>Condiciones</span><b><span>${HORA_N[w.hora]}</span> · <span>${CLIMA_N[w.clima]}</span></b><span>Termina en</span><b>${d} d ${hh} h</b></div><label class="row">Clasificación del reto</label><table class="lbt" id="rt_lb"><tr><td>Cargando…</td></tr></table>`;
    setTimeout(() => navFocusFirst($('reto')), 0);
    try { const L = await BRR.cloud.lbGet(w.id), me = BRR.cloud.id, mine = lbLocal(w.id).map(r => ({ ...r, pid: me })), by = new Map(); for (const r of (L.rows || []).concat(mine)) { const k = (r.pid || r.name) + '|' + (r.veh || ''); const o = by.get(k); if (!o || r.lap < o.lap) by.set(k, r); } const rows = [...by.values()].sort((a, b) => a.lap - b.lap).slice(0, 10);
      $('rt_lb').innerHTML = rows.length ? rows.map((r, i) => `<tr${r.pid === me ? ' class="me"' : ''}><td>${i + 1}. ${esc(r.name || 'Piloto')}</td><td>${fmt(r.lap)}</td></tr>`).join('') : (L.online ? '<tr><td>Nadie lo ha corrido todavía. ¡Sé el primero!</td></tr>' : '<tr><td>Sin conexión</td></tr>'); } catch (e) { const m2 = lbLocal(w.id); $('rt_lb').innerHTML = m2.length ? m2.map((r, i) => `<tr class="me"><td>${i + 1}. ${esc(r.name || 'Tú')}</td><td>${fmt(r.lap)}</td></tr>`).join('') + '<tr><td class="small">Sin conexión: solo tus tiempos</td></tr>' : '<tr><td>Sin conexión</td></tr>'; }
  }
  $('rt_close').onclick = () => { $('reto').hidden = true; };
  $('reto').onclick = e => { if (e.target.id === 'reto') $('reto').hidden = true; };
  $('rplist').onclick = e => { if (e.target.id === 'rplist') $('rplist').hidden = true; };
  $('rt_go').onclick = () => retoGo();
  function retoGo() { const w = retoWeek(); if (!w) return; $('reto').hidden = true; if (audio) audio.init();
    reto = { ...w, prev: { hora: opt.hora, clima: opt.clima, ghost: opt.ghost } }; opt.hora = w.hora; opt.clima = w.clima;
    tourMode = false; ttMode = true; freeMode = false; kjLibre = false; crazyPick = 'normal'; startRace(w.level, w.veh, opt.team || 1, w.laps, 1); }
  // recuadro del reto semanal en el menú principal (debajo de novedades y chat): circuito, vehículo, podio y botón para correrlo
  async function retoHome() { const el = $('h_reto'); if (!el) return; let w = null; try { w = retoWeek(); } catch (e) { } if (!w) { el.hidden = true; return; }
    const left = w.ends - Date.now(), d = Math.floor(left / 864e5), hh = Math.floor(left % 864e5 / 36e5);
    const head = `<h4>⭐ Reto semanal</h4><div class="rtw"><b data-notr>${esc(tname(w.track))}</b> · <b>${esc(VEH_NAMES[w.veh] || w.veh)}</b> · ${w.laps} <span>${w.laps > 1 ? 'vueltas' : 'vuelta'}</span> · <span>${HORA_N[w.hora]}</span> · <span>${CLIMA_N[w.clima]}</span><br><span>Termina en</span> ${d} d ${hh} h</div>`;
    const foot = '<div class="rtbtns"><button class="go" id="hr_go">🏁 Correr el reto</button><button id="hr_more" title="Ver el reto y la clasificación completa">Ver más</button></div>';
    const paint = list => { el.innerHTML = head + list + foot; el.hidden = false; $('hr_go').onclick = () => retoGo(); $('hr_more').onclick = () => go('reto'); };
    paint('<ol><li><span>Cargando…</span></li></ol>');
    const me = BRR.cloud && BRR.cloud.id, mine = lbLocal(w.id).map(r => ({ ...r, pid: me })); let rows = mine, online = false;
    try { if (BRR.cloud) { const L = await Promise.race([BRR.cloud.lbGet(w.id), new Promise(r => setTimeout(() => r(null), 8000))]); online = !!(L && L.online); rows = ((L && L.rows) || []).concat(mine); } } catch (e) { }
    const by = new Map(); for (const r of rows) { const k = r.pid || r.name; const o = by.get(k); if (!o || r.lap < o.lap) by.set(k, r); }
    const top = [...by.values()].sort((a, b) => a.lap - b.lap).slice(0, 3), M = ['🥇', '🥈', '🥉'];
    paint(top.length ? '<ol>' + top.map((r, i) => `<li${r.pid && r.pid === me ? ' class="me"' : ''}><i>${M[i]}</i><span data-notr>${esc(r.name || 'Piloto')}</span><b>${fmt(r.lap)}</b></li>`).join('') + '</ol>'
      : `<ol><li><span>${online ? 'Nadie lo ha corrido todavía. ¡Sé el primero!' : 'Sin conexión'}</span></li></ol>`); }
  setTimeout(retoHome, 3000);
  function retoEnd() { if (!reto) return; Object.assign(opt, { hora: reto.prev.hora, clima: reto.prev.clima }); save(); reto = null; }

  // ---------- garaje: solo estética (los coches son los que son): ruedas, color del turbo, neones debajo del coche y tintado de ventanas ----------
  const GLASS = { normal: null, oscuro: 0.45, negro: 0.18, color: 'c' };
  // lo del garaje de un coche: el tuyo sale de las opciones; el de los demás (online) y el de la IA llega en sus datos
  // cada vehículo guarda su propio aspecto (opt.garVeh[VEHÍCULO]); lo que había antes (para todos) sirve de punto de partida
  let garSel = null;
  function garCfg(veh) { const A = opt.garVeh || (opt.garVeh = {}); if (!A[veh]) A[veh] = { rim: opt.rim || 'orig', rimSize: opt.rimSize || 17, rimCol: opt.rimCol || 'plata', neon: opt.neon || 'no', neonCol: opt.neonCol || '#00e5ff', glass: opt.glass || 'normal', glassCol: opt.glassCol || '#46607a', turboCol: opt.turboCol || null, lightCol: opt.lightCol || 'normal' }; return A[veh]; }
  let garT = 0; const GC = () => garCfg(garSel), garSave = () => { save(); clearTimeout(garT); garT = setTimeout(garPreview, 120); };
  const garMine = (veh = opt.vehicle) => ({ ...BRR.garLimpia(veh, garCfg(veh)), paint: opt.paint || null });
  function garRandom(si) {   // un aspecto al azar para la IA (a veces tuneado, a veces de serie)
    const pick = a => a[Math.random() * a.length | 0], hue = Math.random() * 360, tuned = si || Math.random() < 0.55;
    return { rim: tuned ? pick(['malla', 'radios5', 'multi', 'estrella', 'disco', 'acero']) : 'orig', rimSize: pick([15, 16, 17, 17, 18, 19]), rimCol: pick(['plata', 'plata', 'negro', 'gris', 'oro', 'bronce', 'blanco', 'carro']),
      neon: tuned && Math.random() < 0.35 ? 'si' : 'no', neonCol: hslHex(hue, 1, 0.55), low: tuned ? pick([0, 3, 3, 6]) : 0, camber: tuned ? pick([0, 0, 3, 6]) : 0, finish: pick(['normal', 'normal', 'metal', 'mate']), stripes: tuned && Math.random() < 0.25 ? pick(['doble', 'ancha']) : 'no', stripeCol: pick(['#f2f2ee', '#111111', '#e02020']), glass: tuned ? pick(['normal', 'oscuro', 'negro', 'normal']) : 'normal', glassCol: '#46607a', turboCol: null, lightCol: pick(['normal', 'normal', 'blanca', 'intermedia', 'amarilla']) };
  }
  function garGlass(G = garMine()) {   // color de los cristales (null = el de siempre)
    const g = G.glass || 'normal'; if (!GLASS[g] && g !== 'color' || g === 'normal') return null; const base = hexRGB(G.glassCol || '#46607a') || [70, 96, 122];
    return g === 'color' ? base : [70, 92, 122].map(x => Math.round(x * GLASS[g]));
  }
  function garApply(c, G = garMine()) {   // al empezar la carrera
    if (!c || !G) return; G = BRR.garLimpia(c.def.name, G); c.gar = G; if (G.turboCol && hexRGB(G.turboCol)) c._tint = hexRGB(G.turboCol).map(x => x / 255);
    { const nc = G.neonCol === 'carro' ? carCol(c) : G.neonCol || '#00e5ff'; c.neon = G.neon === 'si' && hexRGB(nc) ? hexRGB(nc).map(x => x / 255) : null; }   /* 'carro': del color del coche */ c.lightT = { blanca: 1, intermedia: 2, amarilla: 3 }[G.lightCol] || 0; c.neonK = Math.max(0.1, Math.min(1.4, (G.neonInt ?? 70) / 100));
  }
  // neones: luz de color bajo la carrocería (la pinta el sombreador sobre lo que haya debajo). Los ocho coches más cercanos a la cámara
  function neonFrame(cam) { const L = []; if (!opt.noNeon) for (const c of [...humans.map(h => h.car), ...rivals.map(r => r.car)]) { if (!c || !c.neon || c.out || !c.def.box) continue; const d = Math.hypot(c.p[0] - cam[0], c.p[1] - cam[1], c.p[2] - cam[2]); if (d > 160) continue;   /* opción «Sin neones»: no se ven los de nadie */
      const b = c.def.box, R = visR(c); L.push({ d, p: V.add(c.p, BRR.mv(R, [b.c[0] || 0, b.c[1] - b.h[1] + .12, b.c[2]])), f: BRR.mv(R, [0, 0, 1]), r: BRR.mv(R, [1, 0, 0]), l: Math.max(.35, b.h[2] - .12), w: Math.max(.22, b.h[0] - .06), c: c.neon, k: (c.neonK ?? .7) / .7 * (1 - Math.max(0, d - 110) / 50) }); }
    R.neones = L.sort((a, b) => a.d - b.d).slice(0, 8); }
  // vista previa del garaje: el coche elegido girando (se puede girar arrastrando), con los cambios aplicados al momento
  let grThumb = null, grKey = '', grA = 0.7, grRun = false, grDrag = null, grTab = 'ruedas', grRimT = 0;
  async function garPreview() {
    const v = garSel, G = garMine(v), key = v + JSON.stringify(G); if (key === grKey || !orig) return; grKey = key;
    try { const t = await orig.h.carThumb(v, opt.team || 1, opt.level || 'CITY1', opt.paint, G); if (grKey === key) grThumb = t; } catch (e) { }
    if (!grRun) { grRun = true; const step = () => { if ($('garage').hidden) { grRun = false; return; }
        if (grThumb) { if (grDrag == null) grA += 0.012; const cv = $('gr_car'), g = cv.getContext('2d'), im = grThumb.frame(grA, 640); g.clearRect(0, 0, cv.width, cv.height); const sz = Math.min(cv.width, cv.height * 1.3); g.drawImage(im, (cv.width - sz) / 2, (cv.height - sz) / 2, sz, sz);
          const N = garMine(garSel), luz = (c, a, r) => { const gr = g.createRadialGradient(0, 0, 4, 0, 0, cv.width * r); gr.addColorStop(0, c + a); gr.addColorStop(1, c + '00'); g.globalCompositeOperation = 'destination-over'; g.save(); g.translate(cv.width / 2, cv.height * 0.74); g.scale(1, 0.34); g.fillStyle = gr; g.fillRect(-cv.width, -cv.height * 2, cv.width * 2, cv.height * 4); g.restore(); g.globalCompositeOperation = 'source-over'; };
          if (N.neon === 'si') { const nc = !N.neonCol ? '#00e5ff' : /^#[0-9a-f]{6}$/i.test(N.neonCol) ? N.neonCol : /^#[0-9a-f]{6}$/i.test(N.paint || '') ? N.paint : (TEAM[opt.team || 1] || {}).c || '#00e5ff'; grThumb.neon(grA, g, (cv.width - sz) / 2, (cv.height - sz) / 2, sz, nc, .35 + (N.neonInt ?? 70) / 108); } else luz('#000000', '88', 0.4); }
        setTimeout(() => requestAnimationFrame(step), 40); }; step(); }
  }
  { const cv = $('gr_car'); cv.onpointerdown = e => { grDrag = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (x) { } }; cv.onpointermove = e => { if (grDrag == null) return; grA += (e.clientX - grDrag) * 0.012; grDrag = e.clientX; }; cv.onpointerup = cv.onpointercancel = () => { grDrag = null; }; }
  // apartados y controles: cada uno dice qué necesita el vehículo (necesita: letras de BRR.garApto); lo que no le va, no sale
  const GAR_COL = ['#111111', '#f2f2ee', '#8a9099', '#e02020', '#ff8c1e', '#ffd23f', '#2fbf4a', '#00e5ff', '#1f5fe0', '#8a35e0', '#ff4fb0'];
  const GAR_UI = [
    { id: 'ruedas', ico: '🛞', t: 'Ruedas', c: [
      { k: 'rim', n: 'Llantas', que: 'r', tipo: 'llantas' },
      { k: 'rimCol', n: 'Color de la llanta', que: 'r', si: G => (G.rim || 'orig') !== 'orig', tipo: 'color', cols: () => Object.keys(RIM_COLS).map(k => [k, '#' + RIM_COLS[k].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')]), coche: 'carro' },
      { k: 'rimSize', n: 'Tamaño de la llanta', que: 'r', si: G => (G.rim || 'orig') !== 'orig', num: 1, def: 17, op: [15, 16, 17, 18, 19].map(v => [v, v + '"']) },
      { k: 'low', n: 'Altura', que: 'b', num: 1, def: 0, op: [[0, 'De serie'], [3, 'Baja'], [6, 'Muy baja'], [9, 'Al suelo']] },
      { k: 'camber', n: 'Caída de ruedas', que: 'b', num: 1, def: 0, op: [[0, 'Sin caída'], [3, '3°'], [6, '6°'], [10, '10°']] }] },
    { id: 'pintura', ico: '🎨', t: 'Pintura', c: [
      { k: 'finish', n: 'Acabado de la pintura', def: 'normal', op: [['normal', 'Brillante'], ['mate', 'Mate'], ['metal', 'Metalizado'], ['perla', 'Perlado']] },
      { k: 'tone2', n: 'Dos tonos', que: 'tk', def: 'no', op: v => [['no', 'Un solo color'], ...(BRR.garApto(v, 't') ? [['techo', 'Techo']] : []), ...(BRR.garApto(v, 'k') ? [['capo', 'Capó']] : []), ...(BRR.garApto(v, 't') && BRR.garApto(v, 'k') ? [['ambos', 'Techo y capó']] : [])] },
      { k: 'tone2Col', n: 'Segundo color', que: 'tk', si: G => (G.tone2 || 'no') !== 'no', tipo: 'color', def: '#111111' },
      { k: 'stripes', n: 'Franjas de carreras', que: 'f', def: 'no', op: [['no', 'Sin franjas'], ['doble', 'Dos franjas'], ['ancha', 'Una franja ancha']] },
      { k: 'stripeCol', n: 'Color de las franjas', que: 'f', si: G => (G.stripes || 'no') !== 'no', tipo: 'color', def: '#f2f2ee' },
      { tipo: 'nota', n: 'El color principal y el escudo se eligen en «Piloto y escudería».' }] },
    { id: 'luces', ico: '💡', t: 'Cristales y luces', c: [
      { k: 'glass', n: 'Ventanas', que: 'c', def: 'normal', op: [['normal', 'Normales'], ['oscuro', 'Tintadas'], ['negro', 'Muy oscuras'], ['color', 'De color']] },
      { k: 'glassCol', n: 'Color de los cristales', que: 'c', si: G => G.glass === 'color', tipo: 'color', def: '#46607a' },
      { k: 'lightCol', n: 'Faros', que: 'l', def: 'normal', op: [['normal', 'Originales'], ['blanca', 'Blancas (xenón)'], ['intermedia', 'Blanco cálido'], ['amarilla', 'Amarillas']] }] },
    { id: 'neon', ico: '🌈', t: 'Neones y turbo', c: [
      { k: 'neon', n: 'Neones', que: 'n', def: 'no', op: [['no', 'Sin neones'], ['si', 'Con neones']] },
      { k: 'neonCol', n: 'Color del neón', que: 'n', si: G => G.neon === 'si', tipo: 'color', coche: 'carro', def: '#00e5ff' },
      { k: 'neonInt', n: 'Intensidad', que: 'n', si: G => G.neon === 'si', tipo: 'barra', min: 15, max: 140, def: 70 },
      { tipo: 'todos', n: 'Neones en todos', que: 'n' },
      { k: 'turboCol', n: 'Color del turbo', tipo: 'color', coche: null, def: null }] }];
  const garVale = (c, v, G) => (!c.que || [...c.que].some(q => BRR.garApto(v, q))) && (!c.si || c.si(G));
  const garLista = () => { const all = BRR.VEHICLES.filter(n => files.has(n + '.VHC')).concat(Object.keys(BRR.CUSTOM_CARS || {}).filter(n => files.has(BRR.CUSTOM_CARS[n].base + '.VHC'))); if (!all.includes(garSel)) garSel = all.includes(opt.vehicle) ? opt.vehicle : all[0]; return all; };
  function garPon(k, v) { GC()[k] = v; garSave(); const y = $('gr_body').scrollTop, id = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.g : null; garRender(); $('gr_body').scrollTop = y; if (id) { const e = [...$('gr_body').querySelectorAll('[data-g]')].find(x => x.dataset.g === id); if (e) e.focus({ preventScroll: true }); }
    if (k === 'rim' && v !== 'orig') achUnlock('t_llantas'); if (k === 'neon' && v === 'si') achUnlock('t_neon'); if (k === 'glass' && v !== 'normal') achUnlock('t_cristal'); }
  function garRender() {
    const all = garLista(), v = garSel, G = garMine(v), C0 = GC();
    if ($('gr_vsel').options.length !== all.length) $('gr_vsel').innerHTML = all.map(n => `<option value="${n}">${esc(VEH_NAMES[n] || n)}</option>`).join(''); $('gr_vsel').value = v;
    const T = GAR_UI.filter(t => t.c.some(c => c.tipo !== 'nota' && garVale(c, v, G))); if (!T.some(t => t.id === grTab)) grTab = T[0].id;
    $('gr_tabs').innerHTML = T.map(t => `<button data-t="${t.id}" data-g="t_${t.id}" class="${t.id === grTab ? 'on' : ''}"><span>${t.ico}</span> <span>${t.t}</span></button>`).join(''); for (const b of $('gr_tabs').children) b.onclick = () => { grTab = b.dataset.t; garRender(); const n = [...$('gr_tabs').children].find(x => x.dataset.t === grTab); if (n) n.focus({ preventScroll: true }); $('gr_body').scrollTop = 0; };
    const L = T.find(t => t.id === grTab).c.filter(c => garVale(c, v, G)), body = $('gr_body'); body.innerHTML = '';
    for (const c of L) { const val = G[c.k] ?? c.def, d = document.createElement('div'); d.className = 'grsec'; body.append(d); if (c.tipo === 'nota') { d.innerHTML = `<p class="small">${c.n}</p>`; continue; } d.innerHTML = `<b>${c.n}</b><div class="grops"></div>`; const o = d.lastChild;
      const bot = (cls, on, id, fn) => { const b = document.createElement('button'); b.className = cls + (on ? ' on' : ''); b.dataset.g = c.k + '_' + id; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = fn; o.append(b); return b; };
      if (c.tipo === 'color') { const cols = c.cols ? c.cols() : GAR_COL.map(x => [x, x]); if ('coche' in c) { const b = bot('grchip', val === c.coche, 'coche', () => garPon(c.k, c.coche)); b.textContent = 'Como el coche'; }
        for (const [id, hex] of cols) bot('grsw', val === id, id, () => garPon(c.k, id)).style.background = hex;
        if (!c.cols) { const i = document.createElement('input'), propio = val && val !== c.coche && !cols.some(x => x[0] === val); i.type = 'color'; i.dataset.g = c.k + '_libre'; i.title = 'Otro color'; i.className = propio ? 'on' : ''; i.value = /^#[0-9a-f]{6}$/i.test(val || '') ? val : '#ff8c1e'; i.oninput = () => { C0[c.k] = i.value; garSave(); }; i.onchange = () => garPon(c.k, i.value); o.append(i); } }
      else if (c.tipo === 'barra') { const i = document.createElement('input'); i.type = 'range'; i.min = c.min; i.max = c.max; i.step = 5; i.value = val; i.dataset.g = c.k; i.oninput = () => { C0[c.k] = +i.value; garSave(); }; o.append(i); }
      else if (c.tipo === 'todos') { for (const [t, x] of [['Encender en todos', 'si'], ['Apagar en todos', 'no']]) { bot('grchip', false, x, () => { for (const k of all) garCfg(k).neon = x; garPon('neon', x); }).textContent = t; } }
      else if (c.tipo === 'llantas') { o.classList.add('grrims'); const tok = ++grRimT, col = G.rimCol === 'carro' ? (hexRGB(opt.paint) || [200, 40, 30]).map(x => x / 255) : RIM_COLS[G.rimCol] || RIM_COLS.plata, pend = [];
        for (const st in RIM_STYLES) { const b = bot('grrim', st === (val || 'orig'), st, () => garPon('rim', st)); if (st === 'orig') b.innerHTML = '<span class="grorig">🛞</span>'; else { const cv = document.createElement('canvas'); cv.width = cv.height = 72; b.append(cv); pend.push([st, cv]); } const n = document.createElement('small'); n.textContent = RIM_STYLES[st]; b.append(n); }
        const sig = () => { if (tok !== grRimT || $('garage').hidden || !pend.length || !R) return; const [st, cv] = pend.shift(); try { const m = rimMesh(0.3, 0.1, 1, st, col, RIM_SIZES[G.rimSize] || 0.7); if (!R.L) R.setEnvironment([-0.35, 0.75, 0.55], [0.62, 0.7, 0.82]); R.thumb(m, { size: 144, yaw: Math.PI / 2 - 0.42, pitch: -0.08, dist: 1.32, target: [0, 0, 0], canvas: cv }); R.free(m); } catch (e) { } setTimeout(sig, 0); }; setTimeout(sig, 0); }
      else { for (const [x, t] of typeof c.op === 'function' ? c.op(v) : c.op) { bot('grchip', String(val) === String(x), x, () => garPon(c.k, x)).textContent = t; } } }
    setTimeout(garPreview, 0);
  }
  const garVeh = d => { const L = garLista(); garSel = L[(L.indexOf(garSel) + d + L.length) % L.length]; garRender(); };
  $('gr_close').onclick = () => { $('garage').hidden = true; };
  $('gr_vsel').onchange = () => { garSel = $('gr_vsel').value; garRender(); }; $('gr_prev').onclick = () => garVeh(-1); $('gr_next').onclick = () => garVeh(1);
  $('garage').onclick = e => { if (e.target.id === 'garage') $('garage').hidden = true; };
  $('gr_serie').onclick = () => { opt.garVeh[garSel] = { rim: 'orig', rimSize: 17, rimCol: 'plata', neon: 'no', neonCol: '#00e5ff', glass: 'normal', glassCol: '#46607a', turboCol: null, lightCol: 'normal' }; garSave(); garRender(); };
  $('gr_azar').onclick = () => { const A = garRandom(true), est = Object.keys(RIM_STYLES).filter(k => k !== 'orig'), al = a => a[Math.random() * a.length | 0]; Object.assign(GC(), A, { rim: al(est), tone2: al(['no', 'no', 'techo', 'capo', 'ambos']), tone2Col: al(GAR_COL), stripeCol: al(GAR_COL) }); garSave(); garRender(); };
  $('gr_todos').onclick = () => { const b = $('gr_todos'), G = GC(); if (!b.dataset.si) { b.dataset.si = 1; b.textContent = '¿Seguro? Pulsa otra vez'; setTimeout(() => { delete b.dataset.si; b.textContent = 'Copiar a todos los vehículos'; }, 3500); return; } for (const k of garLista()) opt.garVeh[k] = { ...G }; delete b.dataset.si; garSave(); b.textContent = '✓ Copiado'; setTimeout(() => { if (!b.dataset.si) b.textContent = 'Copiar a todos los vehículos'; }, 2500); };

  // ---------- llantas del garaje: ruedas hechas aquí (neumático + llanta) con estilos genéricos y tamaños de 15" a 19" ----------
  // el tamaño total de la rueda no cambia (la física es la misma): una llanta más grande deja menos goma (perfil más bajo)
  const RIM_STYLES = { orig: 'Originales', malla: 'Malla (cruzada)', radios5: '5 radios', multi: 'Radios finos', estrella: 'Estrella partida', disco: 'Disco', acero: 'De acero',
    jdm6: '6 radios gruesos (JDM)', ysp: 'Radios en Y (deportiva)', doble5: '5 radios dobles (años 2000)', comp10: 'Competición (10 radios)', tres: '3 radios (años 90)', multi20: 'Multirradio (20)',
    puntas: 'Puntas (agresiva)', rally: 'Rally (disco con agujeros)', turbina: 'Turbina (aerodinámica)', estrella7: 'Estrella de 7', clasica8: 'Clásica (8 radios)' };
  const RIM_COLS = { plata: [0.78, 0.8, 0.83], negro: [0.09, 0.09, 0.1], oro: [0.86, 0.68, 0.26], bronce: [0.55, 0.38, 0.2], blanco: [0.92, 0.92, 0.92], gris: [0.35, 0.36, 0.38] };
  const RIM_SIZES = { 15: 0.6, 16: 0.65, 17: 0.7, 18: 0.75, 19: 0.8 };
  function rimMesh(rad, hw, side, style, col, frac, cx = 0) { const mb = new BRR.MeshBuilder(null); BRR.llanta(mb, { r: rad, hw, lado: side, estilo: style, col, frac, cx }); return R.upload(mb); }   // (llantas.js)
  const rimCache = new Map();
  const withRims = (dd, d, G) => { const rw = rimWheels(d, G); return rw ? { ...dd, wheels: dd.wheels.map((w, i) => rw[i] || w) } : dd; };
  function rimWheels(d, G = garMine()) {   // las ruedas del vehículo con las llantas elegidas (null si no se usan)
    const st = (G && BRR.garApto(d.name, 'r') && G.rim) || 'orig'; if (st === 'orig' || !d.wheelMeshes || d.oneTrack || /hover|boat|track/.test(d.kind || '')) return null;   /* (motos: sus ruedas, no llantas de coche) */
    const key = d.name + '|' + st + '|' + (G.rimCol || 'plata') + '|' + (G.rimSize || 17) + '|' + (G.rimCol === 'carro' ? G.paint : ''); if (rimCache.has(key) && rimCache.get(key).lvl === lvl) return rimCache.get(key).w;
    const col = G.rimCol === 'carro' ? (hexRGB(G.paint) || [200, 40, 30]).map(x => x / 255) : RIM_COLS[G.rimCol] || RIM_COLS.plata, frac = RIM_SIZES[G.rimSize] || 0.7;
    const W = d.wheelMeshes.map((mb, wi) => { if (!mb) return null; let x0 = 1e9, x1 = -1e9, r = 0; for (const g of mb.groups.values()) for (let i = 0; i < g.pos.length; i += 3) { x0 = Math.min(x0, g.pos[i]); x1 = Math.max(x1, g.pos[i]); r = Math.max(r, Math.hypot(g.pos[i + 1], g.pos[i + 2])); }
      if (!(r > 0.05) || x1 - x0 < 0.02) return null; const hw = (x1 - x0) / 2, cx = (x0 + x1) / 2, side = d.wheels && d.wheels[wi] ? (d.wheels[wi].c[0] < 0 ? -1 : 1) : (Math.abs(x1) >= Math.abs(x0) ? 1 : -1);
      const m = rimMesh(r, hw, side, st, col, frac, cx); return { m, cx }; });
    const out = W.map(x => x && x.m); if (out.every(x => !x)) return null; rimCache.set(key, { lvl, w: out }); return out;
  }

  // ---------- daños visuales: abolladuras donde golpea el coche (la carrocería se hunde un poco) y piezas que saltan al reventar ----------
  const drawOf = c => { const h = humans.find(x => x.car === c); if (h) return h.draw; const r = rivals.find(x => x.car === c); return r && r.draw; };
  function dentReset(c) { const D = drawOf(c); if (!D || !c.dented) return; const gl = R.gl; for (const b of D) { if (!b.pbuf || !b.cur) continue; b.cur = null; gl.bindBuffer(gl.ARRAY_BUFFER, b.pbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.base), gl.STATIC_DRAW); } c.dented = false; }
  function dentFrame(c) {
    const v = c.hitV || 0, hr = c.hitR; c.hitV = 0; if (v < 3 || !hr || opt.damage === '0' || opt.dents === 'no' || opt.noDents || c.def.name === 'KART') return;   // el kart no se abolla (solo suma el % de daño)
    const D = drawOf(c); if (!D || camDist(c.p) > 140) return;
    const L = BRR.mtv(c.R, hr), b = c.def.box, cx = b.c[0], cy = b.c[1], cz = b.c[2];   // punto del golpe en coordenadas del coche
    const dir = V.norm([cx - L[0], (cy - L[1]) * 0.3, cz - L[2]]), depth = Math.min(0.34, (v - 3) * 0.027) * (100 / Math.max(40, c.def.tough || 100)), rad = 0.8 + Math.min(0.6, v * 0.03);
    // el punto de contacto sale en la superficie de la esfera de choque: se lleva al borde de la caja del coche
    const P = [Math.max(cx - b.h[0], Math.min(cx + b.h[0], L[0])), Math.max(cy - b.h[1], Math.min(cy + b.h[1], L[1])), Math.max(cz - b.h[2], Math.min(cz + b.h[2], L[2]))];
    const gl = R.gl, MAX = 0.45;
    for (const bt of D) { if (!bt.pbuf || !bt.base) continue; const cur = bt.cur || (bt.cur = new Float32Array(bt.base)), base = bt.base; let any = false;
      for (let i = 0; i < cur.length; i += 3) { const dx = base[i] - P[0], dy = base[i + 1] - P[1], dz = base[i + 2] - P[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > rad * rad) continue;
        const f = 1 - Math.sqrt(d2) / rad, k = depth * f * f * (0.8 + 0.4 * Math.sin(base[i] * 37 + base[i + 2] * 23));   // un poco irregular
        let nx = cur[i] + dir[0] * k, ny = cur[i + 1] + dir[1] * k, nz = cur[i + 2] + dir[2] * k; const ox = nx - base[i], oy = ny - base[i + 1], oz = nz - base[i + 2], ol = Math.hypot(ox, oy, oz);
        if (ol > MAX) { nx = base[i] + ox / ol * MAX; ny = base[i + 1] + oy / ol * MAX; nz = base[i + 2] + oz / ol * MAX; } cur[i] = nx; cur[i + 1] = ny; cur[i + 2] = nz; any = true; }
      if (any) { gl.bindBuffer(gl.ARRAY_BUFFER, bt.pbuf); gl.bufferData(gl.ARRAY_BUFFER, cur, gl.DYNAMIC_DRAW); c.dented = true; } }
  }
  function debris(c) {   // al reventar: trozos de carrocería y cristales que salen volando
    const col = (hexRGB(carCol(c)) || [200, 40, 30]).map(x => x / 255);
    for (let i = 0; i < 14; i++) { const glass = i % 4 === 0, a = Math.random() * 6.283;
      fx.parts.push({ p: V.add(c.p, [(Math.random() - .5) * 1.2, 0.6 + Math.random() * 0.5, (Math.random() - .5) * 1.2]), v: [Math.cos(a) * (3 + Math.random() * 4) + c.v[0] * 0.4, 4 + Math.random() * 5, Math.sin(a) * (3 + Math.random() * 4) + c.v[2] * 0.4],
        col: glass ? [0.7, 0.85, 1, 0.8] : [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8, 1], size: glass ? 0.06 : 0.1 + Math.random() * 0.1, life: 1.4 + Math.random(), age: 0, grow: 0, grav: 1, solid: true }); }
  }

  // ---------- IA libre (bomba, zombi, polis y cacos): sin circuito; los cazadores persiguen y los demás huyen por donde puedan ----------
  const roamMode = () => crazy && (crazy.mode === 'bomba' || crazy.mode === 'zombie' || crazy.mode === 'polis');
  const isHunter = c => crazy.mode === 'bomba' ? !!(crazy.bomb && crazy.bomb.car === c) : crazy.mode === 'zombie' ? !!c.zombie : !!c.cop;
  const isPrey = (hunter, c) => crazy.mode === 'bomba' ? true : crazy.mode === 'zombie' ? !c.zombie : !!c.robber;
  function aiJump(c, vy = 6) {   // salto de la IA (para esquivar)
    const now = performance.now(); if (c.K.fly || now - (c.jumpT || 0) < 1500 || c.W.filter(w => w.contact).length < 2) return false; c.jumpT = now;
    const up = BRR.mv(c.R, [0, 1, 0]); c.v = V.madd(c.v, up[1] > 0.5 ? up : [0, 1, 0], vy); c.v[1] = Math.max(c.v[1], vy * 0.85); return true;
  }
  // contrarreloj: salida lanzada. En la cuenta atrás el coche viene de su vuelta de reconocimiento y en el GO pasa bajo la meta a buena velocidad
  function flyingStart() {
    if (!ttMode || netRace || humans.length !== 1) return; const h = humans[0], rc = h.race, c = h.car; if (rc.phase !== 'countdown') { h.fly = null; return; }
    if (!h.fly) { const g0 = rc.gates.find(g => g.num === 0); if (!g0 || g0.s == null) return; { const line = BRR.buildAILine(lvl, rc, BRR.aiMode(c)); h.fly = { line, sL: BRR.aiProject(line, g0.c, null).i * line.step, v: c.K.fly ? 15 : Math.min(c.gpMode ? 34 : 24, c.topSpeed * 0.72), nueva: 1 }; } }
    const F = h.fly, back = 1.5 + F.v * Math.max(0, rc.cd), sp = F.sL - back;
    if (!F.dir) { const g0 = rc.gates.find(g => g.num === 0), t0 = BRR.aiAt(F.line, F.sL).t; const SB = (lvl.banners || []).map(b => [b, Math.hypot(b.c[0] - g0.c[0], b.c[2] - g0.c[2])]).filter(q => q[1] < 60).sort((a, b) => a[1] - b[1]).map(q => q[0])[0] || null;   /* si la pancarta de salida no está en el control 0 (CITY3), se sale por la pancarta */
      let d = SB ? [SB.ax[2], 0, -SB.ax[0]] : [g0.az[0], 0, g0.az[2]]; const l = Math.hypot(d[0], d[2]) || 1; d = [d[0] / l, 0, d[2] / l]; if (d[0] * t0[0] + d[2] * t0[2] < 0) d = [-d[0], 0, -d[2]]; F.dir = d; F.c = SB ? [SB.c[0], g0.c[1], SB.c[2]] : g0.c; if (d[0] * t0[0] + d[2] * t0[2] < 0.72) { F.dir = d = [t0[0], 0, t0[2]]; if (!SB) { const q0 = BRR.aiAt(F.line, F.sL).p; F.c = [q0[0], g0.c[1], q0[2]]; } }   /* control puesto de lado respecto a la pista: manda la pista */ if (SB) {   /* la pancarta puede estar más allá de la meta (mapas nuevos): hay que salir antes de la meta o esa pasada no cuenta y se pierde toda la vuelta */
        const e = F.dir[0] * g0.az[0] + F.dir[2] * g0.az[2], k = Math.abs(e) > .3 ? ((F.c[0] - g0.c[0]) * g0.az[0] + (F.c[2] - g0.c[2]) * g0.az[2]) / e : 0; if (k > 0) F.c = [F.c[0] - F.dir[0] * k, F.c[1], F.c[2] - F.dir[2] * k]; F.sL = BRR.aiProject(F.line, F.c, null).i * F.line.step; }
      /* recta todo lo larga que deje libre lo que hay detrás de la meta (edificios, laderas): hasta 70 m */ let L = 70; for (const h0 of [1, 2.2]) { const o = [F.c[0], lvl.terrain(F.c[0], F.c[2]) + h0, F.c[2]], hit = BRR.raycast(lvl, o, [-d[0], 0, -d[2]], 75); if (hit) L = Math.min(L, hit.t - 6); } F.L = c.K.fly ? 90 : lvl.custom && lvl.custom.mx ? 4 : Math.max(25, L); }
    // los últimos ~45 m, en línea recta hacia la meta y perpendicular a ella (la trazada de la IA podía venir de una curva y el coche salía torcido)
    const sitio = b => { const a = BRR.aiAt(F.line, F.sL - b), k0 = Math.max(0, Math.min(1, (b - F.L) / 30)), k = k0 * k0 * (3 - 2 * k0), q = [F.c[0] - F.dir[0] * b, F.c[2] - F.dir[2] * b]; return [q[0] + (a.p[0] - q[0]) * k, q[1] + (a.p[2] - q[1]) * k]; };
    const [px, pz] = sitio(back), [qx, qz] = sitio(back - 1.5); let tx = qx - px, tz = qz - pz; { const l = Math.hypot(tx, tz); if (l > .2) { tx /= l; tz /= l; } else { tx = F.dir[0]; tz = F.dir[2]; } }   // mira hacia donde va de verdad (antes, al juntarse los dos caminos, venía de lado)
    c.reset(px, pz, Math.atan2(-tx, -tz), F.nueva ? lvl.terrain(px, pz) + 1.5 : c.p[1]); F.nueva = 0; if (c.K.fly) { c.p[1] = Math.max(lvl.terrain(px, pz), lvl.terrain(px + tx * 25, pz + tz * 25), lvl.terrain(px - tx * 12, pz - tz * 12)) + 6; if (F.y != null) c.p[1] = F.y + Math.max(-.25, Math.min(.25, c.p[1] - F.y)); F.y = c.p[1]; }   /* (también las lanchas y los que vuelan) */ c.v = [tx * F.v, 0, tz * F.v]; rc.prev = c.p.slice(); }
  function roamControl(r, dt) {
    if (r.race.phase === 'countdown' || humans[0].race.phase === 'countdown') return { steer: 0, throttle: 0, brake: 0, handbrake: true, pitchAir: 0 };   // quietos hasta el GO
    const c = r.car, inp = { steer: 0, throttle: 1, brake: 0, handbrake: false, pitchAir: 0 }, fw = c.forward(), sp = Math.abs(c.speed()), S = r.roam || (r.roam = { wander: Math.random() * 6.28, stuck: 0, rev: 0 });
    const alive = order.filter(o => !o.car.out && o.car !== c);
    let want = null;
    if (isHunter(c)) {   // a por la presa más cercana (adelantándose a por dónde irá)
      let best = null, bd = 1e18; for (const o of alive) { if (!isPrey(c, o.car)) continue; const d = V.len(V.sub(o.car.p, c.p)); if (d < bd) { bd = d; best = o.car; } }
      if (best) want = V.sub(V.madd(best.p, best.v, Math.min(1.2, bd / 25)), c.p);
    } else {   // huir: lejos de los cazadores (más fuerte cuanto más cerca), y si no hay peligro, vagar
      let f = [0, 0, 0], danger = 1e9; for (const o of alive) { if (!isHunter(o.car)) continue; const d = V.sub(c.p, o.car.p), l = V.len(d) || 1; danger = Math.min(danger, l); if (l < 120) f = V.madd(f, d, 1 / (l * l)); }
      if (danger < 120) { want = f; if (danger < 9 && V.dot(V.norm(V.sub(c.p, alive.find(o => isHunter(o.car) && V.len(V.sub(o.car.p, c.p)) === danger)?.car.p || c.p)), V.norm(c.v)) < 0.5 && Math.random() < dt * 3) aiJump(c); }
      else { S.wander += (Math.random() - 0.5) * dt * 1.5; want = [Math.sin(S.wander), 0, Math.cos(S.wander)]; inp.throttle = 0.7; }
    }
    if (!want) want = fw;
    // zona de juego: como mucho a ~140 m del circuito; si se pasa vuelve hacia él, y si sigue fuera unos segundos se le devuelve a la carretera
    { const ln = r.ai.line || (r.ai.line = BRR.buildAILine(c.lvl, r.race, BRR.aiMode(c))), pj0 = BRR.aiProject(ln, c.p, null), pj = { s: pj0.i * ln.step }, q = BRR.aiAt(ln, pj.s).p, d = Math.hypot(q[0] - c.p[0], q[2] - c.p[2]), pr = { s: pj.s }; if (d > 110) want = V.add(V.norm([want[0], 0, want[2]]), V.mul(V.norm([q[0] - c.p[0], 0, q[2] - c.p[2]]), Math.min(4, (d - 110) / 15)));
      S.far = d > 170 ? (S.far || 0) + dt : 0; if (S.far > 5) { S.far = 0; r.ai.recover(pj.s); } }
    // que no se salga del mapa: hacia el centro si está cerca del borde
    const size = lvl.size || 2048, m = 60, cx = size / 2, cz = -size / 2; if (c.p[0] < m || c.p[0] > size - m || -c.p[2] < m || -c.p[2] > size - m) want = V.add(V.norm([want[0], 0, want[2]]), V.mul(V.norm([cx - c.p[0], 0, cz - c.p[2]]), 2));
    // esquivar obstáculos: tres rayos por delante; si el central choca, gira hacia el lado con más hueco
    const eye = [c.p[0], c.p[1] + 0.8, c.p[2]], L = 6 + sp * 0.7, ray = a => { const ca = Math.cos(a), sa = Math.sin(a), d = V.norm([fw[0] * ca - fw[2] * sa, 0, fw[0] * sa + fw[2] * ca]); return BRR.objRay(lvl, eye, d, L); };
    const dC = ray(0), dL = ray(-0.55), dR = ray(0.55);
    let err = Math.atan2(fw[0] * want[2] - fw[2] * want[0], fw[0] * want[0] + fw[2] * want[2]);
    if (dC < L * 0.9) err += (dR > dL ? 1 : -1) * 1.2 * (1 - dC / L);
    S.dbg = [+dC.toFixed(1), +dL.toFixed(1), +dR.toFixed(1), +err.toFixed(2), +L.toFixed(1), S.rev > 0 ? 1 : 0, isHunter(c) ? 1 : 0];
    // atascado contra algo: marcha atrás un momento
    S.stuck = sp < 1.2 && inp.throttle > 0 ? S.stuck + dt : 0; if (S.stuck > 1.6) { S.rev = 1.1; S.stuck = 0; }
    if (S.rev > 0) { S.rev -= dt; inp.throttle = 0; inp.brake = 1; inp.steer = -Math.sign(err || 1); return inp; }
    inp.steer = Math.max(-1, Math.min(1, err * 2.2)); if (Math.abs(err) > 1.3 && sp > 8) { inp.handbrake = true; } if (Math.abs(err) > 2.2 && sp > 14) inp.brake = 0.5;
    if (isHunter(c) && Math.abs(err) < 0.25 && sp > 10 && Math.random() < dt * 0.3) inp.nitro = true;
    // volcado: se endereza en el sitio (nunca vuelve al circuito)
    if (c.R[1][1] < 0.2) { S.flip = (S.flip || 0) + dt; if (S.flip > 2.5) { const f2 = c.forward(); c.reset(c.p[0], c.p[2], Math.atan2(-f2[0], -f2[2]), c.p[1] + 1); S.flip = 0; } } else S.flip = 0;
    return inp;
  }
  // salidas repartidas por el mapa (solo en estos modos): sitios al azar en tierra firme, separados entre sí
  function roamSpawns(list, near, minR, maxR) {
    const size = lvl.size || 2048, pts = [], sp = lvl.startPos;
    for (const o of list) { let p = null;
      for (let t = 0; t < 80 && !p; t++) { const a = Math.random() * 6.283, d = minR + Math.random() * (maxR - minR), x = (near ? near[0] : sp[0]) + Math.cos(a) * d, z = (near ? near[2] : sp[2]) + Math.sin(a) * d;
        if (x < 40 || x > size - 40 || -z < 40 || -z > size - 40) continue; const s = lvl.surface(x, z); if (s.type === 'agua' && !o.car.K.floats) continue;
        const n = [0, 1, 0]; lvl.terrain(x, z, n); if (n[1] < 0.85) continue; if (pts.some(q => Math.hypot(q[0] - x, q[1] - z) < 25)) continue; p = [x, z]; }
      if (!p) continue; pts.push(p); const yaw = Math.random() * 6.283; o.car.reset(p[0], p[1], yaw, groundY(p[0], p[1]) + 1); o.race.prev = o.car.p.slice(); if (o.h) o.h.cam.init = o.h.cam.posInit = false; }
  }

  // ---------- bucle ----------
  let last = performance.now(), acc = 0, fpsT = 0, fpsN = 0, fps = 0, shTick = 0;
  const DT = 1 / 240;
  // velocímetro de aguja
  function drawGauge(h, kmh, c) {
    const cv = h.q('gauge'), g = cv.getContext('2d'), W = cv.width, cx = W / 2, cy = W / 2, r = W * 0.44, top = Math.max(160, Math.ceil((c.topSpeed || 30) * 3.6 * 1.25 / 20) * 20);
    const ang = v => Math.PI * 0.75 + Math.min(1.05, v / top) * Math.PI * 1.5;
    g.clearRect(0, 0, W, W); g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, r, ang(0), ang(top)); g.stroke();
    g.strokeStyle = TEAM[h.team].c; g.beginPath(); g.arc(cx, cy, r, ang(0), ang(kmh)); g.stroke();
    g.fillStyle = '#cfd6e2'; g.font = '600 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let v = 0; v <= top; v += top / 8) { const a = ang(v); g.fillText(Math.round(v), cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30)); }
    const a = ang(kmh); g.strokeStyle = '#ff4a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 40px system-ui'; g.fillText(kmh, cx, cy + 52); g.font = '600 15px system-ui'; g.fillStyle = '#9aa4b2'; g.fillText('km/h', cx, cy + 80);
  }
  // nombres sobre los coches
  /* golpe: «ゴォ アド» donde choca */
  const hitFx = [];
  const HTXT = '<span style="font-size:.55em;transform:translateY(-.5em) rotate(-8deg)">ゴォ</span> <span style="font-size:1.25em;transform:rotate(-14deg)">ア</span><span style="font-size:1.35em;transform:translateY(.15em) rotate(12deg)">ド</span>';
  function hitTags(h, VP) {
    const box = h.q('dtags'); if (!box) return; if (!h.htag) h.htag = []; const now = performance.now();
    while (hitFx.length && now - hitFx[0].t > 900) hitFx.shift();
    for (const f of hitFx) { if (h.htag.some(x => x.f === f)) continue; const e = document.createElement('div'); e.className = 'htag'; e.innerHTML = HTXT; box.appendChild(e); h.htag.push({ f, e }); }
    h.htag = h.htag.filter(({ f, e }) => { const a = (now - f.t) / 900; if (a >= 1) { e.remove(); return false; }
      const p = f.p, m = VP, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (w < 0.5 || w > 90) { e.style.opacity = '0'; return true; }
      const sc = (a < 0.15 ? 0.6 + a / 0.15 * 0.6 : 1.2 - (a - 0.15) * 0.25) * f.big;
      e.style.left = (x / w * 0.5 + 0.5) * 100 + '%'; e.style.top = (1 - (y / w * 0.5 + 0.5)) * 100 + '%'; e.style.fontSize = Math.max(10, Math.min(46, 300 / w)) * sc + 'px'; e.style.opacity = String(a > 0.7 ? (1 - a) / 0.3 : 1); return true; });
  }
  /* Kanjo Loop: al derrapar, «ギャアアアア» va quedando escrito en el suelo detrás de las ruedas de atrás, como un rastro, y se borra enseguida */
  const DCH = 'ギャアアアア'.split(''), dTrail = [];
  /* Kanjo Loop: líneas de velocidad de manga en los bordes de la pantalla, solo yendo muy rápido (dibujadas aquí, finas y sin tapar el centro) */
  /* Baja: flechita arriba en el centro que apunta al siguiente punto de control (y cuánto falta) */
  function gpsArrow(h) {
    const on = lvl && lvl.custom && lvl.custom.baja && h.race && h.race.phase !== 'finished' && !roamMode() && !freeMode; let el = h.gpsEl;
    if (!on) { if (el) el.hidden = true; return; }
    if (!el) { el = h.gpsEl = document.createElement('div'); el.className = 'gps'; el.innerHTML = '<svg viewBox="-10 -10 20 20"><path d="M0,-9 L7,7 L0,3.5 L-7,7 Z" fill="#ffd23f" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg><b></b>'; h.q('dtags').parentElement.appendChild(el); }
    el.hidden = false; const rc = h.race, g = rc.gates.find(q => q.num === rc.expected) || rc.gates[0], c = h.car; if (!g) return;
    const dx = g.c[0] - c.p[0], dz = g.c[2] - c.p[2], f = c.forward(), fl = Math.hypot(f[0], f[2]) || 1, fx = f[0] / fl, fz = f[2] / fl, ang = Math.atan2(-fz * dx + fx * dz, fx * dx + fz * dz);
    el.firstChild.style.transform = 'rotate(' + ang.toFixed(3) + 'rad)';
    const n = (rc.maxNum || 0) + 1, k = rc.expected === 0 ? n : rc.expected, txt = Math.round(Math.hypot(dx, dz)) + ' m · ' + k + '/' + n; if (el.lastChild.textContent !== txt) el.lastChild.textContent = txt; }
  function speedLines(h, kmh) {
    const c = h.car, top = Math.max(100, (c.topSpeed || 42) * 3.6 * (c.vmul || 1)), t = Math.max(0, Math.min(1, (kmh - top * 0.62) / (top * 0.2)));
    let cv = h.slc; if (!t) { if (cv && cv.on) { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.on = false; } return; }
    const box = h.q('dtags'); if (!cv) { cv = h.slc = document.createElement('canvas'); cv.className = 'slines'; box.appendChild(cv); }
    const W = Math.max(2, box.clientWidth >> 1), H = Math.max(2, box.clientHeight >> 1); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const now = performance.now(); if (cv.on && now - (cv.t || 0) < 45) return; cv.t = now; cv.on = true;
    const g = cv.getContext('2d'), cx = W / 2, cy = H / 2, rx = W * 0.5, ry = H * 0.5, n = Math.round(12 + 22 * t);
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), inner = 0.66 + Math.random() * 0.22 - t * 0.08, wd = (0.5 + Math.random() * 2) * (W / 480) * (0.6 + t * 0.6);
      const x0 = cx + ca * rx * inner, y0 = cy + sa * ry * inner, x1 = cx + ca * rx * 1.5, y1 = cy + sa * ry * 1.5, nx = -sa * wd, ny = ca * wd;
      g.globalAlpha = Math.min(1, (0.7 + Math.random() * 0.3) * (0.4 + t * 0.6)); g.fillStyle = '#000';   // solo negras
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + nx, y1 + ny); g.lineTo(x1 - nx, y1 - ny); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  function driftTags(h, VP) {
    const box = h.q('dtags'); if (!box) return; const now = performance.now();
    const cars = [...humans.map(o => o.car), ...rivals.map(r => r.car)].filter(Boolean);
    if (h === humans[0]) for (const c of cars) { if (c.out) continue; const sp = Math.abs(c.speed ? c.speed() : 0), on = sp > 7 && Math.abs(c.beta || 0) > 0.22 && !(c.K && c.K.fly) && (!c.W || c.W.some(w => w.contact));
      const st = c._dtr || (c._dtr = { t: 0, k: 0 }); if (!on) { st.k = 0; continue; } if (now - st.t < 110) continue; st.t = now;
      const W = (c.def.wheels || []).filter(w => w.c[2] > 0); for (const w of W.length ? W : [{ c: [0, 0, 1.2], radius: 0.3 }]) { if (W.length > 1 && Math.sign(w.c[0]) !== ((c.beta || 0) > 0 ? -1 : 1)) continue;   // la rueda de fuera del derrape
        const o = BRR.mv(c.R, [w.c[0], w.c[1] - w.radius + 0.06, w.c[2]]); dTrail.push({ p: [c.p[0] + o[0], c.p[1] + o[1], c.p[2] + o[2]], ch: DCH[st.k % DCH.length], big: st.k % DCH.length, t: now }); }
      st.k++; }
    while (dTrail.length && now - dTrail[0].t > 500) dTrail.shift();
    if (!h.dtr) h.dtr = new Map(); const seen = new Set();
    for (const d of dTrail) { const a = (now - d.t) / 500, p = d.p, m = VP, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      let e = h.dtr.get(d); if (w < 0.5 || w > 70) { if (e) e.style.opacity = '0'; continue; }
      if (!e) { e = document.createElement('div'); e.className = 'dtag'; e.textContent = d.ch; box.appendChild(e); h.dtr.set(d, e); } seen.add(d);
      e.style.left = (x / w * 0.5 + 0.5) * 100 + '%'; e.style.top = (1 - (y / w * 0.5 + 0.5)) * 100 + '%'; e.style.fontSize = Math.max(7, Math.min(30, 170 / w * (0.85 + d.big * 0.06))) + 'px'; e.style.opacity = String(a > 0.5 ? (1 - a) / 0.5 : 1); }
    for (const [d, e] of h.dtr) if (!seen.has(d)) { e.remove(); h.dtr.delete(d); }
    exhTags(h, VP, cars);
  }
  /* Kanjo Loop: al pisar a fondo sale «ゴゴッ» del tubo de escape, y al cambiar de marcha (bajón de vueltas) «ドキッ»; pequeños y poco rato */
  const ETXT = { acc: '<span style="font-size:1.1em">ゴ</span><span style="font-size:1em;transform:translateY(.3em)">ゴ</span><span style="font-size:.6em;transform:translateY(.7em)">ッ</span>', shift: '<span style="font-size:1.15em">ド</span><span style="font-size:1em;transform:translateY(.25em)">キ</span><span style="font-size:.6em;transform:translateY(.6em)">ッ</span>' };
  function exhTags(h, VP, cars) {
    const box = h.q('dtags'); if (!box) return; if (!h.etag) h.etag = []; const now = performance.now();
    for (const c of cars) { if (c.out || !c.rpm) continue; const rpm = c.rpm(), hu = humans.find(o => o.car === c), thr = hu ? (hu.inp ? hu.inp.throttle : 0) : (c.thr || 0), st = c._exh || (c._exh = { rpm, thr, t: 0, peak: rpm });
      st.peak = Math.max(rpm, st.peak - 0.5); let kind = null;
      if (thr > 0.8 && st.thr < 0.3 && Math.abs(c.speed()) < 40) kind = 'acc';   // pisa a fondo
      else if (thr > 0.6 && st.peak - rpm > 45 && Math.abs(c.speed()) > 6) { kind = 'shift'; st.peak = rpm; }   // cambio de marcha: las vueltas caen de golpe acelerando
      st.rpm = rpm; st.thr = thr; if (!kind || now - st.t < 700) continue; st.t = now;
      const e = document.createElement('div'); e.className = 'etag'; e.innerHTML = ETXT[kind]; box.appendChild(e); h.etag.push({ c, e, t: now }); }
    h.etag = h.etag.filter(({ c, e, t }) => { const a = (now - t) / 750; if (a >= 1 || c.out) { e.remove(); return false; }
      const ex = (c.def && (c.def.exhaust || c.def.nitro)) || [0, 0.4, (c.def && c.def.box ? c.def.box.c[2] + c.def.box.h[2] : 1.8)], o = BRR.mv(c.R, [ex[0] + 0.25, ex[1] + 0.25 + a * 0.6, ex[2] + 0.35 + a * 0.4]), p = [c.p[0] + o[0], c.p[1] + o[1], c.p[2] + o[2]], m = VP;
      const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (w < 0.5 || w > 60) { e.style.opacity = '0'; return true; }
      e.style.left = (x / w * 0.5 + 0.5) * 100 + '%'; e.style.top = (1 - (y / w * 0.5 + 0.5)) * 100 + '%'; e.style.fontSize = Math.max(6, Math.min(14, 90 / w)) + 'px'; e.style.opacity = String(a > 0.6 ? (1 - a) / 0.4 : 1); return true; });
  }
  function nameTags(h, VP, vw, vh) {
    const box = h.q('tags'); h.tagsOn = true; const out = [];
    const list = [...rivals.map(r => ({ c: r.car, n: r.name && !r.isAI ? r.name : (r.car.teamName || (r.replay ? 'Equipo ' + TEAM[r.car.team].n : (''))) })), ...humans.filter(o => o !== h).map(o => ({ c: o.car, n: NAMES[o.i] }))];
    const bc = crazy && crazy.bomb && crazy.bomb.car;
    for (const { c, n: n0 } of list) { if (!n0 || c.out || (!opt.hnames && c !== bc && !c.zombie && !c.cop && !c.robber)) continue; const n = c === bc ? '💣 ' + Math.ceil(Math.max(0, crazy.bomb.t)) + ' · ' + n0 : c.zombie ? '🧟 ' + n0 : c.cop ? '🚨 ' + n0 : c.robber ? '💰 ' + n0 : n0; const p = [c.p[0], c.p[1] + 2.2, c.p[2]], m = VP;
      const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (w <= 0.5 || w > 150) continue; const sx = (x / w * 0.5 + 0.5) * 100, sy = (1 - (y / w * 0.5 + 0.5)) * 100; if (sx < -5 || sx > 105 || sy < -5 || sy > 105) continue;
      out.push(`<div class="ntag" style="left:${sx}%;top:${sy}%;color:${carCol(c)};opacity:${Math.max(0.35, 1 - w / 150)}">${esc(n)}</div>`); }
    box.innerHTML = out.join('');
  }
  // sonido en 3D: el oyente es la cámara del jugador (con pantalla partida no hay oyente único) · eco en los túneles · viento
  function listenerFrame() {
    if (!audio || !audio.ctx || !humans.length) return; const h = humans[0], cam = h.cam; if (!cam.pos || !cam.look) return;
    const f = V.norm(V.sub(cam.look, cam.pos)); audio.setListener(cam.pos, f, cam.up || [0, 1, 0], opt.spatial && humans.length === 1);
    const inTun = state === 'race' && lvl.tunnel && lvl.tunnel(cam.pos[0], cam.pos[2]); h.revK = (h.revK || 0) + ((inTun ? 1 : 0) - (h.revK || 0)) * 0.1; audio.setReverb(h.revK);
    const amb = audio.ambient(); if (amb) { const sp = state === 'race' ? Math.abs(h.car.speed()) : 0; amb.set(state === 'race' ? 0.04 + Math.min(0.5, sp / 70) : 0, 300 + sp * 25); }
  }
  // vibración del mando: golpes, aterrizajes, derrapes y suelo rugoso
  function rumble(h, dt) {
    const k = +opt.rumble || 0; if (!k || !h.ctl || h.ctl.pad == null) return; const gp = padsFor(h.ctl)[0]; const act = gp && (gp.vibrationActuator || (gp.hapticActuators && gp.hapticActuators[0])); if (!act) return;
    const c = h.car; let strong = 0, weak = 0;
    if (h.rbHit) { strong = Math.min(1, h.rbHit / 10); weak = strong; h.rbHit = 0; }
    if (h.rbLand) { strong = Math.max(strong, Math.min(1, h.rbLand / 9)); h.rbLand = 0; }
    let slip = 0, rough = 0, nc = 0; for (const w of c.W) if (w.contact) { nc++; slip = Math.max(slip, w.slip || 0); if (/tierra|arena|hierba|nieve/.test(w.surface || '')) rough++; }
    const sp = Math.min(1, Math.abs(c.speed()) / 25); weak = Math.max(weak, Math.min(0.6, slip * 0.9) * sp, nc ? rough / nc * 0.12 * sp : 0); if (c.nitroT > 0) weak = Math.max(weak, 0.25);
    h.rbT = (h.rbT || 0) - dt; if ((strong > 0.05 || weak > 0.03) && h.rbT <= 0) { h.rbT = 0.08;
      try { act.playEffect ? act.playEffect('dual-rumble', { duration: strong > 0.05 ? 160 : 100, strongMagnitude: Math.min(1, strong * k), weakMagnitude: Math.min(1, weak * k) }) : act.pulse(Math.min(1, (strong + weak) * k), 100); } catch (e) { } }
  }
  // ---------- PELOTÓN ----------
  // Cada rival tiene una distancia objetivo respecto al jugador que va cambiando despacio (unos delante, otros detrás, y se
  // van cruzando): así se corre en grupo, con adelantamientos y choques, sin obligarte a ir en ningún puesto.
  // A la vista se corrige poco (±12 %, la mitad en la última vuelta); fuera de la vista se acercan o se alejan más deprisa.
  // La dificultad desplaza el grupo: fácil, casi todos detrás; muy difícil, casi todos delante.
  let packT = 0;
  const camHidden = p => !humans.length || humans.every(h => { const C = h.cam; if (!C || !C.pos || !C.look) return true; const d = V.sub(p, C.pos), L = V.len(d), f = V.norm(V.sub(C.look, C.pos)); return L > 90 || V.dot(d, f) < L * 0.2; });
  function packFrame(dt) {
    if (!rivals.length || !humans.length) return; if (window.BRR_NOPACK || opt.aiPack !== 'si') { for (const r of rivals) { if (r.replay) r.replay.rate = (r.replay.band && r.replay.band.nom) || 1; if (r.ai) r.ai.rubber = 1; } return; }   // pruebas: sin pelotón
    if (netRace && netRace.role !== 'host') return;
    if (crazyNoLaps()) { for (const r of rivals) if (r.ai) r.ai.rubber = 1; return; }   // modos libres: sin pelotón ni saltos de la IA
    const H = humans.filter(h => h.race.phase === 'race' || h.race.phase === 'finished'); if (!H.length) return;
    packT += dt;
    const seg = race.total / ((race.maxNum || 1) + 1);
    let hs = Math.max(...humans.map(h => h.race.score()));
    for (const r of rivals) if (r.remote && !r.isAI && r.sc != null) hs = Math.max(hs, r.sc);   // online: el humano que vaya primero
    const lead = humans.reduce((a, b) => b.race.score() > a.race.score() ? b : a), lastLap = lead.race.lap >= lead.race.laps - 1, hP = lead.race.progress || 0;
    const bias = [0, -40, -10, 12, 30][opt.diff] ?? -10, mine = rivals.filter(r => !r.remote), n = mine.length, span = 22 + 7 * Math.min(11, n);
    const assist = lastLap ? 0.5 : 1;
    mine.forEach((r, i) => {
      if (r.race.phase !== 'race') return;
      if (r.packPh == null) { r.packPh = Math.random() * 6.283; r.packPer = 22 + Math.random() * 30; r.packAmp = 0.5 + Math.random() * 0.5; }
      const base = n > 1 ? (i / (n - 1) * 2 - 1) * span * 0.55 : 0;
      const target = bias + base + Math.sin(packT * 6.283 / r.packPer + r.packPh) * span * r.packAmp;
      // distancia real por la carretera: la del recorrido (continua) ajustada a vueltas con la de los controles (gruesa)
      const coarse = (r.race.score() - hs) * seg, T0 = race.total, fine0 = ((r.race.progress || 0) - (hP || 0)) * T0;
      const gap = fine0 + Math.round((coarse - fine0) / T0) * T0, err = target - gap, early = r.race.t < 6, hid = camHidden(r.car.p);
      // a la vista: frena hasta un 25 % si va por delante de su sitio y acelera hasta un 15 % si va por detrás
      let m = early ? 1 : 1 + (err > 0 ? Math.min(1, err / 110) * 0.15 : Math.max(-1, err / 110) * 0.25) * assist;
      if (!early && hid && Math.abs(err) > 90) m = 1 + (err > 0 ? Math.min(0.55, (err - 60) / 250) : -Math.min(0.65, (-err - 60) / 220));
      r.packM = r.packM == null ? 1 : r.packM + (m - r.packM) * Math.min(1, dt * (hid ? 2 : 0.7));
      // cerca de un jugador nunca va mucho más rápido de lo normal (si no, llegan como balas y destrozan al chocar)
      r.packM = Math.min(r.packM, 1);   // la IA nunca va más rápida de lo que da su coche (sin acelerones para alcanzar al grupo): solo puede ir más despacio si va muy por delante
      if (r.replay) { const B = r.replay.band; r.replay.rate = B.nom * r.packM; }
      if (r.ai) r.ai.rubber = Math.min(1, r.packM);   // sin saltos hacia delante: la IA se gana la posición conduciendo
    });
  }
  let lastDraw = 0;
  function kjDibuja(pos, far) { if (R.mode) R.detalleKJ(1);   /* (antes dependía de tener los personajes nuevos: con los originales la autopista salía lisa) */
    for (const q of trackKanjo.chunks) { const d = Math.hypot(q.c[0] - pos[0], q.c[2] - pos[2]); if (d < far + 120) { R.draw(q.up); if (q.glow) R.drawGlow(q.glow, undefined, 1.35); } } R.detalleKJ(0); R.drawGlow(trackKanjo.city, undefined, 1.15); }
  function frame(t) {
    requestAnimationFrame(frame);
    const lim = +opt.fpslim || 0; if (lim && t - lastDraw < 1000 / lim - 1.5) return; lastDraw = t;   // límite de FPS
    const dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); last = t;
    if (state !== 'race' && state !== 'pause' && state !== 'results' && state !== 'replay') return;
    if (dynDirty) { dynDirty = false; resize(); }
    assignControls();
    const realCars = [...humans.map(h => h.car), ...rivals.map(r => r.car)].filter(c => !c.out);
    if (trackTraffic) trackTraffic.update(humans[0] ? humans[0].race.t || 0 : 0, realCars, dt);   // Kanjo Loop: el tráfico cercano cuenta como coches (se esquiva y se choca con él)
    const allCars = trackTraffic ? realCars.concat(trackTraffic.near) : realCars;
    if (lvl.kanjo) for (const c of realCars) c.kjTun = lvl.kanjo.near(c.p[0], c.p[2], 2) && BRR.kanjo.inTunnel(lvl.kanjo, lvl.kanjo.SS[lvl.kanjo.N.i]);
    if (lvl.kanjo && state === 'race' && dt > 0) { kjTow(realCars, dt); const h = humans[0]; if (h && h.race.phase === 'race' && h.car.tow > 0.6 && performance.now() - (h.towT || 0) > 9000) flash(h, 'Rebufo', 0.9); if (h && h.car.tow > 0.6) h.towT = performance.now(); }
    if (kjLibre && trackTraffic && humans[0] && humans[0].race.phase === 'race') kjScore(humans[0]);
    if (netWait && state === 'race') { netFrame(dt); crazyNetSend(dt); for (const h of humans) { readInput(h, 0); h.race.phase = 'countdown'; h.race.cd = 3.6; } }
    else if (photo) { photoFrame(dt); }
    else if (state === 'replay' && rp) { rpFrame(dt); }
    else if (state === 'race' || state === 'results') {
      for (const h of humans) { const inp = readInput(h, dt); if (freeMode && inp.ramp && !h.rampPrev && h.race.phase === 'race') placeRamp(h); h.rampPrev = !!inp.ramp; if (freeMode && inp.pipe && !h.pipePrev && h.race.phase === 'race') placePipe(h); h.pipePrev = !!inp.pipe; if ((freeMode || crazyJump() || kart) && h.race.phase === 'race') jumpCharge(h, !!inp.jump); h.jumpPrev = !!inp.jump; if (kart && h.race.phase === 'race' && ((inp.item && !h.kjPrev) || (inp.ramp && !h.krPrev))) kUse(h.car); h.kjPrev = !!inp.item; h.krPrev = !!inp.ramp; /* kart: objeto con R1 (o E/X), salto como en los modos libres */ if (freeMode) stuntFrame(h, dt); if (driftMode) driftFrame(h, dt); if (inp.nitro && !h.nPrev && !h.car.nitroInf && h.race.phase === 'race' && h.car.fireNitro()) { nitroFx(h.car); h.usedNitro = true; if (h.i === 0) say(['NITRO', 'TURBO', 'BOOST'], 0.3, false); } h.nPrev = inp.nitro; }
      for (const h of humans) { const c = h.car; if (c.nitroInf && h.inp && h.inp.nitro && h.race.phase !== 'countdown') { if (!(c.nitroT > 0)) nitroFx(c); c.nitroT = Math.max(c.nitroT || 0, 0.3); } }   // modo libre: nitro sin fin mientras se aprieta el botón
      for (const r of rivals) if (r.inp && r.inp.nitro && r.car.fireNitro()) nitroFx(r.car);
      
      for (const r of rivals) if (r.kjSpot && humans[0] && humans[0].race.phase === 'race') { const q = r.kjSpot; r.kjSpot = null; r.car.reset(q[0], q[1], q[2], q[3]); r.car.v = [q[4], 0, q[5]]; if (r.ai) r.ai.li = null; }
      for (const r of rivals) if (r.ai && !r.car.out) { r.inp = lvl.derby ? derbyAI(r, dt) : roamMode() ? roamControl(r, dt) : r.ai.control(dt, allCars, null); if (!roamMode()) crazyChase(r); if (r.car.kSpin > 0) { r.inp.throttle = 0; r.inp.nitro = false; } }   // ritmo: lo pone el pelotón (packFrame)
      acc += dt; let n = 0;
      while (acc >= DT) { for (const h of humans) if (!h.car.out) h.car.step(DT, h.inp); for (const r of rivals) if (!r.remote && !r.replay && !r.car.out) r.car.step(DT, r.inp); acc -= DT; if (++n % 3 === 0) BRR.carCollisions(allCars, softStart()); }
      flyingStart();
      if (replayBand && replayBand.age == null) replayBand.age = 0; if (replayBand) replayBand.age += dt;
      packFrame(dt);
      for (const r of rivals) if (r.replay && !r.car.out) r.replay.update(dt);
      BRR.carCollisions(allCars, softStart() || driftMode);   // drift (tándem): los toques entre coches no rebotan ni hacen daño, se acompañan
      for (const h of humans) { h.race.update(dt, h.car); handleEvents(h); ghostRecord(h); } ghostFrame();
      for (const r of rivals) { if (r.remote || r.car.out) continue; r.race.update(dt, r.car); r.race.ev.length = 0; }
      if (netRace) netFrame(dt);
      updatePositions(dt); crazyFrame(dt); { const dbOn = !!(crazy && crazy.mode === 'derby'); if (!dbOn && (!$('dbs_btn').hidden || !$('dbstats').hidden)) { $('dbs_btn').hidden = true; $('dbstats').hidden = true; } if (dbOn) for (const gp of pads()) { const b8 = !!(gp.buttons[13] && gp.buttons[13].pressed); if (b8 && !dbPadPrev[gp.index]) derbyStats($('dbstats').hidden); dbPadPrev[gp.index] = b8;   /* clasificación: cruceta abajo (Select es la cámara) */ } } kartFrame(dt); crazySirens(); smokeFrame(dt); rpRecord(dt); if (netRace) { crazyNetHits(); crazyNetSend(dt); } for (const c of realCars) c.hitBy = null;   // los choques de este fotograma ya se han usado
      if (kjLibre && humans[0] && humans[0].race.phase === 'race') { const h0 = humans[0]; h0.kjKm = (h0.kjKm || 0) + Math.abs(h0.car.speed()) * dt / 1000; if (h0.kjKm >= 50) achUnlock('kj_libre'); }
      if (humans[0] && humans[0].race.phase === 'race') { const h0 = humans[0]; if (h0.race.t > 8 && order.length >= 4 && h0.pos === order.length) h0.wasLast = true; if (freeMode && (h0.freeT = (h0.freeT || 0) + dt) > 300) achUnlock('libre');
        { const c0 = h0.car, W = c0.W || []; if (c0.def.agile && W.length >= 2) { const fr = W.filter(w => w.steer), bk = W.filter(w => !w.steer), f = c0.forward(); if (fr.length && bk.length && !fr.some(w => w.contact) && bk.some(w => w.contact) && f[1] > 0.3) { if ((h0.whT = (h0.whT || 0) + dt) >= 3) achUnlock('mx_caballito'); } else h0.whT = 0; } }   /* caballito: rueda de delante en el aire y la de detrás en el suelo */ statAcc.km += Math.abs(humans[0].car.speed()) * dt / 1000; statAcc.t += dt; statAcc.veh = humans[0].car.def.name; }
      for (const hit of props.update(dt, realCars)) propSound(hit);
      for (const c of realCars) if (c.boostT > 0) c.boostT -= dt;
      for (const c of realCars) if (c.nitroT > 0) { const tc = c._tint || (c._tint = (hexRGB(carCol(c)) || [255, 140, 30]).map(x => x / 255)); fx.flame(V.add(c.p, BRR.mv(visR(c), c.def.nitro || [0, 0.4, c.def.box.c[2] + c.def.box.h[2]])), V.mul(c.forward(), -4), c.v, tc, (c.boostT || 0) > 0 ? 1.7 : 1.2); }
      humans.forEach(h => fx.car(h.car, dt, 'p' + h.i)); rivals.forEach((r, k) => { if (camDist(r.car.p) < 160) fx.car(r.car, dt, 'r' + k); });
      if ((opt.damage !== '0' || trackTraffic) && !netRace) for (const c of realCars) damageFrame(c, dt);   // Kanjo Loop: los daños siempre cuentan
      for (const c of realCars) dentFrame(c);
      if (isKanjoLevel(curLevelId)) for (const c of realCars) if ((c.lastHit || 0) > 6 && performance.now() - (c._hitFxT || 0) > 600) { c._hitFxT = performance.now(); hitFx.push({ p: V.add(c.p, V.add(V.mul(c.forward(), 1.2), [0, 1, 0])), t: performance.now(), big: Math.min(1.6, c.lastHit / 10) }); }   /* golpe: «ゴォ ア ド» */
      for (const c of realCars) { if ((c.lastHit || 0) > 4) { fx.sparks(V.add(c.p, V.mul(c.forward(), 1.5)), Math.min(25, c.lastHit * 2 * (+opt.parts || 1) | 0));
          if (!c.isPlayer && audio && audio.ctx && snd.bangs && camDist(c.p) < 90) { const b = snd.bangs[Math.random() * snd.bangs.length | 0]; if (b) audio.play(b, { vol: Math.min(0.8, c.lastHit / 14) * (1 - camDist(c.p) / 90), pos: c.p }); } }
        if (!c.isPlayer) c.lastHit = 0; }
      fx.density = (+opt.parts || 1) * (isKartLevel(curLevelId) || isKanjoLevel(curLevelId) || isDerbyLevel(curLevelId) ? 0.3 : 1); fx.update(dt);   /* karting, Kanjo Loop y derbi: mucho menos humo */ for (const c of realCars) c.decoA = (c.decoA || 0) + dt;
      if (lvl.signs && lvl.signs.length) for (const h of humans) if (!h.cpu && lvl.signs.some(q => Math.hypot(q[0] - h.car.p[0], q[2] - h.car.p[2]) < 14)) achUnlock('fin_mundo');   // logro secreto: acercarse al cartel del fin del mundo (CITY4)
      if (humans[0] && (trackSem.length || (lvl.lamps && lvl.lamps.length))) {   // semáforos de salida: rojo con el 3, ámbar con el 2, verde con el 1 (y un momento tras la salida), como en el original
        const rc = humans[0].race, k = rc.phase === 'countdown' ? (rc.cd > 2 ? 'r' : rc.cd > 1 ? 'y' : 'g') : rc.phase === 'race' && rc.t < 2 ? 'g' : null;
        if (k) { const C = { r: [1, 0.12, 0.08], y: [1, 0.7, 0.1], g: [0.2, 1, 0.3] }[k]; for (const L of [...(lvl.lamps || []), ...trackSem]) if (!L.k || L.k === k) for (const sg of [1, -1]) { const q = V.madd(L.p, L.n, (L.e || 0.12) * sg); fx.glow(q, [...C, 1], L.r * 2.6); fx.glow(q, [Math.min(1, C[0] + 0.5), Math.min(1, C[1] + 0.5), Math.min(1, C[2] + 0.5), 1], L.r * 1.1); } } }
    } else for (const h of humans) readInput(h, 0);
    if (netRace) puppets(dt);
    soundFrame(dt); for (const h of humans) h.car.lastHit = 0; hornFrame(dt); if (state === 'race') for (const h of humans) rumble(h, dt);
    if (state === 'replay' && rp) rpCamera(dt); else if (((netRace && netRace.role === 'spec') || derbySpec()) && humans[0]) specCamera(dt); else for (const h of humans) if (!(photo && h.i === 0)) updateCamera(h, dt);
    camShare(); listenerFrame(); if (humans[0]) { headlightsFrame(humans[0].cam.pos); if (state === 'race') weatherFrame(humans[0].cam.pos, dt); if (ambi) ambi.frame(state === 'pause' ? 0 : dt, humans[0].cam.pos, state === 'pause' || opt.parts === 'pocas' ? null : fx, humans[0].car.v); }
    // una vista por jugador (con su propio mapa de sombras centrado en su coche)
    const W = canvas.width, H = canvas.height, far = opt.far;
    R.frameBegin(W, H);
    R.gl.clearColor(0, 0, 0, 1); R.viewRect = null; R.gl.disable(R.gl.SCISSOR_TEST); R.gl.viewport(0, 0, W, H); R.gl.clear(R.gl.COLOR_BUFFER_BIT);
    for (const h of humans) {
      const [rx, ry, rw, rh] = h.rect, vx = Math.round(rx * W), vw = Math.round(rw * W), vh = Math.round(rh * H), vy = H - Math.round(ry * H) - vh;
      const cam = h.cam, aspect = vw / Math.max(1, vh), fov = opt.fov * Math.PI / 180 * (humans.length === 2 ? 0.8 : 1) * (1 + (h.fovK = (h.fovK || 0) + ((h.car && h.car.nitroT > 0 ? 0.09 : 0) - (h.fovK || 0)) * Math.min(1, dt * 4)));
      const proj = BRR.M4.persp(fov, aspect, 0.3, far), view = BRR.M4.lookAt(cam.pos, cam.look, cam.up);
      if (R.mode === 1 && R.shadowQ) {   // sombras en cada fotograma (a 30 Hz la del coche iba a saltos y parpadeaba)
        const c = h.car, fwd = c.forward(), fijo = humans.length === 1 && R.sombraGuardada !== false; R.shadowBegin(V.madd(c.p, [fwd[0], 0, fwd[2]], R.shadowRange * 0.45), fijo);
        const cosas = q => { for (const o of props.list) { if (q !== 2 && !!o.v !== !!q) continue; const dx = o.pos[0] - c.p[0], dz = o.pos[2] - c.p[2]; if (dx * dx + dz * dz < 48400) { const an = props.models.get(o.name + '#anim'); R.drawDepth(an && an.n ? an.fr.get(0) : props.models.get(o.name), BRR.M4.fromRT(o.rot, o.pos)); } } }, fondo = () => { R.drawDepth(statics); if (bosque) bosque.sombra(c.p); };   // q: 0 los conos y señales en su sitio, 1 los tirados, 2 todos
        if (fijo) { let n = 0; for (const o of props.list) if (o.v) n++; R.sombraFija([statics, n], () => { fondo(); cosas(0); }); cosas(1); } else { fondo(); cosas(2); }   // (un jugador: el escenario solo se rehace al avanzar o al tirar algo)
        for (const hh of humans) if (!hh.car.out) R.drawDepth(hh.draw, BRR.M4.fromRT(visR(hh.car), hh.car.p));
        for (const r of rivals) if (!r.car.out) R.drawDepth(r.draw, BRR.M4.fromRT(visR(r.car), r.car.p));
        R.shadowEnd();
      }
      cabVP = [BRR.M4.mul(BRR.M4.persp(fov, aspect, 0.05, 60), view), BRR.M4.mul(proj, view)]; R.viewRect = [vx, vy, vw, vh];
      neonFrame(cam.pos);
      R.begin(cam.pos, view, proj, far, lvl.sky, true);
      R.draw(statics); R.draw(terrainB); if (trackKanjo) kjDibuja(cam.pos, far);
      R.cieloDetras(() => { if (ambi) ambi.fondo(cam.pos, far); if (horizonB) R.drawGlow(horizonB, BRR.M4.fromRT([[1, 0, 0], [0, 1, 0], [0, 0, 1]], cam.pos), 0.6); });   // el cielo, las montañas lejanas y la Tierra, solo donde no hay nada delante
      if (ambi) ambi.draw(cam.pos, far);
      if (lvl.derby && lvl.derby.picks && BRR.PICK_MESH && BRR.meshCar) {   // destruction derby: la llave inglesa (reparar) y la botella de nitro flotando y girando sobre su luz
        if (!pickB) { const mk = o => R.upload(BRR.meshCar(null, o, k => o.cols[k] || [0.7, 0.7, 0.7], null, false).mb); pickB = { rep: mk(BRR.PICK_MESH.wrench), nitro: mk(BRR.PICK_MESH.nitro) }; }
        const t = performance.now() / 1000;
        for (const q of lvl.derby.picks) { if (q.off > 0) continue; const a = t * 1.6 + q.p[0], ca = Math.cos(a), sa = Math.sin(a), y = q.p[1] + Math.sin(performance.now() / 350 + q.p[0]) * 0.22;
          const Ry = [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]], Rt = q.t === 'rep' ? mm3(Ry, [[0.6, -0.8, 0], [0.8, 0.6, 0], [0, 0, 1]]) : Ry;
          R.draw(pickB[q.t === 'rep' ? 'rep' : 'nitro'], BRR.M4.fromRT(Rt.map(r => r.map(x => x * 1.1)), [q.p[0], y, q.p[2]])); } }
      if (animDraws.length) { const t = performance.now() / 1000, rc = humans[0] && humans[0].race, LV = window.BRR_LIGHTSV != null ? window.BRR_LIGHTSV : (!rc || rc.phase !== 'countdown' ? LIGHT_GO : rc.cd > 2 ? LIGHT_SEQ[0] : rc.cd > 1 ? LIGHT_SEQ[1] : LIGHT_SEQ[2]);
        for (const d of animDraws) { if (d.a === -2) { if (d.v === LV) R.draw(d.b); continue; } const A = lvl.anims[d.a]; if (A && A.seq[Math.floor(t * 25 / Math.max(1, A.speed)) % A.seq.length] === d.v) R.draw(d.b); } }   /* (semáforos de salida: con la cuenta atrás) */ props.draw(cam.pos, far); if (trackDerby) { R.detalleKJ(2); R.draw(trackDerby.up); R.detalleKJ(0); } if (trackTraffic) trackTraffic.draw(BRR.M4); for (const q of netRamps.values()) R.draw(q.up, BRR.M4.fromRT(q.R, q.p)); for (const q of trackPipes) R.draw(makePipe().up, BRR.M4.fromRT(q.R, q.p)); for (const q of trackProcs) if (camDist(q.p) < far + 40) R.draw(q.up, BRR.M4.fromRT(q.R, q.p)); if (cajUp) R.draw(cajUp); for (const q of trackFences) if (camDist(q.c) < far + 80) R.draw(q.up); if (bosque) bosque.dibuja(cam.pos, far); for (const q of trackBridges) R.draw(q.up); for (const q of humans) { if (q.ramp) R.draw(q.ramp.up, BRR.M4.fromRT(q.ramp.R, q.ramp.p)); if (q.pipe) R.draw(q.pipe.up, BRR.M4.fromRT(q.pipe.R, q.pipe.p)); }
      const kjA = c => { if (c.kjTun && R.ambient) { R.ambient(BRR.kanjo.AMB_SKY, BRR.kanjo.AMB_GND); return true; } return false; };   // Kanjo: dentro de los túneles los coches se bañan de luz amarilla
      for (const hh of humans) { const ka = kjA(hh.car); drawCar(hh.car, hh.draw, hh === h && ['capo', 'parachoques'].includes(h.camMode || opt.cam) ? (h.camMode || opt.cam) : false, hh === humans[0] ? carDraw : hh.dd); if (ka) R.ambient(); }
      for (const r of rivals) { const d2 = (r.car.p[0] - cam.pos[0]) ** 2 + (r.car.p[2] - cam.pos[2]) ** 2; if (d2 < far * far) { const ka = kjA(r.car); drawCar(r.car, r.draw, false, r.dd); if (ka) R.ambient(); } }
      kartDraw(); ghostDraw(h); cpBeams(h);
      fx.draw(BRR.M4.mul(proj, view), cam.pos, view, far, R.fogUsed || lvl.sky);
      // marcador del jugador
      const c = h.car, rc = h.race;
      const kmh = Math.round(Math.abs(c.speed()) * 3.6); h.q('speed').textContent = kmh; if (opt.speedo === 'ana') drawGauge(h, kmh, c);
      if (opt.hnames || (crazy && (crazy.bomb || crazy.zN || crazy.mode === 'polis'))) nameTags(h, BRR.M4.mul(proj, view), vw, vh); else if (h.tagsOn) { h.q('tags').innerHTML = ''; h.tagsOn = false; }
      if (isKanjoLevel(curLevelId)) { const VP = BRR.M4.mul(proj, view); driftTags(h, VP); hitTags(h, VP); speedLines(h, rc.phase === 'race' ? kmh : 0); } else if (h.dtag && h.dtag.size) { for (const e of h.dtag.values()) e.remove(); h.dtag.clear(); }
      gpsArrow(h);
      kartHud(h);
      { const lk = crazyR() ? crazy.mode : ''; if (h.lapLbl !== lk) { h.lapLbl = lk; const el = h.q('h_lap').previousElementSibling; if (el) el.textContent = !lk ? 'VUELTA' : lk === 'bomba' ? 'BOMBA' : lk === 'zombie' ? 'SANOS' : lk === 'polis' ? 'CACOS' : lk === 'derby' ? 'QUEDAN' : 'META EN'; } }
      h.q('h_lap').textContent = rc.phase === 'finished' ? 'META' : driftMode ? 'DRIFT' : freeMode || kjLibre ? 'LIBRE' : crazyR() ? crazyHud(h) : `${Math.min(rc.lap + 1, rc.laps)}/${rc.laps}`;
      const lblK = driftMode ? (driftNet ? 'dn' : 'd') : kjLibre ? 'kj' : lvl.derby ? 'db' : freeMode; if (h.freeLbl !== lblK) { h.freeLbl = lblK; const rows = h.hud.querySelectorAll('.race .row'); rows.forEach((r, i) => { r.style.display = lvl.derby && i ? 'none' : ''; }); const L = driftMode ? ['Puntos ', 'Combo ', driftNet ? 'Líder ' : 'Récord '] : freeMode || kjLibre ? ['Puntos ', 'Combo ', 'Récord '] : ['Tiempo ', 'Esta vuelta ', 'Mejor vuelta ']; rows.forEach((r, i) => { r.firstChild.nodeValue = L[i]; }); }
      if (driftMode) driftHud(h); else if (kjLibre) { h.q('h_time').textContent = (h.kjPts || 0) + ' pts'; h.q('h_cur').textContent = '×' + Math.min(8, 1 + Math.floor((h.kjChain || 0) / 3)); h.q('h_best').textContent = (+(ST.get('brr_kjlibre') || 0)) + ' pts'; }
      else if (freeMode) { const S = h.stunt || {}, best = +(ST.get('brr_stunt_' + recId(lvl.name)) || 0); h.q('h_time').textContent = (S.pts || 0) + ' pts'; h.q('h_cur').textContent = S.combo > 1 ? '×' + S.combo : '–'; h.q('h_best').textContent = best + ' pts'; }
      else { h.q('h_time').textContent = fmt(rc.t); h.q('h_cur').textContent = fmt(rc.t - rc.lapStart); }
      const rec = getRec(h), bl = rc.lapTimes.length ? Math.min(...rc.lapTimes) : null;
      if (!freeMode && !driftMode && !kjLibre) h.q('h_best').textContent = fmt(bl != null && (!rec.lap || bl < rec.lap) ? bl : rec.lap);
      h.q('wrong').hidden = !rc.wrong;
      { const d = Math.min(100, Math.round(c.dmg || 0)), on = opt.damage !== '0' && !netRace; h.q('h_dmg').hidden = h.q('h_dmgl').hidden = !on; if (on) { h.q('h_dmg').textContent = d + '%'; h.q('h_dmg').style.color = d >= 95 ? '#ff4a3d' : d >= 80 ? '#ffb13d' : ''; } }
      h.q('h_nitro').textContent = c.nitroBar != null ? '▮'.repeat(Math.round(c.nitroBar * 10)) + '▯'.repeat(10 - Math.round(c.nitroBar * 10)) : c.nitroInf ? '∞' : '▮'.repeat(Math.max(0, c.nitros | 0)) || '–'; h.q('nitrobox').classList.toggle('on', c.nitroT > 0);
      if (h.msgT > 0) { h.msgT -= dt; if (h.msgT <= 0) h.q('msg').hidden = true; }
      drawMinimap(h); ohudDraw(h, dt);
    }
    R.gl.disable(R.gl.SCISSOR_TEST); R.viewRect = null; R.frameEnd();
    if (coverShot) { coverShot = false; try { const c2 = document.createElement('canvas'); c2.width = 480; c2.height = 270; const g = c2.getContext('2d'), sw = canvas.width, sh = canvas.height, k = Math.max(480 / sw, 270 / sh);
        g.drawImage(canvas, (480 - sw * k) / 2, (270 - sh * k) / 2, sw * k, sh * k); if (edTrack) { edTrack.cover = c2.toDataURL('image/jpeg', 0.78); BRR.editor.saveTrack(edTrack); $('ph_cover').textContent = '✓ Portada guardada'; } } catch (e) { $('ph_cover').textContent = '✗ ' + (e.message || e); } }   // vista 3D del editor: la foto como portada del circuito
    if (photoShot) { photoShot = false; achUnlock('foto'); canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'BigRedRacing_' + lvl.name + '_' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); }
    fpsN++; fpsT += dt; if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0;
      if (opt.autoRes !== false && state === 'race') autoRes(fps); }
    $('fps').textContent = opt.fps ? fps + ' fps · ' + W + '×' + H : '';
    window.BRR_STATE = { p: car.p, v: car.v, speed: car.speed(), grounded: car.grounded, up: car.R[1][1] };
  }
  requestAnimationFrame(frame);
  // ---------- ¿versión nueva? (GitHub). En la web siempre se juega la última; en el zip y en el programa se avisa ----------
  setTimeout(async () => {
    if (/github\.io$/.test(location.hostname) || !BRR.cloud || !BRR.VERSION) return;
    const L = await BRR.cloud.latest(); if (!L || !BRR.cloud.newer(L.ver, BRR.VERSION)) return;
    const el = $('updbar'); el.hidden = false;
    el.innerHTML = '⬆ <span>Versión nueva</span> <b>' + esc(L.ver) + '</b> · ' + esc(BRR.VERSION) + ' → ' + esc(L.ver) + ' ' + (NAT && NAT.updateGame ? '<button id="upd_go">Actualizar ahora</button>' : '<a href="' + esc(L.url) + '" target="_blank" rel="noopener">Descargar</a>');
    const b = $('upd_go'); if (b) b.onclick = async () => { b.disabled = true; b.textContent = 'Descargando…'; try { await NAT.updateGame(); } catch (e) { b.textContent = 'No se ha podido: ' + (e.message || e); b.disabled = false; } };
  }, 4000);
  // la tarjeta gráfica se ha reiniciado o se ha quedado sin memoria (pasa en móviles al volver de otra aplicación): antes la pantalla se quedaba negra sin explicación
  { const cv = R && R.gl && R.gl.canvas; if (cv && cv.addEventListener) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); const el = $('errbar'); if (audio) try { audio.stopAll(); } catch (x) { }
      try { if (BRR.cloud) BRR.cloud.report({ msg: 'Contexto gráfico perdido', stack: '', ver: BRR.VERSION || '?', where: state, track: lvl ? lvl.name : '', ua: navigator.userAgent.slice(0, 160), native: !!NAT, t: Date.now() }).catch(() => { }); } catch (x) { }
      if (el) { el.innerHTML = '<span>⚠️</span> <span>La tarjeta gráfica se ha reiniciado.</span> <button id="gl_re">Volver a cargar el juego</button>'; el.hidden = false; $('gl_re').onclick = () => location.reload(); } }); }
  // ---------- aviso de fallos: si algo falla se manda solo al tablero de fallos (y se puede añadir una explicación) ----------
  { const seen = new Set();
    const report = (msg, stack) => {
      msg = String(msg || 'Error'); if (seen.has(msg) || seen.size > 5 || /ResizeObserver|Script error/.test(msg)) return; seen.add(msg);
      const el = $('errbar'); if (!el) return;
      const where = netRace ? 'Online' : humans.length > 1 ? 'Pantalla partida' : state === 'race' ? 'En carrera' : BRR.DosGame && BRR.DosGame.on ? 'Juego original (DOS)' : orig && orig.on ? 'Menú original' : 'Menú nuevo';
      const q = new URLSearchParams({ template: 'fallo.yml', title: 'Error: ' + msg.slice(0, 80), donde: ({ 'Pantalla partida': 'Split screen / Pantalla partida', 'En carrera': 'In a race / En carrera', 'Menú original': 'Original menu / Menú original', 'Menú nuevo': 'New menu / Menú nuevo' })[where] || (where === 'Online' ? where : 'Other / Otro'), circuito: lvl ? lvl.name + (car ? ' · ' + car.def.name : '') : '',
        descripcion: 'The game reported an error.\n\n```\n' + msg + '\n' + String(stack || '').split('\n').slice(0, 8).join('\n') + '\n```', navegador: navigator.userAgent.slice(0, 160) });
      // se manda solo (sin datos personales) y además se puede añadir una explicación
      let sent = false; try { if (BRR.cloud) BRR.cloud.report({ msg: msg.slice(0, 300), stack: String(stack || '').split('\n').slice(0, 10).join('\n'), ver: BRR.VERSION || '?', where, track: lvl ? lvl.name + (car ? ' · ' + car.def.name : '') : '', ua: navigator.userAgent.slice(0, 160), lang: BRR.lang ? BRR.lang() : '', native: !!NAT, t: Date.now() }).catch(() => { }); sent = true; } catch (e) { }
      el.innerHTML = `<span>⚠️</span> <span>Algo ha fallado.</span> ${sent ? '<span>Aviso enviado automáticamente.</span>' : ''} <a target="_blank" rel="noopener" href="https://github.com/BigRedReport/bigredreport/issues/new?${q}">${sent ? 'Añadir detalles' : 'Enviar el aviso'}</a> <button aria-label="Cerrar">✕</button>`;
      el.hidden = false; el.querySelector('button').onclick = () => { el.hidden = true; }; setTimeout(() => { el.hidden = true; }, 20000);
    };
    // (#69: llegó un «Error» sin texto ni pila: ahora se manda también el archivo y la línea, el tipo y el valor que se lanzó)
    const what = x => { try { if (x == null) return String(x); const t = Object.prototype.toString.call(x), n = (x.constructor && x.constructor.name) || ''; return n + ' ' + t + (x.name ? ' name=' + x.name : '') + (x.code != null ? ' code=' + x.code : '') + ' ' + (typeof x === 'object' ? JSON.stringify(x, Object.getOwnPropertyNames(x)).slice(0, 300) : String(x).slice(0, 300)); } catch (e) { return '?'; } };
    addEventListener('error', e => report(e.message || (e.error && (e.error.message || e.error.name)) || 'Error sin texto', (e.error && e.error.stack) || ((e.filename || '?') + ':' + e.lineno + ':' + e.colno + ' · ' + what(e.error))));
    // la física de un coche se rompió y se recuperó sola: no se molesta al jugador, pero se manda el dato (una vez) para encontrar la causa
    { let once = false; BRR.onPhysBreak = info => { if (once) return; once = true; try { if (BRR.cloud) BRR.cloud.report({ msg: 'Física recuperada: ' + info.car + ' (' + info.bad + ')', stack: JSON.stringify(info), ver: BRR.VERSION || '?', where: netRace ? 'Online' : humans.length > 1 ? 'Pantalla partida' : 'En carrera', track: lvl ? lvl.name + (car ? ' · ' + car.def.name : '') : '', ua: navigator.userAgent.slice(0, 160), lang: BRR.lang ? BRR.lang() : '' }); } catch (x) { } }; }
    const netErr = m => /Failed to fetch|NetworkError|Load failed|network error|ERR_INTERNET|aborted|play method is not allowed|play\(\) failed because the user|play\(\) request was interrupted/i.test(String(m || ''));   /* sin conexión: no es un fallo del juego (aviso #17) */
    addEventListener('unhandledrejection', e => { if (typeof Event !== 'undefined' && e.reason instanceof Event) return; if (e.reason && (e.reason.name === 'NotAllowedError' || e.reason.name === 'AbortError' || e.reason.name === 'UnknownError' && !/\n/.test(e.reason.stack || ''))) return;   /* UnknownError sin pila («Internal error.»): fallo pasajero del propio navegador o del disco, no del juego (#72) */   /* el navegador no deja reproducir sonido o vídeo hasta que se toca la pantalla: no es un fallo (#44) */   /* fallo de conexión o de carga (chat, nube…): no es un fallo del juego (#23) */ const m = e.reason && (e.reason.message || e.reason.name || e.reason); if (netErr(m)) return; report(typeof m === 'string' ? m : 'Promesa rechazada: ' + String(m), (e.reason && e.reason.stack) || 'sin pila · ' + what(e.reason)); }); }
  // instalable como app (solo en la versión web; abriendo el archivo directamente no se puede)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
  let installEv = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; const b = $('o_install'); if (b) b.hidden = false; });
  $('o_install').onclick = async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch (e) { } installEv = null; $('o_install').hidden = true; };
  window.BRR_DEBUG = { get fx() { return fx; }, lanzada: () => flyingStart(), refrescaMapas: () => customRefresh(), get ambi() { return ambi; }, driftAssist: (h, dt) => driftAssist(h, dt), navMove, achUnlock, R, get orig() { return orig; }, go: (v) => go(v), get traf() { return trackTraffic; }, set tt(v) { ttMode = !!v; }, get bridges() { return trackBridges; }, get driftNet() { return driftNet ? { t: driftNet.t, over: driftNet.over, sc: [...driftNet.sc.values()] } : null; }, get dstate() { return [state, humans[0] && humans[0].race.phase, netWait]; }, driftEndNow: () => { if (driftNet) { BRR_net.game({ k: 'dend' }); driftEnd(); } }, get photo() { return photo; }, get front() { return front; }, customRefresh: () => customRefresh(), get opt() { return opt; }, flash: (h, t, s2) => flash(h, t, s2), rpSave, rpList, rpWatch, rpExport, rpImport, toMenu: () => toMenu(), endRace: () => { for (const h of humans) h.done = true; showResults(); }, get gpCh() { return opt.gpCh; }, rpOpen: () => rpOpen(), get rp() { return rp; }, get rpRec() { return rpRec; }, get ghost() { return ghosts.find(g => g.mine) || ghosts[0] || null; }, get ghosts() { return ghosts; }, ghostLap: t => ghostLap(humans[0], t), restart: () => restart(), get crazy() { return crazy; }, get kart() { return kart; }, set crazyPick(v) { crazyPick = v; }, get order() { return order; }, get keys() { return keys; }, get dbg() { return { state, netWait, photo: !!photo, ph: humans[0] && humans[0].race.phase }; }, get KB() { return KB; }, set free(v) { freeMode = v; }, get rampOf() { return humans[0] && humans[0].ramp; }, get rivals() { return rivals; }, get humans() { return humans; }, get race() { return race; }, get audio() { return audio; }, startRace, useFiles, get car() { return car; }, get lvl() { return lvl; }, get files() { return files; }, net: BRR_net, get props() { return props; } };
})();
