'use strict';
/* Zu zweit: Handy 1 rechnet das Spiel und streamt das Bild, Handy 2 zeigt es und
   schickt Tasten (als Bitmaske) und Berührungen (als Maus) zurück. Die in PeerJS
   eingetragenen Relay-Server sind seit 2023 abgeschaltet, darum eigene Liste. Ein Relay
   (TURN) für schwierige Netze lässt sich in relay.json eintragen: {"url": "..."} liefert
   eine iceServers-Liste, oder {"iceServers": [...]} direkt. */
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const relay = (async () => { try { const c = await (await fetch('relay.json')).json(); const l = c.url ? await (await fetch(c.url)).json() : c.iceServers; if (Array.isArray(l)) ICE.push(...l); } catch (e) {} })();
const BITS = ['u', 'd', 'l', 'r', 'A', 'B', 'C'];
const ROOM = 'ellis-launcher-2p-';   // dahinter steht die 4-stellige PIN
const newPeer = id => new Peer(id, Object.assign({ debug: 0, config: { iceServers: ICE, sdpSemantics: 'unified-plan' } }, window.PEER_OPTS));

/* ========== Handy 1 ========== */
let peer = null, conn = null, call = null, stream = null, p2 = 0, beat = 0, dog = 0, tries = 0, joinUrl = '', mate = '';
const coopSay = t => { $('coopState').textContent = t; };
$('coop').onclick = () => { K.clear(); openWin('coopSheet'); if (!peer) host(); else if (conn?.open) coopSay('Verbunden.'); };
async function host() {
  coopSay('Einen Moment …'); await relay; if (peer || !player) return; $('qr').textContent = $('pinShow').textContent = ''; $('share').hidden = true;
  const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
  const me = peer = newPeer(ROOM + pin);
  me.on('open', () => { if (me !== peer) return; tries = 0; joinUrl = location.origin + location.pathname + '?join=' + pin; qr(joinUrl); $('pinShow').textContent = pin; $('share').hidden = false; if (!conn?.open) coopSay('PIN eingeben oder Code scannen.'); });
  me.on('connection', c => {
    if (me !== peer) return c.close();
    const who = String(c.metadata?.id || '');   // eine PIN ist leicht zu raten: ein zweiter Gast wird abgewiesen, der bekannte darf wiederkommen
    if (conn?.open && who !== mate) { c.on('open', () => { c.send({ t: 'busy' }); setTimeout(() => c.close(), 400); }); return; }
    coopSay('Handy 2 gefunden, verbinde …');
    c.on('open', () => { if (conn && conn !== c) { const o = conn; conn = null; o.close(); } hangUp(); conn = c; mate = who; coopHello(); video(); coopSay('Verbunden.'); linkUI(true); setTimeout(() => closeWin('coopSheet'), 700); });
    c.on('data', d => { if (c === conn) got(d); });
    c.on('close', () => { if (c !== conn) return; conn = null; hangUp(); applyP2(0); linkUI(false); coopSay('Spieler 2 ist weg. Mit derselben PIN geht es weiter.'); });
    c.on('error', () => {});
  });
  me.on('disconnected', () => { if (me === peer && !me.destroyed) setTimeout(() => { if (me === peer && !me.destroyed && me.disconnected) me.reconnect(); }, 1500); });
  me.on('error', e => {
    if (me !== peer || e.type === 'peer-unavailable' || e.type === 'webrtc') return;
    if (e.type === 'unavailable-id' && tries < 8) { tries++; me.destroy(); peer = null; return host(); }   // PIN gerade vergeben, naechste nehmen
    if (conn?.open) return;   // Vermittlung weg, die direkte Verbindung laeuft weiter
    me.destroy(); peer = null; if (++tries < 4) { coopSay('Neuer Versuch …'); setTimeout(() => { if (!peer && player) host(); }, 1500 * tries); } else { tries = 0; coopSay('Der Verbindungsdienst antwortet nicht. Später noch einmal versuchen.'); }
  });
}
function qr(t) { const q = qrcode(0, 'M'); q.addData(t); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); }
$('share').onclick = async () => { try { if (navigator.share) await navigator.share({ url: joinUrl }); else { await navigator.clipboard.writeText(joinUrl); coopSay('Link kopiert.'); } } catch (e) {} };
const linkUI = on => { $('link').hidden = !on; if (!on) $('link').textContent = ''; $('coop').classList.toggle('live', on); };
window.coopHello = () => { if (!conn?.open || !current) return; const m = mapOf(current, 'p2'); conn.send({ t: 'hi', name: current.name, m: current.kind === 'm' ? [] : m.map(Boolean) }); };
async function video() {
  const cv = canvas(); if (!cv?.captureStream) { conn?.send({ t: 'novideo' }); return; }
  try {
    stream = cv.captureStream(30); const tr = stream.getVideoTracks()[0]; tr.contentHint = 'motion';
    const c = call = peer.call(conn.peer, stream), scale = Math.max(1, Math.min(cv.width, cv.height) / 480);
    const tune = async () => { const s = c.peerConnection?.getSenders().find(x => x.track?.kind === 'video'); if (!s) return; const p = s.getParameters(); if (!p.encodings?.length) return; Object.assign(p.encodings[0], { maxBitrate: 2500000, maxFramerate: 30, scaleResolutionDownBy: scale }); p.degradationPreference = 'maintain-framerate'; try { await s.setParameters(p); } catch (e) {} };
    c.peerConnection?.addEventListener('connectionstatechange', () => { if (c.peerConnection.connectionState === 'connected') tune(); });
  } catch (e) { conn?.send({ t: 'novideo' }); }
}
function hangUp() { try { call?.close(); } catch (e) {} stream?.getTracks().forEach(t => t.stop()); call = stream = null; }
let ptr = false;
function got(d) {
  beat = performance.now(); if (!dog) dog = setInterval(() => { const q = performance.now() - beat; if (p2 && q > 1500) applyP2(0); if (q > 9000) { clearInterval(dog); dog = 0; conn?.close(); } }, 500);
  if (d.t === 's') applyP2(d.b | 0);
  else if (d.t === 'p') pointer(d);
  else if (d.t === 'ping') conn.send({ t: 'pong', at: d.at });
  else if (d.t === 'rtt') $('link').textContent = d.ms + ' ms';
}
function applyP2(b) { if (!current) return; const m = mapOf(current, 'p2'); BITS.forEach((s, i) => { const on = b >> i & 1; if (on !== (p2 >> i & 1) && m[i]) on ? K.down(m[i]) : K.up(m[i]); }); p2 = b; }
function pointer(d) {
  const cv = canvas(); if (!cv) return; const r = cv.getBoundingClientRect(), x = Math.min(1, Math.max(0, +d.x || 0)), y = Math.min(1, Math.max(0, +d.y || 0));
  if (d.k === 'pointerdown') { ptr = true; focusGame(); } else if (!ptr) return; if (d.k === 'pointerup') ptr = false; else if (d.k !== 'pointermove' && d.k !== 'pointerdown') return;
  const ev = k => cv.dispatchEvent(new PointerEvent(k, { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: k === 'pointermove' ? -1 : 0, buttons: d.k === 'pointerup' ? 0 : 1, clientX: r.left + x * r.width, clientY: r.top + y * r.height, bubbles: true, composed: true, cancelable: true }));
  if (d.k === 'pointerdown') ev('pointermove'); ev(d.k);
}
window.coopStop = () => { applyP2(0); p2 = 0; clearInterval(dog); dog = 0; hangUp(); const c = conn, p = peer; conn = peer = null; mate = ''; try { c?.close(); p?.destroy(); } catch (e) {} linkUI(false); closeWin('coopSheet'); };

