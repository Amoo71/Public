'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const META = 'slk:meta:', CRED = META + 'cred', TIME = META + 'saved';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(META + k)) ?? d; } catch (e) { return d; } };
const keep = (k, v) => { try { localStorage.setItem(META + k, JSON.stringify(v)); } catch (e) {} };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const settings = load('set', { style: 'joystick', size: 100 });

/* ========== Spiele ========== */
let GAMES = [], current = null, tab = 'home', cat = 'Alle', fav = load('fav', []), recent = load('recent', []);
const byId = id => GAMES.find(g => g.id === id);
const small = (u, w) => 'https://wsrv.nl/?url=' + encodeURIComponent(u.replace('https://', '')) + '&w=' + w + '&we&output=webp&q=75&maxage=1y';   // verkleinert und schnell ausgeliefert
const raw = g => 'https://archive.org/services/img/' + g.id;
const cover = g => small(raw(g), 360);
function picture(g, later) {   // Titelbild blendet weich ein; faellt der Bilddienst aus, kommt es direkt vom Archive
  const im = el('img'); im.alt = ''; im.decoding = 'async'; im.draggable = false; if (later) im.loading = 'lazy';
  im.onload = () => im.classList.add('ok'); im.onerror = () => { if (im.src === raw(g)) im.remove(); else im.src = raw(g); };
  im.src = cover(g); return im;
}
const big = async g => { const f = await files(g.id); if (!f.pic) return null; const p = new Image(); p.src = small(f.pic, 800); await p.decode(); return p.src; };
const together = g => !!(g.p2 || g.duo);
const FEATURED = ['gunmayhem', 'stick-war', 'fireboy-watergirl-the-forest-temple_202401', 'learn_to_fly_2', 'flash_papaspizzeria', 'the-fancy-pants-adventure-world-3-1.50', 'strikeforceheroes_202310', 'office-slacking_5', 'bloonstd4_20210408'];

/* ========== Speicher fuer Spieldateien ========== */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('arcade', 1); r.onupgradeneeded = () => r.result.createObjectStore('swf'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction('swf', mode), q = fn(t.objectStore('swf')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; });
}
const isSwf = b => b.length > 8 && 'FCZ'.includes(String.fromCharCode(b[0])) && b[1] === 87 && b[2] === 83;
const meta = {};
async function files(id) {   // Dateiliste beim Archive nachschlagen statt Dateinamen zu raten
  if (meta[id]) return meta[id];
  const r = await fetch('https://archive.org/metadata/' + id + '/files');
  if (!r.ok) throw new Error('Archive ' + r.status);
  const l = (await r.json()).result || [], by = re => l.filter(f => re.test(f.name)).sort((a, b) => b.size - a.size);
  const url = (f, h) => h + id + '/' + f.name.split('/').map(encodeURIComponent).join('/');
  // nur cors.archive.org erlaubt das Laden von fremden Seiten aus; Bilder gehen ueber die normale Adresse
  return meta[id] = { swf: by(/\.swf$/i).map(f => url(f, 'https://cors.archive.org/cors/')), pic: by(/^(?!.*(__ia_thumb|_thumb|spectro)).*\.(png|jpe?g|gif)$/i).map(f => url(f, 'https://archive.org/download/'))[0] };
}
async function getSwf(g, progress) {
  try { const v = await idb('readonly', s => s.get(g.id)); if (v) return new Uint8Array(v); } catch (e) {}
  let err = 'keine Spieldatei gefunden';
  for (let round = 0; round < 5; round++) {   // das Archive hat oefter kurze Aussetzer
    if (round) await new Promise(r => setTimeout(r, 700 * round));
    try {
      for (let url of (await files(g.id)).swf.slice(0, 3)) {
        if (round % 2) url = url.replace('//cors.archive.org/', '//archive.org/');   // zweiter Zugang
        const stop = new AbortController(); let dog = 0; const kick = () => { clearTimeout(dog); dog = setTimeout(() => stop.abort(), 15000); }; kick();
        try {
          const r = await fetch(url, { signal: stop.signal, cache: round ? 'no-store' : 'default' }); if (!r.ok) { err = 'Archive ' + r.status; continue; }
          const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let n = 0;
          for (;;) { const { done, value } = await rd.read(); if (done) break; kick(); parts.push(value); n += value.length; progress?.(n, total); }
          const b = new Uint8Array(await new Blob(parts).arrayBuffer());
          if (!isSwf(b)) { err = 'keine gültige Spieldatei'; continue; }
          await storeSwf(g, b); return b;
        } catch (e) { err = 'keine Verbindung zum Archive'; } finally { clearTimeout(dog); }
      }
    } catch (e) { err = 'keine Verbindung zum Archive'; }
  }
  throw new Error(err);
}
/* ========== Automatisch speichern ==========
   Ruffle schreibt offene Spielstaende nur beim Ereignis "pagehide". Das loesen wir alle
   5 Sekunden und beim Wegwischen selbst aus. Eine zweite Kopie liegt in IndexedDB. */
