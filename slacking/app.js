'use strict';
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const META = 'slk:meta:', CRED = META + 'cred', TIME = META + 'saved', SET = 'slk:settings';

/* ================= Einstellungen ================= */
const settings = Object.assign({ pad: 'joystick', map: 'arrows' }, JSON.parse(localStorage.getItem(SET) || '{}'));
const saveSettings = () => localStorage.setItem(SET, JSON.stringify(settings));

/* ================= Spiele ================= */
let GAMES = [], current = null, catFilter = 'Alle', queryStr = '';
const srcs = g => [
  'https://archive.org/download/' + g.id + '/' + encodeURIComponent(g.file),
  'https://cors.archive.org/cors/' + g.id + '/' + encodeURIComponent(g.file)
];
const cover = g => 'https://archive.org/services/img/' + g.id;
const isSlacking = g => g && g.cat === 'Slacking';

/* ================= IndexedDB ================= */
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('arcade', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('swf');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction('swf', mode), q = fn(t.objectStore('swf'));
    t.oncomplete = () => { d.close(); ok(q.result); };
    t.onerror = t.onabort = () => { d.close(); no(t.error); };
  });
}
const isSwf = b => b.length > 8 && 'FCZ'.includes(String.fromCharCode(b[0])) && b[1] === 87 && b[2] === 83;
async function cached(id) { try { const v = await idb('readonly', s => s.get(id)); return v ? new Uint8Array(v) : null; } catch (e) { return null; } }
async function keep(id, b) { try { await idb('readwrite', s => s.put(b.buffer, id)); navigator.storage?.persist?.(); } catch (e) {} }

async function download(g, onProgress) {
  let err;
  for (const url of srcs(g)) {
    try {
      const r = await fetch(url, { mode: 'cors', redirect: 'follow' });
      if (!r.ok) { err = 'HTTP ' + r.status; continue; }
      const total = +r.headers.get('content-length') || 0;
      if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); if (isSwf(b)) return b; err = 'kein Spiel'; continue; }
      const reader = r.body.getReader(), chunks = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress?.(got, total); }
      const b = new Uint8Array(got); let o = 0; for (const c of chunks) { b.set(c, o); o += c.length; }
      if (isSwf(b)) return b; err = 'Datei ist kein Spiel';
    } catch (e) { err = e.message || 'Netzwerkfehler'; }
  }
  throw new Error(err || 'nicht erreichbar');
}

/* ================= Launcher ================= */
function cats() {
  const seen = []; for (const g of GAMES) if (!seen.includes(g.cat)) seen.push(g.cat);
  return ['Alle', ...seen];
}
function buildCats() {
  const host = $('cats'); host.textContent = '';
  for (const c of cats()) {
    const b = document.createElement('button'); b.className = 'chip' + (c === catFilter ? ' on' : '');
    b.textContent = c; b.onclick = () => { catFilter = c; buildCats(); buildGrid(); }; host.append(b);
  }
}
function buildGrid() {
  const grid = $('grid'); grid.textContent = '';
  const q = queryStr.trim().toLowerCase();
  const list = GAMES.filter(g => (catFilter === 'Alle' || g.cat === catFilter) && (!q || g.name.toLowerCase().includes(q)));
  $('empty').hidden = list.length > 0;
  for (const g of list) {
    const t = document.createElement('button'); t.className = 'tile';
    const img = document.createElement('img'); img.loading = 'lazy'; img.alt = g.name; img.src = cover(g);
    img.onerror = () => { img.remove(); const f = document.createElement('div'); f.className = 'fallback'; f.textContent = g.name; t.prepend(f); };
    const cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = g.name;
    t.append(img, cap);
    if (g.tested) { const d = document.createElement('span'); d.className = 'dot'; t.append(d); }
    t.onclick = () => openGame(g); grid.append(t);
  }
}
async function loadGames() {
  try { GAMES = (await (await fetch('games.json')).json()).games || []; } catch (e) { GAMES = []; }
  buildCats(); buildGrid(); updateSaveInfo();
}
$('q').addEventListener('input', e => { queryStr = e.target.value; buildGrid(); });

