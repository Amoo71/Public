'use strict';
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const META = 'slk:meta:', CRED = META + 'cred', TIME = META + 'saved';

/* ========== Spiele-Liste ========== */
let GAMES = [], current = null;
const srcs = g => [
  'https://archive.org/download/' + g.id + '/' + g.file,
  'https://cors.archive.org/cors/' + g.id + '/' + g.file
];

/* ========== IndexedDB: SWF pro Spiel ========== */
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
async function keep(id, b) { try { await idb('readwrite', s => s.put(b.buffer, id)); navigator.storage?.persist?.(); return true; } catch (e) { return false; } }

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
      if (isSwf(b)) return b;
      err = 'die geladene Datei ist kein Spiel';
    } catch (e) { err = e.message || 'Netzwerkfehler'; }
  }
  throw new Error(err || 'nicht erreichbar');
}

/* ========== Launcher ========== */
async function buildGrid() {
  try {
    const r = await fetch('games.json'); GAMES = (await r.json()).games || [];
  } catch (e) { GAMES = []; }
  const grid = $('grid'); grid.textContent = '';
  for (const g of GAMES) {
    const b = document.createElement('button'); b.className = 'tile';
    b.innerHTML = '<span class="emoji">' + (g.emoji || '🎮') + '</span><span class="tname"></span>' +
      (g.tested ? '<span class="badge">getestet</span>' : '');
    b.querySelector('.tname').textContent = g.name;
    b.onclick = () => openGame(g);
    grid.append(b);
  }
  if (!GAMES.length) grid.innerHTML = '<p class="muted">Keine Spiele gefunden.</p>';
  updateSaveInfo();
}

function show(view) { for (const v of ['home', 'loader', 'game']) $(v).hidden = v !== view; }
document.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { stop(); show('home'); updateSaveInfo(); });

/* ========== Spiel öffnen / laden ========== */
let swf = null, downloading = false;
async function openGame(g) {
  current = g; swf = null;
  $('lname').textContent = g.name;
  show('loader');
  $('play').hidden = $('get').hidden = $('pick').hidden = true;
  $('bar').hidden = true;
  $('state').textContent = 'Suche Spiel auf dem Gerät …';
  const c = await cached(g.id);
  if (c) { swf = c; $('state').textContent = 'Bereit.'; $('play').hidden = false; return; }
  autoLoad(false);
}

async function autoLoad(thenPlay) {
  if (downloading) return;
  downloading = true;
  $('get').disabled = true; $('get').hidden = $('pick').hidden = true; $('play').hidden = true;
  $('bar').hidden = false; const fill = $('bar').firstElementChild; fill.style.width = '0%';
  $('state').textContent = 'Spiel wird geladen …';
  try {
    const b = await download(current, (got, total) => {
      if (total) { fill.style.width = Math.round(got / total * 100) + '%'; $('state').textContent = 'Spiel wird geladen … ' + Math.round(got / total * 100) + ' %'; }
      else $('state').textContent = 'Spiel wird geladen … ' + Math.round(got / 1024) + ' KB';
    });
    swf = b; await keep(current.id, b);
    downloading = false; $('bar').hidden = true;
    $('state').textContent = 'Bereit – bleibt jetzt offline auf dem Gerät.';
    $('play').hidden = false;
    if (thenPlay) $('play').click();
  } catch (e) {
    downloading = false; $('bar').hidden = true;
    $('state').textContent = 'Automatisches Laden hat nicht geklappt (' + e.message + '). Du kannst die SWF unten selbst auswählen.';
    $('get').hidden = false; $('get').disabled = false; $('pick').hidden = false;
  }
}
$('get').onclick = () => autoLoad(true);
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const b = new Uint8Array(await f.arrayBuffer());
  if (!isSwf(b)) { $('state').textContent = 'Das ist keine SWF-Datei.'; return; }
  swf = b; if (current) await keep(current.id, b);
  $('state').textContent = 'Bereit.'; $('play').hidden = false; $('get').hidden = $('pick').hidden = true;
};

/* ========== Spielstände (Ruffle legt SharedObjects im localStorage ab) ========== */
function saves() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith(META)) continue;
    const v = localStorage.getItem(k);
    if (v && v.startsWith('AL8')) o[k] = v;   // SOL-Daten sind base64, beginnen mit 00 BF
  }
  return o;
}
let lastSaves = '';
function track() {
  const s = JSON.stringify(saves());
  if (s !== lastSaves) { lastSaves = s; if (s !== '{}') localStorage.setItem(TIME, Date.now()); }
}
function updateSaveInfo() {
  const n = Object.keys(saves()).length, t = +localStorage.getItem(TIME);
  $('saveinfo').textContent = n
    ? 'Automatisch auf diesem Gerät gespeichert' + (t ? ', zuletzt ' + new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '') + '.'
    : 'Spielstände bleiben automatisch auf diesem Gerät, sobald ein Spiel speichert.';
}