let saved = '';
function autosave() {
  if (player) window.dispatchEvent(new Event('pagehide'));
  const s = saves(), j = JSON.stringify(s); if (j === saved || j === '{}') return;
  saved = j; localStorage.setItem(TIME, Date.now()); idb('readwrite', o => o.put({ t: Date.now(), s }, 'spielstaende')).catch(() => {});
}
async function restore() {   // fehlt etwas im Browserspeicher, kommt es aus der Kopie zurueck
  try { const c = await idb('readonly', o => o.get('spielstaende')); for (const [k, v] of Object.entries(c?.s || {})) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch (e) {}
  saved = JSON.stringify(saves());
}
function adopt(g) {   // Staende aus der alten Version lagen fuer alle Spiele unter einem Namen
  if (!g.old) return; const a = location.hostname + '/game.swf/', b = location.hostname + '/' + g.id + '.swf/', ks = Object.keys(localStorage);
  if (!ks.some(k => k.startsWith(b))) for (const k of ks) if (k.startsWith(a)) localStorage.setItem(b + k.slice(a.length), localStorage.getItem(k));
}
async function storeSwf(g, b) { try { await idb('readwrite', s => s.put(b.buffer, g.id)); navigator.storage?.persist?.(); } catch (e) {} }

/* ========== Launcher ========== */
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '300px' });
function tile(g, i) {
  const t = el('button', 'tile'); t.style.setProperty('--i', i % 6); t.setAttribute('aria-label', g.name);
  const im = picture(g, i > 3); t.append(im, el('span', 'cap', g.name)); if (together(g)) { const b = el('span', 'duo'); b.append(icon('two')); t.append(b); }
  t.onclick = () => openGame(g, t); seen.observe(t); return t;
}
let cards = [], heroW = 0, heroX = 0;
function heroCards() {
  const h = $('hero'); h.textContent = '';
  cards = FEATURED.map(byId).filter(Boolean).map(g => {
    const c = el('button', 'hcard'), im = picture(g), t = el('span', 'htitle', g.name); c.setAttribute('aria-label', g.name);
    c.append(im, t); c.onclick = () => openGame(g, c); h.append(c); return { g, c, im, t };
  });
  h.addEventListener('scroll', () => { heroX = h.scrollLeft; tick ||= requestAnimationFrame(tilt); }, { passive: true });
}
function measure() {   // Masse nur einmal lesen, nicht bei jedem Bild
  const h = $('hero'); if (!h.clientWidth) return; heroW = h.clientWidth; h.scrollLeft = heroX;
  for (const x of cards) { x.w = x.c.offsetWidth; x.m = x.c.offsetLeft + x.w / 2; } tilt();
}
let centre = null, tick = 0, ambT = 0;
function tilt() {   // Karussell: Karten drehen sich je nach Abstand zur Mitte in den Raum
  tick = 0; const mid = heroX + heroW / 2; let best = null, bd = 1e9;
  for (const x of cards) {
    const d = (x.m - mid) / x.w, k = Math.max(-1.6, Math.min(1.6, d)), a = Math.abs(d); if (a < bd) { bd = a; best = x; }
    if (x.k === k) continue; x.k = k;
    if (!calm) x.c.style.transform = `translate3d(${-k * 9}%,0,${-Math.abs(k) * 130}px) rotateY(${-k * 30}deg)`;
    x.t.style.opacity = 1 - Math.min(1, Math.abs(k) * 1.8);
  }
  if (best && best !== centre) {
    centre = best; clearTimeout(ambT);
    ambT = setTimeout(() => { ambient(best.im); if (!best.hd) { best.hd = 1; big(best.g).then(u => { if (u) best.im.src = u; }).catch(() => {}); } }, 220);
  }
}
let ambOn = 0;
const dot = el('canvas'); dot.width = dot.height = 6;
const wash = (cv, im) => { try { const d = dot.getContext('2d'), x = cv.getContext('2d'); d.imageSmoothingQuality = x.imageSmoothingQuality = 'high'; d.drawImage(im, 0, 0, 6, 6); x.drawImage(dot, 0, 0, cv.width, cv.height); return true; } catch (e) { return false; } };   // winzige Kopie, gross gezogen = weich, ohne teuren Filter
function ambient(im) {
  if (!im.isConnected) return; if (!im.complete || !im.naturalWidth) { im.addEventListener('load', () => { if (centre?.im === im) ambient(im); }, { once: true }); return; }
  const a = $(ambOn ? 'amb1' : 'amb2'), b = $(ambOn ? 'amb2' : 'amb1'); if (!wash(a, im)) return; a.classList.add('on'); b.classList.remove('on'); ambOn ^= 1;
}
function shelf(name, l) {
  const r = el('section', 'shelf'), row = el('div', 'row'), h = el('button', 'more'); h.append(el('h2', '', name), icon('r')); h.onclick = () => { cat = name; go('search'); }; if (name === 'Zuletzt') h.disabled = true;
  l.forEach((g, i) => row.append(tile(g, i))); r.append(h, row); return r;
}
let lastShelf = null, lastKey = '';
function shelves() {   // die Regale bleiben stehen, nur "Zuletzt" wird erneuert
  const s = $('shelves'); if (!s.childElementCount) for (const c of cats()) s.append(shelf(c, GAMES.filter(g => g.cat === c)));
  const key = recent.join(); if (key === lastKey) return; lastKey = key; lastShelf?.remove(); lastShelf = null;
  const l = recent.map(byId).filter(Boolean); if (l.length) s.prepend(lastShelf = shelf('Zuletzt', l));
}
const cats = () => [...new Set(GAMES.map(g => g.cat))];
const made = new Map();   // Kacheln wiederverwenden, dann flackert beim Suchen nichts
function list() {
  const q = $('q').value.trim().toLowerCase();
  const l = GAMES.filter(x => tab === 'coop' ? together(x) : tab === 'fav' ? fav.includes(x.id) : (q ? x.name.toLowerCase().includes(q) : cat === 'Alle' || x.cat === cat));
  $('grid').replaceChildren(...l.map((x, i) => { if (!made.has(x.id)) made.set(x.id, tile(x, i)); return made.get(x.id); })); $('empty').hidden = !!l.length;
  $('empty').textContent = tab === 'fav' ? 'Tippe bei einem Spiel auf das Herz.' : 'Nichts gefunden.';
}
function chips() { const h = $('chips'); h.textContent = ''; for (const c of ['Alle', ...cats()]) { const b = el('button', 'chip', c); b.setAttribute('aria-pressed', c === cat); b.onclick = () => { cat = c; $('q').value = ''; chips(); list(); }; h.append(b); } }
function go(t) {
  tab = t; const b = document.querySelector(`#dock [data-tab=${t}]`);
  document.querySelectorAll('#dock button').forEach(x => x.setAttribute('aria-current', x === b)); $('lens').style.transform = `translateX(${b.offsetLeft - 6}px)`;
  $('vHome').hidden = t !== 'home'; $('vList').hidden = t === 'home'; $('search').hidden = $('chips').hidden = t !== 'search'; $('pinForm').hidden = t !== 'coop';
  scrollTo(0, 0); if (t === 'home') { shelves(); measure(); } else { if (t === 'search') chips(); list(); }
}
document.querySelectorAll('#dock button').forEach(b => b.onclick = () => { if (b.dataset.tab === 'search' && tab !== 'search') { cat = 'Alle'; $('q').value = ''; } go(b.dataset.tab); });
$('q').oninput = list;
// Lichtreflex folgt dem Finger
addEventListener('pointerdown', e => { const g = e.target.closest?.('.glass'); if (!g) return; const r = g.getBoundingClientRect(); g.style.setProperty('--lx', e.clientX - r.left + 'px'); g.style.setProperty('--ly', e.clientY - r.top + 'px'); }, { passive: true });