function show(view) { for (const v of ['home', 'loader', 'game']) $(v).hidden = v !== view; }
document.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { stop(); show('home'); updateSaveInfo(); });
$('openSaves').onclick = () => { updateSaveInfo(); $('saves').hidden = false; };
document.querySelectorAll('[data-closesaves]').forEach(b => b.onclick = () => $('saves').hidden = true);
$('saves').addEventListener('click', e => { if (e.target === $('saves')) $('saves').hidden = true; });

/* ================= Spiel öffnen ================= */
let swf = null, downloading = false;
async function openGame(g) {
  current = g; swf = null;
  $('lname').textContent = g.name;
  $('lcover').style.backgroundImage = 'url(' + cover(g) + ')';
  show('loader');
  $('play').hidden = $('get').hidden = $('pick').hidden = $('bar').hidden = true;
  $('state').textContent = 'Suche auf dem Gerät …';
  const c = await cached(g.id);
  if (c) { swf = c; $('state').textContent = 'Bereit.'; $('play').hidden = false; return; }
  autoLoad(false);
}
async function autoLoad(thenPlay) {
  if (downloading) return;
  downloading = true;
  $('get').disabled = true; $('get').hidden = $('pick').hidden = $('play').hidden = true;
  $('bar').hidden = false; const fill = $('bar').firstElementChild; fill.style.width = '0%';
  $('state').textContent = 'Wird geladen …';
  try {
    const b = await download(current, (got, total) => {
      if (total) { fill.style.width = Math.round(got / total * 100) + '%'; $('state').textContent = 'Wird geladen … ' + Math.round(got / total * 100) + ' %'; }
      else $('state').textContent = 'Wird geladen … ' + Math.round(got / 1024) + ' KB';
    });
    swf = b; await keep(current.id, b);
    downloading = false; $('bar').hidden = true;
    $('state').textContent = 'Bereit – bleibt offline auf dem Gerät.';
    $('play').hidden = false; if (thenPlay) $('play').click();
  } catch (e) {
    downloading = false; $('bar').hidden = true;
    $('state').textContent = 'Laden fehlgeschlagen (' + e.message + '). Eigene .swf wählen:';
    $('get').hidden = false; $('get').disabled = false; $('pick').hidden = false;
  }
}
$('get').onclick = () => autoLoad(true);
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const b = new Uint8Array(await f.arrayBuffer());
  if (!isSwf(b)) { $('state').textContent = 'Keine SWF-Datei.'; return; }
  swf = b; if (current) await keep(current.id, b);
  $('state').textContent = 'Bereit.'; $('play').hidden = false; $('get').hidden = $('pick').hidden = true;
};

/* ================= Spielstände ================= */
function saves() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i); if (k.startsWith(META) || k === SET) continue;
    const v = localStorage.getItem(k); if (v && v.startsWith('AL8')) o[k] = v;
  }
  return o;
}
let lastSaves = '';
function track() { const s = JSON.stringify(saves()); if (s !== lastSaves) { lastSaves = s; if (s !== '{}') localStorage.setItem(TIME, Date.now()); } }
function updateSaveInfo() {
  const n = Object.keys(saves()).length, t = +localStorage.getItem(TIME);
  $('saveinfo').textContent = n
    ? 'Automatisch gespeichert' + (t ? ', zuletzt ' + new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '') + '.'
    : 'Spielstände bleiben automatisch auf diesem Gerät.';
}

