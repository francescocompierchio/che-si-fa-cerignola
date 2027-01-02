"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const genera=require("../genera_pagine_eventi.js");
const u=require("../event-tools.js");
const titoloCampione={titolo:"Cerignola | DJ Set",citta:"Cerignola",dataInizio:"2026-12-11"};
const idOriginale=u.id(titoloCampione),chiaveOriginale=u.key(titoloCampione);
assert.equal(u.titoloVisibile(titoloCampione),"DJ Set");
assert.equal(u.titoloVisibile({titolo:" DJ | Live",citta:"Cerignola"})," DJ | Live");
assert.equal(u.titoloVisibile({titolo:"TRANI| Concerto",citta:"Trani"}),"Concerto");
assert.equal(u.titoloVisibile({titolo:"Trani | ",citta:"Trani"}),"Trani | ");
assert.equal(u.id(titoloCampione),idOriginale);
assert.equal(u.key(titoloCampione),chiaveOriginale);
const eveningSample={tipoContenuto:"evento",dataInizio:"2026-11-26",dataFine:"2026-11-26",categoria:"Locali & Serate",titolo:"DJ set",dataTesto:"Ore 21:00"};
assert.ok(u.tonight(eveningSample,"2026-11-26"));
assert.ok(!u.tonight(eveningSample,"2026-11-27"));
assert.ok(!u.tonight({...eveningSample,dataFine:"2026-12-05"},"2026-11-26"));
assert.ok(u.tonight({...eveningSample,titolo:"Laboratorio natalizio per bambini",dataTesto:"dalle ore 17:00 alle 20:00"},"2026-11-26"));
assert.ok(!u.evening({...eveningSample,titolo:"Laboratorio natalizio per bambini",dataTesto:"dalle ore 17:00 alle 20:00"}));
assert.ok(!u.tonight({...eveningSample,titolo:"Laboratorio natalizio per bambini",dataTesto:"dalle ore 15:00 alle 17:00"},"2026-11-26"));
assert.ok(!u.tonight({...eveningSample,titolo:"Pranzo",dataTesto:"Ore 12:30"},"2026-11-26"));
assert.ok(u.tonight({...eveningSample,dataFine:"2026-12-05",descrizione:"Tutte le sere"},"2026-11-27"));
// Fonti ufficiali: le due edizioni di Barletta ricevono solo dati confermati.
{
 const {revisiona}=require("../agenda-editoriale.js");
 const examples=[
  [{titolo:"Concerto di Largo Ariosto del 5 gennaio 2027, ci sarà Anna Tatangelo",citta:"Barletta",luogo:"Largo Ariosto",dataInizio:"2027-01-05",dataFine:"2027-01-05",fonteUrl:"https://www.barlettaviva.it/notizie/concerto-di-largo-ariosto-del-5-gennaio-ci-sara-anna-tatangelo/",costo:"Non specificato nella fonte"},"Ore 20:00","Non specificato nella fonte","https://barlettaviva.it/notizie/concerto-dell-epifania-a-barletta-un-area-riservata-alle-persone-con-disabilita/"],
  [{titolo:"Questione di Feeling",citta:"Barletta",luogo:"Teatro Curci",dataInizio:"2027-02-28",dataFine:"2027-02-28",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/331499.html",costo:"A pagamento",indirizzoMappa:"Teatro Curci, Corso Vittorio Emanuele II, 72, Barletta"},"Ore 18:30 · Apertura porte 18:00","Da 16 €","https://www.pugliaculture.it/evento/questione-di-feeling/"]
 ];
 for(const [fixture,ora,costo,fonte] of examples){const out=revisiona(fixture).ev;assert.equal(out.dataTesto,ora);assert.equal(out.costo,costo);assert.equal(out.fonteSecondaria,fonte);assert.equal(u.id(out),u.id(fixture));assert.equal(out.fonteUrl,fixture.fonteUrl);assert.equal(out.locandinaUrl,undefined);assert.deepEqual(revisiona(out).ev,out);for(const q of [{...fixture,dataFine:"2027-12-31"},{...fixture,citta:"Trani"},{...fixture,luogo:"Altro"},{...fixture,fonteUrl:"https://example.com/"},{...fixture,titolo:"Altro"}])assert.deepEqual(revisiona(q).ev,q)}
 assert.match(revisiona(examples[0][0]).ev.descrizione,/20 posti.*via Giovanni Battista Calò/);assert.match(revisiona(examples[1][0]).ev.indirizzoMappa,/71, Barletta/);
}
// Locandine originali verificabili: nessun'altra data, sede o fonte eredita l'immagine.
{
 const {revisiona}=require("../agenda-editoriale.js");
 const fixture=[
  [{"titolo": "La domenica del Villaggio della Cuccagna", "citta": "Andria", "luogo": "Officina San Domenico", "dataInizio": "2027-01-03", "dataFine": "2027-01-03", "fonteUrl": "https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/"}, "https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg"],
  [{"titolo": "Svergognat* con Pan Dan e Barbarella", "citta": "Andria", "luogo": "Officina San Domenico", "dataInizio": "2027-01-05", "dataFine": "2027-01-05", "fonteUrl": "https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/"}, "https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg"],
  [{"titolo": "Epifania con KaraOK all’Officina", "citta": "Andria", "luogo": "Officina San Domenico", "dataInizio": "2027-01-06", "dataFine": "2027-01-06", "fonteUrl": "https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/"}, "https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg"],
  [
    {
      "titolo": "Circo Città di Roma – spettacoli delle feste",
      "citta": "Cerignola",
      "luogo": "Circo Città di Roma",
      "dataInizio": "2027-01-01",
      "dataFine": "2027-01-04",
      "fonteUrl": "https://bigliettoprenotato.it/evento/circo-citta-di-roma-a-cerignola/"
    },
    "https://www.circocittadiroma.com/wp-content/uploads/2026/12/CERIGNOLA.jpg"
  ],
  [
    {
      "titolo": "Bentornati al Sud – Roma Teatro",
      "citta": "Cerignola",
      "luogo": "Roma Teatro Cinema",
      "dataInizio": "2027-01-01",
      "dataFine": "2027-01-01",
      "fonteUrl": "https://www.multisalacorso.com/film/bentornati-al-sud/"
    },
    "https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg"
  ],
  [
    {
      "titolo": "A Cerignola il 2027 si apre con il concerto di Mario Biondi",
      "citta": "Cerignola",
      "luogo": "Corso Gramsci",
      "dataInizio": "2027-01-01",
      "dataFine": "2027-01-01",
      "fonteUrl": "https://www.cerignolaviva.it/notizie/a-cerignola-il-2027-si-apre-con-il-concerto-di-mario-biondi/"
    },
    "https://cdn27.webmaster360.it/2026/12/media/goXLh5elCDnOssCGLlNDgzSMq2Vu235pwwcQh0AO.jpg"
  ],
  [
    {
      "titolo": "NELLA GIOIA E NEL DOLORE",
      "citta": "Cerignola",
      "luogo": "Roma Teatro Cinema",
      "dataInizio": "2027-01-01",
      "dataFine": "2027-01-01",
      "fonteUrl": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-01"
    },
    "https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg"
  ],
  [
    {
      "titolo": "Dado Show – Mercadante che ride",
      "citta": "Cerignola",
      "luogo": "Teatro Comunale Saverio Mercadante",
      "dataInizio": "2027-01-02",
      "dataFine": "2027-01-02",
      "fonteUrl": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html"
    },
    "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-2-dado-2-gennaio.png"
  ],
  [
    {
      "titolo": "Bentornati al Sud – Roma Teatro",
      "citta": "Cerignola",
      "luogo": "Roma Teatro Cinema",
      "dataInizio": "2027-01-03",
      "dataFine": "2027-01-03",
      "fonteUrl": "https://www.multisalacorso.com/film/bentornati-al-sud/"
    },
    "https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg"
  ],
  [
    {
      "titolo": "NELLA GIOIA E NEL DOLORE",
      "citta": "Cerignola",
      "luogo": "Roma Teatro Cinema",
      "dataInizio": "2027-01-03",
      "dataFine": "2027-01-03",
      "fonteUrl": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-01"
    },
    "https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg"
  ],
  [
    {
      "titolo": "Circo Città di Roma – spettacoli delle feste",
      "citta": "Cerignola",
      "luogo": "Circo Città di Roma",
      "dataInizio": "2027-01-06",
      "dataFine": "2027-01-10",
      "fonteUrl": "https://bigliettoprenotato.it/evento/circo-citta-di-roma-a-cerignola/"
    },
    "https://www.circocittadiroma.com/wp-content/uploads/2026/12/CERIGNOLA.jpg"
  ],
  [
    {
      "titolo": "Maria Pia Timo – Mercadante che ride",
      "citta": "Cerignola",
      "luogo": "Teatro Comunale Saverio Mercadante",
      "dataInizio": "2027-01-06",
      "dataFine": "2027-01-06",
      "fonteUrl": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html"
    },
    "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-3-maria-pia-timo-6-gennaio.png"
  ],
  [
    {
      "titolo": "Gran Concerto d’Inizio Anno al Polo Museale di Trani",
      "citta": "Trani",
      "luogo": "Polo Museale di Trani",
      "dataInizio": "2027-01-02",
      "dataFine": "2027-01-02",
      "fonteUrl": "https://www.traniviva.it/notizie/gran-concerto-d-inizio-anno-al-polo-museale-di-trani/"
    },
    "https://www.diyticket.it/events_img/DIY-GranConcertodiInizioAnno27-600x400.jpg"
  ],
  [
    {
      "titolo": "La Notte dei 90 Numeri – Umberto Sardella e Luigia Caringella",
      "citta": "Trani",
      "luogo": "Polo Museale di Trani",
      "dataInizio": "2027-01-05",
      "dataFine": "2027-01-05",
      "fonteUrl": "https://www.diyticket.it/events/Arte/35916/la-notte-dei-90-numeri"
    },
    "https://www.diyticket.it/events_img/DIY-LanottedeiNovantaNumeri27-600x400.jpg"
  ],
  [
    {
      "titolo": "DJ Tennis – Around Us x Iterum",
      "citta": "Bisceglie",
      "luogo": "Divine Club - Invernale",
      "dataInizio": "2027-01-05",
      "dataFine": "2027-01-06",
      "fonteUrl": "https://www.ticketsms.it/event/Around-Us-X-Iterum-Dj-Tennis-Bisceglie-Divine-Club-Invernale-05-01-2027"
    },
    "https://rivieradisco.it/wp-content/uploads/2026/12/48cdafa9-d846-4afe-8cf8-4778b14270f5.jpg"
  ]
];
 for(const [e,url] of fixture){
  const out=revisiona(e).ev;assert.equal(out.locandinaUrl,url);assert.equal(u.id(out),u.id(e));
  assert.deepEqual(revisiona(out).ev,out);
  assert.equal(revisiona({...e,locandinaUrl:"https://example.test/locandina-verificata.jpg"}).ev.locandinaUrl,"https://example.test/locandina-verificata.jpg");
  const conGalleria=revisiona({...e,locandine:["https://example.test/locandina-verificata.jpg"]}).ev;assert.ok(!conGalleria.locandinaUrl);
  for(const variazione of [{titolo:e.titolo+" altra edizione"},{dataInizio:"2028-01-01",dataFine:"2028-01-01"},{dataFine:"2027-01-20"},{luogo:"Altra sede"},{citta:"Foggia"},{fonteUrl:"https://example.test/altro"}])assert.notEqual(revisiona({...e,...variazione}).ev?.locandinaUrl,url);
 }
}
const html=fs.readFileSync("index.html","utf8");
const base="https://chesifacerignola.it/";
const legacy="https://francescocompierchio.github.io/che-si-fa-cerignola/";
const manifest=JSON.parse(fs.readFileSync("manifest.json","utf8"));
assert.equal(new URL(manifest.start_url,base).href,base);
assert.equal(new URL(manifest.scope,base).href,base);
assert.equal(new URL(manifest.id,base).href,base);
assert.equal(new URL(manifest.share_target.action,base).href,base+"index.html?ricevi-social=1");
assert.ok(manifest.shortcuts.every(({url})=>new URL(url,base).href.startsWith(base+"eventi/")));
assert.ok(html.includes('rel="canonical" href="'+base+'"'));
assert.ok(html.includes('rel="icon" href="csf-icon-v2.svg"'));
const favicon=fs.readFileSync("favicon.ico");
assert.equal(favicon.readUInt16LE(2),1);
assert.equal(favicon.readUInt16LE(4),2);
assert.deepEqual([favicon[6],favicon[7],favicon[22],favicon[23]],[48,48,96,96]);
assert.ok(fs.readFileSync("robots.txt","utf8").includes("Sitemap: "+base+"sitemap.xml"));
const poster="locandine/serata.webp";
assert.equal(u.publicAsset(legacy+poster),base+poster);
assert.equal(u.publicAsset("https://example.org/"+poster),"https://example.org/"+poster);
assert.equal(u.publicAsset(legacy+"other"),legacy+"other");
assert.equal(u.weekendShareUrl(new Set([base+"eventi/weekend.html"]),base),base+"eventi/weekend.html");
assert.equal(u.weekendShareUrl(new Set(),base),base+"?vista=weekend");
const ev={titolo:"Serata di prova",citta:"Cerignola",categoria:"Locali & Serate",luogo:"Piazza",indirizzoMappa:"Piazza della Repubblica, Cerignola",dataInizio:"2026-11-28",dataFine:"2026-11-28",fonteUrl:"https://example.org/evento"};
assert.equal(u.shareUrl(ev,new Set([base+"eventi/"+u.id(ev)+".html"]),base),base+"eventi/"+u.id(ev)+".html?apri=app");
assert.equal(u.shareUrl(ev,new Set(),base),base+"#evento="+encodeURIComponent(u.key(ev)));
const second={...ev,titolo:"Serata due",dataInizio:"2026-11-29",dataFine:"2026-11-29"};
const third={...ev,titolo:"Serata tre",citta:"Foggia"};
const invalid={...ev,titolo:"Data impossibile",dataInizio:"2027-02-31",dataFine:"2027-02-31"};
const aroundEditorial={...ev,citta:"Bisceglie",titolo:"Around Us – Salomé Le Chat",luogo:"Divine Club",dataTesto:"Sab 28 Nov 2026 · Ore 23:00",locandinaUrl:"https://example.org/locandina.jpg"};
const aroundAutomatic={...aroundEditorial,titolo:"Bisceglie | Around Us con Salomé Le Chat, Skizzo, Innocent Soul e White Soxx",luogo:"Divinae Follie",fonteUrl:"https://example.net/evento"};
assert.deepEqual(u.dedup([aroundEditorial,aroundAutomatic]),[aroundEditorial]);
assert.equal(u.duplicate(aroundEditorial,{...aroundAutomatic,luogo:"Idol Club"}),false);
const aroundPages=genera([aroundAutomatic],[aroundEditorial],"2026-11-27");
const aroundCanonical="eventi/bisceglie-2026-11-28-around-us-salome-le-chat.html";
assert.equal((aroundPages["sitemap.xml"].match(/around-us/g)||[]).length,1);
assert.ok(aroundPages[aroundCanonical].includes("locandina.jpg"));
assert.ok(aroundPages[aroundCanonical].includes("23:00"));
const miritoEditorial={...ev,citta:"Bisceglie",titolo:"Mirito presents: Solto",luogo:"Divine Club – Invernale",dataInizio:"2026-12-05",dataFine:"2026-12-05"};
const miritoAuto={...miritoEditorial,titolo:"Mirito · Act I con Solto",luogo:"Divine Club",fonteUrl:"https://nightoutz.it/eventi/mirito-act-i-con-solto/"};
assert.deepEqual(u.dedup([miritoEditorial,miritoAuto]),[miritoEditorial]);
assert.ok(!u.duplicate(miritoEditorial,{...miritoAuto,titolo:"Mirito Act II"}));
assert.ok(!u.duplicate(miritoEditorial,{...miritoAuto,luogo:"Idol Club"}));
const miritoPages=genera([miritoAuto],[miritoEditorial],"2026-11-28");
assert.equal((miritoPages["sitemap.xml"].match(/mirito/g)||[]).length,1);
const xceedA={...ev,citta:"Barletta",luogo:"Luma Club",titolo:"The peak",fonteUrl:"https://xceed.me/it/barletta/event/the-peak/254347"};
const xceedB={...xceedA,titolo:"Una noche de perreo",fonteUrl:"https://xceed.me/it/barletta/event/una-noche-de-perreo/254347"};
assert.ok(u.duplicate(xceedA,xceedB));
assert.ok(!u.duplicate(xceedA,{...xceedB,fonteUrl:xceedB.fonteUrl.replace("254347","254348")}));
assert.ok(!u.duplicate(xceedA,{...xceedB,luogo:"Altro Club"}));
const schemaOf=(record)=>{
 const page=genera([record],[],"2026-11-24")["eventi/"+u.id(record)+".html"];
 return [...page.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x["@type"]==="Event");
};
const prefissoSeo={...ev,titolo:"Cerignola | Concerto in piazza"};
const paginaPrefisso=genera([prefissoSeo],[],"2026-11-24");
const pathPrefisso="eventi/"+u.id(prefissoSeo)+".html";
assert.ok(paginaPrefisso[pathPrefisso].includes("<h1>Concerto in piazza</h1>"));
assert.ok(paginaPrefisso[pathPrefisso].includes("<title>Concerto in piazza a Cerignola</title>"));
assert.ok(paginaPrefisso[pathPrefisso].includes('data-title="Cerignola | Concerto in piazza"'));
assert.ok(paginaPrefisso["sitemap.xml"].includes(pathPrefisso));
assert.equal(schemaOf(prefissoSeo).name,"Concerto in piazza");
const paid={...ev,costo:"85 € a persona",prenotazioniUrl:"https://example.org/ticket",dataTesto:"Ore 20:30"};
assert.equal(schemaOf(paid).offers.price,"85");
assert.equal(schemaOf({...paid,indirizzoMappa:"Teatro, P.zza Matteotti, 1, Cerignola"}).location.address.streetAddress,"P.zza Matteotti, 1");
assert.equal(schemaOf({...paid,indirizzoMappa:"Museo, SP95, Cerignola"}).location.address.streetAddress,"SP95");
assert.equal(schemaOf({...paid,luogo:"Teatro Roma…"}).location.name,undefined);
assert.equal(schemaOf({...paid,indirizzoMappa:"Corso degli anni, Cerignola"}),undefined);
assert.equal(schemaOf({...paid,indirizzoMappa:"Locale, Cerignola"}),undefined);
assert.equal(schemaOf({...paid,dataTesto:"Giorno e orario da confermare"}),undefined);
assert.equal(schemaOf({...paid,dataTesto:"Orario da confermare"}).startDate,paid.dataInizio);
assert.deepEqual(schemaOf({...paid,locandinaUrl:legacy+poster}).image,[base+poster]);
assert.equal(schemaOf(paid).startDate,"2026-11-28T20:30:00+01:00");
assert.equal(schemaOf({...paid,dataInizio:"2027-07-12",dataFine:"2027-07-12"}).startDate,"2027-07-12T20:30:00+02:00");
assert.equal(schemaOf({...paid,costo:"25 € + 60 €"}).offers,undefined);
assert.equal(schemaOf({...paid,costo:"da 12 €"}).offers,undefined);
assert.equal(schemaOf({...paid,prenotazioniUrl:""}).offers,undefined);
assert.equal(schemaOf({...paid,costo:"Gratuito"}).isAccessibleForFree,true);
const files=genera([ev,second,third,invalid],[],"2026-11-24");
assert.ok(files["sitemap.xml"].includes("collabora.html"));
assert.ok(files["sitemap.xml"].includes("hub-serate.html"));
assert.ok(!files["sitemap.xml"].includes("data-impossibile"));
assert.equal(u.overlaps(invalid,"2027-02-01","2027-03-31"),false);
const links=[...files["sitemap.xml"].matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(new Set(links).size,links.length);
assert.ok(links.includes(base)&&links.every(url=>url.startsWith(base)));
for(const url of links){if(url===base||url===base+"collabora.html")continue;const p=url.slice(base.length)+(url.endsWith("/")?"index.html":"");assert.ok(files[p]?.includes('<link rel="canonical" href="'+url+'">'));assert.ok(!files[p].includes('name="robots" content="noindex,follow"'));}
const digest=u.weekendDigest([ev,second,third,invalid,{...ev,dataInizio:"2026-11-20",dataFine:"2026-11-20"},{...ev,tipoContenuto:"esperienza",titolo:"Esperienza"}],"2026-11-24");
assert.ok(digest.includes("Serata di prova")&&digest.includes("Serata due")&&digest.includes("Serata tre"));
assert.ok(!digest.includes("Esperienza")&&!digest.includes("Data impossibile"));
assert.equal(u.weekendDigest([ev],"2026-12-01"),"");
assert.ok(files["eventi/weekend.html"].includes('id="csf-share-weekend"'));
assert.ok(files["eventi/weekend.html"].includes('rel="icon" href="'+base+'favicon.ico"'));
const weekendSections=files["eventi/weekend.html"].split("<h2>Questo weekend ");
assert.match(weekendSections[1],/^a Cerignola<\/h2>[\s\S]*Serata due/);
assert.doesNotMatch(weekendSections[1],/Serata tre/);
assert.match(weekendSections[2],/^nei dintorni di Cerignola<\/h2>[\s\S]*Serata tre/);
assert.ok(files["eventi/weekend.html"].includes("vista=weekend"));
assert.ok(files["eventi/cerignola-2026-11-28-serata-di-prova.html"].includes("data-csf-install"));
assert.ok(files["eventi/feed.xml"].includes("<rss version=\"2.0\""));
assert.ok(files["eventi/serate.xml"].includes("Serata di prova"));
assert.ok(!files["eventi/feed.xml"].includes("Data impossibile"));
assert.ok(!files["eventi/feed.xml"].includes("<pubDate>"));
const special=genera([{...ev,titolo:"DJ & amici <Live>",descrizione:"Test & altro"},{...ev,titolo:"Gita diurna",categoria:"Natura & Escursioni"}],[],"2026-11-24");
assert.ok(special["eventi/feed.xml"].includes("DJ &amp; amici &lt;Live&gt;"));
assert.ok(special["eventi/feed.xml"].includes("Gita diurna"));
assert.ok(!special["eventi/serate.xml"].includes("Gita diurna"));
const ics=files["eventi/calendario.ics"];
assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,3);
assert.ok(ics.includes("DTSTART;VALUE=DATE:20261128\r\n"));
assert.ok(ics.includes("DTEND;VALUE=DATE:20261129\r\n"));
assert.ok(!ics.includes("Data impossibile")&&!ics.includes("BEGIN:VALARM"));
assert.equal((files["eventi/calendario-cerignola.ics"].match(/BEGIN:VEVENT/g)||[]).length,2);
assert.ok(ics.split("\r\n").every(line=>Buffer.byteLength(line,"utf8")<=75));
assert.ok(files["eventi/calendari.html"].includes("webcal://"));
assert.ok(files["sitemap.xml"].includes("eventi/calendari.html"));
assert.ok(!files["sitemap.xml"].includes(".ics"));
assert.ok(!files["eventi/weekend.html"].includes("utm_medium=referral"));
// La risposta "stasera" non deve confondere appuntamenti diurni o continuativi con serate documentate.
const tonightLocal={...ev,titolo:"DJ set locale",dataTesto:"Ore 22:00"};
const tonightNear={...tonightLocal,titolo:"DJ set vicino",citta:"Foggia"};
const lunch={...tonightLocal,titolo:"Pranzo di prova",dataTesto:"Ore 12:30"};
const range={...tonightLocal,titolo:"Rassegna continuativa",dataFine:"2026-12-10"};
const tonightPages=genera([tonightLocal,tonightNear,lunch,range,second],[],"2026-11-28");
const localPage=tonightPages["eventi/cerignola.html"];
const tonightSection=localPage.match(/<h2>Cosa fare stasera a Cerignola<\/h2>[\s\S]*?<\/section>/)[0];
assert.ok(tonightSection.includes("DJ set locale"));
assert.ok(!tonightSection.includes("Pranzo di prova")&&!tonightSection.includes("Rassegna continuativa"));
assert.ok(localPage.match(/<h2>Serate di oggi nei dintorni di Cerignola<\/h2>[\s\S]*?<\/section>/)[0].includes("DJ set vicino"));
assert.ok(localPage.includes('href="'+base+'eventi/hub-serate.html"'));
const pochi=genera([ev],[],"2026-11-24");
assert.ok(!pochi["eventi/cerignola.html"].split("<footer>")[0].includes('href="'+base+'eventi/hub-serate.html"'));
assert.ok(pochi["eventi/cerignola.html"].split("<footer>")[1].includes('href="'+base+'eventi/hub-serate.html"'));
assert.ok(pochi["eventi/hub-serate.html"].includes('content="noindex,follow"'));
assert.ok(!pochi["sitemap.xml"].includes("hub-serate.html"));
const ny=[{...ev,titolo:"Cenone di San Silvestro",citta:"Manfredonia",dataInizio:"2026-12-31",dataFine:"2026-12-31"},
 {...ev,titolo:"Pranzo di Capodanno",citta:"Foggia",dataInizio:"2027-01-01",dataFine:"2027-01-01"},
 {...ev,titolo:"Concerto di Capodanno dopo le feste",dataInizio:"2027-01-03",dataFine:"2027-01-03"},
 {...ev,titolo:"Serata generica",dataInizio:"2026-12-31",dataFine:"2026-12-31"},
 {...ev,titolo:"Vecchio veglione",dataInizio:"2025-12-31",dataFine:"2025-12-31"}];
const nyPath="eventi/hub-capodanno.html";
const nyPages=genera(ny,[],"2026-11-28");
assert.ok(nyPages[nyPath].includes("Capodanno 2027"));
assert.ok(nyPages[nyPath].includes("Cenone di San Silvestro"));
assert.ok(nyPages[nyPath].includes("Pranzo di Capodanno"));
assert.ok(nyPages[nyPath].includes("non risultano appuntamenti pubblicati per Capodanno in città"));
for(const x of ["Concerto di Capodanno dopo le feste","Serata generica","Vecchio veglione"])assert.ok(!nyPages[nyPath].includes(x),x);
assert.ok(nyPages["sitemap.xml"].includes(nyPath));
assert.ok(nyPages["eventi/index.html"].includes(nyPath));
assert.ok(!genera(ny.slice(0,1),[],"2026-11-28")["sitemap.xml"].includes(nyPath));
const dopo=genera(ny,[],"2027-01-02",["hub-capodanno.html"]);
assert.ok(dopo[nyPath].includes('content="noindex,follow"'));
assert.ok(!dopo["sitemap.xml"].includes(nyPath));
assert.ok(!dopo[nyPath].includes("Pranzo di Capodanno"));
// Weekend: un range che finisce domani non prova un nuovo inizio domani.
// Le date incerte e le notti partite ieri restano consultabili senza promozione.
{
 const campione=[
  {titolo:"Menu alternativo – giorno da confermare",luogo:"Ristorante prova",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic 2026 oppure 1 Gen 2027 · Giorno e orario da confermare"},
  {titolo:"Concerto di Capodanno – prova Corato",luogo:"Piazza prova",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31/12 dalle 22:30 · Concerto dopo la mezzanotte"},
  {titolo:"Capodanno in piazza – programma in aggiornamento",luogo:"Piazza seconda",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Gio 31 Dic 2026 · Orario da annunciare",descrizione:"Concerto di San Silvestro, data confermata e orario da annunciare."},
  {titolo:"Veglione con termine documentato",luogo:"Sala prima",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Ore 21:00–04:00"},
  {titolo:"Veglione con ripetizioni",luogo:"Sala seconda",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic 2026 · ogni sera dalle 21:00 alle 03:00"},
  {titolo:"Programma due giornate di spettacoli",luogo:"Teatro prova",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic e 1 Gen · due giornate"},
  {titolo:"Escursione su tre giorni",luogo:"Valle prova",dataInizio:"2026-12-31",dataFine:"2027-01-02",dataTesto:"Tre giorni dal 31 dicembre al 2 gennaio"},
  {titolo:"Pranzo di Capodanno del primo gennaio",luogo:"Ristorante secondo",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 13:00"},
  {titolo:"Mario – concerto del primo gennaio",luogo:"Corso prova",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 20:30"}
 ].map((e,i)=>({...ev,tipoContenuto:"evento",citta:"Cerignola",categoria:"Locali & Serate",fonteUrl:"https://example.test/notturno/"+i,descrizione:"Evento di prova, informazioni dalla fonte.",...e}));
 let canoniche;
 const pagine=genera(campione,[],"2027-01-01",[],[],[],rows=>{canoniche=rows;},"2027-01-01T11:19:00+01:00"),weekendHtml=pagine["eventi/weekend.html"],agendaHtml=pagine["eventi/index.html"];
 const path=e=>"eventi/"+u.id(e)+".html";
 const scheda=(html,e)=>html.match(new RegExp('<li><a href="'+base.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+path(e).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'"><strong>[\\s\\S]*?</li>'))?.[0]||"";
 for(const e of campione.slice(0,4)){
   assert.ok(!weekendHtml.includes(base+path(e)),"Non raccomandare "+e.titolo);
   assert.ok(pagine[path(e)]?.includes('rel="canonical" href="'+base+path(e)+'"'),"Conserva permalink "+e.titolo);
   assert.ok(pagine["sitemap.xml"].includes(base+path(e)));
   assert.ok(scheda(agendaHtml,e),"Conserva scheda nell'agenda generale");
 }
 for(const e of campione.slice(4))assert.ok(scheda(weekendHtml,e),"Conserva "+e.titolo);
 assert.match(scheda(agendaHtml,campione[0]),/Data da confermare/);
 assert.match(scheda(agendaHtml,campione[0]),/data-time=""/);
 assert.doesNotMatch(scheda(agendaHtml,campione[0]),/In corso/);
 assert.match(scheda(agendaHtml,campione[1]),/data-time="2026-12-31T22:30"/);
 assert.doesNotMatch(scheda(agendaHtml,campione[1]),/2027-01-01T22:30/);
 assert.match(scheda(agendaHtml,campione[1]),/Fine non confermata/);
 assert.match(scheda(agendaHtml,campione[2]),/data-time="2026-12-31"/);
 assert.match(agendaHtml,/Date da confermare o appuntamenti previsti in precedenza/);
 assert.equal(canoniche.length,campione.length);
 const aOra=ora=>genera(campione,[],"2027-01-01",[],[],[],null,"2027-01-01T"+ora+":00+01:00")["eventi/weekend.html"];
 const notte=aOra("03:59"),fine=aOra("04:00"),primaMattina=aOra("05:59"),mattina=aOra("06:00");
 assert.ok(scheda(notte,campione[3]),"La notte con termine 04:00 resta visibile alle 03:59");
 assert.ok(!scheda(fine,campione[3]),"La stessa notte scade alle 04:00");
 assert.ok(!scheda(notte,campione[0]),"Data incerta mai promossa");
 for(const e of campione.slice(1,3)){assert.ok(scheda(primaMattina,e),"Fine ignota non presume conclusione prima delle 06");assert.ok(!scheda(mattina,e),"Dalle 06 esclude le proposte iniziate ieri");}
 for(const e of campione.slice(4))assert.ok(scheda(mattina,e),"Non nascondere repliche o vere date di gennaio");
 assert.ok(scheda(genera(campione,[],"2027-01-01")["eventi/weekend.html"],campione[3]),"Senza orologio non anticipa la chiusura");
 const pubblico=require("../scripts/genera-archivio-pubblico.cjs");
 const primaOra=pubblico.prepara(campione,[],[],"2027-01-01",[],[],[],"2027-01-01T03:59:00+01:00");
 const dopoOra=pubblico.prepara(campione,[],[],"2027-01-01",[],[],[],"2027-01-01T11:19:00+01:00");
 assert.equal(primaOra.numeroEventi,campione.length);
 assert.equal(dopoOra.numeroEventi,campione.length);
 for(const nome of ["eventi/agenda.json","sitemap.xml","eventi/feed.xml","eventi/serate.xml","eventi/calendario.ics","eventi/calendario-cerignola.ics","eventi/calendario-serate.ics"])assert.equal(primaOra.pagine[nome],dopoOra.pagine[nome],nome);
 assert.deepEqual(primaOra.feed,dopoOra.feed);
 const htmlVerifica=dopoOra.pagine["eventi/weekend.html"],cardVerifica=scheda(htmlVerifica,campione[4]);
 assert.ok(cardVerifica);
 const verificaWeekend=html=>pubblico.verifica({...dopoOra.pagine,"eventi/weekend.html":html},dopoOra.feed,"2027-01-01","2027-01-01T11:19:00+01:00");
 assert.throws(()=>verificaWeekend(htmlVerifica.replace(cardVerifica,"")),/weekend.html/,"Un evento reale mancante deve fallire");
 assert.throws(()=>verificaWeekend(htmlVerifica.replace(cardVerifica,cardVerifica+cardVerifica)),/weekend.html/,"Un duplicato deve fallire");
 assert.throws(()=>verificaWeekend(htmlVerifica.replace(/data-csf-current-count>\d+ eventi pubblicati\./,"data-csf-current-count>999 eventi pubblicati.")),/Conteggio weekend incoerente/,"Un conteggio falso deve fallire");
 const edizione={...campione[1],dataInizio:"2027-12-31",dataFine:"2028-01-01",dataTesto:"31/12 dalle 22:30 · Concerto dopo la mezzanotte"};
 assert.ok(scheda(genera([edizione],[],"2027-12-30")["eventi/weekend.html"],edizione),"La prossima edizione è in programma prima del suo inizio");
 assert.ok(!scheda(genera([edizione],[],"2028-01-01",[],[],[],null,"2028-01-01T06:00:00+01:00")["eventi/weekend.html"],edizione),"La prossima edizione non ridiventa una nuova proposta il giorno dopo");
}

const empty=genera([],[],"2026-11-24",["hub-serate.html"]);
assert.ok(empty["eventi/hub-serate.html"].includes('content="noindex,follow"'));
assert.ok(!empty["sitemap.xml"].includes("hub-serate.html"));
assert.ok(fs.readFileSync("collabora.html","utf8").includes('rel="canonical" href="'+base+'collabora.html"'));
const start=html.indexOf("    const INTERVALLO_AGGIORNAMENTO_MS");
const end=html.indexOf('    document.addEventListener("visibilitychange",()=>{',start);
assert.ok(start>=0&&end>start);
const refresh=html.slice(start,end);
(async()=>{
let now=1000000;
const state={renders:0,requests:0,day:"2026-11-24",feeds:{"eventi/agenda.json":[{titolo:"A"}],"esperienze.json":[{titolo:"E"}]}};
const env=new Function("state","clock", 'let oggi="2026-11-24",dataSelezionata="",eventiDaJson=[],esperienzeDaJson=[],archivioAutomaticoCaricato=false;const recordEventoValido=e=>!!e.titolo;const counterBadge={};const Date={now:clock};const window={csfFeedIniziale:Promise.resolve([[{titolo:"A"}],[{titolo:"E"}]]),csfFeedPubblico(n){state.requests++;return Promise.resolve(state.feeds[n]);}};const getDataLocaleOggi=()=>state.day;const aggiornaListaCompleta=()=>state.renders++;const aggiornaLinkPubblici=()=>{};const controllaNuoviEventi=()=>{};const controllaPromemoriaInScadenza=()=>{};const modalSegnala={classList:{contains:()=>false}};const aggiornaCampiTipoSegnalazione=()=>{};'+refresh+';return {aggiornaArchivio,aggiornaDataCorrente,read:()=>({eventiDaJson,oggi})}')(state,()=>now);
await env.aggiornaArchivio(true);assert.equal(state.renders,1);
await env.aggiornaArchivio();assert.equal(state.requests,0);
now+=300001;await env.aggiornaArchivio();assert.equal(state.renders,1);
state.feeds["eventi/agenda.json"]=null;now+=300001;await env.aggiornaArchivio();assert.equal(env.read().eventiDaJson[0].titolo,"A");
state.feeds["eventi/agenda.json"]=[{titolo:"B"}];now+=300001;await env.aggiornaArchivio();assert.equal(env.read().eventiDaJson[0].titolo,"B");
state.day="2026-11-25";env.aggiornaDataCorrente();assert.equal(env.read().oggi,"2026-11-25");
console.log("OK: integrità sitemap, date reali, hub, aggiornamento archivio e protezione dai guasti di rete.");
})().catch(e=>{console.error(e);process.exitCode=1;});

/* Anteprime social: immagine della locandina prima del brand, senza vecchi URL. */
const shareBrand=base+"csf-share-v2.jpg";
assert.ok(fs.existsSync("csf-share-v2.jpg"));
assert.deepEqual(fs.readFileSync("csf-share-v2.jpg"),fs.readFileSync("1795175413227~3.jpg"));
assert.ok(html.includes('property="og:image" content="'+shareBrand+'"'));
const shareNoPoster=genera([ev],[],"2026-11-24")["eventi/"+u.id(ev)+".html"];
assert.ok(shareNoPoster.includes('property="og:image" content="'+shareBrand+'"'));
const sharePoster=genera([{...ev,locandinaUrl:base+poster}],[],"2026-11-24")["eventi/"+u.id(ev)+".html"];
assert.ok(sharePoster.includes('property="og:image" content="'+base+poster+'"'));
assert.ok(sharePoster.includes('name="twitter:image" content="'+base+poster+'"'));

/* Un unico snapshot pubblico alimenta i derivati, senza identificativi o dati della coda. */
const archivioPubblico=require("../scripts/genera-archivio-pubblico.cjs");
const manuale={...ev,titolo:"Evento manuale di prova",fonteUrl:"",locandinaUrl:"data:image/jpeg;base64,PRIVATO",contatto:"privato@example.test",uid:"identificativo-test"};
const snapshot=archivioPubblico.proietta({"chiave-privata":manuale},"2026-11-24");
assert.equal(snapshot.eventi.length,1);
assert.ok(!JSON.stringify(snapshot).includes("privato"));
assert.ok(!JSON.stringify(snapshot).includes("PRIVATO"));
assert.ok(!JSON.stringify(snapshot).includes("identificativo-test"));
{
 const foto=[1,2,3,4].map(n=>({label:"Foto "+n,url:base+"locandine/00000000-0000-4000-8000-000000000001-galleria-0"+n+".jpg"}));
 const gara={...manuale,titolo:"GrandApulia 71100 Run – 10 anni insieme | Cerignola protagonista",categoria:"Sport",
   luogo:"Centro Commerciale GrandApulia",citta:"Foggia",indirizzoMappa:"Strada Provinciale 76 - km 2, Foggia",
   dataInizio:"2026-12-20",dataFine:"2026-12-20",dataTesto:"Ore 09:00",locandinaUrl:base+"locandine/copertina.jpg",
   fonteUrl:"https://www.fidal.it/calendario/NAZ-I%5E-Grandapulia-71100-Run/COD15555",
   locandineExtra:[{...foto[0],uid:"privato"},...foto,null,{label:"X",url:"data:image/jpeg;base64,PRIVATO"},
   {...foto[1],url:foto[1].url.replace("chesifacerignola.it","example.test")},{...foto[2],url:foto[2].url+"?id=privato"}]};
 const pubblico=archivioPubblico.proietta({gara},"2026-12-12").eventi;
 assert.deepEqual(pubblico[0].locandineExtra,foto);
 const out=archivioPubblico.prepara([],[],[],"2026-12-12",[],[],pubblico).pagine;
 assert.deepEqual(JSON.parse(out["eventi/agenda.json"])[0].locandineExtra,foto);
 const pagina=out["eventi/"+u.id(gara)+".html"];
 assert.equal((pagina.match(/<figure /g)||[]).length,5);
 assert.ok(pagina.includes("<title>GrandApulia 71100 Run a Foggia | 10 km, 20 dicembre 2026</title>"));
 const dati=JSON.parse(pagina.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
 assert.equal(dati["@type"],"Event");
 assert.equal(dati.startDate,"2026-12-20T09:00:00+01:00");
 assert.equal(dati.organizer.name,"ASD 71100 Running Team");
 assert.deepEqual(dati.image,[gara.locandinaUrl,...foto.map(x=>x.url)]);
}
const risultatoArchivio=archivioPubblico.prepara([ev],[],[],"2026-11-24",[],[],snapshot.eventi);
const manualPath="eventi/"+u.id(manuale)+".html";
assert.ok(risultatoArchivio.pagine[manualPath]);
assert.ok(risultatoArchivio.pagine["sitemap.xml"].includes(base+manualPath));
assert.ok(risultatoArchivio.pagine["eventi/index.html"].includes(manuale.titolo));
assert.ok(risultatoArchivio.pagine["eventi/calendario-eventi.ics"]?.includes(manuale.titolo)||Object.entries(risultatoArchivio.pagine).some(([k,v])=>k.endsWith(".ics")&&v.includes(manuale.titolo)));
assert.ok(!risultatoArchivio.pagine[manualPath].includes('data-csf-action="csf_event_source"'));
assert.ok(JSON.parse(risultatoArchivio.feed["cerignola-0000.json"]).some(x=>x.titolo===manuale.titolo));
assert.throws(()=>archivioPubblico.proietta([],"2026-11-24"));
(async()=>{
  const mock=async()=>new Response(JSON.stringify({"key":manuale}));
  assert.equal((await archivioPubblico.leggiManuali("2026-11-24",mock)).eventi.length,1);
  await assert.rejects(archivioPubblico.leggiManuali("2026-11-24",async()=>new Response("unavailable",{status:503})));
})().catch(e=>{console.error(e);process.exitCode=1;});

const m2={...manuale,titolo:"Evento manuale da nascondere"};
const m3=archivioPubblico.proietta({a:manuale,b:m2},"2026-11-24").eventi;
const mod=require("../event-moderation.js");
const hidden={key:mod.chiave(m2),...mod.record(m2,"nascosto")};
const canonico=archivioPubblico.prepara([ev,{...ev,titolo:"Non indicizzabile senza fonte",fonteUrl:""}],[],[],"2026-11-24",[],[hidden],m3);
assert.equal(canonico.numeroEventi,2);
assert.equal(JSON.parse(canonico.feed["manifest.json"]).comuni.reduce((n,x)=>n+x.eventi,0),canonico.numeroEventi);
assert.ok(canonico.pagine["eventi/index.html"].includes("2 appuntamenti pubblicati"));
assert.ok(!canonico.pagine["sitemap.xml"].includes(u.id(m2)));
assert.ok(!JSON.stringify(canonico.feed).includes(m2.titolo));

// Verifica degli stessi casi reali su home, HTML, schema, calendari e alias.
{
  const giorno="2026-12-31";
  const gota={...ev,titolo:"Billionaire Night – Capodanno",citta:"Trani",luogo:"Gota",
    indirizzoMappa:"Lungomare Cristoforo Colombo 17/25, Trani",dataInizio:giorno,dataFine:giorno,
    dataTesto:"Ore 21:00",fonteUrl:"https://2night.it/8ddcba-/capodanno-2026-gota-trani.html"};
  const meduza={...gota,titolo:"Cenone di San Silvestro e DJ set",citta:"Bisceglie",luogo:"Meduza",
    indirizzoMappa:"Via Porto 27, Bisceglie",dataTesto:"Ore 20:30",fonteUrl:"https://2night.it/8ddcba-/capodanno-2026-meduza-bisceglie.html"};
  const andria={...gota,titolo:"MòSto Bene anche di domenica – Try Moon",citta:"Andria",luogo:"MòSto Bene",dataInizio:"2026-12-13",dataFine:"2026-12-13",dataTesto:"Ore 19:00",fonteUrl:"https://2night.it/743a3e-/eventi-serate-locali-bat-barletta-andria-trani-weekend.html"};
  const coppie=[[gota,{...gota,titolo:"Billionaire Night – Capodanno 2027 al Gota",luogo:"Gota Restaurant & Beach Bar"}],
    [meduza,{...meduza,titolo:"Cenone e DJ set – Meduza"}],[andria,{...andria,titolo:"Try Moon – MòSto Bene",luogo:"MóSto Bene"}]];
  const villaggio={...ev,titolo:"Inaugurazione del Villaggio di Babbo Natale",luogo:"PalaDileo",indirizzoMappa:"Via dei Mandorli, Cerignola",
    dataInizio:"2026-12-12",dataFine:"2026-12-12",dataTesto:"Ore 20:00"};
  const data="2026-12-12";
  const {pagine,feed,numeroEventi}=archivioPubblico.prepara([],[],[],data,[],[],[villaggio,...coppie.flat().reverse()]);
  assert.equal(numeroEventi,4);
  const path=e=>"eventi/"+u.id(e)+".html";
  for(const [a,b] of coppie){
    assert.ok(u.duplicate(a,b)&&u.duplicate(b,a));
    assert.ok(!u.duplicate(a,{...b,dataTesto:"23:00"}));
    assert.ok(!u.duplicate(a,{...b,luogo:"Altra sala"}));
    assert.ok(!u.duplicate(a,{...b,titolo:"Altro artista"}));
    assert.ok(pagine[path(b)].includes('rel="canonical" href="'+base+path(a)+'"'));
    assert.ok(pagine[path(b)].includes('content="0;url='+base+path(a)+'"'));
    assert.ok(!pagine[path(b)].includes("<article"));
    for(const k of ["sitemap.xml","eventi/index.html","eventi/hub-serate.html","eventi/hub-capodanno.html","eventi/calendario.ics"])
      assert.ok(!pagine[k].replace(/\r\n /g,"").includes(path(b)));
  }
  for(const [e,label,utc] of [[gota,"giovedì 31 dicembre 2026 · Ore 21:00","20261231T200000Z"],[meduza,"giovedì 31 dicembre 2026 · Ore 20:30","20261231T193000Z"],[villaggio,"sabato 12 dicembre 2026 · Taglio del nastro alle ore 20:30","20261212T193000Z"]]){
    assert.ok(pagine[path(e)].includes('<p class="csf-quando"><strong>'+label+'</strong></p>'));
    assert.ok(pagine["eventi/index.html"].includes("<span>"+label.replace(" · ","</span><span>")+"</span><span>"+e.luogo+"</span>"),"Data, ora e luogo devono restare completi anche quando separati visivamente");
    assert.equal(schemaOf(e).startDate,e.dataInizio+"T"+(e===villaggio?"20:30":e.dataTesto.slice(4))+":00+01:00");
    assert.ok(pagine["eventi/calendario.ics"].includes("DTSTART:"+utc));
  }
  assert.match(u.dataCompleta({...ev,dataTesto:"Sab 28 Nov 2026"}),/sabato 28 novembre 2026 · Orario da confermare/);
  assert.match(u.incongruenzaGiorno({...ev,titolo:"Un Sabato da Favola",dataInizio:"2026-12-21",dataFine:"2026-12-21"}),/sabato.*lunedi/);
  assert.equal(u.incongruenzaGiorno({...ev,titolo:"Un Sabato da Favola",dataInizio:"2024-12-21",dataFine:"2024-12-21"}),"");
  assert.ok(u.duplicate(meduza,{...meduza,titolo:"Bisceglie | Cenone di San Silvestro e DJ SET!",dataTesto:"20.30"}));
  assert.ok(!u.duplicate(meduza,{...meduza,dataTesto:"21:30"}));
  assert.throws(()=>archivioPubblico.verifica({...pagine,"sitemap.xml":pagine["sitemap.xml"].replace(path(gota),path(meduza))},feed,data),/sitemap/);
  assert.throws(()=>archivioPubblico.verifica({...pagine,"eventi/calendario.ics":pagine["eventi/calendario.ics"].replace("BEGIN:VEVENT","BEGIN:ERR")},feed,data),/calendario/);
  console.log("OK URL, alias, orari italiani, ICS e segnalazione del giorno discordante.");
}

// I riscontri editoriali non sono regole generiche di fusione.
{
  const {completa,riconcilia,coppie}=require("../agenda-editoriale.js");
  const verifica=require("../agenda-verifiche.js");
  const esempio={titolo:"Camper Europe Direct",citta:"Cerignola",luogo:"Piazza",categoria:"Altro",
    dataInizio:"2026-12-16",dataFine:"2026-12-16",fonteUrl:"https://comune.cerignola.fg.it/vivere-il-comune/eventi/camper-europe-direct/"};
  assert.equal(u.fasciaOraria(completa(esempio))[0],"10:30");
  assert.equal(completa({...esempio,dataTesto:"Ore 11:00"}).dataTesto,"Ore 11:00");
  assert.ok(!completa({...esempio,dataFine:"2026-12-17"}).dataTesto);
  assert.equal(verifica([esempio],u)[0].motivo,"Orario da confermare");
  const cronaca={...esempio,citta:"Barletta",dataInizio:"2026-12-21",dataFine:"2026-12-21",
    fonteUrl:"https://www.barlettaviva.it/notizie/settefrati-si-e-trasformato-in-un-villaggio-di-natale-il-presepe-vivente-tra-storia-fede-e-tradizione/"};
  const {revisiona}=require("../agenda-editoriale.js");
  assert.match(revisiona(cronaca).motivo,/Resoconto/);
  assert.ok(revisiona({...cronaca,dataInizio:"2026-12-19",dataFine:"2026-12-19"}).ev);
  const titoli=[["La Sanda Vigilia – Andrisound, MAT|TONI e Amarena999","Andria | SANDA VIGILIA · Andrisound + MAT|TONI + Amarena"],
    ["DJ Fest – Daniele Baldelli + Double S","Andria | DJ FEST - Day 3"],
    ["Venerdì 25 Dicembre - Natale ATRIO22 con DEEZA & PEPPE DIPACE","Deeza DJ Set"],["Trani | Gospel Italian Singers e Sacha Thomas","Trani si accende con la musica Gospel: in piazza Duomo il concerto dei Gospel Italian"],
    ["Hermosa – Puro Perreo","Hermosa Dj Kii / Don Rafaelo at Vyon Club"],
    ["Concerto di Natale con Ceralacca live + aftershow - Domenica 20 Dicembre 2026", "L'Altra Scena – Concerto di Natale con Ceralacca Band"],
    ["Futura – Reznik / Dirty Channels", "Futura con Reznik"],
    ["New Year's Eve – Capodanno 2027 al Divine Club", "New Year’s Eve – Red Carpet"]];
  for(const [i,p] of coppie.slice(0,titoli.length).entries()){
    const [a,b]=[p.conserva,p.rinvia].map(([fonteUrl,luogo],j)=>({...esempio,titolo:titoli[i][j],citta:p.comune,
      dataInizio:p.data||"2026-12-12",dataFine:p.data||"2026-12-12",dataTesto:j&&p.oraRinviataAssente?"":"Ore "+(j&&p.oraSecondaria||p.ora),fonteUrl,luogo}));
    assert.equal(riconcilia([b]).rinvii.size,0);
    assert.equal(riconcilia([a,{...b,luogo:"Altra sede"}]).rinvii.size,0);
    assert.equal(riconcilia([a,{...b,dataTesto:"Ore 18:15"}]).rinvii.size,0);
    const out=archivioPubblico.prepara([b,a],[],[],"2026-12-12",[],[],[]).pagine;
    const righe=JSON.parse(out["eventi/agenda.json"]);
    assert.equal(righe.length,p.conflitto?0:1);
    if(!p.conflitto)assert.equal(u.id(righe[0]),u.id(a));
    if(p.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/341584.html"){
      assert.deepEqual(u.fasciaOraria(righe[0]),["12:00","20:30"]);
      assert.equal(righe[0].fonteSecondaria,b.fonteUrl);
      assert.match(righe[0].costo,/3 €/);
      assert.ok(!out["sitemap.xml"].includes(u.id(b)));
      assert.ok(!out["eventi/calendario.ics"].includes(u.id(b)));
    }
    if(p.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/340714.html"){
      assert.equal(righe[0].costo,"Ingresso libero");
      assert.equal(u.fasciaOraria(righe[0]),null);
      assert.match(righe[0].dataTesto,/18:30.*18:45/);
      assert.equal(righe[0].fonteSecondaria,b.fonteUrl);
      assert.ok(!out["sitemap.xml"].includes(u.id(b)));
      assert.ok(!out["eventi/calendario.ics"].includes(u.id(b)));
    }
    assert.ok(out["eventi/"+u.id(b)+".html"].includes('content="0;url='+base+"eventi/"+u.id(a)+'.html"'));
    if(p.conflitto){
      const sospeso=riconcilia([a,b]).rettifiche.get(a);
      assert.equal(u.fasciaOraria(sospeso),null);
      assert.ok(!out["sitemap.xml"].includes(u.id(a)));
      assert.ok(out["eventi/"+u.id(a)+".html"].includes("noindex,follow"));
      assert.ok(verifica([sospeso],u).some(x=>x.motivo.includes("Orari da verificare")));
    }
    const variante={...a,titolo:a.titolo+" dal vivo"};
    assert.ok(verifica([a,variante],u).some(x=>x.schede.length===2));
    assert.ok(!verifica([a,{...variante,citta:"Altro comune"}],u).some(x=>x.schede.length===2));
  }
}


 // Regressione confronto liste, priorità cronologica e azioni statiche.
 {
 const free={...ev,titolo:"Concerto gratuito di prova",luogo:"Locale prova",dataInizio:"2026-12-12",dataFine:"2026-12-12",dataTesto:"Ore 20:30",costo:"Gratis",fonteUrl:"https://example.org/a"};
 const paid={...free,titolo:"Cenone di San Silvestro di prova",costo:"85 €",dataInizio:"2026-12-31",dataFine:"2026-12-31",inEvidenza:true,fonteUrl:"https://example.org/b"};
 const unknown={...free,titolo:"Prova prezzo incerto",costo:"",fonteUrl:"https://example.org/c"};
 const ny={...paid,titolo:"Veglione di Capodanno di prova",citta:"Foggia",luogo:"Altro locale",costo:"120 €",fonteUrl:"https://example.org/d"};
 const out=genera([free,paid,unknown,ny],[],"2026-12-12");
 const list=out["eventi/index.html"];
 assert.ok(list.includes('data-price="0"'));
 assert.ok(list.includes('data-price="85"'));
 assert.ok(list.includes('data-price=""'));
 assert.ok(list.includes("Prezzo da verificare"));
 assert.ok(list.indexOf(free.titolo)<list.indexOf(paid.titolo));
 const detail=out["eventi/"+u.id(free)+".html"];
 assert.ok(detail.includes("data-csf-follow-key"));
 assert.ok(detail.includes("data-csf-event-ics"));
 assert.ok(detail.includes("Aggiungi al calendario"));
 assert.ok(out["eventi/weekend.html"].includes("data-csf-list-filters"));
 assert.ok(out["eventi/hub-capodanno.html"].includes("data-csf-list-filters"));
 assert.ok(out["eventi/hub-capodanno.html"].includes("data-csf-countdown"));
 assert.ok(out["eventi/calendari.html"].includes("Copia indirizzo"));
 }

{
 const ed=require("../agenda-editoriale.js"),oggi="2026-12-12";
 const v={...ev,titolo:"Inaugurazione del Villaggio di Babbo Natale",luogo:"PalaDileo",dataInizio:oggi,dataFine:oggi,dataTesto:"Ore 20:00",indirizzoMappa:"Via dei Mandorli, Cerignola"};
 const canosa={...v,titolo:"Villaggio di Babbo Natale",citta:"Canosa di Puglia",luogo:"Via Alcide De Gasperi",dataTesto:"Ore 18:00"};
 const out=archivioPubblico.prepara([v,canosa],[],[],oggi,[],[],[]).pagine;
 for(const f of ["index.html","weekend.html",u.id(v)+".html"]){
   assert.ok(out["eventi/"+f].includes("Taglio del nastro alle ore 20:30"));
   assert.ok(!out["eventi/"+f].includes("20:00"));
 }
 assert.match(out["eventi/calendari.html"],/2 eventi = 1 a Cerignola \+ 1 nei dintorni/);
 assert.doesNotMatch(out["eventi/weekend.html"],/venerdì 11 dicembre|option value="2026-12-11"/);
 for(const nome of ["calendario","calendario-cerignola","calendario-serate"]){
   const ics=out["eventi/"+nome+".ics"].replace(/\r\n /g,"");
   assert.ok(ics.split("BEGIN:VEVENT").some(t=>t.includes(u.id(v))&&t.includes("DTSTART:20261212T193000Z")));
 }
 const registro=archivioPubblico.registraCambi([v],JSON.parse(out["eventi/agenda.json"]),[],oggi);
 assert.ok(registro.some(x=>x.id===u.id(v)&&x.precedente==="20:00"&&x.ora==="20:30"&&x.verifica===oggi&&x.fonte.includes("228733")));
 const mutato={...canosa,dataTesto:"Ore 17:00"};
 assert.equal(archivioPubblico.tutelaOrari([mutato],[canosa],oggi)[0].dataTesto,"Ore 18:00");
 assert.equal(archivioPubblico.registraCambi([canosa],[mutato],registro,oggi).at(-1).precedente,"18:00");
 for(const luogo of ["via candidature","via le candidature","via Cambio","corso degli anni","Quando: dal 02/06","Si terrà domenica"])assert.ok(ed.revisiona({...ev,luogo}).motivo);
 for(const dati of [{titolo:"Luminarie: affidamento del servizio"},{dataTesto:"Ore 20:00 / 20:30"},{costo:"Gratis oppure 15 €"},{descrizione:"Arriva la nuova…"}])assert.ok(ed.revisiona({...ev,...dati}).motivo);
 assert.equal(u.serie({...ev,titolo:'Concorso "Il Presepe"'}),u.serie({...second,titolo:'Concorso "Il Presepe"'}));
 assert.notEqual(u.serie({...ev,titolo:'Concorso "Il Presepe"'}),u.serie({...third,titolo:'Concorso "Il Presepe"'}));
}

{
 const baseEvent={tipoContenuto:"evento",titolo:"Black & White Party – Atrio 22",citta:"Barletta",luogo:"Atrio22",categoria:"Locali & Serate",dataInizio:"2026-12-31",dataFine:"2026-12-31",dataTesto:"Ore 21:00",fonteUrl:"https://2night.it/8ddcba-/capodanno-2026-atrio-22.html"};
 assert.ok(u.capodanno(baseEvent,"2026-12-31","2027-01-01"));
 assert.ok(!u.capodanno({...baseEvent,titolo:"Cenone",dataTesto:"Giorno e orario da confermare"},"2026-12-31","2027-01-01"));
 assert.ok(!u.evening({...baseEvent,dataTesto:"Evento diurno, orario non comunicato"}));
 assert.ok(!u.evening({...baseEvent,categoria:"Musica & Concerti"}));
 assert.ok(u.tonight({...baseEvent,categoria:"Musica & Concerti"},"2026-12-31"));
 assert.deepEqual(u.prezzo({costo:"Prezzo su richiesta"}),{label:"Prezzo su richiesta",min:null});
 assert.deepEqual(u.prezzo({costo:"A pagamento"}),{label:"A pagamento · importo da verificare",min:null});
 assert.deepEqual(u.prezzo({costo:"Ingresso gratuito"}),{label:"Gratis",min:0});
 assert.deepEqual(u.prezzo({costo:"6 € dalle 21:00"}),{label:"6 € dalle 21:00",min:6});
}

{
 const oldSalmo={titolo:"Capodanno in piazza Cavour – musica e DJ set",citta:"Foggia",luogo:"Piazza Cavour",indirizzoMappa:"Piazza Cavour, Foggia",categoria:"Locali & Serate",tipoContenuto:"evento",dataInizio:"2026-12-31",dataFine:"2026-12-31",fonteUrl:"https://europuglia.regione.puglia.it/web/press-regione/-/-segui-le-stelle.-festeggia-in-puglia-presentata-la-campagna-regionale-e-il-programma-delle-feste-negli-otto-capoluoghi-della-regione",dataTesto:"Gio 31 Dic 2026"};
 const oldCurci={...oldSalmo,titolo:"Capodanno al Curci – Dado, Angelo Mellone e Andrea Perroni",citta:"Barletta",luogo:"Teatro Curci",indirizzoMappa:"Teatro Curci, Corso Vittorio Emanuele II, 72, Barletta",categoria:"Teatro & Spettacoli",costo:"Ingresso libero",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/331492.html"};
 const out=archivioPubblico.prepara([oldCurci,oldSalmo],[],[],"2026-12-22",[],[],[]).pagine;
 const agenda=JSON.parse(out["eventi/agenda.json"]);
 const salmo=agenda.find(x=>x.citta==="Foggia"),curci=agenda.find(x=>x.citta==="Barletta");
 assert.equal(agenda.length,2);
 assert.equal(salmo.dataInizio,"2026-12-30");
 assert.equal(u.fasciaOraria(salmo)[0],"22:00");
 assert.equal(u.prezzo(salmo).min,0);
 assert.ok(!u.capodanno(salmo,"2026-12-31","2027-01-01"));
 assert.equal(u.id(oldCurci),u.id(curci));
 assert.equal(u.prezzo(curci).min,60);
 // Il radar alterna l’URL Tacco con la fonte ufficiale Puglia Culture.
 const varianteCurci={...oldCurci,fonteUrl:"https://www.pugliaculture.it/evento/il-ripetente-mezzanotte-dautore/",dataTesto:"Ore 22:00 · Apertura porte 21:30",descrizione:"Dado presenta Il Ripetente, seguito da Mezzanotte d’autore con Angelo Mellone e Andrea Perroni. Apertura porte 21:30, sipario 22:00; biglietti da 60 a 80 euro."};
 const canonico=archivioPubblico.prepara([varianteCurci],[],[],"2026-12-25",[],[],[]).pagine;
 const curciCanonico=JSON.parse(canonico["eventi/agenda.json"])[0];
 assert.equal(u.id(curciCanonico),u.id(curci));
 assert.equal(u.prezzo(curciCanonico).min,60,"La fonte Puglia Culture non deve ripristinare il falso gratis");
 assert.equal(curciCanonico.costo,curci.costo);
 assert.match(curciCanonico.prenotazioniUrl,/vivaticket/);
 assert.ok(!canonico["eventi/"+u.id(curciCanonico)+".html"].includes('"isAccessibleForFree":true'));
 const {revisiona}=require("../agenda-editoriale.js");
 for(const x of [{...varianteCurci,dataInizio:"2027-12-31",dataFine:"2027-12-31"},{...varianteCurci,luogo:"Altro teatro"},{...varianteCurci,fonteUrl:"https://example.test/other"}])
   assert.equal(revisiona(x).ev.costo,"Ingresso libero");
 assert.equal(u.fasciaOraria(curci)[0],"22:00");
 assert.ok(!out["eventi/"+u.id(curci)+".html"].includes('"isAccessibleForFree":true'));
 assert.ok(out["eventi/"+u.id(oldSalmo)+".html"].includes('http-equiv="refresh"'));
 assert.ok(!out["eventi/hub-capodanno.html"].includes(u.id(salmo)));
 assert.ok(out["eventi/hub-capodanno.html"].includes(u.id(curci)));
 assert.ok(!out["sitemap.xml"].includes(u.id(oldSalmo)));
 assert.ok(out["sitemap.xml"].includes(u.id(salmo)));
 assert.ok(out["eventi/calendario.ics"].includes("DTSTART:20261230T210000Z"));
 // Una rettifica della data può rendere il candidato scaduto dopo il filtro iniziale.
 const nelGiorno=archivioPubblico.prepara([oldCurci,oldSalmo],[],[],"2026-12-30",[],[],[]);
 assert.equal(nelGiorno.numeroEventi,2,"Salmo resta il 30 dicembre, data reale dell'evento");
 const dopoScadenza=archivioPubblico.prepara([oldCurci,oldSalmo],[],[],"2026-12-31",[],[],[]);
 assert.equal(dopoScadenza.numeroEventi,1,"Salmo scaduto non riappare il 31 dicembre con la data sorgente errata");
 assert.deepEqual(JSON.parse(dopoScadenza.pagine["eventi/agenda.json"]).map(u.id),[u.id(curci)]);
 assert.ok(!dopoScadenza.pagine["sitemap.xml"].includes(u.id(salmo)));
 assert.ok(!dopoScadenza.pagine["eventi/calendario.ics"].includes(u.id(salmo)));
 const second=genera([salmo,curci],[],"2026-12-22",[u.id(oldSalmo)+".html"]);
 assert.ok(second["eventi/"+u.id(oldSalmo)+".html"].includes('http-equiv="refresh"'));
 const manualSalmo={titolo:"Salmo in concerto in piazza Cavour",citta:"Foggia",luogo:"Piazza Cavour",indirizzoMappa:"Piazza Cavour, Foggia",categoria:"Musica & Concerti",tipoContenuto:"evento",inEvidenza:false,dataInizio:"2026-12-30",dataFine:"2026-12-30",dataTesto:"Ore 22:00",costo:"Ingresso libero",descrizione:"Il 30 dicembre Salmo sale sul palco di piazza Cavour. DJ set prima e dopo il concerto.",fonteUrl:"https://www.comune.foggia.it/s3/2821/allegati/programma-natale-a-foggia-2026.pdf",locandinaUrl:"https://example.test/locandina.jpg"};
 for(const auto of [[oldSalmo],[salmo],[]]){
   const unito=archivioPubblico.prepara(auto,[],[],"2026-12-24",[],[],[manualSalmo]).pagine;
   const elenco=JSON.parse(unito["eventi/agenda.json"]);
   assert.equal(elenco.length,1,"Salmo una scheda con entrambe le versioni o manuale da solo");
   assert.equal(u.id(elenco[0]),u.id(manualSalmo));
   assert.equal(elenco[0].locandinaUrl,manualSalmo.locandinaUrl);
   assert.equal(u.prezzo(elenco[0]).min,0);
   assert.equal(u.fasciaOraria(elenco[0])[0],"22:00");
   if(auto.length)assert.equal(elenco[0].fonteSecondaria,salmo.fonteUrl);
   for(const storico of [u.id(oldSalmo),u.id(salmo)]){
     assert.match(unito["eventi/"+storico+".html"],/http-equiv="refresh"/);
     assert.ok(unito["eventi/"+storico+".html"].includes(u.id(manualSalmo)+".html"));
     assert.ok(!unito["sitemap.xml"].includes(storico));
   }
   assert.ok(unito["sitemap.xml"].includes(u.id(manualSalmo)));
   assert.equal((unito["eventi/calendario.ics"].match(/BEGIN:VEVENT/g)||[]).length,1);
 }
 const aliasTeatro=[{titolo:"Arlecchino – Luana Gramegna",citta:"Manfredonia",luogo:"Teatro Comunale Lucio Dalla",categoria:"Teatro & Spettacoli",tipoContenuto:"evento",dataInizio:"2027-02-28",dataFine:"2027-02-28",dataTesto:"Ore 21:00",descrizione:"Zaches Teatro presenta Arlecchino con Luana Gramegna.",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/335523.html"},{titolo:"Eleazaro Rossi - KAMIKAZE",citta:"Andria",luogo:"Spazio Duende",categoria:"Teatro & Spettacoli",tipoContenuto:"evento",dataInizio:"2027-05-16",dataFine:"2027-05-16",dataTesto:"Ore 21:00",descrizione:"Spettacolo dal vivo di Eleazaro Rossi, Kamikaze.",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/338059.html"}];
 const aliasOut=genera(aliasTeatro,[],"2026-12-24");
 for(const [i,oldId] of ["manfredonia-2027-02-28-manfredonia-arlecchino-luana-gramegna","andria-2027-05-16-andria-eleazaro-rossi-kamikaze"].entries()){
   assert.match(aliasOut["eventi/"+oldId+".html"],/http-equiv="refresh"/);
   assert.ok(aliasOut["eventi/"+oldId+".html"].includes(u.id(aliasTeatro[i])+".html"));
   assert.ok(!aliasOut["sitemap.xml"].includes(oldId));
 }
 assert.ok(aliasOut["eventi/index.html"].includes('data-today="2026-12-24"'));
 // Il giorno tecnico del filtro non rinnova lastmod senza modifiche reali.
 genera.conLastmod(aliasOut,"",()=>null,"2026-12-24");
 const tomorrow=genera(aliasTeatro,[],"2026-12-25");
 genera.conLastmod(tomorrow,aliasOut["sitemap.xml"],p=>aliasOut[p],"2026-12-25");
 assert.ok(!tomorrow["sitemap.xml"].includes("<lastmod>2026-12-25</lastmod>"));
 assert.ok(tomorrow["eventi/index.html"].includes('data-today="2026-12-25"'));
 const changed=genera([{...aliasTeatro[0],descrizione:"Nuove informazioni verificate."},aliasTeatro[1]],[],"2026-12-25");
 genera.conLastmod(changed,aliasOut["sitemap.xml"],p=>aliasOut[p],"2026-12-25");
 assert.ok(changed["sitemap.xml"].includes("<lastmod>2026-12-25</lastmod>"));

 const sameTitleOtherYear={...oldCurci,dataInizio:"2027-12-31",dataFine:"2027-12-31"};
 assert.equal(require("../agenda-editoriale.js").revisiona(sameTitleOtherYear).ev.costo,"Ingresso libero");
}

{
 const {coppie,riconcilia,revisiona}=require("../agenda-editoriale.js");
 const titoli=[
   ["La Sanda Vigilia – Andrisound, MAT|TONI e Amarena999","SANDA VIGILIA · Andrisound + MAT|TONI + Amarena"],
   ["Crudo Sound – Reality Grey, The Oneiric Tide e Susta’s","CRUDO SOUND Vol. 11"],
   ["Aldolà Chivalà – Concerto di Santo Stefano","CONCERTI A CORTE · Aldolà Chivalà live + o! michello!"],
   ["Natale con Francesco – Presepe vivente nel centro storico","Trani | Presepe Vivente 21ª Edizione: \"Natale con Francesco\""]
 ];
 for(const [i,p] of coppie.slice(8,12).entries()){
   const [a,b]=[p.conserva,p.rinvia].map(([fonteUrl,luogo],j)=>({titolo:titoli[i][j],citta:p.comune,categoria:"Musica & Concerti",tipoContenuto:"evento",
      dataInizio:p.data,dataFine:j&&p.dataFineRinviata||p.data,dataTesto:j?"":"Ore "+p.ora,fonteUrl,luogo,costo:j?"A pagamento":"",descrizione:"Evento con programma pubblicato"}));
   assert.equal(u.id(a),p.conserva[2]);
   assert.equal(u.id(b),p.rinvia[2]);
   const replica=p.replicaRichiesta?{...a,dataInizio:"2026-12-27",dataFine:"2026-12-27"}:null;
   const input=replica?[a,b,replica]:[a,b];
   assert.equal(riconcilia([b]).rinvii.size,0);
   assert.equal(riconcilia(input.map(x=>x===b?{...b,luogo:"Altra sede"}:x)).rinvii.size,0);
   const pgs=archivioPubblico.prepara(input,[],[],"2026-12-22",[],[],[]).pagine;
   const righe=JSON.parse(pgs["eventi/agenda.json"]);
   assert.equal(righe.length,replica?2:1);
   assert.ok(pgs["eventi/"+u.id(b)+".html"].includes('content="0;url='+base+"eventi/"+u.id(a)+'.html"'));
   assert.ok(!pgs["sitemap.xml"].includes(u.id(b)));
   if(replica){
     assert.ok(righe.some(x=>x.dataInizio==="2026-12-26")&&righe.some(x=>x.dataInizio==="2026-12-27"));
     assert.equal(riconcilia([a,b],"2026-12-22").rinvii.size,0,"Non sopprimere il solo record che copre anche il 27");
     assert.equal(riconcilia([b,replica],"2026-12-22").rinvii.size,0,"Non sopprimere il 26 ancora futuro");
     const dopo=genera([b,replica],[],"2026-12-27",[u.id(b)+".html"]);
     assert.ok(dopo["eventi/"+u.id(b)+".html"].includes('content="0;url='+base+"eventi/"+u.id(replica)+'.html"'));
   }
 }
 // Alternanza Nightoutz del medesimo evento Aldolà: stesso luogo, giorno e ora.
 const aAldola={titolo:"Aldolà Chivalà – Concerto di Santo Stefano",citta:"Andria",categoria:"Locali & Serate",tipoContenuto:"evento",luogo:"Officina San Domenico",dataInizio:"2026-12-26",dataFine:"2026-12-26",dataTesto:"Ore 21:00",costo:"6 €",descrizione:"Concerto di Santo Stefano.",fonteUrl:"https://puglia.piazzainfesta.it/andria/aldola-chivala-live-selezione-musicale-213862"};
 const bAldola={...aAldola,titolo:"Aldolà Chivalà e O! Michello!",costo:"Consulta la fonte",fonteUrl:"https://nightoutz.it/eventi/aldola-chivala-e-o-michello/"};
 const cAldola={...bAldola,titolo:"CONCERTI A CORTE · Aldolà Chivalà live + o! michello!",dataTesto:"Sab 26 Dic 2026",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/341641.html"};
 for(const input of [[aAldola,bAldola],[aAldola,cAldola],[aAldola,bAldola,cAldola]]){
   const pgs=archivioPubblico.prepara(input,[],[],"2026-12-25",[],[],[]).pagine;
   const righe=JSON.parse(pgs["eventi/agenda.json"]);
   assert.equal(righe.length,1);assert.equal(righe[0].costo,"11 € indicati dall’organizzatore");
   assert.ok(pgs["eventi/"+u.id(bAldola)+".html"].includes('content="0;url='+base+"eventi/"+u.id(aAldola)+'.html"'));
   assert.ok(!pgs["sitemap.xml"].includes(u.id(bAldola)));
 }
 assert.equal(riconcilia([aAldola,{...bAldola,dataTesto:"Ore 20:00"}]).rinvii.size,0);
 assert.equal(riconcilia([aAldola,{...bAldola,luogo:"Altra sede"}]).rinvii.size,0);
 assert.equal(riconcilia([bAldola]).rinvii.size,0);
 // Titolo senza prefisso città: il raccoglitore lo ha ripubblicato con un altro slug.
 const corretto={titolo:"Natale con Francesco – Presepe vivente nel centro storico",citta:"Trani",categoria:"Famiglie & Bambini",luogo:"Centro storico – ingresso da via Beltrani",dataInizio:"2026-12-26",dataFine:"2026-12-26",dataTesto:"Ore 17:00–20:00",costo:"Offerta volontaria 2 €",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/341304.html"};
 const replica={...corretto,dataInizio:"2026-12-27",dataFine:"2026-12-27"};
 const sovrapposto={...corretto,titolo:'Presepe Vivente 21ª Edizione: "Natale con Francesco"',luogo:"Centro storico Trani",dataFine:"2026-12-27",dataTesto:"Dal 26 Dic al 27 Dic 2026",costo:"A pagamento"};
 const pgs=archivioPubblico.prepara([corretto,sovrapposto,replica],[],[],"2026-12-24",[],[],[]).pagine;
 const righe=JSON.parse(pgs["eventi/agenda.json"]);
 assert.equal(righe.length,2);assert.deepEqual(righe.map(e=>e.dataInizio).sort(),["2026-12-26","2026-12-27"]);
 assert.ok(righe.every(e=>e.costo==="Offerta volontaria 2 €"&&e.dataTesto==="Ore 17:00–20:00"));
 assert.ok(pgs["eventi/"+u.id(sovrapposto)+".html"].includes('content="0;url='+base+"eventi/"+u.id(corretto)+'.html"'));
 assert.ok(!pgs["sitemap.xml"].includes(u.id(sovrapposto)));
 assert.equal(riconcilia([corretto,sovrapposto],"2026-12-24").rinvii.size,0);
 const baraonda={titolo:"Vigilia al Baraonda – Capri Band e DJ set",citta:"Cerignola",categoria:"Locali & Serate",luogo:"Baraonda",dataInizio:"2026-12-24",dataFine:"2026-12-24",dataTesto:"Ore 11:00–21:00",fonteUrl:"https://example.test/baraonda"};
 assert.ok(u.evening(baraonda)&&u.tonight(baraonda,"2026-12-24"));
 assert.ok(!u.evening({...baraonda,dataTesto:"Ore 11:00–16:00"}));
 assert.ok(!u.evening({...baraonda,dataTesto:"Dalle ore 11:30"}));
 assert.ok(!u.evening({...baraonda,dataTesto:"Evento diurno · Ore 11:00–21:00"}));
 const hub=genera([baraonda],[],"2026-12-24")["eventi/hub-serate.html"];
 assert.ok(hub.includes("Vigilia al Baraonda"));
 const storici=[
   ["Il sangue mai lavato","2027-03-31","https://comune.cerignola.fg.it/vivere-il-comune/eventi/il-sangue-mai-lavato/"],
   ["Workshop gratuito 5 minuti e inizio","2027-06-09","https://comune.cerignola.fg.it/vivere-il-comune/eventi/workshop-gratuito-5-minuti-e-inizio/"]
 ];
 for(const [titolo,data,fonteUrl] of storici){
   const x={titolo,citta:"Cerignola",luogo:"Sala",dataInizio:data,dataFine:data,fonteUrl};
   assert.match(revisiona(x).motivo,/Edizione storica/);
   assert.doesNotMatch(revisiona({...x,dataInizio:"2028-03-31",dataFine:"2028-03-31"}).motivo||"",/Edizione storica/);
 }
}

{
 const fs=require("node:fs");
 const targets={"cerignola":"/eventi/cerignola.html","hub-serate":"/eventi/hub-serate.html","hub-capodanno":"/eventi/hub-capodanno.html","calendari":"/eventi/calendari.html","oggi":"/?vista=oggi","capodanno-2026-27":"/eventi/hub-capodanno.html"};
 for(const [name,path] of Object.entries(targets)){
   const h=fs.readFileSync(name+"/index.html","utf8");
   assert.ok(h.includes('http-equiv="refresh" content="0;url=https://chesifacerignola.it'+path+'"'));
   assert.ok(h.includes('href="https://chesifacerignola.it'+path+'"'));
   assert.ok(h.includes('name="robots" content="noindex,follow"'));
   assert.ok(!h.includes("github.io"));
 }
 assert.ok(fs.readFileSync("index.html","utf8").includes('urlParams.get("vista")==="oggi"'));
}
{
 const {riconcilia,coppie}=require("../agenda-editoriale.js");
 const p=coppie.find(x=>x.locandinaPerSerie),locandina="https://chesifacerignola.it/locandine/admin/circo-fixture.jpg";
 const a={titolo:"Circo Città di Roma – spettacoli delle feste",tipoContenuto:"evento",categoria:"Famiglie & Bambini",citta:"Cerignola",luogo:"Circo Città di Roma",dataInizio:"2026-12-25",dataFine:"2026-12-29",dataTesto:p.testoConserva,fonteUrl:p.conserva[0],descrizione:"Spettacoli delle feste; riposo nelle date previste.",costo:"Debutto 8 € totali online"};
 const b={...a,titolo:"Circo Città di Roma – Debutto natalizio e K-Pop Tribute",dataFine:a.dataInizio,dataTesto:"Ore 19:30",fonteUrl:p.rinvia[0],locandinaUrl:locandina};
 const c={...a,dataInizio:"2027-01-01",dataFine:"2027-01-04",dataTesto:"1–4 gennaio · ogni giorno alle 17:00 e 19:30"};
 const d={...a,dataInizio:"2027-01-06",dataFine:"2027-01-10",dataTesto:"6–10 gennaio · ogni giorno alle 17:00 e 19:30"};
 const x=riconcilia([a,b,c,d],"2026-12-22");
 assert.equal(x.rinvii.get(b),a);
 for(const e of [a,c,d])assert.equal(x.rettifiche.get(e).locandinaUrl,locandina);
 assert.equal(riconcilia([b,c,d],"2026-12-22").rinvii.size,0);
 assert.equal(riconcilia([{...a,dataFine:"2026-12-26"},b,c,d],"2026-12-22").rinvii.size,0);
 const out=archivioPubblico.prepara([a,b,c,d],[],[],"2026-12-22",[],[],[]).pagine;
 assert.equal(JSON.parse(out["eventi/agenda.json"]).length,3);
 assert.ok(out["eventi/"+u.id(b)+".html"].includes('content="0;url='+base+"eventi/"+u.id(a)+'.html"'));
}

{
 const ed=require("../agenda-editoriale.js"),a={titolo:"La Sanda Vigilia – Andrisound, MAT|TONI e Amarena999",tipoContenuto:"evento",categoria:"Locali & Serate",citta:"Andria",luogo:"Officina San Domenico",dataInizio:"2026-12-24",dataFine:"2026-12-24",dataTesto:"Ore 12:00–20:00",fonteUrl:"https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/",descrizione:"Otto ore di musica all’Officina San Domenico."};
 for(const [titolo,fonteUrl,ora] of [["SANDA VIGILIA · Andrisound + MAT|TONI + Amarena","https://iltaccodibacco.it/puglia/eventi/341584.html","13:00"],["Sanda Vigilia – Andrisound, Mat|Toni e Amarena","https://nightoutz.it/eventi/sanda-vigilia-andrisound-mattoni-e-amarena/","14:00"]]){
   const b={...a,titolo,fonteUrl,dataTesto:"Ore "+ora,costo:"Consulta la fonte"};
   assert.equal(ed.riconcilia([a,b]).rinvii.get(b),a);
   assert.equal(ed.riconcilia([a,{...b,dataTesto:"Ore 22:00"}]).rinvii.size,0);
   const out=archivioPubblico.prepara([a,b],[],[],"2026-12-23",[],[],[]).pagine;
   const rows=JSON.parse(out["eventi/agenda.json"]);assert.equal(rows.length,1);assert.equal(rows[0].costo,"3 € · esenzioni in descrizione");
   assert.equal(u.titoloVisibile(rows[0]),"Sanda Vigilia – Andrisound, MAT|TONI e Amarena");
   assert.ok(out["eventi/"+u.id(b)+".html"].includes('http-equiv="refresh"'));
   assert.ok(!out["sitemap.xml"].includes(u.id(b)));
 }
 const plaza={titolo:"Xmas in Plaza",citta:"Cerignola",luogo:"Caffè Plaza",dataInizio:"2026-12-24",dataFine:"2026-12-24",dataTesto:"Evento diurno, orario non comunicato",costo:"Non comunicato",locandinaUrl:"https://chesifacerignola.it/locandine/caffe-plaza-xmas-2026-12-24.jpg",descrizione:"Vigilia di Natale con Caffè Plaza."};
 const corretto=ed.revisiona(plaza).ev;assert.match(corretto.descrizione,/349 781 2215/);assert.equal(corretto.costo,plaza.costo);assert.equal(corretto.dataTesto,plaza.dataTesto);
 assert.equal(ed.revisiona({...plaza,dataInizio:"2027-12-24",dataFine:"2027-12-24"}).ev.descrizione,plaza.descrizione);
}
{
 const spettacolo={titolo:"Basta un filo di rossetto – Barbara Foria",tipoContenuto:"evento",categoria:"Teatro & Spettacoli",citta:"Cerignola",luogo:"Teatro Mercadante",dataInizio:"2027-01-20",dataFine:"2027-01-20",dataTesto:"Ore 21:00",fonteUrl:"https://iltaccodibacco.it/puglia/eventi/331609.html",descrizione:"Uno spettacolo di Barbara Foria."};
 const path="eventi/cerignola-2027-01-20-cerignola-basta-un-filo-di-rossetto-barbara-foria.html";
 const out=genera([spettacolo],[],"2026-12-23");assert.ok(out[path]?.includes('http-equiv="refresh"'));assert.ok(!out['sitemap.xml'].includes(path));
 for(const bad of [{...spettacolo,fonteUrl:"https://example.test/other"},{...spettacolo,luogo:"Altro teatro"},{...spettacolo,dataFine:"2027-01-21"}])assert.ok(!genera([bad],[],"2026-12-23")[path]);
 assert.ok(!genera([spettacolo],[],"2027-01-21")[path]);
}

// Sport: calendari istituzionali indipendenti dall'archivio degli eventi.
{
  const c=require("../sport-calendario.json"),page=genera([],[],"2026-12-24");
  const path="eventi/sport.html", h=page[path];
  assert.ok(h.includes('href="'+base+path+'"'));
  assert.ok(page["sitemap.xml"].includes(base+path));
  assert.equal((h.match(/data-sport-date=/g)||[]).length,27);
  assert.match(h,/Cosenza – Audace Cerignola/);
  assert.match(h,/Enzo FLV Cerignola – Cuccvolley/);
  assert.match(h,/Podistica Santo Stefano/);
  assert.ok(!page["eventi/index.html"].includes("Cosenza – Audace Cerignola"));
  assert.ok(!page["eventi/calendario.ics"].includes("Cosenza"));
  assert.ok(!genera([],[],"2027-01-03")[path].includes('data-sport-date="2027-01-02"'));
  assert.equal((genera([],[],"2027-06-01")[path].match(/data-sport-date=/g)||[]).length,0);
  assert.equal(c.podistica.incontri.length,0);
  assert.equal(c.calcio.incontri.length,12);assert.equal(c.volley.incontri.length,15);
  assert.ok(require("fs").readFileSync("index.html","utf8").includes('class="smart-filter-btn csf-sport-link" href="eventi/sport.html"'));
  assert.ok(require("fs").readFileSync("index.html","utf8").includes('querySelectorAll(".smart-filter-btn[data-smart-filter]")'));
}
{
 // I due URL della segnalazione Search Console e la replica del 4 aprile.
 const teatro=(data,titolo,scheda)=>({
   titolo,citta:"Manfredonia",luogo:"Teatro Comunale Lucio Dalla",categoria:"Teatro & Spettacoli",
   dataInizio:data,dataFine:data,dataTesto:"Ore 10:00",tipoContenuto:"evento",
   fonteUrl:"https://iltaccodibacco.it/puglia/eventi/"+scheda+".html",descrizione:"Spettacolo teatrale."
 });
 const nini=teatro("2027-03-15","Ninì e la Balena",335528);
 const smile="Smile. Un sorriso e forse una lacrima";
 const mellone={...teatro("2027-04-02","Ripetizioni d’amore: ditemi se ho capito bene! – Angelo Mellone",331613),
   citta:"Cerignola",luogo:"Teatro Mercadante"};
 const casi=[
   [{...teatro("2027-03-10","Lenor – Nunzia Antonino",335526),dataFine:"2027-03-11"},"manfredonia-2027-03-10-manfredonia-lenor-nunzia-antonino"],
   [teatro("2027-03-12","Arrivano i dunque. (Avannotti, sole Blu e la storia della giovane Saracinesca) – Ales",335527),
     "manfredonia-2027-03-12-manfredonia-arrivano-i-dunque-avannotti-sole-blu-e-la-storia-della-giovane-sarac"],
   [nini,"manfredonia-2027-03-15-manfredonia-nini-e-la-balena"],
   [teatro("2027-04-04",smile,335532),"manfredonia-2027-04-04-manfredonia-smile-un-sorriso-e-forse-una-lacrima"],
   [teatro("2027-04-05",smile,335533),"manfredonia-2027-04-05-manfredonia-smile-un-sorriso-e-forse-una-lacrima"],
   [teatro("2027-04-08","L’angelo del Focolare – Emma Dante",335534),"manfredonia-2027-04-08-manfredonia-l-angelo-del-focolare-emma-dante"],
   [mellone,"cerignola-2027-04-02-ripetizioni-d-amore-ditemi-se-ho-capito-bene"]
 ];
 const pagine=genera(casi.map(([e])=>e),[],"2027-01-01");
 for(const [e,vecchio] of casi){
   const path="eventi/"+vecchio+".html",dest="eventi/"+u.id(e)+".html",url=base+dest;
   const alias=pagine[path];
   assert.ok(alias?.includes('http-equiv="refresh" content="0;url='+url+'"'),path);
   assert.ok(alias.includes('rel="canonical" href="'+url+'"')&&alias.includes('content="noindex,follow"'));
   assert.ok(alias.includes('<a href="'+url+'">'));
   assert.ok(pagine[dest].includes('rel="canonical" href="'+url+'"')&&!pagine[dest].includes('http-equiv="refresh"'));
   assert.ok(pagine["sitemap.xml"].includes("<loc>"+url+"</loc>"));
   for(const k of ["sitemap.xml","eventi/index.html","eventi/calendario.ics"])assert.ok(!pagine[k].includes(path));
 }
 const path="eventi/manfredonia-2027-03-15-manfredonia-nini-e-la-balena.html";
 for(const cambio of [{luogo:"Altro teatro"},{fonteUrl:"https://example.test/altro"},{dataFine:"2027-03-16"},{titolo:"Altro spettacolo"}])
   assert.ok(!genera([{...nini,...cambio}],[],"2027-01-01")[path]);
 assert.ok(!genera([nini],[],"2027-03-16")[path]);
 const mod=require("../event-moderation.js");
 const nascosto={key:mod.chiave(nini),...mod.record(nini,"nascosto")};
 assert.ok(!genera([nini],[],"2027-01-01",[],[nascosto])[path]);
}

// Duplicato verificato DJ Tennis e tre false date/ordinanze. Nessun titolo generico soppresso.
{
 const {prepara}=require("../scripts/genera-archivio-pubblico.cjs"),{revisiona,riconcilia}=require("../agenda-editoriale.js");
 const {primary,secondary,excluded}={
  "primary": {
    "titolo": "DJ Tennis – Around Us x Iterum",
    "citta": "Bisceglie",
    "luogo": "Divine Club - Invernale",
    "categoria": "Locali & Serate",
    "tipoContenuto": "evento",
    "dataInizio": "2027-01-05",
    "dataFine": "2027-01-06",
    "dataTesto": "Mar 5 Gen 2027 · Ore 22:30–05:00 del 06/01",
    "indirizzoMappa": "Viale Ponte Lama, 9, Bisceglie",
    "costo": "Da 11,50 € secondo la biglietteria",
    "descrizione": "DJ set di DJ Tennis al Divine Club nella notte della Befana. Ingresso consentito dai 23 anni secondo la biglietteria ufficiale. Prevendita TicketSMS.",
    "fonteUrl": "https://www.ticketsms.it/event/Around-Us-X-Iterum-Dj-Tennis-Bisceglie-Divine-Club-Invernale-05-01-2027",
    "locandinaUrl": "https://rivieradisco.it/wp-content/uploads/2026/12/48cdafa9-d846-4afe-8cf8-4778b14270f5.jpg"
  },
  "secondary": {
    "titolo": "DJ Tennis al Divine",
    "citta": "Bisceglie",
    "luogo": "Divine Club",
    "categoria": "Locali & Serate",
    "tipoContenuto": "evento",
    "dataInizio": "2027-01-05",
    "dataFine": "2027-01-05",
    "dataTesto": "Mar 05 Gen 2027",
    "indirizzoMappa": "Divine Club, Bisceglie, BT, Italia",
    "costo": "Consulta la fonte",
    "descrizione": "Serata pubblicata sul calendario Nightz. Verifica condizioni di ingresso e disponibilità con il locale.",
    "fonteUrl": "https://nightoutz.it/eventi/dj-tennis-al-divine/",
    "locandinaUrl": "https://nightoutz.it/wp-content/uploads/locandina-dj-tennis-al-divine-2027-01-05.webp"
  },
  "excluded": [
    {
      "titolo": "Minervino Murge, Capodanno senza botti: scatta il divieto fino al 6 gennaio",
      "citta": "Minervino Murge",
      "luogo": "pubblico",
      "categoria": "Attività diurne",
      "tipoContenuto": "evento",
      "dataInizio": "2027-01-06",
      "dataFine": "2027-01-06",
      "dataTesto": "Mer 06 Gen 2027",
      "indirizzoMappa": "pubblico, Minervino Murge",
      "costo": "Non specificato nella fonte",
      "descrizione": "Festeggiare l'arrivo del nuovo anno senza botti, nel rispetto delle persone e degli animali.",
      "fonteUrl": "https://www.minervinoviva.it/notizie/minervino-murge-capodanno-senza-botti-scatta-il-divieto-fino-al-6-gennaio/"
    },
    {
      "titolo": "Pranzo del 25 aprile con DJ Set di Maxime | Calamarando",
      "citta": "Manfredonia",
      "luogo": "Calamarando",
      "categoria": "Locali & Serate",
      "tipoContenuto": "evento",
      "dataInizio": "2027-04-25",
      "dataFine": "2027-04-25",
      "dataTesto": "Dom 25 Apr 2027",
      "indirizzoMappa": "Calamarando, Manfredonia",
      "costo": "Non specificato nella fonte",
      "descrizione": "Il 25 aprile si accende anche a pranzo 🎧",
      "fonteUrl": "https://manfredoniaeventi.com/evento/pranzo-del-25-aprile-con-dj-set-di-maxime-calamarando-manfredonia-25-aprile-2026/"
    },
    {
      "titolo": "Pranzo del 1 maggio con DJ Set di Daniele Marasco | Calamarando",
      "citta": "Manfredonia",
      "luogo": "Calamarando",
      "categoria": "Locali & Serate",
      "tipoContenuto": "evento",
      "dataInizio": "2027-05-01",
      "dataFine": "2027-05-01",
      "dataTesto": "Sab 01 Mag 2027",
      "indirizzoMappa": "Calamarando, Manfredonia",
      "costo": "Non specificato nella fonte",
      "descrizione": "Il 1 maggio da Calamarando , sul lungomare di Manfredonia, si accende una giornata tra pranzo, musica e dj set .",
      "fonteUrl": "https://manfredoniaeventi.com/evento/pranzo-del-1-maggio-con-dj-set-di-daniele-marasco-calamarando-manfredonia-1-maggio-2026/"
    }
  ]
};
 const input=[secondary,primary,...excluded];
 const out=prepara(input,[],[],"2027-01-01",[],[],[],"2027-01-01T12:46:00+01:00").pagine;
 const rows=JSON.parse(out["eventi/agenda.json"]);assert.equal(rows.length,1);
 assert.equal(u.id(rows[0]),u.id(primary));assert.equal(rows[0].locandinaUrl,primary.locandinaUrl);assert.equal(rows[0].dataFine,primary.dataFine);
 assert.ok(out["eventi/"+u.id(secondary)+".html"].includes(u.id(primary)));
 for(const e of excluded){const path="eventi/"+u.id(e)+".html";assert.ok(out[path].includes("noindex,follow"));assert.ok(!out["sitemap.xml"].includes(path));assert.ok(revisiona({...e,fonteUrl:"https://example.test/annuncio2027"}).ev);}
 assert.ok(!riconcilia([secondary]).rinvii.has(secondary));assert.equal(riconcilia([primary,secondary]).rinvii.get(secondary),primary);
 for(const q of [{...secondary,fonteUrl:"https://example.test/altro"},{...secondary,luogo:"altro"},{...secondary,dataInizio:"2027-01-06",dataFine:"2027-01-06"},{...secondary,dataTesto:"Ore 16:00"}])assert.ok(!riconcilia([primary,q]).rinvii.has(q));
}

// Il vecchio permalink del tango resta consultabile, senza date giornaliere spurie né indicizzazione.
{
 const fonte="https://romateatrocinema.it/?mec-events=corso-di-tango-argentino&occurrence=2027-01-13";
 const baseTango={titolo:"CORSO DI TANGO ARGENTINO",citta:"Cerignola",luogo:"Roma Teatro Cinema E…",categoria:"Teatro & Spettacoli",tipoContenuto:"evento",fonteUrl:fonte,descrizione:"Lezione settimanale con iscrizione.",costo:"Non specificato nella fonte"};
 const r=(d)=>({...baseTango,dataInizio:d,dataFine:d,dataTesto:"Ore 20:00"});
 const oldPath="eventi/cerignola-2027-01-14-corso-di-tango-argentino.html";
 const first=genera([r("2027-01-13"),r("2027-01-20")],[],"2027-01-01");
 assert.ok(first[oldPath].includes("noindex,follow"));
 assert.ok(first[oldPath].includes("cerignola-2027-01-13-corso-di-tango-argentino.html"));
 assert.ok(!first["sitemap.xml"].includes(oldPath));
 const next=genera([r("2027-01-13"),r("2027-01-20")],[],"2027-01-14");
 assert.ok(next[oldPath].includes("cerignola-2027-01-20-corso-di-tango-argentino.html"));
 const expired=genera([r("2027-01-13")],[],"2027-05-27",[oldPath.slice(7)]);
 assert.ok(expired[oldPath].includes("noindex,follow")&&expired[oldPath].includes("Consulta la fonte"));
 assert.ok(!expired["sitemap.xml"].includes(oldPath));
 const unrelated=genera([{...r("2027-01-20"),fonteUrl:"https://example.test/altro"}],[],"2027-01-14",[oldPath.slice(7)]);
 assert.ok(!unrelated[oldPath].includes("cerignola-2027-01-20-corso-di-tango-argentino.html"));
 assert.ok(!genera([],[],"2027-01-14")[oldPath]);
 const legacy=genera([{...r("2027-01-14"),dataFine:"2027-05-27"}],[],"2027-01-01");
 assert.ok(!legacy[oldPath].includes("Il vecchio intervallo non rappresentava"));
}

// La fonte del cinema tronca il nome della sede: applicare la verifica dopo
// la normalizzazione esistente, prima di generare tutti i prodotti pubblici.
{
 const raw={tipoContenuto:'evento',citta:'Cerignola',categoria:'Teatro & Spettacoli',titolo:'BENTORNATI AL SUD',dataTesto:'Lun 04 Gen 2027',dataInizio:'2027-01-04',dataFine:'2027-01-04',luogo:'Roma Teatro Cinema E…',indirizzoMappa:'Roma Teatro Cinema E…, Corso Roma, 49, Cerignola',costo:'€8,00',descrizione:'BENTORNATI AL SUD presso Roma Teatro Cinema E… (Cerignola).',fonteUrl:'https://romateatrocinema.it/?mec-events=bentornati-al-sud&occurrence=2027-01-01'};
 const {revisiona}=require('../agenda-editoriale.js'),{prepara,tutelaOrari}=require('../scripts/genera-archivio-pubblico.cjs');
 const id='cerignola-2027-01-04-bentornati-al-sud';
 const arricchito=revisiona(raw).ev;
 assert.equal(u.id(arricchito),id);
 assert.equal(arricchito.luogo,'Roma Teatro Cinema');
 assert.equal(arricchito.dataTesto,'Ore 20:00 e 22:00');
 assert.equal(arricchito.fonteUrl,'https://www.multisalacorso.com/film/bentornati-al-sud/');
 assert.equal(arricchito.locandinaUrl,'https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg');
 assert.equal(arricchito.costo,'Da €8');
 assert.deepEqual(revisiona(arricchito).ev,arricchito);
 for(const diff of [{indirizzoMappa:'Corso Italia, 49, Cerignola'},{luogo:'Cinema diverso'},{citta:'Foggia'},{dataInizio:'2027-01-05',dataFine:'2027-01-05'},{fonteUrl:'https://example.org/film'},{dataTesto:'Orario diverso'}]){
  const ev=revisiona({...raw,...diff}).ev;
  assert.notEqual(ev.fonteUrl,'https://www.multisalacorso.com/film/bentornati-al-sud/');
  assert.equal(ev.locandinaUrl,undefined);
 }
 const run=items=>prepara(items,[],[],'2027-01-01',[],[],[],'2027-01-01T19:00:00Z');
 const o=run([raw]),rows=JSON.parse(o.pagine['eventi/agenda.json']);
 assert.equal(o.numeroEventi,1);assert.deepEqual(rows,[arricchito]);
 assert.ok(o.pagine['eventi/'+id+'.html'].includes('20:00 e 22:00'));
 assert.ok(o.pagine['sitemap.xml'].includes(id+'.html'));
 assert.deepEqual(JSON.parse(run(tutelaOrari([raw],rows,'2027-01-01')).pagine['eventi/agenda.json']),rows);
}

// Cinque schede verificate, con record grezzi reali e protezione degli aggiornamenti successivi.
{
 const {revisiona}=require('../agenda-editoriale.js'),{prepara}=require('../scripts/genera-archivio-pubblico.cjs');
 const raw=[
  {
    "tipoContenuto": "evento",
    "citta": "Cerignola",
    "categoria": "Teatro & Spettacoli",
    "titolo": "NELLA GIOIA E NEL DOLORE",
    "dataTesto": "Dom 03 Gen 2027",
    "dataInizio": "2027-01-03",
    "dataFine": "2027-01-03",
    "luogo": "Roma Teatro Cinema E…",
    "indirizzoMappa": "Roma Teatro Cinema E…, Corso Roma, 49, Cerignola",
    "costo": "€8,00",
    "descrizione": "Nella Gioia e nel Dolore , il film di Ferzan Ozpetek, è la storia di una diva del cinema, di un gruppo di amici e del peso dei ricordi. Un racconto che attraversa il tempo e celebra la forza dell’amore e dell’amicizia, l",
    "fonteUrl": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-03"
  },
  {
    "tipoContenuto": "evento",
    "citta": "Cerignola",
    "categoria": "Teatro & Spettacoli",
    "titolo": "NELLA GIOIA E NEL DOLORE",
    "dataTesto": "Lun 04 Gen 2027",
    "dataInizio": "2027-01-04",
    "dataFine": "2027-01-04",
    "luogo": "Roma Teatro Cinema E…",
    "indirizzoMappa": "Roma Teatro Cinema E…, Corso Roma, 49, Cerignola",
    "costo": "€8,00",
    "descrizione": "Nella Gioia e nel Dolore , il film di Ferzan Ozpetek, è la storia di una diva del cinema, di un gruppo di amici e del peso dei ricordi. Un racconto che attraversa il tempo e celebra la forza dell’amore e dell’amicizia, l",
    "fonteUrl": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-03"
  },
  {
    "locandinaUrl": "https://puglia.piazzainfesta.it/locandina/30346",
    "raccoltaAutomatica": true,
    "tipoContenuto": "evento",
    "citta": "Cerignola",
    "categoria": "Famiglie & Bambini",
    "titolo": "Natale a Palazzo – Escape room della Befana",
    "dataTesto": "Mar 05 Gen 2027 · Orario da confermare",
    "dataInizio": "2027-01-05",
    "dataFine": "2027-01-05",
    "luogo": "Palazzo Fornari",
    "indirizzoMappa": "Cerignola, Piazzale San Rocco 32",
    "costo": "Non specificato nella fonte",
    "descrizione": "Gioco di squadra per le famiglie a Palazzo Fornari, alla vigilia dell’Epifania. Verificare turni e modalità di accesso con gli organizzatori.",
    "fonteUrl": "https://puglia.piazzainfesta.it/cerignola/natale-a-palazzo-iv-edizione-186572"
  }
];
 const manual=[
  {
    "tipoContenuto": "evento",
    "inEvidenza": false,
    "titolo": "Dado Show – Mercadante che ride",
    "citta": "Cerignola",
    "luogo": "Teatro Comunale Saverio Mercadante",
    "categoria": "Teatro & Spettacoli",
    "dataInizio": "2027-01-02",
    "dataFine": "2027-01-02",
    "dataTesto": "02/01/2027 · Ore 19:00",
    "indirizzoMappa": "Piazza Matteotti 1, Cerignola (FG)",
    "descrizione": "Cabaret tra musica e parodie nella rassegna natalizia. Ingresso gratuito fino a esaurimento posti, prenotazione obbligatoria su Eventbrite dal 23 dicembre, massimo due posti per indirizzo e-mail. Disponibilità da verificare.",
    "costo": "Gratis · prenotazione obbligatoria",
    "fonteUrl": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html",
    "locandinaUrl": "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-2-dado-2-gennaio.png"
  },
  {
    "tipoContenuto": "evento",
    "inEvidenza": false,
    "titolo": "Maria Pia Timo – Mercadante che ride",
    "citta": "Cerignola",
    "luogo": "Teatro Comunale Saverio Mercadante",
    "categoria": "Teatro & Spettacoli",
    "dataInizio": "2027-01-06",
    "dataFine": "2027-01-06",
    "dataTesto": "06/01/2027 · Ore 19:00",
    "indirizzoMappa": "Piazza Matteotti 1, Cerignola (FG)",
    "descrizione": "Serata conclusiva della rassegna natalizia di cabaret. Ingresso gratuito fino a esaurimento posti, prenotazione obbligatoria su Eventbrite dal 23 dicembre, massimo due posti per indirizzo e-mail. Disponibilità da verificare.",
    "costo": "Gratis · prenotazione obbligatoria",
    "fonteUrl": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html",
    "locandinaUrl": "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-3-maria-pia-timo-6-gennaio.png"
  }
];
 const film='https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg';
 const escape='https://puglia.piazzainfesta.it/locandina/48608';
 const run=(r,m)=>prepara(r,[],[],'2027-01-02',[],[],m,'2027-01-02T00:00:00Z');
 const out=run(raw,manual),rows=JSON.parse(out.pagine['eventi/agenda.json']);
 assert.equal(out.numeroEventi,5);
 for(const e of raw.slice(0,2)){
   const r=revisiona(e).ev;
   assert.equal(r.locandinaUrl,film);assert.equal(r.dataTesto,e.dataTesto);
   assert.equal(r.luogo,'Roma Teatro Cinema');assert.equal(r.dataInizio,e.dataInizio);
   assert.deepEqual(revisiona(r).ev,r);
   assert.equal(revisiona({...e,fonteUrl:'https://example.test/film'}).ev.locandinaUrl,undefined);
   assert.equal(revisiona({...e,locandinaUrl:'https://example.test/nuova.jpg'}).ev.locandinaUrl,'https://example.test/nuova.jpg');
   assert.ok(out.pagine['eventi/'+u.id(r)+'.html'].includes(film));
 }
 for(const e of manual){
   const r=revisiona(e).ev;
   assert.equal(r.costo,'Gratis su prenotazione');assert.ok(r.prenotazioniUrl.startsWith('https://www.eventbrite.it/e/'));
   assert.equal(r.fonteSecondaria,r.prenotazioniUrl);assert.equal(r.locandinaUrl,e.locandinaUrl);
   assert.ok(r.descrizione.includes('18:30')&&r.descrizione.includes('18:45'));
   assert.deepEqual(revisiona(r).ev,r);
   for(const diff of [{dataTesto:'Ore 20:00'},{prenotazioniUrl:'https://example.test/nuovo'},{fonteUrl:'https://example.test/altro'},{costo:'15 €'}]){
     const alt=revisiona({...e,...diff}).ev;
     assert.notEqual(alt.costo,'Gratis su prenotazione');
     assert.ok(!alt.descrizione.includes('posto prenotato è riservato fino alle 18:45'));
   }
   const page=out.pagine['eventi/'+u.id(r)+'.html'];
   assert.equal(u.prezzo(r).min,0);assert.ok(page.includes('Accesso: Gratis')&&page.includes(r.prenotazioniUrl));
 }
 const e=raw[2],r=revisiona(e).ev;
 assert.equal(r.locandinaUrl,escape);assert.equal(r.categoria,'Attività diurne');
 assert.equal(r.dataTesto,'Ore 17:00 e 18:30 · due turni');
 assert.ok(r.descrizione.includes('età minima')&&!r.descrizione.includes('18+'));
 assert.deepEqual(revisiona(r).ev,r);
 const updated=revisiona({...e,dataTesto:'Ore 20:00',descrizione:'Nuovo orario comunicato dagli organizzatori.',locandinaUrl:'https://example.test/aggiornata.jpg'}).ev;
 assert.equal(updated.dataTesto,'Ore 20:00');assert.equal(updated.locandinaUrl,'https://example.test/aggiornata.jpg');assert.equal(updated.descrizione,'Nuovo orario comunicato dagli organizzatori.');
 assert.ok(out.pagine['eventi/'+u.id(r)+'.html'].includes(escape));
 assert.equal(rows.filter(r=>r.locandinaUrl===film).length,2);
}

// Befana a Torre Alemanna: orario letto sulla locandina ufficiale, nessun orario di fine presunto.
{
 const {completa}=require('../agenda-editoriale.js'),{prepara}=require('../scripts/genera-archivio-pubblico.cjs');
 const e={titolo:'Arrivo della Befana e laboratorio – Torre Alemanna',tipoContenuto:'evento',citta:'Cerignola',categoria:'Famiglie & Bambini',luogo:'Complesso Museale di Torre Alemanna',dataInizio:'2027-01-06',dataFine:'2027-01-06',dataTesto:'Mer 06 Gen 2027',indirizzoMappa:'SP95, Borgo Libertà, Cerignola (FG)',costo:'Ingresso gratuito',descrizione:'Laboratorio creativo dell’Epifania per bambini e famiglie.',fonteUrl:'https://www.cerignolaviva.it/notizie/torre-alemanna-accende-il-natale-di-borgo-liberta-un-mese-di-magie-e-sorprese/',locandinaUrl:'https://cerignola.gocity.it/library/foto/2016/calendario_eventi_natale_insieme_a_torre_alemanna.jpg'};
 const expected={...e,dataTesto:'Mer 06 Gen 2027 · Ore 10:30'};
 assert.deepEqual(completa(e),expected);assert.deepEqual(completa(expected),expected);
 assert.equal(u.id(expected),u.id(e));assert.equal(u.fasciaOraria(expected)[0],'10:30');
 for(const mod of [{dataFine:'2027-01-08'},{dataInizio:'2027-01-07'},{citta:'Foggia'},{luogo:'Altra sede'},{titolo:'Altro'},{fonteUrl:'https://example.test/evento'},{locandinaUrl:'https://example.test/poster.jpg'},{dataTesto:'Ore 11:10'},{dataTesto:'Orario da confermare'}]){const v={...e,...mod};assert.deepEqual(completa(v),v);}
 const out=prepara([e],[],[],'2027-01-02',[],[],[],'2027-01-02T00:00:00Z');
 const rows=JSON.parse(out.pagine['eventi/agenda.json']);assert.deepEqual(rows,[expected]);assert.ok(out.pagine['eventi/'+u.id(e)+'.html'].includes('10:30'));assert.ok(out.pagine['sitemap.xml'].includes(u.id(e)+'.html'));
}
