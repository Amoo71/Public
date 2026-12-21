'use strict';
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const META = 'slk:meta:', CRED = META + 'cred', TIME = META + 'saved';

/* ---------- Spieldatei: game.swf neben der Seite oder lokal in IndexedDB ---------- */
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('slacking', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction('f', mode), q = fn(t.objectStore('f'));
    t.oncomplete = () => { d.close(); ok(q.result); };
    t.onerror = t.onabort = () => { d.close(); no(t.error); };
  });
}
const isSwf = b => b.length > 8 && 'FCZ'.includes(String.fromCharCode(b[0])) && b[1] === 87 && b[2] === 83;
let swf = null;

// Öffentliche Quellen der SWF, der Reihe nach probiert. Die Datei selbst liegt
// NICHT im Repo (sie gehört Girls Games 123); sie wird beim ersten Start geholt
// und danach auf dem Gerät behalten.
const SOURCES = [
  'https://archive.org/download/office-slacking_5/office-slacking-5.swf',
  'https://cors.archive.org/cors/office-slacking_5/office-slacking-5.swf'
];

async function store(b) {
  swf = b;
  try { await idb('readwrite', s => s.put(b.buffer, 'swf')); navigator.storage?.persist?.(); return true; }
  catch (e) { say('Das Spiel läuft, passt aber nicht dauerhaft in den Speicher und müsste beim nächsten Mal neu geladen werden.'); return false; }
}

async function fromCache() {
  try { const v = await idb('readonly', s => s.get('swf')); if (v) return new Uint8Array(v); } catch (e) {}
  try { const r = await fetch('game.swf'); if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()); if (isSwf(b)) return b; } } catch (e) {}
  return null;
}

// Lädt die SWF von einer öffentlichen Quelle, mit Fortschrittsanzeige.
async function download(onProgress) {
  let err;
  for (const url of SOURCES) {
    try {
      const r = await fetch(url, { mode: 'cors', redirect: 'follow' });
      if (!r.ok) { err = 'HTTP ' + r.status; continue; }
      const total = +r.headers.get('content-length') || 0;
      if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); if (isSwf(b)) return b; err = 'kein Spiel'; continue; }
      const reader = r.body.getReader(), chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        onProgress?.(got, total);
      }
      const b = new Uint8Array(got); let o = 0;
      for (const c of chunks) { b.set(c, o); o += c.length; }
      if (isSwf(b)) return b;
      err = 'die geladene Datei ist kein Spiel';
    } catch (e) { err = e.message || 'Netzwerkfehler'; }
  }
  throw new Error(err || 'nicht erreichbar');
}
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const b = new Uint8Array(await f.arrayBuffer());
  if (!isSwf(b)) { $('state').textContent = 'Das ist keine SWF-Datei. Bitte die Datei mit der Endung .swf wählen.'; return; }
  await store(b);
  render();
};
$('swap').onclick = () => $('file').click();

// Automatisch holen (Button "Jetzt laden" und der erste Start).
let downloading = false;
async function autoLoad(thenPlay) {
  if (downloading) return;
  downloading = true;
  $('get').disabled = true; $('pick').hidden = true;
  const kb = n => Math.round(n / 1024);
  try {
    const b = await download((got, total) =>
      $('state').textContent = total
        ? 'Spiel wird geladen … ' + Math.round(got / total * 100) + ' %'
        : 'Spiel wird geladen … ' + kb(got) + ' KB');
    await store(b);
    downloading = false;
    render();
    if (thenPlay) $('play').click();
  } catch (e) {
    downloading = false;
    $('state').textContent = 'Automatisches Laden hat nicht geklappt (' + e.message + '). Du kannst die SWF unten selbst auswählen.';
    $('get').hidden = false; $('get').disabled = false; $('pick').hidden = false;
  }
}
$('get').onclick = () => autoLoad(true);

