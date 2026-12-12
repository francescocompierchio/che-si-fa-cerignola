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
    comune:"Trani", ora:"20:30",
    conserva:["https://iltaccodibacco.it/puglia/eventi/340137.html","Piazza Duomo Trani","trani-2026-12-12-trani-gospel-italian-singers-e-sacha-thomas"],
    rinvia:["https://www.traniviva.it/notizie/trani-si-accende-con-la-musica-gospel-in-piazza-duomo-il-concerto-dei-gospel-italian/","piazza Duomo","trani-2026-12-12-trani-si-accende-con-la-musica-gospel-in-piazza-duomo-il-concerto-dei-gospel-italian"]
  },
  {
    comune:"Bisceglie", ora:"23:00",
    conserva:["https://nightoutz.it/eventi/hermosa-puro-perreo/","Vyon Club","bisceglie-2026-12-12-hermosa-puro-perreo"],
    rinvia:["https://www.ticketsms.it/event/Hermosa-Dj-Kii--Don-Rafaelo-At-Vyon-Club-Bisceglie-Idol-Club-12-12-2026","Idol Club","bisceglie-2026-12-12-hermosa-dj-kii-don-rafaelo-at-vyon-club"],
    conflitto:true
  }
];

// Registro editoriale: rettifica puntuale verificata il 12/12/2026.
// Conservare i valori osservati e le fonti finché l'organizzatore risolve il conflitto.
const rettificaVillaggio=Object.freeze({
  verificatoIl:"2026-12-12",
  valoriPrecedenti:["17:00","20:00"],
  fonti:[
    {data:"2026-12-07",ora:"20:00",url:"https://www.cerignolaviva.it/notizie/la-magia-del-natale-arriva-a-cerignola-al-paladileo-apre-il-villaggio-di-babbo-natale/"},
    {data:"2026-12-10",ora:"20:30",url:"https://www.cerignolaviva.it/notizie/la-magia-del-natale-arriva-a-cerignola-appuntamenti-tra-pala-dileo-e-centro-storico/"}
  ],
  nota:"Le 17:00 sono un turno del Circo delle Meraviglie, non l'inaugurazione.",
  dataTesto:"Orario da verificare · Ultimo programma: ore 20:30 (precedente: 20:00)"
});
function completa(ev){
  if(ev&&ev.titolo==="Inaugurazione del Villaggio di Babbo Natale"&&ev.citta==="Cerignola"&&
     ev.luogo==="PalaDileo"&&ev.dataInizio==="2026-12-12"&&ev.dataFine===ev.dataInizio&&
     rettificaVillaggio.fonti.some(f=>f.url===ev.fonteUrl))
    return {...ev,dataTesto:rettificaVillaggio.dataTesto};
  if(!ev||!tools.dataCompleta(ev).includes("Orario non comunicato")||/da confermare|da verificare/i.test(ev.dataTesto))return ev;
  const dato=orari.get(ev.fonteUrl);
  if(dato&&ev.dataInizio===dato[0]&&ev.dataFine===dato[0])
    return {...ev,dataTesto:[ev.dataTesto,"Ore "+dato[1]].filter(Boolean).join(" · ")};
  if(ev.fonteUrl==="https://www.cerignolaviva.it/notizie/natale-al-borgo-antico-il-presepe-vivente-nei-vicoli-di-cerignola/"&&
     ev.dataInizio==="2026-12-13"&&ev.dataFine==="2026-12-17")
    return {...ev,dataTesto:"Inaugurazione 13 dicembre ore 20:00 · Altri orari da verificare"};
  return ev;
}

// Solo coppie documentate, dopo la moderazione. Un singolo record non viene mai scartato.
function riconcilia(visibili){
  const rinvii=new Map(), rettifiche=new Map();
  for(const p of coppie){
    const trova=([url,sede,id])=>visibili.find(e=>e.fonteUrl===url&&e.citta===p.comune&&e.luogo===sede&&
      e.dataInizio==="2026-12-12"&&e.dataFine===e.dataInizio&&tools.id(e)===id&&tools.fasciaOraria(e)?.[0]===p.ora);
    const a=trova(p.conserva), b=trova(p.rinvia);
    if(!a||!b)continue;
    const esito={...a};
    if(b.inEvidenza)esito.inEvidenza=true;
    if(p.conflitto){
      esito.dataTesto="Orario da verificare · TicketSms 22:00 / Nightoutz 23:00";
      esito.descrizione="DJ Kii e Don Rafaelo a Bisceglie, in via Copenaghen 2. Nightoutz e il titolo su TicketSms indicano Vyon Club. Il campo del locale su TicketSms riporta Idol Club. Verifica l’orario di ingresso con il locale.";
      esito.prenotazioniUrl=b.fonteUrl;
    }
    rettifiche.set(a,esito);
    rinvii.set(b,a);
  }
  return {rinvii,rettifiche};
}
module.exports={completa,riconcilia,coppie};
