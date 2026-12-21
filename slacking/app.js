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
async function findGame() {
  try { const v = await idb('readonly', s => s.get('swf')); if (v) return new Uint8Array(v); } catch (e) {}
  try {
    const r = await fetch('game.swf');
    if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()); if (isSwf(b)) return b; }
  } catch (e) {}
  return null;
}
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const b = new Uint8Array(await f.arrayBuffer());
  if (!isSwf(b)) { $('state').textContent = 'Das ist keine SWF-Datei. Bitte die Datei mit der Endung .swf wählen.'; return; }
  swf = b;
  try { await idb('readwrite', s => s.put(b.buffer, 'swf')); navigator.storage?.persist?.(); }
  catch (e) { say('Die Datei passt nicht in den Browserspeicher und gilt nur bis zum Schließen.'); }
  render();
};
$('swap').onclick = () => $('file').click();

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
  $('state').textContent = swf ? 'Falls die Chefin fragt: Das hier ist eine Tabelle.' : 'Es fehlt nur noch die Spieldatei. Sie bleibt auf deinem Gerät.';
  $('play').hidden = !swf; $('pick').hidden = !!swf; $('swap').hidden = !swf;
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
  scale: 'showAll', polyfills: false, showSwfDownload: false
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
for (const t of ['gesturestart', 'contextmenu']) $('game').addEventListener(t, e => e.preventDefault());

/* ---------- Bildschirmtastatur ---------- */
const K = { '⌫': ['Backspace', 'Backspace', 8], 'Leer': [' ', 'Space', 32], '⏎': ['Enter', 'Enter', 13], '←': ['ArrowLeft', 'ArrowLeft', 37], '→': ['ArrowRight', 'ArrowRight', 39] };
const spec = c => K[c] || [c, /\d/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)];
for (const line of ['1234567890', 'qwertzuiop', 'asdfghjkl', 'yxcvbnm⌫', ['←', 'Leer', '→', '⏎']]) {
  const d = document.createElement('div');
  for (const c of line) {
    const b = document.createElement('button'), [key, code, keyCode] = spec(c);
    b.textContent = c; if (c === 'Leer') b.className = 'wide';
    const fire = t => window.dispatchEvent(new KeyboardEvent(t, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); player?.focus?.(); fire('keydown'); });
    const up = () => { if (b.classList.contains('on')) { b.classList.remove('on'); fire('keyup'); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('mousedown', e => e.preventDefault());
    d.append(b);
  }
  $('keys').append(d);
}
$('kbd').onclick = () => { const h = $('keys').hidden = !$('keys').hidden; $('kbd').setAttribute('aria-pressed', !h); };

/* ---------- Offline ---------- */
async function cacheAssets() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  reg.active.postMessage(performance.getEntriesByType('resource').map(r => r.name).filter(u => u.includes('/ruffle/')));
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
findGame().then(b => { swf = b; last = JSON.stringify(saves()); render(); });