/* ---------- Spielstände: Ruffle legt SharedObjects im localStorage ab ---------- */
function saves() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    // Flash-Spielstände (SOL) sind base64 und beginnen mit den Bytes 00 BF
    if (!k.startsWith(META) && k.startsWith(location.hostname + '/') || /^localhost\//.test(k)) {
      const v = localStorage.getItem(k); if (v.startsWith('AL8')) o[k] = v;
    }
  }
  return o;
}
let last = '';
function track() {
  const s = JSON.stringify(saves());
  if (s !== last) { last = s; if (s !== '{}') localStorage.setItem(TIME, Date.now()); }
}
function render() {
  if (downloading) return;
  $('state').textContent = swf ? 'Falls die Chefin fragt: Das hier ist eine Tabelle.' : 'Tippe auf Spiel laden. Es wird einmal heruntergeladen und bleibt dann auf dem Gerät.';
  $('play').hidden = !swf; $('get').hidden = !!swf; $('pick').hidden = !!swf; $('swap').hidden = !swf;
  const n = Object.keys(saves()).length, t = +localStorage.getItem(TIME);
  $('saveinfo').textContent = n ? 'Automatisch auf diesem Gerät gespeichert' + (t ? ', zuletzt ' + new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '') + '.'
    : 'Noch kein Spielstand. Sobald das Spiel etwas speichert, bleibt es automatisch hier.';
}

/* ---------- Passkey: der Stand liegt im Passkey selbst (WebAuthn largeBlob) ---------- */
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const pack = o => pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate'));
const unpack = async b => JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate'))));
const get = (large, id) => navigator.credentials.get({ publicKey: {
  challenge: rnd(32), userVerification: 'required',
  allowCredentials: id ? [{ type: 'public-key', id }] : [], extensions: { largeBlob: large } } });
function oops(e) {
  say(e.name === 'NotAllowedError' ? 'Abgebrochen oder kein passender Passkey gefunden.' : 'Passkey-Fehler: ' + e.message);
}
async function busy(fn) {
  $('pkSave').disabled = $('pkLoad').disabled = true;
  try { await fn(); } catch (e) { oops(e); }
  $('pkSave').disabled = $('pkLoad').disabled = false;
}
$('pkSave').onclick = () => busy(async () => {
  const s = saves();
  const cred = localStorage.getItem(CRED);
  if (!cred) {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: rnd(32), rp: { name: 'Slacking Player' },
      user: { id: rnd(16), name: 'Spielstand', displayName: 'Slacking Spielstand' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      extensions: { largeBlob: { support: 'preferred' } } } });
    if (!c.getClientExtensionResults().largeBlob?.supported)
      return say('Dieser Passkey-Speicher kann keine Spielstände aufnehmen. Der Stand bleibt lokal gespeichert. Den neuen Passkey kannst du löschen.');
    localStorage.setItem(CRED, b64(c.rawId));
    return say('Passkey ist angelegt. Tippe noch einmal auf „Im Passkey sichern“, um den Stand abzulegen.');
  }
  if (!Object.keys(s).length) return say('Es gibt noch keinen Spielstand zum Sichern.');
  const blob = await pack({ v: 1, t: +localStorage.getItem(TIME) || Date.now(), s });
  const r = await get({ write: blob }, un64(cred));
  say(r.getClientExtensionResults().largeBlob?.written ? 'Im Passkey gesichert.' : 'Der Passkey hat den Stand nicht angenommen, vermutlich ist er zu groß. Lokal ist er weiter gespeichert.');
});
$('pkLoad').onclick = () => busy(async () => {
  const r = await get({ read: true });
  localStorage.setItem(CRED, b64(r.rawId));
  const blob = r.getClientExtensionResults().largeBlob?.blob;
  if (!blob) return say('Angemeldet, aber in diesem Passkey liegt noch kein Spielstand.');
  const d = await unpack(blob), when = new Date(d.t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  const mine = saves();
  if (Object.keys(mine).length && JSON.stringify(mine) !== JSON.stringify(d.s) &&
      !confirm('Den Stand auf diesem Gerät durch den aus dem Passkey (' + when + ') ersetzen?')) return say('Nichts geändert.');
  Object.keys(mine).forEach(k => localStorage.removeItem(k));
  for (const [k, v] of Object.entries(d.s)) if (!k.startsWith(META)) localStorage.setItem(k, v);
  localStorage.setItem(TIME, d.t); last = JSON.stringify(saves());
  render(); say('Spielstand vom ' + when + ' geladen.');
});
if (!window.PublicKeyCredential) { $('pkSave').disabled = $('pkLoad').disabled = true; say('Dieser Browser kann keine Passkeys.'); }

/* ---------- Spiel ---------- */
window.RufflePlayer = window.RufflePlayer || {};
window.RufflePlayer.config = {
  publicPath: 'ruffle/', autoplay: 'on', unmuteOverlay: 'hidden', letterbox: 'on', splashScreen: false,
  contextMenu: 'off', allowScriptAccess: false, allowNetworking: 'internal', openUrlMode: 'deny',
  scale: 'showAll', quality: 'high', forceScale: true,
  polyfills: false, showSwfDownload: false
};
let player = null, timer = 0, lib = null;
const loadRuffle = () => lib ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'ruffle/ruffle.js';
  s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('Ruffle fehlt')); }; document.head.append(s);
});
$('play').onclick = async () => {
  $('play').disabled = true;
  try {
    await loadRuffle();
    $('home').hidden = true; $('game').hidden = false;
    player = window.RufflePlayer.newest().createPlayer();
    player.setAttribute('id', 'rp');
    $('stage').append(player);
    await player.ruffle().load({ data: swf, swfFileName: 'game.swf' });
    player.focus?.();
    timer = setInterval(track, 2000);
    cacheAssets();
  } catch (e) { stop(); say('Das Spiel konnte nicht starten: ' + e.message); }
  $('play').disabled = false;
};
function stop() {
  clearInterval(timer);
  if (player) { player.remove(); player = null; } // Ruffle schreibt beim Entfernen offene Spielstände
  if (document.fullscreenElement) document.exitFullscreen();
  $('game').hidden = true; $('home').hidden = false;
  track(); render();
}
$('exit').onclick = stop;
addEventListener('pagehide', () => { if (player) stop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && player) track(); });
if (document.documentElement.requestFullscreen && !matchMedia('(display-mode:standalone)').matches) {
  $('full').hidden = false;
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('game').requestFullscreen().catch(() => {});
}
if (navigator.standalone || matchMedia('(display-mode:standalone)').matches) $('a2hs').hidden = true;

