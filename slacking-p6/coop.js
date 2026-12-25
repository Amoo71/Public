'use strict';
/* Zu zweit ohne Videobild: beide Handys rechnen dasselbe Spiel (sync.html) und tauschen nur
   Eingaben aus. Zeit laeuft in Runden zu zwei Bildern; eine Runde startet erst, wenn die Eingaben
   beider Spieler da sind. So sehen beide immer dasselbe, fluessig und scharf.
   Wege: direkt von Handy zu Handy (WebRTC), sonst ueber oeffentliche Vermittler (MQTT). Der zweite
   Weg klappt auch, wenn jeder in seinem eigenen Mobilnetz ist. Alles ist Ende-zu-Ende verschluesselt. */
const VER = 7, TICKS = 2, TURN = 1000 / 60 * TICKS, INF = 1e9;
const BROKER = window.MQTT_OPTS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const POST = window.POST_OPTS ?? 'wss://0.peerjs.com/peerjs';   // nur zum Kennenlernen, nicht fuer das Spiel selbst
const ICE = window.ICE_OPTS || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const ENC = new TextEncoder(), DEC = new TextDecoder(), hex = n => [...rnd(n)].map(x => x.toString(16).padStart(2, '0')).join('');
const every = (ms, f) => { const t = setInterval(f, ms); f(); return () => clearInterval(t); };

