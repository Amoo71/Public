/* NACHTSCHACHT 1.4 - ENGINE
   Aufbau: Zustand S -> zeichnen. Der Ablauf (Naechte, Halte) laeuft nur beim Gastgeber,
   der Mitspieler bekommt Schnappschuesse und rechnet die Bewegung lokal weiter (siehe net.js). */
(() => {
  'use strict';
  const D = window.DATA, $ = s => document.querySelector(s), R = Math.random;
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1)), rf = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weigh = o => { const e = Object.entries(o).filter(([, v]) => (v.min || 0) <= NI); let s = e.reduce((a, [, v]) => a + v.w, 0) * R(); for (const [k, v] of e) if ((s -= v.w) < 0) return k; return e[0][0]; };
  // Bildquellen haben 1,5-fache Aufloesung (im.q). Gerechnet wird ueberall in logischen Pixeln
  const sharp = x => { const o = x.drawImage; x.drawImage = function (im, ...a) { const q = im.q || 1; if (q != 1) { if (a.length == 8) { a[0] *= q; a[1] *= q; a[2] *= q; a[3] *= q; } else if (a.length == 2) a.push(im.width / q, im.height / q); } return o.call(this, im, ...a); }; return x; };
  const Q = 1.5, cv = $('#c'), g = sharp(cv.getContext('2d', { alpha: false })), W = 300, OX = 0, OW = 250, OY = 0, SB = 24, PW = W - OW, PX = OW + 4.5, PP = PW - 5.5, MID = PX + PP / 2, CX = OW / 2, WX = [OW / 4, OW * .75], F = 262, EYE = 1.35, FW = 300, FH = 460;
  let H = 540, opH = 466, hy = 260, by = 330;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const big = () => { const c = mk(FW * Q, FH * Q); c.q = Q; const x = sharp(c.getContext('2d')); x.scale(Q, Q); return [c, x]; }, [tmp, tg] = big(), grain = mk(160, 160); { const q = grain.getContext('2d'), d = q.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = R() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 20; } q.putImageData(d, 0, 0); }
  let vig = null;

  /* ---------- Bilder: Pakete laden, entpacken, Altes wieder freigeben ---------- */
  const IMG = new Map(), PACK = {}, CH = new Set(Object.keys(D.residents).concat(Object.keys(D.entities)));
  const packOf = s => s[0] == 'k' && s[1] == '_' ? 'klein' : /^[cvk]_/.test(s) ? (D.entities[s.slice(2)] ? 'wesen' : 'figuren') : s[0] == 'f' && s[1] == '_' ? 'gesichter' : /^h\d/.test(s) ? 'flure' : /^[dplsu][1-9]/.test(s) ? 'aufzuege' : 'basis';
  const pack = n => PACK[n] || (PACK[n] = new Promise((ok, no) => { const go = t => { const e = document.createElement('script'); e.src = 'bilder-' + n + '.js?v=1.6.4'; e.onload = ok; e.onerror = () => { e.remove(); t ? setTimeout(() => go(t - 1), 700) : (PACK[n] = null, no(new Error(n))); }; document.head.append(e); }; go(3); }));
  function load(s) { let o = IMG.get(s); if (o) { o.u = clock; return o.p; } const im = new Image(); o = { im, ok: false, u: clock }; IMG.set(s, o); o.p = pack(packOf(s)).then(() => new Promise(r => { const d = (window.BILDER || {})[s]; if (!d) return r(o); im.onload = () => { im.q = (window.BREITE || {})[s] ? im.naturalWidth / window.BREITE[s] : 1; (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => { o.ok = true; r(o); }); }; im.onerror = () => r(o); im.src = d; })).catch(() => { IMG.delete(s); return o; }); return o.p; }
  const I = s => { const o = IMG.get(s); if (!o) { load(s); return null; } o.u = clock; return o.ok ? o.im : null; };
  const loadAll = (l, cb) => { l = [...new Set(l)]; let n = 0; return Promise.all(l.map(s => load(s).then(() => cb && cb(++n / l.length)))); };
  function prune(keep) { const k = new Set(keep), big = [...IMG].filter(([s, o]) => /^(c_|k_|f_|h\d)/.test(s) && !k.has(s) && o.ok).sort((a, b) => a[1].u - b[1].u); while (big.length > 14) { const [s, o] = big.shift(); o.im.src = ''; IMG.delete(s); } }
  const UIB = ['heads', 'u_m0', 'u_m1', 'hand', 'shaft', 'i_coin', ...Object.keys(D.items).map(i => 'i_' + i)], skinImgs = n => ['d' + n, 'p' + n, 'l' + n, 's' + n, ...['disp', 'count', 'slot', 'c0', 'c1', 'c2', 'dial', 'jamb'].map(k => 'u' + n + '_' + k)], U = k => I('u' + S.lift + '_' + k);

  /* ---------- Speicher ---------- */
  const save = { vol: 8, vib: true, minis: true, diff: 1, night: 0, coins: 0, seen: {}, seals: 1, calm: false, mute: false, tut: {}, ts: 0, endless: 0, lift: 0, own: [0], up: {}, v: 2 };
  let first = true; try { const o = JSON.parse(localStorage.getItem('nachtschacht2') || 'null') || (() => { const a = JSON.parse(localStorage.getItem('nachtschacht1') || 'null'); return a ? { night: a.night, calm: a.calm } : {}; })(); for (const k in save) if (typeof o[k] === typeof save[k]) save[k] = o[k]; first = !o.ts; if (!Array.isArray(save.own)) save.own = [0]; } catch (e) { }
  const store = () => { save.ts = Date.now(); if (window.Konto) Konto.push(); try { localStorage.setItem('nachtschacht2', JSON.stringify(save)); } catch (e) { } };
  const see = (id, k = 'n') => { const o = save.seen[id] = save.seen[id] || {}; if (!o[k]) { o[k] = 1; store(); } };

  /* ---------- Zustand ---------- */
  const S = window.S = {}; let run = 0, clock = 0, waits = [], N = null, NI = 0, mini = null, parts = [], pops = [], uid = 0;
  const fresh = () => Object.assign(S, { mode: 'menu', t: 0, actors: [], gl: 0, gr: 0, cl: false, cr: false, closable: false, show: '50', num: 50, hall: 0, hallB: 0, mid: null, rp: 0, light: 1, blink: 0, cab: 1, shake: 0, flash: 0, face: null, peek: null, pry: 0, prints: [], doorways: [], eyes: null, far: null, bug: null, inside: null, got: 0, need: 0, total: 0, inv: [], torch: 0, salt: 0, slow: 0, mirror: 0, oil: 0, radio: 0, coins: 0, card: null, stopNo: 0, paused: false, lift: save.lift, press: 0, onStop: null, seals: save.seals, hint: 0, coop: S.coop || null, glass: [0, 0], dmg: null, jam: 0, jamOk: false, red: 0, arm: null, wave: 0, drop: null, saved: [] });
  fresh();
  class Halt extends Error { } const wait = s => { const my = run; return new Promise((res, rej) => waits.push({ at: clock + s, res, rej, my })); };
  const until = f => { const my = run; return new Promise((res, rej) => waits.push({ f, res, rej, my })); };
  const buzz = p => { try { save.vib && navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
  const ent = id => D.entities[id], info = id => D.residents[id] || D.entities[id], host = () => !S.coop || S.coop.host;

  /* FX = alles Sicht- und Hoerbare, das beide Spieler gleichzeitig erleben sollen */
  const FX = {
    snd(n, ...a) { Snd[n](...a); }, shake(v) { S.shake = Math.max(S.shake, v); }, flash(v) { S.flash = v; }, buzz, blink(t) { S.blink = t; },
    peek(id, x, k, t) { load('f_' + id).then(() => { const p = S.peek = { id, x, k }; Snd.sting(.9); S.shake = 5; after(t, () => { if (S.peek === p) S.peek = null; }); }); },
    face(id, t = 1.2, v = 1) { const f = S.face = { id, k: 1.25, t0: clock }; Snd.scream(v); S.shake = 12; S.flash = .5; buzz([80, 30, 200]); after(t, () => { if (S.face === f) S.face = null; }); },
    prints(n) { for (let i = 0; i < n; i++) S.prints.push({ x: pick(WX) + rf(-16, 16), y: hy + rf(-110, 40), r: rf(-.5, .5), a: 1 }); },
    pop(t, x, y, c) { while (pops.some(p => !p.it && Math.abs(p.y - y) < 15 && p.a > .6)) y -= 17; pops.push({ t, x, y, c, a: 1.5 }); }, item(it, x, y) { pops.push({ it, x, y, a: .7, x0: x, y0: y }); Snd.item(); },
    puff(x, y, k) { for (let i = 0; i < 26; i++) parts.push({ x: x + rf(-22, 22) * k, y: y + rf(-90, 20) * k, vx: rf(-50, 50), vy: rf(-80, 20), r: rf(5, 17) * k, a: rf(.4, .8) }); },
    bug() { S.bug = { x: rf(20, 190), y: H + 6, r: -1.5 + rf(-.5, .5) }; }, glitch() { S.gltT = .9; }, eyes(x, z) { S.eyes = { x, z, a: 0 }; }, far(q, v) { S.far = { x: q * 1.05, v: -q * v }; },
    cab(v) { S.cab = v; }, hum(v) { Snd.hum(v); }, inside(id, x) { S.inside = id ? { id, x } : null; if (id) load('c_' + id); }, card(a, b, t = 2) { const c = S.card = { a, b, t0: clock }; after(t, () => { if (S.card === c) S.card = null; }); }, see
  };
  Object.assign(FX, {
    glass(h, s, n) { S.glass[h] = { s, n }; const w = win(h); if (!w) return; if (s > 1) for (let i = 0; i < 34; i++) shards.push({ x: w.x + rf(-w.w, w.w), y: rf(w.t, w.b), vx: rf(-110, 110), vy: rf(-130, 50), r: rf(0, 6), v: rf(-12, 12), s: rf(2, 8), a: rf(.8, 1.5) }); Snd[s > 1 ? 'glass' : 'crack'](); S.shake = s > 1 ? 12 : 7; buzz(s > 1 ? [60, 20, 120] : 50); },
    dent(h) { S.dmg = { h, n: 3 }; Snd.dent(); S.shake = 15; buzz([90, 30, 160]); for (let i = 0; i < 22; i++) spark(CX, hy + rf(-90, 120)); },
    arm(h) { S.arm = h === null ? null : { h, k: 0, t: 0 }; $('#pad').hidden = h === null; }, fix() { S.dmg = null; S.glass = [0, 0]; Snd.repair(); }, wave() { S.wave = 2.6; Snd.wave(); }, red(v) { S.red = v; if (v) Snd.alarm(); },
    drop(id) { load('c_' + id).then(() => { S.drop = { id, t: 0 }; after(.16, () => { Snd.sting(1); S.shake = 9; buzz(140); }); }); }
  });
  let shards = []; const spark = (x, y) => shards.push({ x, y, vx: rf(-140, 140), vy: rf(-170, 40), fire: 1, a: rf(.2, .6) });
  const later = []; const after = (t, f) => later.push({ at: clock + t, f });
  function fx(n, ...a) { FX[n](...a); if (S.coop && S.coop.host) Net.send({ t: 'fx', n, a }); }

  /* ---------- Layout ---------- */
  function resize() {
    const vw = innerWidth, vh = innerHeight, asp = vh / vw; H = asp < 1.3 ? 590 : Math.round(cl(W * asp, 480, 668)); opH = H - OY - SB; hy = Math.round(OY + opH * .492); by = Math.min(Math.round(H * .58), H - SB - PW * 4);
    cv.width = W * Q; cv.height = H * Q; const k = Math.min(vw / W, vh / H), st = $('#stage').style; st.width = Math.round(W * k) + 'px'; st.height = Math.round(H * k) + 'px'; st.setProperty('--u', k + 'px');
    const pos = (e, x, y, w, h) => { const q = $(e).style; q.left = x / W * 100 + '%'; q.top = y / H * 100 + '%'; q.width = w / W * 100 + '%'; q.height = h / H * 100 + '%'; };
    pos('#bClose', OW - 14, by - 26, PW + 14, PW + 24); for (let i = 0; i < 3; i++) pos('#bI' + i, OW - 6, by + PP + i * PP, PW + 6, PP); pos('#bPause', OW - 2, 0, PW + 2, 36);
    vig = mk(OW, opH); const q = vig.getContext('2d'), v = q.createRadialGradient(CX, hy - OY, 100, CX, hy - OY, opH * .62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.62)'); q.fillStyle = v; q.fillRect(0, 0, OW, opH);
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

  /* ---------- Schaeden: Scheiben und verzogene Tuer ---------- */
  // Fenster je Tuer: halbe Breite, Unterkante, Oberkante (bei 540 px Hoehe). 0 = kein Glas
  const WIN = [[30, 345, 95], [30, 325, 95], [36, 265, 115], 0, [34, 235, 145], [24, 345, 75], [32, 305, 105], [28, 315, 115], [26, 310, 100], [13, 360, 80]];
  const win = h => { const w = WIN[S.lift]; return w && { x: WX[h], w: w[0] * OW / 212, t: OY + w[2] / 540 * opH, b: OY + w[1] / 540 * opH }; }, rng = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
  function drawGlass(h, off) {
    const q = S.glass[h], w = win(h); if (!q || !w) return; const r = rng(q.n), H2 = w.b - w.t, W2 = w.w * 2, x0 = w.x - w.w, cx = w.x + (r() - .5) * w.w, cy = w.t + H2 * (.3 + r() * .35), n = 13;
    g.save(); g.translate(off, 0); g.beginPath(); g.rect(x0, w.t, W2, H2); g.clip();
    if (q.s < 2) {
      const P = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .35, l = []; for (let k = 1; k < 6; k++) l.push([cx + Math.cos(a + (r() - .5) * .25) * k * k * 9, cy + Math.sin(a + (r() - .5) * .25) * k * k * 11]); P.push(l); }
      g.fillStyle = 'rgba(190,205,200,.07)'; g.fillRect(x0, w.t, W2, H2); g.lineWidth = .9;
      for (const [c, o] of [['rgba(0,0,0,.6)', .9], ['rgba(215,228,222,.62)', 0]]) { g.strokeStyle = c; g.beginPath(); for (const l of P) { g.moveTo(cx + o, cy + o); for (const [x, y] of l) g.lineTo(x + o, y + o); } for (let k = 0; k < 3; k++) P.forEach((l, i) => { const m = P[(i + 1) % n]; if ((i + k) % 4) { g.moveTo(l[k][0] + o, l[k][1] + o); g.lineTo(m[k][0] + o, m[k][1] + o); } }); g.stroke(); }
    } else for (const [x, y, dx, dy, L] of [[x0, w.t, 1, 0, W2], [x0 + W2, w.t, 0, 1, H2], [x0 + W2, w.b, -1, 0, W2], [x0, w.b, 0, -1, H2]]) for (let d = 0; d < L;) {
      const s = 7 + r() * 15, t = 5 + r() * (dy ? w.w * .55 : 26), e = Math.min(L, d + s), ax = x + dx * d, ay = y + dy * d, bx = x + dx * e, b2 = y + dy * e, mx = (ax + bx) / 2 - dy * t, my = (ay + b2) / 2 + dx * t; d += s;
      g.fillStyle = 'rgba(150,172,168,.34)'; g.strokeStyle = 'rgba(225,236,230,.6)'; g.lineWidth = .8; g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, my); g.lineTo(bx, b2); g.fill(); g.stroke();
    }
    g.restore();
  }
  function drawDent(h, off) {
    const x = WX[h] + off + (h ? -16 : 16), y = hy + 62, m = h ? -1 : 1; g.save(); g.beginPath(); g.rect(h * CX + off, OY, CX, opH); g.clip();
    for (const [dx, dy, R1, a] of [[0, 0, 40, .62], [-20 * m, -76, 24, .5], [8 * m, 70, 27, .5]]) { const q = g.createRadialGradient(x + dx + 5, y + dy + 7, 2, x + dx, y + dy, R1); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(.72, `rgba(0,0,0,${a * .55})`); q.addColorStop(.86, 'rgba(225,230,215,.20)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + dx - R1, y + dy - R1, R1 * 2, R1 * 2); }
    g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - 30 + i * 9, y - 46 + i * 3); g.quadraticCurveTo(x - 20 + i * 11, y, x - 34 + i * 12, y + 44 - i * 4); g.stroke(); } g.restore();
  }

  /* ---------- Figuren ---------- */
  const PAT = {}, DZ = [[3.3, 4.2], [6.3, 7.2], [9.3, 10.2]];
  function spawn(o, id) {
    const e = ent(id), a = { u: ++uid, id, k: o.k, t: o.t || 0, x0: o.x || 0, x: o.x || 0, d: o.d || rf(10.5, 12.5), v: o.v || (e ? e.speed * .75 : rf(1.25, 1.5)), set: 'n', form: null, evil: o.k != 'gut', via: o.via || 'flur', halt: o.halt ? [...o.halt] : null, starr: o.starr, ph: R(), fr: 1, age: -1, a: 1, mo: 0, out: 1, pp: 0 };
    if (e) { a.form = id; a.set = 'e'; } else if (o.k == 'voll') { a.form = D.morph[id]; a.set = 'e'; a.v = ent(a.form).speed * .62; } else if (a.evil) a.set = 's';
    if (a.via == 'tuer') { const h = D.halls[S.hall]; if (h.doors === 0) a.via = 'flur'; else { a.dw = N.reveal < 5.5 ? pick([0, 1]) : 1; a.q = h.left === 0 ? 1 : pick([-1, 1]); if (S.doorways.some(w => w.i == a.dw && w.q == a.q)) a.q = h.left === 0 ? 1 : -a.q; S.doorways.push({ i: a.dw, q: a.q, p: 0, u: a.u }); a.d = (DZ[a.dw][0] + DZ[a.dw][1]) / 2; a.out = 0; a.x = a.q * 1.75; } }
    // Verhalten: manche stehen mit dem Ruecken zu uns oder gehen gerade weg und merken erst dann, dass der Aufzug da ist
    if (window.RUECK && !e && a.via == 'flur' && !a.halt && o.k != 'voll') { const q = R(); if (a.evil && o.k != 'subtil' && q < .16) { a.bh = 'rueck'; a.o = 2; a.v = 1.15; } else if (q < .42) { a.bh = 'ab'; a.o = 2; a.sd = pick([-1, 1]); a.wt = R() < .3 ? rf(1.9, 3.1) : rf(.5, 1.5); a.d = Math.min(a.d, rf(5.2, 8.6)); } else if (q < .60) { a.bh = 'weg'; a.o = 2; a.sd = pick([-1, 1]); a.wt = rf(.8, 1.7); a.d = Math.min(a.d, rf(4.2, 6.4)); a.v = 2; } else if (q < .76) a.lk = rf(4, 6.5); }
    return a;
  }
  const rate = a => S.slow > 0 ? .38 : 1;
  function begin(a) {
    a.o = 0; a.bh = null; a.tn = a.look = 0; for (const b of S.actors) if (!b.evil && !b.in && !b.gone && !b.pass && b.age >= 0 && b.out >= 1) { b.bh = null; b.tn = b.look = b.lk = 0; b.halt = null; b.still = false; if (b.d < a.d + .6 || !window.RUECK) { b.o = 0; b.v = Math.max(b.v, 2.9); } else b.flee = 1; b.panic || fx('snd', 'gasp'); b.panic = 1; } a.mo = N.twitch; a.moT = N.twitch; a.lunge = true; fx('snd', 'morph'); fx('blink', .4); fx('buzz', 70); fx('shake', 4); }
  /* Bewegung. Laeuft beim Gastgeber als Wahrheit und beim Mitspieler als Vorhersage */
  function step(a, dt, auth) {
    if (a.gone || S.t < a.t) return; if (a.age < 0) { a.age = 0; if (a.out < 1) Snd.creak(); } dt *= rate(a); a.age += dt; a.pp += ((a.near ? 1 : 0) - a.pp) * .1;
    if (a.in) { // ueber die Schwelle, an einem vorbei und nach hinten in die Kabine
      const p0 = a.bt || 0; a.bt = p0 + dt / (S.slow > 0 ? .38 : 1) / .95; const q = Math.min(1, a.bt); a.o = 0; a.still = false; a.d = 1.5 - 1.05 * q * (.55 + .45 * q); a.x = a.x + (a.bs * (.16 + .62 * q) - a.x) * Math.min(1, dt * 9); a.ph += dt * .95; a.fr = [0, 1, 2, 1][Math.floor(a.ph * 4) & 3]; for (const h of [.18, .62]) if (p0 < h && a.bt >= h) { Snd.step(.9, a.bs * .7); S.shake = Math.max(S.shake, 1.2); } if (a.bt >= 1) a.gone = true; return; }
    if (a.pass) { a.o = 1; a.x += a.sd * 1.25 * dt; walk(a, dt, 1.25); if (Math.abs(a.x) > 1.3) a.gone = true; return; }
    if (a.flee) { a.o = 2; a.still = false; a.d += 2.9 * dt; walk(a, dt, 2.9); if (a.d > 12.5) a.gone = true; return; }
    if (a.tn > 0) { a.tn -= dt; a.still = true; a.o = a.tn > .24 ? 2 : a.tn > 0 ? 1 : 0; if (a.tn <= 0) { a.o = 0; a.still = false; a.bh = null; a.v = Math.max(a.v, 1.65); } return; }
    if (a.look > 0) { a.look -= dt; a.still = true; a.o = a.look > .15 ? 1 : 0; if (a.look <= 0) { a.still = false; a.o = 0; } return; }
    if (a.bh == 'ab' || a.bh == 'weg') { a.wt -= dt; a.o = 2; if (a.bh == 'weg' && a.wt > .35) { a.still = false; a.d = Math.min(11, a.d + .95 * dt); walk(a, dt, .95); } else a.still = true; if (a.wt <= 0) { a.tn = .46; if (auth) fx('snd', 'step', .3, 0); } return; }
    if (a.bh == 'rueck') { a.o = 2; if (a.d < 2.4 && auth && !a.lunge) { a.bh = null; a.o = 0; begin(a); return; } }
    if (a.mo > 0) { const p = a.mo; a.mo = Math.max(0, a.mo - dt); if (p > a.moT * .5 && a.mo <= a.moT * .5) { a.form = D.morph[a.id] || a.form; a.set = 'e'; const s = F / Math.max(1.3, a.d) / 147; FX.puff(CX + a.x * F / a.d, hy + 40 * s, s); Snd.sting(.6); S.shake = 6; } if (a.mo <= 0) { a.v = N.rush; a.pop = .28; if (auth) fx('snd', 'growl', 1); } return; } a.pop = Math.max(0, (a.pop || 0) - dt);
    if (a.out < 1) { const w = S.doorways.find(w => w.u == a.u); if (w) { w.p = Math.min(1, w.p + dt * 2.4); if (w.p < .7) return; } a.out = Math.min(1, a.out + dt * .95); const s = a.out, e = s * s * (3 - 2 * s); a.x = a.q * 1.75 * (1 - e) + (a.x0 + a.q * .35) * e; walk(a, dt, 1.2); return; }
    if (a.back > 0) { a.back -= dt; a.d = Math.min(12, a.d + dt * 2.4); walk(a, dt, 2.4); return; }
    if (S.salt > 0 && a.evil && a.set == 'e' && !a.salted && a.d < 2.75) { a.salted = 2.4; if (auth) fx('snd', 'zap'); } if (a.salted > 0) { a.salted -= dt; a.shk = 1; if (a.salted <= 0) { a.salted = -1; a.shk = 0; } return; }
    if (a.halt && a.d <= a.halt[0]) { a.halt[1] -= dt; a.still = true; if (a.halt[1] <= 0) { a.halt = null; a.still = false; if (ent(a.id)) { a.v = N.rush; if (auth) fx('snd', 'sting', .5); } } return; }
    if (auth && !a.lunge) { if (a.k == 'frueh' && a.d < N.reveal - .5) begin(a); else if (a.k == 'wechsel' && a.d < N.shift) begin(a); else if (a.k == 'subtil' && a.d < 2.75) begin(a); else if (a.set == 'e' && a.d < 4.2) { a.lunge = true; a.v = Math.max(a.v, N.rush * .8); fx('snd', 'growl', .7); } if (a.mo > 0) return; }
    // Statue: bewegt sich nur, wenn das Licht ausfaellt
    if (a.starr) { if (!auth || S.blink <= 0) { a.still = true; if (auth) { a.sb = (a.sb ?? 1) - dt; if (a.sb <= 0) { a.sb = rf(.9, 1.9); fx('blink', .36); fx('snd', 'zap'); } } return; } a.still = false; a.fr = ri(0, 2); a.d -= 5.6 * dt; a.x -= a.x * .1; return; }
    if (auth && a.lk && a.d < a.lk) { a.lk = 0; a.look = window.RUECK ? rf(.55, 1.1) : 0; a.sd = pick([-1, 1]); return; }
    let v = a.v * (S.red ? 1.12 : 1); if (a.set == 'e' && !a.lunge && a.via != 'decke') v *= Math.sin(a.age * 5) > .2 ? 1.5 : .55;
    a.d -= v * dt; a.x += (a.x0 * (a.d < 2.6 ? .6 : 1) - a.x) * Math.min(1, dt * 1.6); walk(a, dt, v); const P = PAT[a.form || a.id]; if (P) P(a, dt);
  }
  function walk(a, dt, v) { const p0 = a.ph; a.ph += dt * v * .74; const q = Math.floor(a.ph * 4); if (q != Math.floor(p0 * 4)) { a.fr = [0, 1, 2, 1][q & 3]; if (!(q & 1)) { Snd.step(cl(1.6 / Math.max(1, a.d), .05, 1), cl(a.x / a.d * 2, -1, 1), a.form == 'nasse' || a.form == 'egel' || a.form == 'krake' ? 'nass' : a.form ? 'hand' : ''); if (a.form && a.d < 3.6) S.shake = Math.max(S.shake, 1.5); } } }
  const lum = a => a.in ? cl(1.05 - Math.max(0, .8 - a.d) * .9, 0, 1) : S.torch > 0 || S.mode == 'menu' ? 1 : cl((N.reveal + 1 - a.d) / 2, 0, 1) * (S.light < .4 ? .35 : 1);
  /* Verwandlung in drei Arten. 'reissen' = zerfetzt in Streifen, 'spalten' = platzt auf und etwas steigt heraus, 'sacken' = bricht zusammen und steht anders wieder auf */
  const STYLE = { kopf: 'spalten', maul: 'spalten', huf: 'spalten', katze: 'spalten', krake: 'spalten', schlange: 'sacken', egel: 'sacken', spinne: 'sacken', wurzel: 'sacken', vielhand: 'sacken' };
  const HASH = Array.from({ length: 128 }, (_, i) => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); });
  function drawMorph(a) {
    const f = D.morph[a.id], A = I('c_' + a.id), B = I('c_' + f); if (!A || !B) return false;
    const p = 1 - a.mo / a.moT, z = ent(f).z || 1, d = Math.max(.95, a.d), k = F / d / (195 / z), f1 = FH - 9.75, f2 = FH - 9.75 / z, st = STYLE[f] || 'reissen', bump = Math.sin(p * Math.PI), L = lum(a), fr = Math.floor(clock * 22) % 3, T = Math.floor(clock * 30), w1 = FW / z, n = 46, hh = FH / n;
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, FW, FH);
    const human = (y, y2, sx, ox) => { const s1 = f1 - (f2 - y) * z, a0 = Math.max(0, s1), b0 = Math.min(FH, s1 + hh * z); if (b0 - a0 > .5) tg.drawImage(A, fr * FW, FH + a0, FW, b0 - a0, 150 - w1 * sx / 2 + ox, y2, w1 * sx, hh + .6); }, form = (y, y2, sx, ox) => tg.drawImage(B, fr * FW, y, FW, hh, 150 - FW * sx / 2 + ox, y2, FW * sx, hh + .6);
    if (st == 'reissen') for (let i = 0; i < n; i++) { const y = i * hh, q = cl((p - (.18 + HASH[i] * .5)) / .2, 0, 1), jx = (HASH[(i * 7 + T * 13) & 127] - .5) * 46 * bump; if (q < .5) human(y, y, 1 + q * 1.5 * HASH[(i + T) & 127], jx); else form(y, y, .35 + .65 * (q * 2 - 1), jx * .7); }
    else if (st == 'sacken') { const up = p > .5, q = up ? (p - .5) * 2 : 1 - p * 2, sy = .2 + .8 * q * q; for (let i = 0; i < n; i++) { const y = i * hh, y2 = f2 - (f2 - y) * sy, ox = Math.sin(i * .5 + clock * 38) * (1 - q) * 14, sx = 1 + (1 - q) * .5; up ? form(y, y2, sx * (.5 + .5 * q), ox) : human(y, y2, sx, ox); } }
    else {
      const o = cl((p - .2) / .55, 0, 1), top = f1 / z, crack = i => (HASH[i * 5] - .5) * 16;
      if (p > .2) { const s2 = .25 + .75 * cl((p - .25) / .6, 0, 1); tg.drawImage(B, fr * FW, 0, FW, FH, 150 - FW * s2 / 2, f2 - f2 * s2, FW * s2, FH * s2); }
      if (o < 1) for (const m of [-1, 1]) { tg.save(); tg.globalAlpha = 1 - o * o; tg.translate(150 + m * o * 76 + rf(-3, 3) * bump, f2); tg.rotate(m * o * .55); tg.beginPath(); for (let i = 0; i <= 12; i++) tg.lineTo(crack(i), -f2 + i * f2 / 12); tg.lineTo(m * 200, 20); tg.lineTo(m * 200, -f2 - 20); tg.clip(); tg.drawImage(A, fr * FW, FH, FW, FH, -w1 / 2, -top, w1, FH / z); tg.restore(); }
      if (p < .35) { tg.globalAlpha = p / .35; tg.strokeStyle = '#3c0705'; tg.lineWidth = 2 + p * 14; tg.beginPath(); for (let i = 0; i <= 12; i++) tg.lineTo(150 + crack(i), f2 - top * .93 + i * top * .85 / 12); tg.stroke(); tg.globalAlpha = 1; }
    }
    tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = `rgba(3,4,4,${cl(1 - L + bump * .22 + (R() < .12 ? .5 : 0), 0, 1)})`; tg.fillRect(0, 0, FW, FH); tg.globalCompositeOperation = 'source-over';
    const x = CX + a.x * F / d + rf(-3, 3) * bump * k, y = hy + EYE * F / d; g.save(); g.imageSmoothingEnabled = true; g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(x, y - 1, (46 + bump * 40) * k, (7 + bump * 5) * k, 0, 0, 7); g.fill(); g.translate(x, y); g.rotate(rf(-.03, .03) * bump);
    if (bump > .2) { g.strokeStyle = '#060505'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const t = HASH[i * 3], an = -2.9 + i * .33, l = (70 + 90 * t) * bump * k, sy = -190 * k / z * (.8 + t * .5); g.lineWidth = (4.5 - 2 * t) * k; g.beginPath(); g.moveTo(0, sy); g.quadraticCurveTo(Math.cos(an) * l * .6, sy + Math.sin(an) * l * .5 - 14 * k, Math.cos(an + rf(-.1, .1)) * l, sy + Math.sin(an) * l * .7 + 26 * k); g.stroke(); } }
    g.scale(1 + bump * .1, 1 - bump * .1 + bump * .2); g.drawImage(tmp, -FW * k / 2, -f2 * k, FW * k, FH * k); g.restore(); return true;
  }
  function drawActor(a) {
    if (a.mo > 0 && S.t >= a.t && !a.gone && a.out >= 1 && a.via != 'decke' && drawMorph(a)) return;
    if (S.t < a.t || a.gone || a.age < 0) return; const f = a.form && a.set == 'e' ? a.form : null, nm = f || a.id, d = Math.max(a.in ? .42 : .95, a.d), z = info(nm).z || 1, im = (F / d / (195 / z) < .55 && I('k_' + nm)) || I('c_' + nm) || (f ? I('c_' + a.id) : null); if (!im) return;
    const sn = !f && a.set == 's', hu = !f && D.residents[a.id] && D.residents[a.id].human, o = f ? 0 : a.o || 0, row = f ? 0 : o ? (hu ? 1 : sn ? 3 : 2) * FH : sn ? FH : 0, L = lum(a), mo = a.mo > 0 ? 1 - a.mo / a.moT : 0; let fr = a.still || a.salted > 0 ? 1 : a.fr; if (o == 1) fr = 2; else if (o == 2) fr = a.still ? 0 : a.fr == 1 ? 0 : 1; if (mo && R() < .6) fr = ri(0, 2);
    tg.globalCompositeOperation = 'copy'; tg.drawImage(im, fr * FW, row, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; const near = cl((2.3 - a.d) * .22, 0, .2); let al = cl(1 - L * .97 + near * L, 0, 1); if (mo) al = cl(al + Math.sin(mo * Math.PI) * .75, 0, 1); tg.fillStyle = `rgba(3,5,5,${al})`; tg.fillRect(0, 0, FW, FH);
    const k = F / d / (195 / z); let sx = 1 + (a.pop || 0) * .7, sy = 1 + (a.pop || 0) * .5; if (mo) { const q = mo < .5 ? mo * 2 : 1 - (mo - .5) * 2; sx = 1 - .35 * q + rf(-.1, .1); sy = mo < .5 ? 1 + .3 * q : .6 + .5 * (mo - .5) * 2; }
    const w = FW * k * sx, h = FH * k * sy, foot = (FH - .05 * 195 / z) * k * sy; let x = CX + a.x * F / d, y = hy + EYE * F / d; const st = a.still ? Math.sin(a.age * 1.4) * .3 : Math.sin(a.ph * 6.283); let rot = st * .013, bob = a.still || a.mo > 0 ? 0 : -Math.abs(Math.cos(a.ph * 6.283)) * 2.3 * k; if (mo || a.shk) { x += rf(-6, 6) * k * 1.6; rot += rf(-.05, .05); }
    g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = cl(a.a, 0, 1);
    if (a.pass) { const e = 1.09 * F / d; g.beginPath(); g.rect(CX - e, OY, e * 2, opH); g.clip(); }
    if (a.out < 1) { const e = CX + a.q * 1.1 * F / DZ[a.dw][0]; g.beginPath(); g.rect(a.q > 0 ? 0 : e, OY - 60, a.q > 0 ? e : W - e, opH + 120); g.clip(); }
    if (a.via == 'decke') { g.translate(x, hy - 1.33 * F / d); g.scale(1, -1); g.rotate(rot); g.drawImage(tmp, -w / 2, -foot, w, h); g.restore(); return; }
    if (D.halls[S.hall].wet) { const q = g.globalAlpha; g.globalAlpha = .16 * q; g.save(); g.translate(x, y); g.scale(1, -.8); g.drawImage(tmp, -w / 2, -foot, w, h); g.restore(); g.globalAlpha = q; }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(x, y - 1, 46 * k, 7 * k, 0, 0, 7); g.fill(); g.translate(x, y + bob); g.rotate(rot); if (o == 1 && a.sd < 0) g.scale(-1, 1); if (o == 2 && fr == 1 && a.fr == 2) g.scale(-1, 1); if (a.tilt) g.rotate(a.tilt);
    if (S.mirror > 0 && a.evil) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 + .3 * Math.sin(clock * 9); tg.fillStyle = 'rgba(255,26,8,.95)'; const c2 = glow(); c2.globalCompositeOperation = 'copy'; c2.drawImage(tmp, 0, 0); c2.globalCompositeOperation = 'source-atop'; c2.fillStyle = '#e01a08'; c2.fillRect(0, 0, FW, FH); g.drawImage(gcC(), -w / 2 - 3, -foot - 3, w + 6, h + 6); g.restore(); }
    g.drawImage(tmp, -w / 2, -foot, w, h); g.restore();
  }
  let gc = null; const gcC = () => gc.canvas; const glow = () => gc || (gc = big()[1]);

  /* ---------- Zeichnen ---------- */
  const X = (x, d) => CX + x * F / d, Y = (z, d) => hy + (EYE - z) * F / d;
  const drawHall = (i, off) => { const im = I('h' + i); if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, 138 - CX, 0, OW, 640, OX, Math.round(hy - 320 + off), OW, 640); } else { g.fillStyle = '#050606'; g.fillRect(OX, OY + off, OW, opH); } };
  function drawDoorways() { for (const w of S.doorways) { if (w.p <= 0) continue; const [a, b] = DZ[w.i], x = w.q * 1.095, e = a + (b - a) * (1 - w.p); g.fillStyle = '#020303'; g.beginPath(); g.moveTo(X(x, e), Y(0, e)); g.lineTo(X(x, e), Y(2.05, e)); g.lineTo(X(x, b), Y(2.05, b)); g.lineTo(X(x, b), Y(0, b)); g.fill(); g.fillStyle = 'rgba(70,74,68,.5)'; g.fillRect(X(x, e) - .5, Y(2.05, e), 1, Y(0, e) - Y(2.05, e)); } }
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, LEN = () => opH * 4;
  function silhouette(id, off) { const im = I('c_' + id); if (!im) return; const k = .74; tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW, ent(id) ? 0 : FH, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(2,3,3,.62)'; tg.fillRect(0, 0, FW, FH); g.imageSmoothingEnabled = true; g.drawImage(tmp, CX - FW * k / 2, hy + 175 + off - FH * k, FW * k, FH * k); }
  /* Die Fahrt: ein durchgehendes Band. Oben der alte Flur, dann Schacht, unten der neue. */
  function drawRide() {
    const L = LEN(), y = ease(cl(S.rp, 0, 1)) * L, sh = I('shaft'); g.fillStyle = '#060706'; g.fillRect(OX, OY, OW, opH); if (y < opH) { drawHall(S.hall, -y); g.save(); g.beginPath(); g.rect(OX, OY, OW, opH - y); g.clip(); g.translate(0, -y); drawDoorways(); for (const a of S.actors.slice().sort((a, b) => b.d - a.d)) if (!a.in) drawActor(a); g.restore(); } if (L - y < opH) drawHall(S.hallB, L - y);
    const a = Math.max(0, opH - y), b = Math.min(opH, L - y); if (b > a) { g.save(); g.beginPath(); g.rect(OX, OY + a, OW, b - a); g.clip(); if (sh) { const th = 400 * OW / 212; for (let q = -(y % th); q < opH; q += th) g.drawImage(sh, 0, 0, 212, 400, OX, Math.round(OY + q), OW, th + .5); } const v = Math.sin(cl(S.rp, 0, 1) * Math.PI); g.fillStyle = `rgba(4,5,5,${.28 + .3 * v})`; g.fillRect(OX, OY, OW, opH); const ly = (y * 1.0) % 640; g.fillStyle = 'rgba(255,214,150,.10)'; g.fillRect(OX, OY + 640 - ly - 60, OW, 46); g.restore(); }
    if (S.mid) { const m = L * .5 - y; if (Math.abs(m) < opH) { g.save(); g.beginPath(); g.rect(OX, OY + m, OW, opH); g.clip(); drawHall(S.mid.hall, m); silhouette(S.mid.id, m); g.restore(); } }
    g.fillStyle = '#0c0d0c'; for (const e of [opH - y, L - y - 14]) g.fillRect(OX, OY + e, OW, 14);
  }
  function drawDoors() {
    const im = I('d' + S.lift) || I('d0'); if (!im) return; const e = p => p * p * (3 - 2 * p), HW = CX; let l = e(S.gl) * (HW + 3), r = e(S.gr) * (HW + 3), j = 0; if (S.pry > 0) { l = Math.max(l, S.pry * rf(.9, 1.1)); r = Math.max(r, S.pry * rf(.9, 1.1)); j = S.pry > 1 ? rf(-1.2, 1.2) : 0; }
    g.imageSmoothingEnabled = false;
    for (const h of [0, 1]) { if ((h ? S.gr : S.gl) >= 1) continue; const off = Math.round((h ? r : -l) + j), bad = S.dmg && S.dmg.h === h; g.save(); if (bad) { g.translate(h * OW, OY); g.rotate((h ? -1 : 1) * (.017 + (S.jam > 0 ? rf(0, .008) : 0))); g.translate(-h * OW, -OY + 2); } g.fillStyle = 'rgba(150,180,175,.035)'; g.fillRect(h * HW + off, OY, HW, opH); g.drawImage(im, h * 106, 0, 106, 540, h * HW + off, OY, HW, opH); drawGlass(h, off); if (bad) drawDent(h, off); g.restore(); }
    if (S.gl < .02 && S.gr < .02 && !mini && S.saved.length && WIN[S.lift]) reflect();
    if (S.gl < .98) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(HW - l + j, OY, 3, opH); } if (S.gr < .98) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(HW + r + j - 2, OY, 3, opH); }
    const h = I('hand'); if (h) for (const q of S.prints) { g.save(); g.globalAlpha = .25 * q.a; g.translate(q.x + (q.x < CX ? -l : r), q.y); g.rotate(q.r); g.globalCompositeOperation = 'screen'; g.drawImage(h, 30, 8, 64, 92, -18, -25, 36, 50); g.restore(); }
    if (S.pry > 4) for (const [q, yy] of [[-1, -62], [1, -10], [-1, 44], [1, -112]]) handAt(g, CX + q * (q < 0 ? l : r) + j, hy + yy + rf(-1, 1), q, 1);
    if (S.coop) { g.fillStyle = 'rgba(0,0,0,.0)'; const me = S.coop.host ? -1 : 1; const p = me < 0 ? S.cl : S.cr; g.globalAlpha = p ? 0 : .5 + .3 * Math.sin(clock * 4); g.fillStyle = led(); g.fillRect(me < 0 ? 0 : OW - 2, OY, 2, opH); g.globalAlpha = 1; }
  }
  /* Im Fensterglas spiegeln sich die, die hinter einem stehen */
  function reflect() {
    const L = S.saved.slice(-4); g.save(); g.beginPath(); for (const h of [0, 1]) { const w = win(h); if (!(S.glass[h] && S.glass[h].s > 1)) g.rect(w.x - w.w, w.t, w.w * 2, w.b - w.t); } g.clip(); g.imageSmoothingEnabled = true;
    L.forEach((id, i) => { const im = I('c_' + id); if (!im) return; const n = L.length - i, x = [WX[0] - 12, WX[1] + 14, WX[0] + 26, WX[1] - 28][i], k = .82 - n * .05, odd = S.odd === id; tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW, 0, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(6,10,10,.35)'; tg.fillRect(0, 0, FW, FH); g.globalAlpha = .26; g.drawImage(tmp, x - FW * k / 2, hy + 205 - FH * k + Math.sin(clock * 1.1 + i * 2) * .8, FW * k, FH * k); if (odd) { const y = hy + 205 - FH * k + FH * k * (1 - (1.60 * 195 + 9.75) / FH); g.globalAlpha = .8; g.fillStyle = '#fff3d0'; g.fillRect(x - 5, y, 2, 2); g.fillRect(x + 3, y, 2, 2); } }); g.restore();
  }
  function handAt(x, ex, y, m, reach = 1) { const h = I('hand'); if (!h) return; x.save(); x.translate(ex, y); x.rotate(m * Math.PI / 2); x.imageSmoothingEnabled = false; const L = 50 * reach; x.drawImage(h, 36, 8, 54, 62 * reach, -25, -L, 50, L + 2); x.restore(); }
  /* Siebensegment */
  const SEG = { 0: 119, 1: 36, 2: 93, 3: 109, 4: 46, 5: 107, 6: 123, 7: 37, 8: 127, 9: 111, '-': 8, E: 91, G: 115, H: 62, ' ': 0, L: 82, P: 31, F: 27 }; const led = () => D.lifts[S.lift].led;
  function seg(ch, x, y, w, h, c) { const b = SEG[ch] ?? 0, t = Math.max(1.6, w * .17), m = h / 2; const S_ = [[x + t * .6, y, w - t * 1.2, t], [x, y + t * .5, t, m - t], [x + w - t, y + t * .5, t, m - t], [x + t * .6, y + m - t / 2, w - t * 1.2, t], [x, y + m + t * .5, t, m - t], [x + w - t, y + m + t * .5, t, m - t], [x + t * .6, y + h - t, w - t * 1.2, t]]; S_.forEach((r, i) => { g.globalAlpha = b >> i & 1 ? 1 : .09; g.fillStyle = c; g.fillRect(...r); }); g.globalAlpha = 1; }
  function drawPanel() {
    const n = S.lift, p = I('p' + n) || I('p0'), l = I('l' + n) || I('l0'), s = I('s' + n) || I('s0'), c = led(), mid = MID; g.imageSmoothingEnabled = true; if (s) g.drawImage(s, 0, 0, 212, 40, 0, H - SB, OW, SB); if (p) g.drawImage(p, 0, 0, 58, 540, OW, 0, PW, H);
    const jb = U('jamb'); if (jb) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(5, OY, 3, opH); g.fillRect(OW - 8, OY, 3, opH); g.drawImage(jb, 0, 0, 20, 540, 0, OY, 5, opH); g.save(); g.translate(OW, 0); g.scale(-1, 1); g.drawImage(jb, 0, 0, 20, 540, 0, OY, 5, opH); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(OW - 1, 0, 2.5, H); g.fillRect(0, H - SB - 1, OW, 2);
    const ds = U('disp'), px = PX, pw = PP; if (ds) g.drawImage(ds, 0, 0, 50, 40, px, 32, pw, pw * .8); const t = (S.gltT > 0 ? pick(['-1', '13', 'HE', 'LP', '00']) : S.show).padStart(2, ' '); g.save(); g.shadowColor = c; g.shadowBlur = 7; seg(t[0], mid - 11.8, 39, 10.8, 21, c); seg(t[1], mid + 1.6, 39, 10.8, 21, c); g.restore();
    const ct = U('count'); if (ct) g.drawImage(ct, 0, 0, 50, 24, px, 32 + pw * .8, pw, pw * .48); const ok = S.need && S.got >= S.need; if (S.need) { g.font = '700 11px "Chakra Petch", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ok ? '#74e08a' : '#e9dfc2'; g.fillText(S.got + '/' + S.need, mid + 5, 32 + pw * 1.04); g.beginPath(); g.arc(mid - 12.5, 29.2 + pw * 1.04, 1.9, 0, 7); g.fill(); g.fillRect(mid - 14.5, 32 + pw * 1.04, 4, 4); }
    for (let i = 0; i < 3; i++) { const im = I(i < S.seals ? 'i_siegel' : 'u_m0'); if (im) { if (i < S.seals) g.drawImage(im, 4, 4, 40, 40, px + 1 + i * 14.3, 35 + pw * 1.28, 13, 13); else g.drawImage(im, px + 1 + i * 14.3, 35 + pw * 1.28, 13, 13); } }
    const on = S.closable, mine = S.coop ? (S.coop.host ? S.cl : S.cr) : S.cl, bs = pw, b = U(S.press || mine ? 'c2' : on ? 'c1' : 'c0'); if (b) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(mid, by + bs / 2 + 1.5, bs / 2 + 1, 0, 7); g.fill(); g.drawImage(b, 0, 0, 58, 58, mid - bs / 2, by, bs, bs); if (!on && !mine) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(mid, by + bs / 2, bs / 2 - 1, 0, 7); g.fill(); } if (S.hint > 0 && on && !mine) { g.strokeStyle = `rgba(255,70,30,${.5 + .5 * Math.sin(clock * 16)})`; g.lineWidth = 2.5; g.beginPath(); g.arc(mid, by + bs / 2, bs / 2 + 1 + Math.sin(clock * 16) * 1.5, 0, 7); g.stroke(); } }
    const sl = U('slot'); for (let i = 0; i < 3; i++) { const y = by + PP + i * PP; if (sl) g.drawImage(sl, 0, 0, 42, 42, px, y, pw, PP); const it = S.inv[i], im = it && I('i_' + it); if (im) g.drawImage(im, 0, 0, 48, 48, mid - 15, y + 7 + Math.sin(clock * 2 + i) * .5, 30, 30); }
    const act = [['torch', 'lampe'], ['mirror', 'spiegel'], ['salt', 'salz'], ['slow', 'uhr'], ['oil', 'oel'], ['radio', 'radio']].filter(([k]) => S[k] > 0); act.forEach(([k, i], q) => { const im = I('i_' + i); if (im) g.drawImage(im, 0, 0, 48, 48, 4 + q * 18, 5, 16, 16); });
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(mid, 17, 9, 0, 7); g.fill(); g.fillStyle = '#d8ceb0'; if (!S.coop) { g.fillRect(mid - 4, 12.5, 2.7, 9); g.fillRect(mid + 1.3, 12.5, 2.7, 9); } else { g.font = '600 9px "Chakra Petch", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = S.coop.rtt < 90 ? '#74e08a' : '#ffb13d'; g.fillText(Math.round(S.coop.rtt || 0), mid, 17.5); }
  }
  function drawMenu() {
    const k = 1.42; g.save(); g.translate(W * .70 - CX * k, H * .44 - hy * k); g.scale(k, k); drawHall(0, 0); const z = g.createRadialGradient(CX, hy + 6, 2, CX, hy + 6, 50); z.addColorStop(0, 'rgba(140,150,140,.20)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(0, hy - 56, OW, 124); for (const a of S.actors) drawActor(a); if (S.light < 1) { g.fillStyle = `rgba(1,2,2,${(1 - S.light) * .97})`; g.fillRect(-60, -60, OW + 120, H + 120); } g.restore();
    if (S.eyes) { g.fillStyle = `rgba(255,246,214,${S.eyes.a})`; for (const e of [-7, 7]) { g.beginPath(); g.ellipse(W * .70 + e, H * .36 + Math.sin(clock) * 1.5, 2.6, clock % 4.1 < .12 ? .3 : 1.9, 0, 0, 7); g.fill(); } }
    let q = g.createLinearGradient(0, 0, W * .86, 0); q.addColorStop(0, 'rgba(3,4,4,.95)'); q.addColorStop(.42, 'rgba(3,4,4,.62)'); q.addColorStop(1, 'rgba(3,4,4,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); q = g.createLinearGradient(0, H * .55, 0, H); q.addColorStop(0, 'rgba(3,4,4,0)'); q.addColorStop(1, 'rgba(3,4,4,.85)'); g.fillStyle = q; g.fillRect(0, H * .55, W, H * .45);
  }
  function noise() { g.setTransform(Q, 0, 0, Q, 0, 0); g.globalAlpha = .45; g.imageSmoothingEnabled = false; const ox = R() * 160 | 0, oy = R() * 160 | 0; for (let y = -oy; y < H; y += 160) for (let x = -ox; x < W; x += 160) g.drawImage(grain, x, y); g.globalAlpha = 1; }
  function draw() {
    g.setTransform(Q, 0, 0, Q, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#050606'; g.fillRect(0, 0, W, H); if (S.mode == 'end') return; const sh = S.shake * (save.calm ? .5 : 1); if (sh > .1) g.translate(rf(-sh, sh), rf(-sh, sh)); const riding = S.rp > 0;
    if (S.mode == 'menu') { drawMenu(); noise(); return; }
    g.save(); g.beginPath(); g.rect(OX, OY, OW, opH); g.clip();
    if (riding) drawRide(); else {
      drawHall(S.hall, 0); const z = g.createRadialGradient(CX, hy + 6, 2, CX, hy + 6, 56); z.addColorStop(0, 'rgba(140,150,140,.24)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(0, hy - 56, OW, 124); drawDoorways();
      if (S.far) { const x = X(S.far.x, 9), h = 1.8 * F / 9; g.fillStyle = '#010202'; g.fillRect(x - 5, Y(1.5, 9), 10, h * .8); g.beginPath(); g.arc(x, Y(1.62, 9), 4, 0, 7); g.fill(); } if (S.eyes) { g.fillStyle = `rgba(225,225,190,${S.eyes.a})`; for (const e of [-.05, .05]) g.fillRect(X(S.eyes.x + e, 13), Y(S.eyes.z, 13), 1.4, 1.4); }
      if (S.light < 1) { g.fillStyle = `rgba(1,2,2,${(1 - S.light) * .88})`; g.fillRect(0, OY, OW, opH); } if (S.torch > 0) { const q = g.createRadialGradient(CX, hy + 20, 8, CX, hy + 20, 210); q.addColorStop(0, 'rgba(255,238,190,.34)'); q.addColorStop(.6, 'rgba(255,230,170,.10)'); q.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = q; g.fillRect(0, OY, OW, opH); }
      if (S.red) { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${200 + 50 * Math.sin(clock * 5) | 0},36,24)`; g.fillRect(0, OY, OW, opH); g.globalCompositeOperation = 'source-over'; }
      if (S.salt > 0) { const y = hy + EYE * F / 2.7; g.fillStyle = 'rgba(232,230,220,.85)'; for (let i = 0; i < 90; i++) { const q = (i * 73 % OW); g.fillRect(q, y + (i * 31 % 7) - 3, 1 + i % 2, 1); } }
      const A = S.actors.slice().sort((a, b) => b.d - a.d); for (const a of A) if (!a.in) drawActor(a);
    }
    if (!riding && S.wave > 0) { const p = S.wave > .5 ? cl((2.6 - S.wave) / 1.7, 0, 1) : S.wave * 2, r2 = 8 + Math.pow(Math.floor(p * 5) / 5, 2) * 330, q = g.createRadialGradient(CX, hy, r2 * .8, CX, hy, r2 * 1.08); q.addColorStop(0, 'rgba(1,2,2,.94)'); q.addColorStop(1, 'rgba(1,2,2,0)'); g.fillStyle = q; g.fillRect(0, OY, OW, opH); }
    if (S.peek) { const im = I('f_' + S.peek.id); if (im) { const w = 270 * S.peek.k, h = 480 * S.peek.k; g.imageSmoothingEnabled = true; g.drawImage(im, S.peek.x - w / 2 + rf(-1, 1), hy - 30 - h * .5, w, h); } }
    for (const p of parts) { g.fillStyle = `rgba(4,4,4,${p.a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
    drawDoors(); 
    if (S.arm) { // Arm kommt aus dem dunklen Loch, das Ende verschwindet im Schwarz
      const w = win(S.arm.h), im = I('hand'); if (w && im) { const q = S.arm.k, k = .55 + q * 1.35, bx = w.x, yb = w.t + (w.b - w.t) * .66, an = (S.arm.h ? -.30 : .30) + Math.sin(S.arm.t * 7) * .08; tg.globalCompositeOperation = 'copy'; tg.drawImage(im, 20, 4, 84, 146, 0, 0, 84, 146); tg.globalCompositeOperation = 'source-atop'; let z = tg.createLinearGradient(0, 70, 0, 140); z.addColorStop(0, 'rgba(4,4,4,0)'); z.addColorStop(1, 'rgba(4,4,4,1)'); tg.fillStyle = z; tg.fillRect(0, 0, 84, 146);
        g.save(); z = g.createRadialGradient(bx, yb, 4, bx, yb, 46); z.addColorStop(0, 'rgba(2,2,2,.97)'); z.addColorStop(.6, 'rgba(2,2,2,.8)'); z.addColorStop(1, 'rgba(2,2,2,0)'); g.fillStyle = z; g.fillRect(bx - 50, yb - 50, 100, 100); g.translate(bx + rf(-1.2, 1.2), yb + 14 + Math.sin(S.arm.t * 9) * 4); g.rotate(an); g.imageSmoothingEnabled = false; g.shadowColor = '#000'; g.shadowBlur = 14; g.drawImage(tmp, 0, 0, 84, 146, -42 * k, -146 * k, 84 * k, 146 * k); g.shadowBlur = 0; g.restore(); g.save(); g.beginPath(); g.rect(0, yb, OW, H); g.clip(); z = g.createRadialGradient(bx, yb + 4, 6, bx, yb + 4, 34); z.addColorStop(0, 'rgba(2,2,2,1)'); z.addColorStop(1, 'rgba(2,2,2,0)'); g.fillStyle = z; g.beginPath(); g.rect(w.x - w.w, w.t, w.w * 2, w.b - w.t); g.clip(); g.fillRect(bx - 40, yb - 20, 80, 80); g.restore(); } }
    if (S.drop) { const im = I('c_' + S.drop.id), t = S.drop.t, q = t < .14 ? t / .14 : t > .7 ? cl(1 - (t - .7) / .2, 0, 1) : 1; if (im) { tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW * (Math.floor(t * 14) % 3), 0, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(3,4,4,.28)'; tg.fillRect(0, 0, FW, FH); g.save(); g.translate(CX + rf(-2, 2), OY - 400 + 190 * q); g.scale(1, -1); g.rotate(Math.sin(t * 20) * .03); g.imageSmoothingEnabled = false; g.drawImage(tmp, -195, -598, 390, 598); g.restore(); } }
    for (const p of shards) { g.save(); g.translate(p.x, p.y); if (p.fire) { g.fillStyle = `rgba(255,${160 + 80 * p.a | 0},90,${cl(p.a * 3, 0, 1)})`; g.fillRect(0, 0, 2, 2); } else { g.rotate(p.r); g.fillStyle = `rgba(200,222,216,${cl(p.a, 0, .8)})`; g.beginPath(); g.moveTo(-p.s, 0); g.lineTo(p.s * .6, -p.s * .7); g.lineTo(p.s * .3, p.s * .8); g.fill(); } g.restore(); }
 if (vig) g.drawImage(vig, OX, OY); g.restore(); const inn = S.actors.filter(a => a.in && !a.gone).sort((a, b) => b.d - a.d); for (const a of inn) if (a.d > .95) { g.save(); g.beginPath(); g.rect(0, 0, OW, H); g.clip(); drawActor(a); g.restore(); } drawPanel(); for (const a of inn) if (a.d <= .95) drawActor(a);
    if (S.inside) { const id = S.inside.id, im = I('c_' + id); if (im) { tg.globalCompositeOperation = 'copy'; tg.drawImage(im, FW, 0, FW, FH, 0, 0, FW, FH); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(2,3,3,.78)'; tg.fillRect(0, 0, FW, FH); g.imageSmoothingEnabled = false; g.drawImage(tmp, S.inside.x - 240, hy - 230, 480, 736); } }
    if (S.cab < 1) { g.fillStyle = `rgba(0,0,0,${(1 - S.cab) * .93})`; g.fillRect(-20, -20, W + 40, H + 40); }
    if (S.bug) { const b = S.bug; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = '#050403'; g.beginPath(); g.ellipse(0, 0, 4, 2.3, 0, 0, 7); g.fill(); g.strokeStyle = '#050403'; g.lineWidth = .7; for (let i = -1; i < 2; i++) { const q = Math.sin(clock * 40 + i) * 1.3; g.beginPath(); g.moveTo(i * 2, -5 - q); g.lineTo(i * 1.5, 0); g.lineTo(i * 2, 5 - q); g.stroke(); } g.restore(); }
    if (mini) mini.draw(g);
    for (const p of pops) { const im = p.it ? I('i_' + p.it) : null; g.globalAlpha = cl(p.a * 2, 0, 1); if (p.it) { const q = cl(1 - p.a / .7, 0, 1), e = q * q * (3 - 2 * q), sl = Math.max(0, S.inv.length - 1); if (im) g.drawImage(im, 0, 0, 48, 48, p.x0 + (OW + 28 - p.x0) * e - 20, p.y0 + (by + PP * 1.5 + sl * PP - p.y0) * e - 20 - Math.sin(q * 3.14) * 40, 40, 40); } else { g.font = '700 15px "Chakra Petch", monospace'; g.textAlign = 'center'; g.fillStyle = '#000'; g.fillText(p.t, p.x + 1, p.y + 1); g.fillStyle = p.c || '#ffd27a'; g.fillText(p.t, p.x, p.y); } g.globalAlpha = 1; }
    if (S.card) { const q = clock - S.card.t0, a = cl(Math.min(q * 4, (2 - q) * 4), 0, 1); g.globalAlpha = a; g.fillStyle = 'rgba(4,4,4,.82)'; g.fillRect(0, hy - 62, OW, 110); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ce2614'; g.font = '900 54px "Big Shoulders Stencil", Impact, sans-serif'; g.fillText(S.card.a, CX, hy - 24); g.fillStyle = '#e9dfc2'; g.font = '600 15px "Chakra Petch", monospace'; g.fillText(S.card.b, CX, hy + 24); g.globalAlpha = 1; }
    if (S.face) { const f = S.face, im = I('f_' + f.id), q = clock - f.t0, k = 1.25 + q * .55, e = 7 * (save.calm ? .3 : 1); g.fillStyle = '#000'; g.fillRect(-20, -20, W + 40, H + 40); if (im) { const w = W * k, h = w * 480 / 270, x = W / 2 - w / 2 + rf(-e, e), y = H * .5 - h * .52 + rf(-e, e); g.imageSmoothingEnabled = false; g.drawImage(im, x, y, w, h); if (R() < .3) { g.globalCompositeOperation = 'screen'; g.globalAlpha = .5; g.drawImage(im, x + rf(-9, 9), y, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } } }
    noise(); if (S.flash > 0) { g.fillStyle = `rgba(230,225,200,${S.flash * (save.calm ? .2 : .7)})`; g.fillRect(0, 0, W, H); }
  }

  /* ---------- Takt: feste Schritte, damit es auf jedem Geraet gleich laeuft ---------- */
  let last = 0, acc = 0, heartT = 0, flick = 3; const STEP = 1 / 60;
  function frame(ts) { requestAnimationFrame(frame); let dt = (ts - last) / 1000 || 0; last = ts; if (S.paused) return; if (dt > .25) dt = .05; acc += dt * (G.speed ?? 1); let n = 0; try { while (acc >= STEP && n++ < 12) { acc -= STEP; tick(STEP); } if (n > 12) acc = 0; draw(); } catch (e) { console.error(e); acc = 0; } }
  function tick(dt) {
    clock += dt; for (let i = later.length - 1; i >= 0; i--) if (clock >= later[i].at) later.splice(i, 1)[0].f(); for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w.my !== run) { waits.splice(i, 1); w.rej(new Halt()); } else if (w.f ? w.f() : clock >= w.at) { waits.splice(i, 1); w.res(); } }
    S.shake = Math.max(0, S.shake - dt * 15); S.flash = Math.max(0, S.flash - dt * 4); S.gltT = Math.max(0, (S.gltT || 0) - dt); S.hint = Math.max(0, S.hint - dt); for (const p of S.prints) p.a -= dt * .06; S.prints = S.prints.filter(p => p.a > 0).slice(-8); for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 1.1; p.r += dt * 14; } parts = parts.filter(p => p.a > 0); for (const p of pops) { p.a -= dt; if (!p.it) p.y -= dt * 22; } pops = pops.filter(p => p.a > 0);
    for (const p of shards) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.a -= dt; if (p.v) p.r += p.v * dt; } shards = shards.filter(p => p.a > 0 && p.y < H); S.wave = Math.max(0, S.wave - dt); if (S.arm) { S.arm.t += dt; S.arm.k = Math.min(1, S.arm.k + dt * 5); } if (S.drop && (S.drop.t += dt) > .95) S.drop = null;
    if (S.bug) { const b = S.bug; b.r += rf(-5, 5) * dt; b.x += Math.cos(b.r) * 44 * dt; b.y += Math.sin(b.r) * 44 * dt; if (b.x < -9 || b.x > W + 9 || b.y < -9 || b.y > H + 9) S.bug = null; } if (S.eyes) { S.eyes.a = cl(S.eyes.a + (S.torch > 0 ? -4 : .5) * dt, 0, .8); } if (S.far) { S.far.x += S.far.v * dt; if (Math.abs(S.far.x) > 1.1) S.far = null; }
    if (S.blink > 0) { S.blink -= dt; S.light = S.blink <= 0 ? 1 : R() < .45 ? .2 : .9; }
    if (S.mode == 'after' || S.mode == 'ride') { // draussen geht es weiter, auch wenn die Tuer schon zu ist
      const vis = S.mode == 'after' || ease(cl(S.rp, 0, 1)) * LEN() < opH; if (vis) S.t += dt; for (const a of S.actors) { if (a.gone) continue; if (a.in) { step(a, dt, false); continue; } if (!vis || a === S.busy) continue; step(a, dt, host()); if (a.d < 1.72) { a.d = 1.72; if (a.evil && !a.hit && S.mode == 'ride') { a.hit = 1; Snd.slam(.8); S.shake = Math.max(S.shake, 6); } } }
    }
    if (S.mode == 'stop') {
      S.t += dt; for (const k of ['slow', 'radio']) S[k] = Math.max(0, S[k] - dt); for (const a of S.actors) step(a, dt, host()); if (host()) { if (S.onStop) S.onStop(dt); flick -= dt; if (flick < 0) { flick = rf(3, 8); if (!save.calm && R() < .5) { fx('blink', rf(.08, .28)); fx('snd', 'zap'); } } }
      const n = S.actors.filter(a => a.age >= 0 && !a.gone && !a.in && !a.pass).reduce((m, a) => Math.min(m, a.d), 99); heartT -= dt; if (n < 4.5 && heartT < 0) { heartT = cl(n / 4, .42, 1); Snd.heart(.3 + (4.5 - n) * .09); }
    }
    // Tuerhaelften: reagieren sofort lokal
    const sp = dt / ((N ? N.door : .3) * (1 - .12 * ((S.coop ? 0 : save.up.motor) || 0)) * (S.oil > 0 ? .6 : 1)); if (S.mode == 'stop' || S.mode == 'after') {
      const mv = (c, q, h) => { if (!c) return S.opening ? Math.min(1, q + dt / .5) : q; if (S.dmg && S.dmg.h === h && !S.jamOk && q <= .48 && S.mode == 'stop') { if (!(S.jam > 0)) { S.jam = .46; Snd.jam(); S.shake = 5; for (let i = 0; i < 12; i++) spark(CX + (h ? 50 : -50), OY + 6); } S.jam -= dt; if (S.jam > 0) return q; S.jam = 0; S.jamOk = true; } return Math.max(0, q - sp); };
      S.gl = mv(S.cl, S.gl, 0); S.gr = mv(S.cr, S.gr, 1); for (const k of ['gl', 'gr']) if (S[k] === 0 && S['_' + k] > 0) Snd.doorHit(); S._gl = S.gl; S._gr = S.gr; }
    if (mini) mini.tick(dt); if (S.coop) Net.tick(dt);
  }

  /* ---------- Ereignisse waehrend der Fahrt. Erweitern: EV.name = {w, min, run} ---------- */
  const HEADS = Object.keys(D.residents), EVIL = HEADS.filter(i => !D.residents[i].human), FORMS = [...new Set(Object.values(D.morph))].concat(['kriecher', 'langer', 'nasse', 'vieler']), anyForm = () => pick(FORMS);
  const EV = {
    fenster: { w: 3, async run() { const id = anyForm(); await load('f_' + id); fx('peek', id, pick(WX), .5, .45); await wait(.5); } },
    dunkel: { w: 3, async run() { fx('snd', 'zap'); fx('cab', .04); fx('hum', 0); await wait(.9); fx('snd', 'breath', 1, pick([-.8, .8])); await wait(1.8); fx('cab', 1); fx('hum', 1); fx('snd', 'zap'); fx('prints', 4); } },
    mitfahrer: { w: 2, min: 1, async run() { const id = anyForm(); await load('c_' + id); fx('snd', 'zap'); fx('cab', .05); fx('hum', 0); await wait(1.2); fx('inside', id, pick([36, 250])); for (let i = 0; i < 5; i++) { fx('cab', i % 2 ? .1 : .6); await wait(rf(.07, .18)); } fx('cab', .75); fx('snd', 'sting', .7); await wait(.36); fx('cab', .05); fx('inside', null); await wait(.5); fx('cab', 1); fx('hum', 1); } },
    anzeige: { w: 2, async run() { fx('glitch'); fx('snd', 'zap'); await wait(.9); } }, klopfen: { w: 2, async run() { fx('snd', 'knock', ri(2, 4)); fx('shake', 2); await wait(1.2); if (R() < .5) { fx('snd', 'slam', .8); fx('shake', 6); } } },
    gesicht: { w: 1, async run() { const id = anyForm(); await load('f_' + id); await wait(rf(.1, .6)); fx('face', id, .5, .6); await wait(.6); } }, kaefer: { w: 2, async run() { fx('bug'); } }, fluestern: { w: 2, async run() { fx('snd', 'whisper'); await wait(.6); } },
    luke: { w: 3, min: 1, async run() { const id = anyForm(); await load('c_' + id); fx('snd', 'thud'); fx('shake', 3); await wait(.7); fx('snd', 'creak'); await wait(.6); fx('drop', id); await wait(1.1); } },
    schlag: { w: 2, min: 1, async run() { const h = ri(0, 1); if (!WIN[S.lift] || S.glass[h]) return; fx('glass', h, 1, ri(1, 99999)); await wait(.5); } }, lachen: { w: 2, async run() { fx('snd', 'laugh'); await wait(1); } },
    vorbei: { w: 5, async run() { } }, ruck: { w: 2, async run() { fx('snd', 'scrape', .6, .3); fx('shake', 8); await wait(.3); fx('snd', 'slam', .5); } }
  };
  const AMB = {
    augen: { w: 3, run() { fx('eyes', rf(-.5, .5), rf(.5, 1.9)); } }, schatten: { w: 3, run() { fx('far', pick([-1, 1]), rf(1.5, 3)); } }, tropfen: { w: 2, run() { fx('snd', 'drip'); } }, schluchzen: { w: 1, run() { fx('snd', 'sob'); } }, spieluhr: { w: 1, run() { fx('snd', 'music'); } }, licht: { w: 2, run() { fx('blink', .5); fx('snd', 'zap'); } }, miau: { w: 1, run() { fx('snd', 'meow'); } },
    quer: { w: 3, run() { if (!window.RUECK || D.halls[S.hall].doors === 0 || S.actors.some(a => a.pass)) return; const sd = pick([-1, 1]), a = spawn({ k: 'gut', t: 0 }, pick(HEADS)); Object.assign(a, { pass: 1, sd, o: 1, d: rf(5.8, 8), x: -sd * 1.3, x0: 0, bh: null, via: 'flur', age: 0, lk: 0 }); load('c_' + a.id).then(() => S.mode == 'stop' && S.actors.push(a)); } },
    welle: { w: 2, min: 1, run() { fx('wave'); } }, lachen: { w: 1, run() { fx('snd', 'laugh'); } },
    tuer: { w: 2, run() { if (D.halls[S.hall].doors === 0) return; S.doorways.push({ i: 2, q: D.halls[S.hall].left === 0 ? 1 : pick([-1, 1]), p: .4 }); fx('snd', 'creak'); } }
  };

  /* ---------- Ablauf ---------- */
  let used = [], hallBag = [], lastPry = 0; const nextHall = () => { if (!hallBag.length) hallBag = shuffle(D.halls.map((_, i) => i)); return hallBag.pop(); };
  function take(evil) { const pool = evil ? EVIL : HEADS; let f = pool.filter(i => !used.includes(i)); if (!f.length) { used = []; f = pool; } const sp = evil ? [] : f.filter(i => D.residents[i].human), id = pick(f); used.push(id); return id; }
  function plan(n) { used = []; const L = [...(n.first || [])]; let bag = []; while (L.length < n.stops - (n.last ? 1 : 0)) { if (!bag.length) { for (const k in n.deck) for (let i = 0; i < n.deck[k]; i++) bag.push(k); shuffle(bag); } L.push(bag.pop()); } if (n.last) L.push(n.last); return L.map(name => ({ name, hall: nextHall(), red: NI > 0 && R() < .09 ? 1 : 0, who: (() => { let p = null; return D.patterns[name].map(o => ({ ...o, id: p = o.same ? p : ent(o.k) ? o.k : take(o.k != 'gut') })); })() })); }
  const need = s => ['h' + s.hall, ...need1(s).flatMap(n => /^c_/.test(n) ? [n, 'k_' + n.slice(2)] : [n])], need1 = s => [...s.who.flatMap(w => ent(w.id) ? ['c_' + w.id, 'f_' + w.id] : w.k == 'gut' ? ['c_' + w.id] : ['c_' + w.id, 'c_' + D.morph[w.id], 'f_' + D.morph[w.id]])];
  function setNight(i, endless) { NI = Math.min(i, D.nights.length - 1); N = { ...D.nights[NI] }; N.twitch *= [1.3, 1, .88][save.diff]; N.rush *= [.88, 1, 1.08][save.diff]; N.door *= [.9, 1, 1.05][save.diff]; if (endless) N = { ...N, stops: 120, last: null, need: 0, endless: true, reveal: 5.6, rush: 2.7, shift: 3.5, twitch: .6, first: [] }; }

  const minisOn = () => save.minis && !(S.coop && S.coop.minis === false);
  async function startNight(i, endless) {
    const my = ++run, co = S.coop, lift = S.coop ? S.lift : save.lift; fresh(); S.coop = co; S.lift = lift; S.night = i; S.mode = 'load'; S.seals = co ? 1 : save.seals; Snd.init(); setNight(i, endless); hide(); const P = plan(N); S.total = P.reduce((a, s) => a + s.who.filter(w => w.k == 'gut').length, 0); S.need = N.endless ? 0 : Math.max(2, Math.ceil(S.total * N.need)); S.hall = P[0].hall; S.hallB = P[0].hall;
    if (!co && save.up.tasche) for (let k = 0; k < save.up.tasche; k++) S.inv.push(weigh(D.items) == 'siegel' ? 'lampe' : pick(['lampe', 'salz', 'uhr', 'spiegel']));
    show('load'); if (co) Net.send({ t: 'night', i, e: !!endless, need: S.need, lift, im: [...new Set(P.slice(0, 3).flatMap(need))] });
    try { await loadAll([...UIB, ...skinImgs(lift), ...P.slice(0, 3).flatMap(need)], p => $('#bar').style.transform = `scaleX(${p})`); } catch (e) { }
    if (my !== run) return; if (co) { const ok = await Promise.race([Net.ready(), new Promise(r => setTimeout(r, 15000))]); if (my !== run) return; } hide(); S.mode = 'ride'; Snd.dread(.35 + NI * .12); fx('card', N.endless ? 'ENDLOS' : 'NACHT ' + (i + 1), N.endless ? 'REKORD ' + save.endless : S.need + ' MÜSSEN RUNTER', 2);
    try { await play(P, my); } catch (e) { if (!(e instanceof Halt)) { console.error(e); if (my === run) menu(); } }
  }
  async function play(P, my) {
    let f = 50; S.num = 50; S.show = '50'; const at = new Set(shuffle([...Array(Math.max(0, Math.min(P.length, 60) - 3)).keys()].map(x => x + 2)).slice(0, minisOn() ? N.minis : 0)), order = shuffle(Object.keys(MINI).filter(k => (MINI[k].min || 0) <= NI)); let mi = 0; lastPry = -9; await wait(1.2);
    for (let i = 0; i < P.length; i++) {
      const s = P[i]; S.stopNo = i; const to = N.endless ? 49 - i % 48 : Math.max(2, 50 - Math.round((i + 1) * 48 / P.length)); const pre = P.slice(i, i + 3).flatMap(need); prune(pre); loadAll(pre).catch(() => { }); if (S.coop) Net.send({ t: 'pre', im: [...new Set(pre)] }); await Promise.race([loadAll(need(s)), wait(6)]);
      const m = (N.endless && minisOn() && i && i % 7 == 0) || at.has(i) ? order[mi++ % order.length] : null; await ride(N.endless && to > f ? 50 : f, to, s.hall, m, i); f = to; const r = await stop(s);
      if (r.dead) { if (S.seals > 0) { S.seals--; if (!S.coop) { save.seals = S.seals; store(); } await sealed(r.dead); } else return dead(r.dead); }
      if (N.endless) { S.done = i + 1; save.endless = Math.max(save.endless, S.done); store(); N.reveal = Math.max(4.1, N.reveal - .04); N.rush = Math.min(3.9, N.rush + .04); N.twitch = Math.max(.4, N.twitch - .006); }
    }
    await ride(f, 0, 11, null, 99); finish();
  }
  async function ride(a, b, hall, m, i) {
    S.mode = 'ride'; S.busy = null; S.actors = S.actors.filter(a => !a.gone); for (const a of S.actors) if (a.evil) { a.still = false; if (a.set != 'e' && a.mo <= 0 && a.out >= 1 && a.d < 7 && R() < .55) begin(a); } S.eyes = S.far = null; S.hallB = hall; S.opening = false; S.cl = S.cr = false; S.gl = S.gr = 0; S.rp = .0001; fx('ride', 1); let ev = i && R() < N.scare ? weigh(EV) : null; S.mid = null; if (ev == 'vorbei' || (i && R() < .18)) { const id = anyForm(); await Promise.race([load('c_' + id), wait(.5)]); S.mid = { hall: S.hall == 3 ? 0 : S.hall, id }; if (ev == 'vorbei') ev = null; } const T = cl(1.9 + (a - b) * .1, 2.2, 3.1), t0 = clock; let p = 0, did = false;
    while (p < 1) { await wait(STEP); p = Math.min(1, p + STEP / T); S.rp = Math.max(.0001, p); const q = ease(p); S.num = a + (b - a) * q; const n = Math.round(S.num); S.show = n <= 0 ? 'EG' : String(n); if (!did && p > .42) { did = true; if (m) await stuck(m); else if (ev) await EV[ev].run(G); } }
    S.hall = hall; S.rp = 0; S.mid = null; S.actors = []; S.doorways = []; S.num = b; S.cab = 1; fx('ride', 0);
  }
  FX.ride = v => { Snd.ride(v); if (!v) Snd.stopBump(); };
  async function stop(s) {
    S.hall = s.hall; S.t = -.5; S.doorways = []; S.salt = S.mirror = 0; S.torch = S.torchNext ? 1 : 0; S.torchNext = 0; S.actors = s.who.map(o => spawn(o, o.id)); S.cl = S.cr = false; S.jam = 0; S.jamOk = false; if (s.red || S.red) fx('red', s.red || 0); S.opening = true; S.mode = 'stop'; fx('snd', 'ding'); fx('snd', 'doorOpen'); let amb = rf(1, 4), lurk = rf(7, 9), res = null, grace = 0; const t0 = clock;
    S.onStop = dt => {
      const gap = (S.gl + S.gr) / 2; S.closable = S.gl > .6 || S.gr > .6 ? true : S.closable && !(S.cl && S.cr); amb -= dt; if (amb < 0) { amb = rf(2.5, 6); AMB[weigh(AMB)].run(); }
      if (S.cl && S.cr && gap <= 0) { res = res || { closed: true }; return; }
      for (const a of S.actors) {
        if (a.gone || a.in || a.age < 0 || a.pass) continue; if (a.evil) { if (!a.warned && a.d < N.reveal && NI == 0 && S.night == 0 && save.night < 2) { a.warned = 1; S.hint = 3; } if (a.d < 1.5) { if (gap > .22) { grace += dt; if (!S.coop || grace > S.coop.rtt / 2000 + .03) { res = res || { dead: a }; return; } } a.d = 1.5; if (gap <= .22) a.d = 1.75; } }
        else if (a.d < 1.55) { if (gap > .3) { a.in = true; a.bt = 0; a.bs = Math.abs(a.x) > .08 ? Math.sign(a.x) : S.got % 2 ? 1 : -1; S.got++; if (R() < .12) S.odd = a.id; S.saved.push(a.id); fx('snd', 'board'); fx('see', a.id); earn('mensch', CX + rf(-20, 20), hy - 20); loot(a); } else a.d = Math.max(a.d, 1.75); }
      }
      if (S.actors.every(a => a.gone || a.in || a.pass)) { lurk -= dt; if (lurk < 0) { lurk = 1e9; const id = pick(['nasse', 'katze', 'spinne', 'kriecher']); load('c_' + id); load('f_' + id); const e = spawn({ k: id, t: S.t, v: N.rush, d: 9 }, id); S.actors.push(e); fx('snd', 'sting', .6); } }
    };
    await until(() => res); S.onStop = null; S.closable = false; S.torch = S.mirror = S.salt = S.slow = S.radio = 0; if (S.oil > 0) S.oil--; if (S.dmg && !res.dead && --S.dmg.n <= 0) { S.dmg = null; fx('snd', 'repair'); } if (res.dead) return res; S.mode = 'after'; S.opening = false; S.gl = S.gr = 0; await left(); return res;
  }
  const earn = (k, x, y, mul = 1) => { const n = Math.round(D.coins[k] * mul * (S.red ? 2 : 1) * [.8, 1, 1.3][save.diff] * (1 + .2 * (save.up.bonus || 0))); S.coins += n; };
  let pity = 0; function loot(a) { pity++; if (S.inv.length >= 3 && R() < .8) return; if (R() > (pity > 8 ? .5 : .11)) return; pity = 0; give(weigh(D.items)); } function give(it) { if (it == 'siegel') { if (S.seals >= 3) return; S.seals++; if (!S.coop) { save.seals = S.seals; store(); } fx('item', it, CX, hy); } else if (S.inv.length < 3) { S.inv.push(it); fx('item', it, CX, hy); } }
  async function left() { S.busy = null;
    const E = S.actors.filter(a => a.evil && !a.gone && a.age >= 0).sort((a, b) => a.d - b.d), e = E[0], h = S.actors.find(a => !a.evil && !a.gone && !a.in && !a.pass && a.age >= 0); S.busy = e || null; for (const q of E) { earn('abwehr', CX, hy - 30); fx('see', q.form || D.morph[q.id] || q.id, 'e'); } if (e && e.set == 'e' && e.d < 2.2) { fx('pop', 'KNAPP', CX, hy - 60, '#ff6a45'); earn('knapp', CX, hy - 44); }
    if (e && S.stopNo - lastPry > 2 && e.d < 3.5 && R() < .42) { lastPry = S.stopNo; const gl = WIN[S.lift] ? 4 : 0, de = S.dmg ? 0 : 3, q = R() * (3 + gl + de); await (q < 3 ? pry(e) : q < 3 + gl ? smash(e) : dent(e)); } else if (e && e.d < 4.5 && R() < .45) { const f = e.form || D.morph[e.id]; e.form = f; e.set = 'e'; await wait(.18); while (e.d > 1.8) { e.d -= .22; e.fr = ri(0, 2); await wait(STEP); } fx('snd', 'slam', 1); fx('shake', 9); fx('prints', 1); fx('buzz', 60); await wait(.3); } else if (h && R() < .6) { h.bh = null; h.o = 0; h.halt = [99, 99]; h.still = true; h.d = cl(h.d, 1.9, 2.3); fx('snd', 'knock', 4); fx('shake', 2); await wait(.9); } else await wait(.15);
  }
  async function pry(a) { a.form = a.form || D.morph[a.id]; a.set = 'e'; a.mo = 0; a.via = 'flur'; while (a.d > 1.75) { a.d -= .2; a.fr = ri(0, 2); a.x *= .9; await wait(STEP); } a.still = true; fx('snd', 'slam', 1.1); fx('shake', 11); fx('buzz', 120); S.torch = 1; const n = ri(2, 3); for (let i = 0; i < n; i++) { fx('snd', 'scrape', .5, .35); const top = rf(12, 20) + i * 6; for (let k = 0; k < 18; k++) { S.pry = top * Math.sin(k / 17 * 1.57); await wait(STEP); } await wait(rf(.1, .3)); S.pry = 0; fx('snd', 'slam', .8); fx('shake', 9); await wait(rf(.08, .25)); } S.torch = 0; fx('prints', 3); await wait(.2); }
  async function rushDoor(a) { a.form = a.form || D.morph[a.id]; a.set = 'e'; a.mo = 0; a.via = 'flur'; a.starr = 0; while (a.d > 1.75) { a.d -= .2; a.fr = ri(0, 2); a.x *= .9; await wait(STEP); } a.still = true; S.torch = 1; }
  /* Scheibe einschlagen: Sprung, Splitter, dann greift etwas herein. Wegtippen, sonst nimmt es etwas mit */
  async function smash(a) {
    const h = a.x < 0 ? 0 : 1, n = ri(1, 99999); await rushDoor(a); a.x = h ? .22 : -.22; if (!S.glass[h]) { fx('glass', h, 1, n); await wait(rf(.45, .8)); } else fx('snd', 'slam', .8); if (S.glass[h].s < 2) fx('glass', h, 2, n); await wait(.16); fx('arm', h); fx('snd', 'growl', 1); const t0 = clock; while (S.arm && clock - t0 < 1.9) await wait(STEP);
    if (S.arm) { fx('arm', null); fx('snd', 'bad'); fx('shake', 10); if (S.inv.length && R() < .6) { S.inv.pop(); fx('pop', 'GEKLAUT', CX, hy - 30, '#ff6a45'); } else if (S.got > 0) { S.got--; fx('pop', '-1', CX, hy - 30, '#ff6a45'); } } else { earn('abwehr', CX, hy - 30); fx('snd', 'slam', .6); } S.torch = 0; await wait(.35);
  }
  function hitArm() { if (!S.arm || S.arm.t < .12) return; Snd.slam(.7); S.shake = 7; if (host()) fx('arm', null); else { Net.send({ t: 'arm' }); S.arm = null; $('#pad').hidden = true; } }
  /* Tuer verbeulen: das Blatt haengt drei Halte lang schief und klemmt. Nochmal druecken loest es */
  async function dent(a) { const h = a.x < 0 ? 0 : 1; await rushDoor(a); a.x = h ? .2 : -.2; for (let i = 0; i < 2; i++) { fx('snd', 'slam', 1.1); fx('shake', 10); for (let k = 0; k < 6; k++) { S.pry = 5 * Math.sin(k / 5 * 3.14); await wait(STEP); } S.pry = 0; await wait(rf(.25, .5)); } fx('dent', h); await wait(.7); S.torch = 0; }
  async function sealed(a) { fx('flash', 1); fx('snd', 'slam', 1); fx('snd', 'good'); fx('puff', CX, hy, 1.6); a.gone = true; S.actors = S.actors.filter(q => !q.evil); S.mode = 'after'; S.cl = S.cr = true; fx('pop', 'SIEGEL', CX, hy, '#ff6a45'); await wait(.9); S.gl = S.gr = 0; }
  async function dead(a) { const id = a.form || D.morph[a.id] || a.id; S.mode = 'dead'; await Promise.race([load('f_' + id), wait(.5)]); fx('cab', 0); fx('hum', 0); await wait(.14); fx('cab', 1); fx('face', id, 1.25, 1); fx('see', id, 'e'); if (!S.coop) { save.seals = Math.max(save.seals, 1); store(); } await wait(1.3); over(false, id, a.id); }
  async function finish() { S.actors = []; S.hall = 11; S.mode = 'after'; fx('snd', 'ding'); fx('snd', 'doorOpen'); S.opening = true; S.cl = S.cr = false; await wait(1); over(S.got >= S.need); }
  function over(won, id, who) {
    const c = { won, id: id || null, who: who && D.residents[who] ? who : null, fl: Math.round(S.num), saved: S.saved.slice(0, 16),  got: S.got, need: S.need, total: S.total, night: S.night, endless: !!N.endless, done: S.done || 0, coins: 0 }; let n = S.coins; if (won) { n += D.coins.nacht + Math.max(0, S.got - S.need) * D.coins.extra + (S.got == S.total ? D.coins.perfekt : 0); } else n = Math.round(n * .5); c.coins = n; if (S.coop) Net.send({ t: 'over', c }); result(c);
  }
  /* Todesbild: erst das Foto vom Menschen mit dem eingekreisten Hinweis, dann reisst es auf */
  let endN = 0;
  async function endFace(c) {
    const my = ++endN, e = $('#eFace'), x = sharp(e.getContext('2d')), Wd = 270, Hd = 330; x.fillStyle = '#000'; x.fillRect(0, 0, Wd, Hd); await loadAll(['f_' + c.id, ...(c.who ? ['c_' + c.who] : [])]); const face = I('f_' + c.id), man = c.who && I('c_' + c.who); let foto = null, mark = null;
    if (man) {
      foto = mk(FW, FH); const f = sharp(foto.getContext('2d', { willReadFrequently: true })); f.drawImage(man, FW, 0, FW, FH, 0, 0, FW, FH); const A = f.getImageData(0, 0, FW, FH).data; f.clearRect(0, 0, FW, FH); f.drawImage(man, FW, FH, FW, FH, 0, 0, FW, FH); const B = f.getImageData(0, 0, FW, FH).data; let top = FH;
      const cell = new Map(); for (let y = 0; y < FH; y += 2) for (let q = 0; q < FW; q += 2) { const i = (y * FW + q) * 4; if (B[i + 3] > 128 && y < top && Math.abs(q - 150) < 60 && A[i + 3] > 128) top = y; const v = Math.abs(A[i + 3] - B[i + 3]) + Math.abs(A[i] - B[i]) * .5 + Math.abs(A[i + 1] - B[i + 1]) * .5; if (v > 50) { const k = (q / 24 | 0) + (y / 24 | 0) * 50; cell.set(k, (cell.get(k) || 0) + 1); } }
      const best = [...cell].sort((a, b) => b[1] - a[1])[0]; if (best) { const k0 = best[0], cx0 = k0 % 50, cy0 = k0 / 50 | 0; let sx = 0, sy = 0, n = 0, r = 0; const near = [...cell].filter(([k, v]) => Math.hypot(k % 50 - cx0, (k / 50 | 0) - cy0) < 2.6 && v > best[1] * .25); for (const [k, v] of near) { sx += (k % 50 * 24 + 12) * v; sy += ((k / 50 | 0) * 24 + 12) * v; n += v; } mark = { x: sx / n, y: sy / n, r: 20 + Math.min(4, near.length) * 5 }; } foto.top = top;
    }
    const t0 = performance.now(); let cut = false, lunge = 0, next = 7 + R() * 4, cry = false;
    const photo = (X0, Y0, w, h, p) => { const sh = 230, sw = sh * w / h, sy = cl((mark ? (mark.y + foto.top + 70) / 2 : foto.top + 90) - sh / 2, Math.max(0, foto.top - 30), FH - sh), sx = cl(150 - sw / 2 + (mark ? (mark.x - 150) * .35 : 0), 0, FW - sw), k = w / sw; x.save(); x.beginPath(); x.rect(X0, Y0, w, h); x.clip(); const bg = x.createRadialGradient(X0 + w / 2, Y0 + h * .4, 5, X0 + w / 2, Y0 + h * .4, h * .75); bg.addColorStop(0, '#3d423f'); bg.addColorStop(1, '#0d0f0e'); x.fillStyle = bg; x.fillRect(X0, Y0, w, h); x.imageSmoothingEnabled = false; x.drawImage(man, FW + sx, FH + sy, sw, sh, X0, Y0, w, h); if (mark && p > 0) { const mx = X0 + (mark.x - sx) * k, my = Y0 + (mark.y - sy) * k, mr = mark.r * k; x.strokeStyle = '#e0240f'; x.lineWidth = Math.max(1.6, 3 * k * .9); x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 44 * p; i++) { const a = -1.9 + i * .165, q = mr * (1 + .09 * Math.sin(i * .7) + i * .002); x.lineTo(mx + Math.cos(a) * q * 1.08, my + Math.sin(a) * q); } x.stroke(); } x.restore(); x.strokeStyle = '#55574f'; x.lineWidth = 2; x.strokeRect(X0 + 1, Y0 + 1, w - 2, h - 2); };
    const paint = () => {
      if (my !== endN || S.mode != 'end' || $('#end').hidden) return; requestAnimationFrame(paint); const t = (performance.now() - t0) / 1000, calm = save.calm; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, Wd, Hd); const T0 = foto ? 2.3 : .1;
      if (foto && t < T0) { const j = t > 1.7 ? (t - 1.7) * 9 : 0; if (t > 1.95 && R() < .35 && face && !calm) x.drawImage(face, 0, 75, 270, 330, 0, 0, Wd, Hd); else photo(35 + rf(-j, j), 12 + rf(-j, j), 200, 300, cl((t - .5) / .7, 0, 1)); return; }
      if (!cut) { cut = true; Snd.sting(.9); Snd.growl(.8); buzz(120); } const q = t - T0; next -= 1 / 60; if (next < 0) { next = 6 + R() * 8; lunge = 1; if (!cry) { cry = true; Snd.scream(.5); buzz(90); } else Snd.growl(1); } lunge = Math.max(0, lunge - .03);
      const z = 1.02 + Math.min(.16, q * .007) + Math.sin(q * 1.5) * .012 + lunge * .32 + Math.max(0, .25 - q) * 1.2, tw = R() < .012 ? 8 : lunge * 7, w = Wd * z, h = w * 480 / 270; if (face) { x.imageSmoothingEnabled = false; x.drawImage(face, Wd / 2 - w / 2 + rf(-tw, tw), Hd * .5 - h * .5 + rf(-tw, tw) + Math.sin(q * 1.5) * 2, w, h); if (!calm && R() < .02) x.drawImage(face, 0, ri(60, 380), 270, 14, rf(-18, 18), ri(20, 300), Wd, 14); }
      const side = .5 + .5 * Math.sin(q * .55), v = x.createRadialGradient(Wd * (.42 + side * .16), Hd * .46, 40, Wd / 2, Hd * .48, 172); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.62, 'rgba(0,0,0,.55)'); v.addColorStop(1, '#000'); x.fillStyle = v; x.fillRect(0, 0, Wd, Hd); if (R() < .06 && !calm) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, Wd, Hd); }
      if (foto) { const k = cl(q / .35, 0, 1); x.globalAlpha = k; photo(8, Hd - 112, 70, 105, 1); x.globalAlpha = 1; }
    }; paint();
  }
  function result(c) {
    run++; S.mode = 'end'; S.onStop = null; Snd.ride(0); Snd.dread(.1); save.coins += c.coins; if (c.won && !c.endless) { save.night = Math.max(save.night, c.night + 1); if (c.got == c.total) save.seals = Math.min(3, save.seals + 1); } store(); Snd[c.won ? 'good' : 'bad'](); const last = c.night >= D.nights.length - 1;
    $('#eTitle').textContent = c.id ? '' : c.endless ? c.done + ' HALTE' : c.won ? 'GESCHAFFT' : 'ZU WENIGE'; $('#eTitle').hidden = !!c.id; $('#eFloor').hidden = $('#eWhy').hidden = $('#eFace').hidden = !c.id; if (c.id) { $('#eNr').textContent = c.fl; $('#eWhy').textContent = D.spur[c.id] || ''; endFace(c); }
    const hl = $('#eHeads'); hl.innerHTML = ''; (c.saved || []).forEach(id => { const q = mk(72, 81), k = HEADS.indexOf(id); hl.append(q); load('heads').then(() => { const im = I('heads'); if (im) sharp(q.getContext('2d')).drawImage(im, 0, k * 54, 48, 54, 0, 0, 72, 81); }); });
    $('#eGot').textContent = c.got + (c.need ? ' / ' + c.need : ''); $('#eGot').className = c.need && c.got >= c.need ? 'ok' : ''; $('#eCoin').textContent = '+' + c.coins;
    const b = $('#eGo'), guest = S.coop && !S.coop.host; b.hidden = guest; b.textContent = c.won && !c.endless ? (last ? 'MENÜ' : 'NACHT ' + (c.night + 2)) : 'NOCHMAL'; b.onclick = () => { Snd.click(); c.won && !c.endless ? (last ? menu() : startNight(c.night + 1)) : startNight(c.night, c.endless); }; show('end');
  }

  /* ---------- Minigames ---------- */
  const MINI = {};
  async function stuck(id) {
    fx('snd', 'stuck'); fx('ride', 0); fx('shake', 13); fx('buzz', [60, 40, 160]); fx('cab', .1); await wait(.4); fx('cab', .75); await wait(.5); if (S.coop) Net.send({ t: 'mini', id }); let ok = await runMini(id); if (S.coop) { const o = await Net.miniResult(ok); ok = ok || o; }
    if (ok) { fx('snd', 'good'); earn('mini', CX, hy); } else { const f = anyForm(); await Promise.race([load('f_' + f), wait(.4)]); fx('face', f, .7, .9); await wait(.75); if (S.got > 0) { S.got--; fx('pop', '-1', CX, hy - 30, '#ff6a45'); } } fx('cab', 1); fx('ride', 1);
  }
  const TUT = { kabel: 'Ziehe jedes Kabel zum gleichen Zeichen auf der anderen Seite.', atem: 'Finger drauflassen, solange es über dir läuft. Loslassen zum Atmen.', kurbel: 'Im Kreis drehen. Schaut es herein: sofort loslassen.', einer: 'Wische mit dem Licht. Eines der Gesichter gehört nicht dazu. Antippen.', spalt: 'Tippe jede Hand weg, bevor die Tür zu weit offen ist.', folge: 'Merke dir, was leuchtet. Danach genauso drücken.', blick: 'Halte das Licht auf dem Ding, bis der Balken voll ist.', sicherung: 'Tippe, wenn der Zeiger im Grünen ist. Viermal.' };
  function runMini(id) {
    const M = MINI[id], my = run; return new Promise((res, rej) => {
      if (!M) return res(true); let done = false; const end = v => { if (done) return; done = true; mini = null; S.pry = 0; S.peek = null; $('#pad').hidden = true; res(v); }; const c = { W: OW, H, OX, OY, OW, CX, WX, opH, hy, py: OY + opH, R, ri, rf, pick, cl, shuffle, I, S, D, HEADS, EVIL, FORMS, load, handAt, level: NI, led, done: end }; let q = M.make(c), life = 45, tut = !(save.tut || {})[id], intro = tut, again = 0; c.done = v => { if (!tut || v) { if (v) { save.tut = save.tut || {}; save.tut[id] = 1; store(); } return end(v); } S.peek = null; S.pry = 0; again = 1.1; q = M.make(c); mini.ev = wrap(); }; const wrap = () => { const e = { get st() { return q.st; } }; for (const k of ['down', 'move', 'up']) e[k] = (...a) => { if (intro) { if (k == 'down') { intro = false; Snd.click(); } return; } if (again > 0) return; if (q[k]) q[k](...a); }; return e; };
      mini = { id, ev: wrap(), end, get tut() { return tut; }, tick(dt) { if (my !== run) { end(false); return; } if (intro) return; if (again > 0) { again -= dt; return; } if (!tut) life -= dt; if (life < 0) return end(false); q.tick(dt); }, draw(x) { x.save(); x.beginPath(); x.rect(OX, OY, OW, opH); x.clip(); x.fillStyle = 'rgba(3,4,4,.34)'; x.fillRect(OX, OY, OW, opH); q.draw(x); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(4,5,5,.85)'; x.fillRect(OX, OY, OW, 30); x.font = '700 15px "Chakra Petch", monospace'; x.fillStyle = led(); x.fillText(M.hint, CX, OY + 16); if (again > 0) { x.font = '900 40px "Big Shoulders Stencil", Impact, sans-serif'; x.fillStyle = '#e9dfc2'; x.fillText('NOCHMAL', CX, hy); } if (intro) { x.fillStyle = 'rgba(4,5,5,.9)'; x.fillRect(OX, hy - 74, OW, 148); x.fillStyle = '#e9dfc2'; x.font = '600 14px "Chakra Petch", monospace'; const L = ['']; for (const w of (TUT[id] || M.hint).split(' ')) { const t = L[L.length - 1]; if (x.measureText(t + ' ' + w).width > OW - 34) L.push(w); else L[L.length - 1] = t ? t + ' ' + w : w; } L.forEach((t, i) => x.fillText(t, CX, hy - 30 + (i - (L.length - 1) / 2) * 19)); x.font = '700 15px "Chakra Petch", monospace'; x.fillStyle = led(); if (clock % 1 < .7) x.fillText('TIPPEN', CX, hy + 46); } x.restore(); } }; $('#pad').hidden = false;
    });
  }

  /* ---------- Bedienung ---------- */
  function free() { if (!(S.jam > 0)) return; S.jam = 0; S.jamOk = true; Snd.slam(.4); S.shake = 6; }
  function close() { Snd.init(); if (S.mode != 'stop' || S.paused) { Snd.click(); return; } const me = S.coop ? (S.coop.host ? 'cl' : 'cr') : 'both'; if (S.jam > 0 && (me == 'both' || (S.dmg && S.dmg.h === (me == 'cl' ? 0 : 1)))) { free(); if (S.coop) Net.send({ t: 'free' }); return; } if (me == 'both') { if (S.cl || !S.closable) return Snd.click(); S.cl = S.cr = true; Snd.doorClose(); return; } const o = me == 'cl' ? 'cr' : 'cl'; if (!S.closable && !S[me]) return; if (S[me] && S[o]) return; S[me] = !S[me]; if (S[me]) Snd.doorClose(); else Snd.doorOpen(); Net.door(me, S[me]); }
  function item(i, from) {
    const it = S.inv[i]; if (!it || S.paused || S.mode == 'dead') return; if (!host()) { if (!from) { Net.send({ t: 'item', i }); Snd.click(); } return; } const live = S.mode == 'stop'; if (!live && !['lampe', 'oel', 'werkzeug'].includes(it)) return Snd.click(); S.inv.splice(i, 1); fx('snd', 'use');
    if (it == 'lampe') live ? S.torch = 1 : S.torchNext = 1; if (it == 'salz') S.salt = 1; if (it == 'uhr') S.slow = 5; if (it == 'spiegel') { S.mirror = 1; S.torch = S.torch; } if (it == 'oel') S.oil = 4; if (it == 'werkzeug') { fx('fix'); S.jam = 0; } if (it == 'radio') { S.radio = 3; for (const a of S.actors) if (a.evil && !a.gone) a.back = 2.6; } fx('pop', D.items[it].name, CX, hy - 70, led());
  }
  const hit = (e, f) => { const b = $(e); let t = 0; b.addEventListener('pointerdown', x => { x.preventDefault(); t = Date.now(); f(); }); b.addEventListener('click', x => { if (Date.now() - t > 700) f(); }); }; hit('#bClose', () => { S.press = 1; setTimeout(() => S.press = 0, 130); close(); }); for (let i = 0; i < 3; i++) hit('#bI' + i, () => item(i));
  addEventListener('keydown', e => { if (e.repeat || !document.querySelector('.play')) return; if (e.code == 'Space') { e.preventDefault(); S.press = 1; close(); } if (['1', '2', '3'].includes(e.key)) item(+e.key - 1); if (e.key == 'Escape' || e.key == 'p') pause(); }); addEventListener('keyup', () => S.press = 0);
  addEventListener('pointerdown', () => Snd.wake(), { passive: true });
  const pad = $('#pad'), xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }; for (const [n, f] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) pad.addEventListener(n, e => { e.preventDefault(); if (n == 'pointerdown') try { pad.setPointerCapture(e.pointerId); } catch (x) { } if (S.arm && !mini) { if (f == 'down') hitArm(); return; } if (mini && mini.ev[f] && !S.paused) mini.ev[f](...xy(e)); });
  for (const e of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(e, x => x.preventDefault());

  /* ---------- Bildschirme ---------- */
  function hide() { document.querySelectorAll('.screen').forEach(e => e.hidden = true); $('#stage').classList.add('play'); } function show(id) { hide(); $('#' + id).hidden = false; if (id != 'load') $('#stage').classList.remove('play'); coins(); } const coins = () => document.querySelectorAll('.coins:not(.fix)').forEach(e => e.textContent = save.coins);
  function pause() { if (S.coop || !['ride', 'stop', 'after'].includes(S.mode) || S.paused || !document.querySelector('.play')) return; S.paused = true; Snd.pause(true); show('pause'); } const resume = () => { Snd.pause(false); S.paused = false; last = performance.now(); };
  hit('#bPause', pause); $('#uGo').onclick = () => { resume(); hide(); }; $('#uMenu').onclick = () => { resume(); menu(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const syncBtns = () => { document.querySelectorAll('.snd').forEach(e => e.setAttribute('aria-pressed', !save.mute)); document.querySelectorAll('.calm').forEach(e => e.setAttribute('aria-pressed', !save.calm)); }; document.querySelectorAll('.snd').forEach(b => b.onclick = () => { Snd.init(); save.mute = !save.mute; Snd.mute(save.mute); store(); syncBtns(); }); document.querySelectorAll('.calm').forEach(b => b.onclick = () => { save.calm = !save.calm; store(); syncBtns(); });
  let sel = 0;
  async function menu() {
    run++; endN++; if (S.coop) Net.leave(); else Net.drop(); S.coop = null; fresh(); setNight(0); Snd.ride(0); show('menu'); syncBtns(); const mx = D.nights.length; sel = Math.min(save.night, mx - 1); nights('#mNights', i => sel = i); $('#mGo').onclick = () => Konto.start(() => go(() => startNight(sel, sel == mx))); $('#mSeen').textContent = Object.keys(save.seen).filter(k => D.entities[k] && save.seen[k].e).length + '/' + FORMS.length; S.lift = save.lift; const my = run; loadAll([...UIB, ...skinImgs(save.lift), 'h0']).then(() => { if (my === run) menuLoop(my); });
  }
  function nights(q, f) { const l = $(q), mx = D.nights.length; l.innerHTML = ''; for (let i = 0; i <= mx; i++) { if (i == mx && save.night < mx) break; const b = document.createElement('button'); b.textContent = i == mx ? '∞' : i + 1; b.disabled = i > save.night; b.setAttribute('aria-pressed', i == sel); b.onclick = () => { Snd.init(); Snd.click(); sel = i; f(i); l.querySelectorAll('button').forEach((c, k) => c.setAttribute('aria-pressed', k == i)); }; l.append(b); } }
  async function go(f) { Snd.init(); Snd.mute(save.mute); $('#menu').hidden = true; const my = run; S.blink = .5; Snd.sting(.7); Snd.slam(.6); S.eyes = null; const e = S.actors[0]; try { for (let k = 0; k < 22; k++) { if (e) { e.still = false; e.fr = ri(0, 2); e.o = 0; e.d = Math.max(1, e.d - .3); } await wait(STEP); } S.light = 0; S.blink = 0; await wait(.18); } catch (e) { return; } if (my === run) f(); }
  /* Startbild: jemand steht mit dem Ruecken zu uns. Bei jedem Flackern stimmt etwas weniger */
  async function menuLoop(my) {
    S.hall = 0; S.t = 99; const flick = async f => { S.blink = .34; if (Snd.live()) Snd.zap(); await wait(.17); f(); await wait(.25); };
    try { for (; ;) {
      const id = pick(EVIL), f = D.morph[id]; await loadAll(['c_' + id, 'c_' + f]); if (my !== run) return; const a = spawn({ k: 'wechsel' }, id); Object.assign(a, { t: 0, age: 0, still: true, bh: null, via: 'flur', out: 1, x: 0, d: 5.6, o: 2, lk: 0, set: 's' }); S.eyes = null; await flick(() => S.actors = [a]); await wait(rf(3, 5)); await flick(() => { a.d = 4.4; }); await wait(rf(2, 3.5)); await flick(() => { a.o = 1; a.sd = -1; }); await wait(rf(.7, 1.4)); a.o = 0; await wait(rf(1.6, 2.6)); a.tilt = .0; for (let k = 0; k < 40; k++) { a.tilt = k / 40 * .09; await wait(STEP * 2); } await flick(() => { a.tilt = 0; a.form = f; a.set = 'e'; a.d = 3.5; }); if (Snd.live()) Snd.growl(.4); await wait(rf(1.6, 2.4)); await flick(() => { a.d = 2.1; }); if (Snd.live()) Snd.sting(.5); await wait(.75); S.light = 0; S.actors = []; S.blink = 0; await wait(.9); S.eyes = { a: 0, x: 0, z: 0 }; await wait(rf(2.6, 4)); S.eyes = null; await wait(.6); S.light = 1;
    } } catch (e) { }
  }
  /* Einstellungen */
  let from = 'menu'; function settings(f) { from = f; show('set'); drawSet(); }
  function drawSet() {
    const l = $('#setList'); l.innerHTML = ''; const row = (n, o, v, f) => { const d = document.createElement('div'), t = document.createElement('span'), q = document.createElement('div'); d.className = 'opt'; q.className = 'seg'; t.textContent = n; o.forEach(([lab, val]) => { const b = document.createElement('button'); b.textContent = lab; b.setAttribute('aria-pressed', v === val); b.onclick = () => { Snd.init(); f(val); store(); syncBtns(); drawSet(); Snd.click(); }; q.append(b); }); d.append(t, q); l.append(d); }, oo = [['AN', true], ['AUS', false]];
    const d = document.createElement('div'); d.className = 'opt'; d.innerHTML = '<label for="vol">LAUTSTÄRKE</label><input id="vol" type="range" min="0" max="10" step="1">'; l.append(d); const v = d.children[1]; v.value = save.mute ? 0 : save.vol; v.oninput = () => { Snd.init(); save.vol = +v.value || save.vol; save.mute = +v.value == 0; Snd.vol(save.vol / 10); Snd.mute(save.mute); store(); syncBtns(); }; v.onchange = () => Snd.ding();
    row('MINIGAMES', oo, save.minis, x => save.minis = x); row('BLITZE & WACKELN', oo, !save.calm, x => save.calm = !x); row('VIBRATION', oo, save.vib, x => save.vib = x);
    if (from == 'menu') Konto.options(l); if (from == 'menu') { row('SCHWIERIGKEIT', [['LEICHT', 0], ['NORMAL', 1], ['HART', 2]], save.diff, x => save.diff = x); const b = document.createElement('button'); b.className = 'b alt wipe'; b.textContent = 'SPIELSTAND LÖSCHEN'; let t = 0; b.onclick = () => { if (!t) { t = 1; b.textContent = 'WIRKLICH LÖSCHEN?'; setTimeout(() => { t = 0; b.textContent = 'SPIELSTAND LÖSCHEN'; }, 3000); return; } try { localStorage.removeItem('nachtschacht2'); localStorage.removeItem('nachtschacht1'); localStorage.removeItem('nachtschacht-pass'); } catch (e) { } location.reload(); }; l.append(b); }
  }
  $('#mSet').onclick = () => { Snd.init(); Snd.click(); settings('menu'); }; $('#uSet').onclick = () => { Snd.click(); settings('pause'); }; $('#setBack').onclick = () => { Snd.click(); from == 'menu' ? menu() : show('pause'); };
  /* Werkstatt */
  async function shop() { show('shop'); const l = $('#sList'); l.innerHTML = ''; D.lifts.forEach((q, i) => { const own = save.own.includes(i), b = document.createElement('button'); b.className = 'lift' + (save.lift == i ? ' on' : ''); const c = mk(106, 190); b.append(c); load('d' + i).then(() => { const im = I('d' + i), x = sharp(c.getContext('2d')); if (im) { x.imageSmoothingEnabled = true; x.fillStyle = '#0b0d0c'; x.fillRect(0, 0, 106, 190); x.drawImage(im, 0, 0, 212, 540, 0, -18, 106, 270); } }); const t = document.createElement('span'); t.textContent = q.name; const p = document.createElement('b'); p.textContent = save.lift == i ? 'AKTIV' : own ? 'WÄHLEN' : q.cost; if (!own) p.className = save.coins >= q.cost ? 'cost' : 'cost no'; b.append(t, p); b.onclick = () => { Snd.init(); if (!own) { if (save.coins < q.cost) return Snd.bad(); save.coins -= q.cost; save.own.push(i); Snd.good(); } else Snd.click(); save.lift = i; S.lift = i; loadAll(skinImgs(i)); store(); const y = $('#shop').scrollTop; shop(); $('#shop').scrollTop = y; }; l.append(b); });
    const u = $('#sUp'); u.innerHTML = ''; const row = (im, n, inf, lv, mx, cost, buy) => { const b = document.createElement('button'); b.className = 'up'; const s = document.createElement('span'); s.innerHTML = '<b></b><i></i>'; s.children[0].textContent = n; s.children[1].textContent = inf; const d = document.createElement('em'); for (let i = 0; i < mx; i++) { const q = document.createElement('u'); if (i < lv) q.className = 'on'; d.append(q); } const p = document.createElement('b'); p.textContent = cost ?? 'MAX'; p.className = cost == null ? '' : save.coins >= cost ? 'cost' : 'cost no'; b.append(s, d, p); b.onclick = () => { Snd.init(); if (cost == null || save.coins < cost) return Snd.bad(); save.coins -= cost; buy(); store(); Snd.good(); const y = $('#shop').scrollTop; shop(); $('#shop').scrollTop = y; }; u.append(b); }; for (const k in D.upgrades) { const q = D.upgrades[k], v = save.up[k] || 0; row('', q.name, q.info, v, q.cost.length, q.cost[v], () => save.up[k] = v + 1); } row('', 'SIEGEL', 'Extraleben', save.seals, 3, save.seals < 3 ? 90 : null, () => save.seals++); }
  async function files() { show('files'); const l = $('#fList'); l.innerHTML = ''; const F2 = [...FORMS]; let n = 0; for (const id of F2) { const s = (save.seen[id] || {}).e; if (s) n++; const d = document.createElement('figure'), c = mk(225, 345), x = sharp(c.getContext('2d')); x.scale(1.5, 1.5); d.append(c); const t = document.createElement('figcaption'); t.textContent = s ? D.entities[id].name : '???'; d.append(t); l.append(d); load('c_' + id).then(() => { const im = I('c_' + id); if (!im) return; x.drawImage(im, FW, 0, FW, FH, 0, 0, 150, 230); if (!s) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#121412'; x.fillRect(0, 0, 150, 230); } }); } $('#fSum').textContent = n + '/' + F2.length; }
  $('#mShop').onclick = () => { Snd.init(); Snd.click(); shop(); }; $('#mFiles').onclick = () => { Snd.init(); Snd.click(); files(); }; $('#mDuo').onclick = () => { Snd.init(); Snd.click(); Net.open(); }; document.querySelectorAll('.back').forEach(b => b.onclick = () => { Snd.click(); menu(); }); $('#eMenu').onclick = () => { Snd.click(); menu(); };

  const G = window.NS = { get first() { return first; }, sharp, spawn, free, hitArm, smash, dent, pry, WIN, S, D, MINI, EV, AMB, PAT, FX, fx, startNight, menu, result, wait, close, item, give, load, loadAll, UIB, skinImgs, hide, show, setNight, fresh, runMini, nights, go, save, store, tick, draw, step, cl, get sel() { return sel; }, set sel(v) { sel = v; }, get run() { return run; }, bump() { return ++run; }, get mini() { return mini; }, get N() { return N; }, get NI() { return NI; }, speed: 1, shuffle, take, plan, img: I };
  resize(); requestAnimationFrame(frame); addEventListener('error', e => console.warn('Fehler abgefangen', e.message)); addEventListener('load', () => { Snd.preset(save.mute, save.vol / 10); document.fonts && Promise.all(['900 60px "Big Shoulders Stencil"', '600 12px "Chakra Petch"'].map(f => document.fonts.load(f).catch(() => { }))); menu(); });
})();
