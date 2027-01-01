"use strict";
window.CsfPromozioni=(()=>{
 const billingOrigin="https://csf-gestori-production.up.railway.app";
 const api=new URL("/csf-pay/",billingOrigin);
 const ua=navigator.userAgent;
 const webview=/; wv\)|; wv\b|Android.*Version\/4\.0|\bCSFAndroid\/|\bCsfPlay\//i.test(ua);
 const play=webview&&/\bAndroid\b/i.test(ua)&&/(?:^|\s)CsfPlay\/1(?:\s|$)/.test(ua);
 let manager=false,online=false,refreshList,events=[],version="",nextExpiry,revision=0;
 function mode(active){
   manager=active;
   const link=document.getElementById("csf-evidenza");
   if(link)link.hidden=!manager||!online;
 }
 async function call(path){
   const r=await fetch(new URL(path,api),{method:"POST",mode:"cors",headers:{"Content-Type":"application/json"},body:"{}",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"strict-origin",signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error();
   return r.json();
 }
 function projection(){
   const time=Date.now()+clock;
   const out=events.filter(e=>e.eventEnd>time).map(e=>({...e,tipoContenuto:"evento",
     locandinaUrl:e.poster?new URL("poster/"+e.promoId,api).href:"",
     inEvidenza:e.featuredUntil>time,sponsorizzato:e.featuredUntil>time}));
   const fingerprint=JSON.stringify(out);
   if(version!==fingerprint){version=fingerprint;listing=out;refreshList?.();}
   clearTimeout(nextExpiry);
   const deadlines=events.flatMap(e=>[e.featuredUntil,e.eventEnd]).filter(t=>t>time);
   if(deadlines.length)nextExpiry=setTimeout(projection,Math.min(2147483000,Math.min(...deadlines)-time+15));
 }
 let listing=[],clock=0;
 async function sync(){
   const turn=++revision;
   try{
     const data=await call("events");
     if(turn!==revision||!Array.isArray(data.events)||!Number.isSafeInteger(data.now))return;
     clock=data.now-Date.now();
     events=data.events.filter(ev=>/^[a-f0-9-]{36}$/.test(ev.promoId)&&Number.isSafeInteger(ev.featuredUntil)&&Number.isSafeInteger(ev.eventEnd));
     projection();
   }catch{projection();}
 }
 function merge(original,valid,tools){
   const output=original.slice();
   for(const promo of listing.filter(valid)){
     const i=output.findIndex(ev=>tools.key(ev)===tools.key(promo)||tools.duplicate(ev,promo));
     if(i<0)output.push(promo);
     else if(promo.inEvidenza)output[i]={...output[i],inEvidenza:true,sponsorizzato:true};
   }
   return output;
 }
 let started=false,catalogTask=null;
 function refreshCatalog(){
   if(catalogTask)return catalogTask;
   catalogTask=(async()=>{
     try{
       const c=await call("catalog");
       online=c.live===true&&Array.isArray(c.providers)&&c.prices?.week===500&&
         c.prices?.month===1500&&c.prices?.year===8000&&
         (webview?play&&c.providers.includes("play"):c.providers.includes("stripe"));
     }catch{online=false;}
     finally{mode(manager);}
   })().finally(()=>{catalogTask=null;});
   return catalogTask;
 }
 async function init(refresh){
   if(location.origin!=="https://chesifacerignola.it"||window.top!==window)return;
   refreshList=refresh;
   if(started)return;
   started=true;
   // Paid listings must remain readable even when new sales are unavailable.
   setInterval(()=>{if(!document.hidden)void sync();},15000);
   setInterval(()=>{if(!document.hidden)void refreshCatalog();},60000);
   document.addEventListener("visibilitychange",()=>{
     if(!document.hidden){void sync();void refreshCatalog();}
   });
   await Promise.all([sync(),refreshCatalog()]);
 }
 return {init,mode,merge};
})();