/* ========== Vermittler: winziger MQTT-Client ========== */
class Mail {
  constructor(topic, got) { this.topic = topic; this.got = got; this.ws = []; this.dead = false; BROKER.forEach((u, i) => this.open(u, i, 0)); if (POST) this.knock(0); }
  get relay() { return this.ws.filter(w => w?.ok).length; }
  get up() { return this.relay + (this.post?.ok ? 1 : 0); }
  knock(n) {
    if (this.dead) return; let w; try { w = this.post = new WebSocket(POST + '?key=peerjs&id=' + this.topic.replace(/\//g, '-') + '&token=' + hex(6) + '&version=1.5.5'); } catch (e) { return; }
    w.onmessage = e => { let o; try { o = JSON.parse(e.data); } catch (x) { return; }
      if (o.type === 'OPEN') { w.ok = true; n = 0; w.ping = setInterval(() => { if (w.readyState === 1) w.send('{"type":"HEARTBEAT"}'); }, 5000); this.onup?.(); }
      else if (o.type === 'ID-TAKEN') { w.taken = true; this.ontaken?.(); }
      else if (o.payload?.d) { try { this.got(un64(o.payload.d)); } catch (x) {} } };
    w.onclose = () => { clearInterval(w.ping); w.ok = false; if (!this.dead) setTimeout(() => this.knock(n + 1), Math.min(20000, 1500 * 2 ** n)); };
  }
  open(url, i, n) {
    if (this.dead) return; let w; const retry = () => { if (this.ws[i] !== w) return; this.ws[i] = null; clearInterval(w?.ping); clearTimeout(w?.to); if (!this.dead) setTimeout(() => this.open(url, i, n + 1), Math.min(15000, 1000 * 2 ** n)); };
    try { w = new WebSocket(url, 'mqtt'); } catch (e) { return; } this.ws[i] = w; w.binaryType = 'arraybuffer'; let buf = new Uint8Array(0);
    w.to = setTimeout(() => { if (!w.ok) { w.close(); retry(); } }, 9000);
    w.onopen = () => { const id = str('elli' + hex(8)); w.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 45, ...id])); };
    w.onmessage = e => {
      w.rx = performance.now(); const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b;
      for (;;) {
        if (buf.length < 2) return; let len = 0, m = 1, p = 1, x; do { if (p >= buf.length) return; x = buf[p++]; len += (x & 127) * m; m *= 128; } while (x & 128 && p < 5);
        if (buf.length < p + len) return; const type = buf[0] >> 4, body = buf.subarray(p, p + len); buf = buf.slice(p + len);
        if (type === 2) { if (body[1]) { w.close(); return; } w.send(pkt(0x82, [0, 1, ...str(this.topic), 0])); w.ping = setInterval(() => { if (performance.now() - w.rx > 25000) { w.close(); retry(); } else if (w.readyState === 1) w.send(new Uint8Array([0xC0, 0])); }, 10000); }
        else if (type === 9) { clearTimeout(w.to); w.ok = true; n = 0; this.onup?.(); }
        else if (type === 3) { const l = body[0] << 8 | body[1]; this.got(body.slice(2 + l)); }
        else if (type !== 13) { w.close(); return; }
      }
    };
    w.onclose = retry; w.onerror = () => {};
  }
  send(topic, data, game) {
    if (!game && this.post?.ok && this.post.readyState === 1) this.post.send(JSON.stringify({ type: 'CANDIDATE', dst: topic.replace(/\//g, '-'), payload: { d: b64(data) } }));
    const t = str(topic), b = new Uint8Array(t.length + data.length); b.set(t); b.set(data, t.length); const p = pkt(0x30, b); for (const w of this.ws) if (w?.ok && w.readyState === 1 && w.bufferedAmount < 60000) w.send(p); }
  close() { this.dead = true; try { this.post?.close(); } catch (e) {} for (const w of this.ws) { if (!w) continue; clearInterval(w.ping); clearTimeout(w.to); try { w.close(); } catch (e) {} } this.ws = []; }
}
const str = s => { const b = ENC.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function pkt(h, body) { let l = body.length; const L = []; do { let x = l % 128; l = l / 128 | 0; if (l) x |= 128; L.push(x); } while (l); const r = new Uint8Array(1 + L.length + body.length); r[0] = h; r.set(L, 1); r.set(body, 1 + L.length); return r; }

/* ========== Verschluesselte Leitung mit zwei Wegen ========== */
const newKeys = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
const pubOf = async k => b64(await crypto.subtle.exportKey('raw', k.publicKey));
async function secret(k, pub) { const p = await crypto.subtle.importKey('raw', un64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []); return crypto.subtle.deriveKey({ name: 'ECDH', public: p }, k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
class Line {
  constructor(mail, topic, key, first, got) { Object.assign(this, { mail, topic, key, first, got, rtt: 0, heard: performance.now(), direct: 0, tries: 0, dead: false }); if (first) this.dial(); }
  async wrap(o) { const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, ENC.encode(JSON.stringify(o)))), r = new Uint8Array(13 + c.length); r[0] = 0xE1; r.set(iv, 1); r.set(c, 13); return r; }
  get p2p() { return this.dc?.readyState === 'open' && performance.now() - this.direct < 1200; }
  async send(o) {
    let b; try { b = await this.wrap(o); } catch (e) { return; } if (this.dead) return; const q = this.p2p;
    if (this.dc?.readyState === 'open' && this.dc.bufferedAmount < 60000) try { this.dc.send(b); } catch (e) {}
    if (!q) this.mail.send(this.topic, b, o.t === 'p');   // solange der direkte Weg nicht sicher steht, laeuft alles auch ueber den Vermittler
  }
  async take(b, dc) {
    let o; try { o = JSON.parse(DEC.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(1, 13) }, this.key, b.slice(13)))); } catch (e) { return; }
    if (this.dead) return; this.heard = performance.now(); if (dc) this.direct = this.heard;
    if (o.t === 'rtc') return this.rtc(o); this.got(o);
  }
  peer() {
    try { this.pc?.close(); } catch (e) {} const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = e => { if (e.candidate && pc === this.pc) this.send({ t: 'rtc', n: this.tries, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc !== this.pc || this.dead) return; if (pc.connectionState === 'failed' && this.first && this.tries < 5) setTimeout(() => { if (pc === this.pc && !this.dead) this.dial(); }, 4000 * this.tries); };
    return pc;
  }
  wire(dc) { this.dc = dc; dc.binaryType = 'arraybuffer'; dc.onmessage = e => this.take(new Uint8Array(e.data), true); }
  async dial() { try { this.tries++; const pc = this.peer(); this.wait = []; this.wire(pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); this.send({ t: 'rtc', n: this.tries, s: pc.localDescription.sdp, k: 'offer' }); const t = this.tries; setTimeout(() => { if (!this.dead && this.tries === t && this.dc?.readyState !== 'open' && t < 4) this.dial(); }, 9000); } catch (e) {} }
  async rtc(o) {
    try {
      if (o.k === 'offer') { if (o.n === this.tries && this.pc) return; this.tries = o.n; const pc = this.peer(), w = this.wait || []; this.wait = []; pc.ondatachannel = e => this.wire(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: o.s }); await pc.setLocalDescription(await pc.createAnswer()); this.send({ t: 'rtc', n: o.n, s: pc.localDescription.sdp, k: 'answer' }); for (const c of w) pc.addIceCandidate(c).catch(() => {}); }
      else if (o.k === 'answer') { if (o.n !== this.tries || this.pc.signalingState !== 'have-local-offer') return; await this.pc.setRemoteDescription({ type: 'answer', sdp: o.s }); for (const c of this.wait) this.pc.addIceCandidate(c).catch(() => {}); this.wait = []; }
      else if (o.c) { if (this.pc?.remoteDescription && o.n === this.tries) this.pc.addIceCandidate(o.c).catch(() => {}); else (this.wait ||= []).push(o.c); }
    } catch (e) {}
  }
  close() { this.dead = true; try { this.pc?.close(); } catch (e) {} }
}

/* ========== Spiel im Gleichschritt ========== */
let N = null;   // laufende Sitzung: { role 0 = Handy 1, 1 = Handy 2 }
let speaker = null; const sound = () => { try { speaker ||= new (window.AudioContext || window.webkitAudioContext)(); if (speaker.state !== 'running') speaker.resume(); if ('audioSession' in navigator) navigator.audioSession.type = 'playback'; } catch (e) {} };
for (const t of ['pointerup', 'click', 'touchend']) addEventListener(t, () => { if (N) sound(); }, true);
async function buildFrame(n) {
  const i = n.init, f = el('iframe'); n.box?.remove(); const box = n.box = el('div', 'sync'), pane = el('div', 'pane'); f.tabIndex = -1; f.setAttribute('scrolling', 'no'); f.style.width = i.w + 'px'; f.style.height = i.h + 'px'; box.append(f, pane); $('stage').append(box);
  $('game').style.setProperty('--ar', i.w / i.h); n.fit = () => { const r = $('stage').getBoundingClientRect(), k = Math.min(r.width / i.w, r.height / i.h); f.style.transform = `translate(${(r.width - i.w * k) / 2}px,${(r.height - i.h * k) / 2}px) scale(${k})`; n.view = { k, x: (r.width - i.w * k) / 2, y: (r.height - i.h * k) / 2 }; };
  n.ro?.disconnect(); n.ro = new ResizeObserver(n.fit); n.ro.observe($('stage')); n.fit(); touch(n, pane);
  await new Promise((ok, no) => { f.onload = ok; f.onerror = no; f.src = 'sync.html'; }); const S = f.contentWindow.SYNC; if (!S) throw new Error('Spielkern lädt nicht');
  await S.boot({ data: n.swf.slice(), name: i.id + '.swf', w: i.w, h: i.h, dpr: i.dpr, seed: i.seed, t0: i.t0, tz: i.tz, store: i.store, audio: () => speaker, onsave: n.role ? null : (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } });
  if (N !== n || n.box !== box) throw new Error('abgebrochen'); return S;
}
function touch(n, pane) {
  let id = null; const at = e => { const r = pane.getBoundingClientRect(), v = n.view; return [Math.max(0, Math.min(n.init.w, Math.round((e.clientX - r.left - v.x) / v.k))), Math.max(0, Math.min(n.init.h, Math.round((e.clientY - r.top - v.y) / v.k)))]; };
  pane.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { pane.setPointerCapture(id); } catch (x) {} n.put(['b', ...at(e)]); });
  pane.addEventListener('pointermove', e => { if (e.pointerId === id || (id === null && e.pointerType === 'mouse')) n.put(['m', ...at(e)]); });
  for (const t of ['pointerup', 'pointercancel']) pane.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; n.put(['e', ...at(e)]); });
}
class Session {
  constructor(role) { this.role = role; this.reset(); }
  reset() { Object.assign(this, { S: null, turn: 0, sub: 0, next: 0, D: 3, rf: INF, mine: new Map(), theirs: new Map(), pend: [], ack: 0, sent: -1, head: 0, log: [], upto: 0, lead: [], low: 9, lowT: 0, dT: 0, adv: 0, acc: 0, last: 0, looks: new Map(), bad: 0, stall: 0, rc: null }); }
  get on() { return !!this.S; }
  put(e) { const l = this.pend[this.pend.length - 1]; if (e[0] === 'm' && l?.[0] === 'm') this.pend.pop(); if (this.pend.length < 60) this.pend.push(e); }
  live(n = this.turn) { return n >= this.rf; }
  /* Meine Eingaben gelten erst D Runden spaeter, damit sie rechtzeitig drueben sind */
  plan() {
    const guest = this.role === 1; if (guest) { if (this.rf >= INF) { this.pend = []; return; } if (this.next < this.rf) this.next = this.rf; }
    const to = this.turn + (this.rf < INF && this.turn >= this.rf - 40 ? this.D : 0); while (this.next <= to) { if (guest && this.next < this.rf) break; this.mine.set(this.next++, this.pend); this.pend = []; }
  }
  ready() {
    const n = this.turn; if (this.role === 0) return n < this.rf || this.theirs.has(n);
    if (n < this.upto) return true; return this.live() && this.theirs.has(n) && this.mine.has(n);
  }
  frame(now) {
    if (!this.S || !this.started || this.busy) return; const dt = Math.min(200, now - (this.last || now)); this.last = now;
    const chase = this.role === 1 && this.turn < this.upto && !this.live(); this.acc = Math.min(this.acc + dt * (this.live() ? this.pace() : 1), 120);
    this.busy = true; this.run(now, chase).finally(() => this.busy = false);
  }
  pace() { if (!this.rc) return 1; const there = this.rc.cur + (performance.now() - this.rc.at + this.line.rtt / 2) / TURN, a = this.turn - there; this.adv += (a - this.adv) * .05; return Math.max(.92, Math.min(1.05, 1 - this.adv * .025)); }
  async run(now, chase) {
    const t0 = performance.now(), S = this.S, STEP = 1000 / 60; let did = false;
    while (chase ? performance.now() - t0 < 26 && this.turn < this.upto : this.acc >= STEP - .01 && performance.now() - t0 < 60) {
      let a, b;
      if (this.sub === 0) {
        if (this.role === 0 || !chase) this.plan();
        if (!this.ready()) { this.stall ||= performance.now(); this.acc = Math.min(this.acc, STEP); this.low = Math.min(this.low, 0); break; }
        this.stall = 0; const n = this.turn;
        if (this.role === 0) { a = this.mine.get(n); b = n >= this.rf ? this.theirs.get(n) : null; if (a?.length || b?.length) this.log.push([n, a || [], b || []]); }
        else if (n < this.upto) { const l = this.replay.get(n); a = l?.[1]; b = l?.[2]; this.replay.delete(n); }
        else { a = this.theirs.get(n); b = this.mine.get(n); }
        this.theirs.delete(n); if (n < this.ack || this.rf >= INF) this.mine.delete(n); if (this.live(n)) { this.low = Math.min(this.low, this.head - n - 1); }
      }
      S.tick(a, b); if (!chase) this.acc -= STEP;
      if (this.sub === 0 && this.turn % 90 === 89) this.want = this.rf < INF;
      if (this.want) { const l = S.look(), id = this.turn * TICKS + this.sub; if (l) { this.want = false; this.looks.set(id, l); this.mark = [id, l]; if (this.looks.size > 6) this.looks.delete(this.looks.keys().next().value); } }
      if (++this.sub === TICKS) {
        this.sub = 0; const n = this.turn++; did = true;
        if (n % 300 === 299) S.flush();
        if (!chase && this.line) this.push();
      }
      await null; await null; await null; await null; if (this.S !== S) return;
    }
    if (!did && this.stall && this.line && performance.now() - (this.pushT || 0) > 60) this.push(true);
  }
  /* Jedes Paket enthaelt alles, was drueben noch nicht bestaetigt ist: verlorene Pakete schaden nicht */
  push(force) {
    if (this.rf >= INF && !force && this.turn % 8) return; const now = performance.now(), relay = !this.line.p2p, i = [], from = Math.max(this.ack, this.rf < INF ? this.rf : 0, this.next - 90);
    let fresh = 0; if (this.rf < INF) for (let k = from; k < this.next; k++) { const m = this.mine.get(k); if (!m) break; i.push(m); if (k > this.sent && m.length) fresh++; }
    if (relay && !force && !fresh && now - (this.pushT || 0) < TURN * .8) return; this.pushT = now; this.sent = this.next - 1;
    const p = { t: 'p', ep: this.ep, cur: this.turn, f: from, i, a: this.head, rf: this.rf, l: this.low, n: Math.round(now), e: this.echo?.n, h: this.echo ? Math.round(now - this.echo.at) : 0 };
    if (now - this.lowT > 1200) { this.lowT = now; this.low = 9; } if (this.mark) { p.c = this.mark; this.mark = null; } this.line.send(p);
  }
  got(p) {
    const now = performance.now(); if (p.ep !== this.ep) return; this.echo = { n: p.n, at: now }; if (p.e != null) { const r = now - p.e - p.h; if (r >= 0 && r < 5000) this.line.rtt = this.line.rtt ? this.line.rtt * .85 + r * .15 : r; }
    if (!this.rc || p.cur >= this.rc.cur) this.rc = { cur: p.cur, at: now };
    if (this.role === 1 && this.rf >= INF && p.rf < INF) { this.rf = p.rf; this.head = Math.max(this.head, p.rf); this.D = this.first(); }
    if (p.i.length) { if (this.role === 0 && this.head < this.rf) this.head = this.rf; p.i.forEach((x, k) => { const n = p.f + k; if (n >= this.head && n >= this.turn && !this.theirs.has(n) && Array.isArray(x)) this.theirs.set(n, x.filter(okay)); }); while (this.theirs.has(this.head)) this.head++; }
    if (p.a > this.ack) { for (let k = this.ack; k < p.a; k++) if (k < this.turn) this.mine.delete(k); this.ack = p.a; }
    if (this.rf < INF && now - this.dT > 1300 && p.l < 9) { if (p.l < 1 && this.D < 14) { this.D++; this.dT = now; this.calm = 0; } else if (p.l >= 2) { if (++this.calm > 40 && this.D > 1) { this.D--; this.dT = now; this.calm = 0; } } else this.calm = 0; }
    if (p.c) { const m = this.looks.get(p.c[0]); if (m && p.c[1]?.length === m.length) { let d = 0; for (let k = 0; k < m.length; k++) d += Math.abs(m[k] - p.c[1][k]); if (d / m.length > 5) { if (++this.bad === 3) this.apart?.(); } else this.bad = 0; } }
  }
  first() { return Math.max(1, Math.min(10, Math.ceil(this.line.rtt / 2 / TURN) + 1)); }
  close() { this.S = null; this.ro?.disconnect(); this.box?.remove(); this.line?.close(); this.mail?.close(); (this.stops || []).forEach(f => f()); }
}
const okay = e => Array.isArray(e) && ('dux'.includes(e[0]) ? e[0] === 'x' || Array.isArray(e[1]) && e[1].length === 3 : 'mbe'.includes(e[0]) && Number.isFinite(e[1]) && Number.isFinite(e[2]));
(function loop() { requestAnimationFrame(t => { N?.frame(t); loop(); }); })();
window.netKey = (t, k) => { if (!N?.on) return false; N.put([t === 'keydown' ? 'd' : 'u', k]); return true; };
window.netOn = () => !!N?.on; window.netRole = () => N ? N.role : -1;
const waitUI = (t, retry) => { $('wait').hidden = !t; $('waitT').textContent = t || ''; $('wait').querySelector('.spin').hidden = !!retry; $('again').hidden = !retry; };
const sha = async b => b64((await crypto.subtle.digest('SHA-256', b)).slice(0, 12));
const topic = (pin, who) => 'elli2p/7/' + pin + '/' + who;
const plain = o => ENC.encode(JSON.stringify(o)), parse = b => { try { return b[0] === 0x7B ? JSON.parse(DEC.decode(b)) : null; } catch (e) { return null; } };
setInterval(() => {   // Anzeige und Aussetzer
  const n = N; if (!n?.line) return; const now = performance.now(), quiet = now - n.line.heard;
  if (n.on && n.rf < INF) $('link').textContent = Math.round(n.line.rtt) + ' ms';
  if (n.stall && now - n.stall > 700 && n.on) { if (n.role === 0 && quiet > 6000 && n.turn >= n.rf) { n.drop(); return; } waitUI(!n.line.p2p && !n.mail.relay && now - n.stall > 9000 ? 'In diesem Netz gibt es keinen Weg zum anderen Handy. Ein anderes WLAN oder mobile Daten probieren.' : quiet > 1500 ? (n.role ? 'Warte auf Handy 1 …' : 'Warte auf Spieler 2 …') : 'Verbindung holt auf …'); }
  else if (n.on && n.started && !$('wait').hidden && !(n.role === 1 && n.rf >= INF)) waitUI('');
}, 300);

