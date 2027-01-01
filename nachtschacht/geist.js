/* NACHTSCHACHT - VERHALTEN
   Jeder Mensch hat Charakterzuege, nimmt wahr, was im Flur passiert, und reagiert mit seiner eigenen Verzoegerung darauf.
   Jedes Boese verfolgt eine Taktik und merkt sich, wie der Spieler die Tuer bedient.
   Laeuft nur beim Gastgeber. Erweitern: D.zuege (Charakter), REAKTION (Mensch), TAKTIK (Boese), NACHHER (Tuer ist zu). */
window.Geist = (() => {
  'use strict';
  const R = Math.random, rf = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0], cl = (v, a, b) => Math.max(a, Math.min(b, v));
  let S, D, NS, N, fx; const bind = () => { NS = window.NS; S = NS.S; D = NS.D; N = NS.N; fx = NS.fx; };
  const da = a => a.age >= 0 && !a.gone && !a.in && !a.pass && !a.ex && !a.flee, mensch = a => !a.evil && da(a), wesen = a => a.evil && da(a), bose = a => wesen(a) && a.set == 'e' && !(a.mo > 0);
  /* Kurzes Drehbuch von Hand geben */
  const tu = (a, s, w) => { a.sc = w || 'ad hoc'; a.sl = s; a.si = -1; a.sr = 0; a.tilt = a.sq = 0; a.halt = null; a.bh = null; a.tn = a.look = 0; a.run = a.hop = a.gl = 0; };
  const frei = a => { a.sc = null; a.sl = null; a.cv = a.cs = 0; a.tilt = a.sq = 0; a.still = false; a.o = 0; a.run = a.hop = a.gl = 0; };

  /* ---------- Spawnen: Charakter, Partner, Taktik ---------- */
  function start(L) {
    bind(); const me = L.filter(a => !a.evil), bo = L.filter(a => a.evil);
    for (const a of L) { const z = { tempo: 1, reakt: .45, mut: .5, hoef: .25, neu: .25, zaeh: .5 }; for (const n of (D.zug[a.id] || [])) Object.assign(z, Object.fromEntries(Object.entries(D.zuege[n] || {}).map(([k, v]) => [k, k == 'tempo' ? z.tempo * v : v]))); a.z = z; a.rq = []; if (!a.form) a.v *= z.tempo; }
    for (let i = 0; i + 1 < me.length; i++) if (Math.abs(me[i].t - me[i + 1].t) < .6 && !me[i].pa) { me[i].pa = me[i + 1].u; me[i + 1].pa = me[i].u; const v = (me[i].v + me[i + 1].v) / 2; me[i].v = me[i + 1].v = v; const d = (me[i].d + me[i + 1].d) / 2; if (me[i].via == 'flur' && me[i + 1].via == 'flur') { me[i].d = d; me[i + 1].d = d + rf(-.3, .5); me[i + 1].sc = me[i].sc ? 'mit' : null; if (me[i].sc) { const s = D.scripts[me[i].sc]; me[i].sl = me[i + 1].sl = (s ? s.s : []).map(q => [...q]); me[i + 1].si = -1; me[i + 1].sr = 0; me[i + 1].o = me[i].o; } } }
    for (const a of bo) { if (a.form || a.starr || a.via != 'flur' || a.k == 'lieb' || a.dbl) continue; const m = NS.save.mem || { n: 0, d: 3 }, t = Object.keys(TAKTIK).filter(k => TAKTIK[k].geht(a, me, bo)); if (!t.length) continue; const w = k => Math.max(.1, TAKTIK[k].w + (m.n > 5 ? TAKTIK[k].lern(m.d) : 0)); let q = (t.reduce((s, k) => s + w(k), 0) + 3) * R(); for (const k of t) if ((q -= w(k)) < 0) { a.tk = k; a.sc = a.sl = null; a.o = 0; a.zuck = 0; break; } }
    return L;
  }

  /* ---------- Reize ---------- */
  function reiz(art, src) { if (!NS) return; for (const a of S.actors) if (mensch(a) && a !== src && a.z) a.rq.push({ art, src: src ? src.u : 0, at: a.age + a.z.reakt * rf(.5, 1.3) }); }
  const wer = u => S.actors.find(a => a.u === u);
  const REAKTION = {
    monster(a, b) {
      if (!b || b.gone) return; if (a.pn) return; a.pn = 1; const vor = b.d < a.d - .2, z = a.z, zu = Math.abs(b.d - a.d);
      if (vor) { // es steht zwischen mir und dem Aufzug
        if (z.mut < .35 && R() < .5) { a.wx = b.x > 0 ? -.84 : .84; tu(a, [['zurwand', .35], ['zitter', .5], ['an_der_wand', 3.2], ['sprint', 9, 3.2]], 'wand'); fx('snd', 'gasp'); } else { a.flee = 1; a.sc = a.sl = null; fx('snd', 'gasp'); } return;
      }
      const q = R(); if (z.mut > .7 && a.pa && mensch(wer(a.pa) || {}) && q < .45) { b.halte = .9; tu(a, [['um', .8], ['her'], ['sprint', 9, 3.1]], 'schuetzt'); return; }
      if (z.mut < .3 && q < .55) { tu(a, [['starr', rf(.5, .9)], ['sprint', 9, 3.3]], 'erstarrt'); fx('snd', 'gasp'); return; }
      { const p = a.pa && wer(a.pa); if (p && mensch(p) && p.sc == 'stolpert' && z.mut > .4 && p.d > a.d) { tu(a, [['um', .5], ['her'], ['voll', 9, 4]], 'hilft auf'); return; } }
      if (q < .18 && zu > 1.5) { tu(a, [['sprint', .5, 2.9], ['hock', .65], ['sprint', 9, 3.2]], 'stolpert'); fx('snd', 'gasp'); return; }
      if (q < .5) tu(a, [['um', .28], ['her'], ['voll', 9, 4]], 'blick zurueck'); else if (q < .72) tu(a, [['voll', 9, 4.2]], 'rennt um sein leben'); else tu(a, [['schlang', .8, 2.6], ['voll', 9, 3.9]], 'rennt wirr'); a.v = 3.1 * Math.max(.72, a.z.tempo); fx('snd', 'gasp');
    },
    licht(a) { if (a.sc || a.d < 2.2) return; if (a.z.mut < .4) tu(a, [['starr', rf(.35, .7)], ['seit', .3], ['geh', 9, a.v * 1.25]], 'licht'); else if (R() < .25) tu(a, [['seit', .35], ['geh', 9, a.v]], 'licht'); },
    tuerzu(a) { if (a.d > 7 || a.d < 1.9) return; const z = a.z; if (z.tempo < .8) { if (!a.ruf) { a.ruf = 1; fx('snd', 'halt'); } a.v = Math.max(a.v, 1.9); frei(a); return; } if (!a.ruf) { a.ruf = 1; fx('snd', 'halt'); } if (z.tempo > 1.05 || z.mut > .6) tu(a, [['voll', 9, 4.4]], 'vollsprint zur tuer'); else tu(a, [['sprint', 9, 3.4]], 'rennt zur tuer'); a.v = 3.4; },
    tuerauf(a) { if (a.d > 1.9 && a.sc == 'klopft') frei(a); },
    alarm(a) { a.v *= 1.25; if (a.z.mut < .4 && !a.sc) tu(a, [['seit', .3], ['sprint', 9, 2.7]], 'alarm'); },
    knall(a) { if (a.sc || a.d < 2.4) return; if (a.z.neu > .5) tu(a, [['seit', .55], ['geh', 9, a.v]], 'neugier'); else if (a.z.mut < .4) { a.v = Math.max(a.v, 2.3); } },
    gefasst(a) { a.pn = 1; a.v = Math.max(a.v, 3.2); tu(a, [['sprint', 9, 3.3]], 'rennt'); }
  };

  /* ---------- Taktiken der Boesen ---------- */
  // lern(d): d = Abstand, in dem der Spieler sonst die Tuer schliesst. Macht er frueh zu, verstecken sie sich hinter Menschen, macht er spaet zu, rennen sie.
  const TAKTIK = {
    schild: { w: 2.5, lern: d => d > 3.4 ? 3 : 0, geht: (a, me) => me.length > 0, los(a, dt) { const m = S.actors.filter(mensch).filter(q => q.d < a.d + 1.5).sort((p, q) => q.d - p.d)[0]; if (!m) return 'sprint'; a.x0 = cl(m.x * .9 + (a.u % 2 ? .1 : -.1), -.5, .5); const ziel = m.d + .95; a.v = ziel < a.d - .15 ? Math.min(3, m.v + 1.1) : ziel > a.d ? .25 : m.v; if (m.d < 2.1) return 'angriff'; } },
    lauer: { w: 2, lern: d => d < 2.8 ? 1 : 0, geht: () => true, los(a, dt) { a.lu = (a.lu ?? rf(1.8, 3.6)) - dt; if (a.d > 6.3) { a.v = 1.5; return; } a.v = 0; a.still = true; a.tilt = cl((2 - a.lu) * .05, 0, .12) * (a.u % 2 ? 1 : -1); if (a.lu < 0) { a.still = false; a.tilt = 0; return 'sprint'; } } },
    nebenher: { w: 2, lern: d => d > 3.4 ? 1.5 : 0, geht: (a, me) => me.length > 0, los(a) { const m = S.actors.filter(mensch).sort((p, q) => Math.abs(p.d - a.d) - Math.abs(q.d - a.d))[0]; if (!m) return 'sprint'; a.x0 = m.x > 0 ? -.34 : .34; a.v = cl(m.v + (a.d - m.d - .1) * 1.2, .3, 3); a.ph += (m.ph - a.ph) * .06; if (a.d < 2.6) return 'angriff'; } },
    schwach: { w: 1.4, lern: () => 0, geht: a => a.k != 'frueh', los(a, dt) { if (a.d > 3.7) { a.v = 1.15; return; } if (!a.sw) { a.sw = 1; tu(a, [['hock', 1.3], ['steh', .5]], 'bricht zusammen'); return; } return 'angriff'; } },
    wandlaeufer: { w: 1.6, lern: d => d < 3 ? 1 : 0, geht: () => true, los(a) { a.x0 = a.u % 2 ? .86 : -.86; a.v = a.d > 5 ? 1.5 : 1.9; if (a.d < 4) { a.x0 = 0; return 'sprint'; } } },
    dunkel: { w: 1.6, lern: d => d > 3 ? 1 : 0, geht: () => true, los(a, dt) { a.du = (a.du ?? .9) - dt; if (S.blink > 0) { a.v = 5.2; a.still = false; } else { a.v = a.d > 6 ? 1.1 : .5; if (a.du < 0) { a.du = rf(.9, 1.6); fx('blink', .3); fx('snd', 'zap'); } } if (a.d < 3.2) return 'angriff'; } },
    tarnung: { w: 2, lern: d => d > 3 ? 1.5 : -.5, geht: a => a.k == 'subtil' || a.k == 'wechsel', los(a) { if (!a.ta && a.d < 6.5) { a.ta = 1; tu(a, pick([[['seit', .5], ['geh', .5, 1.5], ['huste', .9], ['geh', 9, 1.5]], [['seit', .4], ['seit', .5], ['geh', 9, 1.6]], [['steh', .5], ['nick', .5], ['geh', 9, 1.5]]]), 'tut normal'); } else if (a.d < 3) return 'angriff'; } },
    // rennt los, sobald die Tuer sich bewegt
    renner: { w: 2.4, lern: d => d > 3.2 ? 2 : 0, geht: () => true, los(a, dt) { if (a.d > 6.2) { a.v = 1.4; } else { a.v = .55; a.lu = (a.lu ?? rf(2.4, 3.6)) - dt; } if (S.cl || S.cr || a.lu < 0) { a.tk = null; tu(a, [['voll', 9, 4.6]], 'vollsprint'); return; } if (a.d < 3.1) return 'angriff'; } },
    // macht einem Menschen jede Bewegung nach, auf der anderen Seite des Flurs
    spiegelt: { w: 1.8, lern: () => 0, geht: (a, me) => me.length > 0, los(a) { const m = S.actors.filter(mensch).sort((p, q) => p.d - q.d)[0]; if (!m) return 'sprint'; a.x0 = a.x = cl(-m.x || (a.u % 2 ? .35 : -.35), -.5, .5); a.still = m.still; a.sq = m.sq || 0; a.tilt = -(m.tilt || 0); a.ph = m.ph; a.fr = m.fr; a.o = m.o == 2 ? 2 : 0; a.v = m.still ? 0 : cl(m.v + (a.d - m.d - .5) * 1.1, .3, 3); if (m.d < 2 || a.d < 2.7) { a.still = false; a.sq = a.tilt = 0; a.o = 0; return 'angriff'; } } },
    // Eins, zwei, drei, Ochs am Berg: kommt nur naeher, wenn etwas anderes ablenkt (Mensch steigt ein, Licht flackert), sonst steht es still und starrt
    ochs: { w: 1.6, lern: d => d < 3 ? 1 : 0, geht: () => true, los(a, dt) { a.oc = (a.oc ?? 1.1) - dt; const ab = S.blink > 0 || S.actors.some(q => q.in && !q.gone); if (ab || a.oc < 0) { a.still = false; a.v = 4.4; a.run = 2; a.os = (a.os || 0) + dt; if (a.os > .34) { a.os = 0; a.oc = rf(1, 1.7); } } else { a.run = 0; a.still = true; a.v = 0; a.tilt = (a.u % 2 ? 1 : -1) * .05; } if (a.d < 3.1) { a.still = false; a.tilt = 0; return 'angriff'; } } },
    koeder: { w: 2, lern: () => 0, geht: (a, me, bo) => bo.length > 1, los(a) { const p = S.actors.find(q => wesen(q) && q !== a && q.tk); if (a.u < (p ? p.u : 0) && a.d < 5.6) { a.v = 0; a.still = true; a.tilt = Math.sin(a.age * 2) * .08; a.ko = (a.ko || 0) + 1 / 60; if (a.ko > 3) { a.still = false; return 'sprint'; } } else { a.x0 = .8 * (a.u % 2 ? 1 : -1); if (a.d < 3) return 'angriff'; } } }
  };
  function greifen(b) { // Monster holt einen Menschen von hinten ein
    if (b.satt || NS.NI == 0 && S.stopNo < 3) return; const m = S.actors.find(q => mensch(q) && !S.bans.includes(q.id) && q.d < b.d && b.d - q.d < .42 && Math.abs(q.x - b.x) < .5 && q.d > 2 && !q.gz); if (!m) return; b.satt = 1; if (R() < .35 + m.z.zaeh * .3) { b.halte = .35; m.v = 3.5; tu(m, [['sprint', 9, 3.5]], 'reisst sich los'); fx('snd', 'gasp'); return; }
    m.gz = 1; fx('snd', 'scream', .45); fx('snd', 'gasp'); fx('shake', 7); fx('buzz', [60, 30, 90]); tu(m, [['zitter', .35], ['gezerrt', 3, 6.5]], 'gezerrt'); b.halte = rf(.75, 1.1); reiz('gefasst', m);
  }

  /* ---------- Jeder Takt, jede Figur ---------- */
  function think(a, dt) {
    if (!a.z) return false; if (a.halte > 0) { a.halte -= dt; a.still = true; a.tilt = Math.sin(a.age * 60) * .03; if (a.halte <= 0) { a.still = false; a.tilt = 0; } return true; }
    if (a.evil) {
      if (a.set == 'e') { if (!(a.mo > 0)) greifen(a); return false; }
      if (a.tk && !a.sc && !(a.mo > 0)) { const r = TAKTIK[a.tk].los(a, dt); if (r) { a.tk = null; a.still = false; a.tilt = 0; if (r == 'angriff') { NS.begin(a); return true; } a.v = 3.1; fx('snd', 'rush'); } if (a.v === 0) return true; }
      return false;
    }
    while (a.rq.length && a.rq[0].at <= a.age) { const q = a.rq.shift(), f = REAKTION[q.art]; if (f && !a.gz) f(a, wer(q.src)); }
    if (a.gz) return false; const A = S.actors;
    // Platz halten: nicht ineinander laufen, hinter Langsamen bremsen oder ausweichen
    for (const b of A) if (b !== a && da(b) && !b.evil && Math.abs(b.d - a.d) < .75) { const dx = a.x - b.x; if (Math.abs(dx) < .40) { const s = dx || (a.u > b.u ? .01 : -.01); a.x0 = cl(a.x0 + Math.sign(s) * dt * 1.1, -.55, .55); if (b.d < a.d && a.d - b.d < .6 && !a.pn) { a.d += Math.min(a.v, 1.6) * dt * .55; } } }
    if (a.sc || a.d > 6.5) return false;
    // Partner: wer vorne ist, wartet
    if (a.pa && !a.pn && !a.gw) { const p = wer(a.pa); if (p && mensch(p) && p.d - a.d > 1.5 && a.d > 2.2) { a.gw = 1; tu(a, [['um', .55], ['her'], ['steh', .3], ['geh', 9, a.v]], 'wartet'); return false; } }
    // Hoeflich: andere zuerst
    if (!a.vg && !a.pn && a.d < 2.7 && R() < a.z.hoef * dt * 6) { const p = A.find(b => mensch(b) && b !== a && Math.abs(b.d - a.d) < .9 && !b.vg); if (p) { a.vg = p.vg = 1; tu(a, [['nick', .55], ['steh', .35], ['geh', 9, a.v]], 'laesst vor'); p.v = Math.max(p.v, 1.9); return false; } }
    // Neugier: offene Tuer im Flur
    if (!a.ng && a.z.neu > .45) { const w = S.doorways.find(q => q.p > .2 && !q.u && Math.abs(a.d - (3.75 + q.i * 3)) < .7); if (w) { a.ng = 1; a.sd = w.q; tu(a, [['hin', .8], ['geh', 9, a.v * 1.3]], 'schaut'); } }
    return false;
  }

  /* ---------- Tuer ist zu: was draussen passiert ---------- */
  const NACHHER = {
    boese: [a => { tu(a, [['sprint', .1, 2], ['horch', 2.2]], 'horcht'); }, a => { tu(a, [['steh', .4], ['neig', 2.6]], 'starrt'); fx('snd', 'knock', 3); }, a => { tu(a, [['rueckzug', 3, 2.6]], 'zurueck'); fx('snd', 'laugh'); }, a => { a.hit = 0; tu(a, [['anlauf', .8, 2.2], ['voll', 9, 5]], 'rammt die tuer'); a.v = 5; }, a => { tu(a, [['gleit', 9, 1.6]], 'gleitet heran'); a.v = 1.6; }, a => { fx('snd', 'halt'); tu(a, [['steh', 3]], 'ruft'); }],
    mensch: [a => { a.v = 3; tu(a, [['sprint', .1, 3], ['klopf', 3]], 'klopft'); }, a => { a.v = 4; tu(a, [['voll', .5, 4], ['klopf', 3]], 'rennt noch'); }, a => { tu(a, [['seit', .5], ['um', .3], ['voll', .01, 1], ['weg', 3, 3]], 'laeuft weg'); }, a => { tu(a, [['steh', .5], ['um', .4], ['weg', 3, 1.3]], 'geht'); }, a => { tu(a, [['seit', .5], ['um', .6], ['her'], ['hock', 1.6]], 'gibt auf'); }]
  };
  function zu() { bind(); for (const a of S.actors) { if (!da(a) || a === S.busy || !a.z || a.mo > 0 || a.gz) continue; a.tk = null; if (a.evil) { if (a.set != 'e' && R() < .55 || a.d > 6) continue; a.d < 4.5 && pick(NACHHER.boese)(a); } else if (S.actors.some(b => bose(b) && b.d < a.d + 3)) { a.v = 3.2; tu(a, [['sprint', .1, 3], ['klopf', 3]], 'klopft'); } else pick(NACHHER.mensch)(a); } }
  /* Spielstil merken */
  function merken() { bind(); const b = S.actors.filter(wesen).sort((p, q) => p.d - q.d)[0]; if (!b) return; const m = NS.save.mem = NS.save.mem || { n: 0, d: 3 }; m.n = Math.min(40, m.n + 1); m.d += (b.d - m.d) / Math.min(8, m.n); }
  return { start, think, reiz, zu, merken, tu, frei, TAKTIK, REAKTION, NACHHER };
})();
