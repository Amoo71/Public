'use strict';
/* Koop über WebRTC (PeerJS):
   - Handy 1 (Host): zeigt QR mit seiner Peer-ID, streamt den Spiel-Canvas als Video
     an den Gast und empfängt dessen Steuer-Events (Spieler 2 = WASD/Leertaste).
   - Handy 2 (Gast): öffnet die Seite mit ?join=<id>, verbindet sich, zeigt den
     Videostream und sendet seine Joystick-/Tasten-Eingaben zurück.
   Nur ein Gerät (Host) rechnet das Spiel – dadurch keine Spielstand-Konflikte. */

const CQ = id => document.getElementById(id);
let peer = null, conn = null, mediaCall = null;

/* ---------- gemeinsame Hilfen ---------- */
function newPeer() {
  // öffentlicher PeerJS-Cloud-Server (kostenlos) + öffentliche STUN-Server für NAT
  return new Peer({
    debug: 1,
    config: { iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ] }
  });
}
function shortId() { return 'elli-' + Math.random().toString(36).slice(2, 8); }

/* ================= HOST (Handy 1) ================= */
let hostStream = null, hostInterval = 0;
function hostStart() {
  const sheet = CQ('coopSheet'); sheet.hidden = false;
  CQ('coopState').textContent = 'Starte Verbindung …';
  CQ('qr').innerHTML = ''; CQ('coopLink').textContent = '';
  if (peer) { try { peer.destroy(); } catch (e) {} }
  const id = shortId();
  peer = new Peer(id, { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] } });

  peer.on('open', pid => {
    const url = location.origin + location.pathname + '?join=' + encodeURIComponent(pid);
    drawQR(url);
    CQ('coopState').textContent = 'Mit dem 2. Handy diesen Code scannen.';
    CQ('coopLink').innerHTML = 'oder Link öffnen:<br><b>' + url + '</b>';
  });
  peer.on('error', e => { CQ('coopState').textContent = 'Verbindungsfehler: ' + e.type + '. Internet prüfen.'; });

  // Gast verbindet sich (Daten = Steuerung)
  peer.on('connection', c => {
    conn = c;
    c.on('open', () => {
      CQ('coopState').textContent = '2. Spieler verbunden! Steuert mit WASD / Leertaste.';
      setTimeout(() => CQ('coopSheet').hidden = true, 1200);
      startStream();          // Videostream zum Gast aufbauen
    });
    c.on('data', d => { if (window.coopApplyP2) window.coopApplyP2(d.dir || {}, d.btn || {}); });
    c.on('close', () => { CQ('coopState').textContent = '2. Spieler getrennt.'; if (window.coopApplyP2) window.coopApplyP2({}, {}); });
  });
}
function startStream() {
  const cv = window.coopCanvas && window.coopCanvas();
  if (!cv || !cv.captureStream || !conn) return;
  try {
    hostStream = cv.captureStream(30);
    mediaCall = peer.call(conn.peer, hostStream);
  } catch (e) { /* Stream nicht möglich – Gast steuert dann blind weiter */ }
}
function hostStop() {
  try { mediaCall && mediaCall.close(); } catch (e) {}
  try { conn && conn.close(); } catch (e) {}
  try { hostStream && hostStream.getTracks().forEach(t => t.stop()); } catch (e) {}
  if (peer && !window.coopIsController) { try { peer.destroy(); } catch (e) {} peer = null; }
  mediaCall = conn = hostStream = null;
}
window.coopStop = hostStop;

/* QR zeichnen (qrcode.js) */
function drawQR(text) {
  const el = CQ('qr'); el.innerHTML = '';
  try {
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    el.innerHTML = qr.createImgTag(5, 12);
    const img = el.querySelector('img'); if (img) { img.style.width = '220px'; img.style.height = '220px'; img.style.borderRadius = '14px'; img.style.background = '#fff'; img.style.padding = '10px'; }
  } catch (e) { el.textContent = text; }
}

/* Koop-Button im Spiel */
const coopBtn = CQ('coop');
if (coopBtn) coopBtn.onclick = () => hostStart();
document.querySelectorAll('[data-closecoop]').forEach(b => b.onclick = () => CQ('coopSheet').hidden = true);
CQ('coopSheet')?.addEventListener('click', e => { if (e.target === CQ('coopSheet')) CQ('coopSheet').hidden = true; });

