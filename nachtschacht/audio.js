/* NACHTSCHACHT - TON. Alles wird live erzeugt, keine Dateien. */
window.Snd = (() => {
  let V = .8, C, out, rev, nz, hum, ride, on = true, drone;
  const R = Math.random;
  function init() {
    if (C) { C.resume && C.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    C = new A(); out = C.createGain(); out.gain.value = on ? V : 0;
    const cp = C.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 6; out.connect(cp); cp.connect(C.destination);
    nz = C.createBuffer(1, C.sampleRate * 3, C.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    const ir = C.createBuffer(2, C.sampleRate * 2.6, C.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { l += ((R() * 2 - 1) - l) * .35; q[i] = l * Math.pow(1 - i / q.length, 3.2); } }
    rev = C.createConvolver(); rev.buffer = ir; const g = C.createGain(); g.gain.value = .9; rev.connect(g); g.connect(out);
    hum = loop('lowpass', 190, .05); const o = C.createOscillator(), og = C.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; og.gain.value = .012; const f = C.createBiquadFilter(); f.frequency.value = 400; o.connect(f); f.connect(og); og.connect(out); o.start(); hum.o = og;
    ride = loop('lowpass', 95, 0); ride.b = loop('bandpass', 420, 0, 3);
    drone = [36.7, 38.9, 55, 73.6].map((q, i) => { const o = C.createOscillator(), g = C.createGain(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = q; g.gain.value = 0; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170; o.connect(f); f.connect(g); g.connect(rev); o.start(); return { o, g, q }; });
  }
  function loop(type, fr, v, q = .7) { const s = C.createBufferSource(); s.buffer = nz; s.loop = true; const f = C.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; const g = C.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(out); s.start(0, R() * 2); return { f, g }; }
  const T = () => C.currentTime;
  function env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function noise(t, o) { const s = C.createBufferSource(); s.buffer = nz; s.loop = true; s.playbackRate.value = o.r || 1; const f = C.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || .005) + o.d); const g = C.createGain(); env(g, t, o.a || .005, o.v, o.d); const p = pan(o.p || 0); s.connect(f); f.connect(g); g.connect(p); p.connect(out); if (o.w) { const w = C.createGain(); w.gain.value = o.w; p.connect(w); w.connect(rev); } s.start(t, R() * 2); s.stop(t + (o.a || .005) + o.d + .05); }
  function tone(t, o) { const s = C.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || .005) + o.d); const g = C.createGain(); env(g, t, o.a || .005, o.v, o.d); const p = pan(o.p || 0); let n = s; if (o.lp) { const f = C.createBiquadFilter(); f.frequency.value = o.lp; s.connect(f); n = f; } n.connect(g); g.connect(p); p.connect(out); if (o.w) { const w = C.createGain(); w.gain.value = o.w; p.connect(w); w.connect(rev); } if (o.vib) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + 5); } s.start(t); s.stop(t + (o.a || .005) + o.d + .05); }
  function pan(x) { if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); return p; } return C.createGain(); }
  const F = {
    ding() { const t = T(); tone(t, { f: 831, v: .10, d: 1.6, w: .7 }); tone(t, { f: 1254, v: .035, d: 1.1, w: .7 }); tone(t + .34, { f: 622, v: .09, d: 2, w: .7 }); },
    doorOpen() { const t = T(); noise(t, { f: 320, f2: 900, v: .22, a: .12, d: .55, w: .3 }); noise(t + .6, { f: 140, v: .5, d: .14, w: .5, type: 'lowpass' }); tone(t, { type: 'sawtooth', f: 61, f2: 84, v: .05, a: .1, d: .5, lp: 300 }); },
    doorClose() { const t = T(); noise(t, { f: 1100, f2: 300, v: .25, a: .04, d: .28, w: .2 }); noise(t + .30, { f: 130, v: .95, d: .22, w: .8, type: 'lowpass' }); tone(t + .30, { f: 74, f2: 38, v: .5, d: .25 }); noise(t + .31, { f: 2600, v: .07, d: .07, w: .5 }); },
    click() { const t = T(); noise(t, { f: 1900, v: .14, d: .03 }); tone(t, { f: 180, f2: 90, v: .16, d: .05 }); },
    step(v, p, kind) { const t = T(); noise(t, { f: kind == 'nass' ? 700 : 170, v: .55 * v, d: kind == 'nass' ? .12 : .08, w: .9, p, type: kind == 'nass' ? 'bandpass' : 'lowpass' }); noise(t + .035, { f: 2100, v: .035 * v, d: .05, w: .7, p }); if (kind == 'hand') noise(t + .06, { f: 1300, v: .12 * v, d: .05, w: .5, p }); },
    board() { const t = T(); noise(t, { f: 120, v: .4, d: .12, type: 'lowpass', w: .2 }); tone(t + .03, { f: 210, f2: 170, v: .05, d: .3, type: 'triangle' }); },
    slam(v = 1) { const t = T(); noise(t, { f: 180, v: 1.5 * v, d: .3, w: .9, type: 'lowpass' }); tone(t, { f: 92, f2: 31, v: .9 * v, d: .4 }); noise(t, { f: 900, v: .35 * v, d: .2, w: .6, q: 4 }); noise(t + .03, { f: 3100, v: .12 * v, d: .3, q: 9, w: .5 }); },
    scrape(d = .9, v = .25) { const t = T(); for (let i = 0; i < 3; i++) { noise(t + i * .03, { f: 1500 + i * 870 + R() * 400, f2: 2300 + R() * 1400, v: v * (1 - i * .25), a: .08, d, q: 16, w: .5 }); } tone(t, { type: 'sawtooth', f: 340 + R() * 90, f2: 250, v: v * .10, a: .1, d, lp: 2400, vib: [23, 30], w: .5 }); },
    scream(v = 1) { const t = T(); for (const [f, f2, a, d] of [[520, 1180, .03, 1.1], [545, 1330, .02, 1.0], [777, 1710, .03, .9], [262, 590, .02, 1.2]]) tone(t, { type: 'sawtooth', f, f2, v: .24 * v, a, d, lp: 5200, vib: [31 + R() * 20, 110], w: .7 }); noise(t, { f: 2300, f2: 1100, v: .9 * v, a: .01, d: 1.0, q: .8, w: .8 }); tone(t, { f: 58, f2: 27, v: 1.1 * v, d: .9 }); noise(t, { f: 90, v: 1.4 * v, d: .5, type: 'lowpass' }); },
    sting(v = 1) { const t = T(); for (const f of [622, 659, 698, 932, 988]) tone(t, { type: 'sawtooth', f: f * (1 + R() * .01), f2: f * 1.07, v: .065 * v, a: .012, d: .9, lp: 3600, w: 1, vib: [9, 14] }); tone(t, { f: 70, f2: 36, v: .6 * v, d: .5 }); },
    morph() { const t = T(); tone(t, { type: 'sawtooth', f: 90, f2: 410, v: .25, a: .25, d: .12, lp: 1500, w: .6, vib: [37, 40] }); for (let i = 0; i < 6; i++) noise(t + i * .045 + R() * .02, { f: 700 + R() * 1500, v: .35, d: .03, q: 5, w: .4 }); },
    breath(v = .3, p = 0) { const t = T(); noise(t, { f: 520, f2: 900, v: .22 * v, a: .7, d: .5, q: 1.6, p }); noise(t + 1.5, { f: 760, f2: 330, v: .26 * v, a: .4, d: 1.1, q: 1.4, p }); },
    whisper(p = R() * 1.6 - .8) { const t = T(); let q = t; for (let i = 0; i < 9; i++) { noise(q, { f: [1100, 1900, 2700, 3900][R() * 4 | 0], v: .10, a: .02, d: .05 + R() * .11, q: 5, p, w: .35 }); q += .07 + R() * .12; } },
    heart(v = .5) { const t = T(); tone(t, { f: 58, f2: 38, v, d: .13 }); tone(t + .19, { f: 52, f2: 34, v: v * .7, d: .15 }); },
    ring() { const t = T(); for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { tone(t + k * 1.5 + i * .06, { f: i % 2 ? 1160 : 1460, v: .06, d: .06, w: .5, type: 'triangle' }); } },
    knock(n = 3) { const t = T(); for (let i = 0; i < n; i++) { noise(t + i * .32, { f: 210, v: .8, d: .09, type: 'lowpass', w: .8 }); tone(t + i * .32, { f: 128, f2: 80, v: .35, d: .08, w: .5 }); } },
    stuck() { const t = T(); F.slam(.8); F.scrape(1.2, .35); tone(t + .1, { type: 'sawtooth', f: 70, f2: 22, v: .35, d: 1.5, lp: 300 }); },
    zap() { const t = T(); for (let i = 0; i < 7; i++) noise(t + i * .03 * R() * 3, { f: 3000 + R() * 3000, v: .16, d: .025, q: 2 }); },
    good() { const t = T(); [392, 494, 587].forEach((f, i) => tone(t + i * .11, { f, v: .06, d: .7, type: 'triangle', w: .6 })); },
    bad() { const t = T(); tone(t, { f: 140, f2: 66, v: .3, d: .6, type: 'sawtooth', lp: 500, w: .5 }); },
    creak() { const t = T(); tone(t, { type: 'sawtooth', f: 130 + R() * 60, f2: 190 + R() * 90, v: .07, a: .3, d: .5, lp: 1100, vib: [14, 22], w: .9 }); },
    drip() { const t = T(); tone(t, { f: 1300 + R() * 500, f2: 560, v: .07, d: .07, w: 1, p: R() * 1.6 - .8 }); },
    thud(p = 0) { const t = T(); noise(t, { f: 110, v: 1, d: .2, type: 'lowpass', w: .6, p }); },
    sob() { const t = T(); for (let i = 0; i < 5; i++) tone(t + i * .38, { f: 420 + R() * 60, f2: 330, v: .04, a: .05, d: .2, type: 'triangle', w: 1.4, vib: [7, 12] }); },
    music() { const t = T(); [293.7, 277.2, 220, 207.7, 174.6].forEach((f, i) => tone(t + i * .42, { f: f * 2, v: .035, d: 1.3, type: 'sine', w: 1.3, vib: [3.1, 4] })); }
  };
  Object.assign(F, {
    karton() { const t = T(); noise(t, { f: 420, f2: 210, v: .5, d: .16, q: .8, w: .25 }); noise(t + .09, { f: 1900, v: .07, d: .12, q: 2 }); },
    anlasser(s = .6, an) { const t = T(); for (let k = 0; k < s * 11; k++) { tone(t + k * .09, { type: 'sawtooth', f: 88 - k * 2.2, f2: 62, v: .20, d: .055, lp: 620, w: .15 }); noise(t + k * .09, { f: 340, v: .28, d: .05, q: 1.4 }); } if (an) { noise(t + s, { f: 110, f2: 260, v: .9, a: .05, d: .6, type: 'lowpass' }); tone(t + s, { type: 'sawtooth', f: 42, f2: 96, v: .4, a: .06, d: .6, lp: 420 }); } },
    motor(s = 5) { const t = T(); for (const [f, f2, v] of [[38, 112, .26], [57, 168, .16], [76, 224, .08]]) tone(t, { type: 'sawtooth', f, f2, v, a: .25, d: s, lp: 520, vib: [17, 5] }); noise(t, { f: 260, f2: 1300, v: .30, a: .8, d: s, q: .6, w: .15 }); noise(t + .1, { f: 1500, f2: 800, v: .32, d: .7, q: 7, w: .3 }); },
    voll(v = 1) { const t = T(); noise(t, { f: 210, f2: 620, v: .5 * v, a: .18, d: .5, q: 1.2, w: .7 }); tone(t, { type: 'sawtooth', f: 44, f2: 88, v: .30 * v, a: .22, d: .45, lp: 260, w: .4 }); },
    stampf(v = 1, p = 0) { const t = T(); noise(t, { f: 95, v: 1.1 * v, d: .10, type: 'lowpass', w: .7, p }); tone(t, { f: 66, f2: 34, v: .5 * v, d: .11, p }); },
    tick() { const t = T(); noise(t, { f: 1700 + R() * 1500, v: .30, d: .018, q: 6, w: .5 }); tone(t, { f: 190, f2: 120, v: .10, d: .04, type: 'square', lp: 900 }); },
    item() { const t = T(); [660, 880, 1320].forEach((f, i) => tone(t + i * .06, { f, v: .05, d: .35, type: 'triangle', w: .5 })); noise(t, { f: 4200, v: .05, d: .12, q: 3 }); },
    use() { const t = T(); tone(t, { f: 300, f2: 900, v: .09, a: .02, d: .22, type: 'triangle', w: .6 }); noise(t, { f: 1500, f2: 4500, v: .14, a: .03, d: .25, q: 2, w: .4 }); },
    growl(v = 1) { const t = T(); tone(t, { type: 'sawtooth', f: 74, f2: 48, v: .34 * v, a: .08, d: .8, lp: 620, vib: [26, 22], w: .6 }); noise(t, { f: 420, f2: 240, v: .4 * v, a: .08, d: .7, q: 2, w: .5 }); },
    meow() { const t = T(); tone(t, { type: 'sawtooth', f: 380, f2: 250, v: .07, a: .35, d: 1.1, lp: 1300, vib: [6, 30], w: 1.5 }); tone(t + .1, { type: 'sawtooth', f: 571, f2: 340, v: .035, a: .3, d: 1, lp: 1700, vib: [7, 40], w: 1.5 }); },
    stopBump() { const t = T(); noise(t, { f: 120, v: .6, d: .16, type: 'lowpass', w: .4 }); tone(t, { f: 66, f2: 44, v: .28, d: .2 }); },
    crack() { const t = T(); noise(t, { f: 2600, v: .9, d: .05, q: 1.5, w: .5 }); for (let i = 0; i < 9; i++) noise(t + .03 + R() * .3, { f: 3500 + R() * 4000, v: .2, d: .02, q: 9, w: .4 }); noise(t, { f: 160, v: 1, d: .15, type: 'lowpass' }); },
    glass() { const t = T(); noise(t, { f: 4200, f2: 2200, v: 1.1, d: .28, q: .7, w: .7 }); noise(t, { f: 130, v: 1.3, d: .22, type: 'lowpass' }); for (let i = 0; i < 22; i++) tone(t + .05 + R() * .9, { f: 2200 + R() * 5200, v: .045 * R() + .01, d: .05 + R() * .18, w: .6, p: R() * 1.6 - .8 }); },
    dent() { const t = T(); noise(t, { f: 120, v: 1.9, d: .4, type: 'lowpass', w: 1 }); for (const f of [143, 217, 331, 498]) tone(t, { f, f2: f * .96, v: .16, d: 1.3, type: 'triangle', w: .9 }); F.scrape(.7, .3); },
    jam() { const t = T(); noise(t, { f: 2100, f2: 1500, v: .5, a: .02, d: .34, q: 12, w: .4 }); tone(t, { type: 'sawtooth', f: 210, f2: 150, v: .16, a: .02, d: .34, lp: 1500, vib: [33, 30] }); },
    repair() { const t = T(); for (let i = 0; i < 4; i++) { noise(t + i * .11, { f: 2400, v: .3, d: .03, q: 5 }); tone(t + i * .11, { f: 420 + i * 60, v: .09, d: .1, type: 'triangle' }); } },
    wave() { const t = T(); for (let i = 0; i < 5; i++) { noise(t + i * .34, { f: 1400, v: .3 + i * .1, d: .05, q: 3, w: 1 }); tone(t + i * .34, { f: 96 - i * 8, f2: 40, v: .3 + i * .1, d: .22, w: .6 }); } },
    alarm() { const t = T(); for (let i = 0; i < 4; i++) tone(t + i * .62, { type: 'sawtooth', f: 440, f2: 330, v: .09, a: .03, d: .5, lp: 1400, w: .9 }); },
    laugh() { const t = T(), p = R() * 1.4 - .7; let q = t; for (let i = 0; i < 8; i++) { const f = 690 - i * 34 + R() * 40; tone(q, { type: 'sawtooth', f: f * 1.12, f2: f * .82, v: .045, a: .015, d: .12, lp: 2100, w: 1.5, p, vib: [11, 25] }); noise(q, { f: 1700, v: .03, d: .07, q: 3, w: 1, p }); q += .15 + i * .008; } },
    gasp() { const t = T(); noise(t, { f: 900, f2: 2100, v: .30, a: .10, d: .16, q: 1.3, w: .6 }); tone(t + .05, { type: 'sawtooth', f: 430 + R() * 160, f2: 640, v: .05, a: .05, d: .28, lp: 1700, vib: [9, 30], w: .9 }); },
    crackle() { const t = T(); for (let i = 0; i < 9; i++) noise(t + R() * .28, { f: 1100 + R() * 1700, v: .42, d: .018, q: 6, w: .3 }); },
    halt() { const t = T(), f = 150 + R() * 110; tone(t, { type: 'sawtooth', f: f * 1.1, f2: f * 1.5, v: .11, a: .03, d: .30, lp: 1250, vib: [6, 8], w: .9 }); noise(t, { f: 1500, v: .05, a: .03, d: .25, q: 2, w: .8 }); },
    hums() { const t = T(), b = 170 + R() * 120; [0, 4, 7, 5, 4, 0].forEach((n, i) => tone(t + i * .34, { type: 'triangle', f: b * Math.pow(2, n / 12), v: .035, a: .06, d: .27, lp: 900, vib: [5, 4], w: 1.1 })); },
    humEvil() { const t = T(), b = 120 + R() * 60; [0, 4, 7, 6, 3, -1].forEach((n, i) => { for (const q of [1, 1.06]) tone(t + i * .42, { type: 'triangle', f: b * q * Math.pow(2, n / 12), f2: b * q * Math.pow(2, (n - .6) / 12), v: .032, a: .1, d: .34, lp: 700, vib: [4, 7], w: 1.4 }); }); },
    rush() { const t = T(); noise(t, { f: 300, f2: 1100, v: .20, a: .16, d: .3, q: .9, w: .6 }); },
    cough() { const t = T(), f = 130 + R() * 90; for (const k of [0, .24, .62]) { noise(t + k, { f: 1100, f2: 500, v: .5, d: .11, q: 1.2, w: .7 }); tone(t + k, { type: 'sawtooth', f, f2: f * .7, v: .10, d: .09, lp: 900, w: .5 }); } },
    street() { const t = T(); noise(t, { f: 420, f2: 300, v: .16, a: 1.4, d: 7, q: .5 }); for (let i = 0; i < 7; i++) tone(t + 1 + R() * 6, { f: 2600 + R() * 1500, f2: 3300 + R() * 900, v: .018, a: .02, d: .09, w: .8, p: R() * 1.6 - .8 }); },
    sensor() { const t = T(); for (const k of [0, .16]) tone(t + k, { type: 'square', f: 940, v: .035, d: .09, lp: 2600, w: .3 }); noise(t, { f: 420, v: .2, d: .12, type: 'lowpass' }); },
    doorHit() { const t = T(); noise(t, { f: 150, v: .7, d: .16, type: 'lowpass', w: .7 }); noise(t, { f: 2400, v: .06, d: .06, w: .5 }); tone(t, { f: 80, f2: 42, v: .34, d: .18 }); }
  });
  F.doorClose = () => { const t = T(); noise(t, { f: 1100, f2: 300, v: .25, a: .02, d: .26, w: .2 }); };
  const api = {
    live() { return !!C && C.state == 'running'; }, preset(m, v) { on = !m; V = v; }, vol(v) { V = v; if (C && on) out.gain.setTargetAtTime(V, T(), .05); }, wake() { if (C && C.state != 'running' && !(window.S && S.paused)) C.resume().catch(() => { }); }, mute(m) { on = !m; if (C) out.gain.setTargetAtTime(on ? V : 0, T(), .05); },
    init, get on() { return on; },
    toggle() { on = !on; if (C) out.gain.setTargetAtTime(on ? V : 0, T(), .05); return on; },
    ride(v) { if (!C) return; ride.g.gain.setTargetAtTime(v * .55, T(), .25); ride.b.g.gain.setTargetAtTime(v * .035, T(), .3); },
    hum(v) { if (C) { hum.g.gain.setTargetAtTime(.05 * v, T(), .03); hum.o.gain.setTargetAtTime(.012 * v, T(), .02); } },
    dread(v) { if (C) drone.forEach((d, i) => { d.g.gain.setTargetAtTime(v * [.30, .2, .14, .10][i], T(), 1.2); d.o.detune.setTargetAtTime((R() - .5) * 60 * v, T(), 2); }); },
    pause(p) { if (C) (p ? C.suspend() : C.resume()).catch(() => { }); }
  };
  for (const k in F) api[k] = (...a) => { if (C && C.state == 'running') try { F[k](...a); } catch (e) { } };
  return api;
})();