// Browsergesten auf dem Spielfeld abschalten, damit Ruffle jeden Tipp und jedes
// Halten als durchgehenden Mausklick bekommt (sonst klauen Scroll, Doppeltipp-Zoom
// und das Lupe-/Kontextmenü von iOS die Events in den Minispielen).
for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu']) $('game').addEventListener(t, e => e.preventDefault());
let lastTap = 0;
$('game').addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTap < 350) e.preventDefault();   // Doppeltipp-Zoom unterbinden
  lastTap = now;
}, { passive: false });
// Tippt man ins Spiel, Ruffle den Fokus geben – dann öffnet es bei Textfeldern
// von selbst die native iPhone-Tastatur (eingebaute virtuelle Tastatur).
$('stage').addEventListener('pointerdown', () => player?.focus?.());

/* ---------- Tasten an Ruffle schicken ----------
   Ruffle verteilt Tastendrücke über sein eigenes <ruffle-player>-Element (nicht
   über window) und nur, wenn es den Fokus hat. Darum feuern wir keydown/keyup
   genau dorthin, nach vorherigem focus(). */
function keyTarget() { return (player && (player.querySelector('canvas') || player)) || document.body; }
function key(type, key, code, keyCode) {
  const el = keyTarget();
  el.dispatchEvent(new KeyboardEvent(type, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true, view: window }));
}
// einmal drücken (down + kurz darauf up)
function tap(key_, code, keyCode) { player?.focus?.(); key('keydown', key_, code, keyCode); setTimeout(() => key('keyup', key_, code, keyCode), 60); }