/* ================= Passkey ================= */
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const pack = o => pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate'));
const unpack = async b => JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate'))));
const getCred = (large, id) => navigator.credentials.get({ publicKey: { challenge: rnd(32), userVerification: 'required', allowCredentials: id ? [{ type: 'public-key', id }] : [], extensions: { largeBlob: large } } });
async function busy(fn) { $('pkSave').disabled = $('pkLoad').disabled = true; try { await fn(); } catch (e) { say(e.name === 'NotAllowedError' ? 'Abgebrochen.' : 'Fehler: ' + e.message); } $('pkSave').disabled = $('pkLoad').disabled = false; }
$('pkSave').onclick = () => busy(async () => {
  const s = saves(), cr = localStorage.getItem(CRED);
  if (!cr) {
    const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: "Elli's Launcher" }, user: { id: rnd(16), name: 'Spielstand', displayName: 'Spielstand' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, extensions: { largeBlob: { support: 'preferred' } } } });
    if (!c.getClientExtensionResults().largeBlob?.supported) return say('Dieser Passkey kann keine Spielstände aufnehmen. Lokal bleibt alles gesichert.');
    localStorage.setItem(CRED, b64(c.rawId)); return say('Passkey angelegt. Nochmal „Im Passkey sichern" tippen.');
  }
  if (!Object.keys(s).length) return say('Noch kein Spielstand.');
  const blob = await pack({ v: 1, t: +localStorage.getItem(TIME) || Date.now(), s });
  const r = await getCred({ write: blob }, un64(cr));
  say(r.getClientExtensionResults().largeBlob?.written ? 'Im Passkey gesichert.' : 'Nicht angenommen, lokal bleibt er.');
});
$('pkLoad').onclick = () => busy(async () => {
  const r = await getCred({ read: true }); localStorage.setItem(CRED, b64(r.rawId));
  const blob = r.getClientExtensionResults().largeBlob?.blob; if (!blob) return say('Kein Spielstand im Passkey.');
  const d = await unpack(blob), when = new Date(d.t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  const mine = saves();
  if (Object.keys(mine).length && JSON.stringify(mine) !== JSON.stringify(d.s) && !confirm('Lokalen Stand durch Passkey (' + when + ') ersetzen?')) return say('Nichts geändert.');
  Object.keys(mine).forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(d.s)) if (!k.startsWith(META)) localStorage.setItem(k, v);
  localStorage.setItem(TIME, d.t); lastSaves = JSON.stringify(saves()); updateSaveInfo(); say('Geladen (' + when + ').');
});
if (!window.PublicKeyCredential) { $('pkSave').disabled = $('pkLoad').disabled = true; }

/* ================= Ruffle ================= */
window.RufflePlayer = window.RufflePlayer || {};
window.RufflePlayer.config = { publicPath: 'ruffle/', autoplay: 'on', unmuteOverlay: 'hidden', letterbox: 'on', splashScreen: false, contextMenu: 'off', allowScriptAccess: false, allowNetworking: 'internal', openUrlMode: 'deny', scale: 'showAll', quality: 'high', forceScale: true, polyfills: false, showSwfDownload: false };
let player = null, timer = 0, lib = null;
const loadRuffle = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ruffle/ruffle.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('Ruffle fehlt')); }; document.head.append(s); });

$('play').onclick = async () => {
  if (!swf) return; $('play').disabled = true;
  try {
    await loadRuffle(); show('game');
    player = window.RufflePlayer.newest().createPlayer();
    $('stage').append(player);
    await player.ruffle().load({ data: swf, swfFileName: 'game.swf' });
    player.focus?.(); timer = setInterval(track, 2000); cacheAssets();
    setupControls(current);
  } catch (e) { stop(); show('loader'); $('state').textContent = 'Start fehlgeschlagen: ' + e.message; }
  $('play').disabled = false;
};
function stop() {
  clearInterval(timer);
  if (window.coopStop) coopStop();
  if (player) { player.remove(); player = null; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  track(); updateSaveInfo();
}
$('exit').onclick = () => { stop(); show('loader'); $('play').hidden = !swf; };
addEventListener('pagehide', () => { if (player) stop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && player) track(); });
if (document.documentElement.requestFullscreen && !matchMedia('(display-mode:standalone)').matches) {
  $('full').hidden = false;
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('game').requestFullscreen().catch(() => {});
}
if (navigator.standalone || matchMedia('(display-mode:standalone)').matches) { const h = document.querySelector('.hint'); if (h) h.hidden = true; }

/* Gesten aus */
for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu']) $('game').addEventListener(t, e => e.preventDefault());
let lastTap = 0;
$('game').addEventListener('touchend', e => { const n = Date.now(); if (n - lastTap < 350) e.preventDefault(); lastTap = n; }, { passive: false });
$('stage').addEventListener('pointerdown', () => player?.focus?.());

