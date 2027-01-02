/* NACHTSCHACHT - UMZUG
   Die Geschichte ohne Worte: an Tag 5 stehen Kartons vor den eigenen Fuessen. Wer es hinausschafft, laedt sie ins Auto, steigt ein und faehrt davon.
   Umzug.fuesse(c) und Umzug.film(c) liefern {tick, draw, tipp}. c.fertig() beendet. Bilder: z_* im Paket 'umzug'. */
window.Umzug = (() => {
  'use strict';
  const R = Math.random, rf = (a, b) => a + R() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), gl = t => t * t * (3 - 2 * t), aus = t => 1 - Math.pow(1 - t, 3);
  const BILDER = ['z_fuss', 'z_koffer0', 'z_koffer1', 'z_koffer2', 'z_koffer3', 'z_koffer4', 'z_zu', 'z_trage0', 'z_trage1', 'z_trage2', 'z_trage3', 'z_tuer', 'z_cockpit'];
  // Bild fuellt den Schirm. z = Zoom um den Punkt (fx, fy) in Bildanteilen
  const voll = (c, g, n, z = 1, fx = .5, fy = .5, ox = 0, oy = 0) => { const im = c.I(n); if (!im) return null; const k = Math.max(c.W / 300, c.H / 668) * 1.03 * z, w = 300 * k, h = 668 * k, x = cl(c.W / 2 - w * fx, c.W - w, 0) + ox, y = cl(c.H / 2 - h * fy, c.H - h, 0) + oy; g.imageSmoothingEnabled = true; g.drawImage(im, x, y, w, h); return { x, y, k }; };
  const schwarz = (c, g, a, f = '0,0,0') => { if (a > 0) { g.fillStyle = `rgba(${f},${cl(a, 0, 1)})`; g.fillRect(-20, -20, c.W + 40, c.H + 40); } };
  const wackel = (t, s) => [Math.sin(t * 1.7) * 1.6 * s + Math.sin(t * 4.1) * .5 * s, Math.sin(t * 2.3 + 1) * 1.9 * s];

  /* Blick nach unten, dann hoch zur Tuer */
  function fuesse(c) {
    let t = 0, l = 0; return {
      tick(dt) { const p = t; t += dt; if (p < .5 && t >= .5) Snd.breath(1.1, 0); if (p < 1.7 && t >= 1.7) { Snd.thud(.3); l = 1; } l = Math.max(0, l - dt * 3); if (t > 3.5) c.fertig(); }, tipp() { if (t > .6) t = Math.max(t, 2.8); },
      draw(g) { const [x, y] = wackel(t, 1), q = gl(cl((t - 2.7) / .8, 0, 1)), a = .5 + .06 * Math.sin(t * 9) + (Math.sin(t * 31) > .93 ? .2 : 0); g.save(); g.translate(0, q * c.H * .9); voll(c, g, 'z_fuss', 1.02, .5, .5, x, y + l * 5); g.restore(); schwarz(c, g, .34 + a * .16 + Math.max(0, 1 - t / .7) + q * 1.1); }
    };
  }

  function film(c) {
    const S = c.S, FORM = c.pick(c.FORMS), FORM2 = c.pick(c.FORMS); c.load('c_' + FORM); c.load('c_' + FORM2); let t = 0, sz = 0, st = 0, n = 0, schlag = 0, blitz = 1, tempo = 0, weg = 0, tief = .2, moni = 7.5, zuend = 0, licht = 0, lenk = 0, ges = 0, tot = false; const gib = new Set(), einmal = (k, f) => { if (!gib.has(k)) { gib.add(k); f(); } };
    const ZIEL = [[-34, -14], [26, -20], [-32, -46], [34, 6]]; const weiter = () => { sz++; st = 0; };
    const figur = (g, id, x, y, h, a, fr) => { const im = c.I('c_' + id); if (!im) return; const w = h * 300 / 460; g.globalAlpha = a; g.imageSmoothingEnabled = true; g.drawImage(im, fr * 300, 0, 300, 460, x - w / 2, y - h * .975, w, h); g.globalAlpha = 1; };
    return {
      tipp() { if (ges > 1.2 && !tot) { tot = true; Snd.click(); c.fertig(); } },
      tick(dt) {
        ges += dt; st += dt; t += dt; schlag = Math.max(0, schlag - dt * 4.5); blitz = Math.max(0, blitz - dt * 1.3);
        if (sz == 0) { const D = 1.22; if (n < 4) { if (st > .12) einmal('h' + n, () => Snd.step(.5, 0)); if (st >= D) { n++; st = 0; schlag = 1; Snd.thud((n & 1 ? -.3 : .3)); Snd.karton(); } } else if (st > .55) { weiter(); schlag = 1.8; Snd.slam(.9); } }
        else if (sz == 1) { for (const [k, z] of [['a', .45], ['b', .72], ['c', .99]]) if (st > z) einmal(k, () => Snd.step(.8, k == 'b' ? .4 : -.4)); if (st > 1.15) weiter(); }
        else if (sz == 2) { if (st > .2) einmal('d', () => Snd.creak()); if (st > 1.35) { weiter(); Snd.slam(.8); schlag = 1.2; } }
        else if (sz == 3) { // Zuendschluessel: zweimal nichts, im Spiegel kommt etwas naeher
          if (st > .7) einmal('z1', () => { Snd.anlasser(.55); zuend = .55; }); if (st > 1.5) einmal('m1', () => { Snd.sting(.5); moni = 5; }); if (st > 1.9) einmal('z2', () => { Snd.anlasser(.7); zuend = .7; }); if (st > 2.8) einmal('m2', () => { Snd.growl(.7); moni = 2.7; }); if (st > 3.1) einmal('z3', () => { Snd.anlasser(.45, true); zuend = .45; }); zuend = Math.max(0, zuend - dt); if (st > 3.55) { licht = 1; weiter(); Snd.motor(6.4); schlag = 1.4; c.S.flash = .25; } }
        else if (sz == 4) { tempo = Math.min(31, tempo + dt * (st < .5 ? 9 : 13)); weg += tempo * dt; tief += tempo * dt; if (st < 1.25) moni = Math.max(1.55, moni - dt * 1.1); else moni += (tempo - 7) * dt; lenk = Math.sin(st * 1.3) * .6; if (st > .9) einmal('s', () => Snd.scream(.35)); if (st > 3.1) einmal('v', () => Snd.sting(.6)); if (st > 5.6 && !tot) { tot = true; c.fertig(); } }
      },
      draw(g) {
        const [wx, wy] = wackel(t, sz == 4 ? .4 : 1), sh = schlag * 4; g.save(); g.translate(rf(-sh, sh) * .4, rf(-sh, sh) * .4);
        if (sz == 0) {
          const im = voll(c, g, 'z_koffer' + n, 1.05, .5, .5, wx, wy); if (im && n == 3 && st < .7) figur(g, FORM, im.x + 24 * im.k, im.y + 372 * im.k, 92 * im.k, .8 * (st < .5 ? 1 : R() < .5 ? .7 : 0), 1), schatten(g, im);
          if (im && n < 4) { const q = cl(st / 1.22, 0, 1), auf = aus(cl(q / .42, 0, 1)), vor = gl(cl((q - .42) / .58, 0, 1)), h = 280, z = (1.12 - .62 * vor) * im.k, [zx, zy] = ZIEL[n], ti = c.I('z_trage' + n); if (ti) { const X = c.W / 2 + zx * vor * im.k + Math.sin(t * 9) * 1.2, Y = c.H - h * im.k * 1.02 * auf * (1 - vor) + 0 * vor; const yz = im.y + (355 + zy) * im.k, y = Y * (1 - vor) + yz * vor; g.save(); g.globalAlpha = vor > .9 ? cl((1 - vor) * 10, 0, 1) : 1; g.drawImage(ti, 0, 0, 300, 280, X - 150 * z, y - 60 * z * vor, 300 * z, 280 * z); g.restore(); } }
          schwarz(c, g, .16 + .05 * Math.sin(t * 7)); schwarz(c, g, blitz, '226,230,226');
        } else if (sz == 1) { voll(c, g, 'z_zu', 1.05 + gl(cl((st - .5) / .65, 0, 1)) * .25, .5 - .3 * cl((st - .5) / .65, 0, 1), .5, wx, wy); schwarz(c, g, .16 + gl(cl((st - .85) / .3, 0, 1))); }
        else if (sz == 2) { const q = gl(cl(st / 1.3, 0, 1)); voll(c, g, 'z_tuer', 1.08 + q * 1.1, .5 + .28 * q, .5 - .02 * q, wx, wy + Math.abs(Math.sin(st * 6)) * 3 * (1 - q)); schwarz(c, g, .12 + Math.max(0, 1 - st * 4) + gl(cl((st - 1.0) / .3, 0, 1))); }
        else { const rt = sz == 4 ? tempo / 31 : zuend > 0 ? .8 : 0; g.translate(rf(-1, 1) * rt * 1.3, rf(-1, 1) * rt * 1.5); fahrt(g); schwarz(c, g, sz == 3 ? Math.max(0, 1 - st * 2.2) : 0); schwarz(c, g, sz == 4 ? gl(cl((st - 5.0) / .55, 0, 1)) : 0); }
        g.restore();
      }
    };
    function schatten(g, im) { const e = g.createRadialGradient(im.x + 24 * im.k, im.y + 330 * im.k, 10, im.x + 24 * im.k, im.y + 330 * im.k, 70 * im.k); e.addColorStop(0, 'rgba(3,4,6,.66)'); e.addColorStop(1, 'rgba(3,4,6,0)'); g.fillStyle = e; g.fillRect(im.x - 60 * im.k, im.y + 240 * im.k, 170 * im.k, 180 * im.k); }
    /* Blick aus dem Auto: Strasse, Laternen, Haeuser ziehen vorbei. Im Spiegel bleibt das alte Haus zurueck */
    function fahrt(g) {
      const k = Math.max(c.W / 300, c.H / 668) * 1.03, x0 = (c.W - 300 * k) / 2, y0 = (c.H - 668 * k) / 2, hz = y0 + 272 * k, cx = c.W / 2 - lenk * 14, F = 215 * k, an = licht * (st < .15 && sz == 4 ? (R() < .5 ? .4 : 1) : 1), q0 = g.createLinearGradient(0, y0 + 100 * k, 0, hz); q0.addColorStop(0, '#04060a'); q0.addColorStop(1, '#141b21'); g.fillStyle = q0; g.fillRect(-20, -20, c.W + 40, hz + 30);
      for (let i = 0; i < 9; i++) { const h = [46, 74, 58, 92, 40, 84, 66, 50, 78][i] * k, w = 44 * k, x = ((i * 47 - lenk * 30 - weg * .05) % 400 + 400) % 400 - 50; g.fillStyle = '#06080a'; g.fillRect(x * k + x0, hz - h * .7, w, h); g.fillStyle = 'rgba(255,190,110,.5)'; for (let j = 0; j < 7; j++) if ((i * 7 + j * 5) % 4 == 0) g.fillRect(x * k + x0 + (5 + (j % 4) * 10) * k, hz - h * .62 + (6 + j * 6) * k, 2.4 * k, 3 * k); }
      g.fillStyle = '#0a0c0d'; g.fillRect(-20, hz, c.W + 40, c.H); const P = (X, z) => cx + X * F / z + lenk * 90 * k / z * 0, Yb = z => hz + 1.15 * F / z; g.fillStyle = '#15181a'; g.beginPath(); g.moveTo(P(-4.2, 90), Yb(90)); g.lineTo(P(4.2, 90), Yb(90)); g.lineTo(P(4.2, 1.3), Yb(1.3)); g.lineTo(P(-4.2, 1.3), Yb(1.3)); g.fill();
      g.fillStyle = '#85806c'; for (let z = 64 - weg % 8; z > 1.2; z -= 8) { const b = Math.max(1.3, z - 2.6); g.globalAlpha = cl(1.3 - z / 50, .05, .8) * (.25 + .75 * an); g.beginPath(); g.moveTo(P(-.08, z), Yb(z)); g.lineTo(P(.08, z), Yb(z)); g.lineTo(P(.08, b), Yb(b)); g.lineTo(P(-.08, b), Yb(b)); g.fill(); } g.globalAlpha = 1;
      if (an) { const e = g.createRadialGradient(cx, hz + 60 * k, 8, cx, hz + 60 * k, 180 * k); e.addColorStop(0, `rgba(255,232,180,${.34 * an})`); e.addColorStop(1, 'rgba(255,220,160,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = e; g.beginPath(); g.moveTo(P(-1, 40), Yb(40)); g.lineTo(P(1, 40), Yb(40)); g.lineTo(P(5, 1.3), Yb(1.3)); g.lineTo(P(-5, 1.3), Yb(1.3)); g.fill(); g.globalCompositeOperation = 'source-over'; }
      for (let i = 6; i >= 0; i--) { const z = i * 13 + 13 - weg % 13, s = (i + Math.floor(weg / 13)) & 1 ? 1 : -1; if (z < 1.4) continue; const X = P(5 * s, z), yb = Yb(z), yo = hz - 4.2 * F / z, a = cl(1.4 - z / 60, 0, 1); g.strokeStyle = '#050607'; g.lineWidth = Math.max(1, .14 * F / z); g.beginPath(); g.moveTo(X, yb); g.lineTo(X, yo); g.lineTo(P(3.6 * s, z), yo); g.stroke(); const e = g.createRadialGradient(P(3.6 * s, z), yo, 0, P(3.6 * s, z), yo, 1.8 * F / z + 4); e.addColorStop(0, `rgba(255,214,150,${.95 * a})`); e.addColorStop(.2, `rgba(255,180,90,${.35 * a})`); e.addColorStop(1, 'rgba(255,170,80,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = e; g.fillRect(P(3.6 * s, z) - 2 * F / z - 4, yo - 2 * F / z - 4, 4 * F / z + 8, 4 * F / z + 8); g.globalCompositeOperation = 'source-over'; }
      if (sz == 4) { const z = 92 - weg + 6; if (z > 1.6 && z < 60) figur(g, FORM2, P(3.3, z), Yb(z), 2.1 * F / z, cl(1.2 - z / 40, .1, 1), 1); }
      // Spiegel
      const mx = x0 + 76 * k, my = y0 + 102 * k, mw = 184 * k, mh = 86 * k; g.save(); g.beginPath(); g.rect(mx, my, mw, mh); g.clip(); const e = g.createLinearGradient(0, my, 0, my + mh); e.addColorStop(0, '#05070a'); e.addColorStop(.62, '#131a1e'); e.addColorStop(.63, '#0b0d0e'); e.addColorStop(1, '#101314'); g.fillStyle = e; g.fillRect(mx, my, mw, mh); const d = 11 + tief, hh = 1500 * k / d, ww = hh * .36, bx = mx + mw * .46, by = my + mh * .64 + 30 * k / d; g.fillStyle = '#07090b'; g.fillRect(bx - ww / 2, by - hh, ww, hh); const gr = Math.max(1, hh / 26); for (let i = 0; i < 6; i++) for (let j = 0; j < 18; j++) { const q = Math.sin(i * 12.9 + j * 78.2) * 43758.5, f = q - Math.floor(q); if (f > .80) { g.fillStyle = f > .94 ? 'rgba(210,30,15,.9)' : 'rgba(255,196,120,.55)'; g.fillRect(bx - ww / 2 + (i + .3) * ww / 6, by - hh + (j + .3) * hh / 18, gr, gr * 1.2); } }
      g.fillStyle = `rgba(170,20,10,${licht ? .22 : .10})`; g.fillRect(mx, my + mh * .6, mw, mh * .4); const mz = Math.max(1.5, moni); if (gib.has('m1') && mz < 60) figur(g, FORM, mx + mw * (.52 + .02 * Math.sin(t * 9)), my + mh * .66 + 70 * k / mz, 255 * k / mz, cl(1.15 - mz / 40, 0, 1), Math.floor(t * 11) % 3); g.fillStyle = 'rgba(150,180,200,.05)'; g.fillRect(mx, my, mw, mh); g.restore();
      const im = c.I('z_cockpit'); if (im) { g.imageSmoothingEnabled = true; g.drawImage(im, x0, y0, 300 * k, 668 * k); } schwarz(c, g, licht ? .10 : zuend > 0 ? .30 + R() * .2 : .42);
    }
  }
  return { fuesse, film, BILDER };
})();
