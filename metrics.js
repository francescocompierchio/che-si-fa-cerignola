"use strict";
// Conteggi aggregati, senza identificativi statistici persistenti.
function csfEventStatsKey(ev){
  const slug=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  if(!ev||ev.tipoContenuto==="esperienza"||!/^\d{4}-\d{2}-\d{2}$/.test(String(ev.dataInizio||"")))return null;
  const city=slug(ev.citta).slice(0,45),title=slug(ev.titolo).slice(0,115);
  return city&&title?[city,ev.dataInizio,title].join("-"):null;
}
function csfEventStatsData(value){
  if(!value||typeof value.enabled!=="boolean")return null;
  const metric=k=>{if(value[k]==null)return 0;const n=value[k].count;return Number.isSafeInteger(n)&&n>=0&&n<=1000000000?n:null;};
  const open=metric("open"),share=metric("share");
  if(open===null||share===null)return null;
  const result={enabled:value.enabled,open,share};
  if(value.posterEnabled===true||value.poster!=null){const poster=metric("poster");if(poster!==null){result.poster=poster;result.posterEnabled=value.posterEnabled===true;}}
  return result;
}
function csfEventStatsClient({request,allowed,visible,now=Date.now,notify=()=>{}}){
  const cache=new Map(),pending=new Map(),cooldown=new Map();let denied=false;
  async function read(id,force=false){
    if(!id||denied)return null;
    const entry=cache.get(id);if(!force&&entry&&now()-entry.time<60000)return entry.data;
    if(pending.has(id))return pending.get(id);
    const promise=(async()=>{try{
      const res=await request(id+".json",{cache:"no-store"});
      if(res.status===401||res.status===403){denied=true;return null;}
      if(!res.ok)return null;
      const data=csfEventStatsData(await res.json());cache.set(id,{time:now(),data});notify(id,data);return data;
    }catch(_){return null;}finally{pending.delete(id);}})();
    pending.set(id,promise);return promise;
  }
  async function record(ev,action){
    const id=csfEventStatsKey(ev),metric=action==="csf_event_open"?"open":action==="csf_event_share"?"share":action==="csf_poster_view"?"poster":null;
    if(!id||!metric||!allowed()||!visible()||denied)return false;
    const key=id+"/"+metric,t=now(),previous=cooldown.get(key);
    if(previous!==undefined&&t-previous<60000)return false;
    cooldown.set(key,t);
    const stats=await read(id);if(!stats?.enabled||(metric==="poster"&&!stats.posterEnabled)||!allowed()||!visible())return false;
    try{
      const res=await request(key+".json",{method:"PUT",headers:{"Content-Type":"application/json"},keepalive:true,body:JSON.stringify({count:{".sv":{increment:1}},at:{".sv":"timestamp"}})});
      if(!res.ok)return false;await read(id,true);return true;
    }catch(_){return false;}
  }
  return {read,record};
}
// Somma di secondi visibili, senza identificativi di sessione salvati.
function csfVisibleDuration({clock,allowed,visible,write}){
 let since=null,first=true,buffer=0;
 function step(nextVisible=visible()){
  const t=clock();
  if(!allowed()){since=null;buffer=0;return;}
  if(since!==null){buffer+=Math.min(60000,Math.max(0,t-since));}
  since=nextVisible?t:null;
  const seconds=Math.min(60,Math.floor(buffer/1000));
  if(seconds<1)return;
  buffer-=seconds*1000;const openings=first?1:0;first=false;
  // Invio al massimo una volta: nessun retry ambiguo, nessun identificativo.
  try{Promise.resolve(write(seconds,openings)).catch(()=>{});}catch{}
 }
 return {step};
}
if(typeof module==="object"&&module.exports){module.exports={csfEventStatsKey,csfEventStatsData,csfEventStatsClient,csfVisibleDuration};}else (function(){
 const id="G-M2QBFBHQXQ",key="csf_statistiche_consent_v1";
 const basePath = location.hostname==="chesifacerignola.it" ? "/" :
   location.hostname==="francescocompierchio.github.io"&&location.pathname.startsWith("/che-si-fa-cerignola/") ? "/che-si-fa-cerignola/" : "";
 const sitePage = basePath ? location.pathname.slice(basePath.length) : null;
 let choice="";try{const saved=localStorage.getItem(key);choice=saved==="yes"||saved==="no"?saved:"";}catch(_){}
 window["ga-disable-"+id]=true;
 function excluded(){try{const q=new URLSearchParams(location.search);return localStorage.getItem("csf_escludi_visite")==="1"||!!localStorage.getItem("csf_admin_pin")||q.get("admin")==="1"||q.get("escludi")==="1";}catch(_){return true;}}
 function allowed(){return choice==="yes"&&!excluded();}
 function aggregateAllowed(){return choice!=="no"&&!excluded();}
 function startAggregate(){
   // Statistiche aggregate senza cookie; non ignorare un precedente rifiuto.
   if(!aggregateAllowed()||window.__csfCfStarted)return;
   if(!basePath)return;
   const beacon=document.createElement("script");
   beacon.type="module";
   beacon.src="https://static.cloudflareinsights.com/beacon.min.js";
   beacon.setAttribute("data-cf-beacon",JSON.stringify({token:"aa1cf00a038d48b19e84d0e26eed967b"}));
   window.__csfCfStarted=true;
   document.body.appendChild(beacon);
 }
 let gaConfigured=false,gaLoading=false,gaLoaded=false;
 function start(){
   // Il dominio pubblico è l'unico ambiente in cui trasmettere dati reali.
   if(!basePath||!allowed()||gaLoading||gaLoaded)return;
   window["ga-disable-"+id]=false;
   if(!gaConfigured){
     window.dataLayer=window.dataLayer||[];
     window.gtag=function(){window.dataLayer.push(arguments);};
     window.gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
     window.gtag("js",new Date());
     window.gtag("config",id,{allow_google_signals:false,allow_ad_personalization_signals:false});
     gaConfigured=true;window.__csfGaStarted=true;
   }
   gaLoading=true;
   const script=document.createElement("script");
   script.async=true;script.src="https://www.googletagmanager.com/gtag/js?id="+id;
   script.onload=()=>{gaLoading=false;gaLoaded=true;};
   script.onerror=()=>{gaLoading=false;script.remove();};
   document.head.appendChild(script);
 }
 // Ritenta dopo un ritorno della connessione, senza duplicare la configurazione.
 window.addEventListener?.("online",start);
 const actions=new Set(["csf_event_open","csf_event_share","csf_event_map","csf_event_source","csf_event_save","csf_event_calendar"]);
 const appActions=new Set(["csf_app_share","csf_weekend_reminder","csf_report_open","csf_report_sent","csf_filter_used","csf_search_used","csf_install_guide","csf_install_prompt","csf_install_accepted","csf_pwa_installed","csf_standalone_open","csf_apk_download","csf_weekend_share","csf_install_link","csf_calendar_subscribe","csf_install_entry"]);
 // Interruttore prudenziale: attivare soltanto dopo collaudo del Firebase reale.
 const EVENT_STATS_ENABLED=true;
 const liveStats=EVENT_STATS_ENABLED&&!!basePath;
 const statsBase="https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app/statisticheEventi/";
 function statsRender(node,data){
   if(!data){node.style.display="none";return;}
   const views=data.poster!==undefined?"▧ "+data.poster.toLocaleString("it-IT")+" viste locandina · ":"";
   node.textContent=views+"👁 "+data.open.toLocaleString("it-IT")+" aperture · ↗ "+data.share.toLocaleString("it-IT")+" condivisioni avviate";
   node.style.display="block";
 }
 function statsNotify(id,data){document.querySelectorAll("[data-csf-event-stats]").forEach(node=>{if(node.dataset.csfEventStats===id)statsRender(node,data);});}
 const statsClient=csfEventStatsClient({request:(path,opts)=>fetch(statsBase+path,opts),allowed:aggregateAllowed,visible:()=>!document.hidden,notify:statsNotify});
 const statsNodes=new WeakMap();
 const statsObserver=liveStats&&typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting){statsObserver.unobserve(entry.target);const node=statsNodes.get(entry.target);statsNodes.delete(entry.target);if(node)void statsClient.read(node.dataset.csfEventStats).then(data=>statsRender(node,data));}}
 },{rootMargin:"160px"}):null;
 function attachStats(ev,parent,anchor=parent){
   if(!liveStats||!parent)return;
   const id=csfEventStatsKey(ev);if(!id)return;
   const node=document.createElement("small");node.dataset.csfEventStats=id;
   node.style.cssText="display:none;font-size:.73rem;line-height:1.35;opacity:.82;margin-top:4px;font-weight:500;overflow-wrap:anywhere";
   node.title="Interazioni rilevate da Che Si Fa Cerignola, non persone uniche né invii confermati. Viste locandina: immagine caricata e almeno metà visibile per un secondo. I limiti anti-abuso possono ridurre il totale.";
   parent.appendChild(node);
   if(statsObserver){statsNodes.set(anchor,node);statsObserver.observe(anchor);}
   else void statsClient.read(id).then(data=>statsRender(node,data));
 }
 // Una vista richiede una locandina caricata, almeno metà nel viewport per 1 secondo.
 const posterEntries=new Map();
 function stopPosterTimer(entry){if(entry.timer!==null){clearTimeout(entry.timer);entry.timer=null;}}
 function retirePoster(img,entry){stopPosterTimer(entry);posterObserver?.unobserve(img);img.removeEventListener("load",entry.load);img.removeEventListener("error",entry.error);posterEntries.delete(img);}
 function evaluatePoster(img,entry){
   if(!img.isConnected){retirePoster(img,entry);return;}
   if(!entry.inView||!img.complete||img.naturalWidth<=0||document.hidden||!aggregateAllowed()){stopPosterTimer(entry);return;}
   if(entry.timer!==null)return;
   entry.timer=setTimeout(()=>{
     entry.timer=null;
     if(!img.isConnected){retirePoster(img,entry);return;}
     if(!entry.inView||document.hidden||!aggregateAllowed()||!img.complete||img.naturalWidth<=0)return;
     retirePoster(img,entry);
     void statsClient.record(entry.ev,"csf_poster_view");
   },1000);
 }
 const posterObserver=liveStats&&typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
   for(const item of entries){const entry=posterEntries.get(item.target);if(!entry)continue;entry.inView=item.isIntersecting&&item.intersectionRatio>=.5;evaluatePoster(item.target,entry);}
 },{threshold:[0,.5]}):null;
 function observePoster(ev,img){
   if(!posterObserver||!img||!csfEventStatsKey(ev)||posterEntries.has(img))return;
   for(const [el,entry] of posterEntries)if(!el.isConnected)retirePoster(el,entry);
   const entry={ev,inView:false,timer:null,load:()=>evaluatePoster(img,entry),error:()=>stopPosterTimer(entry)};
   posterEntries.set(img,entry);
   img.addEventListener("load",entry.load);img.addEventListener("error",entry.error);
   posterObserver.observe(img);
 }
 if(liveStats)document.addEventListener("visibilitychange",()=>{
   for(const [img,entry] of posterEntries){if(document.hidden)stopPosterTimer(entry);else evaluatePoster(img,entry);}
 });
 window.CsfMetrics={
   attachStats, observePoster,
   readPublicStats(ev){return liveStats?statsClient.read(csfEventStatsKey(ev)):Promise.resolve(null);},
   allowed, aggregateAllowed,
   action(name){if(allowed()&&window.__csfGaStarted&&typeof window.gtag==="function"&&appActions.has(name))window.gtag("event",name,{});},
   record(action,ev){if(liveStats)void statsClient.record(ev,action);if(!allowed()||!window.__csfGaStarted||typeof window.gtag!=="function"||!actions.has(action)||!ev?.titolo)return;window.gtag("event",action,{csf_event_id:[ev.titolo,ev.citta,ev.dataInizio].join("|").slice(0,100),csf_category:String(ev.categoria||"").slice(0,100)});}
 };
 function decide(v){
   try{localStorage.setItem(key,v);}catch(_){return;}
   choice=v;
   if(v==="no"){window["ga-disable-"+id]=true;try{document.cookie.split(";").map(c=>c.split("=")[0].trim()).filter(n=>/^_ga(?:_|$)/.test(n)).forEach(n=>{document.cookie=n+"=; Max-Age=0; Path=/; SameSite=Lax";document.cookie=n+"=; Max-Age=0; Path=/; Domain="+location.hostname+"; SameSite=Lax";});}catch(_){}}
   location.reload();
 }
 document.addEventListener("DOMContentLoaded",()=>{
   const eventPage=document.getElementById("csf-event-page");
   if(eventPage?.dataset?.title){const ev={titolo:eventPage.dataset.title,citta:eventPage.dataset.city,dataInizio:eventPage.dataset.date};const target=eventPage.querySelector("img")||eventPage.querySelector("h1");if(target){const holder=document.createElement("div");target.after(holder);attachStats(ev,holder,eventPage);if(target.tagName==="IMG")observePoster(ev,target);}}
   const banner=document.getElementById("csf-consent");
   // Avvia indipendentemente dal pannello: una pagina senza widget non interrompe
   // una scelta già espressa. Non inviare dati GA4 se il consenso è assente.
   startAggregate();
   start();
   // Misurazione privata della pagina in primo piano: nessun timer mostrato.
   if(sitePage===""||sitePage==="index.html"){
     const duration=csfVisibleDuration({clock:()=>performance.now(),allowed:aggregateAllowed,visible:()=>!document.hidden,write:(seconds,openings)=>fetch("https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app/statisticheDurata.json",{method:"PATCH",headers:{"Content-Type":"application/json"},keepalive:true,body:JSON.stringify({seconds:{".sv":{increment:seconds}},openings:{".sv":{increment:openings}}})})});
     duration.step();
     setInterval(()=>duration.step(),30000);
     document.addEventListener("visibilitychange",()=>duration.step());
     window.addEventListener("pagehide",()=>duration.step(false));
     window.addEventListener("pageshow",()=>duration.step());
   }
   if(sitePage!==null&&/^(?:index\.html|eventi\/.*)?$/.test(sitePage)){
     const views=document.createElement("script");views.src=basePath+"public-views.js?v=32";views.async=true;document.body.appendChild(views);
   }
   if(!banner)return;
   // Invito non modale, soltanto su pagine pubbliche e senza una scelta precedente.
   // GA4 resta disattivato finché non viene premuto il pulsante di consenso.
   const publicPage=sitePage!==null&&/^(?:index\.html|eventi\/.*)?$/.test(sitePage);
   const invite=publicPage&&!choice&&!excluded();
   banner.hidden=!invite;
   // Solo presentazione: nessun overlay, pulsanti equivalenti e link informativa.
   // Sulla home lascia sempre il campo ricerca prima dell'invito.
   if(invite){
     const main=document.querySelector("main");
     if(main&&!main.contains(banner)){
       const search=main.querySelector(".csf-search-wrap");
       if(search)search.after(banner);else main.prepend(banner);
     }
   }
   Object.assign(banner.style,{margin:"6px 0 10px",padding:"8px 10px",border:"1px solid var(--border, #dde3ec)",borderRadius:"10px",boxShadow:"none",background:"var(--card, #fff)",color:"var(--text, #161b26)",fontSize:".78rem",lineHeight:"1.4"});
   const info=banner.querySelector("p");
   if(info){
     info.textContent="Cookie facoltativi Google Analytics per misurare visite e ritorni. Senza consenso, solo statistiche aggregate.";
     Object.assign(info.style,{margin:"0 0 6px",fontSize:"inherit",lineHeight:"inherit",color:"inherit"});
   }
   const yes=document.getElementById("csf-consent-yes"),no=document.getElementById("csf-consent-no");
   yes.textContent="Accetta statistiche";
   no.textContent="Rifiuta tutto";
   for(const button of [yes,no])Object.assign(button.style,{background:"var(--bg, #f3f5f9)",color:"var(--text, #161b26)",border:"1px solid var(--border, #dde3ec)",borderRadius:"7px",fontSize:".78rem",fontWeight:"600",padding:"6px 10px",minHeight:"36px",minWidth:"0",flex:"1 1 0",whiteSpace:"normal",margin:"0"});
   const actions=banner.querySelector(".footer-actions");
   if(actions)Object.assign(actions.style,{display:"flex",gap:"6px",margin:"0",alignItems:"stretch"});
   const privacy=banner.querySelector("a");
   if(privacy)Object.assign(privacy.style,{display:"inline-block",fontSize:".72rem",marginTop:"3px",color:"inherit",textDecoration:"underline"});
   document.getElementById("csf-consent-yes").addEventListener("click",()=>decide("yes"));
   document.getElementById("csf-consent-no").addEventListener("click",()=>decide("no"));
   const openPreferences=()=>{
     banner.hidden=false;
     banner.tabIndex=-1;
     banner.focus({preventScroll:true});
     banner.scrollIntoView({block:"center"});
   };
   document.getElementById("csf-consent-settings")?.addEventListener("click",openPreferences);
   // Collegamento discreto per ritrovare il pannello anche durante la navigazione.
   const kicker=document.querySelector?.(".csf-hero-kicker");
   if(kicker&&!choice&&!excluded()){
     const row=document.createElement("div");
     row.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap";
     const shortcut=document.createElement("button");
     shortcut.type="button";shortcut.id="csf-consent-shortcut";
     shortcut.textContent="Preferenze statistiche";
     shortcut.setAttribute("aria-controls","csf-consent");
     shortcut.style.cssText="font:inherit;font-size:.72rem;color:#f5d894;background:none;border:0;padding:4px 0;min-height:24px;text-decoration:underline;cursor:pointer";
     shortcut.addEventListener("click",openPreferences);
     kicker.before(row);row.append(kicker,shortcut);
   }
 });
})();