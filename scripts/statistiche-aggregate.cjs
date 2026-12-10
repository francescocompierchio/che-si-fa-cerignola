"use strict";
// Report privato: esclusivamente contatori numerici aggregati già esistenti.
// Non legge utentiOnline, profili, segnalazioni, email, indirizzi IP o timestamp per evento.
const fs=require("node:fs"),path=require("node:path");
const {osservazione,calcolaTendenze}=require("./tendenze.cjs");
const METRICS=["open","share","poster"];
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const num=n=>valid(n)?n:null;
const dateKey=now=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
function summarize(views,visits,registry,now=new Date(),duration=null){
 if(!valid(views)||!valid(visits)||!registry||typeof registry!=="object"||Array.isArray(registry))throw Error("Contatori non disponibili o non validi");
 const entries=Object.entries(registry);
 if(entries.length>20000)throw Error("Registro oltre il limite di sicurezza");
 const totals={open:0,share:0,poster:0}, ranked=[];
 for(const [id,v] of entries){
  if(!/^[a-z0-9-]{1,180}$/.test(id)||!v||typeof v.enabled!=="boolean")throw Error("Registro inatteso");
  const row={id};
  for(const k of METRICS){
   const value=v[k]==null?0:num(v[k].count);
   if(value===null||!valid(totals[k]+value))throw Error("Contatore evento non valido");
   row[k]=value;totals[k]+=value;
  }
  if(v.enabled===true)ranked.push(row);
 }
 const top=Object.fromEntries(METRICS.map(k=>[k,ranked.filter(r=>r[k]>0).sort((a,b)=>b[k]-a[k]||a.id.localeCompare(b.id)).slice(0,10).map(r=>({id:r.id,count:r[k]}))]));
 const durationStats=duration&&valid(duration.seconds)&&valid(duration.openings)&&duration.openings>0?{durationSeconds:duration.seconds,durationOpenings:duration.openings}:{};
 return {...durationStats,date:dateKey(now),capturedAt:now.toISOString(),views,visits,...totals,registered:entries.length,active:ranked.length,top};
}
function history(old,snapshot){
 if(!Array.isArray(old)||old.some(x=>!x||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!["views","visits",...METRICS].every(k=>valid(x[k]))))throw Error("Storico non valido: non sovrascrivere");
 const {top,...daily}=snapshot;
 return [...old.filter(x=>x.date!==snapshot.date),daily].sort((a,b)=>a.date.localeCompare(b.date)).slice(-90);
}
const fmt=n=>n===null?"n.d.":n.toLocaleString("it-IT");
function diff(a,b,k){return a&&b&&valid(a[k])&&valid(b[k])&&a[k]>=b[k]?a[k]-b[k]:null;}
function dashboard(rows,snap){
 const prev=rows.filter(r=>r.date<snap.date).at(-1);
 const lines=["# Che Si Fa Cerignola — statistiche aggregate","","Aggiornato: "+snap.capturedAt+" (data Europe/Rome: "+snap.date+").","","Fonte: contatori numerici Firebase. Non sono utenti unici, sessioni o installazioni. I valori possono sottostimare la realtà; le ricariche contano come aperture.","","| Indicatore | Totale rilevato | Variazione dall'ultima rilevazione |","|---|---:|---:|"];
 for(const [k,label] of [["views","Visualizzazioni dal 25/11"],["visits","Aperture home (contatore storico)"],["open","Aperture schede"],["share","Clic Condividi"],["poster","Viste locandine"]])lines.push("| "+label+" | "+fmt(snap[k])+" | "+fmt(diff(snap,prev,k))+" |");
 lines.push("","Ultimo intervallo: "+(prev?prev.capturedAt+" → "+snap.capturedAt:"prima rilevazione; nessuna variazione calcolabile")+".","Le differenze misurano l'intervallo fra due snapshot, non la giornata civile esatta. Un calo o un reset rende la differenza non disponibile. I totali degli eventi possono cambiare se il registro viene ripulito.","","## Storico delle ultime 30 rilevazioni","","| Data | Δ visualizzazioni | Δ aperture home | Δ dettagli | Δ condivisioni | Δ locandine |","|---|---:|---:|---:|---:|---:|");
 for(let i=Math.max(0,rows.length-30);i<rows.length;i++){
  const r=rows[i],p=rows[i-1];lines.push("| "+r.date+" | "+["views","visits",...METRICS].map(k=>fmt(diff(r,p,k))).join(" | ")+" |");
 }
 for(const [k,label] of [["open","Schede più aperte"],["share","Eventi più condivisi"],["poster","Locandine più viste"]]){
  lines.push("","## "+label+" — cumulativo, soli eventi attivi","");
  if(!snap.top[k].length)lines.push("Nessuna interazione rilevata.");
  else{lines.push("| Evento (ID pubblico) | Conteggio |","|---|---:|");for(const r of snap.top[k])lines.push("| "+r.id+" | "+fmt(r.count)+" |");}
 }
 if(valid(snap.durationSeconds)&&valid(snap.durationOpenings)&&snap.durationOpenings>0){const mean=Math.round(snap.durationSeconds/snap.durationOpenings);lines.push("","## Durata di consultazione (privata)","","Tempo totale in primo piano: "+fmt(snap.durationSeconds)+" secondi · aperture campionate: "+fmt(snap.durationOpenings)+".","Media cumulativa stimata: "+Math.floor(mean/60)+" min "+mean%60+" s per apertura campionata.","Non sono persone uniche: nessun identificativo e nessuna durata per singola persona. Invii persi o schede sospese possono sottostimare i dati.");}else lines.push("","## Durata di consultazione (privata)","","Nessun campione disponibile: non stimare la durata.");
 lines.push("","## Altre misurazioni","","[Google Analytics GA4 — utenti consenzienti](https://analytics.google.com/analytics/web/#/p565298299/reports/intelligenthome) · [Tempo reale GA4](https://analytics.google.com/analytics/web/#/p565298299/realtime/overview) · [Cloudflare Web Analytics](https://dash.cloudflare.com/)","","Non sommare GA4 e Firebase: misurano popolazioni e metriche differenti. Non ricavare visitatori unici dai contatori.","");
 return lines.join("\n");
}
async function main(){
 const {initializeApp,cert,deleteApp}=require("firebase-admin/app");
 const {getDatabase}=require("firebase-admin/database");
 const dest=process.argv[2];if(!dest)throw Error("Destinazione mancante");
 const credential=JSON.parse(process.env.EVENT_STATS_FIREBASE_SERVICE_ACCOUNT||"null");
 if(!credential||credential.project_id!=="chesifa-cerignola")throw Error("Credenziale non valida");
 const app=initializeApp({credential:cert(credential),databaseURL:"https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app"});
 try{
  const db=getDatabase(app);
  const [v,h,e,d]=await Promise.all(["statistiche/visualizzazioniTotali","statistiche/visiteTotali","statisticheEventi","statisticheDurata"].map(p=>db.ref(p).get()));
  const ora = new Date();
  const snap=summarize(v.val(),h.val(),e.val(),ora,d.val());
  const dir=path.join(dest,"statistiche"),file=path.join(dir,"storico.json");
  const previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):[];
  const rows=history(previous,snap);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(file,JSON.stringify(rows,null,2)+"\n");
  fs.writeFileSync(path.join(dir,"dashboard.md"),dashboard(rows,snap));
  const snapshotFile = path.join(dir,"tendenze-stato.json");
  const osservata = osservazione(e.val(),ora);
  const stato = fs.existsSync(snapshotFile) ? JSON.parse(fs.readFileSync(snapshotFile,"utf8")) : null;
  const ultima = stato?.ultima || null;
  const stessaGiornata = ultima && dateKey(new Date(ultima.rilevataIl)) === snap.date;
  const precedente = stessaGiornata ? stato.precedente : ultima;
  const tendenze = calcolaTendenze(precedente,osservata);
  fs.writeFileSync(snapshotFile,JSON.stringify({precedente,ultima:osservata},null,2)+"\n");
  fs.writeFileSync(path.join(dir,"tendenze.json"),JSON.stringify(tendenze)+"\n");
 }finally{await deleteApp(app);}
}
module.exports={summarize,history,dashboard,diff};
if(require.main===module)main().catch(()=>{console.error("Rilevazione non completata: nessun valore da stimare.");process.exitCode=1;});
