"use strict";
// Legge esclusivamente il nodo di eventi GIA' pubblici. Nessun token, ID Firebase,
// recapito, segnalazione privata o immagine data: viene trasferito ai derivati.
const fs=require("node:fs"),genera=require("../genera_pagine_eventi.js"),
      territori=require("../genera_feed_territoriali.js"),
      moderation=require("../event-moderation.js");
const URL_MANUALI="https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app/eventiManuali.json";
const MAX_BYTES=24*1024*1024;
const fields={titolo:300,citta:100,luogo:300,categoria:100,dataInizio:10,dataFine:10,dataTesto:300,indirizzoMappa:400,descrizione:12000,costo:300,fonteUrl:2048,locandinaUrl:2048};
function publicUrl(value){
  if(typeof value!=="string"||value.length>2048)return "";
  try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
function proietta(data,oggi){
  if(data===null)return {eventi:[],esclusi:0};
  if(typeof data!=="object"||Array.isArray(data))throw Error("Archivio manuale non valido");
  const eventi=[];let esclusi=0;
  const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  for(const record of Object.values(data)){
    if(!record||typeof record!=="object"||Array.isArray(record))throw Error("Record manuale non valido");
    if(!["titolo","citta","luogo"].every(k=>typeof record[k]==="string"&&record[k].trim()&&record[k].length<=fields[k])||
       !date(record.dataInizio)||!date(record.dataFine)||record.dataFine<record.dataInizio||
       record.dataFine<oggi||record.tipoContenuto==="esperienza"||String(record.categoria||"").toLowerCase().includes("cultura")){esclusi++;continue;}
    const ev={tipoContenuto:"evento",inEvidenza:record.inEvidenza!==false};
    for(const [k,max] of Object.entries(fields)){
      const v=record[k];if(typeof v!=="string")continue;
      if(k==="fonteUrl"||k==="locandinaUrl"){const url=publicUrl(v);if(url)ev[k]=url;}
      else if(v.length<=max)ev[k]=v;
    }
    // Solo i due campi pubblici dei JPEG del canale editoriale, mai il record completo.
    if(ev.locandinaUrl&&Array.isArray(record.locandineExtra)){
      const viste=new Set([ev.locandinaUrl]),extra=[];
      for(const item of record.locandineExtra.slice(0,9)){
        if(typeof item?.url!=="string"||viste.has(item.url)||
           !/^https:\/\/chesifacerignola\.it\/locandine\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}-galleria-0[1-4]\.jpg$/.test(item.url)||
           typeof item.label!=="string"||!item.label.trim()||item.label.length>80||/[<>\x00-\x1f\x7f]/.test(item.label))continue;
        viste.add(item.url);
        extra.push({url:item.url,label:item.label.trim()});
      }
      if(extra.length)ev.locandineExtra=extra;
    }
    eventi.push(ev);
  }
  return {eventi,esclusi};
}
async function leggiManuali(oggi,request=fetch){
  const res=await request(URL_MANUALI,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!res.ok||!res.body)throw Error("Eventi manuali non disponibili");
  const chunks=[];let total=0;
  for await(const chunk of res.body){total+=chunk.byteLength;if(total>MAX_BYTES)throw Error("Archivio manuale oltre limite");chunks.push(Buffer.from(chunk));}
  return proietta(JSON.parse(Buffer.concat(chunks).toString("utf8")),oggi);
}
const tools=require("../event-tools.js");
const base="https://chesifacerignola.it/";
const urlEvento=e=>base+"eventi/"+tools.id(e)+".html";
function stessiUrl(nome,attesi,effettivi){
  const set=new Set(effettivi);
  if(set.size!==effettivi.length||set.size!==attesi.length||attesi.some(u=>!set.has(u)))
    throw Error("Archivio incoerente o duplicato in "+nome);
}
function verifica(pagine,feed,oggi,riferimento=null){
  const eventi=JSON.parse(pagine["eventi/agenda.json"]);
  const urls=eventi.map(urlEvento);
  if(tools.dedup(eventi).length!==eventi.length)throw Error("Evento duplicato nella home");
  const inSitemap=[...pagine["sitemap.xml"].matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).filter(x=>/\/eventi\/[^/]+-\d{4}-\d\d-\d\d-/.test(x));
  stessiUrl("sitemap",urls,inSitemap);
  const schede=Object.keys(pagine).filter(p=>p.endsWith(".html")&&pagine[p].includes('<article id="csf-event-page"'));
  stessiUrl("schede statiche",urls,schede.map(p=>base+p));
  const territoriali=JSON.parse(feed["manifest.json"]).comuni.flatMap(c=>c.partizioni.flatMap(p=>JSON.parse(feed[p.file])));
  stessiUrl("territori",urls,territoriali.filter(e=>e.tipoContenuto!=="esperienza").map(urlEvento));
  const elenchi=(file,lista)=>{
    const html=pagine["eventi/"+file];
    const links=[...html.matchAll(/<li><a href="([^"]+)"><strong>/g)].map(m=>m[1]);
    stessiUrl(file,lista.map(urlEvento),links);
  };
  elenchi("index.html",eventi);
  if(!pagine["eventi/index.html"].includes("<p>"+eventi.length+" appuntamenti pubblicati.</p>"))throw Error("Conteggio agenda incoerente");
  const locali=eventi.filter(e=>tools.slug(e.citta)==="cerignola"),serate=eventi.filter(tools.evening);
  elenchi("cerignola.html",locali);
  const [ven,dom]=tools.weekend(oggi);
  const {proponibile}=genera.politicaProposte(oggi,riferimento);
  const weekend=eventi.filter(e=>proponibile(e)&&tools.overlaps(e,oggi>ven?oggi:ven,dom));
  elenchi("weekend.html",weekend);
  if(!pagine["eventi/weekend.html"].includes('<p data-csf-current-count>'+weekend.length+' eventi pubblicati.</p>'))
    throw Error("Conteggio weekend incoerente");
  const temi={serate:tools.evening,concerti:e=>/musica|concert/.test(tools.slug(e.categoria)),
    sagre:e=>/sagr|food/.test(tools.slug(e.categoria)),famiglie:e=>/famigli|bambin/.test(tools.slug(e.categoria)),
    escursioni:e=>/natura|escursion/.test(tools.slug(e.categoria))};
  const anno=Number(oggi.slice(0,4))+(oggi.endsWith("-01-01")?0:1);
  for(const path of Object.keys(pagine).filter(p=>/^eventi\/hub-.*\.html$/.test(p))){
    const tema=path.slice(11,-5);
    const match=tema==="capodanno"?e=>(oggi.slice(5,7)>="10"||oggi.endsWith("-01-01"))&&tools.capodanno(e,(anno-1)+"-12-31",anno+"-01-01"):
      tema.startsWith("comune-")?e=>tools.slug(e.citta)===tema.slice(7):temi[tema];
    elenchi(path.slice(7),eventi.filter(match));
  }
  const numeri=[...pagine["eventi/calendari.html"].matchAll(/<p>(\d+) appuntamenti nell’archivio pubblico/g)].map(m=>Number(m[1]));
  for(const [i,[file,lista]] of [["calendario",eventi],["calendario-cerignola",locali],["calendario-serate",serate]].entries()){
    const ics=pagine["eventi/"+file+".ics"].replace(/\r\n /g,"");
    const voci=ics.split("BEGIN:VEVENT\r\n").slice(1);
    if(numeri[i]!==lista.length||voci.length!==lista.length)throw Error("Conteggio incoerente in "+file);
    stessiUrl(file,lista.map(urlEvento),voci.map(v=>v.match(/^URL:(.+)$/m)?.[1]));
    if(new Set(voci.map(v=>v.match(/^UID:(.+)$/m)?.[1])).size!==lista.length)throw Error("UID duplicato in "+file);
  }
  return eventi.length;
}
function prepara(automatici,editoriali,esperienze,oggi,precedenti,registro,manuali,riferimento=null){
  let canonici;
  // Una data completa e coincidente nella prima frase può documentare l'ora.
  // Non usare numeri isolati, date di altri anni né orari multipli.
  const arricchiti=automatici.map(e=>{
    if(!e||e.dataInizio!==e.dataFine||!/^\d{4}-\d\d-\d\d$/.test(e.dataInizio)||Number.isNaN(Date.parse(e.dataInizio))||
       tools.fasciaOraria(e)||/orari|confermare|verificare|indicativ/i.test(e.dataTesto||""))return e;
    const d=new Date(e.dataInizio+"T12:00:00Z");
    const giorno=d.toLocaleDateString("it-IT",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
    const testo=String(e.descrizione||"").toLowerCase().trim();
    if(!testo.startsWith(giorno)||testo.match(/\b\d{1,2}:\d{2}\b/g)?.length!==1)return e;
    const ora=testo.slice(giorno.length).match(/^,?\s+(?:a partire dalle |alle )?ore ([01]?\d|2[0-3]):([0-5]\d)\b(?!\s*(?:circa|da confermare))/);
    return ora?{...e,dataTesto:(e.dataTesto?e.dataTesto+" · ":"")+"Ore "+ora[1].padStart(2,"0")+":"+ora[2]}:e;
  });
  const pagine=genera(arricchiti,editoriali,oggi,precedenti,registro,manuali,rows=>{canonici=rows;},riferimento);
  // Stessa selezione canonica per agenda, sitemap, calendario e feed;
  // le esperienze senza data rimangono un contenuto distinto.
  if(!Array.isArray(canonici))throw Error("Selezione canonica assente");
  // L'URL condiviso per errore resta leggibile, fuori da agenda e indici.
  const vecchio="cerignola-2026-12-21-un-sabato-da-favola-biblioteca-di-comunita.html";
  if(precedenti.includes(vecchio)&&!pagine["eventi/"+vecchio]){
    pagine["eventi/"+vecchio]='<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Un Sabato da Favola · Evento concluso</title></head><body style="font:1.1rem/1.6 system-ui;max-width:38rem;margin:3rem auto;padding:1rem"><main><p>Che Si Fa Cerignola · Evento concluso</p><h1>Un Sabato da Favola</h1><p>La data del 2026 indicata nel vecchio collegamento era errata.</p><p><strong>Sabato 21 dicembre 2024 · Ore 10:30</strong><br>Biblioteca di Comunità, Cerignola</p><p><a href="https://comune.cerignola.fg.it/vivere-il-comune/eventi/un-sabato-da-favola-biblioteca-di-comunita/">Fonte del Comune</a></p><p><a href="./">Apri l’agenda aggiornata</a></p></main></body></html>\n';
  }
  const feed=territori.build(canonici,[],esperienze,oggi,territori.MAX_CHUNK,registro);
  pagine["eventi/agenda.json"]=JSON.stringify(canonici);
  const numeroEventi=verifica(pagine,feed,oggi,riferimento);
  return {pagine,feed,numeroEventi};
}
// Conserva solo dati già pubblici. Un cambio della fonte automatica apre una
// verifica e mantiene l'ultimo orario pubblicato, anche nei cicli successivi.
function tutelaOrari(automatici,precedenti,oggi){
  const prima=new Map(precedenti.map(e=>[tools.id(e),e]));
  return automatici.map(e=>{
    if(!e)return e;
    const old=prima.get(tools.id(e));
    if(!old||old.dataFine!==e.dataFine||tools.norm(old.luogo)!==tools.norm(e.luogo))return e;
    const ora=tools.fasciaOraria(old);
    if(!ora||JSON.stringify(ora)===JSON.stringify(tools.fasciaOraria(e)))return e;
    // Un arricchimento editoriale noto verrà riapplicato dal generatore.
    const revisione=require("../agenda-editoriale.js");
    if(revisione.verificheOrari.some(x=>x.id===tools.id(e)))return e;
    const arricchito=revisione.completa(e);
    if(JSON.stringify(ora)===JSON.stringify(tools.fasciaOraria(arricchito)))return arricchito;
    console.warn("::warning::Orario in revisione",tools.id(e),oggi,ora[0],tools.fasciaOraria(e)?.[0]||"assente");
    return {...e,dataTesto:old.dataTesto,descrizione:old.descrizione,fonteUrl:old.fonteUrl};
  });
}
function registraCambi(prima,dopo,storico,oggi){
  const ed=require("../agenda-editoriale.js"),precedenti=new Map(prima.map(e=>[tools.id(e),e]));
  const log=[...storico];
  for(const entry of ed.verificheOrari)if(!log.some(r=>r.id===entry.id&&r.verifica===entry.verifica&&r.ora===entry.ora))log.push(entry);
  for(const ev of dopo){
    const id=tools.id(ev),old=precedenti.get(id);
    if(!old)continue;
    const precedente=tools.fasciaOraria(old)?.join("–").replace(/–$/,"")||null;
    const ora=tools.fasciaOraria(ev)?.join("–").replace(/–$/,"")||null;
    if(ora===precedente||ed.verificheOrari.some(x=>x.id===id&&x.ora===ora))continue;
    log.push({id,precedente,ora,verifica:oggi,fonte:publicUrl(ev.fonteUrl)||null,metodo:"confronto automatico degli archivi"});
  }
  return log;
}
async function main(){
  const istante=new Date();
  const oggi=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(istante);
  // Un solo snapshot manuali e moderazione per tutti i prodotti derivati.
  // Se una lettura fallisce, non generare ne' rimuovere pagine.
  const [manuali,vetrina]=await Promise.all([leggiManuali(oggi),moderation.leggiRegistro()]);
  const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
  const editoriali=moderation.estraiEditoriali(fs.readFileSync("index.html","utf8"));
  const precedenti=fs.existsSync("eventi")?fs.readdirSync("eventi"):[];
  const prima=fs.existsSync("eventi/agenda.json")?read("eventi/agenda.json"):[];
  const storico=fs.existsSync("eventi/registro-orari.json")?read("eventi/registro-orari.json"):[];
  const automatici=tutelaOrari(read("eventi.json"),prima,oggi);
  const registro=await moderation.risolvi(vetrina,[...manuali.eventi,...editoriali,...automatici,...prima]);
  const output=prepara(automatici,editoriali,read("esperienze.json"),oggi,precedenti,registro,manuali.eventi,istante.toISOString());
  const dopo=JSON.parse(output.pagine["eventi/agenda.json"]);
  output.pagine["eventi/registro-orari.json"]=JSON.stringify(registraCambi(prima,dopo,storico,oggi),null,2)+"\n";
  // Mantieni i rinvii già in uso quando una seconda fonte scompare dalla raccolta.
  for(const name of precedenti){
    const path="eventi/"+name;
    if(!/^[a-z0-9-]+\.html$/.test(name)||output.pagine[path])continue;
    const html=fs.readFileSync(path,"utf8");
    const target=html.match(/<meta http-equiv="refresh" content="0;url=https:\/\/chesifacerignola\.it\/(eventi\/[a-z0-9-]+\.html)">/)?.[1];
    if(target&&output.pagine[target]?.includes('<article id="csf-event-page"'))output.pagine[path]=html;
  }
  genera.scrivi(output.pagine,oggi);
  territori.scrivi(output.feed);
  console.log("Eventi manuali pubblici idonei:",manuali.eventi.length,"; esclusi:",manuali.esclusi,"; schede canoniche:",output.numeroEventi);
}
module.exports={tutelaOrari,registraCambi,verifica,proietta,leggiManuali,prepara,main};
if(require.main===module)main().catch(()=>{console.error("Archivio pubblico non aggiornato: verifica fallita.");process.exitCode=1;});
