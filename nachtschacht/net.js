/* NACHTSCHACHT - ZU ZWEIT
   Direktverbindung von Handy zu Handy (WebRTC). Der Vermittler (PeerJS) wird nur zum Finden per PIN gebraucht.
   - Der Gastgeber rechnet das Spiel, der Gast bekommt 30 Schnappschuesse pro Sekunde und rechnet dazwischen selbst weiter.
   - Jeder steuert eine Tuerhaelfte. Die eigene reagiert sofort, die des anderen wird um die Laufzeit vorgespult.
   Kanal r = sicher (Tuer, Effekte, Ablauf), Kanal u = schnell, darf verlieren (Schnappschuesse). */
window.Net = (() => {
  'use strict';
  const PRE = 'nachtschacht-4-', ONLINE = 'https://amoo71.github.io/Public/nachtschacht/', $ = s => document.querySelector(s), q = new URLSearchParams(location.search), local = /^(localhost|127\.)/.test(location.hostname);
  const CFG = local && q.get('broker') ? { host: 'localhost', port: +q.get('broker'), path: '/', secure: false, config: { iceServers: [] } } : {};
  let peer = null, r = null, u = null, co = null, host = false, seq = 0, seen = -1, acc = 0, pingT = 0, last = 0, rd = null, mr = null, pend, rpv = 0, epoch = '', gen = 0, startT = 0;
  const now = () => performance.now(), G = () => window.NS, S = () => window.S, send = m => { if (m.t == 'mini') pend = undefined; if (r && r.open) try { r.send(m); } catch (e) { } }, fast = m => { const c = u && u.open ? u : r; if (c && c.open) try { if (c === u && u.dataChannel && u.dataChannel.bufferedAmount > 20000) return; c.send(m); } catch (e) { } };
  const msg = (t, link) => { const e = $('#dMsg'); e.textContent = t; if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = link.replace('https://', ''); e.append(a); } };
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'peerjs.min.js'; e.onload = ok; e.onerror = no; document.head.append(e); });
  function open() {
    G().show('duo'); drop(); $('#dStart').hidden = false; $('#dRoom').hidden = true; $('#dL').className = $('#dR').className = ''; msg('');
    if (!local && !/github\.io$/.test(location.hostname)) { $('#dStart').hidden = true; msg('Online spielen: ', ONLINE); return; }
    $('#dIn').value = ''; const p = (q.get('raum') || '').replace(/\D/g, ''); if (p) $('#dIn').value = p;
  }
  function drop() { gen++; clearTimeout(startT); for (const c of [r, u, peer]) try { c && (c.close || c.destroy).call(c); } catch (e) { } try { peer && peer.destroy(); } catch (e) { } peer = r = u = co = null; seen = -1; seq = 0; rd = mr = null; epoch = ''; if (window.S) window.S.coop = null; }
  const why = e => ({ 'peer-unavailable': 'Raum nicht gefunden', 'browser-incompatible': 'Browser kann das nicht', network: 'Kein Netz', 'server-error': 'Vermittler nicht erreichbar', 'socket-error': 'Vermittler nicht erreichbar' })[e && e.type] || 'Verbindung fehlgeschlagen';
  function room(isHost, pin) { $('#dStart').hidden = true; $('#dRoom').hidden = false; $('#dPin').textContent = pin; $('#dL').className = 'on'; $('#dR').className = isHost ? '' : 'on'; $('#dGo').hidden = $('#dNights').hidden = !isHost; $('#dGo').disabled = true; if (isHost) { G().sel = Math.min(G().save.night, 4); G().nights('#dNights', () => { }); } }
  async function make(t = 4) {
    drop(); const my = gen; host = true; msg('…'); try { await lib(); } catch (e) { return msg('Kein Netz'); } if (my !== gen) return; const pin = String(10000 + Math.random() * 90000 | 0); peer = new Peer(PRE + pin, CFG);
    peer.on('open', () => { if (my !== gen) return; room(true, pin); msg('Warte auf Spieler 2'); }); peer.on('error', e => { if (my !== gen) return; if (e.type == 'unavailable-id' && t) return make(t - 1); if (!co) { open(); msg(why(e)); } }); peer.on('disconnected', () => { if (my === gen && peer && !peer.destroyed && !co) setTimeout(() => { try { my === gen && peer.reconnect(); } catch (e) { } }, 1200); });
    peer.on('connection', c => { if (my !== gen) return c.close(); if (c.label == 'u') { if (u && u.open) return c.close(); u = c; hook(c, my); return; } if (r && r.open) return c.close(); r = c; hook(c, my); c.on('open', () => up(my)); });
  }
  async function join() {
    const pin = $('#dIn').value.replace(/\D/g, ''); if (pin.length != 5) return msg('5 Ziffern'); drop(); const my = gen; host = false; msg('Verbinde'); try { await lib(); } catch (e) { return msg('Kein Netz'); } if (my !== gen) return; peer = new Peer(CFG);
    peer.on('error', e => { if (my !== gen) return; if (!co) { drop(); msg(why(e)); } }); peer.on('open', () => { if (my !== gen) return; r = peer.connect(PRE + pin, { label: 'r', reliable: true, serialization: 'json' }); hook(r, my); r.on('open', () => { if (my !== gen) return; u = peer.connect(PRE + pin, { label: 'u', reliable: false, serialization: 'json' }); hook(u, my); up(my, pin); }); });
    startT = setTimeout(() => { if (my === gen && !co) { drop(); msg('Keine Antwort'); } }, 20000);
  }
  function up(my, pin) { if (my !== gen) return; clearTimeout(startT); co = { host, rtt: 60 }; S().coop = co; last = now(); if (host) { $('#dR').className = 'on'; $('#dGo').disabled = false; msg('Verbunden. Du hast links'); } else { room(false, pin); msg('Verbunden. Du hast rechts'); } Snd.good(); }
  function hook(c, my) { c.on('data', m => { if (my !== gen) return; last = now(); try { on(m); } catch (e) { console.error(e); } }); c.on('close', () => { if (my === gen && c === r && co) lost(); }); c.on('error', () => { }); }
  function lost() { if (!co) return; drop(); G().bump(); G().menu(); open(); msg('Verbindung weg'); }
  /* ---- Nachrichten ---- */
  const pull = (S, x) => { for (const k in x) S[k] = x[k]; };
  function on(m) {
    const n = G(), s = S(); switch (m.t) {
      case 'pi': return fast({ t: 'po', a: m.a }); case 'po': { const d = now() - m.a; co.rtt += (Math.min(d, 900) - co.rtt) * (d < co.rtt ? .4 : .12); return; }
      case 'bye': return lost();
      case 'door': { const k = host ? 'cr' : 'cl', g = host ? 'gr' : 'gl'; if (m.n !== s.stopNo || s.mode != 'stop') return; if (host && m.v && !s.closable) return; s[k] = m.v; if (m.v) { s[g] = Math.max(0, s[g] - co.rtt / 2000 / ((n.N || {}).door || .3)); Snd.doorClose(); } else Snd.doorOpen(); return; }
      case 'item': if (host) n.item(m.i, true); return;
      case 'ready': if (host && rd) rd(); return;
      case 'mr': if (host) mr ? mr(m.v) : pend = m.v; if (host && m.v && n.mini) n.mini.end(true); return;
      case 'mend': if (!host && n.mini) n.mini.end(m.v); return;
      case 'mini': if (!host) n.runMini(m.id).then(v => send({ t: 'mr', v })).catch(() => { }); return;
      case 'fx': if (!host && n.FX[m.n]) n.FX[m.n](...m.a); return;
      case 'pre': if (!host) n.loadAll(m.im).catch(() => { }); return;
      case 'night': { if (host) return; n.bump(); n.fresh(); s.coop = co; s.lift = m.lift; s.need = m.need; s.night = m.i; s.mode = 'load'; n.setNight(m.i, m.e); seen = -1; epoch = ''; Snd.init(); n.hide(); n.show('load'); const my = gen; n.loadAll([...n.UIB, ...n.skinImgs(m.lift), ...m.im], p => $('#bar').style.transform = `scaleX(${p})`).catch(() => { }).then(() => { if (my !== gen) return; n.hide(); send({ t: 'ready' }); }); return; }
      case 'over': if (!host) { s.night = m.c.night; n.result(m.c); } return;
      case 's': if (!host) return snap(m);
    }
  }
  /* ---- Schnappschuss ---- */
  const K = ['rp', 'hall', 'hallB', 'mid', 'num', 'show', 'got', 'need', 'inv', 'seals', 'torch', 'salt', 'slow', 'mirror', 'oil', 'radio', 'opening', 'closable', 'pry', 'stopNo'], A = ['u', 'id', 'k', 't', 'x0', 'v', 'set', 'form', 'evil', 'via', 'halt', 'still', 'mo', 'moT', 'lunge', 'out', 'q', 'dw', 'in', 'gone', 'back', 'salted', 'shk', 'age', 'a'];
  const rnd = v => typeof v == 'number' ? Math.round(v * 1000) / 1000 : v;
  function pack() { const s = S(), o = { t: 's', i: ++seq, m: s.mode, T: rnd(s.t), cl: s.cl, cr: s.cr, gl: rnd(s.gl), gr: rnd(s.gr), rv: rnd(rpv), D: s.doorways.map(w => [w.i, w.q, rnd(w.p), w.u]) }; for (const k of K) o[k] = rnd(s[k]); o.ac = s.actors.filter(a => !a.gone).map(a => { const b = { d: rnd(a.d), x: rnd(a.x), ph: rnd(a.ph) }; for (const k of A) if (a[k] !== undefined && a[k] !== null && a[k] !== false) b[k] = rnd(a[k]); return b; }); return o; }
  function snap(m) {
    const s = S(); if (m.i <= seen || s.mode == 'load' && m.m == 'load' || s.mode == 'end') return; seen = m.i; const e = m.m + m.stopNo, neu = e !== epoch, half = co.rtt / 2000; epoch = e; if (neu) { s.cl = m.cl; s.cr = m.cr; s.gl = m.gl; s.gr = m.gr; s.rp = m.rp; }
    const rp = s.rp; for (const k of K) s[k] = m[k]; s.mode = m.m; rpv = m.rv; if (m.m == 'ride') { s.gl = s.gr = 0; s.cl = s.cr = false; const z = m.rp + rpv * half; s.rp = neu || m.rp <= .0002 ? m.rp : Math.abs(z - rp) > .08 ? z : rp + (z - rp) * .12; if (rpv && rp > s.rp && !neu) s.rp = rp; }
    if (m.m == 'stop') { s.cl = m.cl; if (Math.abs(s.gl - m.gl) > .3) s.gl = m.gl; } if (m.m == 'after') { s.cl = m.cl; s.cr = m.cr; if (!m.opening) s.gl = s.gr = 0; }
    s.t = neu ? m.T + half : s.t + (m.T + half - s.t) * .15; s.doorways = m.D.map(([i, q, p, u], k) => ({ i, q, u, p: Math.max(p, (s.doorways[k] && s.doorways[k].i == i && s.doorways[k].q == q && !neu) ? s.doorways[k].p : p) }));
    const old = new Map(s.actors.map(a => [a.u, a])); s.actors = m.ac.map(b => { let a = old.get(b.u); if (!a) { a = { fr: 1, pp: 0, gone: false, ...b }; if (b.form) G().load('c_' + b.form); return a; } const d = a.d, x = a.x, ph = a.ph, form = a.form, set = a.set, mo = a.mo, out = a.out; for (const k of A) a[k] = b[k]; const mov = b.age >= 0 && !b.still && !(b.mo > 0) && !(b.out < 1) && !(b.salted > 0), z = mov ? b.d + (b.back > 0 ? 2.4 : -(b.v || 0)) * half * (m.slow > 0 ? .38 : 1) : b.d; a.d = Math.abs(z - d) > .7 ? z : d + (z - d) * .22; a.x = Math.abs(b.x - x) > .5 ? b.x : x + (b.x - x) * .25; a.ph = Math.abs(b.ph - ph) > .5 ? b.ph : ph; a.out = b.out < 1 ? Math.max(out, b.out) : b.out; if (b.mo > 0 && mo > 0 && form && set == 'e') { a.form = form; a.set = set; a.mo = Math.min(mo, b.mo); } return a; });
  }
  let prp = 0;
  function tick(dt) {
    if (!co) return; const s = S(); pingT -= dt; if (pingT < 0) { pingT = .5; fast({ t: 'pi', a: now() }); if (now() - last > 9000) return lost(); } if (host) { const v = (s.rp - prp) / dt; prp = s.rp; rpv += ((v > 0 && v < 3 ? v : 0) - rpv) * .5; acc += dt; if (acc >= 1 / 30 && ['ride', 'stop', 'after', 'dead'].includes(s.mode)) { acc = 0; fast(pack()); } } else if (s.mode == 'ride' && rpv > 0 && s.rp > .0002) s.rp = Math.min(.999, s.rp + rpv * dt);
  }
  const ready = () => new Promise(f => rd = f), miniResult = ok => { if (ok) { send({ t: 'mend', v: true }); return Promise.resolve(true); } return new Promise(f => { const end = v => { mr = null; f(v); }; if (pend !== undefined) return end(pend); mr = end; setTimeout(() => { if (mr === end) { send({ t: 'mend', v: false }); end(false); } }, 20000); }); };
  addEventListener('load', () => { $('#dMake').onclick = () => { Snd.init(); Snd.click(); make(); }; $('#dJoin').onclick = () => { Snd.init(); Snd.click(); join(); }; $('#dIn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); if (e.target.value.length == 5) { e.target.blur(); join(); } }); $('#dGo').onclick = () => { Snd.click(); if (co) { S().coop = co; G().startNight(G().sel, G().sel == 5); } }; if (q.get('raum')) setTimeout(() => { open(); join(); }, 300); });
  addEventListener('pagehide', () => send({ t: 'bye' }));
  return { send, tick, open, ready, miniResult, leave() { if (co) send({ t: 'bye' }); const d = gen; setTimeout(() => { if (d === gen) drop(); }, 60); co = null; }, door(k, v) { send({ t: 'door', v, n: S().stopNo }); }, get co() { return co; }, pack, drop, CFG };
})();
