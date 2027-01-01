// Big Red Report (escritorio): lanzador + ventana del juego. Lee los archivos de tu copia de Big Red Racing directamente del disco.
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, utilityProcess } = require('electron');
const path = require('path'), fs = require('fs'), zlib = require('zlib');
// Linux: al descomprimir el .tar.gz el ayudante del sandbox de Chromium no tiene permisos de root; sin esto no arranca
if (process.platform === 'linux' && !process.env.BRR_SANDBOX) app.commandLine.appendSwitch('no-sandbox');
// Linux: si /dev/shm no se puede usar (algunos sistemas o lanzadores aislados), Chromium se cierra al arrancar y la ventana se queda morada (#36): se usa /tmp
if (process.platform === 'linux') { let ok = true; try { fs.accessSync('/dev/shm', fs.constants.W_OK | fs.constants.X_OK); const t = path.join('/dev/shm', '.brr-' + process.pid); fs.writeFileSync(t, ''); fs.unlinkSync(t); } catch (e) { ok = false; } if (!ok || process.env.BRR_NOSHM) app.commandLine.appendSwitch('disable-dev-shm-usage'); }

// Steam Deck: Steam pone SteamDeck=1 en modo juego; en modo escritorio se mira el fabricante de la placa (Valve, Jupiter/Galileo). --deck lo fuerza
const DECK = (() => { if (process.platform !== 'linux') return false; if (process.argv.includes('--deck') || process.env.SteamDeck === '1') return true;
  try { const v = fs.readFileSync('/sys/devices/virtual/dmi/id/board_vendor', 'utf8').trim(), n = fs.readFileSync('/sys/devices/virtual/dmi/id/product_name', 'utf8').trim(); return /valve/i.test(v) && /jupiter|galileo/i.test(n); } catch (e) { return false; } })();
const GAMEMODE = DECK && (process.env.SteamGamepadUI === '1' || process.env.SteamDeck === '1' || /gamescope/i.test(process.env.XDG_CURRENT_DESKTOP || ''));
const CFG = path.join(app.getPath('userData'), 'lanzador.json');
const DEF = { dir: '', fullscreen: true, width: 1600, height: 900, lang: '', server: false, port: 7777 };
let cfg = { ...DEF, ...(DECK ? { width: 1280, height: 800 } : {}) }; try { Object.assign(cfg, JSON.parse(fs.readFileSync(CFG, 'utf8'))); } catch (e) { }
const saveCfg = () => { try { fs.mkdirSync(path.dirname(CFG), { recursive: true }); fs.writeFileSync(CFG, JSON.stringify(cfg, null, 1)); } catch (e) { } };
// Linux: modo seguro de gráficos para los equipos donde la ventana se queda en blanco (compositor de Wayland/COSMIC, controladores...).
// Se activa con --seguro, con BRR_SAFE=1, o solo: si la primera ventana no llega a pintarse o se cae el proceso de la GPU, el programa se reinicia en modo seguro y lo recuerda
const SAFE = process.platform === 'linux' && (process.argv.includes('--seguro') || process.env.BRR_SAFE === '1' || !!cfg.safeGfx2);
if (SAFE) { app.commandLine.appendSwitch('disable-gpu-compositing'); app.commandLine.appendSwitch('disable-gpu-sandbox'); app.commandLine.appendSwitch('ozone-platform', 'x11'); }
let painted = false;
const goSafe = why => { if (SAFE || process.platform !== 'linux') return; console.log('modo seguro de gráficos:', why); cfg.safeGfx2 = true;   /* (safeGfx, de la 1.2.14-15, se podía activar por error al darle a Jugar enseguida: no se usa) */ saveCfg();
  try { fs.rmSync(path.join(app.getPath('userData'), 'GPUCache'), { recursive: true, force: true }); } catch (e) { }
  app.relaunch({ args: process.argv.slice(1).concat(['--seguro']) }); app.exit(0); };
app.on('child-process-gone', (e, d) => { if (d.type === 'GPU' && !painted) goSafe('se cayó la GPU (' + d.reason + ')'); });