/* ========== Fenster ========== */
const lock = () => document.documentElement.classList.toggle('lock', !!document.querySelector('.scrim.open'));   // dahinter scrollt nichts mit
function openWin(id) { const w = $(id); clearTimeout(w.t); w.hidden = false; w.offsetWidth; w.classList.add('open'); lock(); }
function closeWin(id) { const w = $(id); w.classList.remove('open'); lock(); w.t = setTimeout(() => w.hidden = true, calm ? 0 : 280); }
document.querySelectorAll('.scrim').forEach(w => w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-close]')) closeWin(w.id); }));
addEventListener('keydown', e => { if (e.key === 'Escape' && e.isTrusted) document.querySelectorAll('.scrim.open').forEach(w => closeWin(w.id)); });

/* ========== Spielfenster ========== */
const KIND = { m: 'Touch', k: 'Joystick', a: 'Joystick und Touch', s: 'Touch und Tasten' };
function openGame(g, from) {
  current = g; $('dName').textContent = g.name; $('dSub').textContent = g.cat + ' · ' + KIND[g.kind] + (together(g) ? ' · 2 Spieler' : '');
  $('state').textContent = ''; $('pick').hidden = true; busyPlay(null);
  const im = picture(g); im.id = 'dImg'; $('dCover').replaceChildren(im);
  const tint = from?.querySelector('img'); if (tint?.naturalWidth) wash($('dAmb'), tint); else im.addEventListener('load', () => wash($('dAmb'), im), { once: true });
  big(g).then(u => { if (u && current === g) im.src = u; }).catch(() => {}); heart();
  if (from) { const r = from.getBoundingClientRect(); $('detail').style.setProperty('--ox', r.left + r.width / 2 - innerWidth / 2 + 'px'); $('detail').style.setProperty('--oy', r.top + r.height / 2 - innerHeight / 2 + 'px'); }
  openWin('detail');
}
const heart = () => $('fav').setAttribute('aria-pressed', fav.includes(current.id));
$('fav').onclick = () => { fav = fav.includes(current.id) ? fav.filter(x => x !== current.id) : [current.id, ...fav]; keep('fav', fav); heart(); if (tab === 'fav') list(); };
function busyPlay(p) { const b = $('play'); b.disabled = p !== null; b.style.setProperty('--p', (p || 0) * 100 + '%'); $('playT').textContent = p === null ? 'Spielen' : p < 1 ? Math.round(p * 100) + ' %' : 'Startet'; }
$('play').onclick = async () => {
  const g = current; busyPlay(0); $('state').textContent = '';
  try { const b = await getSwf(g, (n, t) => { if (current === g) busyPlay(t ? Math.min(.99, n / t) : .5); }); if (current !== g || $('detail').hidden) return busyPlay(null); busyPlay(1); await start(g, b); }
  catch (e) { $('state').textContent = 'Geht gerade nicht: ' + e.message + '.'; $('pick').hidden = false; }
  busyPlay(null);
};
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const b = new Uint8Array(await f.arrayBuffer());
  if (!isSwf(b)) { $('state').textContent = 'Das ist keine SWF-Datei.'; return; } await storeSwf(current, b); $('play').click();
};