/* ================= Tasten an Ruffle ================= */
function keyTarget() { return (player && (player.querySelector('canvas') || player)) || document.body; }
function key(type, k, code, keyCode) { keyTarget().dispatchEvent(new KeyboardEvent(type, { key: k, code, keyCode, which: keyCode, bubbles: true, cancelable: true, view: window })); }
// aktive Tasten verfolgen, damit kein "haengenbleiben"
const held = new Set();
function press(def) { const [k, code, kc] = def; if (held.has(code)) return; held.add(code); player?.focus?.(); key('keydown', k, code, kc); }
function release(def) { const [k, code, kc] = def; if (!held.has(code)) return; held.delete(code); key('keyup', k, code, kc); }
function releaseAll() { for (const c of [...held]) { } held.clear(); }

const KEYDEF = {
  up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40], left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39],
  w: ['w', 'KeyW', 87], a: ['a', 'KeyA', 65], s: ['s', 'KeyS', 83], d: ['d', 'KeyD', 68],
  space: [' ', 'Space', 32], ctrl: ['Control', 'ControlLeft', 17], shift: ['Shift', 'ShiftLeft', 16],
  x: ['x', 'KeyX', 88], z: ['z', 'KeyZ', 90], enter: ['Enter', 'Enter', 13]
};

/* ================= Controller (Joystick/D-Pad) ================= */
// Richtungs-Tastensatz je nach Mapping (arrows oder wasd)
function dirKeys() {
  return settings.map === 'wasd'
    ? { up: KEYDEF.w, down: KEYDEF.s, left: KEYDEF.a, right: KEYDEF.d }
    : { up: KEYDEF.up, down: KEYDEF.down, left: KEYDEF.left, right: KEYDEF.right };
}
let joyState = { up: false, down: false, left: false, right: false };
function applyDir(next) {
  const dk = dirKeys();
  for (const d of ['up', 'down', 'left', 'right']) {
    if (next[d] && !joyState[d]) press(dk[d]);
    else if (!next[d] && joyState[d]) release(dk[d]);
  }
  joyState = next;
  if (window.coopIsController) coopSendDir(next);   // als 2. Controller: Richtung senden
}

function setupControls(g) {
  const pad = $('pad'); pad.innerHTML = '';
  const slack = isSlacking(g);
  // Slacking-Spiele: Tastatur + Wackeln + einzelne Pfeiltasten (kein Joystick)
  $('kbd').hidden = !slack;
  $('wiggle').hidden = !slack;
  $('aLeft').hidden = !slack;
  $('aRight').hidden = !slack;
  $('cfg').hidden = slack;        // Controller-Einstellungen nur wenn Controller sichtbar
  $('coop').hidden = slack;       // Koop nur bei Spielen mit Controller
  if (slack) { pad.hidden = true; $('keys').hidden = true; return; }
  pad.hidden = false;
  buildPad();
}