/* ================= GAST (Handy 2) ================= */
function guestStart(hostId) {
  window.coopIsController = true;
  document.getElementById('home').hidden = true;
  const g = CQ('guest'); g.hidden = false;
  CQ('gstate').textContent = 'Verbinde mit Spieler 1 …';
  peer = newPeer();
  peer.on('open', () => {
    conn = peer.connect(hostId, { reliable: false });   // unreliable = geringere Latenz für Eingaben
    conn.on('open', () => { CQ('gstate').textContent = 'Verbunden – du steuerst mit!'; setTimeout(() => CQ('gstate').hidden = true, 1500); buildGuestPad(); });
    conn.on('close', () => { CQ('gstate').hidden = false; CQ('gstate').textContent = 'Verbindung getrennt.'; });
    conn.on('error', () => { CQ('gstate').hidden = false; CQ('gstate').textContent = 'Fehler bei der Verbindung.'; });
  });
  // Videostream von Handy 1 empfangen
  peer.on('call', call => {
    call.answer();     // Gast sendet kein eigenes Video
    call.on('stream', remote => { const v = CQ('gvideo'); v.srcObject = remote; v.play().catch(() => {}); });
  });
  peer.on('error', e => { CQ('gstate').hidden = false; CQ('gstate').textContent = 'Verbindungsfehler: ' + e.type; });
}

/* Steuerung senden (gedrosselt auf Änderungen) */
let gdir = { up: false, down: false, left: false, right: false }, gbtn = { a: false, b: false };
function sendState() { if (conn && conn.open) conn.send({ dir: gdir, btn: gbtn }); }
window.coopSendDir = d => { gdir = d; sendState(); };
window.coopSendBtn = (code, on) => { /* vom Host-Controller nicht genutzt */ };

/* Gast-Joystick + Tasten (eigener, unabhängig vom Host-Controller) */
function buildGuestPad() {
  const pad = CQ('gpad'); pad.innerHTML = '';
  const left = document.createElement('div'); left.className = 'pad-left';
  left.append(guestJoystick());
  const right = document.createElement('div'); right.className = 'pad-right';
  right.append(guestBtn('A', 'a'), guestBtn('B', 'b'));
  pad.append(left, right);
}
function guestJoystick() {
  const base = document.createElement('div'); base.className = 'joy';
  const stick = document.createElement('div'); stick.className = 'joy-stick'; base.append(stick);
  let active = null, cx = 0, cy = 0, R = 46;
  const set = (dx, dy) => {
    const dist = Math.hypot(dx, dy) || 1, cl = Math.min(dist, R);
    stick.style.transform = 'translate(' + (dx / dist * cl) + 'px,' + (dy / dist * cl) + 'px)';
    const dead = 14;
    gdir = { left: dx < -dead, right: dx > dead, up: dy < -dead, down: dy > dead }; sendState();
  };
  const reset = () => { stick.style.transform = ''; gdir = { up: false, down: false, left: false, right: false }; sendState(); };
  base.addEventListener('pointerdown', e => { e.preventDefault(); active = e.pointerId; base.setPointerCapture(e.pointerId); const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width / 2 - 4; set(e.clientX - cx, e.clientY - cy); });
  base.addEventListener('pointermove', e => { if (e.pointerId === active) set(e.clientX - cx, e.clientY - cy); });
  const up = e => { if (e.pointerId === active) { active = null; reset(); } };
  base.addEventListener('pointerup', up); base.addEventListener('pointercancel', up);
  return base;
}
function guestBtn(label, k) {
  const b = document.createElement('button'); b.className = 'abtn'; b.textContent = label;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); gbtn[k] = true; sendState(); });
  const off = () => { if (b.classList.contains('on')) { b.classList.remove('on'); gbtn[k] = false; sendState(); } };
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  return b;
}
CQ('gexit').onclick = () => { try { peer && peer.destroy(); } catch (e) {} location.href = location.origin + location.pathname; };
for (const t of ['gesturestart', 'contextmenu']) CQ('guest').addEventListener(t, e => e.preventDefault());

/* ================= Start: Gast-Modus per ?join= ================= */
(function () {
  const j = new URLSearchParams(location.search).get('join');
  if (j) guestStart(j);
})();
