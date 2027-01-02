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
    norbert: {name:'Dr. Norbert Hain', whg:'4612', z:1.05},
    elsa: {name:'Schwester Elsa', whg:'4519'},
    viktor: {name:'Viktor Uhlig', whg:'4307', z:1.05},
    magda: {name:'Witwe Magda', whg:'4013'},
    henrik: {name:'Käpt’n Henrik', whg:'3814', z:1.05},
    yusuf: {name:'Yusuf', whg:'3520'},
    agnes: {name:'Agnes Krahl', whg:'3405'},
    lothar: {name:'Förster Lothar', whg:'3118', z:1.22},
    greta: {name:'Greta', whg:'2911'},
    igor: {name:'Igor', whg:'2716', z:1.06},
    paula: {name:'Paula', whg:'2503'},
    rolf: {name:'Rolf Becker', whg:'2308'},
    tilda: {name:'Tilda Moos', whg:'2009'},
    kofi: {name:'Kofi', whg:'1817', z:1.1},
    bianca: {name:'Bianca', whg:'1612'},
    zoran: {name:'Zoran', whg:'1410'},
    lin: {name:'Lin Zhao', whg:'1205'},
    otto: {name:'Opa Otto', whg:'0801'},
    /* human:1 = immer ein Mensch, kommt nie als Faelschung */
    mara:   {name:'Mara',            whg:'1111', human:1},
    levin:  {name:'Levin',           whg:'2002', human:1}
  },

  /* WESEN. z = Zoom des Renders, speed = Tempo in m/s */
  entities: {
    kriecher:{name:'KRIECHER', z:1, speed:2.5}, langer:{name:'DER LANGE', z:1.42, speed:1.8},
    nasse:{name:'DIE NASSE', z:1, speed:2.7}, vieler:{name:'VIELER', z:1.25, speed:2.0},
    spinne:{name:'DIE SPINNE', z:1.28, speed:2.8}, vielhand:{name:'HANDRAD', z:1.30, speed:2.5}, maul:{name:'DAS MAUL', z:1.10, speed:2.2},
    krake:{name:'KRAKENBRAUT', z:1.12, speed:2.1}, huf:{name:'DER HUF', z:1.16, speed:2.4}, augen:{name:'DER AUGENBALL', z:1.10, speed:2.2},
    motte:{name:'DIE MOTTE', z:1.34, speed:2.6}, marionette:{name:'MARIONETTE', z:1.22, speed:2.5}, wurzel:{name:'DER WURZLER', z:1.30, speed:1.8},
    knochen:{name:'BEINHAUS', z:1.18, speed:2.3}, schlange:{name:'NATTER', z:1.16, speed:2.6}, kopf:{name:'KOPFBERG', z:1.05, speed:1.9},
    katze:{name:'WEISSE KATZE', z:1.2, speed:2.5}, egel:{name:'DER EGEL', z:1.1, speed:2.0}, fernseher:{name:'KANAL 0', z:1.22, speed:2.3},
    uhrwerk:{name:'DAS UHRWERK', z:1.28, speed:2.2},
    kerze:{name:'WACHSFRAU', z:1.14, speed:2.0},
    kraehe:{name:'DIE KRÄHE', z:1.42, speed:2.8},
    pilz:{name:'SPORENMANN', z:1.28, speed:1.9},
    nagel:{name:'NAGELKOPF', z:1.12, speed:2.5},
    schere:{name:'FRAU SCHNITT', z:1.18, speed:2.7},
    krabbe:{name:'DIE KRABBE', z:1.36, speed:2.6},
    hirsch:{name:'HIRSCHGOTT', z:1.52, speed:2.3},
    scherbe:{name:'SCHERBE', z:1.14, speed:2.5},
    qualle:{name:'DIE QUALLE', z:1.14, speed:2.0},
    blume:{name:'DIE BLÜTE', z:1.34, speed:2.1},
    blasen:{name:'DIE BLASE', z:1.02, speed:1.9}
  },
  /* CHARAKTERZUEGE: tempo (Faktor), reakt (Sekunden bis zur Reaktion), mut, hoef(lichkeit), neu(gier), zaeh (0 bis 1) */
  zuege: {
    alt: {tempo:.72, reakt:.85, zaeh:.2, hoef:.5}, flink: {tempo:1.22, reakt:.25}, aengstlich: {mut:.15, reakt:.3, hoef:.1}, mutig: {mut:.9, zaeh:.8}, hoeflich: {hoef:.85}, neugierig: {neu:.9}, muede: {tempo:.85, reakt:.8},
    stur: {hoef:0, mut:.65, neu:0}, kraeftig: {zaeh:.95, mut:.7}, nervoes: {reakt:.18, mut:.3, tempo:1.1}, betrunken: {tempo:.9, reakt:.95, mut:.8}, ruhig: {mut:.6, reakt:.5}
  },
  zug: {norbert:['ruhig', 'stur'], elsa:['flink', 'ruhig'], viktor:['alt', 'hoeflich'], magda:['alt', 'aengstlich'], henrik:['kraeftig', 'stur'], yusuf:['hoeflich', 'ruhig'], agnes:['stur', 'neugierig'], lothar:['mutig', 'kraeftig'], greta:['neugierig', 'flink'], igor:['mutig', 'stur'], paula:['flink', 'nervoes'], rolf:['muede', 'hoeflich'], tilda:['alt', 'neugierig'], kofi:['flink', 'hoeflich'], bianca:['nervoes', 'stur'], zoran:['betrunken', 'mutig'], lin:['nervoes', 'flink'], otto:['alt', 'muede'], wendt:['ruhig','hoeflich'], irma:['alt','stur'], bogdan:['kraeftig'], lena:['nervoes'], osman:['hoeflich'], vera:['stur','flink'], tomasz:['muede'], gerda:['alt','neugierig'], nadia:['flink','mutig'], pohl:['alt','hoeflich'], mirko:['ruhig'], ayla:['aengstlich'], kessler:['nervoes'], rosa:['hoeflich','neugierig'], jonas:['flink'], hilde:['alt','aengstlich'], emil:['alt','mutig'], carla:['stur'], ivan:['betrunken'], mai:['alt','neugierig'], ruben:['mutig','kraeftig'], sofia:['aengstlich'], dieter:['muede','kraeftig'], klara:['stur','nervoes'], albert:['ruhig','alt'], mara:['ruhig','flink'], levin:['mutig','flink']},
  /* DREHBUECHER: wie sich jemand verhaelt. Jeder Schritt: [was, Sekunden, Wert]
     geh/sprint/schleich (Tempo), steh, um (umdrehen, Ruecken zu uns), her (zu uns drehen), weg (weggehen, Tempo), rueckwaerts (Ruecken zu uns, kommt naeher),
     seit (zur Seite schauen), neig (Kopf/Koerper kippt langsam), zitter, torkel, flitz (seitlich zur anderen Wand), sprung (Licht aus, ploetzlich naeher), hock (sackt zusammen), lach, huste
     w = Haeufigkeit, wer: 'gut', 'boese' oder 'alle' */
  scripts: {
    normal:      {w:30, wer:'alle',  s:[]},
    abgewandt:   {w:2, wer:'alle',  s:[['um',.9],['her'],['geh',9,1.7]]},
    langsam_um:  {w:1, wer:'alle',  s:[['um',2.6],['seit',.9],['her'],['geh',9,1.5]]},
    geht_weg:    {w:1, wer:'gut',   s:[['weg',1.1,1],['um',.4],['her'],['sprint',9,2.7]]},
    vergessen:   {w:1, wer:'gut',   s:[['geh',.9,1.5],['steh',.4],['um',.25],['weg',.9,1.5],['um',.3],['her'],['sprint',9,2.9]]},
    sprint:      {w:4, wer:'alle',  s:[['steh',.7],['sprint',9,3.1]]},
    stop_sprint: {w:3, wer:'alle',  s:[['geh',.8,1.4],['steh',1.1],['sprint',9,3.2]]},
    umblicken:   {w:1, wer:'gut',   s:[['geh',.9,1.4],['seit',.5],['geh',9,1.9]]},
    verfolgt:    {w:1, wer:'gut',   s:[['sprint',.7,3],['um',.45],['her'],['sprint',.8,3],['um',.3],['her'],['sprint',9,3.1]]},
    torkelt:     {w:2, wer:'alle',  s:[['torkel',2.2,1.1],['steh',.4],['torkel',9,1.3]]},
    hustet:      {w:1, wer:'gut',   s:[['geh',.9,1.3],['huste',1.2],['geh',9,1.5]]},
    erschoepft:  {w:1, wer:'gut',   s:[['sprint',.9,2.8],['hock',1.1],['geh',9,1.4]]},
    ruckt:       {w:6, wer:'boese', s:[['geh',.35,2.6],['steh',.55],['geh',.25,3.2],['steh',.8],['geh',.3,3.2],['zitter',.5],['sprint',9,2.9]]},
    starrt:      {w:6, wer:'boese', s:[['geh',.6,1.3],['neig',1.8],['sprint',9,3.3]]},
    rueckwaerts: {w:2, wer:'boese', s:[['um',.5],['rueckwaerts',1.5,1.2],['steh_um',.5],['rueckwaerts',.5,4],['her'],['zitter',.4],['sprint',9,3]]},
    wand:        {w:3, wer:'boese', s:[['flitz',.35],['steh',.5],['flitz',.3],['steh',.3],['flitz',.3],['sprint',9,2.8]]},
    licht:       {w:5, wer:'boese', s:[['steh',1.1],['sprung',.4,2.2],['steh',.9],['sprung',.4,1.8],['neig',.7],['geh',9,2]]},
    lockt:       {w:1, wer:'boese', s:[['um',1],['lach',.9],['weg',1,1.2],['um',.5],['her'],['sprint',9,3.4]]},
    nachahmer:   {w:3, wer:'boese', s:[['geh',.7,1.4],['seit',.5],['steh',.6],['seit',.15],['seit',.15],['seit',.15],['zitter',.4],['sprint',9,3]]},
    zusammenbruch:{w:3,wer:'boese', s:[['geh',.8,1.2],['hock',1.5],['sprung',.35,1.2],['sprint',9,3.2]]},
    /* 1.9: voll = Vollsprint, gleit = kommt naeher, ohne die Beine zu bewegen, ruck = Einzelbild, friert dazwischen ein, rueckrenn = rennt mit dem Ruecken zu uns her,
       schlang = in Schlangenlinien, huepf = huepft, atme = steht und atmet schwer, anlauf = geht rueckwaerts und holt Schwung, seitlauf = seitlich an der Wand entlang */
    vollsprint:  {w:4, wer:'gut',   s:[['steh',.5],['voll',9,4.5]]},
    spaet_dran:  {w:3, wer:'gut',   s:[['geh',.8,1.5],['seit',.35],['voll',9,4.3]]},
    etappen:     {w:2, wer:'gut',   s:[['voll',.7,4.1],['atme',.9],['voll',.6,4.1],['atme',.7],['geh',9,1.7]]},
    beschwipst:  {w:1, wer:'gut',   s:[['schlang',2.4,1.7],['lach',.5],['geh',9,1.6]]},
    froehlich:   {w:2, wer:'gut',   s:[['huepf',2.2,1.9],['geh',9,1.7]]},
    drueckt_sich:{w:2, wer:'gut',   s:[['zurwand',.5],['seitlauf',1.5,1.1],['geh',9,1.9]]},
    voll_boese:  {w:6, wer:'boese', s:[['starr',1.3],['voll',9,4.5]]},
    stopp_voll:  {w:5, wer:'boese', s:[['voll',.45,4.2],['starr',.9],['voll',.35,4.2],['starr',.7],['voll',9,4.5]]},
    gleitet:     {w:5, wer:'boese', s:[['starr',.6],['gleit',2.2,1.5],['neig',.6],['gleit',9,2.3]]},
    einzelbild:  {w:5, wer:'boese', s:[['ruck',2.6,2.3],['zitter',.4],['ruck',9,3]]},
    rueckrennt:  {w:4, wer:'boese', s:[['um',.9],['rueckrenn',1.1,3.6],['steh_um',.4],['rueckrenn',9,3.8]]},
    anlauf:      {w:4, wer:'boese', s:[['geh',.7,1.5],['starr',.5],['anlauf',.9,1.5],['atme',.6],['voll',9,4.6]]},
    schlange:    {w:3, wer:'boese', s:[['starr',.5],['schlang',9,3]]},
    huepfer:     {w:3, wer:'boese', s:[['huepf',1.7,1.9],['starr',.8],['huepf',9,3]]},
    krabbelwand: {w:3, wer:'boese', s:[['zurwand',.4],['seitlauf',1.2,2.1],['flitz',.3],['seitlauf',.8,2.1],['voll',9,4.2]]},
    atmet:       {w:3, wer:'boese', s:[['geh',.8,1.4],['atme',1.8],['sprung',.35,1.6],['voll',9,4.2]]},
    winkt_nach:  {w:2, wer:'boese', s:[['um',.7],['weg',.8,1.3],['starr',.4],['rueckrenn',9,3.8]]}
  },
  /* Woran man es haette sehen koennen (Todesbildschirm) */
  spur: {uhrwerk:'Am Hinterkopf steckte ein Schlüssel zum Aufziehen.', kerze:'Auf den Schultern brannten Kerzen.', kraehe:'Aus dem Kragen wuchsen Federn.', pilz:'An der Schulter wuchsen Pilze.', nagel:'Im Kopf steckten Nägel.', schere:'Die Finger waren Klingen.', krabbe:'Eine Hand war eine Schere.', hirsch:'Das war kein Hut. Das war ein Geweih.', scherbe:'Das Gesicht hatte Sprünge.', qualle:'Von den Händen hingen Fäden.', blume:'Mitten durchs Gesicht lief eine Naht.', blasen:'Die Haut warf Blasen.', spinne:'Aus dem Rücken ragten Beine.', katze:'Unter der Mütze waren keine Ohren. Darüber schon.', vielhand:'Zwei Arme. Und dann noch zwei.', egel:'Der Mund war rund. Und voller Zähne.', maul:'Der Mantel hatte Zähne.', krake:'Eine Hand hatte keine Finger. Nur Saugnäpfe.', fernseher:'Auf dem Kopf suchte etwas Empfang.', huf:'Keine Schuhe. Hufe.', augen:'Die Wangen haben geblinzelt.', motte:'Der Mantel hatte Flügel.', marionette:'Jemand hielt die Fäden.', wurzel:'Aus dem Kopf wuchsen Zweige.', knochen:'Die Finger waren blanke Knochen.', schlange:'Die Zunge reichte bis zum Bauch.', kopf:'Auf der Schulter saß noch ein Gesicht.', kriecher:'Es lief auf den Händen.', langer:'Kein Mensch ist so groß.', nasse:'Sie kam von der Decke.', vieler:'Es waren mehrere.'},
  doppelt: 'Der war doch schon im Aufzug.', rache: 'Du hast ihn oben stehen lassen.',
  /* Wer wird was. Das Vorzeichen am Menschen passt zum Wesen. */
  morph: {irma:'spinne',klara:'spinne',kessler:'katze',bogdan:'vielhand',rosa:'egel',ruben:'maul',albert:'maul',ayla:'krake',carla:'fernseher',pohl:'huf',emil:'huf',gerda:'augen',tomasz:'augen',nadia:'motte',vera:'motte',sofia:'marionette',osman:'marionette',dieter:'wurzel',jonas:'wurzel',wendt:'knochen',hilde:'knochen',lena:'schlange',ivan:'schlange',mirko:'kopf',mai:'kopf',norbert:'schere',elsa:'nagel',viktor:'uhrwerk',magda:'kerze',henrik:'krabbe',yusuf:'pilz',agnes:'kraehe',lothar:'hirsch',greta:'blume',igor:'scherbe',paula:'qualle',rolf:'blasen',tilda:'pilz',kofi:'kraehe',bianca:'blume',zoran:'hirsch',lin:'schere',otto:'uhrwerk'},

  /* HAEUSER: fuenf Naechte je Haus. halls = welche Flure es gibt, neu = welche Seltsamkeit hier dazukommt (bleibt danach im Spiel), deck = zusaetzliche Muster */
  haeuser: [
    {name:'PLATTENBAU',       halls:[0,1,3,5,10,11],   neu:'atem',     deck:{}},
    {name:'HOTEL ABENDROT',   halls:[4,1,14,16,18,10], neu:'spiegel',  deck:{zwilling:1}},
    {name:'KLINIK',           halls:[2,8,16,11,13,10], neu:'geister',  deck:{starr:1,steht:1}},
    {name:'ZWILLINGSTÜRME',   halls:[1,7,0,14,13,16],  neu:'rolle',    deck:{zwilling:2,zwilling2:1}},
    {name:'DER SILO',         halls:[17,3,5,8,6,10],   neu:'vhs',      deck:{kriecher:1,verfolger:1}},
    {name:'DER SCHIEFE TURM', halls:[12,1,9,13,7,0],   neu:'schief',   deck:{paar_sub:1,starr_gut:1}},
    {name:'STAPELHAUS',       halls:[5,11,17,15,14,8], neu:'kopf',     deck:{gedraenge:1,decke:1}},
    {name:'KATHEDRALE',       halls:[9,18,13,12,19,16],neu:'negativ',  deck:{doppelboese:1,langer:1}},
    {name:'DIE BAUSTELLE',    halls:[5,17,15,3,6,12],  neu:'kopf',     deck:{verfolger2:1,gut_decke:1,spinne:1}},
    {name:'NR. 13',           halls:[19,15,18,9,6,2],  neu:'rolle',    deck:{doppelboese:1,zwilling2:1,gedraenge:1,egel:1}}
  ],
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
    lieb:[{k:'lieb'}], lieb_gut:[{k:'gut',v:1.6},{k:'lieb',t:2.6}], gedraenge:[{k:'gut',x:-.3},{k:'wechsel',x:.05,t:.5},{k:'gut',x:.35,t:1.0},{k:'frueh',t:2.4}], schlange4:[{k:'gut'},{k:'gut',t:1.1},{k:'subtil',t:2.1,x:.2},{k:'gut',t:3.4,x:-.2}],
    leer:[], steht:[{k:'langer',halt:[8.5,99]}],
    finale:[{k:'gut',v:2.3},{k:'gut',v:2.3,t:.9,x:.25},{k:'kopf',t:2.3,v:2.3}]
  },

  /* reveal = Abstand, ab dem man Farben sieht. shift = Verwandlung. twitch = Dauer der Verwandlung (Reaktionszeit!).
     rush = Angriffstempo. door = Schliesszeit. need = Anteil, der mindestens runter muss */
  nights: [
    {reveal:5.76, shift:3.432, twitch:0.56, rush:2.691, door:0.318, need:0.64,  minis:0, scare:0.28, stops:9,  first:['solo','frueh','seitentuer','wechsel'], deck:{solo:1,paar:2,frueh:1,verfolger:1,leer:1,voll:1,lieb:1}},
    {reveal:5.31, shift:3.168, twitch:0.496, rush:3.042, door:0.329, need:0.69, minis:1, scare:0.35, stops:11, first:['paar_plus','frueh_tuer'], deck:{solo:1,zoegert:1,tuer_paar:1,subtil:1,wechsel:2,paar_falle:1,verfolger2:1,gut_frueh:1,leer:1,drei:1,zwilling:1,lieb_gut:1,gedraenge:1}},
    {reveal:4.86, shift:3.036, twitch:0.464, rush:3.276, door:0.329, need:0.69,  minis:2, scare:0.42, stops:13, first:['solo','spinne'], deck:{seitentuer:1,eilig:1,subtil:1,paar_sub:1,wechsel_tuer:1,frueh:1,drei_falle:1,katze:1,verfolger:1,steht:1,paar:1,wechsel:1,starr:1,zwilling:1,lieb:1,gedraenge:1,schlange4:1}},
    {reveal:4.32, shift:2.728, twitch:0.4, rush:3.744, door:0.35, need:0.74,  minis:2, scare:0.48, stops:14, first:['drei'], deck:{eilig:1,zoegert:1,doppelboese:1,paar_sub:1,wechsel:1,wechsel_tuer:1,gut_decke:1,gut_frueh:1,drei_falle:1,kriecher:1,paar_falle:1,egel:1,tuer_paar:1,starr_gut:1,zwilling:1,lieb_gut:1,gedraenge:1,schlange4:1}},
    {reveal:4.05, shift:2.552, twitch:0.368, rush:4.095, door:0.35, need:0.79, minis:3, scare:0.55, stops:16, first:['zoegert','subtil'], last:'finale', deck:{eilig:1,paar:1,subtil:1,doppelboese:1,paar_sub:1,wechsel:2,wechsel_tuer:1,gut_decke:1,drei_falle:1,langer:1,verfolger2:1,paar_falle:1,starr_gut:1,zwilling2:1,starr:1,lieb:1,gedraenge:1,schlange4:1}}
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