/* ---------- Leertaste / Schlafen ----------
   Viele Office-Slacking-Minispiele (u.a. Schlafen) wollen eine gehaltene oder
   schnell wiederholte Leertaste. Der Nav-Knopf hält beim Drücken die Leertaste
   gedrückt UND feuert währenddessen wiederholt, damit beide Varianten greifen. */
let spaceHold = 0;
function spaceDown() {
  player?.focus?.();
  key('keydown', ' ', 'Space', 32);
  $('space').classList.add('on');
  clearInterval(spaceHold);
  spaceHold = setInterval(() => { key('keyup', ' ', 'Space', 32); key('keydown', ' ', 'Space', 32); }, 90);
}
function spaceUp() {
  clearInterval(spaceHold); spaceHold = 0;
  key('keyup', ' ', 'Space', 32);
  $('space').classList.remove('on');
}
const sp = $('space');
sp.addEventListener('pointerdown', e => { e.preventDefault(); sp.setPointerCapture(e.pointerId); spaceDown(); });
sp.addEventListener('pointerup', e => { e.preventDefault(); spaceUp(); });
sp.addEventListener('pointercancel', spaceUp);
sp.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- Bildschirmtastatur (ausklappbar) ---------- */
const SPECIAL = {
  '⌫': ['Backspace', 'Backspace', 8], '⎵': [' ', 'Space', 32], '⏎': ['Enter', 'Enter', 13],
  '←': ['ArrowLeft', 'ArrowLeft', 37], '→': ['ArrowRight', 'ArrowRight', 39],
  '↑': ['ArrowUp', 'ArrowUp', 38], '↓': ['ArrowDown', 'ArrowDown', 40]
};
const spec = c => SPECIAL[c] || [c, /\d/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)];
// zweite Ebene mit Umlauten, Satzzeichen und Pfeilen
const LAYERS = [
  ['1234567890', 'qwertzuiop', 'asdfghjkl', ['⇧', 'y','x','c','v','b','n','m', '⌫'], ['123', '⎵', '⏎']],
  ['äöüß@#€%&*', '.,!?:;\'"-', '+=/()[]', ['⇧', '←','↑','↓','→', '⌫'], ['ABC', '⎵', '⏎']]
];
let shift = false, layer = 0;
function buildKeys() {
  const host = $('keys'); host.textContent = '';
  for (const line of LAYERS[layer]) {
    const d = document.createElement('div');
    for (const c of line) {
      const b = document.createElement('button');
      if (c === '⎵') { b.className = 'wide'; b.textContent = 'Leer'; }
      else if (c === '⇧') { b.className = 'mod'; b.textContent = '⇧'; if (shift) b.classList.add('on'); }
      else if (c === '123' || c === 'ABC') { b.className = 'mod'; b.textContent = c; }
      else b.textContent = shift && c.length === 1 && c >= 'a' && c <= 'z' ? c.toUpperCase() : c;

      if (c === '⇧') { b.onclick = () => { shift = !shift; buildKeys(); }; d.append(b); continue; }
      if (c === '123' || c === 'ABC') { b.onclick = () => { layer = layer ? 0 : 1; buildKeys(); }; d.append(b); continue; }

      const label = b.textContent, [k, code, keyCode] = spec(c === '⎵' ? '⎵' : label);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on');
        player?.focus?.(); key('keydown', k, code, keyCode);
      });
      const up = () => { if (b.classList.contains('on')) { b.classList.remove('on'); key('keyup', k, code, keyCode); if (shift && k.length === 1) { shift = false; buildKeys(); } } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('mousedown', e => e.preventDefault());
      d.append(b);
    }
    host.append(d);
  }
}
buildKeys();
$('kbd').onclick = () => { const h = $('keys').hidden = !$('keys').hidden; $('kbd').setAttribute('aria-pressed', !h); };

/* ---------- Offline ---------- */
async function cacheAssets() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  reg.active.postMessage(performance.getEntriesByType('resource').map(r => r.name).filter(u => u.includes('/ruffle/')));
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
fromCache().then(b => {
  swf = b; last = JSON.stringify(saves());
  if (swf) render();
  else autoLoad(false);   // beim allerersten Start selbst holen, ohne direkt zu spielen
});
