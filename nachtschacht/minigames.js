/* NACHTSCHACHT - MINIGAMES
   Neues Minigame: NS.MINI.meinName = {hint:'...', min:0, make(c){ return {tick(dt){}, draw(g){}, down(x,y){}, move(x,y){}, up(x,y){}} }}
   Ende mit c.done(true) oder c.done(false). c.level ist die Nacht (0 bis 4). */
(() => {
  const M = NS.MINI, TAU = Math.PI * 2;
  const bar = (g, x, y, w, h, v, col) => { g.fillStyle = '#0a0b0a'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = '#2b2a22'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h); };
  const peek = (c, id, k, x, a) => { c.S.peek = a > 0 ? { id, k, x } : null; };

  /* 1. Kabel verbinden, waehrend draussen etwas naeher kommt */
  M.kabel = {
    hint: 'KABEL VERBINDEN', min: 0, make(c) {
      const n = 4, L = c.shuffle([0, 1, 2, 3]), Q = c.shuffle([0, 1, 2, 3]), col = ['#b8402e', '#c9a23a', '#5f8f8a', '#b9b4a2'], sy = ['○', '△', '□', '✕'], y = i => c.hy - 42 + i * 44, lx = 30, rx = c.OW - 30, ok = {}; let drag = null, T = 17 - c.level * 1.4, t = T, id = c.pick(c.FORMS), sc = 2; c.load('f_' + id);
      const node = (g, x, i, s) => { g.fillStyle = '#171814'; g.fillRect(x - 17, y(i) - 15, 34, 30); g.strokeStyle = '#4b4a3c'; g.strokeRect(x - 16.5, y(i) - 14.5, 33, 29); g.fillStyle = col[s]; g.font = '20px monospace'; g.fillText(sy[s], x, y(i) + 1); };
      return {
        get st() { return { L, Q, y, lx, rx }; },
        tick(dt) { t -= dt; sc -= dt; if (sc < 0) { sc = c.rf(1.2, 2.6) * (t / T + .3); Snd.scrape(.4, .16); c.S.shake = 3; } const q = 1 - t / T; peek(c, id, .28 + q * .30, c.WX[0], q > .25 ? q * .8 : 0); if (t <= 0) { peek(c, 0, 0, 0, 0); c.done(false); } },
        draw(g) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(8,9,8,.72)'; g.fillRect(c.OX + 8, y(0) - 28, c.OW - 16, 190); g.lineCap = 'round'; const wire = (a, b, x2, y2, s) => { g.lineWidth = 7; g.strokeStyle = '#050505'; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a + 60, b + 14, x2 - 60, y2 + 14, x2, y2); g.stroke(); g.lineWidth = 4; g.strokeStyle = col[s]; g.stroke(); }; for (const s in ok) wire(lx + 17, y(L.indexOf(+s)), rx - 17, y(Q.indexOf(+s)), s); if (drag) wire(lx + 17, y(L.indexOf(drag.s)), drag.x, drag.y, drag.s); L.forEach((s, i) => node(g, lx, i, s)); Q.forEach((s, i) => node(g, rx, i, s)); bar(g, c.OX + 20, y(3) + 32, c.OW - 40, 6, t / T, t < 5 ? '#b8402e' : '#c9a23a'); },
        down(x, q) { L.forEach((s, i) => { if (!(s in ok) && Math.abs(q - y(i)) < 23 && x < c.OX + 100) { drag = { s, x, y: q }; Snd.click(); } }); }, move(x, q) { if (drag) { drag.x = x; drag.y = q; } },
        up(x, q) { if (!drag) return; let hit = -1; Q.forEach((s, i) => { if (Math.abs(q - y(i)) < 24 && x > c.CX) hit = s; }); if (hit == drag.s) { ok[hit] = 1; Snd.zap(); } else if (hit >= 0) { t -= 2.5; Snd.bad(); c.S.flash = .5; c.S.shake = 6; } drag = null; if (Object.keys(ok).length == n) { peek(c, 0, 0, 0, 0); c.done(true); } }
      };
    }
  };

  /* 2. Luft anhalten, solange es ueber die Kabine laeuft */
  M.atem = {
    hint: 'LUFT ANHALTEN', min: 0, make(c) {
      c.load('c_kriecher'); let t = 0, air = 1, held = false, near = false, ph = 2.2, loud = 0, rounds = 3 + (c.level > 2 ? 1 : 0), x = -40, dir = 1, st = 0, grace = .9, br = 0;
      return {
        get st() { return { near }; },
        tick(dt) { t += dt; ph -= dt; if (ph < 0) { near = !near; if (near) { ph = c.rf(2.1, 3.1 + c.level * .25); dir = c.pick([-1, 1]); x = dir > 0 ? -30 : c.W + 30; grace = .85 - c.level * .07; Snd.thud(-dir * .8); } else { rounds--; ph = c.rf(1.5, 2.6); if (rounds <= 0) return c.done(true); } } if (near) { x += dir * dt * 105; st -= dt; if (st < 0) { st = .36; Snd.step(.9, (x / c.W) * 2 - 1, 'hand'); c.S.shake = 2.4; } grace -= dt; if (!held && grace < 0) loud += dt * 1.5; } if (held) { air -= dt * (.20 + c.level * .012); } else { air = Math.min(1, air + dt * .5); br -= dt; if (br < 0) { br = 2.6; Snd.breath(.5); } } if (air <= 0) { loud = 1; } if (!near) loud = Math.max(0, loud - dt * .3); if (loud >= 1) c.done(false); },
        draw(g) { g.textAlign = 'center'; g.textBaseline = 'middle'; const y = c.OY + 70; g.fillStyle = '#0c0d0c'; g.fillRect(c.OX, c.OY + 42, c.OW, 40); for (let i = 0; i < 9; i++) { g.fillStyle = '#040505'; g.fillRect(7 + i * 26, c.OY + 48, 16, 26); } if (near) { const im = c.I('c_kriecher'); g.save(); g.beginPath(); g.rect(c.OX, c.OY + 42, c.OW, 46); g.clip(); if (im) { g.translate(x, c.OY + 92); g.scale(dir, 1); g.globalAlpha = .96; g.imageSmoothingEnabled = true; g.filter = 'none'; g.drawImage(im, (Math.floor(t * 5) % 3) * 300, 180, 300, 280, -62, -96, 124, 108); } g.restore(); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(190,180,150,.45)'; g.fillRect(x + c.rf(-44, 44), c.OY + 88 + c.R() * 110, 1, 2); } } for (let i = 0; i < 10; i++) { g.fillStyle = '#15160f'; g.fillRect(c.OX + 6 + i * 26, c.OY + 42, 5, 46); } const r = 44 + (held ? -6 : Math.sin(t * 2.4) * 5), cy = c.hy + 40; g.strokeStyle = held ? '#c9a23a' : '#8f8b76'; g.lineWidth = 2; g.beginPath(); g.arc(c.W / 2, cy, r, 0, TAU); g.stroke(); g.strokeStyle = air < .3 ? '#b8402e' : '#5f8f8a'; g.lineWidth = 7; g.beginPath(); g.arc(c.W / 2, cy, r + 9, -Math.PI / 2, -Math.PI / 2 + TAU * air); g.stroke(); g.fillStyle = '#e9e0c4'; g.font = '700 15px "Chakra Petch", monospace'; g.fillText(near ? (held ? 'STILL' : 'HALTEN') : 'ATMEN', c.W / 2, cy); if (loud > 0) { g.fillStyle = `rgba(120,10,5,${loud * .45})`; g.fillRect(c.OX, c.OY, c.OW, c.opH); } },
        down() { held = true; }, up() { held = false; }
      };
    }
  };

  /* 3. Kurbeln. Aufhoeren, sobald es herschaut */
  M.kurbel = {
    hint: 'STOPP, WENN ES SCHAUT', min: 0, make(c) {
      const cx = c.W / 2, cy = Math.min(c.hy + 78, c.py - 82), id = c.pick(c.FORMS); c.load('f_' + id); let a = 0, last = null, turns = 0, need = 7 + c.level, look = 0, ph = c.rf(2.2, 3.4), warn = 0, str = 0, clk = 0;
      return {
        get st() { return { look, cx, cy }; },
        tick(dt) { ph -= dt; if (look) { if (ph < 0) { look = 0; ph = c.rf(1.7, 3.6 - c.level * .2); peek(c, 0, 0, 0, 0); } } else if (ph < .45 && !warn) { warn = 1; Snd.breath(.6); } if (!look && ph < 0) { look = 1; warn = 0; ph = c.rf(1.1, 2.1); Snd.sting(.4); str = .22; } if (look) { peek(c, id, .46, (Math.floor(turns) % 2) ? c.WX[1] : c.WX[0], 1); str = Math.max(0, str - dt); } },
        draw(g) { g.save(); g.fillStyle = 'rgba(6,7,6,.72)'; g.beginPath(); g.arc(cx, cy, 66, 0, TAU); g.fill(); g.translate(cx, cy); g.rotate(a); g.fillStyle = '#4a4b45'; g.fillRect(-6, -8, 62, 16); g.fillStyle = '#6d6e64'; g.fillRect(-6, -8, 62, 4); g.fillStyle = '#26271f'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.fillStyle = '#7c2a1e'; g.beginPath(); g.arc(50, 0, 15, 0, TAU); g.fill(); g.fillStyle = '#a5493a'; g.beginPath(); g.arc(46, -4, 5, 0, TAU); g.fill(); g.restore(); bar(g, c.OX + 20, c.OY + 50, c.OW - 40, 7, turns / need, '#c9a23a'); if (look) { g.fillStyle = 'rgba(110,8,4,.22)'; g.fillRect(c.OX, c.OY, c.OW, c.opH); } },
        down(x, y) { last = Math.atan2(y - cy, x - cx); }, move(x, y) { if (last === null) return; const q = Math.atan2(y - cy, x - cx); let d = q - last; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; last = q; d = Math.max(-.7, Math.min(.7, d)); a += d; if (look && str <= 0 && Math.abs(d) > .05) { peek(c, 0, 0, 0, 0); return c.done(false); } if (!look || str > 0) { turns += Math.abs(d) / TAU; clk += Math.abs(d); if (clk > .8) { clk = 0; Snd.click(); c.S.shake = 1; } } if (turns >= need) { peek(c, 0, 0, 0, 0); c.done(true); } }, up() { last = null; }
      };
    }
  };

  /* 4. Einer in der Kabine gehoert nicht dazu */
  M.einer = {
    hint: 'WER IST ES NICHT?', min: 1, make(c) {
      const res = c.shuffle(c.EVIL.slice()), n = c.level > 2 ? 12 : 9, cols = 3, ids = res.slice(0, n), bad = c.ri(0, n - 1), cw = (c.OW - 14) / 3, ch = Math.min(84, (c.opH - 62) / Math.ceil(n / cols)), y0 = c.OY + 50; let lx = c.W / 2, ly = c.hy, T = 20 - c.level, t = T, miss = 0, h = 1, seenAt = 0;
      return {
        get st() { return { x: 7 + (bad % cols) * cw + cw / 2, y: y0 + (bad / cols | 0) * ch + ch / 2 }; },
        tick(dt) { t -= dt; h -= dt; if (h < 0) { h = .5 + t / T; Snd.heart(.5); } if (t <= 0) c.done(false); },
        draw(g) { g.fillStyle = '#030404'; g.fillRect(c.OX, c.OY, c.OW, c.opH); const hd = c.I('heads'); g.imageSmoothingEnabled = false; ids.forEach((id, i) => { const x = 7 + (i % cols) * cw, y = y0 + (i / cols | 0) * ch; const col = i == bad && (c.level < 3 || t % 2.2 < .8) ? 1 : 0, hh = ch - 4, w = hh * 48 / 54; g.drawImage(hd, col * 48, c.HEADS.indexOf(id) * 54, 48, 54, x + (cw - w) / 2 + Math.sin(t * 1.3 + i) * .7, y, w, hh); }); const q = g.createRadialGradient(lx, ly, 14, lx, ly, 62); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.6, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,.965)'); g.fillStyle = q; g.fillRect(c.OX, c.OY, c.OW, c.opH); bar(g, c.OX + 20, c.OY + c.opH - 10, c.OW - 40, 5, t / T, t < 6 ? '#b8402e' : '#c9a23a'); },
        down(x, y) { this.sx = x; this.sy = y; this.t0 = t; lx = x; ly = y; }, move(x, y) { lx = x; ly = y; }, up(x, y) { if (Math.hypot(x - this.sx, y - this.sy) > 9 || this.t0 - t > .45) return; const i = Math.floor((x - c.OX - 14) / cw) + Math.floor((y - y0) / ch) * cols; if (i < 0 || i >= n || x < 7 || y < y0) return; if (i == bad) c.done(true); else { miss++; Snd.bad(); c.S.flash = .6; c.S.shake = 8; t -= 3; if (miss > 1) c.done(false); } }
      };
    }
  };

  /* 5. Haende im Tuerspalt wegdruecken */
  M.spalt = {
    hint: 'HÄNDE WEG!', min: 0, make(c) {
      let gap = 14, hs = [], t = 0, next = .2, left = 15 + c.level * 3, id = c.pick(c.FORMS); c.load('f_' + id); const mid = c.CX;
      return {
        get st() { return { hs, gap, mid }; },
        tick(dt) { t += dt; next -= dt; if (next < 0 && hs.length < 5 && left > 0) { next = Math.max(.34, .78 - c.level * .06 - t * .018); hs.push({ y: c.hy + c.rf(-105, 110), s: c.pick([-1, 1]), in: 0 }); Snd.step(.5, 0, 'hand'); } for (const h of hs) { h.in = Math.min(1, h.in + dt * 5); gap += dt * (3.1 + c.level * .35); } gap = Math.max(0, gap - dt * 2.4); c.S.pry = Math.max(2, gap); if (Math.random() < dt * 2) { Snd.scrape(.3, .2); c.S.shake = 3; } if (gap > 62) { c.S.pry = 0; peek(c, 0, 0, 0, 0); c.done(false); } else if (left <= 0 && !hs.length) { c.S.pry = 0; peek(c, 0, 0, 0, 0); Snd.slam(1); c.S.shake = 9; c.done(true); } else if (gap > 20) peek(c, id, .62, mid, Math.min(1, (gap - 20) / 16)); else peek(c, 0, 0, 0, 0); },
        draw(g) { for (const h of hs) c.handAt(g, mid + h.s * (gap * .95) + (c.R() - .5) * 1.6, h.y + Math.sin(t * 20 + h.y) * 1.2, h.s, h.in); bar(g, c.OX + 20, c.OY + 50, c.OW - 40, 7, gap / 62, '#b8402e'); },
        down(x, y) { let b = null, d = 46; for (const h of hs) { const q = Math.hypot(x - (mid + h.s * (gap + 24)), (y - h.y) * 1.1); if (q < d) { d = q; b = h; } } if (b) { hs.splice(hs.indexOf(b), 1); left--; gap = Math.max(0, gap - 4.5); Snd.slam(.35); c.S.shake = 4; } }
      };
    }
  };

  /* 6. Die Knoepfe wollen eine Reihenfolge */
  M.folge = {
    hint: 'MERKEN. NACHDRÜCKEN', min: 2, make(c) {
      const nr = ['13', '50', '42', '7', '-1', '31', '66', '24', 'EG'], len = 4 + (c.level > 2 ? 1 : 0), seq = Array.from({ length: len }, (_, i) => c.ri(0, 8)); for (let i = 1; i < len; i++)if (seq[i] == seq[i - 1]) seq[i] = (seq[i] + 4) % 9; let t = -1, pos = 0, on = -1, off = 0, tries = 2, lit = false; const px = i => c.W / 2 + (i % 3 - 1) * 62, pyy = i => c.hy - 30 + (i / 3 | 0) * 62; const step = .62;
      return {
        get st() { return { seq, lit, pos, px, pyy }; },
        tick(dt) { off -= dt; if (off < 0) on = -1; if (!lit) { const b = Math.floor(t / step); t += dt; const n = Math.floor(t / step); if (n != b && n >= 0 && n < len) { on = seq[n]; off = .42; Snd.click(); } if (n > len) { lit = true; } } },
        draw(g) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(8,9,8,.78)'; g.fillRect(c.OX + 16, pyy(0) - 40, c.OW - 32, 204); g.imageSmoothingEnabled = false; for (let i = 0; i < 9; i++) { const im = c.I(on == i ? 'u_m1' : 'u_m0'); im && g.drawImage(im, px(i) - 27, pyy(i) - 27, 54, 54); g.font = '700 15px "Chakra Petch", monospace'; g.fillStyle = on == i ? '#3a2604' : '#e6ddbf'; g.fillText(nr[i], px(i), pyy(i) + 1); } },
        down(x, y) { if (!lit) return; for (let i = 0; i < 9; i++) if (Math.hypot(x - px(i), y - pyy(i)) < 30) { on = i; off = .2; Snd.click(); if (i == seq[pos]) { pos++; if (pos == len) c.done(true); } else { Snd.bad(); c.S.shake = 7; c.S.flash = .4; if (--tries <= 0) return c.done(false); pos = 0; lit = false; t = -1; } } }
      };
    }
  };
  /* 7. Lichtkegel auf dem Ding halten */
  M.blick = {
    hint: 'LICHT DRAUF HALTEN', min: 1, make(c) {
      const id = c.pick(c.FORMS); c.load('c_' + id); let lx = c.CX, ly = c.hy, held = false, x = c.CX, y = c.hy, tx = x, ty = y, ch = 0, rage = .25, t = 0, nx = 0;
      return {
        get st() { return { x, y }; },
        tick(dt) { t += dt; nx -= dt; if (nx < 0) { nx = c.rf(.5, 1.25 - c.level * .1); tx = c.rf(34, c.OW - 34); ty = c.hy + c.rf(-90, 90); if (c.R() < .5) Snd.step(.6, tx / c.CX - 1, 'hand'); } const k = Math.min(1, dt * (2.2 + c.level * .35)); x += (tx - x) * k; y += (ty - y) * k; const on = held && Math.hypot(lx - x, ly - y) < 44; if (on) { ch += dt / 5.2; rage = Math.max(0, rage - dt * .12); if (c.R() < dt * 5) Snd.zap(); } else rage += dt * (.085 + c.level * .012); if (ch >= 1) return c.done(true); if (rage >= 1) c.done(false); },
        draw(g) { const im = c.I('c_' + id), s = .42 + rage * .45; if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, (Math.floor(t * 7) % 3) * 300, 0, 300, 460, x - 150 * s, y - 200 * s, 300 * s, 460 * s); } const r = held ? 50 : 20, q = g.createRadialGradient(lx, ly, r * .4, lx, ly, r * 1.5); q.addColorStop(0, 'rgba(255,230,170,.08)'); q.addColorStop(.7, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,.95)'); g.fillStyle = q; g.fillRect(0, c.OY, c.OW, c.opH); g.fillStyle = `rgba(230,225,190,${.5 + .5 * Math.sin(t * 9)})`; g.fillRect(x - 6, y - 60 * s - 20, 2, 2); g.fillRect(x + 5, y - 60 * s - 20, 2, 2); bar(g, 20, c.OY + 42, c.OW - 40, 7, ch, c.led()); bar(g, 20, c.OY + 54, c.OW - 40, 4, rage, '#b8402e'); },
        down(a, b) { held = true; lx = a; ly = b; }, move(a, b) { lx = a; ly = b; }, up() { held = false; }
      };
    }
  };

  /* 8. Sicherungen: im richtigen Moment tippen */
  M.sicherung = {
    hint: 'TIPPEN IM GRÜNEN', min: 0, make(c) {
      const need = 4; let n = 0, a = 0, v = 1, z = c.rf(0, TAU), w = .85 - c.level * .07, miss = 0, T = 18, t = T, fl = 0; const cy = c.hy + 10, id = c.pick(c.FORMS); c.load('f_' + id); const sp = () => 2.5 + c.level * .28 + n * .45, df = () => { let d = (a - z) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };
      return {
        get st() { return { a, z, w }; },
        tick(dt) { t -= dt; fl -= dt; a += v * dt * sp(); if (miss) peek(c, id, .34 + miss * .06, miss % 2 ? c.WX[0] : c.WX[1], 1); if (t <= 0) { peek(c, 0, 0, 0, 0); c.done(false); } },
        draw(g) { g.fillStyle = 'rgba(8,9,8,.8)'; g.beginPath(); g.arc(c.CX, cy, 88, 0, TAU); g.fill(); g.lineCap = 'butt'; g.lineWidth = 16; g.strokeStyle = '#2b2c26'; g.beginPath(); g.arc(c.CX, cy, 68, 0, TAU); g.stroke(); g.strokeStyle = '#4fae62'; g.beginPath(); g.arc(c.CX, cy, 68, z - w / 2, z + w / 2); g.stroke(); g.strokeStyle = fl > 0 ? '#ff4a2a' : '#f1e6c4'; g.lineWidth = 4; g.beginPath(); g.moveTo(c.CX + Math.cos(a) * 48, cy + Math.sin(a) * 48); g.lineTo(c.CX + Math.cos(a) * 80, cy + Math.sin(a) * 80); g.stroke(); g.imageSmoothingEnabled = false; for (let i = 0; i < need; i++) { const im = c.I(i < n ? 'u_m1' : 'u_m0'); im && g.drawImage(im, c.CX - 44 + (i % 2) * 46, cy - 44 + (i >> 1) * 46, 42, 42); } bar(g, 20, c.OY + 42, c.OW - 40, 6, t / T, t < 5 ? '#b8402e' : c.led()); },
        down() { if (df() < w / 2 + .05) { n++; Snd.zap(); Snd.click(); c.S.shake = 3; v = -v; z = a + v * c.rf(1.6, 4); if (n >= need) { peek(c, 0, 0, 0, 0); c.done(true); } } else { miss++; fl = .3; Snd.bad(); c.S.shake = 7; if (miss > 2) { peek(c, 0, 0, 0, 0); c.done(false); } } }
      };
    }
  };
})();
