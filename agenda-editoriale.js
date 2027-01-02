"use strict";
const tools=require("./event-tools.js");

// Verifica puntuale 12/12/2026. La chiave è la pagina della fonte, non il nome del locale.
// Non estendere un orario ad altre date, repliche o programmi su più giorni.
const orari=new Map([
  ["https://www.cerignolaviva.it/notizie/cerignola-al-teatro-mercadante-il-concerto-di-scambio-culturale-corea-italia/", ["2026-12-13", "19:30"]],
  ["https://comune.cerignola.fg.it/vivere-il-comune/eventi/camper-europe-direct/", ["2026-12-16", "10:30"]],
  ["https://www.cerignolaviva.it/notizie/rocco-hunt-protagonista-del-concerto-finale-de-la-notte-fantastica-2026-a-cerignola/", ["2026-12-18", "22:30"]],
  ["https://iltaccodibacco.it/puglia/eventi/331609.html", ["2027-01-20", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331610.html", ["2027-01-29", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331617.html", ["2027-02-02", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331611.html", ["2027-02-23", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331618.html", ["2027-03-05", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331612.html", ["2027-03-16", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331613.html", ["2027-04-02", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331619.html", ["2027-04-14", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331614.html", ["2027-04-17", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/331615.html", ["2027-05-06", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/340234.html", ["2026-12-12", "18:30"]],
  ["https://iltaccodibacco.it/puglia/eventi/330209.html", ["2026-12-15", "20:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/338815.html", ["2026-12-17", "21:30"]],
  ["https://xceed.me/it/barletta/event/habibi-with-benja-venerdi-18-dicembre-2026/249791", ["2026-12-18", "22:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/340385.html", ["2026-12-19", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/338994.html", ["2026-12-20", "18:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/332990.html", ["2027-01-05", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335516.html", ["2027-01-08", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335517.html", ["2027-01-13", "10:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335520.html", ["2027-01-29", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335523.html", ["2027-02-28", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335525.html", ["2027-03-01", "10:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335527.html", ["2027-03-12", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335528.html", ["2027-03-15", "10:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335529.html", ["2027-03-20", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335530.html", ["2027-03-21", "18:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335531.html", ["2027-04-01", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335532.html", ["2027-04-04", "18:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335533.html", ["2027-04-05", "10:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335534.html", ["2027-04-08", "21:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335535.html", ["2027-04-11", "18:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/335536.html", ["2027-04-12", "10:00"]],
  ["https://iltaccodibacco.it/puglia/eventi/338059.html", ["2027-05-16", "18:00"]],
]);

const coppie=[
  {
    comune:"Andria", data:"2026-12-24", ora:"12:00", oraRinviataAssente:true,
    conserva:["https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/","Officina San Domenico","andria-2026-12-24-la-sanda-vigilia-andrisound-mat-toni-e-amarena999"],
    rinvia:["https://iltaccodibacco.it/puglia/eventi/341584.html","Officina San Domenico","andria-2026-12-24-andria-sanda-vigilia-andrisound-mat-toni-amarena"],
    nota:"Programma: auguri dalle 12 alle 14 (il riepilogo della fonte indica le 13). Andrisound dalle 14:30, MAT|TONI dalle 17:30 e Amarena999 dalle 19 alle 20:30 secondo la scaletta aggiornata. Braccialetto gratuito per chi partecipa il 19, 21 o 23 e segue @capitalsud.aps.",
    orarioVerificato:"Ore 12:00–20:30",
    costoVerificato:"3 € · esenzioni in descrizione"
  },
  {
    comune:"Andria", data:"2026-12-20", ora:"18:45", oraRinviataAssente:true,
    conserva:["https://nightoutz.it/eventi/dj-fest-daniele-baldelli-double-s/","Officina San Domenico","andria-2026-12-20-dj-fest-daniele-baldelli-double-s"],
    rinvia:["https://iltaccodibacco.it/puglia/eventi/340714.html","Officina San Domenico","andria-2026-12-20-andria-dj-fest-day-3"],
    nota:"Terza giornata di DJ Fest con Daniele Baldelli e DJ Double S. Il programma indica le 18:30, il riepilogo e Nightoutz le 18:45.",
    orarioIncerto:"Orario da confermare · programma 18:30, riepilogo 18:45",
    costoVerificato:"Ingresso libero"
  },
  {
    comune:"Barletta", data:"2026-12-25", ora:"22:00",
    conserva:["https://xceed.me/it/barletta/event/venerdi-25-dicembre-natale-atrio22-con-deeza-peppe-dipace/252261","Atrio22","barletta-2026-12-25-venerdi-25-dicembre-natale-atrio22-con-deeza-peppe-dipace"],
    rinvia:["https://www.kodocollective.it/","Atrio22","barletta-2026-12-25-deeza-dj-set"],
    oraRinviataAssente:true
  },
  {
    comune:"Trani", ora:"20:30",
    conserva:["https://iltaccodibacco.it/puglia/eventi/340137.html","Piazza Duomo Trani","trani-2026-12-12-trani-gospel-italian-singers-e-sacha-thomas"],
    rinvia:["https://www.traniviva.it/notizie/trani-si-accende-con-la-musica-gospel-in-piazza-duomo-il-concerto-dei-gospel-italian/","piazza Duomo","trani-2026-12-12-trani-si-accende-con-la-musica-gospel-in-piazza-duomo-il-concerto-dei-gospel-italian"]
  },
  {
    comune:"Bisceglie", ora:"23:00",
    conserva:["https://nightoutz.it/eventi/hermosa-puro-perreo/","Vyon Club","bisceglie-2026-12-12-hermosa-puro-perreo"],
    rinvia:["https://www.ticketsms.it/event/Hermosa-Dj-Kii--Don-Rafaelo-At-Vyon-Club-Bisceglie-Idol-Club-12-12-2026","Idol Club","bisceglie-2026-12-12-hermosa-dj-kii-don-rafaelo-at-vyon-club"],
    conflitto:true
  },
  {
    comune:"Barletta", data:"2026-12-20", ora:"21:00", oraSecondaria:"19:00",
    conserva:["https://xceed.me/it/barletta/event/concerto-di-natale-con-ceralacca-live-aftershow-domenica-20-dicembre-2026/256316", "Atrio22", "barletta-2026-12-20-concerto-di-natale-con-ceralacca-live-aftershow-domenica-20-dicembre-2026"],
    rinvia:["https://nightoutz.it/eventi/laltra-scena-concerto-di-natale-con-ceralacca-band/", "Atrio 22", "barletta-2026-12-20-l-altra-scena-concerto-di-natale-con-ceralacca-band"],
    nota:"Concerto di Natale con i Ceralacca e aftershow. Xceed indica le 21:00, Nightoutz segnala le 19:00. Verifica l’apertura con Atrio22."
  },
  {
    comune:"Bisceglie", data:"2026-12-25", ora:"21:30", oraSecondaria:"23:00",
    conserva:["https://www.ticketsms.it/it/event/Futura-Reznik--Dirty-Channels-Bisceglie-Divine-Club-Invernale-25-12-2026", "Divine Club – Invernale", "bisceglie-2026-12-25-futura-reznik-dirty-channels"],
    rinvia:["https://nightoutz.it/eventi/futura-con-reznik/", "Divine Club", "bisceglie-2026-12-25-futura-con-reznik"],
    nota:"Futura con Reznik, Dirty Channels e Picca & Mars. TicketSms indica le 21:30, Nightoutz le 23:00. Verifica l’ingresso con il Divine Club."
  },
  {
    comune:"Bisceglie", data:"2026-12-31", ora:"21:30", oraSecondaria:"21:00",
    conserva:["https://www.ticketsms.it/it/event/New-Years-Eve-Capodanno-2027-Bisceglie-Divine-Club-Invernale-31-12-2026", "Divine Club – Invernale", "bisceglie-2026-12-31-new-year-s-eve-capodanno-2027-al-divine-club"],
    rinvia:["https://nightoutz.it/eventi/new-years-eve-red-carpet/", "Divine Club", "bisceglie-2026-12-31-new-year-s-eve-red-carpet"],
    nota:"Red Carpet al Divine Club con cena spettacolo e festa. Nightoutz indica le 21:00 e TicketSms le 21:30. Verifica con il locale l’orario della cena e cosa comprende il biglietto."
  }
];

// Le URL precedenti della Sanda sono ancora condivise: accetta anche l'identità
// reale senza prefisso "Andria" che il raccoglitore restituisce ora.
coppie.push({...coppie[0], rinvia:[coppie[0].rinvia[0],coppie[0].rinvia[1],
  "andria-2026-12-24-sanda-vigilia-andrisound-mat-toni-amarena"]});
coppie.push(
  {
    comune:"Andria", data:"2026-12-22", ora:"21:00", oraRinviataAssente:true,
    conserva:["https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/","Officina San Domenico","andria-2026-12-22-crudo-sound-reality-grey-the-oneiric-tide-e-susta-s"],
    rinvia:["https://iltaccodibacco.it/puglia/eventi/340536.html","Officina San Domenico","andria-2026-12-22-crudo-sound-vol-11"],
    nota:"Reality Grey, The Oneiric Tide e Susta’s. Porte alle 21:00, concerti dalle 21:30. Biglietto indicato dall’organizzatore: 10 €.",
    orarioVerificato:"Ore 21:00 · Concerti 21:30", costoVerificato:"10 €"
  },
  {
    comune:"Andria", data:"2026-12-26", ora:"21:00", oraRinviataAssente:true,
    conserva:["https://puglia.piazzainfesta.it/andria/aldola-chivala-live-selezione-musicale-213862","Officina San Domenico","andria-2026-12-26-aldola-chivala-concerto-di-santo-stefano"],
    rinvia:["https://iltaccodibacco.it/puglia/eventi/341641.html","Officina San Domenico","andria-2026-12-26-concerti-a-corte-aldola-chivala-live-o-michello"],
    nota:"Aldolà Chivalà dal vivo, a seguire selezione musicale di o! michello!. L’organizzatore indica 11 €; verificare la tariffa corrente sulla biglietteria DICE.",
    orarioVerificato:"Ore 21:00", costoVerificato:"11 € indicati dall’organizzatore",
    prenotazioniUrl:"https://dice.fm/event/2owgrm-aldola-chival-live-selezione-musicale-26th-dec-officina-san-domenico-andria-tickets?lng=it"
  },
  {
    comune:"Trani", data:"2026-12-26", ora:"17:00", oraRinviataAssente:true, dataFineRinviata:"2026-12-27",
    conserva:["https://iltaccodibacco.it/puglia/eventi/341304.html","Centro storico – ingresso da via Beltrani","trani-2026-12-26-natale-con-francesco-presepe-vivente-nel-centro-storico"],
    rinvia:["https://iltaccodibacco.it/puglia/eventi/341304.html","Centro storico Trani","trani-2026-12-26-trani-presepe-vivente-21-edizione-natale-con-francesco"],
    replicaRichiesta:["2026-12-27","https://iltaccodibacco.it/puglia/eventi/341304.html","Centro storico – ingresso da via Beltrani","trani-2026-12-27-natale-con-francesco-presepe-vivente-nel-centro-storico"],
    nota:"Ventunesima edizione: percorso per gruppi dalle 17:00 alle 20:00, vie aperte fino alle 21:00. Accoglienza presso la chiesa di San Luigi, ingresso da via Beltrani; offerta volontaria di 2 € per le attività sociali.",
    orarioVerificato:"Ore 17:00–20:00", costoVerificato:"Offerta volontaria 2 €"
  },
  {
    comune:"Cerignola", data:"2026-12-25", dataFineConserva:"2026-12-29", ora:"19:30",
    testoConserva:"25–29 dicembre · 25 alle 19:30; 26–29 alle 17:00 e 19:30",
    conserva:["https://bigliettoprenotato.it/evento/circo-citta-di-roma-a-cerignola/","Circo Città di Roma","cerignola-2026-12-25-circo-citta-di-roma-spettacoli-delle-feste"],
    rinvia:["https://www.circocittadiroma.com/2026/12/06/cerignola-dal-25-dicembre-al-10-gennaio/","Circo Città di Roma","cerignola-2026-12-25-circo-citta-di-roma-debutto-natalizio-e-k-pop-tribute"],
    nota:"Locandina ufficiale della stessa tournée; preserva il programma di più giorni e i giorni di riposo.",
    conservaDescrizione:true,
    locandinaPerSerie:[["2027-01-01","2027-01-04","cerignola-2027-01-01-circo-citta-di-roma-spettacoli-delle-feste"],["2027-01-06","2027-01-10","cerignola-2027-01-06-circo-citta-di-roma-spettacoli-delle-feste"]]
  }
);

// Varianti Nightoutz verificate il 22/12: il radar alterna le fonti della stessa edizione.
const crudoTacco=coppie.find(p=>p.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/340536.html");
coppie.push({...crudoTacco, oraRinviataAssente:false,
  rinvia:["https://nightoutz.it/eventi/crudo-sound-vol-11/","Officina San Domenico","andria-2026-12-22-crudo-sound-vol-11"]});
coppie.push({...coppie[0], oraRinviataAssente:false, oraSecondaria:"14:00",
  rinvia:["https://nightoutz.it/eventi/sanda-vigilia-andrisound-mattoni-e-amarena/","Officina San Domenico","andria-2026-12-24-sanda-vigilia-andrisound-mat-toni-e-amarena"]});

// Il 25/12 il radar ha alternato il Tacco con Nightoutz anche per Aldolà.
const aldolaTacco=coppie.find(p=>p.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/341641.html");
coppie.push({...aldolaTacco, oraRinviataAssente:false, sempreAlias:true,
  rinvia:["https://nightoutz.it/eventi/aldola-chivala-e-o-michello/","Officina San Domenico","andria-2026-12-26-aldola-chivala-e-o-michello"]});

// Il Tacco di Bacco ora restituisce il titolo senza il prefisso Trani.
// Stessa fonte, sede e date 26–27: mantieni entrambe le repliche verificate.
const presepeTrani=coppie.find(p=>p.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/341304.html");
coppie.push({...presepeTrani, rinvia:[presepeTrani.rinvia[0],presepeTrani.rinvia[1],
  "trani-2026-12-26-presepe-vivente-21-edizione-natale-con-francesco"]});
// Il riepilogo dell'organizzatore indica 13:00, mentre la scaletta esplicita parte dalle 12.
for(const p of coppie.filter(x=>x.rinvia[0]==="https://iltaccodibacco.it/puglia/eventi/341584.html"))p.oraSecondaria="13:00";
for(const p of coppie.filter(x=>x.data==="2026-12-24"&&x.conserva[2]==="andria-2026-12-24-la-sanda-vigilia-andrisound-mat-toni-e-amarena999"))p.sempreAlias=true;

// Stessa serata DJ Tennis, stesso locale e giorno: conserva la biglietteria più completa.
coppie.push({
    comune:"Bisceglie", data:"2027-01-05", dataFineConserva:"2027-01-06", ora:"22:30", oraRinviataAssente:true,
    conserva:["https://www.ticketsms.it/event/Around-Us-X-Iterum-Dj-Tennis-Bisceglie-Divine-Club-Invernale-05-01-2027","Divine Club - Invernale","bisceglie-2027-01-05-dj-tennis-around-us-x-iterum"],
    rinvia:["https://nightoutz.it/eventi/dj-tennis-al-divine/","Divine Club","bisceglie-2027-01-05-dj-tennis-al-divine"]
  });

function completa(ev){
  if(!ev||!tools.dataCompleta(ev).includes("Orario da confermare")||/da confermare|da verificare/i.test(ev.dataTesto))return ev;
  // Orari verificati il 2 gennaio 2027; singole occorrenze esatte, non estendere il calendario.
  const id=tools.id(ev);
  if(id==="cerignola-2027-01-06-arrivo-della-befana-e-laboratorio-torre-alemanna"&&ev.citta==="Cerignola"&&ev.dataInizio==="2027-01-06"&&ev.dataFine===ev.dataInizio&&ev.luogo==="Complesso Museale di Torre Alemanna"&&ev.fonteUrl==="https://www.cerignolaviva.it/notizie/torre-alemanna-accende-il-natale-di-borgo-liberta-un-mese-di-magie-e-sorprese/"&&ev.locandinaUrl==="https://cerignola.gocity.it/library/foto/2016/calendario_eventi_natale_insieme_a_torre_alemanna.jpg"&&ev.dataTesto==="Mer 06 Gen 2027")
    return {...ev,dataTesto:ev.dataTesto+" · Ore 10:30"};
  const dato=orari.get(ev.fonteUrl);
  if(dato&&ev.dataInizio===dato[0]&&ev.dataFine===dato[0])
    return {...ev,dataTesto:[ev.dataTesto,"Ore "+dato[1]].filter(Boolean).join(" · ")};
  return ev;
}

// Solo coppie documentate, dopo la moderazione. Un singolo record non viene mai scartato.
function riconcilia(visibili,oggi=""){
  const rinvii=new Map(), rettifiche=new Map();
  for(const p of coppie){
    const trova=([url,sede,id],secondario=false)=>visibili.find(e=>e.fonteUrl===url&&e.citta===p.comune&&e.luogo===sede&&
      e.dataInizio===(p.data||"2026-12-12")&&e.dataFine===((secondario?p.dataFineRinviata:p.dataFineConserva)||e.dataInizio)&&tools.id(e)===id&&
      (!secondario&&p.testoConserva?e.dataTesto===p.testoConserva:(tools.fasciaOraria(e)?.[0]===(secondario&&p.oraSecondaria||p.ora)||(secondario&&p.oraRinviataAssente&&!tools.fasciaOraria(e)))));
    let a=trova(p.conserva);const b=trova(p.rinvia,true);
    if(p.replicaRichiesta){
      const [data,url,sede,id]=p.replicaRichiesta;
      const replica=visibili.find(e=>e.citta===p.comune&&e.dataInizio===data&&e.dataFine===data&&e.fonteUrl===url&&e.luogo===sede&&tools.id(e)===id&&tools.fasciaOraria(e)?.[0]===p.ora);
      if(!replica)continue;
      if(!a&&oggi>p.data)a=replica;
    }
    if(!a||!b)continue;
    const esito={...a};
    if(b.inEvidenza)esito.inEvidenza=true;
    if(p.nota){
      if(!p.conservaDescrizione)esito.descrizione=p.nota;
      esito.fonteSecondaria=b.fonteUrl;
      if(!esito.locandinaUrl&&b.locandinaUrl)esito.locandinaUrl=b.locandinaUrl;
    }
    if(p.orarioVerificato)esito.dataTesto=p.orarioVerificato;
    if(p.orarioIncerto)esito.dataTesto=p.orarioIncerto;
    if(p.costoVerificato)esito.costo=p.costoVerificato;
    if(p.prenotazioniUrl)esito.prenotazioniUrl=p.prenotazioniUrl;
    if(p.conflitto){
      esito.dataTesto="Orario da verificare · TicketSms 22:00 / Nightoutz 23:00";
      esito.descrizione="DJ Kii e Don Rafaelo a Bisceglie, in via Copenaghen 2. Nightoutz e il titolo su TicketSms indicano Vyon Club. Il campo del locale su TicketSms riporta Idol Club. Verifica l’orario di ingresso con il locale.";
      esito.prenotazioniUrl=b.fonteUrl;
    }
    rettifiche.set(a,esito);
    if(p.locandinaPerSerie&&b.locandinaUrl){
      for(const [d,f,id] of p.locandinaPerSerie){
        const replica=visibili.find(e=>e.citta===p.comune&&e.dataInizio===d&&e.dataFine===f&&e.fonteUrl===p.conserva[0]&&e.luogo===p.conserva[1]&&tools.id(e)===id);
        if(replica&&!replica.locandinaUrl)rettifiche.set(replica,{...replica,locandinaUrl:b.locandinaUrl,fonteSecondaria:b.fonteUrl});
      }
    }
    rinvii.set(b,a);
  }
  // Salmo: il programma comunale definitivo e la pagina dell'organizzatore
  // documentano una sola esibizione il 30/12, 22:00, Piazza Cavour.
  const fonteComune="https://www.comune.foggia.it/s3/2821/allegati/programma-natale-a-foggia-2026.pdf";
  const fontePM="https://www.pmeventiconcerti.it/eventi_2025/salmo-dj-set-foggia-30-dicembre-2026/";
  const fonteRegione="https://europuglia.regione.puglia.it/web/press-regione/-/-segui-le-stelle.-festeggia-in-puglia-presentata-la-campagna-regionale-e-il-programma-delle-feste-negli-otto-capoluoghi-della-regione";
  const sedeSalmo=e=>e.citta==="Foggia"&&tools.norm(e.luogo)==="piazza cavour"&&e.dataInizio===e.dataFine;
  const manuale=visibili.find(e=>sedeSalmo(e)&&e.fonteUrl===fonteComune&&tools.id(e)==="foggia-2026-12-30-salmo-in-concerto-in-piazza-cavour"&&tools.fasciaOraria(e)?.[0]==="22:00"&&tools.prezzo(e).min===0);
  const automatici=visibili.filter(e=>sedeSalmo(e)&&(
    (e.fonteUrl===fonteRegione&&tools.id(e)==="foggia-2026-12-31-capodanno-in-piazza-cavour-musica-e-dj-set")||
    (e.fonteUrl===fontePM&&tools.id(e)==="foggia-2026-12-30-salmo-dj-set-concerto-di-fine-anno"&&tools.fasciaOraria(e)?.[0]==="22:00")));
  if(manuale&&automatici.length){
    const esito={...manuale,fonteSecondaria:fontePM,costo:"Ingresso gratuito",dataTesto:"Ore 22:00",descrizione:"Salmo in concerto in piazza Cavour il 30 dicembre alle 22:00, con DJ set prima e dopo l’esibizione. Ingresso gratuito."};
    if(!esito.locandinaUrl)esito.locandinaUrl="https://www.pmeventiconcerti.it/wp-content/uploads/2026/12/IMG_5266.png";
    if(automatici.some(e=>e.inEvidenza))esito.inEvidenza=true;
    rettifiche.set(manuale,esito);
    for(const e of automatici)rinvii.set(e,manuale);
  }
  return {rinvii,rettifiche};
}
// Il dato verificato prevale anche se il raccoglitore ripropone una versione precedente.
const fonteNatale="https://www.viverecerignola.it/2026/12/11/cerignola-accende-le-feste-al-via-il-villaggio-di-babbo-natale-al-pala-dileo-e-natale-al-borgo-nel-centro-storico/228733/";
const villaggio="cerignola-2026-12-12-inaugurazione-del-villaggio-di-babbo-natale";
const borgo="cerignola-2026-12-13-natale-al-borgo-antico-il-presepe-vivente-nei-vicoli-di-cerignola";
const verificheOrari=[villaggio,borgo].map(id=>({id,fonte:fonteNatale,verifica:"2026-12-12",precedente:"20:00",ora:"20:30"}));

// Riassunti delle parti leggibili negli estratti, circoscritti alla fonte.
const sintesi=new Map([
 ["https://buzzeventmap.com/event/ade92b92-9080-4b5d-92fd-a8b90da25540","Biagio Izzo è protagonista dello spettacolo in due atti diretto da Augusto Fornari. Durata di 90 minuti."],
 ["https://iltaccodibacco.it/puglia/eventi/331469.html","Massimiliano Gallo dirige e interpreta l’avvocato Malinconico, personaggio creato da Diego De Silva."],
 ["https://buzzeventmap.com/event/0930f502-e563-47d0-9a7c-9d9045314bd7","Incontro con Babbo Natale a Canosa con laboratori creativi, spettacoli e stand gastronomici."],
 ["https://buzzeventmap.com/event/c0a05424-3cb8-40fe-b729-bec0dfb0208d","Il Comune di San Ferdinando di Puglia festeggia la fine dell’anno in piazza della Costituzione."],
 ["https://iltaccodibacco.it/puglia/eventi/331613.html","Angelo Mellone porta in scena lo spettacolo con la regia di Raffaello Fusaro e l’accompagnamento di una band."],
 ["https://iltaccodibacco.it/puglia/eventi/337424.html","La Compagnia Dialettale Biscegliese presenta una commedia in due atti al Politeama Italia."],
 ["https://iltaccodibacco.it/puglia/eventi/340561.html","Il trio Jamme Band rende omaggio ad Arbore e Carosone con un concerto dal vivo."],
 ["https://iltaccodibacco.it/puglia/eventi/340385.html","Omaggio a Mina con Luisa Dicuonzo alla voce e Domenico Balducci al pianoforte. Ingresso su prenotazione."],
 ["https://www.manfredoniaeventi.com/evento/gran-cenone-di-capodanno-2027-grill-event-manfredonia-31-dicembre-2026/","Grill Event propone il cenone di San Silvestro del 31 dicembre."]
]);
// Locandine originali, controllate visivamente il 1/1/2027: stessa scheda,
// fonte, sede e intervallo. Non si sovrascrivono immagini già presenti.
const locandineVerificate=[
  // Cartellone originale SanDo Natale, copia stampa con watermark intatto; riporta le tre date.
  {"id":"andria-2027-01-03-la-domenica-del-villaggio-della-cuccagna","end":"2027-01-03","source":"https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/","venue":"officina san domenico","url":"https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg","proof":"https://www.andriaviva.it/notizie/sando-natale-dell-officina-di-san-domenico-torna-il-paese-della-cuccagna/"},
  {"id":"andria-2027-01-05-svergognat-con-pan-dan-e-barbarella","end":"2027-01-05","source":"https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/","venue":"officina san domenico","url":"https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg","proof":"https://www.andriaviva.it/notizie/sando-natale-dell-officina-di-san-domenico-torna-il-paese-della-cuccagna/"},
  {"id":"andria-2027-01-06-epifania-con-karaok-all-officina","end":"2027-01-06","source":"https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/","venue":"officina san domenico","url":"https://img.andriaviva.it/library/foto/2016/2_sandonatale_2027_cartellone.jpg","proof":"https://www.andriaviva.it/notizie/sando-natale-dell-officina-di-san-domenico-torna-il-paese-della-cuccagna/"},
  {
    "id": "cerignola-2027-01-01-circo-citta-di-roma-spettacoli-delle-feste",
    "end": "2027-01-04",
    "source": "https://bigliettoprenotato.it/evento/circo-citta-di-roma-a-cerignola/",
    "venue": "circo citta di roma",
    "url": "https://www.circocittadiroma.com/wp-content/uploads/2026/12/CERIGNOLA.jpg",
    "proof": "https://www.circocittadiroma.com/2026/12/06/cerignola-dal-25-dicembre-al-10-gennaio/"
  },
  {
    "id": "cerignola-2027-01-01-bentornati-al-sud-roma-teatro",
    "end": "2027-01-01",
    "source": "https://www.multisalacorso.com/film/bentornati-al-sud/",
    "venue": "roma teatro cinema",
    "url": "https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg",
    "proof": "https://www.multisalacorso.com/film/bentornati-al-sud/"
  },
  {
    "id": "cerignola-2027-01-01-a-cerignola-il-2027-si-apre-con-il-concerto-di-mario-biondi",
    "end": "2027-01-01",
    "source": "https://www.cerignolaviva.it/notizie/a-cerignola-il-2027-si-apre-con-il-concerto-di-mario-biondi/",
    "venue": "corso gramsci",
    "url": "https://cdn27.webmaster360.it/2026/12/media/goXLh5elCDnOssCGLlNDgzSMq2Vu235pwwcQh0AO.jpg",
    "proof": "https://www.statoquotidiano.it/28/12/2026/cerignola-capodanno-2027-con-mario-biondi-concerto-in-zona-castello/"
  },
  {
    "id": "cerignola-2027-01-01-nella-gioia-e-nel-dolore",
    "end": "2027-01-01",
    "source": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-01",
    "venue": "roma teatro cinema",
    "url": "https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg",
    "proof": "https://www.multisalacorso.com/film/nella-gioia-e-nel-dolore/"
  },
  {
    "id": "cerignola-2027-01-02-dado-show-mercadante-che-ride",
    "end": "2027-01-02",
    "source": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html",
    "venue": "teatro comunale saverio mercadante",
    "url": "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-2-dado-2-gennaio.png",
    "proof": "https://www.teatromercadantecerignola.it/2026/12/mercadante-che-ride-rassegna-natalizia/"
  },
  {
    "id": "cerignola-2027-01-03-bentornati-al-sud-roma-teatro",
    "end": "2027-01-03",
    "source": "https://www.multisalacorso.com/film/bentornati-al-sud/",
    "venue": "roma teatro cinema",
    "url": "https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg",
    "proof": "https://www.multisalacorso.com/film/bentornati-al-sud/"
  },
  {
    "id": "cerignola-2027-01-03-nella-gioia-e-nel-dolore",
    "end": "2027-01-03",
    "source": "https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-01",
    "venue": "roma teatro cinema",
    "url": "https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg",
    "proof": "https://www.multisalacorso.com/film/nella-gioia-e-nel-dolore/"
  },
  {"id":"cerignola-2027-01-03-nella-gioia-e-nel-dolore","end":"2027-01-03","source":"https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-03","venue":"roma teatro cinema","url":"https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg","proof":"https://www.multisalacorso.com/film/nella-gioia-e-nel-dolore/"},
  {"id":"cerignola-2027-01-04-nella-gioia-e-nel-dolore","end":"2027-01-04","source":"https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-03","venue":"roma teatro cinema","url":"https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg","proof":"https://www.multisalacorso.com/film/nella-gioia-e-nel-dolore/"},
  {"id":"cerignola-2027-01-04-nella-gioia-e-nel-dolore","end":"2027-01-04","source":"https://romateatrocinema.it/?mec-events=nella-gioia-e-nel-dolore&occurrence=2027-01-04","venue":"roma teatro cinema","url":"https://www.multisalacorso.com/wp-content/uploads/2026/12/image002-16.jpg","proof":"https://www.multisalacorso.com/film/nella-gioia-e-nel-dolore/"},
  {
    "id": "cerignola-2027-01-06-circo-citta-di-roma-spettacoli-delle-feste",
    "end": "2027-01-10",
    "source": "https://bigliettoprenotato.it/evento/circo-citta-di-roma-a-cerignola/",
    "venue": "circo citta di roma",
    "url": "https://www.circocittadiroma.com/wp-content/uploads/2026/12/CERIGNOLA.jpg",
    "proof": "https://www.circocittadiroma.com/2026/12/06/cerignola-dal-25-dicembre-al-10-gennaio/"
  },
  {
    "id": "cerignola-2027-01-06-maria-pia-timo-mercadante-che-ride",
    "end": "2027-01-06",
    "source": "https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html",
    "venue": "teatro comunale saverio mercadante",
    "url": "https://www.teatromercadantecerignola.it/wp-content/uploads/2026/12/mercadante-che-ride-3-maria-pia-timo-6-gennaio.png",
    "proof": "https://www.teatromercadantecerignola.it/2026/12/mercadante-che-ride-rassegna-natalizia/"
  },
  {
    "id": "trani-2027-01-02-gran-concerto-d-inizio-anno-al-polo-museale-di-trani",
    "end": "2027-01-02",
    "source": "https://www.traniviva.it/notizie/gran-concerto-d-inizio-anno-al-polo-museale-di-trani/",
    "venue": "polo museale di trani",
    "url": "https://www.diyticket.it/events_img/DIY-GranConcertodiInizioAnno27-600x400.jpg",
    "proof": "https://www.diyticket.it/events/Musica/35915/gran-concerto-di-inizio-anno"
  },
  {
    "id": "trani-2027-01-05-la-notte-dei-90-numeri-umberto-sardella-e-luigia-caringella",
    "end": "2027-01-05",
    "source": "https://www.diyticket.it/events/Arte/35916/la-notte-dei-90-numeri",
    "venue": "polo museale di trani",
    "url": "https://www.diyticket.it/events_img/DIY-LanottedeiNovantaNumeri27-600x400.jpg",
    "proof": "https://www.diyticket.it/events/Arte/35916/la-notte-dei-90-numeri"
  },
  {
    "id": "bisceglie-2027-01-05-dj-tennis-around-us-x-iterum",
    "end": "2027-01-06",
    "source": "https://www.ticketsms.it/event/Around-Us-X-Iterum-Dj-Tennis-Bisceglie-Divine-Club-Invernale-05-01-2027",
    "venue": "divine club invernale",
    "url": "https://rivieradisco.it/wp-content/uploads/2026/12/48cdafa9-d846-4afe-8cf8-4778b14270f5.jpg",
    "proof": "https://rivieradisco.it/ticket/around-us-x-iterum-dj-tennis-divine-club-invernale/"
  }
];
function revisiona(originale){
 const ev={...originale},id=tools.id(ev);

 // Contatto pubblicato sulla locandina Caffè Plaza, senza inferire ora o tariffa.
 if(id==="cerignola-2026-12-24-xmas-in-plaza"&&ev.dataFine===ev.dataInizio&&ev.luogo==="Caffè Plaza"&&ev.locandinaUrl==="https://chesifacerignola.it/locandine/caffe-plaza-xmas-2026-12-24.jpg"&&!ev.descrizione?.includes("349 781 2215"))
   ev.descrizione=(ev.descrizione||"")+" Per informazioni su orario e ingresso, contatto riportato sulla locandina: +39 349 781 2215.";
 // Il sito ufficiale dà informazioni sul tesseramento, non conferma prezzo/orario del cenone.
 if(id==="cerignola-2026-12-31-la-notte-di-hermes-cenone-di-capodanno-2027"&&ev.dataFine==="2027-01-01"&&ev.luogo==="Hermes Club"&&ev.fonteUrl==="https://www.instagram.com/hermesclub_official/"){
   ev.fonteSecondaria="https://hermesclub.it/";
   if(!ev.descrizione?.includes("hermesclub.it"))ev.descrizione=(ev.descrizione||"")+" Per informazioni contatta Hermes tramite il profilo ufficiale. Il sito https://hermesclub.it/ indica il tesseramento del club; verifica le condizioni della serata prima di prenotare.";
 }
 // Le due repliche del presepe sono documentate distintamente; stesso contributo volontario e fascia.
 if(["trani-2026-12-26-natale-con-francesco-presepe-vivente-nel-centro-storico","trani-2026-12-27-natale-con-francesco-presepe-vivente-nel-centro-storico"].includes(id)&&ev.dataInizio===ev.dataFine&&ev.luogo==="Centro storico – ingresso da via Beltrani"&&ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/341304.html"&&tools.fasciaOraria(ev)?.[0]==="17:00"){
   ev.costo="Offerta volontaria 2 €";
   if(!ev.descrizione?.includes("offerta volontaria"))ev.descrizione=(ev.descrizione||"")+" Prevista offerta volontaria di 2 € per le attività sociali; ingresso da via Beltrani fino alle 20.";
 }

 // Un percorso immagine vuoto può essere stato risolto come homepage della fonte.
 if(/^https?:\/\/iltaccodibacco\.it\/?$/i.test(ev.locandinaUrl||""))delete ev.locandinaUrl;
 if(!ev.locandinaUrl&&ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/338059.html"&&ev.citta==="Andria"&&ev.dataInizio==="2027-05-16"&&/KAMIKAZE/i.test(ev.titolo))
   ev.locandinaUrl="https://iltaccodibacco.it/img_eventi/2026/03/314695_20260206_105502.jpg";
 if(id==="cerignola-2026-12-12-cerignola-apre-il-villaggio-di-babbo-natale-magia-per-i-piu-piccoli"&&ev.fonteUrl==="https://www.cerignolaviva.it/notizie/cerignola-apre-il-villaggio-di-babbo-natale-magia-per-i-piu-piccoli/"&&ev.dataFine==="2026-12-23"){
   Object.assign(ev,{dataTesto:"Dal 14 al 23 dicembre, ogni sera dalle 19:00 alle 22:00",luogo:"Pala Dileo",indirizzoMappa:"Pala Dileo, via dei Mandorli, Cerignola",costo:"Ingresso gratuito",descrizione:"Villaggio natalizio a ingresso gratuito. Dal 14 al 23 dicembre apertura ogni sera dalle 19:00 alle 22:00. Casa di Babbo Natale, laboratori e attrazioni. Programma pubblicato il 10 dicembre da CerignolaViva: https://www.cerignolaviva.it/notizie/la-magia-del-natale-arriva-a-cerignola-appuntamenti-tra-pala-dileo-e-centro-storico/"});
 }
 if(id===villaggio&&tools.norm(ev.luogo).replace(/ /g,"")==="paladileo"&&ev.dataFine===ev.dataInizio){
   Object.assign(ev,{dataTesto:"Taglio del nastro alle ore 20:30",fonteUrl:fonteNatale,costo:"Gratuito",
     descrizione:"Taglio del nastro alle 20:30 al Pala Dileo di via dei Mandorli. Dopo i saluti istituzionali si esibiranno i Sing Joy Gospel e i Kumanta e aprirà l’area food. Ingresso gratuito."});
 }
 if(id===borgo&&ev.dataFine==="2026-12-17"){
   Object.assign(ev,{dataTesto:"Inaugurazione 13 dicembre ore 20:30",fonteUrl:fonteNatale,costo:"Gratuito",
     indirizzoMappa:"Via Chiesa Madre, Cerignola",descrizione:"Inaugurazione in via Chiesa Madre con il gruppo Abbasce e il presepe vivente di Neverland. Dal 14 al 17 dicembre le scuole animano il Borgo dalle 18:00 alle 20:00."});
 }
 if(ev.fonteUrl==="https://buzzeventmap.com/event/ade92b92-9080-4b5d-92fd-a8b90da25540"&&ev.dataInizio==="2026-12-17"&&ev.citta==="Cerignola"){
   Object.assign(ev,{dataTesto:"Ore 21:00 · Apertura porte 20:30",costo:"A pagamento · tutto esaurito",fonteSecondaria:"https://www.lanotiziaweb.it/biagio-izzo-al-roma-teatro-di-cerignola-doppio-sold-out-il-16-e-17-dicembre/",luogo:"Roma Teatro Cinema",indirizzoMappa:"Roma Teatro Cinema, Corso Roma 49, Cerignola",fonteUrl:"https://romateatrocinema.it/?mec-events=finche-giudice-non-ci-separi&occurrence=2026-12-17",descrizione:"Biagio Izzo in una commedia in due atti diretta da Augusto Fornari, durata 90 minuti. Apertura porte alle 20:30, sipario alle 21:00. Tutto esaurito secondo il comunicato del 15 dicembre."});
 }
 if(ev.citta==="Cerignola"&&ev.luogo==="Roma Teatro Cinema E…"&&ev.indirizzoMappa?.includes("Corso Roma, 49")){
   ev.luogo="Roma Teatro Cinema";
   ev.indirizzoMappa="Roma Teatro Cinema, Corso Roma 49, Cerignola";
 }
 // Roma Teatro, 4 gennaio: orari e locandina del film dalla programmazione ufficiale del cinema.
 if(id==="cerignola-2027-01-04-bentornati-al-sud"&&ev.citta==="Cerignola"&&ev.luogo==="Roma Teatro Cinema"&&ev.dataInizio==="2027-01-04"&&ev.dataFine===ev.dataInizio&&(
   (ev.fonteUrl==="https://romateatrocinema.it/?mec-events=bentornati-al-sud&occurrence=2027-01-01"&&ev.dataTesto==="Lun 04 Gen 2027")||
   (ev.fonteUrl==="https://www.multisalacorso.com/film/bentornati-al-sud/"&&ev.dataTesto==="Ore 20:00 e 22:00"))){
   ev.fonteSecondaria="https://romateatrocinema.it/?mec-events=bentornati-al-sud&occurrence=2027-01-01";
   ev.fonteUrl="https://www.multisalacorso.com/film/bentornati-al-sud/";
   ev.dataTesto="Ore 20:00 e 22:00";
   ev.costo="Da €8";
   ev.descrizione="Commedia di Luca Miniero con Alessandro Siani e Claudio Bisio (105 minuti). Proiezioni al Roma Teatro alle 20:00 e alle 22:00; verifica la disponibilità dei biglietti sul sito del cinema.";
   if(!ev.locandinaUrl&&!ev.locandine?.length)ev.locandinaUrl="https://www.multisalacorso.com/wp-content/uploads/2026/12/bentornatialsud_medusafilm_coverweb-1.jpg";
 }

 if(ev.fonteUrl==="https://experience-app.com/evento/2411"&&ev.indirizzoMappa?.startsWith("Teatro Umberto Giordano,"))ev.luogo="Teatro Umberto Giordano";
 if(ev.fonteUrl==="https://www.cerignolaviva.it/notizie/il-marconi-apre-le-porte-alle-famiglie-open-day-il-16-e-17-dicembre/"&&ev.dataInizio==="2026-12-17"&&ev.citta==="Cerignola")
   Object.assign(ev,{luogo:"Plesso Aldo Moro – Circolo Marconi",indirizzoMappa:"Piazza della Repubblica, Cerignola",dataTesto:"Dalle 16:30 alle 18:30",descrizione:"Laboratori per bambini e famiglie della scuola dell’infanzia. Ingresso e uscita da Piazza della Repubblica."});
 if(ev.fonteUrl==="https://www.andriaviva.it/notizie/torna-la-musica-e-vita-il-20-dicembre-due-concerti-per-il-calcit-ad-andria/"&&ev.dataInizio==="2026-12-20"&&ev.citta==="Andria")
   Object.assign(ev,{luogo:"Auditorium Mons. G. Di Donna",indirizzoMappa:"Auditorium Mons. G. Di Donna, via Saliceti, Andria",dataTesto:"Turni alle 18:00 e alle 20:30",costo:"A pagamento",fonteSecondaria:"https://www.csvbari.com/la-musica-e-vita/"});
 // Comunicato stampa comunale del 31 dicembre: orario e accessibilità della stessa edizione.
 if(id==="barletta-2027-01-05-concerto-di-largo-ariosto-del-5-gennaio-2027-ci-sara-anna-tatangelo"&&ev.dataFine===ev.dataInizio&&tools.norm(ev.luogo)==="largo ariosto"&&ev.fonteUrl==="https://www.barlettaviva.it/notizie/concerto-di-largo-ariosto-del-5-gennaio-ci-sara-anna-tatangelo/")
   Object.assign(ev,{dataTesto:"Ore 20:00",fonteSecondaria:"https://barlettaviva.it/notizie/concerto-dell-epifania-a-barletta-un-area-riservata-alle-persone-con-disabilita/",descrizione:"In Largo Ludovico Ariosto si esibiscono Anna Tatangelo, Neja, Pippo Pelo e Adriana Petro. Il Comune ha previsto 20 posti riservati alle persone con disabilità motoria, ciascuna con un accompagnatore. Accesso esclusivamente da via Giovanni Battista Calò, dalle 18:30 alle 20:00 fino a esaurimento dei posti."});
 // Scheda ufficiale Puglia Culture: sipario, prezzo minimo e civico del teatro, senza inventare locandina.
 if(id==="barletta-2027-02-28-questione-di-feeling"&&ev.dataFine===ev.dataInizio&&tools.norm(ev.luogo)==="teatro curci"&&ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/331499.html")
   Object.assign(ev,{dataTesto:"Ore 18:30 · Apertura porte 18:00",costo:"Da 16 €",indirizzoMappa:"Teatro Curci, Corso Vittorio Emanuele II, 71, Barletta",fonteSecondaria:"https://www.pugliaculture.it/evento/questione-di-feeling/",descrizione:"Omaggio a Riccardo Cocciante con Graziano Galatone (voce solista), Orchestra Ritmico-Sinfonica Suoni del Sud, diretta da Agostino Ruscillo, e arrangiamenti di Mario Longo. Sipario alle 18:30, porte alle 18:00; biglietti da 16 euro."});
 // Correzioni vincolate all'edizione e alla fonte. Il titolo grezzo identifica ancora il permalink.
 // Programma definitivo del Comune di Foggia, p. 8, e scheda dell'organizzatore PM Eventi.
 // Solo l'annuncio regionale preliminare della precisa edizione del 31 dicembre.
 if(id==="foggia-2026-12-31-capodanno-in-piazza-cavour-musica-e-dj-set"&&ev.dataFine===ev.dataInizio&&tools.norm(ev.luogo)==="piazza cavour"&&ev.fonteUrl==="https://europuglia.regione.puglia.it/web/press-regione/-/-segui-le-stelle.-festeggia-in-puglia-presentata-la-campagna-regionale-e-il-programma-delle-feste-negli-otto-capoluoghi-della-regione"){
   Object.assign(ev,{titolo:"Salmo DJ set – Concerto di fine anno",categoria:"Musica & Concerti",dataInizio:"2026-12-30",dataFine:"2026-12-30",dataTesto:"Ore 22:00",costo:"Ingresso gratuito",descrizione:"Salmo in Piazza Cavour il 30 dicembre alle 22:00, con DJ set prima e dopo l'esibizione. Ingresso gratuito.",fonteUrl:"https://www.pmeventiconcerti.it/eventi_2025/salmo-dj-set-foggia-30-dicembre-2026/",fonteSecondaria:"https://www.comune.foggia.it/s3/2821/allegati/programma-natale-a-foggia-2026.pdf#page=8",locandinaUrl:"https://www.pmeventiconcerti.it/wp-content/uploads/2026/12/IMG_5266.png"});
 }
 // Tariffa e orario pubblicati direttamente da Puglia Culture per la serata speciale.
 if(["barletta-2026-12-31-barletta-capodanno-al-curci-dado-angelo-mellone-e-andrea-perroni","barletta-2026-12-31-capodanno-al-curci-dado-angelo-mellone-e-andrea-perroni"].includes(id)&&ev.dataFine===ev.dataInizio&&tools.norm(ev.luogo)==="teatro curci"&&["https://iltaccodibacco.it/puglia/eventi/331492.html","https://www.pugliaculture.it/evento/il-ripetente-mezzanotte-dautore/"].includes(ev.fonteUrl)){
   Object.assign(ev,{dataTesto:"Ore 22:00 · Apertura porte 21:30",costo:"Da 60 € a 80 € a persona",descrizione:"Dado presenta Il Ripetente, seguito da Mezzanotte d’autore con Angelo Mellone e Andrea Perroni. Apertura porte 21:30, sipario 22:00; biglietti da 60 a 80 euro.",fonteUrl:"https://www.pugliaculture.it/evento/il-ripetente-mezzanotte-dautore/",prenotazioniUrl:"https://www.vivaticket.com/it/ticket/il-ripetente-mezzanotte-d-autore/324825",locandinaUrl:"https://www.pugliaculture.it/wp-content/uploads/2026/09/capodanno-barletta-1024x1024.png",indirizzoMappa:"Teatro Curci, Corso Vittorio Emanuele, 71, Barletta"});
 }
 if(ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/340711.html"&&ev.dataInizio==="2026-12-18")
   Object.assign(ev,{dataTesto:"Ore 19:30–23:30",luogo:"Piazza Toniolo",costo:"Ingresso libero"});
 if(ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/340714.html"&&ev.dataInizio==="2026-12-20")
   Object.assign(ev,{dataTesto:"Orario da confermare · programma 18:30, riepilogo 18:45",costo:"Ingresso libero"});
 if(ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/340769.html"&&ev.dataInizio==="2026-12-18")
   Object.assign(ev,{dataTesto:"Ore 21:00 · Apertura porte 20:00",luogo:"Sala San Francesco, Chiesa Gesù e Maria"});
 if(ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/340485.html"&&ev.dataInizio==="2026-12-17"&&tools.norm(ev.titolo)==="putignano candle harmony")
   Object.assign(ev,{citta:"Putignano",luogo:"Piazza Teatro",indirizzoMappa:"Piazza Teatro, Putignano",dataTesto:"Turni 18:00–19:00 e 20:45–21:45",costo:"Gratis con prenotazione",descrizione:"Concerto a lume di candela con quartetto d’archi. Prenotazione per i posti a sedere."});
 if(ev.fonteUrl==="https://vivoeventi.com/prodotto/gran-cenone-di-capodanno-con-delitto-tettuccio-barletta/"&&ev.dataInizio==="2026-12-31")
   Object.assign(ev,{descrizione:"Indagine a tavola da Tettuccio a Barletta. Dei 90 € a persona, 30 € si pagano online e 60 € al ristorante.",luogo:"Tettuccio"});
 if(ev.fonteUrl==="https://vivoeventi.com/prodotto/gran-cenone-di-capodanno-con-delitto-da-italo-1966-foggia/"&&ev.dataInizio==="2026-12-31")
   Object.assign(ev,{descrizione:"Cenone con indagine interattiva al ristorante Da Italo 1966 di Foggia. Prenotazioni tramite Vivo Eventi.",luogo:"Da Italo 1966"});
 const locandinaProvata=locandineVerificate.find(p=>p.id===id&&p.end===ev.dataFine&&p.source===ev.fonteUrl&&p.venue===tools.norm(ev.luogo));
 if(locandinaProvata&&!ev.locandinaUrl&&!ev.locandine?.length)ev.locandinaUrl=locandinaProvata.url;
 // Due appuntamenti gratuiti: link ufficiali, nessuna disponibilità garantita.
 const mercadanteGratis={"cerignola-2027-01-02-dado-show-mercadante-che-ride":"https://www.eventbrite.it/e/biglietti-dado-show-mercadante-che-ride-serate-di-cabaret-2007705746935","cerignola-2027-01-06-maria-pia-timo-mercadante-che-ride":"https://www.eventbrite.it/e/biglietti-maria-pia-timo-mercadante-che-ride-serata-di-cabaret-2007705731890"};
 if(mercadanteGratis[id]&&ev.citta==="Cerignola"&&tools.norm(ev.luogo)==="teatro comunale saverio mercadante"&&ev.dataFine===ev.dataInizio&&ev.fonteUrl==="https://www.foggiareporter.it/merignola-al-mercadante-tre-serate-gratuite-di-cabaret.html"&&tools.fasciaOraria(ev)?.[0]==="19:00"&&(!ev.prenotazioniUrl||ev.prenotazioniUrl===mercadanteGratis[id])&&(!ev.fonteSecondaria||ev.fonteSecondaria===mercadanteGratis[id])&&["Gratis · prenotazione obbligatoria","Gratis su prenotazione"].includes(ev.costo)){
   ev.costo="Gratis su prenotazione";
   ev.fonteSecondaria=mercadanteGratis[id];
   ev.prenotazioniUrl=mercadanteGratis[id];
   const nota=" Apertura porte alle 18:30; il posto prenotato è riservato fino alle 18:45. Verifica la disponibilità sulla scheda ufficiale Eventbrite.";
   if(!ev.descrizione?.includes("posto prenotato è riservato fino alle 18:45"))ev.descrizione=(ev.descrizione||"")+nota;
 }
 // Locandina specifica del Comune: non inferire l'età minima dall'aggregatore.
 if(id==="cerignola-2027-01-05-natale-a-palazzo-escape-room-della-befana"&&ev.citta==="Cerignola"&&tools.norm(ev.luogo)==="palazzo fornari"&&ev.dataFine===ev.dataInizio&&ev.fonteUrl==="https://puglia.piazzainfesta.it/cerignola/natale-a-palazzo-iv-edizione-186572"){
   // Non sostituire un successivo comunicato con orari o condizioni aggiornati.
   if(ev.categoria==="Famiglie & Bambini"&&ev.dataTesto==="Mar 05 Gen 2027 · Orario da confermare"&&ev.descrizione==="Gioco di squadra per le famiglie a Palazzo Fornari, alla vigilia dell’Epifania. Verificare turni e modalità di accesso con gli organizzatori."){
     ev.categoria="Attività diurne";
     ev.dataTesto="Ore 17:00 e 18:30 · due turni";
     ev.descrizione="Escape room a Palazzo Fornari, due turni alle 17:00 e alle 18:30. Massimo 10 partecipanti per turno, abbigliamento scuro e prenotazione obbligatoria. Verificare con gli organizzatori l'età minima e la disponibilità.";
   }
   if(!ev.locandinaUrl||ev.locandinaUrl==="https://puglia.piazzainfesta.it/locandina/30346")ev.locandinaUrl="https://puglia.piazzainfesta.it/locandina/48608";
 }
 const sede=tools.norm(ev.luogo),titolo=tools.norm(ev.titolo);
 const sospendi=motivo=>({motivo,id});
 // L'articolo del 31/12 documenta l'ordinanza 27/2026, non un appuntamento.
 if(id==="minervino-murge-2027-01-06-minervino-murge-capodanno-senza-botti-scatta-il-divieto-fino-al-6-gennaio"&&
    ev.dataInizio===ev.dataFine&&ev.fonteUrl==="https://www.minervinoviva.it/notizie/minervino-murge-capodanno-senza-botti-scatta-il-divieto-fino-al-6-gennaio/")
   return sospendi("Ordinanza comunale: nessun evento in programma");
 // Fonti originali e archivio storico del locale riportano esplicitamente aprile/maggio 2026.
 if(ev.citta==="Manfredonia"&&ev.luogo==="Calamarando"&&ev.dataFine===ev.dataInizio&&[
   ["2027-04-25","manfredonia-2027-04-25-pranzo-del-25-aprile-con-dj-set-di-maxime-calamarando","https://manfredoniaeventi.com/evento/pranzo-del-25-aprile-con-dj-set-di-maxime-calamarando-manfredonia-25-aprile-2026/"],
   ["2027-05-01","manfredonia-2027-05-01-pranzo-del-1-maggio-con-dj-set-di-daniele-marasco-calamarando","https://manfredoniaeventi.com/evento/pranzo-del-1-maggio-con-dj-set-di-daniele-marasco-calamarando-manfredonia-1-maggio-2026/"]
 ].some(([d,k,u])=>d===ev.dataInizio&&k===id&&[u,u.replace("https://","https://www.")].includes(ev.fonteUrl)))
   return sospendi("Edizione 2026: replica 2027 non confermata");
 // Le edizioni storiche documentate dal Comune non sono eventi futuri.
 if(ev.citta==="Cerignola"&&ev.dataInizio===ev.dataFine&&[
   ["2027-03-31","https://comune.cerignola.fg.it/vivere-il-comune/eventi/il-sangue-mai-lavato/","cerignola-2027-03-31-il-sangue-mai-lavato"],
   ["2027-06-09","https://comune.cerignola.fg.it/vivere-il-comune/eventi/workshop-gratuito-5-minuti-e-inizio/","cerignola-2027-06-09-workshop-gratuito-5-minuti-e-inizio"]
 ].some(([d,u,k])=>d===ev.dataInizio&&u===ev.fonteUrl&&k===id))return sospendi("Edizione storica: nessuna replica 2027 confermata");
 if(ev.citta==="Trani"&&ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/341304.html"&&ev.dataInizio===ev.dataFine&&
   ["trani-2026-12-26-natale-con-francesco-presepe-vivente-nel-centro-storico","trani-2026-12-27-natale-con-francesco-presepe-vivente-nel-centro-storico"].includes(id)){
   ev.costo="Offerta volontaria 2 €";
   ev.fonteSecondaria="https://trani.news24.city/2026/12/20/il-26-e-27-dicembre-il-presepe-vivente-natale-con-francesco/";
 }

 // BarlettaViva conferma il 19 dicembre, ore 17–20:30. Il 21 è uscito il resoconto.
 if(ev.citta==="Barletta"&&ev.dataInizio==="2026-12-21"&&ev.dataFine===ev.dataInizio&&
    ev.fonteUrl==="https://www.barlettaviva.it/notizie/settefrati-si-e-trasformato-in-un-villaggio-di-natale-il-presepe-vivente-tra-storia-fede-e-tradizione/")
   return sospendi("Resoconto del presepe del 19 dicembre");
 // Fonte originale dell'edizione 2016, non una conferma del 2027.
 if(ev.fonteUrl==="https://www.andriaviva.it/eventi/579-fiera-d-aprile/"&&ev.dataInizio==="2027-04-23")return sospendi("Edizione 2016: data 2027 non confermata");
 if(ev.fonteUrl==="https://www.andriaviva.it/notizie/festival-della-legalita-di-andria-anteprima-7-edizione-ii-giornata-della-trasparenza/"&&ev.dataInizio==="2026-12-16")return sospendi("Incontro istituzionale per il personale comunale, fuori perimetro editoriale");
 if(ev.fonteUrl==="https://www.andriaviva.it/notizie/apre-le-porte-il-villaggio-di-babbo-natale-poi-gli-open-day-e-il-concerto-in-cattedrale-entra-nel-vivo-il-natale-dell-i-c-jannuzzi-mons-di-donna-di-andria/"&&ev.dataInizio==="2026-12-15"){
   Object.assign(ev,{luogo:"Scuola secondaria Mons. Di Donna",indirizzoMappa:"Scuola secondaria Mons. Di Donna, Andria",dataTesto:"Turni 16:30–18:00 e 18:00–19:30",descrizione:"Open day dell’istituto comprensivo Jannuzzi – Mons. Di Donna per famiglie e futuri alunni, con due turni pomeridiani. Il Villaggio di Babbo Natale è terminato il 14 dicembre; il concerto in Cattedrale è previsto il 19 dicembre."});
 }
 if(/^(?:via (?:le )?candidature|via cambio|corso degli anni|quando\b|dove\b|a partire da\b|per informazioni\b|si terra\b|l evento\b|in occasione di\b)/.test(sede)||
    /\b(?:ospitera|si svolgera|vi aspettiamo|in programma|si esibira)\b/.test(sede))return sospendi("Sede da verificare");
 if(/\b(?:affidamento (?:diretto|del servizio|dei lavori)|gara d appalto|bando di gara|avviso pubblico per|cerca comparse|via (?:le )?candidature|indagine di mercato|determina dirigenziale|aggiudicazione|comunicato di servizio)\b/.test(titolo))return sospendi("Avviso non destinato agli spettatori");
 const costo=String(ev.costo||"").replace(/\s+/g," ").trim();
 ev.costo=costo;
 const testo=String(ev.descrizione||"").trim();
 if(testo&&testo.length<16&&/^(?:per|con|a|dal|da|alle|dalle|tra|un|una|la|il|di|dei|presso|durante)\b/i.test(testo))return sospendi("Descrizione troppo breve");
 const ingresso=/\b(?:gratis|gratuit[oa]|ingresso libero)\b/i;
 if(ingresso.test(costo)&&/(?:[1-9]\d*\s*(?:€|euro)|€\s*[1-9]|a pagamento)/i.test(costo)&&!/bambini|ridott|fino a|under|esclus|facoltativ/i.test(costo)||
    /^ingresso (?:gratuito|libero)\b/i.test(testo)&&/^\d+\s*€$/.test(costo))return sospendi("Prezzo discordante");
 const ora=String(ev.dataTesto||"");
 if(/orario da verificare.*\d\d:\d\d.*\/.*\d\d:\d\d/i.test(ora))return sospendi("Orari discordanti");
 if(/\d{1,2}:\d\d\s*(?:\/|oppure|o)\s*(?:ore )?\d{1,2}:\d\d/i.test(ora)&&!/(?:turni|repliche|spettacoli|scegli)/i.test(ora))return sospendi("Orari discordanti");
 const inizio=testo.match(/\b(?:inizio (?:dello )?(?:spettacolo|concerto|evento)|sipario) (?:alle |ore )?(\d\d:\d\d)\b/i);
 if(inizio&&tools.fasciaOraria(ev)&&tools.fasciaOraria(ev)[0]!==inizio[1]&&!/apertura|turni/i.test(ora))return sospendi("Inizio discordante");
 // Il parser limita gli estratti a 220 caratteri. Non scartare testi lunghi per la sola punteggiatura.
 if(/(?:…|\.{3}|\b(?:di|ed?|per|del|con|nel|che|della|il|sul|al|da|una?))$/i.test(testo)||testo.length>=218&&testo.length<=224&&!/[.?!»”)]$/.test(testo)){
   const parziale=testo.replace(/(?:…|\.{3})$/,"");
   const frasi=[...parziale.matchAll(/[.!?](?=\s|$)/g)];
   const intera=parziale.slice(0,(frasi.at(-1)?.index??-1)+1);
   ev.descrizione=sintesi.get(ev.fonteUrl)||(intera.length>=25?intera:"");
   if(!ev.descrizione)return sospendi("Descrizione incompleta");
 }
 if(testo==="Serata in club.")ev.descrizione=tools.titoloVisibile(ev)+" è in programma al "+ev.luogo+" di "+ev.citta+".";
 // Prezzi della stagione Mercadante 2026/27 verificati il 1 gennaio 2027
 // sul listino ufficiale. Solo i sette spettacoli esatti con prezzo non indicato.
 // Non dichiarare disponibilità dei posti, prevendita o riduzioni già riconosciute.
 const mercadante=[
   ["331609","cerignola-2027-01-20-basta-un-filo-di-rossetto-barbara-foria","2027-01-20","basta-un-filo-di-rossetto","basta-un-filo-di-rossetto/321523"],
   ["331610","cerignola-2027-01-29-mio-sempre-mio-andrea-sergio-rubini","2027-01-29","mio-sempre-mio-andrea","mio-sempre-mio-andrea/321529"],
   ["331611","cerignola-2027-02-23-la-mandragola-massimo-venturiello-e-maurizio-micheli","2027-02-23","la-mandragola","la-mandragola/321527"],
   ["331612","cerignola-2027-03-16-malinconico-moderatamente-felice-massimiliano-gallo","2027-03-16","malinconico-2","malinconico-moderatamente-felice/321528"],
   ["331613","cerignola-2027-04-02-ripetizioni-d-amore-ditemi-se-ho-capito-bene-angelo-mellone","2027-04-02","ripetizioni-damore-ditemi-se-ho-capito-bene","ripetizioni-d-amore/321530"],
   ["331614","cerignola-2027-04-17-kaos-la-vita-e-quantica-luca-perri","2027-04-17","kaos-la-vita-e-quantica","kaos-la-vita-e-quantica/321525"],
   ["331615","cerignola-2027-05-06-l-uomo-dal-fiore-in-bocca-gianni-ciardo-e-franco-ferrante","2027-05-06","luomo-dal-fiore-in-bocca","l-uomo-dal-fiore-in-bocca/321526"]
 ].find(([numero,chiave,data])=>ev.fonteUrl==="https://iltaccodibacco.it/puglia/eventi/"+numero+".html"&&id===chiave&&ev.dataInizio===data&&ev.dataFine===data);
 if(mercadante&&ev.citta==="Cerignola"&&ev.luogo==="Teatro Mercadante"&&tools.fasciaOraria(ev)?.[0]==="21:00"&&/^a pagamento$/i.test(ev.costo)&&!ev.prenotazioniUrl){
   const dettaglio="https://www.teatromercadantecerignola.it/evento/"+mercadante[3]+"/";
   const listino="https://www.teatromercadantecerignola.it/2026/10/abbonamenti-e-biglietti-stagione-2026-2027/";
   ev.costo="Da 12 € · tariffa pubblicata";
   ev.fonteUrl=dettaglio;
   ev.fonteSecondaria=listino;
   ev.prenotazioniUrl="https://www.vivaticket.com/it/ticket/"+mercadante[4];
   ev.descrizione=(ev.descrizione||"").trim()+" Tariffe intere pubblicate dal teatro: loggione 12 €, galleria 20 €, platea 25 €. Riduzioni in biglietteria con documentazione: galleria 15 €, platea 20 €; previste anche per soci di associazioni sportive e culturali cittadine e abbonati Audace. Apertura porte 20:15, spettacolo 21:00. Posti disponibili e commissioni di prevendita da verificare.";
   if(mercadante[0]==="331614")ev.descrizione+=" Sono previste audiodescrizione e interpretariato LIS.";
 }
 return {ev};
}
module.exports={completa,riconcilia,coppie,revisiona,verificheOrari};