const PICK_T = {"es": "Elige la carpeta del juego (la que contiene BIGRED, o la propia BIGRED)", "en": "Choose the game folder (the one containing BIGRED, or BIGRED itself)", "fr": "Choisissez le dossier du jeu (celui qui contient BIGRED, ou BIGRED lui-même)", "de": "Wähle den Spielordner (den mit BIGRED darin oder BIGRED selbst)", "it": "Scegli la cartella del gioco (quella che contiene BIGRED, o BIGRED stessa)", "pt": "Escolhe a pasta do jogo (a que contém BIGRED, ou a própria BIGRED)", "nl": "Kies de spelmap (die met BIGRED erin, of BIGRED zelf)", "pl": "Wybierz folder gry (ten, który zawiera BIGRED, albo sam BIGRED)"};   // título de la ventana de Windows/Mac/Linux para elegir carpeta (no pasa por i18n.js)
let launcher = null, game = null, server = null;
// el juego puede venir actualizado (descargado de GitHub a la carpeta de datos del programa); si no, el que trae el programa
const UPD = path.join(app.getPath('userData'), 'juego');
const verOf = dir => { try { return (fs.readFileSync(path.join(dir, 'js', 'version.js'), 'utf8').match(/VERSION\s*=\s*'([\d.]+)'/) || [])[1] || '0'; } catch (e) { return '0'; } };
const newer = (a, b) => { const A = String(a).split('.').map(Number), B = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); return false; };
const gameDir = () => fs.existsSync(path.join(UPD, 'BigRedRacing.html')) && newer(verOf(UPD), verOf(path.join(__dirname, 'game'))) ? UPD : path.join(__dirname, 'game');
const GAME_HTML = () => path.join(gameDir(), 'BigRedRacing.html');