/* ========== Ruffle ========== */
window.RufflePlayer = window.RufflePlayer || {};
window.RufflePlayer.config = { publicPath: '../slacking/ruffle/', autoplay: 'on', unmuteOverlay: 'hidden', letterbox: 'on', splashScreen: false, contextMenu: 'off', allowScriptAccess: false, allowNetworking: 'internal', openUrlMode: 'deny', scale: 'showAll', quality: 'medium', forceScale: true, polyfills: false, showSwfDownload: false, warnOnUnsupportedContent: false };
let player = null, timer = 0, lib = null, wake = null;
const loadRuffle = () => lib ||= new Promise((ok, no) => { const s = el('script'); s.src = '../slacking/ruffle/ruffle.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('Player lädt nicht')); }; document.head.append(s); });
const canvas = () => player?.shadowRoot?.querySelector('canvas');   // steckt im Shadow DOM
async function start(g, data) {
  await loadRuffle(); stop(); await restore(); adopt(g);
  $('game').hidden = false; $('game').dataset.kind = g.kind; document.body.classList.add('playing');
  try {
    player = window.RufflePlayer.newest().createPlayer(); $('stage').append(player);
    const p = player; player.addEventListener('loadedmetadata', () => { const m = p.ruffle().metadata; if (m?.width > 0) $('game').style.setProperty('--ar', m.width / m.height); });
    await player.ruffle().load({ data, swfFileName: g.id + '.swf' });
  } catch (e) { stop(); throw e; }
  closeWin('detail'); buildPad(); focusGame(); timer = setInterval(autosave, 5000); cacheAssets();
  recent = [g.id, ...recent.filter(x => x !== g.id)].slice(0, 12); keep('recent', recent);
  try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {}
}
function stop() {
  clearInterval(timer); K.clear(); autosave(); window.coopStop?.(); wake?.release?.().catch(() => {}); wake = null;
  if (player) { player.remove(); player = null; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('game').hidden = true; $('game').classList.remove('second'); presetP2 = null; $('pad').textContent = ''; document.body.classList.remove('playing'); autosave();
}
$('exit').onclick = () => { stop(); if (fresh) return location.reload(); if (tab === 'home') { shelves(); measure(); } };
addEventListener('pagehide', e => { if (e.isTrusted) { K.clear(); setTimeout(autosave); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { K.clear(); autosave(); } });
const focusGame = () => { if (player && document.activeElement !== player) player.focus({ preventScroll: true }); };
if (document.documentElement.requestFullscreen) { $('full').hidden = false; $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('game').requestFullscreen().catch(() => {}); }
for (const id of ['game']) for (const t of ['gesturestart', 'contextmenu', 'selectstart']) $(id).addEventListener(t, e => e.preventDefault());

/* ========== Tasten ========== */
const KEY = { up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40], left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39], space: [' ', 'Space', 32], ctrl: ['Control', 'ControlLeft', 17], shift: ['Shift', 'ShiftLeft', 16], enter: ['Enter', 'Enter', 13], esc: ['Escape', 'Escape', 27], '[': ['[', 'BracketLeft', 219], ']': [']', 'BracketRight', 221], ',': [',', 'Comma', 188], '.': ['.', 'Period', 190], '/': ['/', 'Slash', 191], '+': ['+', 'NumpadAdd', 107], back: ['Backspace', 'Backspace', 8] };
for (const c of 'abcdefghijklmnopqrstuvwxyz') KEY[c] = [c, 'Key' + c.toUpperCase(), c.toUpperCase().charCodeAt(0)];
for (const n of '0123456789') { KEY[n] = [n, 'Digit' + n, 48 + +n]; KEY['num' + n] = [n, 'Numpad' + n, 96 + +n]; }
const LABEL = { up: '↑', down: '↓', left: '←', right: '→', space: 'Leer', ctrl: 'Strg', shift: 'Shift', enter: 'Enter', esc: 'Esc', back: '⌫' };
const label = k => k ? LABEL[k] || (k.startsWith('num') ? 'N' + k[3] : k.toUpperCase()) : '–';
/* Jede Taste bleibt mindestens 110 ms unten: Flash-Spiele fragen nur 12- bis 30-mal
   pro Sekunde ab, ein kurzer Tipp ginge sonst zwischen zwei Bildern verloren. */
const K = {
  h: new Map(),
  send(t, k) { if (window.netKey?.(t, KEY[k])) return; const [key, code, keyCode] = KEY[k]; player?.dispatchEvent(new KeyboardEvent(t, { key, code, keyCode, which: keyCode, bubbles: true, composed: true, cancelable: true })); },
  down(k) { if (!KEY[k]) return; focusGame(); let s = this.h.get(k); if (s?.off) { clearTimeout(s.off); this.send('keyup', k); s = null; } if (s) { s.n++; return; } this.h.set(k, { n: 1, t: performance.now() }); this.send('keydown', k); },
  up(k) { const s = this.h.get(k); if (!s || s.off || --s.n > 0) return; const fin = () => { this.h.delete(k); this.send('keyup', k); }, w = 110 - (performance.now() - s.t); if (w > 0) s.off = setTimeout(fin, w); else fin(); },
  clear() { for (const [k, s] of this.h) { clearTimeout(s.off); this.send('keyup', k); } this.h.clear(); }
};

/* ========== Belegung je Spiel und Spieler: [hoch, runter, links, rechts, A, B, C] ========== */
const SLOT = ['u', 'd', 'l', 'r', 'A', 'B', 'C'];
const base = (g, p) => g[p] || (p === 'p2' ? g.p1 : null) || (g.kind === 's' ? [null, null, 'left', 'right', null, null, null] : g.kind === 'k' || g.kind === 'a' ? ['up', 'down', 'left', 'right', 'space', null, null] : [null, null, null, null, null, null, null]);
let presetP2 = null;   // Vorschlag von Handy 1, solange Handy 2 nichts Eigenes eingestellt hat
const mapOf = (g, p) => load('ctl:' + g.id, {})[p] || (p === 'p2' && presetP2) || base(g, p);
const me = () => window.netRole?.() === 1 ? 'p2' : 'p1';

/* ========== Bedienfeld (auch fuer das zweite Handy) ========== */
function press(b, on, off) {
  let id = null;
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch (x) {} b.classList.add('on'); navigator.vibrate?.(8); on(); });
  const end = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('on'); off(); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end);
}
function stick(send) {
  const j = el('div', 'joy'), s = el('i'); j.append(s); let id = null, st = '';
  const set = (x, y) => { const d = Math.hypot(x, y), r = j.offsetWidth * .34, k = d > r ? r / d : 1; s.style.transform = `translate(${x * k}px,${y * k}px)`; let n = ''; if (d > j.offsetWidth * .13) { const a = Math.atan2(y, x) / Math.PI * 4; const o = Math.round(a); n = ['r', 'rd', 'd', 'ld', 'l', 'lu', 'u', 'ru'][(o + 8) % 8]; } apply(n); };
  const apply = n => { if (n === st) return; for (const c of 'udlr') if (st.includes(c) !== n.includes(c)) send(c, n.includes(c)); st = n; };
  const mv = e => { const r = j.getBoundingClientRect(); set(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); };
  j.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { j.setPointerCapture(id); } catch (x) {} j.classList.add('on'); mv(e); });
  j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; j.classList.remove('on'); s.style.transform = ''; apply(''); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) j.addEventListener(t, end);
  return j;
}
function cross(send) { const d = el('div', 'dpad'); for (const c of 'udlr') { const b = el('button', 'k ' + c); b.append(icon(c)); b.setAttribute('aria-label', { u: 'Hoch', d: 'Runter', l: 'Links', r: 'Rechts' }[c]); press(b, () => send(c, true), () => send(c, false)); d.append(b); } return d; }
function padInto(host, m, send) {   // m = welche der 7 Plaetze belegt sind
  host.textContent = ''; host.style.setProperty('--s', settings.size / 100);
  const L = el('div', 'side'), R = el('div', 'side btns'); host.append(L, R);
  if (m.slice(0, 4).some(Boolean)) L.append(settings.style === 'dpad' ? cross(send) : stick(send));
  m.slice(4).forEach((k, i) => { if (!k) return; const b = el('button', 'k act n' + i, 'ABC'[i]); press(b, () => send('ABC'[i], true), () => send('ABC'[i], false)); R.append(b); });
}
function buildPad() {
  const g = current, host = $('pad'), m = mapOf(g, me()); K.clear(); host.className = '';
  if (g.kind === 's') {
    host.textContent = ''; host.className = 'slack'; host.style.setProperty('--s', settings.size / 100);
    const add = (cls, k, content) => { const b = el('button', 'k ' + cls); b.append(content); b.setAttribute('aria-label', label(k)); press(b, () => K.down(k), () => K.up(k)); return b; };
    const nums = el('div', 'nums'); for (const c of '1234567890+') nums.append(add('num', c, c));
    host.append(add('arrow l', m[2] || 'left', icon('l')), nums, add('arrow r', m[3] || 'right', icon('r')));
  } else { host.classList.toggle('none', !m.some(Boolean)); padInto(host, m, (s, on) => { const k = m[SLOT.indexOf(s)]; if (k) on ? K.down(k) : K.up(k); }); }
}

