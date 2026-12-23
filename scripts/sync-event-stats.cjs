"use strict";
const fs=require("node:fs");
const {csfEventStatsKey}=require("../metrics.js");
const {initializeApp,cert,deleteApp}=require("firebase-admin/app");
const {getDatabase}=require("firebase-admin/database");
const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const wanted=JSON.parse(fs.readFileSync("event-stats.rules.json","utf8")).rules.statisticheEventi;
const canon=x=>x&&typeof x==="object"?Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const same=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
(async()=>{
 const credential=JSON.parse(process.env.EVENT_STATS_FIREBASE_SERVICE_ACCOUNT||"null");
 if(!credential||credential.project_id!=="chesifa-cerignola")throw Error("Credenziale del progetto eventi non configurata o progetto errato");
 const app=initializeApp({credential:cert(credential),databaseURL:"https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app"});
 try{
  const db=getDatabase(app),existing=await db.getRulesJSON();
  if(!existing?.rules||![undefined,false,"false"].includes(existing.rules[".write"]))throw Error("Regole superiori da verificare: nessuna modifica automatica");
  const actual=existing.rules.statisticheEventi;
  if(!same(actual,wanted)){
   const legacy=JSON.parse(JSON.stringify(wanted));
   delete legacy.$id.posterEnabled;
   legacy.$id.$metric['.write']="$id.matches(/^[a-z0-9-]{1,180}$/) && ($metric == 'open' || $metric == 'share') && root.child('statisticheEventi').child($id).child('enabled').val() == true && newData.exists() && newData.hasChildren(['count','at']) && newData.child('count').isNumber() && newData.child('count').val() <= 1000000000 && newData.child('count').val() == (data.exists() ? data.child('count').val() + 1 : 1) && newData.child('at').val() == now && (!data.exists() || data.child('at').val() <= now - 2000)";
   if((actual!==undefined&&!same(actual,legacy))||process.env.EVENT_STATS_ACTIVATE!=="true")throw Error("Regole statistiche non attive o differenti: nessuna modifica");
   await db.setRules(JSON.stringify({ ...existing,rules:{...existing.rules,statisticheEventi:wanted}}));
   const confirmed=await db.getRulesJSON();
   if(!same(confirmed?.rules?.statisticheEventi,wanted))throw Error("Regole non confermate");
  }
  // Solo nuovo nodo dedicato; nessun ampliamento dei permessi esistenti.
  const durationWanted=JSON.parse(fs.readFileSync("duration-stats.rules.json","utf8")).rules.statisticheDurata;
  const currentRules=await db.getRulesJSON();
  if(![undefined,false,"false"].includes(currentRules.rules[".read"])||![undefined,false,"false"].includes(currentRules.rules[".write"]))throw Error("Durata: permessi superiori non compatibili con lettura privata");
  if(currentRules.rules.statisticheDurata===undefined){
    await db.setRules(JSON.stringify({...currentRules,rules:{...currentRules.rules,statisticheDurata:durationWanted}}));
  }
  const confirmedDuration=await db.getRulesJSON();
  if(!same(confirmedDuration?.rules?.statisticheDurata,durationWanted))throw Error("Durata: regole non confermate");
  console.log("Regole durata privata verificate.");
  // Nuovo figlio isolato: nessuna modifica alle regole dei contatori esistenti.
  // Se un amministratore ha configurato qualcosa di diverso, conserva tutto.
  try{
    const periodWanted=JSON.parse(fs.readFileSync("views-periods.rules.json","utf8")).rules.periodiVisualizzazioni;
    const totalWanted=JSON.parse(fs.readFileSync("docs/visibilita-contatori.fragment.json","utf8")).statistiche.visualizzazioniTotali;
    const rulesNow=await db.getRulesJSON(),stats=rulesNow?.rules?.statistiche;
    if(!stats||!same(stats.visualizzazioniTotali,totalWanted)||![undefined,false,"false"].includes(stats[".read"])||![undefined,false,"false"].includes(stats[".write"])||![undefined,false,"false"].includes(rulesNow.rules[".read"])||![undefined,false,"false"].includes(rulesNow.rules[".write"]))throw Error("Perimetro contatori inatteso");
    if(stats.periodiVisualizzazioni!==undefined&&!same(stats.periodiVisualizzazioni,periodWanted))throw Error("Regole periodo differenti");
    const marker=db.ref("statistiche/periodiVisualizzazioni/meta");
    const meta=(await marker.get()).val();
    if(meta===null){
      const base=(await db.ref("statistiche/visualizzazioniTotali").get()).val();
      if(!Number.isSafeInteger(base)||base<0)throw Error("Contatore cumulativo non valido");
      // Non ricostruire il passato: il disallineamento prima dell'attivazione
      // è conservativamente incluso nello scarto dei client precedenti.
      const res=await marker.transaction(old=>old===null?{baseline:base,startedAt:Date.now()}:undefined);
      if(!res.committed)throw Error("Marker non inizializzato");
    }else if(!Number.isSafeInteger(meta.baseline)||meta.baseline<0||!Number.isSafeInteger(meta.startedAt)||meta.startedAt<=0)throw Error("Marker non valido");
    if(stats.periodiVisualizzazioni===undefined){
      const fresh=await db.getRulesJSON();
      if(!same(fresh,rulesNow))throw Error("Regole concorrenti: attendere il prossimo ciclo");
      await db.setRules(JSON.stringify({...fresh,rules:{...fresh.rules,statistiche:{...fresh.rules.statistiche,periodiVisualizzazioni:periodWanted}}}));
    }
    const verified=await db.getRulesJSON();
    if(!same(verified?.rules?.statistiche?.periodiVisualizzazioni,periodWanted)||!same(verified.rules.statistiche.visualizzazioniTotali,totalWanted))throw Error("Regole periodo non confermate");
    console.log("Rilevazione oraria pubblica verificata, contatore storico preservato.");
  }catch(e){console.warn("Rilevazione periodo non attivata; conservato il contatore precedente:",String(e.message).slice(0,100));}
  const automatic=JSON.parse(fs.readFileSync("eventi.json","utf8"));
  const match=fs.readFileSync("index.html","utf8").match(/const eventiEditoriali = (\[[\s\S]*?\]);/);
  if(!Array.isArray(automatic)||!match)throw Error("Archivio non valido");
  const manual=(await db.ref("eventiManuali").get()).val()||{};
  const events=[...automatic,...JSON.parse(match[1]),...Object.values(manual)].filter(e=>e&&typeof e.dataInizio==="string"&&String(e.dataFine||e.dataInizio)>=today);
  // Solo SHA-256 e flag numerici. Non copiare il registro privato in output o log.
  const mod=require("../event-moderation.js"),privato=db.ref("moderazioneEventi"),pubblico=db.ref("visibilitaEventi");
  const agenda=JSON.parse(fs.readFileSync("eventi/agenda.json","utf8"));
  let verificato=false;
  for(let tentativo=0;tentativo<3;tentativo++){
    const prima=(await pubblico.get()).val();
    const raw=(await privato.get()).val()??{};
    const records=mod.elenco(raw);
    if(Array.isArray(raw)||typeof raw!=="object"||records.length!==Object.keys(raw).length)throw Error("Registro privato non valido");
    const vetrina=await mod.proietta(records,[...events,...agenda]);
    if(!same(prima,vetrina)){
      const result=await pubblico.transaction(current=>current===null||same(current,prima)?vetrina:undefined,undefined,false);
      if(!result.committed)continue;
    }
    if(!same((await privato.get()).val()??{},raw))continue;
    if(!same((await pubblico.get()).val(),vetrina))continue;
    verificato=true;
    console.log("Indice pubblico verificato. Impronte:",Object.keys(vetrina).length-1);
    break;
  }
  if(!verificato)throw Error("Indice non confermato dopo modifiche concorrenti");
  const active=new Set(events.map(csfEventStatsKey).filter(Boolean));
  const posters=new Set(events.filter(e=>{try{return ["http:","https:"].includes(new URL(e.locandinaUrl).protocol)||(typeof e.locandinaUrl==="string"&&e.locandinaUrl.length<=240000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(e.locandinaUrl));}catch(_){return false;}}).map(csfEventStatsKey).filter(Boolean));
  if(!active.size)throw Error("Archivio vuoto: nessuna disattivazione");
  const r=db.ref("statisticheEventi"),previous=(await r.get()).val()||{},updates={};
  for(const id of active){if(previous[id]?.enabled!==true)updates[id+"/enabled"]=true;if(posters.has(id)&&previous[id]?.posterEnabled!==true)updates[id+"/posterEnabled"]=true;else if(!posters.has(id)&&previous[id]?.posterEnabled===true)updates[id+"/posterEnabled"]=false;}
  for(const [id,value] of Object.entries(previous))if(value?.enabled===true&&!active.has(id))updates[id+"/enabled"]=false;
  if(Object.keys(updates).length)await r.update(updates);
  console.log("Eventi abilitati: "+active.size+"; modifiche registro: "+Object.keys(updates).length);
 }finally{await deleteApp(app);}
})().catch(e=>{console.error("Sincronizzazione non completata: "+String(e.message).slice(0,200));process.exitCode=1;});
