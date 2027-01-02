/* NACHTSCHACHT - ZU ZWEIT
   Direktverbindung von Handy zu Handy (WebRTC). Der Vermittler (PeerJS) wird nur zum Finden per PIN gebraucht.
   - Der Gastgeber rechnet das Spiel, der Gast bekommt 30 Schnappschuesse pro Sekunde und rechnet dazwischen selbst weiter.
   - Jeder steuert eine Tuerhaelfte. Die eigene reagiert sofort, die des anderen wird um die Laufzeit vorgespult.
   Klappt die Direktverbindung nicht (manche Mobilfunknetze), laeuft alles ueber ein oeffentliches MQTT-Relay. Gestartet wird mit dem, was zuerst da ist.
   Kanal r = sicher (Tuer, Effekte, Ablauf), Kanal u = schnell, darf verlieren (Schnappschuesse). */
window.Net = (() => {
  'use strict';
  const PRE = 'nachtschacht-4-', ONLINE = 'https://amoo71.github.io/Public/nachtschacht/', $ = s => document.querySelector(s), q = new URLSearchParams(location.search), local = /^(localhost|127\.)/.test(location.hostname);
  const CFG = local && q.get('broker') ? { host: 'localhost', port: +q.get('broker'), path: '/', secure: false, config: { iceServers: [] } } : {};
  let peer = null, r = null, u = null, co = null, host = false, seq = 0, seen = -1, acc = 0, pingT = 0, last = 0, rd = null, mr = null, pend, rpv = 0, epoch = '', gen = 0, startT = 0;
  const RELAY = local ? (q.get('mq') ? ['ws://localhost:' + q.get('mq')] : []) : ['wss://mqtt.eclipseprojects.io/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], TOP = 'nachtschacht/v16/';
  /* Winziger MQTT-Client: verbinden, ein Thema abonnieren, senden */
  function Mqtt(url, sub, onup, onmsg) {
    const te = new TextEncoder(), td = new TextDecoder(), str = t => { const b = te.encode(t); return [b.length >> 8, b.length & 255, ...b]; }, me = { open: false, url }; let ws, buf = new Uint8Array(0), ka, dead = false;
    const pkt = (h, body) => { const l = []; let n = body.length; do { let b = n % 128; n = n / 128 | 0; l.push(n ? b | 128 : b); } while (n); const o = new Uint8Array(1 + l.length + body.length); o[0] = h; o.set(l, 1); o.set(body, 1 + l.length); return o; }, out = b => { if (ws && ws.readyState == 1) ws.send(b); };
    const conn = () => { try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return; } ws.binaryType = 'arraybuffer'; ws.onopen = () => out(pkt(16, new Uint8Array([...str('MQTT'), 4, 2, 0, 50, ...str('ns' + Math.random().toString(36).slice(2, 14))]))); ws.onclose = () => { me.open = false; clearInterval(ka); if (!dead) setTimeout(() => dead || conn(), 1500); }; ws.onerror = () => { };
      ws.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b; for (; ;) { if (buf.length < 2) return; let n = 0, m = 1, i = 1, c; do { if (i >= buf.length) return; c = buf[i++]; n += (c & 127) * m; m *= 128; } while (c & 128); if (buf.length < i + n) return; const h = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n); if (h == 2 && d[1] === 0) out(pkt(130, new Uint8Array([0, 1, ...str(sub), 0]))); else if (h == 9) { me.open = true; clearInterval(ka); ka = setInterval(() => out(new Uint8Array([192, 0])), 20000); onup(me); } else if (h == 3) { const l = d[0] << 8 | d[1]; try { onmsg(JSON.parse(td.decode(d.subarray(2 + l))), me); } catch (x) { } } } }; };
    me.pub = (t, o, keep) => { if (!me.open || ws.bufferedAmount > 60000) return; const T = str(t), b = te.encode(JSON.stringify(o)), x = new Uint8Array(T.length + b.length); x.set(T); x.set(b, T.length); out(pkt(keep ? 49 : 48, x)); }; me.close = () => { dead = true; clearInterval(ka); try { ws.close(); } catch (e) { } }; conn(); return me;
  }
  let mqs = [], mq = null, mqId = '', mqPin = '', hi = 0; const relay = m => { if (mq && mq.open) mq.pub(TOP + mqPin + (host ? '/g' : '/h'), { i: mqId, m }); };
  const now = () => performance.now(), G = () => window.NS, S = () => window.S, send = m => { if (m.t == 'mini') pend = undefined; if (r && r.open) try { return r.send(m); } catch (e) { } relay(m); }, fast = m => { const c = u && u.open ? u : r; if (c && c.open) try { if (c === u && u.dataChannel && u.dataChannel.bufferedAmount > 20000) return; return c.send(m); } catch (e) { } relay(m); };
  const msg = (t, link) => { const e = $('#dMsg'); e.textContent = TX(t); if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = link.replace('https://', ''); e.append(a); } };
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'peerjs.min.js'; e.onload = ok; e.onerror = no; document.head.append(e); });
  function open() {
    G().show('duo'); drop(); $('#dStart').hidden = false; $('#dRoom').hidden = $('#dMini').hidden = true; $('#dL').className = $('#dR').className = ''; msg('');
    if (!local && !/github\.io$/.test(location.hostname)) { $('#dStart').hidden = true; msg('Online spielen: ', ONLINE); return; }
    $('#dIn').value = ''; const p = (q.get('raum') || '').replace(/\D/g, ''); if (p) $('#dIn').value = p;
  }
  function drop() { const old = mqs; mqs = []; mq = null; clearInterval(hi); old.forEach(m => m.close()); gen++; clearTimeout(startT); for (const c of [r, u, peer]) try { c && (c.close || c.destroy).call(c); } catch (e) { } try { peer && peer.destroy(); } catch (e) { } peer = r = u = co = null; seen = -1; seq = 0; rd = mr = null; epoch = ''; if (window.S) window.S.coop = null; }
  const why = e => ({ 'peer-unavailable': 'Raum nicht gefunden', 'browser-incompatible': 'Browser kann das nicht', network: 'Kein Netz', 'server-error': 'Vermittler nicht erreichbar', 'socket-error': 'Vermittler nicht erreichbar' })[e && e.type] || 'Verbindung fehlgeschlagen';
  function room(isHost, pin) { $('#dStart').hidden = true; $('#dRoom').hidden = false; $('#dPin').textContent = pin; $('#dL').className = 'on'; $('#dR').className = isHost ? '' : 'on'; $('#dGo').hidden = $('#dNights').hidden = $('#dHaus').hidden = !isHost; $('#dGo').disabled = true; if (isHost) { G().duoHaus(9); } }
  function hostRelay(my, pin) {
    mqPin = pin; mqs = RELAY.map(url => Mqtt(url, TOP + pin + '/h', () => { if (my === gen && $('#dRoom').hidden) { room(true, pin); msg('Warte auf Spieler 2'); } }, (o, m) => { if (my !== gen || !o || !o.m) return; if (o.m.t == 'hi') { if (co && mqId !== o.i) return; mqId = o.i; mq = m; relay({ t: 'yo' }); if (!co) up(my); return; } if (o.i === mqId && co) { last = now(); on(o.m); } }));
  }
  function guestRelay(my, pin) {
    mqPin = pin; mqId = Math.random().toString(36).slice(2, 12); mqs = RELAY.map(url => Mqtt(url, TOP + pin + '/g', () => { }, (o, m) => { if (my !== gen || !o || !o.m || o.i !== mqId) return; if (o.m.t == 'yo') { if (!mq) { mq = m; clearInterval(hi); if (!co) up(my, pin); } return; } if (co) { last = now(); on(o.m); } })); const t0 = now();
    hi = setInterval(() => { if (my !== gen || mq) return clearInterval(hi); if (now() - t0 > 1800) mqs.forEach(m => m.pub(TOP + pin + '/h', { i: mqId, m: { t: 'hi' } })); }, 700);
  }
  async function make(t = 4) {
    drop(); const my = gen; host = true; msg('…'); try { await lib(); } catch (e) { return msg('Kein Netz'); } if (my !== gen) return; const pin = String(10000 + Math.random() * 90000 | 0); hostRelay(my, pin); peer = new Peer(PRE + pin, CFG);
    peer.on('open', () => { if (my !== gen || co) return; room(true, pin); msg('Warte auf Spieler 2'); }); peer.on('error', e => { if (my !== gen) return; if (e.type == 'unavailable-id' && t) return make(t - 1); if (!co && !mqs.some(m => m.open)) setTimeout(() => { if (my === gen && !co && !mqs.some(m => m.open)) { open(); msg(why(e)); } }, 2500); }); peer.on('disconnected', () => { if (my === gen && peer && !peer.destroyed && !co) setTimeout(() => { try { my === gen && peer.reconnect(); } catch (e) { } }, 1200); });
    peer.on('connection', c => { if (my !== gen) return c.close(); if (c.label == 'u') { if (u && u.open) return c.close(); u = c; hook(c, my); return; } if (r && r.open) return c.close(); r = c; hook(c, my); c.on('open', () => up(my)); });
  }
  async function join() {
    const pin = $('#dIn').value.replace(/\D/g, ''); if (pin.length != 5) return msg('5 Ziffern'); drop(); const my = gen; host = false; msg('Verbinde'); try { await lib(); } catch (e) { return msg('Kein Netz'); } if (my !== gen) return; guestRelay(my, pin); peer = new Peer(CFG);
    peer.on('error', e => { if (my !== gen) return; if (!co && !mqs.some(m => m.open)) setTimeout(() => { if (my === gen && !co && !mqs.some(m => m.open)) { drop(); msg(why(e)); } }, 2500); }); peer.on('open', () => { if (my !== gen) return; r = peer.connect(PRE + pin, { label: 'r', reliable: true, serialization: 'json' }); hook(r, my); r.on('open', () => { if (my !== gen) return; u = peer.connect(PRE + pin, { label: 'u', reliable: false, serialization: 'json' }); hook(u, my); up(my, pin); }); });
    startT = setTimeout(() => { if (my === gen && !co) { drop(); msg('Keine Antwort. Ist die PIN richtig?'); } }, 20000);
  }
  function up(my, pin) { if (my !== gen || co) return; clearTimeout(startT); co = { host, rtt: 60 }; S().coop = co; last = now(); if (host) { $('#dR').className = 'on'; $('#dGo').disabled = false; msg('Verbunden. Du hast links'); } else { room(false, pin); msg('Verbunden. Du hast rechts'); } Snd.good(); if (!host && r) send({ t: 'mq', i: mqId }); const tell = () => { if (my === gen) send({ t: 'set', minis: G().save.minis }); }; tell(); setTimeout(tell, 800); info(); }
  function info() { if (!co) return; const e = $('#dMini'); e.textContent = TX('Minigames ' + (co.minis === false || !G().save.minis ? 'aus' : 'an')); e.hidden = false; }
  function hook(c, my) { c.on('data', m => { if (my !== gen) return; last = now(); try { on(m); } catch (e) { console.error(e); } }); c.on('close', () => { if (my !== gen || c !== r || !co) return; r = u = null; if (!mq) lost(); }); c.on('error', () => { }); }
  function lost() { if (!co) return; G().warten(false); drop(); G().bump(); G().menu(); open(); msg('Verbindung weg'); }
  /* ---- Nachrichten ---- */
  const pull = (S, x) => { for (const k in x) S[k] = x[k]; };
  function on(m) {
    const n = G(), s = S(); switch (m.t) {
      case 'pi': return fast({ t: 'po', a: m.a }); case 'po': { const d = now() - m.a; co.rtt += (Math.min(d, 900) - co.rtt) * (d < co.rtt ? .4 : .12); return; }
      case 'bye': return lost();
      case 'weg': { const c = co; if (!c) return; clearTimeout(c.wt); n.warten(!!m.v); if (m.v) c.wt = setTimeout(() => { if (co === c) lost(); }, 120000); return; }
      case 'door': { const k = host ? 'cr' : 'cl', g = host ? 'gr' : 'gl'; if (m.n !== s.stopNo || s.mode != 'stop') return; if (host && m.v && !s.closable) return; s[k] = m.v; if (m.v) { s[g] = Math.max(0, s[g] - co.rtt / 2000 / ((n.N || {}).door || .3)); Snd.doorClose(); } else Snd.doorOpen(); return; }
      case 'mq': if (host) mqId = m.i; return;
      case 'exit': if (!host) { s.exit = { t: 0, walk: 0 }; s.hall = 11; } return;
      case 'odd': if (host) n.unmask(); return;
      case 'set': if (co) { co.minis = m.minis; info(); } return; case 'free': n.free(); return; case 'arm': if (host && s.arm) n.hitArm(); return;
      case 'item': if (host) n.item(m.i, true); return;
      case 'ready': if (host && rd) rd(); return;
      case 'mr': if (host) mr ? mr(m.v) : pend = m.v; if (host && m.v && n.mini) n.mini.end(true); return;
      case 'mend': if (!host && n.mini) n.mini.end(m.v); return;
      case 'mini': if (!host) n.runMini(m.id).then(v => send({ t: 'mr', v })).catch(() => { }); return;
      case 'fx': if (!host && n.FX[m.n]) n.FX[m.n](...m.a); return;
      case 'film': if (!host) n.spiele(m.w).catch(() => { }); return;
      case 'pre': if (!host) n.loadAll(m.im).catch(() => { }); return;
      case 'night': { if (host) return; n.bump(); n.fresh(); s.coop = co; s.lift = m.lift; s.need = m.need; s.night = m.i; s.mode = 'load'; n.setNight(m.i, m.e, m.h || 0); s.kart = m.i == 4 && !m.e; seen = -1; epoch = ''; Snd.init(); n.hide(); n.show('load'); const my = gen; n.loadAll([...n.UIB, ...n.skinImgs(m.lift), ...m.im], p => $('#bar').style.transform = `scaleX(${p})`).catch(() => { }).then(() => { if (my !== gen) return; n.hide(); send({ t: 'ready' }); }); return; }
      case 'over': if (!host) { s.night = m.c.night; n.result(m.c); } return;
      case 's': if (!host) return snap(m);
    }
  }
  /* ---- Schnappschuss ---- */
  const K = ['rp', 'hall', 'hallB', 'mid', 'num', 'show', 'got', 'need', 'inv', 'seals', 'torch', 'salt', 'slow', 'mirror', 'oil', 'radio', 'opening', 'closable', 'pry', 'stopNo', 'dmg', 'red', 'saved', 'odd', 'bans', 'weird', 'weirdB', 'wk', 'exit', 'pre', 'preD'], A = ['u', 'id', 'k', 't', 'x0', 'v', 'set', 'form', 'evil', 'via', 'halt', 'still', 'mo', 'moT', 'lunge', 'out', 'q', 'dw', 'in', 'gone', 'back', 'salted', 'shk', 'age', 'a', 'starr', 'o', 'sd', 'bh', 'wt', 'tn', 'look', 'pass', 'flee', 'bt', 'bs', 'tilt', 'zag', 'zt', 'tw', 'sc', 'cv', 'cs', 'sq', 'ex', 'x0', 'lw', 'nett', 'rache', 'gz', 'run', 'hop', 'gl', 'spuk', 'pn'];
  const slim = v => v && v.map(a => a && a.u ? { u: a.u, id: a.id, k: a.k, t: a.t, x: rnd(a.x), x0: a.x0, d: rnd(a.d), v: a.v, set: a.set, form: a.form, evil: a.evil, via: a.via, o: a.o, sd: a.sd, q: a.q, dw: a.dw, out: a.out, age: a.age, wait: a.wait, a: 1, mo: 0, ph: 0, fr: 1, pp: 0 } : a), rnd = v => typeof v == 'number' ? Math.round(v * 1000) / 1000 : v;
  function pack() { const s = S(), o = { t: 's', i: ++seq, m: s.mode, T: rnd(s.t), cl: s.cl, cr: s.cr, gl: rnd(s.gl), gr: rnd(s.gr), rv: rnd(rpv), D: s.doorways.map(w => [w.i, w.q, rnd(w.p), w.u]) }; for (const k of K) o[k] = k == 'pre' ? slim(s[k]) : rnd(s[k]); o.ac = s.actors.filter(a => !a.gone).map(a => { const b = { d: rnd(a.d), x: rnd(a.x), ph: rnd(a.ph) }; for (const k of A) if (a[k] !== undefined && a[k] !== null && a[k] !== false) b[k] = rnd(a[k]); return b; }); return o; }
  function snap(m) {
    const s = S(); if (s.mode == 'film' && s.film) s.film.ende(); if (m.i <= seen || s.mode == 'load' && m.m == 'load' || s.mode == 'end' || s.mode == 'menu') return; seen = m.i; const e = m.m + m.stopNo, neu = e !== epoch, half = co.rtt / 2000; epoch = e; if (neu) { s.cl = m.cl; s.cr = m.cr; s.gl = m.gl; s.gr = m.gr; s.rp = m.rp; }
    const rp = s.rp; for (const k of K) s[k] = m[k]; s.mode = m.m; rpv = m.rv; if (m.m == 'ride') { s.gl = s.gr = 0; s.cl = s.cr = false; const z = m.rp + rpv * half; s.rp = neu || m.rp <= .0002 ? m.rp : Math.abs(z - rp) > .08 ? z : rp + (z - rp) * .12; if (rpv && rp > s.rp && !neu) s.rp = rp; }
    if (m.m == 'stop') { s.cl = m.cl; if (Math.abs(s.gl - m.gl) > .3) s.gl = m.gl; } if (m.m == 'after') { s.cl = m.cl; s.cr = m.cr; if (!m.opening) s.gl = s.gr = 0; }
    s.t = neu ? m.T + half : s.t + (m.T + half - s.t) * .15; s.doorways = m.D.map(([i, q, p, u], k) => ({ i, q, u, p: Math.max(p, (s.doorways[k] && s.doorways[k].i == i && s.doorways[k].q == q && !neu) ? s.doorways[k].p : p) }));
    const old = new Map(s.actors.map(a => [a.u, a])); s.actors = m.ac.map(b => { let a = old.get(b.u); if (!a) { a = { fr: 1, pp: 0, gone: false, ...b }; if (b.form) G().load('c_' + b.form); return a; } const d = a.d, x = a.x, ph = a.ph, form = a.form, set = a.set, mo = a.mo, out = a.out; for (const k of A) a[k] = b[k]; const mov = b.age >= 0 && !b.in && !b.pass && !b.flee && !b.bh && !b.sc && !b.ex && !b.still && !(b.mo > 0) && !(b.out < 1) && !(b.salted > 0), z = mov ? b.d + (b.back > 0 ? 2.4 : -(b.v || 0)) * half * (m.slow > 0 ? .38 : 1) : b.d; a.d = Math.abs(z - d) > .7 ? z : d + (z - d) * .22; a.x = Math.abs(b.x - x) > .5 ? b.x : x + (b.x - x) * .25; a.ph = Math.abs(b.ph - ph) > .5 ? b.ph : ph; if (b.starr) a.d = b.d; a.out = b.out < 1 ? Math.max(out, b.out) : b.out; if (b.mo > 0 && mo > 0 && form && set == 'e') { a.form = form; a.set = set; a.mo = Math.min(mo, b.mo); } return a; });
  }
  let prp = 0;
  function tick(dt) {
    if (!co) return; const s = S(); pingT -= dt; if (pingT < 0) { pingT = .5; fast({ t: 'pi', a: now() }); if (now() - last > 9000) return lost(); } if (host) { const v = (s.rp - prp) / dt; prp = s.rp; rpv += ((v > 0 && v < 3 ? v : 0) - rpv) * .5; acc += dt; if (acc >= (r && r.open ? 1 / 30 : 1 / 18) && ['ride', 'stop', 'after', 'dead'].includes(s.mode)) { acc = 0; fast(pack()); } } else if (s.mode == 'ride' && rpv > 0 && s.rp > .0002) s.rp = Math.min(.999, s.rp + rpv * dt);
  }
  const ready = () => new Promise(f => rd = f), miniResult = ok => { if (ok) { send({ t: 'mend', v: true }); return Promise.resolve(true); } return new Promise(f => { const end = v => { mr = null; f(v); }; if (pend !== undefined) return end(pend); mr = end; setTimeout(() => { if (mr === end) { send({ t: 'mend', v: false }); end(false); } }, 20000); }); };
  addEventListener('load', () => { $('#dMake').onclick = () => { Snd.init(); Snd.click(); make(); }; $('#dJoin').onclick = () => { Snd.init(); Snd.click(); join(); }; $('#dIn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); if (e.target.value.length == 5) { e.target.blur(); join(); } }); $('#dGo').onclick = () => { Snd.click(); if (co) { S().coop = co; G().startNight(G().sel, G().sel == 5, G().hausSel); } }; if (q.get('raum')) setTimeout(() => { open(); join(); }, 300); });
  addEventListener('pagehide', () => send({ t: 'bye' }));
  return { weg(v) { if (!co) return; last = now(); send({ t: 'weg', v: v ? 1 : 0 }); if (!v) { pingT = 0; setTimeout(() => co && send({ t: 'weg', v: 0 }), 600); } }, Mqtt, RELAY, send, tick, open, ready, miniResult, leave() { if (co) send({ t: 'bye' }); const d = gen; setTimeout(() => { if (d === gen) drop(); }, 60); co = null; }, door(k, v) { send({ t: 'door', v, n: S().stopNo }); }, get co() { return co; }, pack, drop, CFG };
})();