/* ========== Steuerung einstellen ========== */
let who = 'p1', slot = -1;
const PICK = ['up', 'down', 'left', 'right', 'space', 'enter', 'shift', 'ctrl', ...'abcdefghijklmnopqrstuvwxyz1234567890[],./+', 'num0', 'num1', 'num2', 'num3', 'num4', 'num5'];
function cfgUI() {
  $('segP').hidden = !!window.netOn?.(); const m = mapOf(current, who); document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === who)); document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === settings.style)); $('size').value = settings.size;
  const h = $('map'); h.textContent = '';
  SLOT.forEach((s, i) => { const b = el('button', 'slot s' + s); b.setAttribute('aria-pressed', i === slot); b.append('udlr'.includes(s) ? icon(s) : el('b', '', s), el('span', '', label(m[i]))); b.onclick = () => { slot = slot === i ? -1 : i; cfgUI(); }; h.append(b); });
  const p = $('picker'); p.hidden = slot < 0; p.textContent = '';
  if (slot >= 0) for (const k of [null, ...PICK]) { const b = el('button', 'pk', label(k)); b.onclick = () => { const c = load('ctl:' + current.id, {}); c[who] = m.map((x, i) => i === slot ? k : x); keep('ctl:' + current.id, c); slot = -1; cfgUI(); buildPad(); }; p.append(b); }
}
$('cfg').onclick = () => { if (!current) return; K.clear(); slot = -1; who = me(); cfgUI(); openWin('cfgSheet'); };
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { who = b.dataset.p; slot = -1; cfgUI(); });
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { settings.style = b.dataset.s; keep('set', settings); cfgUI(); buildPad(); });
$('size').oninput = e => { settings.size = +e.target.value; keep('set', settings); $('pad').style.setProperty('--s', settings.size / 100); };
$('reset').onclick = () => { const c = load('ctl:' + current.id, {}); if (window.netOn?.()) delete c[me()]; else { delete c.p1; delete c.p2; } keep('ctl:' + current.id, c); settings.style = 'joystick'; settings.size = 100; keep('set', settings); slot = -1; cfgUI(); buildPad(); };

