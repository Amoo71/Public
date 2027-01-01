/* =====================================================================
   NACHTSCHACHT - INHALTE
   Alles hier ist erweiterbar: einen Eintrag anhaengen genuegt.
   Bilder: a/c_<id>.webp (3x3 Bilder: Zeile 0 normal, 1 subtil, 2 boese),
           a/f_<id>.webp (Nahaufnahme), a/h<nr>.webp (Flur)
   ===================================================================== */
window.DATA = {
  /* z = Zoomfaktor, mit dem die Figur gerendert wurde */
  residents: {
    wendt:  {name:'Herr Wendt',      whg:'4801', z:1.12},
    irma:   {name:'Irma Falk',       whg:'4703'},
    bogdan: {name:'Bogdan',          whg:'KG 2', z:1.14},
    lena:   {name:'Lena',            whg:'4410'},
    osman:  {name:'Osman Aydın',     whg:'4206', z:1.12},
    vera:   {name:'Dr. Vera Lind',   whg:'4101', z:1.03},
    tomasz: {name:'Tomasz',          whg:'3908'},
    gerda:  {name:'Gerda Pohl',      whg:'3702'},
    nadia:  {name:'Nadia',           whg:'3611', z:1.05},
    pohl:   {name:'Der alte Pohl',   whg:'3702'},
    mirko:  {name:'Mirko',           whg:'3304', z:1.06},
    ayla:   {name:'Ayla',            whg:'3209'},
    kessler:{name:'Kessler',         whg:'3001'},
    rosa:   {name:'Rosa Marin',      whg:'2807', z:1.14},
    jonas:  {name:'Jonas',           whg:'2605', z:1.2},
    hilde:  {name:'Hilde Sauer',     whg:'2402'},
    emil:   {name:'Emil Okoro',      whg:'2210'},
    carla:  {name:'Carla',           whg:'2106'},
    ivan:   {name:'Ivan',            whg:'1904', z:1.08},
    mai:    {name:'Oma Mai',         whg:'1703'},
    ruben:  {name:'Ruben',           whg:'1508', z:1.05},
    sofia:  {name:'Sofia',           whg:'1302', z:1.2},
    dieter: {name:'Hausmeister Krug',whg:'0001'},
    klara:  {name:'Klara Voss',      whg:'0907'},
    albert: {name:'Albert Rune',     whg:'0603'},
    /* human:1 = immer ein Mensch, kommt nie als Faelschung */
    mara:   {name:'Mara',            whg:'1111', human:1},
    levin:  {name:'Levin',           whg:'2002', human:1}
  },

  /* WESEN. z = Zoom des Renders, speed = Tempo in m/s */
  entities: {
    kriecher:{name:'KRIECHER', z:1, speed:2.5}, langer:{name:'DER LANGE', z:1.42, speed:1.8},
    nasse:{name:'DIE NASSE', z:1, speed:2.7}, vieler:{name:'VIELER', z:1.25, speed:2.0},
    spinne:{name:'DIE SPINNE', z:1.28, speed:2.8}, vielhand:{name:'HANDRAD', z:1.12, speed:2.5}, maul:{name:'DAS MAUL', z:1.10, speed:2.2},
    krake:{name:'KRAKENBRAUT', z:1.12, speed:2.1}, huf:{name:'DER HUF', z:1.16, speed:2.4}, augen:{name:'DER AUGENBALL', z:1.10, speed:2.2},
    motte:{name:'DIE MOTTE', z:1.22, speed:2.6}, marionette:{name:'MARIONETTE', z:1.22, speed:2.5}, wurzel:{name:'DER WURZLER', z:1.30, speed:1.8},
    knochen:{name:'BEINHAUS', z:1.18, speed:2.3}, schlange:{name:'NATTER', z:1.16, speed:2.6}, kopf:{name:'KOPFBERG', z:1.05, speed:1.9},
    katze:{name:'WEISSE KATZE', z:1.2, speed:2.5}, egel:{name:'DER EGEL', z:1.1, speed:2.0}, fernseher:{name:'KANAL 0', z:1.22, speed:2.3}
  },
  /* Woran man es haette sehen koennen (Todesbildschirm) */
  spur: {spinne:'Aus dem Rücken ragten Beine.', katze:'Unter der Mütze waren keine Ohren. Darüber schon.', vielhand:'Zwei Arme. Und dann noch zwei.', egel:'Der Mund war rund. Und voller Zähne.', maul:'Der Mantel hatte Zähne.', krake:'Eine Hand hatte keine Finger. Nur Saugnäpfe.', fernseher:'Auf dem Kopf suchte etwas Empfang.', huf:'Keine Schuhe. Hufe.', augen:'Die Wangen haben geblinzelt.', motte:'Der Mantel hatte Flügel.', marionette:'Jemand hielt die Fäden.', wurzel:'Aus dem Kopf wuchsen Zweige.', knochen:'Die Finger waren blanke Knochen.', schlange:'Die Zunge reichte bis zum Bauch.', kopf:'Auf der Schulter saß noch ein Gesicht.', kriecher:'Es lief auf den Händen.', langer:'Kein Mensch ist so groß.', nasse:'Sie kam von der Decke.', vieler:'Es waren mehrere.'},
  /* Wer wird was. Das Vorzeichen am Menschen passt zum Wesen. */
  morph: {irma:'spinne',klara:'spinne',kessler:'katze',bogdan:'vielhand',rosa:'egel',ruben:'maul',albert:'maul',ayla:'krake',carla:'fernseher',pohl:'huf',emil:'huf',gerda:'augen',tomasz:'augen',nadia:'motte',vera:'motte',sofia:'marionette',osman:'marionette',dieter:'wurzel',jonas:'wurzel',wendt:'knochen',hilde:'knochen',lena:'schlange',ivan:'schlange',mirko:'kopf',mai:'kopf'},

  halls: [
    {name:'Plattenbau', wet:1}, {name:'Alte Tapete'}, {name:'Krankenstation', wet:1}, {name:'Keller', wet:1},
    {name:'Hotel Abendrot'}, {name:'Rohbau', doors:0}, {name:'Überflutet', wet:1, drip:1}, {name:'Kindergarten', wet:1, toy:1},
    {name:'Notbeleuchtung', wet:1}, {name:'Kapelle'}, {name:'Waschküche', wet:1, drip:1}, {name:'Nordflügel', wet:1, left:0},
    {name:'Zugewachsen', wet:1}, {name:'Archiv'}, {name:'Schneiderei'}, {name:'Schlachthaus', wet:1, drip:1},
    {name:'Schlafsaal'}, {name:'Maschinenraum', wet:1}, {name:'Trauerhalle', wet:1}, {name:'Dreizehn', wet:1}
  ],

  /* PAKETE: wer kommt, in welchem Abstand, woher.
     k: 'gut' | 'voll' (kommt schon verwandelt) | 'frueh' (verwandelt sich weit hinten) | 'wechsel' (kurz vor der Tuer)
        | 'subtil' (erst im letzten Moment) | '<id eines Wesens>'.  Boese haben IMMER ein sichtbares Vorzeichen.
     t: Sekunden nach Tueroeffnung, v: Tempo, x: seitlich, via: 'flur'|'tuer'|'decke', halt: [Abstand, Sekunden] */
  patterns: {
    solo:[{k:'gut'}], eilig:[{k:'gut',v:2.4}], zoegert:[{k:'gut',halt:[4.6,1.6]}], seitentuer:[{k:'gut',via:'tuer'}],
    paar:[{k:'gut',x:-.28},{k:'gut',x:.3,t:.35}], paar_plus:[{k:'gut',x:-.28},{k:'gut',x:.3,t:.35},{k:'gut',t:2.2}],
    drei:[{k:'gut'},{k:'gut',t:1.6,x:.2},{k:'gut',t:3.3,x:-.2}], tuer_paar:[{k:'gut',via:'tuer'},{k:'gut',via:'tuer',t:1.1}],
    voll:[{k:'voll'}], frueh:[{k:'frueh'}], wechsel:[{k:'wechsel'}], subtil:[{k:'subtil'}],
    frueh_tuer:[{k:'frueh',via:'tuer'}], wechsel_tuer:[{k:'wechsel',via:'tuer'}],
    gut_frueh:[{k:'gut',v:1.7},{k:'frueh',t:1.9}], paar_falle:[{k:'gut',x:-.28},{k:'gut',x:.3,t:.35},{k:'wechsel',t:2.0}],
    paar_sub:[{k:'gut',x:-.25},{k:'wechsel',x:.28,t:1.2}], drei_falle:[{k:'gut'},{k:'gut',t:1.5,x:.2},{k:'frueh',t:2.9}],
    verfolger:[{k:'gut',v:2.5},{k:'kriecher',t:1.15,v:2.55}], verfolger2:[{k:'gut',v:2.2,via:'tuer'},{k:'katze',t:1.6,v:2.45}],
    doppelboese:[{k:'frueh',x:-.3},{k:'frueh',x:.3,t:.9}], katze:[{k:'katze',halt:[7,1.4]}], spinne:[{k:'spinne',via:'decke',v:1.9}],
    decke:[{k:'nasse',via:'decke',v:1.9}], gut_decke:[{k:'gut',v:1.5},{k:'spinne',via:'decke',t:1.9,v:1.9}], langer:[{k:'langer'}], egel:[{k:'egel'}],
    kriecher:[{k:'kriecher',t:1.2}], zwilling:[{k:'wechsel',x:-.3},{k:'gut',x:.3,same:1}], zwilling2:[{k:'subtil',x:.3,t:.5},{k:'gut',x:-.3,same:1}],
    starr:[{k:'langer',starr:1,d:10}], starr_gut:[{k:'marionette',starr:1,d:10.5},{k:'gut',t:1.1,x:.34,v:2.1}],
    leer:[], steht:[{k:'langer',halt:[8.5,99]}],
    finale:[{k:'gut',v:2.3},{k:'gut',v:2.3,t:.9,x:.25},{k:'kopf',t:2.3,v:2.3}]
  },

  /* reveal = Abstand, ab dem man Farben sieht. shift = Verwandlung. twitch = Dauer der Verwandlung (Reaktionszeit!).
     rush = Angriffstempo. door = Schliesszeit. need = Anteil, der mindestens runter muss */
  nights: [
    {reveal:6.4, shift:3.9, twitch:.70, rush:2.3, door:.30, need:.5,  minis:0, scare:.18, stops:8,  first:['solo','frueh','seitentuer','wechsel'], deck:{solo:1,paar:2,frueh:1,verfolger:1,leer:1,voll:1}},
    {reveal:5.9, shift:3.6, twitch:.62, rush:2.6, door:.31, need:.55, minis:1, scare:.25, stops:10, first:['paar_plus','frueh_tuer'], deck:{solo:1,zoegert:1,tuer_paar:1,subtil:1,wechsel:2,paar_falle:1,verfolger2:1,gut_frueh:1,leer:1,drei:1,zwilling:1}},
    {reveal:5.4, shift:3.45, twitch:.58, rush:2.8, door:.31, need:.55,  minis:2, scare:.32, stops:12, first:['solo','spinne'], deck:{seitentuer:1,eilig:1,subtil:1,paar_sub:1,wechsel_tuer:1,frueh:1,drei_falle:1,katze:1,verfolger:1,steht:1,paar:1,wechsel:1,starr:1,zwilling:1}},
    {reveal:4.8, shift:3.1, twitch:.50, rush:3.2, door:.33, need:.6,  minis:2, scare:.38, stops:13, first:['drei'], deck:{eilig:1,zoegert:1,doppelboese:1,paar_sub:1,wechsel:1,wechsel_tuer:1,gut_decke:1,gut_frueh:1,drei_falle:1,kriecher:1,paar_falle:1,egel:1,tuer_paar:1,starr_gut:1,zwilling:1}},
    {reveal:4.5, shift:2.9, twitch:.46, rush:3.5, door:.33, need:.65, minis:3, scare:.45, stops:15, first:['zoegert','subtil'], last:'finale', deck:{eilig:1,paar:1,subtil:1,doppelboese:1,paar_sub:1,wechsel:2,wechsel_tuer:1,gut_decke:1,drei_falle:1,langer:1,verfolger2:1,paar_falle:1,starr_gut:1,zwilling2:1,starr:1}}
  ],

  /* GEGENSTAENDE von guten Bewohnern. w = Haeufigkeit */
  items: {
    lampe:  {w:4, name:'LAMPE',   info:'Alles in Farbe'},
    salz:   {w:3, name:'SALZ',    info:'Hält sie auf'},
    uhr:    {w:3, name:'UHR',     info:'Zeitlupe'},
    spiegel:{w:3, name:'SPIEGEL', info:'Zeigt das Böse'},
    oel:    {w:2, name:'ÖL',      info:'Tür schneller'},
    radio:  {w:2, name:'RADIO',   info:'Lockt sie weg'},
    werkzeug:{w:2, min:1, name:'WERKZEUG', info:'Repariert Tür und Glas'},
    siegel: {w:1, name:'SIEGEL',  info:'Extraleben'}
  },

  /* AUFZUEGE. Bilder: d<nr> Tuer, p<nr> Leiste, l<nr> Sturz, s<nr> Schwelle */
  lifts: [
    {name:'STAHL', cost:0, led:'#ffb13d'}, {name:'HOLZ', cost:120, led:'#ffc76b'}, {name:'KLINIK', cost:180, led:'#7df0c0'}, {name:'GITTER', cost:240, led:'#ffb13d'},
    {name:'TRESOR', cost:320, led:'#9fd0ff'}, {name:'HOTEL', cost:400, led:'#ffd27a'}, {name:'BEICHTE', cost:500, led:'#ff8d5c'}, {name:'FLEISCH', cost:650, led:'#ff5340'},
    {name:'GOLD', cost:900, led:'#ffe08a'}, {name:'NR. 13', cost:1300, led:'#ff2b1c'}
  ],
  upgrades: {
    motor: {name:'MOTOR', info:'Tür schneller', cost:[100,220,400]},
    tasche:{name:'FACH',  info:'Start-Item',    cost:[150,350]},
    bonus: {name:'LOHN',  info:'+20 % Münzen',  cost:[150,300,600]}
  },
  coins: {mensch:2, abwehr:1, knapp:2, nacht:12, extra:3, perfekt:12, mini:3}
};