/* ========== Handy 1 ========== */
let joinUrl = ''; const coopSay = t => { $('coopState').textContent = t; };
const linkUI = on => { $('link').hidden = !on; if (!on) $('link').textContent = ''; $('coop').classList.toggle('live', on); };
$('coop').onclick = () => { K.clear(); if (N?.role === 1) return; sound(); openWin('coopSheet'); if (!N) host(); };
function qr(t) { const q = qrcode(0, 'M'); q.addData(t); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); }
$('share').onclick = async () => { try { if (navigator.share) await navigator.share({ url: joinUrl }); else { await navigator.clipboard.writeText(joinUrl); coopSay('Link kopiert.'); } } catch (e) {} };
async function host() {
  const n = N = new Session(0), g = current, me = hex(6); n.ep = 0; n.stops = []; coopSay('Einen Moment …'); $('qr').textContent = $('pinShow').textContent = ''; $('share').hidden = true;
  n.swf = await getSwf(g); n.hash = await sha(n.swf); if (N !== n) return;
  const claim = () => {
    const pin = n.pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0'); n.mail?.close(); let asked = false;
    const m = n.mail = new Mail(topic(pin, 'h'), b => mail(b));
    m.ontaken = () => { if (N === n && n.mail === m && !n.open) claim(); };
    m.onup = () => { if (asked) return; asked = true; m.send(topic(pin, 'h'), plain({ t: 'who', h: me })); setTimeout(() => { if (N !== n || n.mail !== m) return; joinUrl = location.origin + location.pathname + '?join=' + pin; qr(joinUrl); $('pinShow').textContent = pin; $('share').hidden = false; coopSay('PIN eingeben oder Code scannen.'); n.open = true; }, 1100); };
  };
  setTimeout(() => { if (N === n && !n.mail?.up) coopSay('Keine Verbindung. Internet auf Handy 1 prüfen.'); }, 10000);
  let cur = null, busy = false;
  async function mail(b) {
    if (N !== n) return; if (b[0] === 0xE1) { n.line?.take(b); return; }
    const o = parse(b); if (!o) return;
    if (o.t === 'who' && o.h !== me && n.open) return n.mail.send(topic(n.pin, 'h'), plain({ t: 'taken', to: o.h }));
    if (o.t === 'taken' && o.to === me && !n.open) return claim();
    if (o.t !== 'join' || !n.open || !/^[0-9a-f]{12}$/.test(o.id) || !/^[0-9a-f]{12}$/.test(o.box) || busy) return; const back = topic(n.pin, o.box);
    if (o.v !== VER) return n.mail.send(back, plain({ t: 'old' }));
    if (cur && cur.pub === o.pub) return n.mail.send(back, cur.hello);
    if (cur && cur.id !== o.id && performance.now() - n.line.heard < 12000) return n.mail.send(back, plain({ t: 'busy' }));
    busy = true;
    try {   // Schluessel aushandeln; ein bekanntes Handy darf jederzeit neu dazukommen
      const k = await newKeys(), s = await secret(k, o.pub); n.line?.close(); if (n.on && n.rf < INF) n.solo();
      n.line = new Line(n.mail, back, s, false, m => fromGuest(m)); cur = { id: o.id, pub: o.pub, hello: plain({ t: 'ok', to: o.pub, pub: await pubOf(k) }) }; n.guestOk = false; n.mail.send(back, cur.hello); coopSay('Handy 2 gefunden. Es lädt das Spiel …');
    } catch (e) {} busy = false;
  }
  async function fromGuest(o) {
    if (N !== n) return; const L = n.line;
    if (o.t === 'hey') L.send({ t: 'game', id: g.id, hash: n.hash, map: load('ctl:' + g.id, {}).p2 || null });
    else if (o.t === 'bye') { if (n.on && n.rf < INF) n.drop(); else coopSay('Spieler 2 ist weg.'); }
    else if (o.t === 'loaded') { if (!n.begun) { n.begun = true; await begin(); } else if (n.on && !n.guestOk) { n.guestOk = true; n.rejoin(); } if (n.pack) L.send({ t: 'init', n: Math.ceil(n.pack.length / 7000), ep: n.ep }); }
    else if (o.t === 'part' && n.pack) L.send({ t: 'part', i: o.i, s: n.pack.slice(o.i * 7000, o.i * 7000 + 7000) });
    else if (o.t === 'ready' && o.ep === n.ep) { L.rtt ||= 80; if (n.on && !n.started) { n.started = true; n.rf = 0; n.D = n.first(); n.last = 0; n.acc = 0; waitUI(''); linkUI(true); closeWin('coopSheet'); } n.push(true); }
    else if (o.t === 'log') { const l = []; let k = o.i, z = 0; for (; k < n.log.length && z < 6000; k++) { l.push(n.log[k]); z += JSON.stringify(n.log[k]).length; }
      const end = k === n.log.length; L.send({ t: 'log', ep: n.ep, i: o.i, l, k, upto: end ? n.turn : n.log[k][0] });
      if (end && n.rf >= INF && n.turn - o.cur < 25) { n.rf = n.next + 14; n.head = n.ack = n.rf; n.D = n.first(); n.low = 9; linkUI(true); coopSay('Verbunden.'); } }
    else if (o.t === 'apart' && o.ep === n.ep) n.solo();   // Bilder unterscheiden sich: Handy 2 rechnet von vorn nach
    else if (o.t === 'p') n.got(o);
  }
  async function begin() {   // Spiel fuer beide neu starten, Spielstand kommt mit
    const md = player?.ruffle().metadata || {}, w = Math.round(Math.max(100, Math.min(2000, md.width || 640))), h = Math.round(Math.max(100, Math.min(2000, md.height || 480)));
    waitUI('Startet für beide …'); K.clear(); autosave(); if (player) { player.remove(); player = null; }
    const st = {}, pre = location.hostname + '/' + g.id + '.swf/'; for (const [k, v] of Object.entries(saves())) if (k.startsWith(pre)) st[k] = v;
    n.init = { id: g.id, w, h, dpr: Math.max(1, Math.min(2, Math.round(1200 / Math.max(w, h) * 4) / 4)), seed: crypto.getRandomValues(new Int32Array(1))[0], t0: Date.now(), tz: new Date().getTimezoneOffset(), store: st };
    n.started = false; n.reset(); n.ep = 1; n.guestOk = true; n.pack = JSON.stringify(n.init);
    try { n.S = await buildFrame(n); } catch (e) { if (N === n) waitUI('Geht gerade nicht: ' + e.message + '.', true); }
  }
  n.solo = () => { n.rf = INF; n.theirs.clear(); n.head = 0; n.stall = 0; n.ep++; n.rc = null; n.adv = 0; n.bad = 0; for (const k of n.mine.keys()) if (k < n.turn) n.mine.delete(k); n.pend.push(['X']); };
  n.drop = () => { n.solo(); linkUI(false); waitUI(''); coopSay('Spieler 2 ist weg. Mit derselben PIN geht es weiter.'); };
  n.rejoin = () => { coopSay('Spieler 2 holt auf …'); };
  n.apart = () => {}; claim();
}
$('again').onclick = () => { if (N?.role === 1) return guest(N.pin); $('exit').click(); };
window.coopStop = () => { const n = N; if (!n) return; n.line?.send({ t: 'bye' }); N = null; setTimeout(() => n.close(), 250); n.S = null; n.box?.remove(); linkUI(false); waitUI(''); closeWin('coopSheet'); };