/* ========== Spielstände ========== */
const say = t => { $('msg').textContent = t; };
function saves() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('slk:')) continue; const v = localStorage.getItem(k); if (v?.startsWith('AL8')) o[k] = v; } return o; }
const when = t => new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
function saveInfo() { const n = Object.keys(saves()).length, t = +localStorage.getItem(TIME); $('saveinfo').textContent = n ? 'Automatisch gesichert' + (t ? ', zuletzt ' + when(t) : '') + '.' : 'Jedes Spiel speichert automatisch. Keine Anmeldung nötig.'; }
$('openSaves').onclick = () => { saveInfo(); say(''); openWin('saves'); };
const rnd = n => crypto.getRandomValues(new Uint8Array(n)), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (b, t) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const getCred = (large, id) => navigator.credentials.get({ publicKey: { challenge: rnd(32), userVerification: 'required', allowCredentials: id ? [{ type: 'public-key', id }] : [], extensions: { largeBlob: large } } });
async function guard(fn) { $('pkSave').disabled = $('pkLoad').disabled = true; try { await fn(); } catch (e) { say(e.name === 'NotAllowedError' ? 'Abgebrochen.' : 'Fehler: ' + e.message); } $('pkSave').disabled = $('pkLoad').disabled = false; }
$('pkSave').onclick = () => guard(async () => {
  const s = saves(), cr = localStorage.getItem(CRED);
  if (!cr) {
    const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Elli’s Launcher' }, user: { id: rnd(16), name: 'Spielstand', displayName: 'Spielstand' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, extensions: { largeBlob: { support: 'preferred' } } } });
    if (!c.getClientExtensionResults().largeBlob?.supported) return say('Dieser Passkey kann keine Spielstände aufnehmen.');
    localStorage.setItem(CRED, b64(c.rawId)); return say('Passkey angelegt. Jetzt noch einmal sichern.');
  }
  if (!Object.keys(s).length) return say('Noch kein Spielstand da.');
  const blob = await pipe(new TextEncoder().encode(JSON.stringify({ v: 1, t: +localStorage.getItem(TIME) || Date.now(), s })), new CompressionStream('deflate'));
  const r = await getCred({ write: blob }, un64(cr)); say(r.getClientExtensionResults().largeBlob?.written ? 'Gesichert.' : 'Der Passkey hat den Stand nicht angenommen.');
});
$('pkLoad').onclick = () => guard(async () => {
  const r = await getCred({ read: true }); localStorage.setItem(CRED, b64(r.rawId)); const blob = r.getClientExtensionResults().largeBlob?.blob; if (!blob) return say('Im Passkey liegt kein Spielstand.');
  const d = JSON.parse(new TextDecoder().decode(await pipe(blob, new DecompressionStream('deflate')))), mine = saves();
  if (Object.keys(mine).length && JSON.stringify(mine) !== JSON.stringify(d.s) && !confirm('Stand auf diesem Gerät durch den vom ' + when(d.t) + ' ersetzen?')) return say('Nichts geändert.');
  Object.keys(mine).forEach(k => localStorage.removeItem(k)); for (const [k, v] of Object.entries(d.s)) if (!k.startsWith('slk:')) localStorage.setItem(k, v);
  localStorage.setItem(TIME, d.t); saved = ''; autosave(); saveInfo(); say('Geladen.');
});
if (!window.PublicKeyCredential) $('pkSave').disabled = $('pkLoad').disabled = true;