/* Joystick links, Aktionstasten rechts */
function buildPad() {
  const pad = $('pad'); pad.innerHTML = '';
  pad.dataset.mode = settings.pad;
  // linke Seite: Joystick ODER D-Pad
  const left = document.createElement('div'); left.className = 'pad-left';
  if (settings.pad === 'joystick') left.append(makeJoystick());
  else left.append(makeDpad());
  // rechte Seite: Aktionstasten (kontextuell sinnvolle Defaults)
  const right = document.createElement('div'); right.className = 'pad-right';
  right.append(makeBtn('A', KEYDEF.space), makeBtn('B', settings.map === 'wasd' ? KEYDEF.space : KEYDEF.x), makeBtn('↑', dirKeys().up, true));
  pad.append(left, right);
}
function makeJoystick() {
  const base = document.createElement('div'); base.className = 'joy';
  const stick = document.createElement('div'); stick.className = 'joy-stick'; base.append(stick);
  let active = null, cx = 0, cy = 0, R = 46;
  const set = (dx, dy) => {
    const dist = Math.hypot(dx, dy) || 1, cl = Math.min(dist, R);
    const nx = dx / dist * cl, ny = dy / dist * cl;
    stick.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
    const dead = 14;
    applyDir({ left: dx < -dead, right: dx > dead, up: dy < -dead, down: dy > dead });
  };
  const reset = () => { stick.style.transform = ''; applyDir({ up: false, down: false, left: false, right: false }); };
  base.addEventListener('pointerdown', e => { e.preventDefault(); active = e.pointerId; base.setPointerCapture(e.pointerId); const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width / 2 - 4; set(e.clientX - cx, e.clientY - cy); });
  base.addEventListener('pointermove', e => { if (e.pointerId === active) set(e.clientX - cx, e.clientY - cy); });
  const up = e => { if (e.pointerId === active) { active = null; reset(); } };
  base.addEventListener('pointerup', up); base.addEventListener('pointercancel', up);
  return base;
}
function makeDpad() {
  const d = document.createElement('div'); d.className = 'dpad';
  const mk = (dir, label) => {
    const b = document.createElement('button'); b.className = 'dbtn d-' + dir; b.textContent = label;
    const on = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); const n = { ...joyState }; n[dir] = true; applyDir(n); };
    const off = () => { if (b.classList.contains('on')) { b.classList.remove('on'); const n = { ...joyState }; n[dir] = false; applyDir(n); } };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
    return b;
  };
  d.append(mk('up', '▲'), mk('left', '◀'), mk('right', '▶'), mk('down', '▼'));
  return d;
}
function makeBtn(label, def, isDir) {
  const b = document.createElement('button'); b.className = 'abtn'; b.textContent = label;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); press(def); if (window.coopIsController) coopSendBtn(def[1], true); });
  const off = () => { if (b.classList.contains('on')) { b.classList.remove('on'); release(def); if (window.coopIsController) coopSendBtn(def[1], false); } };
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  return b;
}

/* Controller-Einstellungen */
$('cfg').onclick = () => $('cfgSheet').hidden = false;
document.querySelectorAll('[data-closecfg]').forEach(b => b.onclick = () => $('cfgSheet').hidden = true);
function syncCfgUI() {
  document.querySelectorAll('[data-pad]').forEach(b => b.classList.toggle('on', b.dataset.pad === settings.pad));
  document.querySelectorAll('[data-map]').forEach(b => b.classList.toggle('on', b.dataset.map === settings.map));
}
document.querySelectorAll('[data-pad]').forEach(b => b.onclick = () => { settings.pad = b.dataset.pad; saveSettings(); syncCfgUI(); buildPad(); });
document.querySelectorAll('[data-map]').forEach(b => b.onclick = () => { settings.map = b.dataset.map; saveSettings(); syncCfgUI(); });

/* ================= Wackeln (nur Slacking) ================= */
let wig = 0, wf = false;
function wiggleStart() {
  player?.focus?.(); $('wiggle').classList.add('on');
  const tapKey = (def) => { key('keydown', def[0], def[1], def[2]); setTimeout(() => key('keyup', def[0], def[1], def[2]), 55); };
  clearInterval(wig); wig = setInterval(() => { wf = !wf; tapKey(wf ? KEYDEF.left : KEYDEF.right); }, 70);
}
function wiggleStop() { clearInterval(wig); wig = 0; $('wiggle').classList.remove('on'); }
const wg = $('wiggle');
wg.addEventListener('pointerdown', e => { e.preventDefault(); wg.setPointerCapture(e.pointerId); wiggleStart(); });
wg.addEventListener('pointerup', e => { e.preventDefault(); wiggleStop(); });
wg.addEventListener('pointercancel', wiggleStop);
wg.addEventListener('contextmenu', e => e.preventDefault());

// Einzelne Pfeiltasten links/rechts (Slacking): gedrückt halten = Taste gehalten
function holdArrow(btn, def) {
  btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); btn.classList.add('on'); press(def); });
  const off = () => { if (btn.classList.contains('on')) { btn.classList.remove('on'); release(def); } };
  btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
holdArrow($('aLeft'), KEYDEF.left);
holdArrow($('aRight'), KEYDEF.right);

