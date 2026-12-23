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
// Finestre basate su snapshot reali: mai inventare giorni mancanti o utenti unici.
function intervalSummary(rows,snap,days){
 const end=Date.parse(snap.capturedAt), target=end-days*86400000;
 if(!Number.isFinite(end))return null;
 const candidates=rows.filter(r=>Number.isFinite(Date.parse(r.capturedAt))&&Date.parse(r.capturedAt)<end&&Math.abs(Date.parse(r.capturedAt)-target)<=43200000)
   .sort((a,b)=>Math.abs(Date.parse(a.capturedAt)-target)-Math.abs(Date.parse(b.capturedAt)-target));
 const start=candidates[0];if(!start)return null;
 const startMs=Date.parse(start.capturedAt);
 const samples=[start,...rows.filter(r=>Date.parse(r.capturedAt)>startMs&&Date.parse(r.capturedAt)<end).sort((a,b)=>Date.parse(a.capturedAt)-Date.parse(b.capturedAt)),snap];
 const keys=["views","visits",...METRICS,"durationSeconds","durationOpenings"];
 const values=Object.fromEntries(keys.map(k=>[k,samples.slice(1).every((r,i)=>diff(r,samples[i],k)!==null)?diff(snap,start,k):null]));
 return {from:start.capturedAt,to:snap.capturedAt,hours:Math.round((end-startMs)/3600000),values,samples:samples.length};
}
function measurementSection(rows,snap){
 const lines=["","## Misurazione e confronto nel tempo","","Finestre di circa 24 ore, 7 e 30 giorni: occorre uno snapshot iniziale entro 12 ore dal limite. Le durate effettive sono indicate; nessuna estrapolazione. Reset o cali osservati rendono il relativo delta non disponibile.","","| Finestra | Ore effettive | Visualizzazioni | Aperture home | Dettagli | Clic Condividi | Locandine | Secondi in primo piano | Aperture campionate |","|---|---:|---:|---:|---:|---:|---:|---:|---:|"];
 for(const days of [1,7,30]){
  const w=intervalSummary(rows,snap,days);
  lines.push("| "+(days===1?"24 ore":days+" giorni")+" | "+(w?[w.hours,...["views","visits",...METRICS,"durationSeconds","durationOpenings"].map(k=>w.values[k])].map(fmt).join(" | "):Array(8).fill("n.d.").join(" | "))+" |");
 }
 lines.push("","Le aperture home e le visualizzazioni hanno periodi di avvio diversi. I contatori di schede possono diminuire per rimozione di eventi: non sono un funnel di utenti. Le aperture campionate e il tempo in primo piano non definiscono sessioni o persone uniche; non dividere i delta della durata per i nuovi ingressi perché possono includere aperture già iniziate.","","### Qualità della misurazione","","- Installazioni, utenti unici e utenti di ritorno: non misurabili con questi contatori. Consultare solo gli aggregati GA4 con campione sufficiente.","- Nessun dato di identificazione aggiuntivo; nessuna modifica alle richieste di raccolta, ai consensi o ai permessi.");
 return lines;
}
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
 lines.push(...measurementSection(rows,snap));
 lines.push("","## Altre misurazioni","","[Google Analytics GA4 — utenti consenzienti](https://analytics.google.com/analytics/web/#/p565298299/reports/intelligenthome) · [Tempo reale GA4](https://analytics.google.com/analytics/web/#/p565298299/realtime/overview) · [Cloudflare Web Analytics](https://dash.cloudflare.com/)","","Non sommare GA4 e Firebase: misurano popolazioni e metriche differenti. Non ricavare visitatori unici dai contatori.","");
 return lines.join("\n");
}
// Solo istanti e totali pubblici già osservati: niente durata, eventi, ID o
// altre statistiche private. Il client mostra intervalli quando i campioni
// non coincidono con l'inizio di un giorno.
function publicViewAnchors(rows){
 if(!Array.isArray(rows))throw Error("Storico non disponibile");
 const values=rows.slice(-75).map(row=>{
   const at=Date.parse(row.capturedAt);
   if(!Number.isSafeInteger(at)||at<0||!valid(row.views))throw Error("Campione non valido");
   return {at,views:row.views};
 });
 if(values.some((r,i)=>i>0&&(r.at<=values[i-1].at||r.views<values[i-1].views)))throw Error("Serie pubblica incoerente");
 return values;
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
  // Esponi esclusivamente la proiezione autorizzata del contatore già pubblico.
  // Il report privato resta disponibile anche se il nuovo nodo non è pronto.
  try{
    const api=db.ref("statistiche/periodiVisualizzazioni");
    const cfg=await db.getRulesJSON();
    const actual=cfg?.rules?.statistiche?.periodiVisualizzazioni;
    const expected=JSON.parse(fs.readFileSync("views-periods.rules.json","utf8")).rules.periodiVisualizzazioni;
    const canon=x=>x&&typeof x==="object"?Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
    if(actual!==undefined&&JSON.stringify(canon(actual))!==JSON.stringify(canon(expected)))throw Error("Nodo periodo non riconosciuto");
    const anchors=publicViewAnchors(rows);
    await api.child("anchors").set(anchors);
    // Finestra pubblica oraria di 65 giorni; gli aggregati giornalieri restano
    // nello storico privato. Non toccare il cumulativo o gli altri nodi.
    if(actual!==undefined){
      const cutoff=String(Math.floor(ora.getTime()/3600000)-65*24);
      const old=(await api.child("hours").orderByKey().endAt(cutoff).limitToFirst(1600).get()).val()||{};
      const prune=Object.fromEntries(Object.keys(old).filter(k=>/^\d{6,8}$/.test(k)&&Number(k)<=Number(cutoff)).map(k=>[k,null]));
      if(Object.keys(prune).length)await api.child("hours").update(prune);
    }
    console.log("Proiezione pubblica: soli campioni del contatore visualizzazioni.");
  }catch(e){console.warn("Proiezione pubblica non aggiornata:",String(e.message).slice(0,100));}
 }finally{await deleteApp(app);}
}
module.exports={summarize,history,dashboard,diff,intervalSummary,publicViewAnchors};
if(require.main===module)main().catch(()=>{console.error("Rilevazione non completata: nessun valore da stimare.");process.exitCode=1;});
