/* NACHTSCHACHT 1.4 - ENGINE
   Aufbau: Zustand S -> zeichnen. Der Ablauf (Naechte, Halte) laeuft nur beim Gastgeber,
   der Mitspieler bekommt Schnappschuesse und rechnet die Bewegung lokal weiter (siehe net.js). */
(() => {
  'use strict';
  const D = window.DATA, $ = s => document.querySelector(s), R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1)), rf = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weigh = o => { const e = Object.entries(o).filter(([, v]) => (v.min || 0) <= NI); let s = e.reduce((a, [, v]) => a + v.w, 0) * R(); for (const [k, v] of e) if ((s -= v.w) < 0) return k; return e[0][0]; };
  const cv = $('#c'), g = cv.getContext('2d', { alpha: false }), W = 270, OX = 0, OW = 212, OY = 34, CX = 106, F = 294, EYE = 1.35, FW = 300, FH = 460;
  let H = 540, opH = 466, hy = 260, by = 330;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tmp = mk(FW, FH), tg = tmp.getContext('2d'), grain = mk(160, 160); { const q = grain.getContext('2d'), d = q.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = R() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 20; } q.putImageData(d, 0, 0); }
  let vig = null;

  /* ---------- Bilder: Pakete laden, entpacken, Altes wieder freigeben ---------- */
  const IMG = new Map(), PACK = {}, CH = new Set(Object.keys(D.residents).concat(Object.keys(D.entities)));
  const packOf = s => /^[cv]_/.test(s) ? (D.entities[s.slice(2)] ? 'wesen' : 'figuren') : s[0] == 'f' && s[1] == '_' ? 'gesichter' : /^h\d/.test(s) ? 'flure' : /^[dplsu][1-9]/.test(s) ? 'aufzuege' : 'basis';
  const pack = n => PACK[n] || (PACK[n] = new Promise((ok, no) => { const go = t => { const e = document.createElement('script'); e.src = 'bilder-' + n + '.js'; e.onload = ok; e.onerror = () => { e.remove(); t ? setTimeout(() => go(t - 1), 700) : (PACK[n] = null, no(new Error(n))); }; document.head.append(e); }; go(3); }));
  function load(s) { let o = IMG.get(s); if (o) { o.u = clock; return o.p; } const im = new Image(); o = { im, ok: false, u: clock }; IMG.set(s, o); o.p = pack(packOf(s)).then(() => new Promise(r => { const d = (window.BILDER || {})[s]; if (!d) return r(o); im.onload = () => { (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => { o.ok = true; r(o); }); }; im.onerror = () => r(o); im.src = d; })).catch(() => { IMG.delete(s); return o; }); return o.p; }
  const I = s => { const o = IMG.get(s); if (!o) { load(s); return null; } o.u = clock; return o.ok ? o.im : null; };
  const loadAll = (l, cb) => { l = [...new Set(l)]; let n = 0; return Promise.all(l.map(s => load(s).then(() => cb && cb(++n / l.length)))); };
  function prune(keep) { const k = new Set(keep), big = [...IMG].filter(([s, o]) => /^(c_|f_|h\d)/.test(s) && !k.has(s) && o.ok).sort((a, b) => a[1].u - b[1].u); while (big.length > 12) { const [s, o] = big.shift(); o.im.src = ''; IMG.delete(s); } }
  const UIB = ['heads', 'u_m0', 'u_m1', 'hand', 'shaft', 'i_coin', ...Object.keys(D.items).map(i => 'i_' + i)], skinImgs = n => ['d' + n, 'p' + n, 'l' + n, 's' + n, ...['disp', 'count', 'slot', 'c0', 'c1', 'c2', 'dial', 'jamb'].map(k => 'u' + n + '_' + k)], U = k => I('u' + S.lift + '_' + k);

  /* ---------- Speicher ---------- */
  const save = { night: 0, coins: 0, seen: {}, seals: 1, calm: false, mute: false, endless: 0, lift: 0, own: [0], up: {}, v: 2 };
  try { const o = JSON.parse(localStorage.getItem('nachtschacht2') || 'null') || (() => { const a = JSON.parse(localStorage.getItem('nachtschacht1') || 'null'); return a ? { night: a.night, calm: a.calm } : {}; })(); for (const k in save) if (typeof o[k] === typeof save[k]) save[k] = o[k]; if (!Array.isArray(save.own)) save.own = [0]; } catch (e) { }
  const store = () => { try { localStorage.setItem('nachtschacht2', JSON.stringify(save)); } catch (e) { } };
  const see = (id, k = 'n') => { const o = save.seen[id] = save.seen[id] || {}; if (!o[k]) { o[k] = 1; store(); } };

  /* ---------- Zustand ---------- */
  const S = window.S = {}; let run = 0, clock = 0, waits = [], N = null, NI = 0, mini = null, parts = [], pops = [], uid = 0;
  const fresh = () => Object.assign(S, { mode: 'menu', t: 0, actors: [], gl: 0, gr: 0, cl: false, cr: false, closable: false, show: '50', num: 50, hall: 0, hallB: 0, mid: null, rp: 0, light: 1, blink: 0, cab: 1, shake: 0, flash: 0, face: null, peek: null, pry: 0, prints: [], doorways: [], eyes: null, far: null, bug: null, inside: null, got: 0, need: 0, total: 0, inv: [], torch: 0, salt: 0, slow: 0, mirror: 0, oil: 0, radio: 0, coins: 0, card: null, stopNo: 0, paused: false, lift: save.lift, press: 0, onStop: null, seals: save.seals, hint: 0, coop: S.coop || null });
  fresh();
  class Halt extends Error { } const wait = s => { const my = run; return new Promise((res, rej) => waits.push({ at: clock + s, res, rej, my })); };
  const until = f => { const my = run; return new Promise((res, rej) => waits.push({ f, res, rej, my })); };
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
  const ent = id => D.entities[id], info = id => D.residents[id] || D.entities[id], host = () => !S.coop || S.coop.host;

  /* FX = alles Sicht- und Hoerbare, das beide Spieler gleichzeitig erleben sollen */
  const FX = {
    snd(n, ...a) { Snd[n](...a); }, shake(v) { S.shake = Math.max(S.shake, v); }, flash(v) { S.flash = v; }, buzz, blink(t) { S.blink = t; },
    peek(id, x, k, t) { load('f_' + id).then(() => { const p = S.peek = { id, x, k }; Snd.sting(.9); S.shake = 5; after(t, () => { if (S.peek === p) S.peek = null; }); }); },
    face(id, t = 1.2, v = 1) { const f = S.face = { id, k: 1.25, t0: clock }; Snd.scream(v); S.shake = 12; S.flash = .5; buzz([80, 30, 200]); after(t, () => { if (S.face === f) S.face = null; }); },
    prints(n) { for (let i = 0; i < n; i++) S.prints.push({ x: pick([53, 159]) + rf(-14, 14), y: hy + rf(-110, 40), r: rf(-.5, .5), a: 1 }); },
    pop(t, x, y, c) { while (pops.some(p => !p.it && Math.abs(p.y - y) < 15 && p.a > .6)) y -= 17; pops.push({ t, x, y, c, a: 1.5 }); }, item(it, x, y) { pops.push({ it, x, y, a: .7, x0: x, y0: y }); Snd.item(); },
    puff(x, y, k) { for (let i = 0; i < 26; i++) parts.push({ x: x + rf(-22, 22) * k, y: y + rf(-90, 20) * k, vx: rf(-50, 50), vy: rf(-80, 20), r: rf(5, 17) * k, a: rf(.4, .8) }); },
    bug() { S.bug = { x: rf(20, 190), y: H + 6, r: -1.5 + rf(-.5, .5) }; }, glitch() { S.gltT = .9; }, eyes(x, z) { S.eyes = { x, z, a: 0 }; }, far(q, v) { S.far = { x: q * 1.05, v: -q * v }; },
    cab(v) { S.cab = v; }, hum(v) { Snd.hum(v); }, inside(id, x) { S.inside = id ? { id, x } : null; if (id) load('c_' + id); }, card(a, b, t = 2) { const c = S.card = { a, b, t0: clock }; after(t, () => { if (S.card === c) S.card = null; }); }, see
  };
  const later = []; const after = (t, f) => later.push({ at: clock + t, f });
  function fx(n, ...a) { FX[n](...a); if (S.coop && S.coop.host) Net.send({ t: 'fx', n, a }); }

  /* ---------- Layout ---------- */
  function resize() {
    const vw = innerWidth, vh = innerHeight, asp = vh / vw; H = asp < 1.3 ? 540 : Math.round(cl(W * asp, 440, 606)); opH = H - OY - 40; hy = Math.round(OY + opH * .492); by = Math.round(H * .60);
    cv.width = W; cv.height = H; const k = Math.min(vw / W, vh / H), st = $('#stage').style; st.width = Math.round(W * k) + 'px'; st.height = Math.round(H * k) + 'px'; st.setProperty('--u', k + 'px');
    const pos = (e, x, y, w, h) => { const q = $(e).style; q.left = x / W * 100 + '%'; q.top = y / H * 100 + '%'; q.width = w / W * 100 + '%'; q.height = h / H * 100 + '%'; };
    pos('#bClose', 200, by - 18, 70, 84); for (let i = 0; i < 3; i++) pos('#bI' + i, 212, by + 66 + i * 40, 58, 40); pos('#bPause', 226, 0, 44, 36);
    vig = mk(OW, opH); const q = vig.getContext('2d'), v = q.createRadialGradient(CX, hy - OY, 90, CX, hy - OY, opH * .62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.66)'); q.fillStyle = v; q.fillRect(0, 0, OW, opH);
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

  /* ---------- Figuren ---------- */
  const PAT = {}, DZ = [[3.3, 4.2], [6.3, 7.2], [9.3, 10.2]];
  function spawn(o, id) {
    const e = ent(id), a = { u: ++uid, id, k: o.k, t: o.t || 0, x0: o.x || 0, x: o.x || 0, d: o.d || rf(10.5, 12.5), v: o.v || (e ? e.speed * .75 : rf(1.25, 1.5)), set: 'n', form: null, evil: o.k != 'gut', via: o.via || 'flur', halt: o.halt ? [...o.halt] : null, ph: R(), fr: 1, age: -1, a: 1, mo: 0, out: 1, pp: 0 };
    if (e) { a.form = id; a.set = 'e'; } else if (o.k == 'voll') { a.form = D.morph[id]; a.set = 'e'; a.v = ent(a.form).speed * .62; } else if (a.evil) a.set = 's';
    if (a.via == 'tuer') { const h = D.halls[S.hall]; if (h.doors === 0) a.via = 'flur'; else { a.dw = N.reveal < 5.5 ? pick([0, 1]) : 1; a.q = h.left === 0 ? 1 : pick([-1, 1]); if (S.doorways.some(w => w.i == a.dw && w.q == a.q)) a.q = h.left === 0 ? 1 : -a.q; S.doorways.push({ i: a.dw, q: a.q, p: 0, u: a.u }); a.d = (DZ[a.dw][0] + DZ[a.dw][1]) / 2; a.out = 0; a.x = a.q * 1.75; } }
    return a;
  }
  const rate = a => S.slow > 0 ? .38 : 1;
  function begin(a) { a.mo = N.twitch; a.moT = N.twitch; a.lunge = true; fx('snd', 'morph'); fx('blink', .4); fx('buzz', 70); fx('shake', 4); }
  /* Bewegung. Laeuft beim Gastgeber als Wahrheit und beim Mitspieler als Vorhersage */
  function step(a, dt, auth) {
    if (a.gone || S.t < a.t) return; if (a.age < 0) { a.age = 0; if (a.out < 1) Snd.creak(); } dt *= rate(a); a.age += dt; a.pp += ((a.near ? 1 : 0) - a.pp) * .1;
    if (a.in) { a.a -= dt * 5; if (a.a <= 0) a.gone = true; return; }
    if (a.mo > 0) { const p = a.mo; a.mo = Math.max(0, a.mo - dt); if (p > a.moT * .5 && a.mo <= a.moT * .5) { a.form = D.morph[a.id] || a.form; a.set = 'e'; const s = F / Math.max(1.3, a.d) / 147; FX.puff(CX + a.x * F / a.d, hy + 40 * s, s); Snd.sting(.6); S.shake = 6; } if (a.mo <= 0) a.v = N.rush; return; }
    if (a.out < 1) { const w = S.doorways.find(w => w.u == a.u); if (w) { w.p = Math.min(1, w.p + dt * 2.4); if (w.p < .7) return; } a.out = Math.min(1, a.out + dt * .95); const s = a.out, e = s * s * (3 - 2 * s); a.x = a.q * 1.75 * (1 - e) + (a.x0 + a.q * .35) * e; walk(a, dt, 1.2); return; }
    if (a.back > 0) { a.back -= dt; a.d = Math.min(12, a.d + dt * 2.4); walk(a, dt, 2.4); return; }
    if (S.salt > 0 && a.evil && a.set == 'e' && !a.salted && a.d < 2.75) { a.salted = 2.4; if (auth) fx('snd', 'zap'); } if (a.salted > 0) { a.salted -= dt; a.shk = 1; if (a.salted <= 0) { a.salted = -1; a.shk = 0; } return; }
    if (a.halt && a.d <= a.halt[0]) { a.halt[1] -= dt; a.still = true; if (a.halt[1] <= 0) { a.halt = null; a.still = false; if (ent(a.id)) { a.v = N.rush; if (auth) fx('snd', 'sting', .5); } } return; }
    if (auth && !a.lunge) { if (a.k == 'frueh' && a.d < N.reveal - .5) begin(a); else if (a.k == 'wechsel' && a.d < N.shift) begin(a); else if (a.k == 'subtil' && a.d < 2.75) begin(a); else if (a.set == 'e' && a.d < 4.2) { a.lunge = true; a.v = Math.max(a.v, N.rush * .8); fx('snd', 'growl', .7); } if (a.mo > 0) return; }
    let v = a.v; if (a.set == 'e' && !a.lunge && a.via != 'decke') v *= Math.sin(a.age * 5) > .2 ? 1.5 : .55;
    a.d -= v * dt; a.x += (a.x0 * (a.d < 2.6 ? .6 : 1) - a.x) * Math.min(1, dt * 1.6); walk(a, dt, v); const P = PAT[a.form || a.id]; if (P) P(a, dt);
  }
  function walk(a, dt, v) { const p0 = a.ph; a.ph += dt * v * .74; const q = Math.floor(a.ph * 4); if (q != Math.floor(p0 * 4)) { a.fr = [0, 1, 2, 1][q & 3]; if (!(q & 1)) { Snd.step(cl(1.6 / Math.max(1, a.d), .05, 1), cl(a.x / a.d * 2, -1, 1), a.form == 'nasse' || a.form == 'egel' || a.form == 'krake' ? 'nass' : a.form ? 'hand' : ''); if (a.form && a.d < 3.6) S.shake = Math.max(S.shake, 1.5); } } }
  const lum = a => S.torch > 0 ? 1 : cl((N.reveal + 1 - a.d) / 2, 0, 1) * (S.light < .4 ? .35 : 1);
  function drawActor(a) {
    if (S.t < a.t || a.gone || a.age < 0) return; const f = a.form && a.set == 'e' ? a.form : null, im = I('c_' + (f || a.id)) || (f ? I('c_' + a.id) : null); if (!im) return;
    const d = Math.max(.95, a.d), z = info(f || a.id).z || 1, row = f ? 0 : a.set == 's' ? FH : 0, L = lum(a), mo = a.mo > 0 ? 1 - a.mo / a.moT : 0; let fr = a.still || a.salted > 0 ? 1 : a.fr; if (mo && R() < .6) fr = ri(0, 2);
    tg.globalCompositeOperation = 'copy'; tg.drawImage(im, fr * FW, row, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; const near = cl((2.3 - a.d) * .22, 0, .2); let al = cl(1 - L * .97 + near * L, 0, 1); if (mo) al = cl(al + Math.sin(mo * Math.PI) * .75, 0, 1); tg.fillStyle = `rgba(3,5,5,${al})`; tg.fillRect(0, 0, FW, FH);
    const k = F / d / (195 / z); let sx = 1, sy = 1; if (mo) { const q = mo < .5 ? mo * 2 : 1 - (mo - .5) * 2; sx = 1 - .35 * q + rf(-.1, .1); sy = mo < .5 ? 1 + .3 * q : .6 + .5 * (mo - .5) * 2; }
    const w = FW * k * sx, h = FH * k * sy, foot = (FH - .05 * 195 / z) * k * sy; let x = CX + a.x * F / d, y = hy + EYE * F / d; const st = a.still ? Math.sin(a.age * 1.4) * .3 : Math.sin(a.ph * 6.283); let rot = st * .013, bob = a.still || a.mo > 0 ? 0 : -Math.abs(Math.cos(a.ph * 6.283)) * 2.3 * k; if (mo || a.shk) { x += rf(-6, 6) * k * 1.6; rot += rf(-.05, .05); }
    g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = cl(a.a, 0, 1);
    if (a.out < 1) { const e = CX + a.q * 1.1 * F / DZ[a.dw][0]; g.beginPath(); g.rect(a.q > 0 ? 0 : e, OY - 60, a.q > 0 ? e : W - e, opH + 120); g.clip(); }
    if (a.via == 'decke') { g.translate(x, hy - 1.33 * F / d); g.scale(1, -1); g.rotate(rot); g.drawImage(tmp, -w / 2, -foot, w, h); g.restore(); return; }
    if (D.halls[S.hall].wet) { const q = g.globalAlpha; g.globalAlpha = .16 * q; g.save(); g.translate(x, y); g.scale(1, -.8); g.drawImage(tmp, -w / 2, -foot, w, h); g.restore(); g.globalAlpha = q; }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(x, y - 1, 46 * k, 7 * k, 0, 0, 7); g.fill(); g.translate(x, y + bob); g.rotate(rot);
    if (S.mirror > 0 && a.evil) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 + .3 * Math.sin(clock * 9); tg.fillStyle = 'rgba(255,26,8,.95)'; const c2 = glow(); c2.globalCompositeOperation = 'copy'; c2.drawImage(tmp, 0, 0); c2.globalCompositeOperation = 'source-atop'; c2.fillStyle = '#e01a08'; c2.fillRect(0, 0, FW, FH); g.drawImage(c2.canvas, -w / 2 - 3, -foot - 3, w + 6, h + 6); g.restore(); }
    g.drawImage(tmp, -w / 2, -foot, w, h); g.restore();
  }
  let gc = null; const glow = () => gc || (gc = mk(FW, FH).getContext('2d'));

  /* ---------- Zeichnen ---------- */
  const X = (x, d) => CX + x * F / d, Y = (z, d) => hy + (EYE - z) * F / d;
  const drawHall = (i, off) => { const im = I('h' + i); if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, 26, 0, OW, 540, OX, Math.round(hy - 270 + off), OW, 540); } else { g.fillStyle = '#050606'; g.fillRect(OX, OY + off, OW, opH); } };
  function drawDoorways() { for (const w of S.doorways) { if (w.p <= 0) continue; const [a, b] = DZ[w.i], x = w.q * 1.095, e = a + (b - a) * (1 - w.p); g.fillStyle = '#020303'; g.beginPath(); g.moveTo(X(x, e), Y(0, e)); g.lineTo(X(x, e), Y(2.05, e)); g.lineTo(X(x, b), Y(2.05, b)); g.lineTo(X(x, b), Y(0, b)); g.fill(); g.fillStyle = 'rgba(70,74,68,.5)'; g.fillRect(X(x, e) - .5, Y(2.05, e), 1, Y(0, e) - Y(2.05, e)); } }
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, LEN = () => opH * 4;
  function silhouette(id, off) { const im = I('c_' + id); if (!im) return; const k = .78; tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW, ent(id) ? 0 : FH, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(2,3,3,.62)'; tg.fillRect(0, 0, FW, FH); g.imageSmoothingEnabled = true; g.drawImage(tmp, CX - FW * k / 2, hy + 175 + off - FH * k, FW * k, FH * k); }
  /* Die Fahrt: ein durchgehendes Band. Oben der alte Flur, dann Schacht, unten der neue. */
  function drawRide() {
    const L = LEN(), y = ease(cl(S.rp, 0, 1)) * L, sh = I('shaft'); g.fillStyle = '#060706'; g.fillRect(OX, OY, OW, opH); if (y < opH) drawHall(S.hall, -y); if (L - y < opH) drawHall(S.hallB, L - y);
    const a = Math.max(0, opH - y), b = Math.min(opH, L - y); if (b > a) { g.save(); g.beginPath(); g.rect(OX, OY + a, OW, b - a); g.clip(); if (sh) { const th = sh.height; for (let q = -(y % th); q < opH; q += th) g.drawImage(sh, 0, 0, sh.width, th, OX, Math.round(OY + q), OW, th); } const v = Math.sin(cl(S.rp, 0, 1) * Math.PI); g.fillStyle = `rgba(4,5,5,${.28 + .3 * v})`; g.fillRect(OX, OY, OW, opH); const ly = (y * 1.0) % 640; g.fillStyle = 'rgba(255,214,150,.10)'; g.fillRect(OX, OY + 640 - ly - 60, OW, 46); g.restore(); }
    if (S.mid) { const m = L * .5 - y; if (Math.abs(m) < opH) { g.save(); g.beginPath(); g.rect(OX, OY + m, OW, opH); g.clip(); drawHall(S.mid.hall, m); silhouette(S.mid.id, m); g.restore(); } }
    g.fillStyle = '#0c0d0c'; for (const e of [opH - y, L - y - 14]) g.fillRect(OX, OY + e, OW, 14);
  }
  function drawDoors() {
    const im = I('d' + S.lift) || I('d0'); if (!im) return; const e = p => p * p * (3 - 2 * p), HW = OW / 2; let l = e(S.gl) * (HW + 3), r = e(S.gr) * (HW + 3), j = 0; if (S.pry > 0) { l = Math.max(l, S.pry * rf(.9, 1.1)); r = Math.max(r, S.pry * rf(.9, 1.1)); j = S.pry > 1 ? rf(-1.2, 1.2) : 0; }
    g.imageSmoothingEnabled = false; if (S.gl < 1) { g.fillStyle = 'rgba(150,180,175,.035)'; g.fillRect(-l, OY, HW, opH); g.drawImage(im, 0, 0, 106, 540, Math.round(-l + j), OY, HW, opH); } if (S.gr < 1) { g.fillStyle = 'rgba(150,180,175,.035)'; g.fillRect(HW + r, OY, HW, opH); g.drawImage(im, 106, 0, 106, 540, Math.round(HW + r + j), OY, HW, opH); }
    if (S.gl < .98) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(HW - l + j, OY, 3, opH); } if (S.gr < .98) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(HW + r + j - 2, OY, 3, opH); }
    const h = I('hand'); if (h) for (const q of S.prints) { g.save(); g.globalAlpha = .25 * q.a; g.translate(q.x + (q.x < CX ? -l : r), q.y); g.rotate(q.r); g.globalCompositeOperation = 'screen'; g.drawImage(h, 30, 8, 64, 92, -18, -25, 36, 50); g.restore(); }
    if (S.pry > 4) for (const [q, yy] of [[-1, -62], [1, -10], [-1, 44], [1, -112]]) handAt(g, CX + q * (q < 0 ? l : r) + j, hy + yy + rf(-1, 1), q, 1);
    if (S.coop) { g.fillStyle = 'rgba(0,0,0,.0)'; const me = S.coop.host ? -1 : 1; const p = me < 0 ? S.cl : S.cr; g.globalAlpha = p ? 0 : .5 + .3 * Math.sin(clock * 4); g.fillStyle = led(); g.fillRect(me < 0 ? 0 : OW - 2, OY, 2, opH); g.globalAlpha = 1; }
  }
  function handAt(x, ex, y, m, reach = 1) { const h = I('hand'); if (!h) return; x.save(); x.translate(ex, y); x.rotate(m * Math.PI / 2); x.imageSmoothingEnabled = false; const L = 50 * reach; x.drawImage(h, 36, 8, 54, 62 * reach, -25, -L, 50, L + 2); x.restore(); }
  /* Siebensegment */
  const SEG = { 0: 119, 1: 36, 2: 93, 3: 109, 4: 46, 5: 107, 6: 123, 7: 37, 8: 127, 9: 111, '-': 8, E: 91, G: 115, H: 62, ' ': 0, L: 82, P: 31, F: 27 }; const led = () => D.lifts[S.lift].led;
  function seg(ch, x, y, w, h, c) { const b = SEG[ch] ?? 0, t = Math.max(1.6, w * .17), m = h / 2; const S_ = [[x + t * .6, y, w - t * 1.2, t], [x, y + t * .5, t, m - t], [x + w - t, y + t * .5, t, m - t], [x + t * .6, y + m - t / 2, w - t * 1.2, t], [x, y + m + t * .5, t, m - t], [x + w - t, y + m + t * .5, t, m - t], [x + t * .6, y + h - t, w - t * 1.2, t]]; S_.forEach((r, i) => { g.globalAlpha = b >> i & 1 ? 1 : .09; g.fillStyle = c; g.fillRect(...r); }); g.globalAlpha = 1; }
  function drawPanel() {
    const n = S.lift, p = I('p' + n) || I('p0'), l = I('l' + n) || I('l0'), s = I('s' + n) || I('s0'); g.imageSmoothingEnabled = false; if (l) g.drawImage(l, 0, 0, 212, 34, 0, 0, OW, OY); if (s) g.drawImage(s, 0, 0, 212, 40, 0, H - 40, OW, 40); if (p) g.drawImage(p, 0, 0, 58, 540, OW, 0, 58, H); const jb = U('jamb'); if (jb) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(9, OY, 3, opH); g.fillRect(OW - 12, OY, 3, opH); g.drawImage(jb, 0, 0, 20, 540, 0, OY, 9, opH); g.save(); g.translate(OW, 0); g.scale(-1, 1); g.drawImage(jb, 0, 0, 20, 540, 0, OY, 9, opH); g.restore(); } g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, OY, OW, 4); g.fillRect(OW - 1, 0, 3, H); g.fillRect(0, H - 41, OW, 2);
    // Zeigeruhr ueber der Tuer
    const dl = U('dial'); if (dl) { g.drawImage(dl, CX - 47, 0); const a = Math.PI * (1.083 - (50 - cl(S.num, 0, 50)) / 50 * -.833) - Math.PI * .0, q = (165 - (50 - cl(S.num, 0, 50)) / 50 * 150) * Math.PI / 180; g.strokeStyle = '#7c1208'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(CX, 32); g.lineTo(CX + Math.cos(q) * 31, 32 - Math.sin(q) * 26); g.stroke(); g.fillStyle = '#1a1712'; g.beginPath(); g.arc(CX, 32, 3.5, 0, 7); g.fill(); }
    const c = led(), ds = U('disp'), px = OW + 4; if (ds) g.drawImage(ds, px, 40); const t = (S.gltT > 0 ? pick(['-1', '13', 'HE', 'LP', '00']) : S.show).padStart(2, ' '); g.save(); g.shadowColor = c; g.shadowBlur = 5; seg(t[0], px + 11, 49, 12, 22, c); seg(t[1], px + 27, 49, 12, 22, c); g.restore();
    const ct = U('count'); if (ct) g.drawImage(ct, px, 82); const ok = S.need && S.got >= S.need; if (S.need) { g.font = '600 11px "Chakra Petch", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ok ? '#74e08a' : '#e9dfc2'; g.fillText(S.got + '/' + S.need, px + 29, 94.5); g.beginPath(); g.arc(px + 12, 91, 2.2, 0, 7); g.fill(); g.fillRect(px + 9.5, 94, 5, 5); }
    for (let i = 0; i < 3; i++) { const im = I(i < S.seals ? 'i_siegel' : 'u_m0'); if (im) g.drawImage(im, 4, 4, 40, 40, px + 2 + i * 16, 110, 14, 14); }
    if (S.mode != 'menu') { const on = S.closable && !S.cl && !S.cr, mine = S.coop ? (S.coop.host ? S.cl : S.cr) : S.cl, b = U(S.press || mine ? 'c2' : S.closable ? 'c1' : 'c0'); if (b) { g.drawImage(b, OW, by, 58, 58); if (!S.closable && !mine) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(OW + 29, by + 29, 25, 0, 7); g.fill(); } if (S.hint > 0 && S.closable && !mine) { g.strokeStyle = `rgba(255,70,30,${.5 + .5 * Math.sin(clock * 16)})`; g.lineWidth = 3; g.beginPath(); g.arc(OW + 29, by + 29, 30 + Math.sin(clock * 16) * 2, 0, 7); g.stroke(); } }
      const sl = U('slot'); for (let i = 0; i < 3; i++) { const y = by + 66 + i * 40; if (y > H - 30) break; if (sl) g.drawImage(sl, OW + 8, y - 2, 40, 40); const it = S.inv[i], im = it && I('i_' + it); if (im) g.drawImage(im, 0, 0, 48, 48, OW + 12, y + 1 + Math.sin(clock * 2 + i) * .6, 32, 32); } }
    const act = [['torch', 'lampe'], ['mirror', 'spiegel'], ['salt', 'salz'], ['slow', 'uhr'], ['oil', 'oel'], ['radio', 'radio']].filter(([k]) => S[k] > 0); act.forEach(([k, i], q) => { const im = I('i_' + i); if (im) { g.globalAlpha = .9; g.drawImage(im, 0, 0, 48, 48, 4 + q * 20, 9, 18, 18); g.globalAlpha = 1; } });
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(OW + 29, 17, 10, 0, 7); g.fill(); g.fillStyle = '#d8ceb0'; if (!S.coop && S.mode != 'menu') { g.fillRect(OW + 25, 12, 3, 10); g.fillRect(OW + 31, 12, 3, 10); } else if (S.coop) { g.font = '600 9px "Chakra Petch", monospace'; g.textAlign = 'center'; g.fillStyle = S.coop.rtt < 90 ? '#74e08a' : '#ffb13d'; g.fillText(Math.round(S.coop.rtt || 0), OW + 29, 17.5); }
  }
  function drawTitle() { const y = OY + opH * .17, l = e => e, s1 = S.gl * 109, s2 = S.gr * 109; g.font = '900 64px "Big Shoulders Stencil", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fl = R() < .03 ? .25 : 1; for (const [x, w, q] of [[0, 106, -s1], [106, 106, s2]]) { g.save(); g.beginPath(); g.rect(x + q, OY, w, opH); g.clip(); g.translate(q, 0); for (const [t, yy, sz] of [['NACHT', y, 74], ['SCHACHT', y + 58, 57]]) { g.font = `900 ${sz}px "Big Shoulders Stencil", Impact, sans-serif`; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(t, CX + 1.5, yy + 2.5); g.fillStyle = `rgba(206,38,20,${.92 * fl})`; g.fillText(t, CX, yy); } g.restore(); } }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#050606'; g.fillRect(0, 0, W, H); const sh = S.shake * (save.calm ? .5 : 1); if (sh > .1) g.translate(rf(-sh, sh), rf(-sh, sh)); const riding = S.rp > 0;
    g.save(); g.beginPath(); g.rect(OX, OY, OW, opH); g.clip();
    if (riding) drawRide(); else {
      drawHall(S.hall, 0); const z = g.createRadialGradient(CX, hy + 6, 2, CX, hy + 6, 56); z.addColorStop(0, 'rgba(140,150,140,.24)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(0, hy - 56, OW, 124); drawDoorways();
      if (S.far) { const x = X(S.far.x, 9), h = 1.8 * F / 9; g.fillStyle = '#010202'; g.fillRect(x - 5, Y(1.5, 9), 10, h * .8); g.beginPath(); g.arc(x, Y(1.62, 9), 4, 0, 7); g.fill(); } if (S.eyes) { g.fillStyle = `rgba(225,225,190,${S.eyes.a})`; for (const e of [-.05, .05]) g.fillRect(X(S.eyes.x + e, 13), Y(S.eyes.z, 13), 1.4, 1.4); }
      if (S.light < 1) { g.fillStyle = `rgba(1,2,2,${(1 - S.light) * .88})`; g.fillRect(0, OY, OW, opH); } if (S.torch > 0) { const q = g.createRadialGradient(CX, hy + 20, 8, CX, hy + 20, 210); q.addColorStop(0, 'rgba(255,238,190,.34)'); q.addColorStop(.6, 'rgba(255,230,170,.10)'); q.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = q; g.fillRect(0, OY, OW, opH); }
      if (S.salt > 0) { const y = hy + EYE * F / 2.7; g.fillStyle = 'rgba(232,230,220,.85)'; for (let i = 0; i < 90; i++) { const q = (i * 73 % 212); g.fillRect(q, y + (i * 31 % 7) - 3, 1 + i % 2, 1); } }
      const A = S.actors.slice().sort((a, b) => b.d - a.d); for (const a of A) drawActor(a);
    }
    if (S.peek) { const im = I('f_' + S.peek.id); if (im) { const w = 270 * S.peek.k, h = 480 * S.peek.k; g.imageSmoothingEnabled = true; g.drawImage(im, S.peek.x - w / 2 + rf(-1, 1), hy - 30 - h * .5, w, h); } }
    for (const p of parts) { g.fillStyle = `rgba(4,4,4,${p.a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
    drawDoors(); if (S.mode == 'menu') drawTitle(); if (vig) g.drawImage(vig, OX, OY); g.restore(); drawPanel();
    if (S.inside) { const id = S.inside.id, im = I('c_' + id); if (im) { tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW, 0, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(2,3,3,.78)'; tg.fillRect(0, 0, FW, FH); g.imageSmoothingEnabled = false; g.drawImage(tmp, S.inside.x - 240, hy - 230, 480, 736); } }
    if (S.cab < 1) { g.fillStyle = `rgba(0,0,0,${(1 - S.cab) * .93})`; g.fillRect(-20, -20, W + 40, H + 40); }
    if (S.bug) { const b = S.bug; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = '#050403'; g.beginPath(); g.ellipse(0, 0, 4, 2.3, 0, 0, 7); g.fill(); g.strokeStyle = '#050403'; g.lineWidth = .7; for (let i = -1; i < 2; i++) { const q = Math.sin(clock * 40 + i) * 1.3; g.beginPath(); g.moveTo(i * 2, -5 - q); g.lineTo(i * 1.5, 0); g.lineTo(i * 2, 5 - q); g.stroke(); } g.restore(); }
    if (mini) mini.draw(g);
    for (const p of pops) { const im = p.it ? I('i_' + p.it) : null; g.globalAlpha = cl(p.a * 2, 0, 1); if (p.it) { const q = cl(1 - p.a / .7, 0, 1), e = q * q * (3 - 2 * q), sl = Math.max(0, S.inv.length - 1); if (im) g.drawImage(im, 0, 0, 48, 48, p.x0 + (OW + 28 - p.x0) * e - 20, p.y0 + (by + 82 + sl * 40 - p.y0) * e - 20 - Math.sin(q * 3.14) * 40, 40, 40); } else { g.font = '700 15px "Chakra Petch", monospace'; g.textAlign = 'center'; g.fillStyle = '#000'; g.fillText(p.t, p.x + 1, p.y + 1); g.fillStyle = p.c || '#ffd27a'; g.fillText(p.t, p.x, p.y); } g.globalAlpha = 1; }
    if (S.card) { const q = clock - S.card.t0, a = cl(Math.min(q * 4, (2 - q) * 4), 0, 1); g.globalAlpha = a; g.fillStyle = 'rgba(4,4,4,.82)'; g.fillRect(0, hy - 62, OW, 110); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ce2614'; g.font = '900 54px "Big Shoulders Stencil", Impact, sans-serif'; g.fillText(S.card.a, CX, hy - 24); g.fillStyle = '#e9dfc2'; g.font = '600 15px "Chakra Petch", monospace'; g.fillText(S.card.b, CX, hy + 24); g.globalAlpha = 1; }
    if (S.face) { const f = S.face, im = I('f_' + f.id), q = clock - f.t0, k = 1.25 + q * .55, e = 7 * (save.calm ? .3 : 1); g.fillStyle = '#000'; g.fillRect(-20, -20, W + 40, H + 40); if (im) { const w = W * k, h = w * 480 / 270, x = W / 2 - w / 2 + rf(-e, e), y = H * .5 - h * .52 + rf(-e, e); g.imageSmoothingEnabled = false; g.drawImage(im, x, y, w, h); if (R() < .3) { g.globalCompositeOperation = 'screen'; g.globalAlpha = .5; g.drawImage(im, x + rf(-9, 9), y, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } } }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .5; g.imageSmoothingEnabled = false; const ox = R() * 160 | 0, oy = R() * 160 | 0; for (let y = -oy; y < H; y += 160) for (let x = -ox; x < W; x += 160) g.drawImage(grain, x, y); g.globalAlpha = 1; if (S.flash > 0) { g.fillStyle = `rgba(230,225,200,${S.flash * (save.calm ? .2 : .7)})`; g.fillRect(0, 0, W, H); }
  }

  /* ---------- Takt: feste Schritte, damit es auf jedem Geraet gleich laeuft ---------- */
  let last = 0, acc = 0, heartT = 0, flick = 3; const STEP = 1 / 60;
  function frame(ts) { requestAnimationFrame(frame); let dt = (ts - last) / 1000 || 0; last = ts; if (S.paused) return; if (dt > .25) dt = .05; acc += dt * (G.speed ?? 1); let n = 0; try { while (acc >= STEP && n++ < 12) { acc -= STEP; tick(STEP); } if (n > 12) acc = 0; draw(); } catch (e) { console.error(e); acc = 0; } }
  function tick(dt) {
    clock += dt; for (let i = later.length - 1; i >= 0; i--) if (clock >= later[i].at) later.splice(i, 1)[0].f(); for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w.my !== run) { waits.splice(i, 1); w.rej(new Halt()); } else if (w.f ? w.f() : clock >= w.at) { waits.splice(i, 1); w.res(); } }
    S.shake = Math.max(0, S.shake - dt * 15); S.flash = Math.max(0, S.flash - dt * 4); S.gltT = Math.max(0, (S.gltT || 0) - dt); S.hint = Math.max(0, S.hint - dt); for (const p of S.prints) p.a -= dt * .06; S.prints = S.prints.filter(p => p.a > 0).slice(-8); for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 1.1; p.r += dt * 14; } parts = parts.filter(p => p.a > 0); for (const p of pops) { p.a -= dt; if (!p.it) p.y -= dt * 22; } pops = pops.filter(p => p.a > 0);
    if (S.bug) { const b = S.bug; b.r += rf(-5, 5) * dt; b.x += Math.cos(b.r) * 44 * dt; b.y += Math.sin(b.r) * 44 * dt; if (b.x < -9 || b.x > W + 9 || b.y < -9 || b.y > H + 9) S.bug = null; } if (S.eyes) { S.eyes.a = cl(S.eyes.a + (S.torch > 0 ? -4 : .5) * dt, 0, .8); } if (S.far) { S.far.x += S.far.v * dt; if (Math.abs(S.far.x) > 1.1) S.far = null; }
    if (S.blink > 0) { S.blink -= dt; S.light = S.blink <= 0 ? 1 : R() < .45 ? .2 : .9; }
    if (S.mode == 'stop') {
      S.t += dt; for (const k of ['slow', 'radio']) S[k] = Math.max(0, S[k] - dt); for (const a of S.actors) step(a, dt, host()); if (host()) { if (S.onStop) S.onStop(dt); flick -= dt; if (flick < 0) { flick = rf(3, 8); if (!save.calm && R() < .5) { fx('blink', rf(.08, .28)); fx('snd', 'zap'); } } }
      const n = S.actors.filter(a => a.age >= 0 && !a.gone && !a.in).reduce((m, a) => Math.min(m, a.d), 99); heartT -= dt; if (n < 4.5 && heartT < 0) { heartT = cl(n / 4, .42, 1); Snd.heart(.3 + (4.5 - n) * .09); }
    }
    // Tuerhaelften: reagieren sofort lokal
    const sp = dt / ((N ? N.door : .3) * (1 - .12 * ((S.coop ? 0 : save.up.motor) || 0)) * (S.oil > 0 ? .6 : 1)); if (S.mode == 'stop' || S.mode == 'after') { S.gl = S.cl ? Math.max(0, S.gl - sp) : S.opening ? Math.min(1, S.gl + dt / .5) : S.gl; S.gr = S.cr ? Math.max(0, S.gr - sp) : S.opening ? Math.min(1, S.gr + dt / .5) : S.gr; for (const k of ['gl', 'gr']) if (S[k] === 0 && S['_' + k] > 0) Snd.doorHit(); S._gl = S.gl; S._gr = S.gr; }
    if (mini) mini.tick(dt); if (S.coop) Net.tick(dt);
  }

  /* ---------- Ereignisse waehrend der Fahrt. Erweitern: EV.name = {w, min, run} ---------- */
  const HEADS = Object.keys(D.residents), EVIL = HEADS.filter(i => !D.residents[i].human), FORMS = [...new Set(Object.values(D.morph))].concat(['kriecher', 'langer', 'nasse', 'vieler']), anyForm = () => pick(FORMS);
  const EV = {
    fenster: { w: 3, async run() { const id = anyForm(); await load('f_' + id); fx('peek', id, pick([53, 159]), .46, .45); await wait(.5); } },
    dunkel: { w: 3, async run() { fx('snd', 'zap'); fx('cab', .04); fx('hum', 0); await wait(.9); fx('snd', 'breath', 1, pick([-.8, .8])); await wait(1.8); fx('cab', 1); fx('hum', 1); fx('snd', 'zap'); fx('prints', 4); } },
    mitfahrer: { w: 2, min: 1, async run() { const id = anyForm(); await load('c_' + id); fx('snd', 'zap'); fx('cab', .05); fx('hum', 0); await wait(1.2); fx('inside', id, pick([30, 215])); for (let i = 0; i < 5; i++) { fx('cab', i % 2 ? .1 : .6); await wait(rf(.07, .18)); } fx('cab', .75); fx('snd', 'sting', .7); await wait(.36); fx('cab', .05); fx('inside', null); await wait(.5); fx('cab', 1); fx('hum', 1); } },
    anzeige: { w: 2, async run() { fx('glitch'); fx('snd', 'zap'); await wait(.9); } }, klopfen: { w: 2, async run() { fx('snd', 'knock', ri(2, 4)); fx('shake', 2); await wait(1.2); if (R() < .5) { fx('snd', 'slam', .8); fx('shake', 6); } } },
    gesicht: { w: 1, async run() { const id = anyForm(); await load('f_' + id); await wait(rf(.1, .6)); fx('face', id, .5, .6); await wait(.6); } }, kaefer: { w: 2, async run() { fx('bug'); } }, fluestern: { w: 2, async run() { fx('snd', 'whisper'); await wait(.6); } },
    vorbei: { w: 5, async run() { } }, ruck: { w: 2, async run() { fx('snd', 'scrape', .6, .3); fx('shake', 8); await wait(.3); fx('snd', 'slam', .5); } }
  };
  const AMB = {
    augen: { w: 3, run() { fx('eyes', rf(-.5, .5), rf(.5, 1.9)); } }, schatten: { w: 3, run() { fx('far', pick([-1, 1]), rf(1.5, 3)); } }, tropfen: { w: 2, run() { fx('snd', 'drip'); } }, schluchzen: { w: 1, run() { fx('snd', 'sob'); } }, spieluhr: { w: 1, run() { fx('snd', 'music'); } }, licht: { w: 2, run() { fx('blink', .5); fx('snd', 'zap'); } }, miau: { w: 1, run() { fx('snd', 'meow'); } },
    tuer: { w: 2, run() { if (D.halls[S.hall].doors === 0) return; S.doorways.push({ i: 2, q: D.halls[S.hall].left === 0 ? 1 : pick([-1, 1]), p: .4 }); fx('snd', 'creak'); } }
  };

  /* ---------- Ablauf ---------- */
  let used = [], hallBag = [], lastPry = 0; const nextHall = () => { if (!hallBag.length) hallBag = shuffle(D.halls.map((_, i) => i)); return hallBag.pop(); };
  function take(evil) { const pool = evil ? EVIL : HEADS; let f = pool.filter(i => !used.includes(i)); if (!f.length) { used = []; f = pool; } const sp = evil ? [] : f.filter(i => D.residents[i].human), id = sp.length && R() < .25 ? pick(sp) : pick(f); used.push(id); return id; }
  function plan(n) { used = []; const L = [...(n.first || [])]; let bag = []; while (L.length < n.stops - (n.last ? 1 : 0)) { if (!bag.length) { for (const k in n.deck) for (let i = 0; i < n.deck[k]; i++) bag.push(k); shuffle(bag); } L.push(bag.pop()); } if (n.last) L.push(n.last); return L.map(name => ({ name, hall: nextHall(), who: D.patterns[name].map(o => ({ ...o, id: ent(o.k) ? o.k : take(o.k != 'gut') })) })); }
  const need = s => ['h' + s.hall, ...s.who.flatMap(w => ent(w.id) ? ['c_' + w.id, 'f_' + w.id] : w.k == 'gut' ? ['c_' + w.id] : ['c_' + w.id, 'c_' + D.morph[w.id], 'f_' + D.morph[w.id]])];
  function setNight(i, endless) { NI = Math.min(i, D.nights.length - 1); N = { ...D.nights[NI] }; if (endless) N = { ...N, stops: 120, last: null, need: 0, endless: true, reveal: 5.6, rush: 2.7, shift: 3.5, twitch: .6, first: [] }; }

  async function startNight(i, endless) {
    const my = ++run, co = S.coop, lift = S.coop ? S.lift : save.lift; fresh(); S.coop = co; S.lift = lift; S.night = i; S.mode = 'load'; S.seals = co ? 1 : save.seals; Snd.init(); setNight(i, endless); hide(); const P = plan(N); S.total = P.reduce((a, s) => a + s.who.filter(w => w.k == 'gut').length, 0); S.need = N.endless ? 0 : Math.max(2, Math.ceil(S.total * N.need)); S.hall = P[0].hall; S.hallB = P[0].hall;
    if (!co && save.up.tasche) for (let k = 0; k < save.up.tasche; k++) S.inv.push(weigh(D.items) == 'siegel' ? 'lampe' : pick(['lampe', 'salz', 'uhr', 'spiegel']));
    show('load'); if (co) Net.send({ t: 'night', i, e: !!endless, need: S.need, lift, im: [...new Set(P.slice(0, 3).flatMap(need))] });
    try { await loadAll([...UIB, ...skinImgs(lift), ...P.slice(0, 3).flatMap(need)], p => $('#bar').style.transform = `scaleX(${p})`); } catch (e) { }
    if (my !== run) return; if (co) { const ok = await Promise.race([Net.ready(), new Promise(r => setTimeout(r, 15000))]); if (my !== run) return; } hide(); S.mode = 'ride'; Snd.dread(.35 + NI * .12); fx('card', N.endless ? 'ENDLOS' : 'NACHT ' + (i + 1), N.endless ? 'REKORD ' + save.endless : S.need + ' MÜSSEN RUNTER', 2);
    try { await play(P, my); } catch (e) { if (!(e instanceof Halt)) { console.error(e); if (my === run) menu(); } }
  }
  async function play(P, my) {
    let f = 50; S.num = 50; S.show = '50'; const at = new Set(shuffle([...Array(Math.max(0, Math.min(P.length, 60) - 3)).keys()].map(x => x + 2)).slice(0, N.minis)), order = shuffle(Object.keys(MINI).filter(k => (MINI[k].min || 0) <= NI)); let mi = 0; lastPry = -9; await wait(1.2);
    for (let i = 0; i < P.length; i++) {
      const s = P[i]; S.stopNo = i; const to = N.endless ? 49 - i % 48 : Math.max(2, 50 - Math.round((i + 1) * 48 / P.length)); const pre = P.slice(i, i + 3).flatMap(need); prune(pre); loadAll(pre).catch(() => { }); if (S.coop) Net.send({ t: 'pre', im: [...new Set(pre)] }); await Promise.race([loadAll(need(s)), wait(6)]);
      const m = (N.endless && i && i % 7 == 0) || at.has(i) ? order[mi++ % order.length] : null; await ride(N.endless && to > f ? 50 : f, to, s.hall, m, i); f = to; const r = await stop(s);
      if (r.dead) { if (S.seals > 0) { S.seals--; if (!S.coop) { save.seals = S.seals; store(); } await sealed(r.dead); } else return dead(r.dead); }
      if (N.endless) { S.done = i + 1; save.endless = Math.max(save.endless, S.done); store(); N.reveal = Math.max(4.1, N.reveal - .04); N.rush = Math.min(3.9, N.rush + .04); N.twitch = Math.max(.4, N.twitch - .006); }
    }
    await ride(f, 0, 11, null, 99); finish();
  }
  async function ride(a, b, hall, m, i) {
    S.mode = 'ride'; S.actors = []; S.doorways = []; S.eyes = S.far = null; S.hallB = hall; S.opening = false; S.cl = S.cr = false; S.gl = S.gr = 0; S.rp = .0001; fx('ride', 1); let ev = i && R() < N.scare ? weigh(EV) : null; S.mid = null; if (ev == 'vorbei' || (i && R() < .18)) { const id = anyForm(); await Promise.race([load('c_' + id), wait(.5)]); S.mid = { hall: S.hall == 3 ? 0 : S.hall, id }; if (ev == 'vorbei') ev = null; } const T = cl(1.9 + (a - b) * .1, 2.2, 3.1), t0 = clock; let p = 0, did = false;
    while (p < 1) { await wait(STEP); p = Math.min(1, p + STEP / T); S.rp = Math.max(.0001, p); const q = ease(p); S.num = a + (b - a) * q; const n = Math.round(S.num); S.show = n <= 0 ? 'EG' : String(n); if (!did && p > .42) { did = true; if (m) await stuck(m); else if (ev) await EV[ev].run(G); } }
    S.hall = hall; S.rp = 0; S.mid = null; S.num = b; S.cab = 1; fx('ride', 0);
  }
  FX.ride = v => { Snd.ride(v); if (!v) Snd.stopBump(); };
  async function stop(s) {
    S.hall = s.hall; S.t = -.5; S.doorways = []; S.salt = S.mirror = 0; S.torch = S.torchNext ? 1 : 0; S.torchNext = 0; S.actors = s.who.map(o => spawn(o, o.id)); S.cl = S.cr = false; S.opening = true; S.mode = 'stop'; fx('snd', 'ding'); fx('snd', 'doorOpen'); let amb = rf(1, 4), lurk = rf(7, 9), res = null, grace = 0; const t0 = clock;
    S.onStop = dt => {
      const gap = (S.gl + S.gr) / 2; S.closable = S.gl > .6 || S.gr > .6 ? true : S.closable && !(S.cl && S.cr); amb -= dt; if (amb < 0) { amb = rf(2.5, 6); AMB[weigh(AMB)].run(); }
      if (S.cl && S.cr && gap <= 0) { res = res || { closed: true }; return; }
      for (const a of S.actors) {
        if (a.gone || a.in || a.age < 0) continue; if (a.evil) { if (!a.warned && a.d < N.reveal && NI == 0 && S.night == 0 && save.night < 2) { a.warned = 1; S.hint = 3; } if (a.d < 1.5) { if (gap > .22) { grace += dt; if (!S.coop || grace > S.coop.rtt / 2000 + .03) { res = res || { dead: a }; return; } } a.d = 1.5; if (gap <= .22) a.d = 1.75; } }
        else if (a.d < 1.55) { if (gap > .3) { a.in = true; S.got++; fx('snd', 'board'); fx('see', a.id); earn('mensch', CX + rf(-20, 20), hy - 20); loot(a); } else a.d = Math.max(a.d, 1.75); }
      }
      if (S.actors.every(a => a.gone || a.in)) { lurk -= dt; if (lurk < 0) { lurk = 1e9; const id = pick(['nasse', 'katze', 'spinne', 'kriecher']); load('c_' + id); load('f_' + id); const e = spawn({ k: id, t: S.t, v: N.rush, d: 9 }, id); S.actors.push(e); fx('snd', 'sting', .6); } }
    };
    await until(() => res); S.onStop = null; S.closable = false; S.torch = S.mirror = S.salt = S.slow = S.radio = 0; if (S.oil > 0) S.oil--; if (res.dead) return res; S.mode = 'after'; S.opening = false; S.gl = S.gr = 0; await left(); return res;
  }
  const earn = (k, x, y, mul = 1) => { const n = Math.round(D.coins[k] * mul * (1 + .2 * (save.up.bonus || 0))); S.coins += n; fx('pop', '+' + n, x, y); };
  let pity = 0; function loot(a) { pity++; if (S.inv.length >= 3 && R() < .8) return; if (R() > (pity > 3 ? .8 : .28)) return; pity = 0; give(weigh(D.items)); } function give(it) { if (it == 'siegel') { if (S.seals >= 3) return; S.seals++; if (!S.coop) { save.seals = S.seals; store(); } fx('item', it, CX, hy); } else if (S.inv.length < 3) { S.inv.push(it); fx('item', it, CX, hy); } }
  async function left() {
    const E = S.actors.filter(a => a.evil && !a.gone && a.age >= 0).sort((a, b) => a.d - b.d), e = E[0], h = S.actors.find(a => !a.evil && !a.gone && !a.in && a.age >= 0); for (const q of E) { earn('abwehr', CX, hy - 30); fx('see', q.form || D.morph[q.id] || q.id, 'e'); } if (e && e.set == 'e' && e.d < 2.2) { fx('pop', 'KNAPP', CX, hy - 60, '#ff6a45'); earn('knapp', CX, hy - 44); }
    if (e && S.stopNo - lastPry > 3 && e.d < 3.4 && R() < .34) { lastPry = S.stopNo; await pry(e); } else if (e && e.d < 4.5 && R() < .45) { const f = e.form || D.morph[e.id]; e.form = f; e.set = 'e'; await wait(.18); while (e.d > 1.8) { e.d -= .22; e.fr = ri(0, 2); await wait(STEP); } fx('snd', 'slam', 1); fx('shake', 9); fx('prints', 1); fx('buzz', 60); await wait(.3); } else if (h && R() < .6) { h.still = true; h.d = cl(h.d, 1.9, 2.3); fx('snd', 'knock', 4); fx('shake', 2); await wait(.9); } else await wait(.15);
  }
  async function pry(a) { a.form = a.form || D.morph[a.id]; a.set = 'e'; a.mo = 0; a.via = 'flur'; while (a.d > 1.75) { a.d -= .2; a.fr = ri(0, 2); a.x *= .9; await wait(STEP); } a.still = true; fx('snd', 'slam', 1.1); fx('shake', 11); fx('buzz', 120); S.torch = 1; const n = ri(2, 3); for (let i = 0; i < n; i++) { fx('snd', 'scrape', .5, .35); const top = rf(12, 20) + i * 6; for (let k = 0; k < 18; k++) { S.pry = top * Math.sin(k / 17 * 1.57); await wait(STEP); } await wait(rf(.1, .3)); S.pry = 0; fx('snd', 'slam', .8); fx('shake', 9); await wait(rf(.08, .25)); } S.torch = 0; fx('prints', 3); await wait(.2); }
  async function sealed(a) { fx('flash', 1); fx('snd', 'slam', 1); fx('snd', 'good'); fx('puff', CX, hy, 1.6); a.gone = true; S.actors = S.actors.filter(q => !q.evil); S.mode = 'after'; S.cl = S.cr = true; fx('pop', 'SIEGEL', CX, hy, '#ff6a45'); await wait(.9); S.gl = S.gr = 0; }
  async function dead(a) { const id = a.form || D.morph[a.id] || a.id; S.mode = 'dead'; await Promise.race([load('f_' + id), wait(.5)]); fx('cab', 0); fx('hum', 0); await wait(.14); fx('cab', 1); fx('face', id, 1.25, 1); fx('see', id, 'e'); if (!S.coop) { save.seals = Math.max(save.seals, 1); store(); } await wait(1.3); over(false, id); }
  async function finish() { S.hall = 11; S.mode = 'after'; fx('snd', 'ding'); fx('snd', 'doorOpen'); S.opening = true; S.cl = S.cr = false; await wait(1); over(S.got >= S.need); }
  function over(won, id) {
    const c = { won, id: id || null, got: S.got, need: S.need, total: S.total, night: S.night, endless: !!N.endless, done: S.done || 0, coins: 0 }; let n = S.coins; if (won) { n += D.coins.nacht + Math.max(0, S.got - S.need) * D.coins.extra + (S.got == S.total ? D.coins.perfekt : 0); } else n = Math.round(n * .5); c.coins = n; if (S.coop) Net.send({ t: 'over', c }); result(c);
  }
  function result(c) {
    run++; S.mode = 'end'; S.onStop = null; Snd.ride(0); Snd.dread(.1); save.coins += c.coins; if (c.won && !c.endless) { save.night = Math.max(save.night, c.night + 1); if (c.got == c.total) save.seals = Math.min(3, save.seals + 1); } store(); Snd[c.won ? 'good' : 'bad'](); const last = c.night >= D.nights.length - 1;
    $('#eTitle').textContent = c.endless ? c.done + ' HALTE' : c.won ? 'GESCHAFFT' : c.id ? D.entities[c.id].name : 'ZU WENIGE'; $('#eFace').hidden = !c.id; if (c.id) { const x = $('#eFace').getContext('2d'), im = I('f_' + c.id); x.imageSmoothingEnabled = false; x.fillStyle = '#000'; x.fillRect(0, 0, 270, 270); if (im) x.drawImage(im, 0, 115, 270, 270, 0, 0, 270, 270); } $('#eGot').textContent = c.got + (c.need ? ' / ' + c.need : ''); $('#eGot').className = c.need && c.got >= c.need ? 'ok' : ''; $('#eCoin').textContent = '+' + c.coins;
    const b = $('#eGo'), guest = S.coop && !S.coop.host; b.hidden = guest; b.textContent = c.won && !c.endless ? (last ? 'MENÜ' : 'NACHT ' + (c.night + 2)) : 'NOCHMAL'; b.onclick = () => { Snd.click(); c.won && !c.endless ? (last ? menu() : startNight(c.night + 1)) : startNight(c.night, c.endless); }; show('end');
  }

  /* ---------- Minigames ---------- */
  const MINI = {};
  async function stuck(id) {
    fx('snd', 'stuck'); fx('ride', 0); fx('shake', 13); fx('buzz', [60, 40, 160]); fx('cab', .1); await wait(.4); fx('cab', .75); await wait(.5); if (S.coop) Net.send({ t: 'mini', id }); let ok = await runMini(id); if (S.coop) { const o = await Net.miniResult(ok); ok = ok || o; }
    if (ok) { fx('snd', 'good'); earn('mini', CX, hy); } else { const f = anyForm(); await Promise.race([load('f_' + f), wait(.4)]); fx('face', f, .7, .9); await wait(.75); if (S.got > 0) { S.got--; fx('pop', '-1', CX, hy - 30, '#ff6a45'); } } fx('cab', 1); fx('ride', 1);
  }
  function runMini(id) {
    const M = MINI[id], my = run; return new Promise((res, rej) => {
      if (!M) return res(true); let done = false; const end = v => { if (done) return; done = true; mini = null; S.pry = 0; S.peek = null; $('#pad').hidden = true; res(v); }; const c = { W: OW, H, OX, OY, OW, CX, opH, hy, py: OY + opH, R, ri, rf, pick, cl, shuffle, I, S, D, HEADS, EVIL, FORMS, load, handAt, level: NI, led, done: end }; const q = M.make(c); let life = 45;
      mini = { id, ev: q, end, tick(dt) { if (my !== run) { end(false); return; } life -= dt; if (life < 0) return end(false); q.tick(dt); }, draw(x) { x.save(); x.beginPath(); x.rect(OX, OY, OW, opH); x.clip(); x.fillStyle = 'rgba(3,4,4,.34)'; x.fillRect(OX, OY, OW, opH); q.draw(x); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(4,5,5,.85)'; x.fillRect(OX, OY, OW, 30); x.font = '700 15px "Chakra Petch", monospace'; x.fillStyle = led(); x.fillText(M.hint, CX, OY + 16); x.restore(); } }; $('#pad').hidden = false;
    });
  }

  /* ---------- Bedienung ---------- */
  function close() { Snd.init(); if (S.mode != 'stop' || S.paused) { Snd.click(); return; } const me = S.coop ? (S.coop.host ? 'cl' : 'cr') : 'both'; if (me == 'both') { if (S.cl || !S.closable) return Snd.click(); S.cl = S.cr = true; Snd.doorClose(); return; } const o = me == 'cl' ? 'cr' : 'cl'; if (!S.closable && !S[me]) return; if (S[me] && S[o]) return; S[me] = !S[me]; if (S[me]) Snd.doorClose(); else Snd.doorOpen(); Net.door(me, S[me]); }
  function item(i, from) {
    const it = S.inv[i]; if (!it || S.paused || S.mode == 'dead') return; if (!host()) { if (!from) { Net.send({ t: 'item', i }); Snd.click(); } return; } const live = S.mode == 'stop'; if (!live && it != 'lampe' && it != 'oel') return Snd.click(); S.inv.splice(i, 1); fx('snd', 'use');
    if (it == 'lampe') live ? S.torch = 1 : S.torchNext = 1; if (it == 'salz') S.salt = 1; if (it == 'uhr') S.slow = 5; if (it == 'spiegel') { S.mirror = 1; S.torch = S.torch; } if (it == 'oel') S.oil = 4; if (it == 'radio') { S.radio = 3; for (const a of S.actors) if (a.evil && !a.gone) a.back = 2.6; } fx('pop', D.items[it].name, CX, hy - 70, led());
  }
  const hit = (e, f) => { const b = $(e); let t = 0; b.addEventListener('pointerdown', x => { x.preventDefault(); t = Date.now(); f(); }); b.addEventListener('click', x => { if (Date.now() - t > 700) f(); }); }; hit('#bClose', () => { S.press = 1; setTimeout(() => S.press = 0, 130); close(); }); for (let i = 0; i < 3; i++) hit('#bI' + i, () => item(i));
  addEventListener('keydown', e => { if (e.repeat || !document.querySelector('.play')) return; if (e.code == 'Space') { e.preventDefault(); S.press = 1; close(); } if (['1', '2', '3'].includes(e.key)) item(+e.key - 1); if (e.key == 'Escape' || e.key == 'p') pause(); }); addEventListener('keyup', () => S.press = 0);
  const pad = $('#pad'), xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }; for (const [n, f] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) pad.addEventListener(n, e => { e.preventDefault(); if (n == 'pointerdown') try { pad.setPointerCapture(e.pointerId); } catch (x) { } if (mini && mini.ev[f] && !S.paused) mini.ev[f](...xy(e)); });
  for (const e of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(e, x => x.preventDefault());

  /* ---------- Bildschirme ---------- */
  function hide() { document.querySelectorAll('.screen').forEach(e => e.hidden = true); $('#stage').classList.add('play'); } function show(id) { hide(); $('#' + id).hidden = false; if (id != 'load') $('#stage').classList.remove('play'); coins(); } const coins = () => document.querySelectorAll('.coins:not(.fix)').forEach(e => e.textContent = save.coins);
  function pause() { if (S.coop || !['ride', 'stop', 'after'].includes(S.mode) || S.paused || !document.querySelector('.play')) return; S.paused = true; Snd.pause(true); show('pause'); } const resume = () => { Snd.pause(false); S.paused = false; last = performance.now(); };
  hit('#bPause', pause); $('#uGo').onclick = () => { resume(); hide(); }; $('#uMenu').onclick = () => { resume(); menu(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const syncBtns = () => { document.querySelectorAll('.snd').forEach(e => e.setAttribute('aria-pressed', !save.mute)); document.querySelectorAll('.calm').forEach(e => e.setAttribute('aria-pressed', !save.calm)); }; document.querySelectorAll('.snd').forEach(b => b.onclick = () => { Snd.init(); save.mute = !save.mute; Snd.mute(save.mute); store(); syncBtns(); }); document.querySelectorAll('.calm').forEach(b => b.onclick = () => { save.calm = !save.calm; store(); syncBtns(); });
  let sel = 0;
  async function menu() {
    run++; if (S.coop) Net.leave(); else Net.drop(); S.coop = null; fresh(); setNight(0); N.reveal = 4.6; Snd.ride(0); show('menu'); syncBtns(); const mx = D.nights.length; sel = Math.min(save.night, mx - 1); nights('#mNights', i => sel = i); $('#mGo').onclick = () => go(() => startNight(sel, sel == mx)); S.lift = save.lift; const my = run; loadAll([...UIB, ...skinImgs(save.lift), 'h0', 'c_spinne', 'c_langer', 'c_katze']).then(() => { if (my === run) menuLoop(my); });
  }
  function nights(q, f) { const l = $(q), mx = D.nights.length; l.innerHTML = ''; for (let i = 0; i <= mx; i++) { if (i == mx && save.night < mx) break; const b = document.createElement('button'); b.textContent = i == mx ? '∞' : i + 1; b.disabled = i > save.night; b.setAttribute('aria-pressed', i == sel); b.onclick = () => { Snd.init(); Snd.click(); sel = i; f(i); l.querySelectorAll('button').forEach((c, k) => c.setAttribute('aria-pressed', k == i)); }; l.append(b); } }
  async function go(f) { Snd.init(); Snd.mute(save.mute); Snd.click(); Snd.doorOpen(); $('#menu').hidden = true; const my = run; try { for (let k = 0; k < 26; k++) { S.gl = S.gr = k / 25; await wait(STEP); } Snd.sting(.5); } catch (e) { return; } f(); }
  async function menuLoop(my) { S.hall = 0; S.t = 99; try { for (; ;) { const id = pick(['spinne', 'langer', 'katze']); const a = spawn({ k: id }, id); a.t = 0; a.age = 0; a.still = true; a.d = rf(4.6, 7); S.actors = [a]; await wait(rf(1.5, 3)); S.blink = .4; await wait(.2); a.d = 2.6; await wait(rf(.8, 1.6)); if (Snd.live()) Snd.slam(.5); S.shake = 5; S.pry = 0; for (let k = 0; k < 14; k++) { S.pry = 9 * Math.sin(k / 13 * 3.14); await wait(STEP); } S.pry = 0; S.blink = .5; S.actors = []; await wait(rf(1, 2.5)); } } catch (e) { } }
  /* Werkstatt */
  async function shop() { show('shop'); const l = $('#sList'); l.innerHTML = ''; D.lifts.forEach((q, i) => { const own = save.own.includes(i), b = document.createElement('button'); b.className = 'lift' + (save.lift == i ? ' on' : ''); const c = mk(106, 190); b.append(c); load('d' + i).then(() => { const im = I('d' + i), x = c.getContext('2d'); if (im) { x.imageSmoothingEnabled = true; x.fillStyle = '#0b0d0c'; x.fillRect(0, 0, 106, 190); x.drawImage(im, 0, 0, 212, 540, 0, -18, 106, 270); } }); const t = document.createElement('span'); t.textContent = q.name; const p = document.createElement('b'); p.textContent = save.lift == i ? 'AKTIV' : own ? 'WÄHLEN' : q.cost; if (!own) p.className = save.coins >= q.cost ? 'cost' : 'cost no'; b.append(t, p); b.onclick = () => { Snd.init(); if (!own) { if (save.coins < q.cost) return Snd.bad(); save.coins -= q.cost; save.own.push(i); Snd.good(); } else Snd.click(); save.lift = i; S.lift = i; loadAll(skinImgs(i)); store(); const y = $('#shop').scrollTop; shop(); $('#shop').scrollTop = y; }; l.append(b); });
    const u = $('#sUp'); u.innerHTML = ''; const row = (im, n, inf, lv, mx, cost, buy) => { const b = document.createElement('button'); b.className = 'up'; const s = document.createElement('span'); s.innerHTML = '<b></b><i></i>'; s.children[0].textContent = n; s.children[1].textContent = inf; const d = document.createElement('em'); for (let i = 0; i < mx; i++) { const q = document.createElement('u'); if (i < lv) q.className = 'on'; d.append(q); } const p = document.createElement('b'); p.textContent = cost ?? 'MAX'; p.className = cost == null ? '' : save.coins >= cost ? 'cost' : 'cost no'; b.append(s, d, p); b.onclick = () => { Snd.init(); if (cost == null || save.coins < cost) return Snd.bad(); save.coins -= cost; buy(); store(); Snd.good(); const y = $('#shop').scrollTop; shop(); $('#shop').scrollTop = y; }; u.append(b); }; for (const k in D.upgrades) { const q = D.upgrades[k], v = save.up[k] || 0; row('', q.name, q.info, v, q.cost.length, q.cost[v], () => save.up[k] = v + 1); } row('', 'SIEGEL', 'Extraleben', save.seals, 3, save.seals < 3 ? 90 : null, () => save.seals++); }
  async function files() { show('files'); const l = $('#fList'); l.innerHTML = ''; const F2 = [...FORMS]; let n = 0; for (const id of F2) { const s = (save.seen[id] || {}).e; if (s) n++; const d = document.createElement('figure'), c = mk(150, 230), x = c.getContext('2d'); d.append(c); const t = document.createElement('figcaption'); t.textContent = s ? D.entities[id].name : '???'; d.append(t); l.append(d); load('c_' + id).then(() => { const im = I('c_' + id); if (!im) return; x.drawImage(im, FW, 0, FW, FH, 0, 0, 150, 230); if (!s) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#121412'; x.fillRect(0, 0, 150, 230); } }); } $('#fSum').textContent = n + '/' + F2.length; }
  $('#mShop').onclick = () => { Snd.init(); Snd.click(); shop(); }; $('#mFiles').onclick = () => { Snd.init(); Snd.click(); files(); }; $('#mDuo').onclick = () => { Snd.init(); Snd.click(); Net.open(); }; document.querySelectorAll('.back').forEach(b => b.onclick = () => { Snd.click(); menu(); }); $('#eMenu').onclick = () => { Snd.click(); menu(); };

  const G = window.NS = { S, D, MINI, EV, AMB, PAT, FX, fx, startNight, menu, result, wait, close, item, give, load, loadAll, UIB, skinImgs, hide, show, setNight, fresh, runMini, nights, go, save, store, tick, draw, step, cl, get sel() { return sel; }, set sel(v) { sel = v; }, get run() { return run; }, bump() { return ++run; }, get mini() { return mini; }, get N() { return N; }, get NI() { return NI; }, speed: 1, shuffle, take, plan, img: I };
  resize(); requestAnimationFrame(frame); addEventListener('error', e => console.warn('Fehler abgefangen', e.message)); addEventListener('load', () => { Snd.preset(save.mute); document.fonts && Promise.all(['900 60px "Big Shoulders Stencil"', '600 12px "Chakra Petch"'].map(f => document.fonts.load(f).catch(() => { }))); menu(); });
})();