/* ========== Passkey ========== */
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const pack = o => pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate'));
const unpack = async b => JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate'))));
const getCred = (large, id) => navigator.credentials.get({ publicKey: {
  challenge: rnd(32), userVerification: 'required',
  allowCredentials: id ? [{ type: 'public-key', id }] : [], extensions: { largeBlob: large } } });
function oops(e) { say(e.name === 'NotAllowedError' ? 'Abgebrochen oder kein passender Passkey.' : 'Passkey-Fehler: ' + e.message); }
async function busy(fn) { $('pkSave').disabled = $('pkLoad').disabled = true; try { await fn(); } catch (e) { oops(e); } $('pkSave').disabled = $('pkLoad').disabled = false; }
$('pkSave').onclick = () => busy(async () => {
  const s = saves(), cred = localStorage.getItem(CRED);
  if (!cred) {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: rnd(32), rp: { name: 'Flash Arcade' },
      user: { id: rnd(16), name: 'Spielstand', displayName: 'Arcade Spielstand' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      extensions: { largeBlob: { support: 'preferred' } } } });
    if (!c.getClientExtensionResults().largeBlob?.supported) return say('Dieser Passkey kann keine Spielstände aufnehmen. Lokal bleibt alles gespeichert.');
    localStorage.setItem(CRED, b64(c.rawId));
    return say('Passkey angelegt. Noch einmal auf „Im Passkey sichern" tippen.');
  }
  if (!Object.keys(s).length) return say('Noch kein Spielstand zum Sichern.');
  const blob = await pack({ v: 1, t: +localStorage.getItem(TIME) || Date.now(), s });
  const r = await getCred({ write: blob }, un64(cred));
  say(r.getClientExtensionResults().largeBlob?.written ? 'Im Passkey gesichert.' : 'Der Passkey hat den Stand nicht angenommen. Lokal bleibt er gespeichert.');
});
$('pkLoad').onclick = () => busy(async () => {
  const r = await getCred({ read: true });
  localStorage.setItem(CRED, b64(r.rawId));
  const blob = r.getClientExtensionResults().largeBlob?.blob;
  if (!blob) return say('Angemeldet, aber im Passkey liegt noch kein Spielstand.');
  const d = await unpack(blob), when = new Date(d.t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  const mine = saves();
  if (Object.keys(mine).length && JSON.stringify(mine) !== JSON.stringify(d.s) &&
      !confirm('Stand auf diesem Gerät durch den aus dem Passkey (' + when + ') ersetzen?')) return say('Nichts geändert.');
  Object.keys(mine).forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(d.s)) if (!k.startsWith(META)) localStorage.setItem(k, v);
  localStorage.setItem(TIME, d.t); lastSaves = JSON.stringify(saves());
  updateSaveInfo(); say('Spielstand vom ' + when + ' geladen.');
});
if (!window.PublicKeyCredential) { $('pkSave').disabled = $('pkLoad').disabled = true; }

