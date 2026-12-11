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
function prepara(automatici,editoriali,esperienze,oggi,precedenti,registro,manuali){
  let canonici;
  const pagine=genera(automatici,editoriali,oggi,precedenti,registro,manuali,rows=>{canonici=rows;});
  // Stessa selezione canonica per agenda, sitemap, calendario e feed;
  // le esperienze senza data rimangono un contenuto distinto.
  if(!Array.isArray(canonici))throw Error("Selezione canonica assente");
  const feed=territori.build(canonici,[],esperienze,oggi,territori.MAX_CHUNK,registro);
  return {pagine,feed,numeroEventi:canonici.length};
}
async function main(){
  const oggi=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  // Un solo snapshot manuali e moderazione per tutti i prodotti derivati.
  // Se una lettura fallisce, non generare ne' rimuovere pagine.
  const [manuali,registro]=await Promise.all([leggiManuali(oggi),moderation.leggiRegistro()]);
  const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
  const editoriali=moderation.estraiEditoriali(fs.readFileSync("index.html","utf8"));
  const precedenti=fs.existsSync("eventi")?fs.readdirSync("eventi"):[];
  const output=prepara(read("eventi.json"),editoriali,read("esperienze.json"),oggi,precedenti,registro,manuali.eventi);
  genera.scrivi(output.pagine,oggi);
  territori.scrivi(output.feed);
  console.log("Eventi manuali pubblici idonei:",manuali.eventi.length,"; esclusi:",manuali.esclusi,"; schede canoniche:",output.numeroEventi);
}
module.exports={proietta,leggiManuali,prepara,main};
if(require.main===module)main().catch(()=>{console.error("Archivio pubblico non aggiornato: verifica fallita.");process.exitCode=1;});