/* ========== Start ========== */
async function cacheAssets() { if (!('serviceWorker' in navigator)) return; const r = await navigator.serviceWorker.ready; r.active?.postMessage(performance.getEntriesByType('resource').map(x => x.name).filter(u => u.includes('/../slacking/ruffle/'))); }
let fresh = false;   // neue Version da: sofort neu laden, mitten im Spiel erst nach dem Beenden
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (document.body.classList.contains('playing') || $('play').disabled) fresh = true; else location.reload(); });
  Promise.resolve().catch(() => {});
}
async function preload() {   // alle Titelbilder im Hintergrund holen, danach sind sie immer sofort da
  if (!('serviceWorker' in navigator) || navigator.connection?.saveData) return; await navigator.serviceWorker.ready;
  const l = GAMES.map(cover); const work = async () => { for (let u; (u = l.shift());) { while (document.body.classList.contains('playing')) await new Promise(r => setTimeout(r, 3000)); try { await fetch(u, { priority: 'low' }); } catch (e) {} } };
  for (let i = 0; i < 4; i++) work();
}
restore(); navigator.storage?.persist?.();
fetch('games.json').then(r => r.json()).then(j => { GAMES = j.games; heroCards(); go('home'); setTimeout(preload, 2500); }).catch(() => { $('shelves').textContent = 'Keine Verbindung.'; });
let rs = 0; addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { if (tab === 'home' && !document.body.classList.contains('playing')) measure(); }); });