/* ========== Ruffle starten ========== */
window.RufflePlayer = window.RufflePlayer || {};
window.RufflePlayer.config = {
  publicPath: 'ruffle/', autoplay: 'on', unmuteOverlay: 'hidden', letterbox: 'on', splashScreen: false,
  contextMenu: 'off', allowScriptAccess: false, allowNetworking: 'internal', openUrlMode: 'deny',
  scale: 'showAll', quality: 'high', forceScale: true, polyfills: false, showSwfDownload: false
};
let player = null, timer = 0, lib = null;
const loadRuffle = () => lib ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'ruffle/ruffle.js';
  s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('Ruffle fehlt')); }; document.head.append(s);
});
$('play').onclick = async () => {
  if (!swf) return;
  $('play').disabled = true;
  try {
    await loadRuffle();
    show('game');
    player = window.RufflePlayer.newest().createPlayer();
    $('stage').append(player);
    await player.ruffle().load({ data: swf, swfFileName: 'game.swf' });
    player.focus?.();
    timer = setInterval(track, 2000);
    cacheAssets();
  } catch (e) { stop(); show('loader'); $('state').textContent = 'Start fehlgeschlagen: ' + e.message; }
  $('play').disabled = false;
};
function stop() {
  clearInterval(timer);
  if (player) { player.remove(); player = null; }   // Ruffle schreibt beim Entfernen offene Spielstände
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
if (navigator.standalone || matchMedia('(display-mode:standalone)').matches) $('a2hs').hidden = true;

/* ========== Gesten aus, Fokus an Ruffle ========== */
for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu']) $('game').addEventListener(t, e => e.preventDefault());
let lastTap = 0;
$('game').addEventListener('touchend', e => { const n = Date.now(); if (n - lastTap < 350) e.preventDefault(); lastTap = n; }, { passive: false });
$('stage').addEventListener('pointerdown', () => player?.focus?.());

/* ========== Tasten an Ruffle schicken ==========
   Ruffle verteilt Tasten über sein eigenes Element (nicht window) und nur mit Fokus. */
function keyTarget() { return (player && (player.querySelector('canvas') || player)) || document.body; }
function key(type, k, code, keyCode) {
  keyTarget().dispatchEvent(new KeyboardEvent(type, { key: k, code, keyCode, which: keyCode, bubbles: true, cancelable: true, view: window }));
}

/* ========== Wackeln (Schlaf-/Energie-Minispiel) ==========
   Diese Minispiele wollen schnelles Wechseln von Links- und Rechts-Pfeil.
   Der Knopf feuert, solange er gedrückt ist, abwechselnd ← und → in schneller Folge. */
let wiggle = 0, wflag = false;
function wiggleStart() {
  player?.focus?.(); $('wiggle').classList.add('on');
  const press = (k, code, kc) => { key('keydown', k, code, kc); setTimeout(() => key('keyup', k, code, kc), 55); };
  clearInterval(wiggle);
  wiggle = setInterval(() => {
    wflag = !wflag;
    if (wflag) press('ArrowLeft', 'ArrowLeft', 37); else press('ArrowRight', 'ArrowRight', 39);
  }, 70);
}
function wiggleStop() { clearInterval(wiggle); wiggle = 0; $('wiggle').classList.remove('on'); }
const wg = $('wiggle'); wg.hidden = false;
wg.addEventListener('pointerdown', e => { e.preventDefault(); wg.setPointerCapture(e.pointerId); wiggleStart(); });
wg.addEventListener('pointerup', e => { e.preventDefault(); wiggleStop(); });
wg.addEventListener('pointercancel', wiggleStop);
wg.addEventListener('contextmenu', e => e.preventDefault());

/* ========== Bildschirmtastatur ========== */
const SPECIAL = {
  '⌫': ['Backspace', 'Backspace', 8], '⎵': [' ', 'Space', 32], '⏎': ['Enter', 'Enter', 13],
  '←': ['ArrowLeft', 'ArrowLeft', 37], '→': ['ArrowRight', 'ArrowRight', 39],
  '↑': ['ArrowUp', 'ArrowUp', 38], '↓': ['ArrowDown', 'ArrowDown', 40]
};
const spec = c => SPECIAL[c] || [c, /[0-9]/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)];
// Jede Zeile ist ein Array von Tasten. mod-Tasten: ⇧ (Shift), 123/ABC (Ebene).
const LAYERS = [
  [['1','2','3','4','5','6','7','8','9','0'],
   ['q','w','e','r','t','z','u','i','o','p'],
   ['a','s','d','f','g','h','j','k','l'],
   ['⇧','y','x','c','v','b','n','m','⌫'],
   ['123','⎵','←','→','⏎']],
  [['ä','ö','ü','ß','@','#','€','%','&','*'],
   ['.',',','!','?',':',';','\'','"','-'],
   ['+','=','/','(',')','[',']'],
   ['⇧','↑','↓','←','→','⌫'],
   ['ABC','⎵','⏎']]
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
      else b.textContent = (shiftOn && c.length === 1 && c >= 'a' && c <= 'z') ? c.toUpperCase() : c;

      if (c === '⇧') { b.onclick = () => { shiftOn = !shiftOn; buildKeys(); }; d.append(b); continue; }
      if (c === '123' || c === 'ABC') { b.onclick = () => { lay = lay ? 0 : 1; buildKeys(); }; d.append(b); continue; }

      const base = c === '⎵' ? '⎵' : (shiftOn && c >= 'a' && c <= 'z' ? c.toUpperCase() : c);
      const [k, code, keyCode] = spec(base);
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); player?.focus?.(); key('keydown', k, code, keyCode); });
      const up = () => { if (b.classList.contains('on')) { b.classList.remove('on'); key('keyup', k, code, keyCode); if (shiftOn && k.length === 1 && /[A-Za-z]/.test(k)) { shiftOn = false; buildKeys(); } } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('mousedown', e => e.preventDefault());
      d.append(b);
    }
    host.append(d);
  }
}
buildKeys();
$('kbd').onclick = () => { const h = $('keys').hidden = !$('keys').hidden; $('kbd').setAttribute('aria-pressed', !h); };

/* ========== Offline ========== */
async function cacheAssets() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  reg.active?.postMessage(performance.getEntriesByType('resource').map(r => r.name).filter(u => u.includes('/ruffle/')));
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

lastSaves = JSON.stringify(saves());
buildGrid();
