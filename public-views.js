"use strict";
(function(root){
  // GA4: screenPageViews, 20–24 novembre 2026 (Europe/Rome), hostname e percorso del progetto.
  // 21/11: 351; 22/11: 277; 23/11: 616; 24/11: 123. Storico fisso, non depurabile dagli accessi admin.
  // Firebase parte il 25/11: non importare lo storico nel database e non sommarlo più volte.
  const STORICO_GA4 = 1367;
  function totaleVisualizzazioni(n){return Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(n+STORICO_GA4)?n+STORICO_GA4:null;}
  const HOUR=3600000, DAY=86400000;
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  let italy=null;
  try{italy=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"});}catch(_){}
  function dayKey(t){return italy?italy.format(new Date(t)):null;}
  function shiftDay(day,delta){return new Date(Date.parse(day+"T00:00:00Z")+delta*DAY).toISOString().slice(0,10);}
  function dayStart(day){
    const t=Date.parse(day+"T00:00:00Z");
    for(let i=-4;i<=4;i++)if(dayKey(t+i*HOUR)===day)return t+i*HOUR;
    return NaN;
  }
  // Ancore documentate in GA4 prima del cambio di rilevazione; mai ricostruire
  // giorni non osservati. Totale storico integrato solo una volta.
  const GA_ANCHORS=[["2026-11-21",0],["2026-11-22",351],["2026-11-23",628],["2026-11-24",1244],["2026-11-25",1367]];
  // Rilevazione pubblica verificata il 23/12 alle 22:24 italiane:
  // cumulativo grezzo 979, tracciate 21, baseline 957. Una apertura legacy
  // era già presente prima di questo istante. Non attribuirla ai giorni successivi.
  // Il vincolo vale esclusivamente per il marker originale, mai dopo un reset.
  const VERIFIED_GAP={at:Date.parse("2026-12-23T21:24:03.651Z"),baseline:957,startedAt:1798050589646,floor:1};
  function periods(raw,period,now=Date.now()){
    const current=totaleVisualizzazioni(raw);
    if(current===null||!valid(now)||!italy)return null;
    const history=GA_ANCHORS.map(([d,n])=>({at:dayStart(d),total:n}));
    const supplied=period?.anchors;
    if(Array.isArray(supplied)&&supplied.length<=90){
      for(const row of supplied){
        if(!row||!valid(row.at)||!valid(row.views)||row.at<dayStart("2026-11-25")||row.at>now||totaleVisualizzazioni(row.views)===null)continue;
        history.push({at:row.at,total:totaleVisualizzazioni(row.views)});
      }
    }
    history.push({at:now,total:current});
    history.sort((a,b)=>a.at-b.at);
    // Se il totale cambia/resetta, non dichiarare differenze dalla serie incoerente.
    const monotonic=history.every((a,i)=>i===0||a.total>=history[i-1].total);
    const meta=period?.meta, tracked=period?.tracked??0, hours=period?.hours??{};
    const validShape=hours&&typeof hours==="object"&&!Array.isArray(hours);
    const entries=validShape?Object.entries(hours):[];
    const validHours=validShape&&entries.length<=1600&&entries.every(([h,n])=>/^\d{6,8}$/.test(h)&&valid(n)&&Number(h)*HOUR<=now+HOUR);
    const observed=validHours?entries.reduce((a,[,n])=>a+n,0):null;
    const missing=meta&&valid(meta.baseline)&&valid(meta.startedAt)&&meta.startedAt<=now&&valid(tracked)&&valid(observed)&&observed<=tracked&&raw>=meta.baseline+tracked?raw-meta.baseline-tracked:null;
    function since(day){
      const start=dayStart(day);
      if(!Number.isFinite(start)||start>now)return null;
      let low=null,high=null;
      if(monotonic&&(history.length>GA_ANCHORS.length+1||history.some(a=>a.at===start))){
        for(const a of history){
          if(a.at<=start)high=current-a.total;
          if(a.at>=start&&low===null)low=current-a.total;
        }
      }
      // Per le date interamente coperte, usa i bucket orari verificati dal server.
      // L'eventuale scarto delle versioni legacy produce un intervallo, non un
      // valore inventato. Ogni ora è allineata ai confini del giorno italiano.
      if(missing!==null&&start>=meta.startedAt&&start>=now-64*DAY){
        const measured=entries.reduce((sum,[h,n])=>Number(h)*HOUR>=start&&Number(h)*HOUR<=now?sum+n:sum,0);
        if(valid(measured)&&measured<=raw){
          // Escludi dal margine le aperture legacy certamente precedenti
          // al periodo. I campioni storici danno un limite inferiore usando
          // soltanto bucket completamente successivi all'ora del campione.
          let gapBefore=0;
          if(meta.baseline===VERIFIED_GAP.baseline&&meta.startedAt===VERIFIED_GAP.startedAt&&VERIFIED_GAP.at<start&&VERIFIED_GAP.floor<=missing)gapBefore=VERIFIED_GAP.floor;
          if(monotonic)for(const a of history){
            if(a.at<meta.startedAt||a.at>=start)continue;
            const later=entries.reduce((sum,[h,n])=>Number(h)*HOUR>Math.floor(a.at/HOUR)*HOUR&&Number(h)*HOUR<=now?sum+n:sum,0);
            const upperTracked=tracked-later;
            const floor=a.total-STORICO_GA4-meta.baseline-upperTracked;
            if(valid(upperTracked)&&valid(floor)&&floor<=missing)gapBefore=Math.max(gapBefore,floor);
          }
          const remaining=missing-gapBefore;
          low=low===null?measured:Math.max(low,measured);
          high=high===null?measured+remaining:Math.min(high,measured+remaining);
        }
      }
      if(low===null||high===null||!valid(low)||!valid(high)||low>high)return null;
      return {low,high};
    }
    function between(start,end){
      const a=since(start),b=since(end);if(!a||!b)return null;
      return {low:Math.max(0,a.low-b.high),high:Math.max(0,a.high-b.low)};
    }
    const today=dayKey(now),weekStart=shiftDay(today,-6),monthStart=shiftDay(today,-29);
    const recent=between(shiftDay(today,-7),today),previous=between(shiftDay(today,-14),shiftDay(today,-7));
    let trend=null;
    if(recent&&previous&&previous.low>0){
      const low=(recent.low/previous.high-1)*100,high=(recent.high/previous.low-1)*100;
      if(Number.isFinite(low)&&Number.isFinite(high))trend={low:Math.floor(low),high:Math.ceil(high),exact:recent.low===recent.high&&previous.low===previous.high};
      if(trend?.exact)trend.low=trend.high=Math.round(low);
    }
    return {today,day:since(today),week:since(weekStart),month:since(monthStart),trend};
  }
  function formatPeriod(r,fmt=n=>n.toLocaleString("it-IT")){
    if(!r||!valid(r.low)||!valid(r.high)||r.low>r.high)return {text:"—",title:"Dati non disponibili"};
    if(r.low===r.high)return {text:fmt(r.low),title:fmt(r.low)+" visualizzazioni registrate"};
    return {text:"≥"+fmt(r.low),title:"Almeno "+fmt(r.low)+" visualizzazioni certe; storico incompleto"};
  }
  function creaRegistratorePeriodi(db,increment,permesso,visibile,mostra,clock=Date.now,attendi=ms=>new Promise(r=>setTimeout(r,ms))){
    let meta=null,offset=null,period=null;let readyMeta=false,readyOffset=false;
    let risolvi;const ready=new Promise(r=>{risolvi=r;});
    const check=()=>{if(readyMeta&&readyOffset)risolvi();};
    function render(){mostra?.(period,clock()+(offset??0));}
    db.ref(".info/serverTimeOffset").on("value",s=>{const n=s.val();offset=Number.isFinite(n)?n:null;readyOffset=true;check();render();},()=>{readyOffset=true;check();});
    const rootPath="statistiche/periodiVisualizzazioni";
    // Sui dettagli evento serve solo il marker: nessun download della serie oraria.
    if(mostra){
      const parts={},loaded=new Set();
      function readPart(k,r){
        r.on("value",s=>{
          parts[k]=s.val();loaded.add(k);
          if(k==="meta"){meta=parts.meta;readyMeta=true;check();}
          period=loaded.size===4?{...parts}:null;render();
        },()=>{
          loaded.delete(k);period=null;
          if(k==="meta"){meta=null;readyMeta=true;check();}
          render();
        });
      }
      for(const k of ["meta","tracked","anchors"])readPart(k,db.ref(rootPath+"/"+k));
      readPart("hours",db.ref(rootPath+"/hours").orderByKey().limitToLast(1600));
    }else{
      db.ref(rootPath+"/meta").on("value",s=>{meta=s.val();readyMeta=true;check();},()=>{meta=null;readyMeta=true;check();});
    }
    async function register(){
      let timer;
      await Promise.race([ready,new Promise(r=>{timer=setTimeout(r,2000);})]);clearTimeout(timer);
      if(!permesso()||!visibile())return null;
      if(!meta||!valid(meta.startedAt)||!valid(meta.baseline)||offset===null)return false;
      const hour=()=>String(Math.floor((clock()+offset)/HOUR));
      for(let attempt=0;attempt<3;attempt++){
        const key=hour();
        try{
          await db.ref("statistiche").update({
            visualizzazioniTotali:increment(1),
            "periodiVisualizzazioni/tracked":increment(1),
            ["periodiVisualizzazioni/hours/"+key]:increment(1)
          });
          return true;
        }catch(e){
          // Un diniego atomico non ha incrementato il totale. Ripiega sul
          // contatore preesistente, mai su errori di rete di esito incerto.
          if(!/permission[_ -]?denied/i.test(String(e?.code||e?.message||"")))throw e;
          if(!permesso()||!visibile())return null;
          // Il clock del server o una regola può causare un diniego transitorio.
          // Un diniego è atomico: ritentare è sicuro, nessun incremento doppio.
          if(attempt<2){await attendi(150*(attempt+1));if(!permesso()||!visibile())return null;continue;}
          return false;
        }
      }
      return false;
    }
    return {register,render};
  }
  function creaVisualizzazioni(db,permesso,escluso,visibile,mostra,avvisa,registratore){
  const ref=db.ref("statistiche/visualizzazioniTotali"),conn=db.ref(".info/connected");
  let connesso=false,contata=false,inCorso=false,ultimo=null;
  const render=()=>mostra(connesso?ultimo:null);
  async function aggiorna(){
    if(!connesso||inCorso)return;
    // L'esclusione vale per le nuove aperture. Nessuno storno dal browser.
    if(contata||escluso()||!permesso()||!visibile())return;
    inCorso=true;
    try{
      if(registratore){
        const registrata=await registratore();
        if(registrata===true){contata=true;return;}
        if(registrata===null||escluso()||!permesso()||!visibile())return;
      }
      const r=await ref.transaction(n=>{
        if(n===null)return 1;
        if(!Number.isSafeInteger(n)||n<0||totaleVisualizzazioni(n+1)===null)return;
        return n+1;
      },undefined,false);
      if(!r.committed)throw Error("Scrittura non confermata");
      contata=true;
    }catch(e){avvisa(e);}
    finally{inCorso=false;}
  }
  ref.on("value",s=>{const n=s.val();ultimo=n===null?0:Number.isSafeInteger(n)&&n>=0?n:null;render();},e=>{ultimo=null;render();avvisa(e);});
  conn.on("value",s=>{connesso=s.val()===true;render();if(connesso)void aggiorna();},e=>{connesso=false;render();avvisa(e);});
  return {aggiorna};
}
  if(typeof module==="object"&&module.exports){module.exports=creaVisualizzazioni;module.exports.totaleVisualizzazioni=totaleVisualizzazioni;module.exports.periods=periods;module.exports.formatPeriod=formatPeriod;module.exports.dayStart=dayStart;module.exports.creaRegistratorePeriodi=creaRegistratorePeriodi;return;}
  if(root.CsfPublicViews)return;
  const pubblico=location.hostname==="chesifacerignola.it" ||
    (location.hostname==="francescocompierchio.github.io"&&location.pathname.startsWith("/che-si-fa-cerignola/"));
  if(!pubblico)return;
  const pill=document.getElementById("views-pill");
  const permesso=()=>!!root.CsfMetrics?.aggregateAllowed();
  const escluso=()=>{try{const q=new URLSearchParams(location.search);return localStorage.getItem("csf_escludi_visite")==="1"||!!localStorage.getItem("csf_admin_pin")||q.get("admin")==="1"||q.get("escludi")==="1";}catch(_){return true;}};
  const visibile=()=>!document.hidden;
  const fascia=document.getElementById("views-periods");
  let rawLive=null,series=null,serverClockOffset=0;
  const fmt=n=>n.toLocaleString("it-IT");
  function drawPeriods(){
    if(!fascia)return;
    let result=null;
    try{result=periods(rawLive,series,Date.now()+serverClockOffset);}catch(_){}
    fascia.hidden=!result;
    if(!result)return;
    const cell=(id,r)=>{
      const el=document.getElementById(id);
      const value=formatPeriod(r,fmt);
      el.textContent=value.text;el.title=value.title;el.setAttribute("aria-label",value.title);
    };
    cell("views-today",result.day);cell("views-seven",result.week);cell("views-thirty",result.month);
    const t=result.trend,sign=n=>(n>0?"+":"")+fmt(n)+"%";
    document.getElementById("views-trend").textContent=t?.exact?sign(t.low):"—";
  }
  const mostra=n=>{
    if(!pill)return;rawLive=n;const totale=totaleVisualizzazioni(n);
    if(totale===null){pill.style.display="none";drawPeriods();return;}
    document.getElementById("total-views-count").textContent=fmt(totale);
    pill.style.display="inline-flex";drawPeriods();
  };
  const avvisa=e=>console.warn("Visualizzazioni Firebase:",e?.message||e);
  let api=null,avvio=null;
  function carica(src){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.onload=resolve;s.onerror=()=>reject(Error("SDK Firebase non disponibile"));document.head.appendChild(s);});}
  async function avvia(){
    if(api||(!pill&&(!permesso()||escluso()||!visibile())))return;
    if(avvio)return avvio;
    avvio=(async()=>{
      try{
        if(!root.firebase)await carica("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
        if(!root.firebase.database)await carica("https://www.gstatic.com/firebasejs/10.14.1/firebase-database-compat.js");
        if(!root.firebase.apps.length)root.firebase.initializeApp({"apiKey":"AIzaSyB9XXi9bFa6qSFVcQHFc8KgULhK0fxrGfY","authDomain":"chesifa-cerignola.firebaseapp.com","databaseURL":"https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app","projectId":"chesifa-cerignola","storageBucket":"chesifa-cerignola.firebasestorage.app","messagingSenderId":"953544345505","appId":"1:953544345505:web:4ec5aa4d1468975d1e2de0"});
        if(!pill&&(!permesso()||escluso()||!visibile()))return;
        const db=root.firebase.database();
        let recorder=null;
        try{
          recorder=creaRegistratorePeriodi(db,root.firebase.database.ServerValue.increment,()=>permesso()&&!escluso(),visibile,fascia?(data,now)=>{
            series=data;serverClockOffset=now-Date.now();drawPeriods();
          }:null);
        }catch(e){avvisa(e);}
        api=creaVisualizzazioni(db,permesso,escluso,visibile,mostra,avvisa,recorder?.register);
      }catch(e){avvisa(e);}
      finally{avvio=null;}
    })();
    return avvio;
  }
  function aggiorna(){if(api)void api.aggiorna();else void avvia();}
  root.CsfPublicViews={aggiorna};
  document.addEventListener("visibilitychange",aggiorna);
  root.addEventListener("online",aggiorna);
  root.addEventListener("storage",aggiorna);
  root.setInterval(()=>{if(visibile()){aggiorna();drawPeriods();}},60000);
  aggiorna();
})(typeof window==="undefined"?null:window);
