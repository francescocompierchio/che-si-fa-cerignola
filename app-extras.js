"use strict";
function util(){
 const months=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 function parsePoster(text){
   const raw=String(text||"").slice(0,10000).trim();
   const dateCandidates=new Set();
   const addDate=(year,month,day)=>{
     const d=new Date(Date.UTC(+year,+month-1,+day));
     if(d.getUTCFullYear()===+year&&d.getUTCMonth()===+month-1&&d.getUTCDate()===+day)dateCandidates.add(d.toISOString().slice(0,10));
   };
   for(const [,day,month,year] of raw.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/g))addDate(year,month,day);
   for(const [,year,month,day] of raw.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g))addDate(year,month,day);
   const written=new RegExp("\\b(\\d{1,2})\\s+("+months.join("|")+")\\s+(20\\d{2})\\b","gi");
   for(const [,day,month,year] of raw.matchAll(written))addDate(year,months.indexOf(month.toLowerCase())+1,day);
   const times=new Set();
   for(const [,h,m] of raw.matchAll(/\b(?:ore|start(?:\s+ore)?|inizio(?:\s+ore)?|dalle|h|orario\s*:)\s*([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(?![\d.:])/gi)){
     times.add("Ore "+h.padStart(2,"0")+":"+(m||"00"));
   }
   const field=(names,max)=>{
     const matches=[...raw.matchAll(new RegExp("^\\s*(?:"+names+")[ \\t]*:[ \\t]*([^\\r\\n]{2,"+max+"})$","gim"))];
     return matches.length===1?matches[0][1].trim():"";
   };
   return {
     date:dateCandidates.size===1?[...dateCandidates][0]:"",
     time:times.size===1?[...times][0]:"",
     ambiguousDate:dateCandidates.size>1,ambiguousTime:times.size>1,
     title:field("evento|titolo|nome (?:dell['’])?evento",150),
     venue:field("locale|luogo|sede",200),city:field("comune|citt[àa]",80),
     price:field("prezzo|costo|ingresso",100),
     contact:field("prenotazioni|info e prenotazioni|prevendite",150),text:raw
   };
 }
 function socialUrl(value){
   let url;
   try{url=new URL(String(value||"").trim());}catch(_){return "";}
   if(url.protocol!=="https:"||url.username||url.password||url.port)return "";
   const host=url.hostname.replace(/^(?:www\.|m\.|web\.)/,"");
   const path=url.pathname.replace(/\/$/,"");
   if(host==="instagram.com"&&/^\/(?:p|reel|reels|tv)\/[\w-]{3,30}$|^\/stories\/[\w.]{1,30}\/\d{5,24}$/.test(path))
     return "https://www.instagram.com"+path+"/";
   if(host==="facebook.com"){
     if(/^\/(?:story|permalink)\.php$/.test(path)){
       const story=url.searchParams.get("story_fbid"), id=url.searchParams.get("id");
       if(/^(?:\d{5,25}|pfbid[A-Za-z0-9]{5,110})$/.test(story||"")&&/^\d{5,25}$/.test(id||""))
         return "https://www.facebook.com"+path+"?story_fbid="+story+"&id="+id;
     }
     if(/^\/(?:events|reel)\/\d{5,25}$|^\/(?:[\w.]+\/)?(?:posts|videos)\/[\w-]{5,110}$|^\/share\/(?:[rpv]\/)?[A-Za-z0-9]{5,35}$/.test(path))
       return "https://www.facebook.com"+path+"/";
   }
   if(host==="fb.watch"&&/^\/[\w-]{5,35}$/.test(path))return "https://fb.watch"+path+"/";
   if(host==="t.me"&&/^\/(?:s\/)?[A-Za-z][\w]{4,31}\/\d{1,12}$/.test(path))
     return "https://t.me"+path.replace(/^\/s\//,"/");
   return "";
 }
 function socialLinkFromText(value){
   const candidates=String(value||"").slice(0,12000).match(/https:\/\/[^\s<>"']+/gi)||[];
   return candidates.map(x=>socialUrl(x.replace(/[.,!?)\]}]+$/g,""))).find(Boolean)||"";
 }
 function fridayCalendar(today,stamp){
 const d=new Date(today+"T12:00:00Z");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(d.getTime()))throw Error("Data non valida");
 d.setUTCDate(d.getUTCDate()+((5-d.getUTCDay()+7)%7||7));const date=d.toISOString().slice(0,10).replace(/-/g,"");
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Che Si Fa Cerignola//IT","CALSCALE:GREGORIAN","BEGIN:VEVENT","UID:weekend-v1@chesifacerignola","DTSTAMP:"+stamp,"DTSTART:"+date+"T180000","DTEND:"+date+"T181000","RRULE:FREQ=WEEKLY;BYDAY=FR","SUMMARY:Scopri gli eventi del weekend","DESCRIPTION:Apri Che Si Fa Cerignola per scoprire cosa fare.","URL:https://chesifacerignola.it/","BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Scopri gli eventi del weekend","END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n")+"\r\n";
 }
 function propostaPonderata(candidati, interessi, random=Math.random){
   if(!candidati.length)return null;
   const pesi=candidati.map(x=>1+(x.locale?3:0)+(x.imminente?3:0)+(interessi.has(x.categoria)?3:0));
   let r=Math.max(0,Math.min(0.999999,random()))*pesi.reduce((a,b)=>a+b,0);
   for(let i=0;i<pesi.length;i++){r-=pesi[i];if(r<0)return candidati[i];}
   return candidati[candidati.length-1];
 }
 function datiSegnalazione(params){
   const clean=(k,n)=>String(params.get(k)||"").replace(/[\x00-\x1f\x7f]/g," ").trim().slice(0,n);
   if(params.get("segnala")!=="1")return null;
   return {luogo:clean("luogo",100),citta:clean("citta",60)};
 }
 function interpretaRicerca(query, comuni=[]){
   const normalizza=v=>String(v||"").toLocaleLowerCase("it").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
   let q=normalizza(query).replace(/[?!;:]/g," ").trim();
   const domanda=/^(?:cosa (?:fare|si fa|fanno|posso fare)|che (?:si fa|fare)|dove (?:andare|uscire|ballare|posso (?:andare|uscire|fare|ballare))|quali(?: eventi(?: ci sono)?)?|ci sono eventi)\b/;
   const richiesta=domanda.test(q);
   const tipo=/\b(?:discotec(?:a|he)|clubbing|club night|dj[ -]+set|ballare)\b/.test(q)?"DISCO":/\b(?:serat[ae]|movida|vita notturna|locali)\b/.test(q)?"NIGHT":"";
   const giorni=["domenica","lunedi","martedi","mercoledi","giovedi","venerdi","sabato"];
   const contesto=richiesta||!!tipo||/\b(?:a|ad|in)\s+\w+/.test(q)&&!/^il sabato di\b/.test(q)||/\b(?:sera|pomeriggio|mattina)\b/.test(q);
   const giorno=contesto?giorni.findIndex(d=>new RegExp("\\b"+d+"\\b").test(q)):-1;
   const modo=/\b(?:stasera|questa sera)\b/.test(q)?"TONIGHT":/\bdomani\b/.test(q)?"TOMORROW":/\boggi\b/.test(q)?"TODAY":/\b(?:weekend|fine settimana|week end)\b/.test(q)?"WEEKEND":giorno>=0?"WEEKDAY":"";
   const fascia=modo==="WEEKDAY"||modo==="TOMORROW"||modo==="TODAY"?q.match(/\b(sera|pomeriggio|mattina)\b/)?.[1]:"";
   const limite=/\b(meno di|sotto|entro(?: i)?|fino a|max(?:imum)?|massimo)\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:euro\b|€)/;
   const raggio=/\b(?:entro(?: i)?|nel raggio di|a meno di|fino a)\s*(25|50)\s*(?:km|chilometri)\b/;
   const budget=q.match(limite),distanza=q.match(raggio);
   const amici=/\b(?:con (?:gli |i |le )?(?:amic[ieh]|amiche)|in compagnia)\b/;
   const famiglia=/\b(?:con (?:i |le )?(?:bimb[ei]|bambin[ei]|figli)|in famiglia|per (?:i |le )?(?:bambin[ei]|bimb[ei]|famiglie))\b/;
   const aperitivoMusicale=/\b(?:aperitiv[oi]|apericen[ae])\s+(?:con\s+)?music(?:a|ale)\b/;
   const cenone=/\b(?:cenon[ei]|veglion[ei])\b/;
   const karaoke=/\b(?:karaoke|karoke|karaokee)\b/;
   const tema=famiglia.test(q)?"FAMILY":aperitivoMusicale.test(q)?"APERITIVO_MUSICA":cenone.test(q)?"CENONE":karaoke.test(q)?"KARAOKE":amici.test(q)?"AMICI":"";
   q=q.replace(domanda,"").replace(limite," ").replace(raggio," ");
   if(tema)q=q.replace(famiglia," ").replace(aperitivoMusicale," ").replace(cenone," ").replace(karaoke," ").replace(amici," ");
   if(modo)q=q.replace(/\b(?:stasera|questa sera|domani|oggi|weekend|fine settimana|week end)\b/g," ");
   if(giorno>=0)q=q.replace(new RegExp("\\b"+giorni[giorno]+"\\b","g")," ");
   if(fascia)q=q.replace(new RegExp("\\b"+fascia+"\\b","g")," ");
   if(tipo)q=q.replace(/\b(?:discotec(?:a|he)|clubbing|club night|dj[ -]+set|ballare|serat[ae]|movida|vita notturna|locali)\b/g," ");
   const area=[...comuni].sort((a,b)=>b.length-a.length).find(nome=>{
     const pattern=normalizza(nome).replace(/[^a-z0-9]+/g,"[^a-z0-9]+");
     return pattern&&new RegExp("\\b(?:(?:a|ad|in|nel comune di)\\s+"+pattern+"|^"+pattern+"$)\\b").test(q.trim());
   });
   if(area){
     const nome=normalizza(area).replace(/[^a-z0-9]+/g,"[^a-z0-9]+");
     q=q.replace(new RegExp("\\b"+nome+"\\b")," ");
   }
   q=q.replace(/\b(?:a|ad|in|nel|nella|al|alla|il|lo|i|le|gli|un|una|di|del|della|delle|dei|degli|dello|e|per|con|questo|questa|prossimo|prossima)\b/g," ");
   if(richiesta||tema||budget||distanza)q=q.replace(/\b(?:eventi|evento|appuntamenti|appuntamento|organizzano|organizza|organizzati|disponibili|ci sono|sono|fanno|spendendo|spendere|vorrei|trovare)\b/g," ");
   const out={modo,parole:q.match(/[a-z0-9]+/g)||[]};
   if(tipo&&!(tipo==="NIGHT"&&tema))out.tipo=tipo;
   if(giorno>=0)out.giorno=giorno;
   if(fascia==="sera")out.sera=true;
   else if(fascia)out.fascia=fascia;
   if(tema)out.tema=tema;
   if(area)out.comune=area;
   if(distanza)out.raggio=Number(distanza[1]);
   if(budget)out.budget={massimo:Number(budget[2].replace(",",".")),esclusivo:/^(?:meno di|sotto)$/.test(budget[1])};
   return out;
 }
 function prezziCerti(costo){
   const testo=String(costo||"").toLowerCase().trim();
   if(/^\s*(?:ingresso (?:libero|gratuito)|gratis|gratuito|gratuita)\s*$/.test(testo))return [0];
   if(/\b(?:da|sconto|commission\w*|prevendita|ridott\w*|a partire|consumazion\w*|contributo)\b/.test(testo))return [];
   const prezzo=/^(?:€\s*)?(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euro)\s*(?:a persona|cad\.)?$/;
   const singolo=testo.match(prezzo)||testo.match(/^€\s*(\d{1,4}(?:[.,]\d{1,2})?)(?:\s+a persona)?$/);
   const fascia=testo.match(/^(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euro)?\s*[-–—]\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euro)(?:\s+a persona)?$/);
   return (singolo?singolo.slice(1):fascia?fascia.slice(1):[]).map(v=>Number(v.replace(",",".")));
 }
 function parolaSimile(a,b){
   if(a.length<5||b.length<5||Math.abs(a.length-b.length)>1)return false;
   const [corta,lunga]=a.length<=b.length?[a,b]:[b,a];
   let i=0;
   while(i<corta.length&&corta[i]===lunga[i])i++;
   if(i===corta.length)return lunga.length===corta.length+1;
   if(corta.length!==lunga.length)return corta.slice(i)===lunga.slice(i+1);
   return corta.slice(i+1)===lunga.slice(i+1)||
     corta[i]===lunga[i+1]&&corta[i+1]===lunga[i]&&corta.slice(i+2)===lunga.slice(i+2);
 }
 function corrispondeRicerca(ev,intento,oggi,tools,geografia={}){
   const text=tools.norm([ev.titolo,ev.citta,ev.luogo,ev.descrizione,ev.categoria,ev.adattoA,ev.tipoEsperienza,ev.artisti,ev.organizzatore,ev.indirizzoMappa].join(" "));
   const comune=geografia.comune||tools.norm;
   if(intento.comune&&comune(ev.citta)!==comune(intento.comune))return false;
   if(intento.raggio&&(!geografia.distanza||geografia.distanza(ev.citta)>intento.raggio))return false;
   if(intento.budget){
     const prezzi=prezziCerti(ev.costo);
     const {massimo,esclusivo}=intento.budget;
     if(!prezzi.length||!(esclusivo?Math.max(...prezzi)<massimo:Math.max(...prezzi)<=massimo))return false;
   }
   if(intento.tipo==="DISCO"&&!tools.discoteca(ev))return false;
   if(intento.tipo==="NIGHT"&&!tools.vitaNotturna(ev))return false;
   if(intento.tema==="KARAOKE"&&!/\bkaraoke\b/.test(text))return false;
   if(intento.tema==="CENONE"&&!/\b(?:cenon[ei]|veglion[ei]|cena di (?:capodanno|san silvestro))\b/.test(text))return false;
   if(intento.tema==="FAMILY"&&!/\b(?:famigli\w*|bambin\w*|bimb\w*|villaggio di babbo natale)\b/.test(text))return false;
   if(intento.tema==="AMICI"&&!/\b(?:amic\w*|grupp\w*|dj|karaoke|quiz|concert\w*|sagr\w*|festival|aperitiv\w*|apericen\w*|serat\w*|pub|discotec\w*|live|degustazion\w*|trekking|mercatin\w*|passeggiat\w*)\b/.test(text))return false;
   if(intento.tema==="APERITIVO_MUSICA"&&(!/\b(?:aperitiv[oi]|apericen[ae])\b/.test(text)||!/\b(?:music\w*|dj|live|jam session)\b/.test(text)))return false;
   const shift=n=>{const d=new Date(oggi+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
   const has=(start,end=start)=>tools.overlaps(ev,start,end);
   if(intento.modo==="TONIGHT"&&!tools.tonight(ev,oggi,geografia.now))return false;
   if(intento.modo==="TODAY"&&!has(oggi))return false;
   if(intento.modo==="TOMORROW"&&!has(shift(1)))return false;
   if(intento.modo==="WEEKEND"){const [s,e]=tools.weekend(oggi);if(!has(oggi>s?oggi:s,e))return false;}
   if(intento.modo==="WEEKDAY"){const day=new Date(oggi+"T12:00:00Z").getUTCDay(),d=shift((intento.giorno-day+7)%7);if(!has(d))return false;}
   if(intento.sera&&!tools.evening(ev))return false;
   if(intento.fascia){
     const orario=String(ev.dataTesto||"").match(/\b(?:ore\s+|dalle\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\b/i);
     if(!orario||(intento.fascia==="mattina"?+orario[1]<5||+orario[1]>=12:+orario[1]<12||+orario[1]>=18))return false;
   }
   const tokens=text.split(" ");
   return intento.parole.every(p=>tokens.some(t=>t.startsWith(p)||parolaSimile(p,t)));
 }
 return {parsePoster,socialUrl,socialLinkFromText,fridayCalendar,propostaPonderata,datiSegnalazione,interpretaRicerca,corrispondeRicerca};
}
const CsfExtras=util();
if(typeof module!=="undefined"&&module.exports)module.exports=CsfExtras;