/* ========== Handy 2 ========== */
async function guest(pin) {
  if (N) { const o = N; N = null; o.close(); } const n = N = new Session(1); n.pin = pin; n.stops = []; const box = hex(6); let id; try { id = sessionStorage.elli2p ||= hex(6); } catch (e) { id = hex(6); }
  document.body.classList.add('playing'); $('game').hidden = false; $('game').dataset.kind = 'm'; $('game').classList.add('second'); $('pad').textContent = ''; waitUI('Verbinde …');
  const fail = t => { if (N !== n) return; n.close(); waitUI(t, true); }, alive = () => N === n; let step = 'join', parts = [], total = 0, game = null, li = 0, resync = 0;
  try {
    const k = await newKeys(), pub = await pubOf(k); if (!alive()) return; const m = n.mail = new Mail(topic(pin, box), mail), t0 = performance.now(); let taken = false;
    async function mail(b) {
      if (!alive()) return; if (b[0] === 0xE1) return n.line?.take(b); const o = parse(b); if (!o || step !== 'join' || taken) return;
      if (o.t === 'busy') return fail('Hier spielt schon jemand mit.'); if (o.t === 'old') return fail('Die beiden Handys haben verschiedene Versionen. Auf beiden die App ganz schließen und neu öffnen.');
      if (o.t === 'ok' && o.to === pub) { taken = true; const s = await secret(k, o.pub); n.line = new Line(m, topic(pin, 'h'), s, true, fromHost); step = 'hey'; waitUI('Verbunden …'); }
    }
    const say = { join: () => { if (performance.now() - t0 > (m.up ? 15000 : 25000)) return fail(m.up ? 'PIN nicht gefunden. Ist das Fenster mit der PIN auf Handy 1 noch offen?' : 'Keine Verbindung. Internet auf diesem Handy prüfen.'); m.send(topic(pin, 'h'), plain({ t: 'join', id, box, pub, v: VER })); }, hey: () => n.line.send({ t: 'hey' }), loaded: () => n.line.send({ t: 'loaded' }), parts: ask, ready: () => { n.line.send({ t: 'ready', ep: n.ep }); if (n.ep > 1) n.line.send({ t: 'log', i: li, cur: n.turn }); } };
    let beat = 0; n.stops.push(every(200, () => { if (!alive()) return; beat++; if (step === 'live') { if (n.rf >= INF || n.upto < n.rf) n.line.send({ t: 'log', i: li, cur: n.turn }); if (n.stall && performance.now() - n.line.heard > 45000) fail('Handy 1 ist nicht mehr da.'); return; } if (beat % 4 === 1) say[step]?.(); }));
    m.onup = () => { if (step === 'join') say.join(); };
  } catch (e) { return fail('Dieser Browser kann das nicht: ' + e.message); }
  function ask() { let c = 0; for (let i = 0; i < total && c < 5; i++) if (parts[i] == null) { c++; n.line.send({ t: 'part', i }); } }
  async function boot() {
    step = 'boot'; waitUI('Startet …'); const ep = n.ep; try { n.S = null; const S = await buildFrame(n); if (!alive()) return; const L = n.line, i = n.init; n.reset(); n.init = i; n.line = L; n.ep = ep; n.replay = new Map(); n.S = S; n.started = true; li = 0; step = 'ready'; waitUI(ep > 1 ? 'Holt auf …' : 'Gleich geht es los …'); say2(); } catch (e) { fail('Geht gerade nicht: ' + e.message + '.'); }
  }
  const say2 = () => { n.line.send({ t: 'ready', ep: n.ep }); if (n.ep > 1) n.line.send({ t: 'log', i: li, cur: n.turn }); };
  async function fromHost(o) {
    if (!alive()) return;
    if (o.t === 'game' && step === 'hey') {
      step = 'load'; try {
        const list = await fetch('games.json').then(r => r.json()); GAMES = GAMES.length ? GAMES : list.games; game = current = byId(o.id); if (!game) throw new Error('Spiel unbekannt, App neu öffnen');
        if (o.map && !load('ctl:' + game.id, {}).p2) presetP2 = o.map; $('game').dataset.kind = game.kind; document.title = game.name; buildPad();
        n.swf = await getSwf(game, (a, b) => { if (alive()) waitUI('Lädt ' + game.name + (b ? ' … ' + Math.round(a / b * 100) + ' %' : ' …')); }); if (await sha(n.swf) !== o.hash) throw new Error('auf Handy 1 liegt eine andere Spieldatei');
        step = 'loaded'; waitUI('Gleich geht es los …'); n.line.send({ t: 'loaded' });
      } catch (e) { fail('Geht gerade nicht: ' + e.message + '.'); }
    } else if (o.t === 'init' && step === 'loaded') { step = 'parts'; total = o.n; parts = []; n.ep = o.ep; ask(); }
    else if (o.t === 'part' && step === 'parts') { parts[o.i] = o.s; let c = 0; for (let i = 0; i < total; i++) if (parts[i] != null) c++; if (c === total) { n.init = JSON.parse(parts.join('')); boot(); } else if (c % 5 === 0) ask(); }
    else if (o.t === 'log' && n.on && o.ep === n.ep && o.i === li) { for (const x of o.l) n.replay.set(x[0], x); li = o.k; n.upto = Math.max(n.upto, o.upto); if (step === 'ready') step = 'live'; if (o.l.length > 20) n.line.send({ t: 'log', i: li, cur: n.turn }); if (n.rf >= INF && n.upto - n.turn > 60) waitUI('Holt auf … ' + Math.round(n.turn / n.upto * 100) + ' %'); }
    else if (o.t === 'p') { if (step !== 'live' && step !== 'ready') return; if (o.ep > n.ep) { n.ep = o.ep; return boot(); } if (o.rf < INF && o.ep === n.ep) { if (step === 'ready' && o.rf === 0) { step = 'live'; waitUI(''); } linkUI(true); } n.got(o); }
    else if (o.t === 'bye') fail('Handy 1 hat das Spiel beendet.');
  }
  n.apart = () => { if (resync++ < 2) { n.line.send({ t: 'apart', ep: n.ep }); } };
  navigator.wakeLock?.request('screen').then(w => n.stops.push(() => w.release())).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && N) { N.last = 0; navigator.wakeLock?.request('screen').catch(() => {}); } });
{ const j = new URLSearchParams(location.search).get('join'); if (j !== null) history.replaceState(null, '', location.pathname); if (/^\d{4}$/.test(j || '')) guest(j); }
$('pin').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); $('pinGo').disabled = e.target.value.length !== 4; };
$('pinForm').onsubmit = e => { e.preventDefault(); const p = $('pin').value; if (!/^\d{4}$/.test(p)) return; $('pin').blur(); sound(); guest(p); };