function openLauncher() {
  launcher = new BrowserWindow({ width: DECK ? 1280 : 980, height: DECK ? 800 : 620, fullscreen: GAMEMODE, minWidth: 760, minHeight: 520, title: 'Big Red Report', backgroundColor: '#14121a', autoHideMenuBar: true,
    icon: path.join(__dirname, 'game', 'icon-512.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  launcher.loadFile(path.join(__dirname, 'launcher.html'));
  // ¿se ha pintado de verdad? (en los equipos con el fallo la captura sale vacía o de un solo color)
  if (process.platform === 'linux' && !SAFE) launcher.webContents.once('did-finish-load', () => setTimeout(async () => { if (!launcher || game || !launcher.isVisible() || launcher.isMinimized()) return;   // si ya está jugando, la ventana está escondida y la captura sale vacía: no es un fallo (cerraba el juego nada más empezar)
    try { const img = await launcher.webContents.capturePage(), sz = img.getSize(); if (game || !launcher || !launcher.isVisible()) return; if (img.isEmpty() || !sz.width) return goSafe('captura vacía');
      const b = img.toBitmap(); let mn = 255, mx = 0; for (let k = 0; k < b.length; k += 4 * 97) { const v = b[k] + b[k + 1] + b[k + 2]; if (v < mn) mn = v; if (v > mx) mx = v; }
      if (mx - mn < 12 && !game && launcher && launcher.isVisible()) return goSafe('ventana de un solo color'); painted = true; } catch (e) { painted = true; } }, 4000));
  launcher.on('closed', () => { launcher = null; if (!game) app.quit(); });
}
function openGame() {
  if (game) { game.focus(); return; }
  game = new BrowserWindow({ width: cfg.width, height: cfg.height, fullscreen: !!cfg.fullscreen, title: 'Big Red Report', backgroundColor: '#000', autoHideMenuBar: true,
    icon: path.join(__dirname, 'game', 'icon-512.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  game.loadFile(GAME_HTML(), { query: { native: '1', ...(DECK ? { deck: '1' } : {}), ...(cfg.lang ? { lang: cfg.lang } : {}) } });
  game.on('closed', () => { game = null; if (launcher && !GAMEMODE) launcher.show(); else app.quit(); });   // en el modo juego del Deck, salir del juego cierra el programa
  if (launcher) launcher.hide();
}
function startServer(force) {
  if (server || !(cfg.server || force)) return;
  const js = path.join(gameDir(), 'server', 'brr-server.js'); if (!fs.existsSync(js)) return;
  server = utilityProcess.fork(js, [String(cfg.port || 7777)], { cwd: app.getPath('userData'), stdio: 'ignore', env: { ...process.env, BRR_NAME: require('os').hostname() } });
  server.on('exit', () => { server = null; });
}
function stopServer() { if (server) { try { server.kill(); } catch (e) { } server = null; } }

// lista de archivos de la carpeta del juego (rutas relativas como las del navegador)
// tipo de una entrada: en unidades de red (SMB/NFS) el sistema a veces no lo dice y los enlaces simbólicos salen como «enlace»;
// en esos casos se mira el destino con stat (que sigue los enlaces)
function kind(dir, e) { if (e.isDirectory()) return 'd'; if (e.isFile()) return 'f'; try { const st = fs.statSync(path.join(dir, e.name)); return st.isDirectory() ? 'd' : st.isFile() ? 'f' : null; } catch (x) { return null; } }
function walk(dir, base, out, depth = 0) {
  if (depth > 6) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = base + e.name, k = kind(dir, e);
    if (k === 'd') walk(p, rel + '/', out, depth + 1);
    else if (k === 'f') { try { out.push({ rel, size: fs.statSync(p).size }); } catch (x) { } }
  }
  return out;
}
const safe = rel => { const root = path.resolve(cfg.dir), p = path.resolve(cfg.dir, '..', String(rel)); if (p !== root && !p.startsWith(root + path.sep)) throw new Error('ruta'); return p; };   // solo dentro de la carpeta del juego

ipcMain.handle('cfg:get', () => ({ ...cfg, version: app.getVersion(), platform: process.platform, deck: DECK, gamemode: GAMEMODE }));
// buscar la copia del juego sola (carpeta con BIGRED y circuitos .LEV): carpeta personal, Juegos, Descargas, tarjeta SD y USB (/run/media, /media, /mnt) y unidades de Windows
function findGame() {
  const os = require('os'), H = os.homedir(), roots = [];
  if (process.platform === 'win32') { for (const d of 'CDEFGHIJ') roots.push(d + ':\\'); roots.push(H); }
  else { roots.push(H, path.join(H, 'Games'), path.join(H, 'Juegos'), path.join(H, 'Downloads'), path.join(H, 'Descargas'), path.join(H, 'Desktop'), path.join(H, 'Escritorio'));
    for (const m of ['/run/media', '/media', '/mnt', '/Volumes']) { try { for (const u of fs.readdirSync(m)) { const p = path.join(m, u); roots.push(p); try { for (const v of fs.readdirSync(p)) roots.push(path.join(p, v)); } catch (e) { } } } catch (e) { } } }
  const skip = /^(\.|node_modules$|proc$|sys$|Windows$|Program Files|ProgramData$|AppData$|steamapps$|compatdata$|shadercache$)/i, seen = new Set(), t0 = Date.now();
  const q = roots.filter(r => { try { return fs.statSync(r).isDirectory(); } catch (e) { return false; } }).map(r => [r, 0]);
  while (q.length && Date.now() - t0 < 6000) { const [d, k] = q.shift(); if (seen.has(d)) continue; seen.add(d);
    let L; try { L = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
    for (const e of L) if (/^BIGRED$/i.test(e.name) && kind(d, e) === 'd') { const b = path.join(d, e.name); if (walk(b, e.name + '/', []).some(f => /\.LEV$/i.test(f.rel))) return L.length < 40 && L.some(f => /\.(cue|img|bin|iso)$/i.test(f.name)) ? d : b; }   // con la imagen del CD al lado: la carpeta de arriba (para la música)
    if (k < 4) for (const e of L) if (!skip.test(e.name) && kind(d, e) === 'd') q.push([path.join(d, e.name), k + 1]); }
  return null;
}
ipcMain.handle('dir:find', () => { const d = findGame(); if (d) { cfg.dir = d; saveCfg(); } return d; });
ipcMain.handle('cfg:set', (e, c) => { const was = cfg.server, port = cfg.port;
  // solo los ajustes del lanzador y con su tipo; la carpeta del juego solo se cambia con el selector de carpetas o la búsqueda (así una página no puede apuntarla a otra parte del disco)
  const OK = { fullscreen: 'boolean', lang: 'string', noUpd: 'boolean', port: 'number', server: 'boolean', width: 'number', height: 'number' };
  for (const k of Object.keys(c || {})) if (OK[k] && typeof c[k] === OK[k]) cfg[k] = k === 'lang' ? String(c[k]).slice(0, 5) : c[k]; saveCfg(); if (cfg.server !== was || cfg.port !== port) { stopServer(); startServer(); } return cfg; });
ipcMain.handle('dir:pick', async () => {
  const r = await dialog.showOpenDialog(launcher || game, { title: PICK_T[(cfg.lang || app.getLocale() || 'en').slice(0, 2).toLowerCase()] || PICK_T.en, properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null; cfg.dir = r.filePaths[0]; saveCfg(); return cfg.dir;
});
ipcMain.handle('dir:check', () => { try { const L = walk(cfg.dir, path.basename(cfg.dir) + '/', []); return { ok: L.some(f => /\.LEV$/i.test(f.rel)), n: L.length, cd: L.some(f => /\.CUE$/i.test(f.rel)) }; } catch (e) { return { ok: false }; } });
ipcMain.handle('files:list', () => { if (!cfg.dir) return []; try { return walk(cfg.dir, path.basename(cfg.dir) + '/', []); } catch (e) { return []; } });
ipcMain.handle('files:read', async (e, rel, start, end) => {
  const p = safe(rel), fh = await fs.promises.open(p, 'r');
  try { const st = await fh.stat(), s = start || 0, en = end == null ? st.size : Math.min(end, st.size), buf = Buffer.alloc(Math.max(0, en - s)); await fh.read(buf, 0, buf.length, s); return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length); }
  finally { await fh.close(); }
});
ipcMain.handle('game:play', () => { openGame(); return true; });
// ---------- red local (LAN): se escuchan los servidores que se anuncian en la red y se puede crear uno aquí ----------
const lanSeen = new Map();
try { const dgram = require('dgram'), s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  s.on('message', (b, ri) => { try { const m = JSON.parse(b.toString()); if (m && m.brr === 1 && m.port) lanSeen.set(ri.address + ':' + m.port, { ...m, ip: ri.address, t: Date.now() }); } catch (e) { } });
  s.on('error', () => { }); s.bind(7779); } catch (e) { }
ipcMain.handle('lan:list', () => { const now = Date.now(), out = []; for (const [k, v] of lanSeen) if (now - v.t > 7000) lanSeen.delete(k); else out.push({ name: String(v.name || '').slice(0, 30), ip: v.ip, port: v.port | 0, rooms: Array.isArray(v.rooms) ? v.rooms.slice(0, 8) : [] }); return out; });
ipcMain.handle('lan:host', async () => {
  startServer(true); await new Promise(r => setTimeout(r, 700));
  const os = require('os'), ips = []; const nets = os.networkInterfaces(); for (const k in nets) for (const a of nets[k]) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  return { port: cfg.port || 7777, ips, running: !!server };
});
// ---------- actualizaciones (Releases de GitHub) ----------
const REPO = 'BigRedReport/bigredreport';
async function latest() {
  const r = await fetch(process.env.BRR_UPD_API || 'https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'BigRedReport' } });   // BRR_UPD_API: solo para probar
  if (!r.ok) throw new Error('GitHub ' + r.status); const j = await r.json();
  const asset = n => (j.assets || []).find(a => a.name === n);
  return { ver: String(j.tag_name || '').replace(/^v/, ''), url: j.html_url, game: asset('BigRedRacing_port.zip'), app: process.platform === 'darwin' ? null : asset(process.platform === 'win32' ? 'BigRedReport-Windows.zip' : process.arch === 'arm64' ? 'BigRedReport-Linux-ARM64.tar.gz' : 'BigRedReport-Linux.tar.gz') };   // Mac: el juego se actualiza solo; el programa, bajándolo de la web
}
// descomprime un .zip (sin programas externos): directorio central + inflate
function unzip(buf, dest) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('zip no válido');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16);
  for (let k = 0; k < n; k++) {
    const meth = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl); p += 46 + nl + xl + cl;
    const out = path.resolve(dest, name); if (!out.startsWith(path.resolve(dest) + path.sep)) continue;   // nada fuera de la carpeta
    if (name.endsWith('/')) { fs.mkdirSync(out, { recursive: true }); continue; }
    const lo = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), data = buf.subarray(lo, lo + csz);
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(/\.asar$/i.test(out) ? out + '_' : out, meth === 8 ? zlib.inflateRawSync(data) : data);   // los .asar con otro nombre: Electron no deja escribirlos tal cual
  }
}
ipcMain.handle('upd:check', async () => {
  const cur = process.env.BRR_FAKE_VER || verOf(gameDir()), appVer = process.env.BRR_FAKE_VER || app.getVersion();   // BRR_FAKE_VER: solo para probar el actualizador
  let failed = null; try { failed = fs.readFileSync(path.join(app.getPath('userData'), 'actualizacion-fallida.txt'), 'utf8').trim(); } catch (x) { }
  try { const L = await latest(), retried = !!(cfg.updTry && cfg.updTry.ver === L.ver && Date.now() - cfg.updTry.t < 30 * 60000);
    return { ok: true, ver: L.ver, cur, appVer, game: newer(L.ver, cur) && !!L.game, app: newer(L.ver, appVer) && !!L.app, pending: newer(L.ver, appVer) && !L.app && process.platform !== 'darwin', appUrl: L.app ? L.app.browser_download_url : L.url, url: L.url, retried: retried && newer(L.ver, appVer), failed }; }
  catch (e) { return { ok: false, cur, appVer, err: String(e.message || e) }; }
});
// descarga con progreso (para la barra del lanzador)
async function download(url, onPct) {
  const r = await fetch(url, { headers: { 'User-Agent': 'BigRedReport' } }); if (!r.ok) throw new Error('Descarga ' + r.status);
  const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0, last = -1;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const p = total ? Math.floor(got * 100 / total) : 0; if (p !== last) { last = p; onPct && onPct(p, got, total); } }
  return Buffer.concat(parts.map(u => Buffer.from(u)));
}
// .tar.gz (Linux) sin programas externos
function untar(buf, dest) {
  const t = zlib.gunzipSync(buf); let o = 0, long = null;
  while (o + 512 <= t.length) {
    const h = t.subarray(o, o + 512); if (h.every(b => b === 0)) break;
    const str = (a, b) => h.toString('utf8', a, b).replace(/\0.*$/s, ''), size = parseInt(str(124, 136).trim() || '0', 8), type = String.fromCharCode(h[156] || 48), mode = parseInt(str(100, 108).trim() || '644', 8);
    let name = long || ((str(345, 500) ? str(345, 500) + '/' : '') + str(0, 100)); long = null; const data = t.subarray(o + 512, o + 512 + size); o += 512 + Math.ceil(size / 512) * 512;
    if (type === 'L') { long = data.toString('utf8').replace(/\0.*$/s, ''); continue; }
    const out = path.resolve(dest, name); if (!out.startsWith(path.resolve(dest) + path.sep)) continue;
    if (type === '5') fs.mkdirSync(out, { recursive: true });
    else if (type === '0' || type === '\0') { const o2 = /\.asar$/i.test(out) ? out + '_' : out; fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(o2, data); try { fs.chmodSync(o2, mode & 0o777); } catch (e) { } }
    else if (type === '2') { try { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.rmSync(out, { force: true }); fs.symlinkSync(str(157, 257), out); } catch (e) { } }
  }
}
// actualizar el PROGRAMA entero (lanzador + juego): se descarga, se descomprime aparte y, al cerrarse, un pequeño guion copia los archivos encima y lo vuelve a abrir
ipcMain.handle('upd:app', async (e) => {
  const L = await latest(); if (!L.app) throw new Error('La versión ' + L.ver + ' todavía se está preparando (tarda unos minutos en salir). Prueba otra vez en un rato.');
  const send = (p, got, total) => { try { e.sender.send('upd:progress', { p, got, total }); } catch (x) { } };
  const buf = await download(L.app.browser_download_url, send);
  // carpeta nueva en cada intento (lo que quedara de un intento fallido se borra si se puede; si no, da igual)
  const na = process.noAsar; process.noAsar = true;
  try { for (const d of fs.readdirSync(app.getPath('userData'))) if (/^programa-nuevo/.test(d)) try { fs.rmSync(path.join(app.getPath('userData'), d), { recursive: true, force: true }); } catch (x) { } } catch (x) { }
  const tmp = path.join(app.getPath('userData'), 'programa-nuevo-' + Date.now());
  try { fs.mkdirSync(tmp, { recursive: true }); if (process.platform === 'win32') unzip(buf, tmp); else untar(buf, tmp); }
  finally { process.noAsar = na; }
  const src = fs.existsSync(path.join(tmp, 'BigRedReport')) ? path.join(tmp, 'BigRedReport') : tmp, dst = path.dirname(process.execPath), exe = path.basename(process.execPath);
  if (!fs.existsSync(path.join(src, exe))) throw new Error('El paquete descargado no trae el programa');
  fs.rmSync(UPD, { recursive: true, force: true });   // el juego nuevo ya viene dentro del programa
  const { spawn } = require('child_process');
  const fail = path.join(app.getPath('userData'), 'actualizacion-fallida.txt'); try { fs.rmSync(fail, { force: true }); } catch (x) { }
  cfg.updTry = { ver: L.ver, t: Date.now() }; saveCfg();   // para no repetir en bucle si algo sale mal
  if (process.platform === 'win32') {
    // guion de instalación: espera a que se cierren TODOS los procesos del programa (los auxiliares de Chromium tardan un poco),
    // copia con reintentos y, si no puede, lo apunta para no intentarlo en bucle. Se lanza oculto con wscript (sin ventanas negras)
    const bat = path.join(app.getPath('temp'), 'brr-actualizar.cmd'), vbs = path.join(app.getPath('temp'), 'brr-actualizar.vbs'), q = x => '"' + x + '"';
    fs.writeFileSync(bat, ['@echo off', 'set N=0', ':espera',
      `tasklist /FI "IMAGENAME eq ${exe}" 2>nul | find /I "${exe}" >nul || goto libre`,
      'set /a N+=1', `if %N% GEQ 25 taskkill /F /IM ${q(exe)} >nul 2>&1`, 'if %N% GEQ 40 goto libre', 'ping -n 2 127.0.0.1 >nul', 'goto espera', ':libre',
      `robocopy ${q(src)} ${q(dst)} /E /R:30 /W:1 /NFL /NDL /NJH /NJS /NP >nul`,
      `if %ERRORLEVEL% GEQ 8 (echo No se pudieron copiar los archivos > ${q(fail)}) else (for /r ${q(path.join(dst, 'resources'))} %%f in (*.asar_) do move /y "%%f" "%%~dpnf.asar" >nul)`,
      `start "" ${q(path.join(dst, exe))}`, `rmdir /s /q ${q(tmp)}`, `del ${q(vbs)}`, '(goto) 2>nul & del "%~f0"'].join('\r\n'));
    // ¿se puede escribir en la carpeta del programa? (en Program Files o en discos protegidos, no sin permisos de administrador):
    // si no, el guion se lanza como administrador (Windows lo pregunta una vez) en vez de fallar en silencio
    let canWrite = true; try { const t = path.join(dst, '.brr-prueba-escritura'); fs.writeFileSync(t, 'ok'); fs.rmSync(t, { force: true }); } catch (x) { canWrite = false; }
    const b2 = bat.replace(/"/g, '""');
    fs.writeFileSync(vbs, canWrite ? `CreateObject("WScript.Shell").Run "cmd /c """ & "${b2}" & """", 0, False\r\n`
      : `CreateObject("Shell.Application").ShellExecute "cmd.exe", "/c """ & "${b2}" & """", "", "runas", 0\r\n`);
    spawn('wscript.exe', [vbs], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else {
    const sh = path.join(app.getPath('temp'), 'brr-actualizar.sh'), ex = path.join(dst, exe);
    fs.writeFileSync(sh, ['#!/bin/sh', 'n=0', `while pgrep -f "${ex}" >/dev/null 2>&1 || kill -0 ${process.pid} 2>/dev/null; do n=$((n+1)); [ $n -ge 40 ] && pkill -9 -f "${ex}"; [ $n -ge 60 ] && break; sleep 0.5; done`,
      `if cp -rf "${src}/." "${dst}/"; then for f in "${dst}"/resources/*.asar_; do [ -e "$f" ] && mv -f "$f" "\${f%_}"; done; else echo "No se pudieron copiar los archivos" > "${fail}"; fi`,
      `chmod +x "${ex}" "${path.join(dst, 'BigRedReport.sh')}" 2>/dev/null`, `rm -rf "${tmp}"`, `nohup "${ex}" >/dev/null 2>&1 &`, 'rm -f "$0"'].join('\n'), { mode: 0o755 });
    spawn('/bin/sh', [sh], { detached: true, stdio: 'ignore' }).unref();
  }
  setTimeout(() => { stopServer(); app.exit(0); }, 400);
  return { ok: true, ver: L.ver };
});
ipcMain.handle('upd:game', async () => {
  const L = await latest(); if (!L.game) throw new Error('Esta versión no trae el juego por separado');
  const r = await fetch(L.game.browser_download_url, { headers: { 'User-Agent': 'BigRedReport' } }); if (!r.ok) throw new Error('Descarga ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer()), tmp = UPD + '.nuevo';
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); unzip(buf, tmp);
  if (!fs.existsSync(path.join(tmp, 'BigRedRacing.html'))) throw new Error('El paquete no trae el juego');
  fs.rmSync(UPD, { recursive: true, force: true }); fs.renameSync(tmp, UPD);
  if (game) { const g = game; game = null; g.removeAllListeners('closed'); g.close(); openGame(); }
  stopServer(); startServer();
  return { ok: true, ver: verOf(UPD) };
});
ipcMain.handle('open:url', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('app:quit', () => app.quit());

app.whenReady().then(() => { startServer(); openLauncher(); });
app.on('window-all-closed', () => { stopServer(); app.quit(); });