/* ========== Handy 2 ========== */
function guest(pin) {
  const mine = Math.random().toString(36).slice(2);
  let me = null, c = null, n = 0, bits = 0, has = [], wait = 0, last = 0;
  document.body.classList.add('playing'); $('guest').hidden = false; $('home').hidden = $('dock').hidden = true;
  const v = $('gvideo'), st = (t, retry) => { $('gstate').hidden = !t; $('gstate').querySelector('span').textContent = t || ''; $('gstate').querySelector('.spin').hidden = !!retry; $('gretry').hidden = !retry; };
  const send = o => { if (c?.open) c.send(o); };
  const again = why => { clearTimeout(wait); try { me?.destroy(); } catch (e) {} me = c = null; if (++n < 5) { st('Neuer Versuch …'); wait = setTimeout(dial, 1200); } else st(why, true); };
  async function dial() {
    await relay; st(n ? 'Neuer Versuch …' : 'Verbinde …'); const p = me = newPeer(); clearTimeout(wait);
    wait = setTimeout(() => { if (p === me) again('Eure Netze lassen keine direkte Verbindung zu. Beide ins gleiche WLAN, oder Handy 2 in den Hotspot von Handy 1.'); }, 14000);
    p.on('open', () => { if (p !== me || c) return; const k = c = p.connect(ROOM + pin, { reliable: true, serialization: 'json', metadata: { id: mine } });
      k.on('open', () => { if (k !== c) return; clearTimeout(wait); n = 0; last = performance.now(); st('Bild kommt …'); });
      k.on('data', d => { if (k !== c) return; last = performance.now(); if (d.t === 'hi') { document.title = d.name; has = Array.isArray(d.m) ? d.m : []; pad(); } else if (d.t === 'pong') { const ms = Math.round(performance.now() - d.at); $('gping').textContent = ms + ' ms'; send({ t: 'rtt', ms }); } else if (d.t === 'busy') { clearTimeout(wait); const x = me; me = c = null; x.destroy(); st('Hier spielt schon jemand mit.', true); } else if (d.t === 'novideo') st('Handy 1 kann kein Bild senden. Steuern geht trotzdem.', true); });
      k.on('close', () => { if (k === c) again('Handy 1 hat das Spiel beendet.'); }); });
    p.on('call', q => { q.answer(); q.on('stream', s => { v.srcObject = s; for (const r of q.peerConnection.getReceivers()) { try { r.jitterBufferTarget = 0; } catch (e) {} try { r.playoutDelayHint = 0; } catch (e) {} } v.play().catch(() => {}); }); });
    p.on('error', e => { if (p !== me || c?.open) return; again(e.type === 'peer-unavailable' ? 'PIN nicht gefunden. Bleibt das Spiel auf Handy 1 offen?' : 'Der Verbindungsdienst antwortet nicht.'); });
  }
  v.onplaying = () => st(''); v.onresize = () => { if (v.videoWidth) $('guest').style.setProperty('--ar', v.videoWidth / v.videoHeight); };
  const state = () => send({ t: 's', b: bits });
  function pad() { bits = 0; state(); $('gpad').classList.toggle('none', !has.some(Boolean)); padInto($('gpad'), BITS.map((_, i) => has[i]), (s, on) => { const i = BITS.indexOf(s); bits = on ? bits | 1 << i : bits & ~(1 << i); state(); }); }
  setInterval(() => { if (bits) state(); }, 250);
  setInterval(() => { if (!c?.open) return; if (performance.now() - last > 9000) return again('Verbindung verloren.'); send({ t: 'ping', at: performance.now() }); }, 2000);
  let id = null, mv = null;
  const pos = e => { const r = v.getBoundingClientRect(), a = (v.videoWidth || 4) / (v.videoHeight || 3), w = Math.min(r.width, r.height * a), h = w / a; return { x: (e.clientX - r.left - (r.width - w) / 2) / w, y: (e.clientY - r.top - (r.height - h) / 2) / h }; };
  v.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { v.setPointerCapture(id); } catch (x) {} send({ t: 'p', k: 'pointerdown', ...pos(e) }); });
  v.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (!mv) requestAnimationFrame(() => { if (mv && id !== null) send({ t: 'p', k: 'pointermove', ...mv }); mv = null; }); mv = pos(e); });
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; mv = null; send({ t: 'p', k: 'pointerup', ...pos(e) }); });
  $('gretry').onclick = () => { n = 0; try { me?.destroy(); } catch (e) {} me = c = null; dial(); };
  $('gcfg').onclick = () => { settings.style = settings.style === 'dpad' ? 'joystick' : 'dpad'; keep('set', settings); pad(); };
  $('gexit').onclick = () => { const p = me; me = c = null; p?.destroy(); location.href = location.pathname; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { bits = 0; state(); } }); navigator.wakeLock?.request('screen').catch(() => {});
  dial();
}
{ const j = new URLSearchParams(location.search).get('join'); if (/^\d{4}$/.test(j || '')) guest(j); else if (j) location.replace(location.pathname); }
$('pin').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); $('pinGo').disabled = e.target.value.length !== 4; };
$('pinForm').onsubmit = e => { e.preventDefault(); const p = $('pin').value; if (/^\d{4}$/.test(p)) location.href = location.pathname + '?join=' + p; };