/* ================= Bildschirmtastatur (nur Slacking) ================= */
const SPECIAL = { '⌫': ['Backspace', 'Backspace', 8], '⎵': [' ', 'Space', 32], '⏎': ['Enter', 'Enter', 13], '←': ['ArrowLeft', 'ArrowLeft', 37], '→': ['ArrowRight', 'ArrowRight', 39], '↑': ['ArrowUp', 'ArrowUp', 38], '↓': ['ArrowDown', 'ArrowDown', 40] };
const spec = c => SPECIAL[c] || [c, /[0-9]/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)];
const LAYERS = [
  [['1','2','3','4','5','6','7','8','9','0'], ['q','w','e','r','t','z','u','i','o','p'], ['a','s','d','f','g','h','j','k','l'], ['⇧','y','x','c','v','b','n','m','⌫'], ['123','⎵','←','→','⏎']],
  [['ä','ö','ü','ß','@','#','€','%','&','*'], ['.',',','!','?',':',';','\'','"','-'], ['+','=','/','(',')','[',']'], ['⇧','↑','↓','←','→','⌫'], ['ABC','⎵','⏎']]
];
let shiftOn = false, lay = 0;
function buildKeys() {
  const host = $('keys'); host.textContent = '';
  for (const row of LAYERS[lay]) {
    const d = document.createElement('div');
    for (const c of row) {
      const b = document.createElement('button');
      if (c === '⎵') { b.className = 'wide'; b.textContent = 'Leer'; }
      else if (c === '⇧') { b.className = 'mod'; b.textContent = '⇧'; if (shiftOn) b.classList.add('on'); }
      else if (c === '123' || c === 'ABC') { b.className = 'mod'; b.textContent = c; }
      else b.textContent = (shiftOn && c >= 'a' && c <= 'z') ? c.toUpperCase() : c;
      if (c === '⇧') { b.onclick = () => { shiftOn = !shiftOn; buildKeys(); }; d.append(b); continue; }
      if (c === '123' || c === 'ABC') { b.onclick = () => { lay = lay ? 0 : 1; buildKeys(); }; d.append(b); continue; }
      const base = c === '⎵' ? '⎵' : (shiftOn && c >= 'a' && c <= 'z' ? c.toUpperCase() : c);
      const [k, code, kc] = spec(base);
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); player?.focus?.(); key('keydown', k, code, kc); });
      const up = () => { if (b.classList.contains('on')) { b.classList.remove('on'); key('keyup', k, code, kc); if (shiftOn && /[A-Za-z]/.test(k)) { shiftOn = false; buildKeys(); } } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('mousedown', e => e.preventDefault());
      d.append(b);
    }
    host.append(d);
  }
}
buildKeys();
$('kbd').onclick = () => { const h = $('keys').hidden = !$('keys').hidden; $('kbd').setAttribute('aria-pressed', !h); };

/* ================= Offline ================= */
async function cacheAssets() { if (!('serviceWorker' in navigator)) return; const reg = await navigator.serviceWorker.ready; reg.active?.postMessage(performance.getEntriesByType('resource').map(r => r.name).filter(u => u.includes('/ruffle/'))); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ================= Koop-Schnittstelle für coop.js ================= */
// Spieler 2 nutzt standardmäßig WASD + Leertaste, egal was Spieler 1 nutzt.
const P2 = { up: KEYDEF.w, down: KEYDEF.s, left: KEYDEF.a, right: KEYDEF.d, a: KEYDEF.space, b: KEYDEF.shift };
let p2held = {};
// von coop.js aufgerufen, wenn Handy 2 eine Richtung/Taste schickt
window.coopApplyP2 = (dir, btns) => {
  for (const d of ['up', 'down', 'left', 'right']) {
    const def = P2[d];
    if (dir[d] && !p2held[d]) { p2held[d] = true; key('keydown', ...def); }
    else if (!dir[d] && p2held[d]) { p2held[d] = false; key('keyup', ...def); }
  }
  for (const k of ['a', 'b']) {
    const def = P2[k];
    if (btns[k] && !p2held[k]) { p2held[k] = true; key('keydown', ...def); }
    else if (!btns[k] && p2held[k]) { p2held[k] = false; key('keyup', ...def); }
  }
};
// liefert den Spiel-Canvas für den Videostream
window.coopCanvas = () => player && player.querySelector('canvas');
window.coopIsController = false;   // wird in der Gast-Ansicht true

syncCfgUI();
lastSaves = JSON.stringify(saves());
loadGames();
