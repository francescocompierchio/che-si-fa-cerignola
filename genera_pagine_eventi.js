"use strict";
const CsfEventTools = require("./event-tools.js");
const CsfEventModeration = require("./event-moderation.js");
const editoriale = require("./agenda-editoriale.js");
const base = "https://chesifacerignola.it/";

function indirizzoEvento(valore) {
 const parti=String(valore||"").split(",").map(x=>x.trim());
 const strada=/^(?:(?:via|viale|piazza|piazzale|p\.zza|corso|contrada|strada|largo|lungomare)\s+\S|s\.?\s*[psr]\.?\s*\d)/i;
 const posizione=parti.findIndex(x=>strada.test(x)&&!/^corso (?:degli anni|dell['’]anno)$/i.test(x));
 if(posizione<0)return "";
 const civico=parti[posizione+1];
 return /^\d{1,4}(?:\s*\/?\s*[a-z])?$/i.test(civico||"")
   ? parti[posizione]+", "+civico
   : parti[posizione];
}

// Unica politica delle proposte: il generatore e la verifica di integrità
// usano la stessa proiezione deterministica, non cambiano l'archivio canonico.
function politicaProposte(oggi,riferimento=null){
 const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 // L'istante di generazione è fornito dal chiamante; i collaudi con
 // sola data non inventano l'ora e non scartano una notte forse in corso.
 const istante=riferimento==null?null:new Date(riferimento);
 const giornoIstante=istante&&Number.isFinite(istante.getTime())?new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(istante):"";
 const oraIstante=giornoIstante===oggi?Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",hour:"2-digit",hourCycle:"h23"}).format(istante)):-1;
 // Un intervallo può indicare una finestra alternativa, una sola notte
 // o più aperture reali. Non scambiare la sua coda per un nuovo inizio.
 const dataDaConfermare=ev=>/\b(?:giorn[oi]|dat[ae])\s+(?:(?:e|o)\s+orario\s+)?da\s+(?:confermare|verificare|annunciare)\b/i.test([ev.titolo,ev.dataTesto].join(" "));
 const notteSingola=ev=>{
   if(dataDaConfermare(ev)||!date(ev.dataInizio)||!date(ev.dataFine)||
      new Date(Date.parse(ev.dataInizio)+86400000).toISOString().slice(0,10)!==ev.dataFine)return false;
   const nota=CsfEventTools.norm(ev.dataTesto),contesto=CsfEventTools.norm([ev.titolo,ev.dataTesto,ev.descrizione].join(" "));
   if(/\b(?:ogni (?:giorno|sera|notte|mattina)|tutti i giorni|tutte le sere|tutte le notti|quotidianamente|repliche|turni|entrambe le date|due (?:giorni|giornate|serate|appuntamenti)|oppure)\b/.test(contesto))return false;
   if(CsfEventTools.intervalloEvento(ev)?.end)return true;
   // Senza un termine certo, riconosci solo una singola apertura notturna
   // dal giorno di partenza scritto e da un tipo di evento esplicito.
   const [,mese,giorno]=ev.dataInizio.split("-");
   const mesi=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
   const dataEsplicita=new RegExp("\\b0?"+Number(giorno)+" (?:"+mesi[Number(mese)-1]+"[a-z]*|0?"+Number(mese)+")\\b");
   return dataEsplicita.test(nota)&&/\b(?:cenone|cenoni|veglione|veglioni|concerto|dj set|after show|aftershow|party|festa|serata|brindisi)\b/.test(contesto)&&
     /\b(?:capodanno|san silvestro|cenone|veglione|new year(?: s)? eve|dopo (?:la )?mezzanotte|after show|aftershow)\b/.test(contesto);
 };
 const fuoriPropostaNotturna=ev=>{
   if(!notteSingola(ev)||giornoIstante!==oggi||ev.dataInizio>=oggi)return false;
   const fine=CsfEventTools.intervalloEvento(ev)?.end;
   if(fine)return Date.parse(fine)<=istante.getTime();
   // Le 06 sono il limite per le proposte di una notte iniziata ieri,
   // non sono una presunta ora di conclusione.
   return ev.dataFine<oggi||(ev.dataFine===oggi&&oraIstante>=6);
 };
 const proponibile=ev=>!dataDaConfermare(ev)&&!fuoriPropostaNotturna(ev);
 return {dataDaConfermare,notteSingola,proponibile};
}

function genera(eventi, editoriali, oggi, precedenti = [], moderazione = [], manuali = [], onCanonical = null, riferimento = null) {
 const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
 const slug=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const safe=v=>typeof v==="string"&&/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#][^\s<>"\u0000-\u001f]*)?$/i.test(v)?v:"";
 const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 // Mantiene i metadati leggibili, senza keyword stuffing o tagli a metà parola.
 const breve=(v,n)=>{const s=String(v??"").replace(/\s+/g," ").trim();if(s.length<=n)return s;const cut=s.slice(0,n-1);const i=cut.lastIndexOf(" ");return (i>0?cut.slice(0,i):"").replace(/[.,:;\s]+$/,"")+"…";};
 const css="*{box-sizing:border-box}body{margin:0;background:#f3f5f9;color:#161b26;font:16px/1.55 system-ui,sans-serif}header{background:#004aad;color:white;padding:18px;border-bottom:4px solid #f5b800}header a{color:white;font-weight:700}main,footer{max-width:680px;margin:auto;padding:20px}article{background:white;padding:20px;border-radius:14px;border:1px solid #dde3ec}h1{line-height:1.2;font-size:1.65rem}a{color:#004aad}a.btn{display:inline-block;background:#004aad;color:white;padding:10px 14px;border-radius:9px;text-decoration:none;margin:5px 5px 5px 0}img{display:block;width:100%;max-width:400px;height:auto;margin:14px auto;border-radius:10px}li{margin:12px 0}.muted{color:#556070}strong.featured{color:#805a00}.csf-static-gallery{margin:14px 0;min-width:0}.csf-static-gallery-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:thin;background:#101014;border-radius:12px;max-width:440px;margin:auto}.csf-static-gallery-track figure{flex:0 0 100%;min-width:0;scroll-snap-align:start;margin:0;text-align:center;color:#fff}.csf-static-gallery-track img{height:min(64vh,560px);width:100%;max-width:100%;object-fit:contain;margin:0;border-radius:0}.csf-static-gallery-track figcaption{font-size:.85rem;padding:8px;color:#f4dba3}.csf-static-gallery nav{display:flex;justify-content:center;gap:8px;margin:6px 0}.csf-static-gallery nav a{padding:8px 12px;border:1px solid #c8a86a;border-radius:8px;color:#805a00;text-decoration:none}.csf-static-gallery>p{text-align:center;font-size:.85rem;color:#556070}";
 const layout=(title,desc,url,body,schema="",image="",indexable=true)=>`<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><meta name="robots" content="${indexable?"index,follow":"noindex,follow"}"><link rel="icon" href="${base}favicon.ico" type="image/x-icon" sizes="48x48 96x96"><meta property="og:site_name" content="Che Si Fa Cerignola"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website"><meta property="og:image" content="${esc(image||base+"csf-share-v2.jpg")}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image||base+"csf-share-v2.jpg")}"><link rel="alternate" type="application/rss+xml" title="Che Si Fa Cerignola – Eventi" href="${base}eventi/feed.xml"><link rel="alternate" type="application/rss+xml" title="Che Si Fa Cerignola – Serate" href="${base}eventi/serate.xml">${schema}<script src="${base}metrics.js?v=39" defer></script><script src="${base}event-page.js?v=74" defer></script><style>${css}.consent{padding:12px;margin-bottom:12px;background:white;border:1px solid #dde3ec;border-radius:10px}button{font:inherit;color:#004aad;background:white;border:1px solid #dde3ec;padding:8px;border-radius:8px;cursor:pointer}button:focus-visible,a:focus-visible{outline:3px solid #f5b800;outline-offset:2px}</style><link rel="stylesheet" href="${base}agenda.css?v=3"><script defer src="${base}agenda-ui.js?v=5"></script></head><body><header><a href="${base}">Che Si Fa Cerignola</a></header><main><nav class="tabs" aria-label="Esplora"><a href="${base}">Home</a><a href="${base}eventi/">Eventi</a><a href="${base}eventi/weekend.html">Weekend</a><a href="${base}eventi/calendari.html">Calendari</a></nav><div id="views-pill" style="display:none" title="Aperture complessive del sito, non persone uniche"><strong id="total-views-count"></strong> visualizzazioni del sito</div><section id="csf-consent" class="consent" hidden aria-label="Preferenze statistiche"><p>I contatori pubblici Firebase e Cloudflare Web Analytics misurano aperture e connessioni in forma aggregata, senza cookie statistici aggiuntivi. Puoi rifiutare tutte le statistiche oppure consentire anche quelle dettagliate di Google Analytics.</p><button type="button" id="csf-consent-yes">Consenti statistiche</button> <button type="button" id="csf-consent-no">Rifiuta</button> · <a href="${base}privacy.html">Privacy</a></section>${body}</main><footer><nav class="footer-links" aria-label="Risorse e informazioni"><a href="${base}eventi/">Agenda completa</a><a href="${base}eventi/cerignola.html">Cerignola</a><a href="${base}eventi/weekend.html">Weekend</a><a href="${base}eventi/hub-serate.html">Serate e locali a Cerignola e dintorni</a><a href="${base}eventi/hub-capodanno.html">Capodanno</a><a href="${base}eventi/calendari.html">Calendari</a><a href="${base}collabora.html">Collabora con l’agenda</a><a href="${base}privacy.html">Privacy &amp; Cookie Policy</a><a href="${base}community-privacy.html#sicurezza-minori">Sicurezza e segnalazioni</a></nav><p><a data-csf-install href="${base}?installa=1">Installa gratis l’app</a> · <a href="${base}">Torna all'app</a> · <button type="button" id="csf-consent-settings">Preferenze statistiche</button></p><p class="footer-signature">© 2026 Che Si Fa Cerignola<br>Un progetto di Francesco Compierchio</p></footer></body></html>\n`;
 const jsonld=obj=>`<script type="application/ld+json">${JSON.stringify(obj).replace(/</g,"\\u003c")}</script>`;
 const breadcrumbs=(items)=>jsonld({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:items.map(([name,item],i)=>({"@type":"ListItem",position:i+1,name,item}))});
 const crumbsAgenda=[["Che Si Fa Cerignola",base],["Agenda eventi",base+"eventi/"]];
 const files={},seen=new Map(),rows=[],alias=[];
 const quando=CsfEventTools.dataCompleta;
 // Tabella delle distanze in linea d'aria, identica alla home al momento di questa revisione.
 const distanze={"cerignola":0,"stornara":11.312,"stornarella":14.231,"san ferdinando di puglia":14.878,"orta nova":17.371,"trinitapoli":18.849,"canosa di puglia":14.902,"ordona":23.44,"carapelle":20.515,"margherita di savoia":24.201,"lavello":26.022,"ascoli satriano":29.011,"zapponeta":21.887,"castelluccio dei sauri":35.399,"barletta":32.958,"candela":35.166,"minervino murge":24.935,"foggia":36.955,"melfi":36.198,"venosa":34.486,"deliceto":43.21,"rapolla":37.408,"andria":33.35,"barile":40.199,"palazzo san gervasio":37.7,"rocchetta sant antonio":40.8,"sant agata di puglia":45.231,"manfredonia":40.112,"rionero in vulture":42.308,"trani":43.189,"bovino":46.708,"lacedonia":46.377,"spinazzola":36.464,"monteverde":42.558,"montemilone":26.75,"atella":47.595,"troia":50.255,"accadia":48.97,"aquilonia":47.166,"lucera":54.141,"bisceglie":50.345,"monticchio":44.469,"canosa":14.902,"san ferdinando":14.878};
 const distanza=ev=>distanze[CsfEventTools.norm(ev.citta)];
 const dove=ev=>{
   const km=distanza(ev);
   if(!Number.isFinite(km))return ["bari","putignano"].includes(CsfEventTools.norm(ev.citta))?"Fuori raggio · "+ev.citta:"Distanza da verificare";
   const n=km>50&&km<51?km.toFixed(1).replace(".",","):Math.round(km);
   return (km>50?"Fuori raggio · ":"")+"≈ "+n+" km in linea d’aria";
 };
 const prezzoLista=CsfEventTools.prezzo;
 const gratis=ev=>prezzoLista(ev).min===0;
 const {dataDaConfermare,notteSingola,proponibile}=politicaProposte(oggi,riferimento);
 const tipiCapodanno=ev=>{
   const t=CsfEventTools.norm([ev.titolo,ev.descrizione].join(" "));
   const tipi=["cenone","veglione","pranzo"].filter(x=>new RegExp("\\b"+x+"\\b").test(t));
   if(/\b(?:cena|dinner)\b/.test(t)&&!tipi.includes("cenone"))tipi.push("cena");
   if(CsfEventTools.evening(ev))tipi.push("sera");
   if(ev.dataFine!==ev.dataInizio&&!dataDaConfermare(ev)&&!notteSingola(ev))tipi.push("programma");
   return tipi.join(" ");
 };
 const filtriListe=(items,modo,giorni=[])=>{
   const options=values=>values.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join("");
   const select=(id,label,values)=>'<label>'+esc(label)+'<select name="'+id+'"><option value="">Tutti</option>'+options(values)+'</select></label>';
   const citta=[...new Set(items.map(x=>x.ev.citta))].sort((a,b)=>a.localeCompare(b,"it")).map(x=>[x,x]);
   const categorie=[...new Set(items.map(x=>x.ev.categoria||"Evento"))].sort((a,b)=>a.localeCompare(b,"it")).map(x=>[x,x]);
   return '<section data-csf-filter-panel hidden><h2>Trova la proposta giusta</h2><form data-csf-list-filters data-mode="'+modo+'" data-today="'+esc(oggi)+'">'+
     (giorni.length?select("giorno","Giorno",giorni.map(x=>[x,fmt(x)])):"")+
     select("zona","Zona",[["locale","Cerignola"],["vicino","Entro 25 km"],["raggio","Entro 50 km"],["esterno","Fuori raggio"]])+
     select("categoria","Categoria",categorie)+
     select("tipo","Tipo",[["cenone","Cenone"],["veglione","Veglione"],["pranzo","Pranzo"],["cena","Cena"],["sera","Serata"],["programma","Più giorni"]])+
     select("citta","Città",citta)+'<label><input type="checkbox" name="gratis"> Gratis</label>'+
     '<label>Ordina per<select name="ordine"><option value="">Data e ora (ordine delle sezioni)</option><option value="price">Prezzo crescente</option><option value="distance">Distanza</option><option value="time">Data e ora</option></select></label><button type="reset">Azzera filtri</button></form><p data-csf-filter-status role="status"></p></section>';
 };
 const rimossi=new Set();
 const manualSet=new Set(manuali);
 // Identità stabile a parità di fonte, anche se cambia l'ordine del nodo pubblico.
 // Per le tre coppie verificate conserviamo la scheda con più informazioni.
 const preferiti=new Set(["trani-2026-12-31-billionaire-night-capodanno",
   "bisceglie-2026-12-31-cenone-di-san-silvestro-e-dj-set",
   "andria-2026-12-13-mosto-bene-anche-di-domenica-try-moon"]);
 const priorita=ev=>Number(!!ev&&preferiti.has(CsfEventTools.id(ev)));
 const ordinati=[...manuali].sort((a,b)=>priorita(b)-priorita(a));
 const candidati=[];
 for(const originale of [...ordinati,...editoriali,...eventi]){
 const manuale=manualSet.has(originale);
 const stato=CsfEventModeration.stato(originale,moderazione);
 const ev=stato==="ordinario"||stato==="evidenza"?{...originale,inEvidenza:stato==="evidenza"}:originale;
 if(!ev||ev.tipoContenuto==="esperienza"||!date(ev.dataInizio)||!date(ev.dataFine)||ev.dataFine<oggi||ev.dataFine<ev.dataInizio||!ev.titolo||!ev.citta||!ev.luogo||(!manuale&&!safe(ev.fonteUrl))||String(ev.categoria||"").toLowerCase().includes("cultura"))continue;
 candidati.push({ev,manuale,stato});
 }
 const {rinvii,rettifiche}=editoriale.riconcilia(candidati.filter(x=>x.stato!=="nascosto").map(x=>x.ev),oggi);
 const fonte=(ev,singola=false)=>{
   const url=safe(ev.fonteUrl);
   if(!url)return '<span class="muted">Fonte esterna non disponibile</span>';
   const ufficiale=/^https:\/\/(?:www\.fidal\.it|comune\.cerignola\.fg\.it)\//i.test(url);
   return `<a class="btn" ${singola?'data-csf-action="csf_event_source"':""} href="${esc(url)}" rel="noopener noreferrer">${ufficiale?"Fonte ufficiale":"Fonte evento"}</a>`;
 };
 const mappa=(ev,singola=false)=>`<a class="btn" ${singola?'data-csf-action="csf_event_map"':""} href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(ev.indirizzoMappa||ev.luogo+", "+ev.citta)}">Naviga</a>`;
 const segui=ev=>{
 const nome=ev.luogo;
 if(typeof nome!=="string"||nome.trim().length<3||nome.length>100||/^(?:via|viale|piazza|centro|aula|strada|chiesa)\b/i.test(nome))return "";
 const n=CsfEventTools.norm(ev.citta), comune=({"canosa":"canosa di puglia","san ferdinando":"san ferdinando di puglia"})[n]||n;
 const key=["locale",nome.toLocaleLowerCase("it").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim(),comune].join("|");
 return '<button type="button" data-csf-follow-key="'+esc(key)+'" data-csf-follow-name="'+esc(nome)+'" aria-pressed="false" hidden>Segui luogo</button>';
 };
 const salva=ev=>`<button type="button" data-save="${esc(CsfEventTools.key(ev))}" aria-pressed="false" hidden>Salva</button>`;
 for(const {ev:originale,manuale,stato} of candidati){
 const pulito=editoriale.revisiona(editoriale.completa(rettifiche.get(originale)||originale));
 if(pulito.motivo){
   const path="eventi/"+pulito.id+".html";
   rimossi.add(path);
   console.warn("::warning::Scheda in revisione "+pulito.id+" · "+pulito.motivo);
   continue;
 }
 const ev=pulito.ev;
 // Le rettifiche editoriali possono cambiare le date: l'archivio canonico
 // deve usare la data verificata finale, non quella grezza della fonte.
 if(!date(ev.dataInizio)||!date(ev.dataFine)||ev.dataFine<ev.dataInizio||ev.dataFine<oggi)continue;
 const id=CsfEventTools.id(ev);
 const discordanza=CsfEventTools.incongruenzaGiorno(ev);
 if(discordanza)console.warn("::warning::Giorno da verificare per "+id+" - "+discordanza);
 // Un permalink coincidente non dimostra l'identità di due spettacoli.
 if(seen.has(id)){
   if(!CsfEventTools.duplicate(seen.get(id),ev))throw Error("Stesso URL per eventi distinti, verificare sede e orario: "+id);
   continue;
 }
 seen.set(id,ev);
 const path=`eventi/${id}.html`,url=base+path;
 if(stato==="nascosto"){rimossi.add(path);continue;}
 if(rinvii.has(originale))continue;
 const canonical=rows.find(row=>CsfEventTools.duplicate(row.ev,ev));
 if(canonical){alias.push({path,canonical:canonical.url,title:CsfEventTools.titoloVisibile(ev)});continue;}
 const titoloPulito=CsfEventTools.titoloVisibile(ev).trim().replace(/\s+/g," ");
 const luogoPulito=String(CsfEventTools.luogoVisibile(ev)).trim();
 const citaCitta=slug(titoloPulito).split("-").join(" ").includes(slug(ev.citta).split("-").join(" "));
 const suffix=citaCitta?"":" a "+ev.citta;
 // Dati dell'edizione FIDAL COD15555, solo per la scheda pubblica corrispondente.
 const grandapulia=ev.fonteUrl==="https://www.fidal.it/calendario/NAZ-I%5E-Grandapulia-71100-Run/COD15555"&&
   ev.dataInizio==="2026-12-20"&&ev.citta==="Foggia"&&titoloPulito.startsWith("GrandApulia 71100 Run");
 const titoloSeo=grandapulia?"GrandApulia 71100 Run a Foggia | 10 km, 20 dicembre 2026":breve(titoloPulito,Math.max(20,60-suffix.length))+suffix;
 const prefix=breve(titoloPulito,Math.max(25,74-suffix.length))+suffix+": "+(quando(ev))+", "+luogoPulito+".";
 const description=grandapulia?breve(ev.descrizione||prefix,155):breve(prefix+" "+String(ev.descrizione||""),155);
 const schema={"@context":"https://schema.org","@type":"Event",name:titoloPulito,startDate:ev.dataInizio,endDate:ev.dataFine,location:{"@type":"Place",name:luogoPulito,address:{"@type":"PostalAddress",addressLocality:ev.citta,addressCountry:"IT"}},description:ev.descrizione||description,url};
 const image=safe(CsfEventTools.publicAsset(ev.locandinaUrl));
 if(grandapulia)schema.organizer={"@type":"SportsOrganization",name:"ASD 71100 Running Team"};
 if(image)schema.image=[image];
 const costo=String(ev.costo||"").trim();
 if(gratis(ev))schema.isAccessibleForFree=true;
 // Solo tariffa unica esplicita, senza supplementi o più prezzi.
 const prezzo=costo.match(/^(\d+(?:[,.]\d{1,2})?)\s*€(?:\s+a persona)?$/i);
 if(prezzo&&Number(prezzo[1].replace(",","."))>0&&safe(ev.prenotazioniUrl)){
   schema.offers={"@type":"Offer",price:prezzo[1].replace(",","."),priceCurrency:"EUR",url:safe(ev.prenotazioniUrl)};
 }
 // Orari e indirizzi solo quando documentati. Niente prezzi, organizzatori o immagini inventati.
 const indirizzo=indirizzoEvento(ev.indirizzoMappa);
 if(indirizzo)schema.location.address.streetAddress=indirizzo;
 if(/(?:…|\.{3})$/.test(luogoPulito))delete schema.location.name;
 const dataTesto=String(ev.dataTesto||"");
 const orario=CsfEventTools.intervalloEvento(ev);
 if(orario){
   schema.startDate=orario.start;
   if(orario.end)schema.endDate=orario.end;
   else delete schema.endDate;
 }
 const dataIncerta=/\b(?:giorn[oi]|dat[ae])\s+(?:(?:e|o)\s+orario\s+)?da\s+(?:confermare|verificare|annunciare)\b/i;
 const schemaIdoneo=ev.dataInizio===ev.dataFine&&indirizzo&&!dataIncerta.test(titoloPulito+" "+dataTesto);
 const galleryItems=[...(image?[{url:image,label:"Copertina"}]:[]),...(Array.isArray(ev.locandineExtra)?ev.locandineExtra.slice(0,9):[]).filter(x=>x&&typeof x.url==="string"&&x.url.startsWith(base+"locandine/")&&/^[a-zA-Z0-9_-]+\.(?:avif|webp|png|jpe?g)$/i.test(x.url.slice((base+"locandine/").length))).map(x=>({url:x.url,label:String(x.label||"Locandina").slice(0,80)}))];
 if(galleryItems.length>1)schema.image=[...new Set(galleryItems.map(x=>x.url))];
 const schemaTag=(schemaIdoneo?jsonld(schema):"")+breadcrumbs([...crumbsAgenda,[titoloPulito,url]]);
 const galleryHtml=galleryItems.length>1?'<section class="csf-static-gallery" aria-label="Locandine dell’evento"><p>Scorri lateralmente · '+galleryItems.length+' locandine</p><div class="csf-static-gallery-track" tabindex="0" role="region" aria-label="Galleria immagini">'+galleryItems.map((x,i)=>'<figure id="csf-locandina-'+(i+1)+'"><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(x.url)+'" alt="'+esc(x.label)+'" loading="lazy" decoding="async"></a><figcaption>'+esc(x.label)+'</figcaption></figure>').join("")+'</div><nav aria-label="Scegli locandina">'+galleryItems.map((x,i)=>'<a href="#csf-locandina-'+(i+1)+'" aria-label="'+esc(x.label)+'">'+(i+1)+'</a>').join("")+'</nav></section>':image?'<img src="'+esc(image)+'" alt="Locandina: '+esc(ev.titolo)+'" loading="lazy">':"";
 const body=`<article id="csf-event-page" data-moderazione-evento data-title="${esc(ev.titolo)}" data-city="${esc(ev.citta)}" data-venue="${esc(ev.luogo)}" data-date="${esc(ev.dataInizio)}" data-category="${esc(ev.categoria)}">${ev.inEvidenza?'<strong class="featured">★ IN EVIDENZA</strong>':""}<p class="muted">${esc(ev.citta)} · ${esc(ev.categoria)}</p><h1>${esc(titoloPulito)}</h1><p class="csf-quando"><strong>${esc(quando(ev))}</strong></p><p>📍 ${esc(CsfEventTools.luogoVisibile(ev))} — ${esc(ev.citta)}</p><p class="muted">${esc(dove(ev))}</p>${ev.indirizzoMappa?`<p class="muted">Indirizzo: ${esc(ev.indirizzoMappa)}</p>`:""}${galleryHtml}<p>${esc(ev.descrizione||(manuale?"Evento pubblicato nell’agenda. Verifica i dettagli con l’organizzatore.":"Consulta la fonte per ulteriori informazioni."))}</p><p>Accesso: ${esc(prezzoLista(ev).label)}</p><p class="csf-event-time-status" data-csf-event-time="${esc(orario?.start||"")}" hidden></p><p class="actions">${mappa(ev,true).replace(">Naviga<",">Indicazioni<")}${salva(ev)}${segui(ev)}${fonte(ev,true)}${safe(ev.fonteSecondaria)?`<a href="${esc(safe(ev.fonteSecondaria))}" rel="noopener noreferrer">Altra fonte</a>`:""}<!--CSF_EVENT_ICS--><button type="button" id="csf-share-event" hidden>Condividi evento</button> <a class="btn" id="csf-open-event-app" href="${esc(CsfEventTools.appEventUrl(ev,base))}">Apri nell’app</a></p><p class="muted">Verifica con l'organizzatore eventuali variazioni di orario o programma.</p><a class="btn" data-csf-install href="${base}?installa=1">Installa gratis l’app</a> <a href="${base}">Tutti gli eventi sull'app</a></article><p><a href="${base}eventi/">Altri eventi in programma</a></p>`;
 const avvisoModerazione=`<p id="csf-evento-rimosso" hidden>Evento non disponibile. <a href="${base}eventi/">Apri l’agenda aggiornata</a></p>`;
 const controlloModerazione=`<script src="${base}event-moderation.js?v=1" defer></script>`;
 files[path]=layout(titoloSeo,description,url,avvisoModerazione+body+"<!--CSF_RELATED-->",schemaTag+controlloModerazione,image);
 rows.push({path,ev,url});
 if(CsfEventTools.id(originale)!==id)
   alias.push({path:"eventi/"+CsfEventTools.id(originale)+".html",canonical:url,title:titoloPulito});
 }
 for(const record of moderazione){
   if(record.stato==="nascosto"&&record.dataInizio>=oggi)rimossi.add("eventi/"+CsfEventTools.id(record)+".html");
 }
 for(const path of rimossi){
   if(Object.hasOwn(files,path))continue;
   const avviso="Evento non disponibile";
   files[path]=layout(avviso,"Consulta l’agenda per gli appuntamenti in programma.",base+path,
     `<h1>${avviso}</h1><p><a href="${base}eventi/">Apri l’agenda aggiornata</a></p>`,"","",false);
 }
 // Mantieni il rinvio anche nei cicli successivi se rimane solo la fonte primaria.
 for(const coppia of editoriale.coppie){
   let dest=rows.find(x=>x.ev.fonteUrl===coppia.conserva[0]&&CsfEventTools.id(x.ev)===coppia.conserva[2]);
   if(!dest&&coppia.replicaRichiesta&&oggi>coppia.data){
     const [d,fonte,sede,id]=coppia.replicaRichiesta;
     dest=rows.find(x=>x.ev.dataInizio===d&&x.ev.fonteUrl===fonte&&x.ev.luogo===sede&&CsfEventTools.id(x.ev)===id);
   }
   const path="eventi/"+coppia.rinvia[2]+".html";
   if(!dest&&rimossi.has("eventi/"+coppia.conserva[2]+".html")&&!files[path])alias.push({path,canonical:base+"eventi/"+coppia.conserva[2]+".html",title:"Evento in revisione"});
   if(dest&&!files[path]&&!alias.some(x=>x.path===path)&&(coppia.sempreAlias||seen.has(coppia.rinvia[2])||precedenti.includes(path.slice(7))))
     alias.push({path,canonical:dest.url,title:CsfEventTools.titoloVisibile(dest.ev)});
 }
 // Il corso di tango era erroneamente pubblicato come intervallo giornaliero.
 // Non cambiare il vecchio URL e non scegliere automaticamente una lezione passata.
 {
   const path="eventi/cerignola-2027-01-14-corso-di-tango-argentino.html";
   const fonte="https://romateatrocinema.it/?mec-events=corso-di-tango-argentino&occurrence=2027-01-13";
   const lezioni=rows.filter(x=>x.ev.fonteUrl===fonte&&x.ev.citta==="Cerignola"&&
     slug(x.ev.titolo)==="corso-di-tango-argentino"&&x.ev.dataInizio===x.ev.dataFine&&x.ev.dataInizio>=oggi)
     .sort((a,b)=>a.ev.dataInizio.localeCompare(b.ev.dataInizio));
   if(!files[path]&&(precedenti.includes(path.slice(7))||lezioni.length)){
     const prossima=lezioni[0];
     files[path]=layout("Corso di tango argentino · Calendario corretto",
       "Il corso si svolge in appuntamenti settimanali, non tutti i giorni.",base+path,
       '<h1>Corso di tango argentino</h1><p>Il vecchio intervallo non rappresentava le singole lezioni.</p>'+
       (prossima?'<p><a href="'+esc(prossima.url)+'">Prossima lezione in agenda · '+esc(quando(prossima.ev))+'</a></p>':'<p>Consulta la fonte per eventuali nuovi appuntamenti.</p>')+
       '<p><a href="'+esc(fonte)+'">Fonte Roma Teatro</a> · <a href="'+base+'eventi/cerignola.html">Agenda di Cerignola</a></p>',"","",false);
   }
 }
 // URL già condivisi per le due rettifiche del 22 dicembre, anche dopo un nuovo ciclo.
 for(const [oldId,newId,fonte] of [
   ["foggia-2026-12-31-capodanno-in-piazza-cavour-musica-e-dj-set","foggia-2026-12-30-salmo-dj-set-concerto-di-fine-anno","https://www.pmeventiconcerti.it/eventi_2025/salmo-dj-set-foggia-30-dicembre-2026/"],
   ["barletta-2026-12-31-barletta-capodanno-al-curci-dado-angelo-mellone-e-andrea-perroni","barletta-2026-12-31-capodanno-al-curci-dado-angelo-mellone-e-andrea-perroni","https://www.pugliaculture.it/evento/il-ripetente-mezzanotte-dautore/"],
   ["foggia-2026-12-31-capodanno-in-piazza-cavour-musica-e-dj-set","foggia-2026-12-30-salmo-in-concerto-in-piazza-cavour","https://www.comune.foggia.it/s3/2821/allegati/programma-natale-a-foggia-2026.pdf"],
   ["foggia-2026-12-30-salmo-dj-set-concerto-di-fine-anno","foggia-2026-12-30-salmo-in-concerto-in-piazza-cavour","https://www.comune.foggia.it/s3/2821/allegati/programma-natale-a-foggia-2026.pdf"],
   ["manfredonia-2027-02-28-manfredonia-arlecchino-luana-gramegna","manfredonia-2027-02-28-arlecchino-luana-gramegna","https://iltaccodibacco.it/puglia/eventi/335523.html"],
   ["andria-2027-05-16-andria-eleazaro-rossi-kamikaze","andria-2027-05-16-eleazaro-rossi-kamikaze","https://iltaccodibacco.it/puglia/eventi/338059.html"]
 ]){
   const dest=rows.find(x=>CsfEventTools.id(x.ev)===newId&&x.ev.fonteUrl===fonte),path="eventi/"+oldId+".html";
   if(dest&&!files[path]&&!alias.some(x=>x.path===path))alias.push({path,canonical:dest.url,title:CsfEventTools.titoloVisibile(dest.ev)});
 }
 // URL presenti nelle sitemap di dicembre con la città ripetuta nel titolo.
 // Solo corrispondenze verificate. Il 12 marzo il vecchio titolo era troncato.
 const dalla="Teatro Comunale Lucio Dalla";
 const tacco=id=>"https://iltaccodibacco.it/puglia/eventi/"+id+".html";
 for(const [comune,giorno,sede,titolo,fonte,{storico=titolo,fine=giorno}={}] of [
   ["barletta","2027-01-01","Saint Patrick Irish Pub","she-s-a-rainbow-live-bluesrock",tacco(341294)],
   ["foggia","2027-01-02","Teatro dei limoni","viaggio-nel-paese-delle-meraviglie",tacco(332949),{fine:"2027-01-06"}],
   ["foggia","2027-01-05","Teatro Umberto Giordano","tombolata-musicale-valerio-lundini-i-vazzanikki",tacco(332990)],
   ["manfredonia","2027-01-08",dalla,"lu-baciu-santu-mors-resextensa",tacco(335516)],
   ["manfredonia","2027-01-13",dalla,"la-bambola-e-la-bambina",tacco(335517)],
   ["manfredonia","2027-01-15",dalla,"lisistrata-lella-costa","https://www.bottegadegliapocrifi.it/stagione/lisistrata/"],
   ["manfredonia","2027-01-29",dalla,"femina-michele-abbondanza-e-antonella-bertoni",tacco(335520)],
   ["manfredonia","2027-02-04",dalla,"antigone-roberto-latini",tacco(335521)],
   ["barletta","2027-02-28","Teatro Curci","questione-di-feeling",tacco(331499)],
   ["manfredonia","2027-03-01",dalla,"arlecchino",tacco(335525)],
   ["manfredonia","2027-03-10",dalla,"lenor-nunzia-antonino",tacco(335526),{fine:"2027-03-11"}],
   ["manfredonia","2027-03-12",dalla,"arrivano-i-dunque-avannotti-sole-blu-e-la-storia-della-giovane-saracinesca-ales",tacco(335527),
     {storico:"arrivano-i-dunque-avannotti-sole-blu-e-la-storia-della-giovane-sarac"}],
   ["manfredonia","2027-03-15",dalla,"nini-e-la-balena",tacco(335528)],
   ["manfredonia","2027-03-20",dalla,"dittico-africano-c-era-una-volta-l-africa-racconto-personale",tacco(335529)],
   ["manfredonia","2027-03-21",dalla,"la-bicicletta-rossa",tacco(335530)],
   ["manfredonia","2027-04-01",dalla,"h-amleto-tonio-de-nitto-e-fabio-tinella",tacco(335531)],
   ["manfredonia","2027-04-04",dalla,"smile-un-sorriso-e-forse-una-lacrima",tacco(335532)],
   ["manfredonia","2027-04-05",dalla,"smile-un-sorriso-e-forse-una-lacrima",tacco(335533)],
   ["manfredonia","2027-04-08",dalla,"l-angelo-del-focolare-emma-dante",tacco(335534)]
 ]){
   const prefisso="eventi/"+comune+"-"+giorno+"-";
   const path=prefisso+comune+"-"+storico+".html";
   if(files[path]||alias.some(a=>a.path===path))continue;
   const dest=rows.find(r=>r.path===prefisso+titolo+".html"&&r.ev.fonteUrl===fonte&&
     r.ev.luogo===sede&&r.ev.dataInizio===giorno&&r.ev.dataFine===fine);
   if(dest)alias.push({path,canonical:dest.url,title:CsfEventTools.titoloVisibile(dest.ev)});
 }
 // Permalink Mercadante già pubblicati: stessi spettacoli, sede, date e fonti verificate.
 // Rinvio soltanto verso una scheda attiva e univoca, senza modificare ID, dati o sitemap.
 for(const gruppo of [
    {
      "ids": [
        "cerignola-2027-01-20-cerignola-basta-un-filo-di-rossetto-barbara-foria",
        "cerignola-2027-01-20-basta-un-filo-di-rossetto-barbara-foria"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331609.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-01-29-cerignola-mio-sempre-mio-andrea-sergio-rubini",
        "cerignola-2027-01-29-mio-sempre-mio-andrea-sergio-rubini"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331610.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-02-02-cerignola-c-era-una-volta-l-africa-bottega-degli-apocrifi",
        "cerignola-2027-02-02-c-era-una-volta-l-africa-bottega-degli-apocrifi"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331617.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-02-23-cerignola-la-mandragola-massimo-venturiello-e-maurizio-micheli",
        "cerignola-2027-02-23-la-mandragola-massimo-venturiello-e-maurizio-micheli"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331611.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-03-05-cerignola-l-arrago-storia-di-una-baby-gang-teatri-di-bari",
        "cerignola-2027-03-05-l-arrago-storia-di-una-baby-gang-teatri-di-bari"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331618.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-03-16-cerignola-malinconico-moderatamente-felice-massimiliano-gallo",
        "cerignola-2027-03-16-malinconico-moderatamente-felice-massimiliano-gallo"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331612.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-04-02-cerignola-ripetizioni-d-amore-ditemi-se-ho-capito-bene-angelo-mellone",
        "cerignola-2027-04-02-ripetizioni-d-amore-ditemi-se-ho-capito-bene-angelo-mellone",
        "cerignola-2027-04-02-ripetizioni-d-amore-ditemi-se-ho-capito-bene"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331613.html",
        "https://www.pugliaculture.it/evento/ripetizioni-damore-ditemi-se-ho-capito-bene/"
      ]
    },
    {
      "ids": [
        "cerignola-2027-04-14-cerignola-come-il-brutto-anatroccolo-crest",
        "cerignola-2027-04-14-come-il-brutto-anatroccolo-crest"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331619.html"
      ]
    },
    {
      "ids": [
        "cerignola-2027-05-06-cerignola-l-uomo-dal-fiore-in-bocca-gianni-ciardo-e-franco-ferrante",
        "cerignola-2027-05-06-l-uomo-dal-fiore-in-bocca-gianni-ciardo-e-franco-ferrante",
        "cerignola-2027-05-06-l-uomo-dal-fiore-in-bocca"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331615.html",
        "https://www.pugliaculture.it/evento/luomo-dal-fiore-in-bocca/"
      ]
    },
    {
      "ids": [
        "cerignola-2027-04-17-cerignola-kaos-la-vita-e-quantica-luca-perri",
        "cerignola-2027-04-17-kaos-la-vita-e-quantica-luca-perri",
        "cerignola-2027-04-17-la-vita-e-quantica"
      ],
      "source": [
        "https://iltaccodibacco.it/puglia/eventi/331614.html",
        "https://www.pugliaculture.it/evento/la-vita-e-quantica/"
      ]
    }
  ]){
   const matches=rows.filter(x=>gruppo.ids.includes(CsfEventTools.id(x.ev))&&gruppo.source.includes(x.ev.fonteUrl)&&
     x.ev.citta==="Cerignola"&&x.ev.dataInizio===x.ev.dataFine&&
     ["teatro mercadante","teatro comunale s mercadante"].includes(CsfEventTools.norm(x.ev.luogo)));
   if(matches.length!==1)continue;
   const dest=matches[0];
   for(const id of gruppo.ids){
     const path="eventi/"+id+".html";
     if(!files[path]&&!alias.some(x=>x.path===path))alias.push({path,canonical:dest.url,title:CsfEventTools.titoloVisibile(dest.ev)});
   }
 }
 for(const a of alias){files[a.path]=`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><link rel="canonical" href="${esc(a.canonical)}"><meta http-equiv="refresh" content="0;url=${esc(a.canonical)}"><title>${esc(a.title)}</title></head><body><p>Evento unificato: <a href="${esc(a.canonical)}">apri la scheda aggiornata</a>.</p></body></html>\n`;}
 const dataOrdine=ev=>(ev.dataInizio<oggi?oggi:ev.dataInizio)+"T"+(CsfEventTools.fasciaOraria(ev)?.[0]||"23:59");
 rows.sort((a,b)=>dataOrdine(a.ev).localeCompare(dataOrdine(b.ev))||
   (distanza(a.ev)??Infinity)-(distanza(b.ev)??Infinity)||a.ev.titolo.localeCompare(b.ev.titolo,"it"));
 const fmt=v=>new Intl.DateTimeFormat("it-IT",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(v+"T12:00:00Z"));
 const programma=({ev})=>Date.parse(ev.dataFine)-Date.parse(ev.dataInizio)>=7*86400000;
 const lista=(items,dal="")=>'<ul class="cards">'+items.map(x=>{
   const ev=x.ev,poster=safe(CsfEventTools.publicAsset(ev.locandinaUrl)),cost=prezzoLista(ev),km=distanza(ev),orario=CsfEventTools.intervalloEvento(ev);
   const incerta=dataDaConfermare(ev),nottePrecedente=ev.dataInizio<(dal||oggi)&&notteSingola(ev);
   const dataLista=!incerta&&!nottePrecedente&&dal&&ev.dataInizio<dal?dal:ev.dataInizio;
   const [giorno,...orari]=quando(ev).split(" · ");
   const dataLabel=incerta?"Data da confermare · "+giorno:nottePrecedente?"Appuntamento previsto il "+fmt(ev.dataInizio)+(orario?.end?"":" · Fine non confermata"):dataLista===ev.dataInizio?(ev.dataInizio<oggi&&ev.dataFine>=oggi?"In corso · ":"")+giorno:"In corso fino a "+fmt(ev.dataFine);
   const mese=new Intl.DateTimeFormat("it-IT",{month:"short",timeZone:"UTC"}).format(new Date(dataLista));
   const segno=incerta?'<span class="date-tile" aria-hidden="true"><b>?</b>data</span>':`<span class="date-tile" aria-hidden="true"><b>${dataLista.slice(8)}</b>${esc(mese)}</span>`;
   const oraCard=incerta?"":CsfEventTools.fasciaOraria(ev)?.[0]||"";
   const tempoCard=incerta?"":nottePrecedente?ev.dataInizio+(oraCard?"T"+oraCard:""):dataOrdine(ev);
   const notte=notteSingola(ev);
   const metadatiNotte=notte?(orario?.end?' data-night-end="'+esc(orario.end)+'"':' data-night-day="'+esc(ev.dataFine)+'"'):"";
   const foto=poster?`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="${esc(poster)}">`:"";
   const testo=programma(x)?"Programma su più giorni. Verifica le singole aperture prima di partire.":String(ev.descrizione||"").match(/^.{25,165}?[.!?](?=\s|$)/u)?.[0]||"";
   return `<li><a href="${esc(x.url)}"><strong>${esc(CsfEventTools.titoloVisibile(ev))}</strong><span hidden data-csf-card data-series="${esc(CsfEventTools.serie(ev))}" data-out="${dove(ev).startsWith("Fuori")}" data-city="${esc(ev.citta)}" data-category="${esc(ev.categoria||"Evento")}" data-evening="${CsfEventTools.evening(ev)}" data-start="${esc(ev.dataInizio)}" data-end="${esc(ev.dataFine)}" data-type="${esc(tipiCapodanno(ev))}" data-price="${cost.min??""}" data-distance="${Number.isFinite(km)?km:""}" data-hour="${esc(oraCard)}" data-time="${esc(tempoCard)}" data-archive="${!proponibile(ev)}"${metadatiNotte}></span><span class="art">${segno}${foto}</span>
     <span class="tag">${ev.inEvidenza?"★ In evidenza · ":""}${esc(ev.categoria||"Evento")}</span></a>
     <p class="csf-quando csf-list-meta"><span>${esc(dataLabel)}</span><span>${esc(orari.join(" · "))}</span><span>${esc(CsfEventTools.luogoVisibile(ev))}</span><b>${esc(ev.citta)}</b><span>${esc(dove(ev))}</span></p><p class="csf-list-cost">${esc(cost.label)}</p>
     ${testo?`<p class="muted">${esc(testo)}</p>`:""}
     <div class="actions csf-list-main-actions"><a class="btn" href="${esc(x.url)}">Dettagli</a>${salva(ev)}</div><details class="csf-list-more"><summary>Altre azioni</summary><div class="actions">${mappa(ev)}<button type="button" data-share hidden>Condividi</button>${fonte(ev)}<a class="btn" href="${esc(CsfEventTools.appEventUrl(ev,base))}">Apri l’app</a></div></details></li>`;
 }).join("")+"</ul>";
 // Suggerimenti realmente pertinenti: altri appuntamenti pubblicati nello stesso comune.
 for(const row of rows){
   const altri=rows.filter(x=>x.path!==row.path&&slug(x.ev.citta)===slug(row.ev.citta)&&proponibile(x.ev)).sort((a,b)=>a.ev.dataInizio.localeCompare(b.ev.dataInizio)).slice(0,3);
   const related=altri.length?`<section aria-label="Altri eventi a ${esc(row.ev.citta)}"><h2>Altri eventi a ${esc(row.ev.citta)}</h2>${lista(altri)}</section>`:"";
   files[row.path]=files[row.path].replace("<!--CSF_RELATED-->",()=>related);
 }
 // Risposte dirette basate solo sui dati pubblici, con date leggibili e link alla scheda.
 const todayRows=items=>items.filter(x=>proponibile(x.ev)&&CsfEventTools.overlaps(x.ev,oggi,oggi));
 const compact=items=>'<details><summary>Vedi elenco ('+items.length+')</summary><ul>'+items.map(x=>'<li><a href="'+esc(x.url)+'">'+esc(CsfEventTools.titoloVisibile(x.ev))+'</a> · '+esc(x.ev.citta)+' · '+esc(quando(x.ev))+' · '+esc(CsfEventTools.luogoVisibile(x.ev))+"</li>").join("")+"</ul></details>";
 const oggiBox=(items,heading,empty)=>{
   const active=todayRows(items);
   return "<section><h2>"+esc(heading)+"</h2>"+(active.length?"<p>"+esc(fmt(oggi))+" · "+active.length+(active.length===1?" appuntamento pubblicato.":" appuntamenti pubblicati.")+"</p>"+compact(active):"<p>"+esc(empty)+"</p>")+"</section>";
 };
 const prossimiBox=(items,heading)=>{
   const next=items.filter(x=>x.ev.dataInizio>oggi&&proponibile(x.ev)).sort((a,b)=>a.ev.dataInizio.localeCompare(b.ev.dataInizio)).slice(0,3);
   return next.length?"<section><h2>"+esc(heading)+"</h2>"+compact(next)+"</section>":"";
 };
 // Hub stabili: solo contenuto utile, mai pagine doorway per ogni combinazione città/categoria.
 const hubSpecs=[
   {id:"serate",label:"Serate e locali",title:"Serate e locali a Cerignola e dintorni",match:r=>CsfEventTools.evening(r.ev)},
   {id:"concerti",label:"Musica e concerti",title:"Concerti a Cerignola e dintorni",match:r=>/musica|concert/.test(slug(r.ev.categoria))},
   {id:"sagre",label:"Sagre e food",title:"Sagre a Cerignola e dintorni",match:r=>/sagr|food/.test(slug(r.ev.categoria))},
   {id:"famiglie",label:"Famiglie e bambini",title:"Eventi per bambini a Cerignola e dintorni",match:r=>/famigli|bambin/.test(slug(r.ev.categoria))},
   {id:"escursioni",label:"Natura ed escursioni",title:"Escursioni ed eventi nella natura vicino Cerignola",match:r=>/natura|escursion/.test(slug(r.ev.categoria))}
 ];
 const hubs=[],oldHubs=new Set(precedenti.filter(p=>/^hub-[a-z0-9-]+\.html$/.test(p)));
 const comuni=new Map();
 for(const row of rows)if(slug(row.ev.citta)!=="cerignola")comuni.set(slug(row.ev.citta),row.ev.citta);
 // Conserva le URL dei comuni già pubblicati anche durante periodi senza appuntamenti.
 for(const p of oldHubs){const m=p.match(/^hub-comune-([a-z0-9-]+)\.html$/);if(m&&!comuni.has(m[1]))comuni.set(m[1],m[1].split("-").map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(" "));}
 for(const [id,nome] of comuni)hubSpecs.push({id:"comune-"+id,label:"Eventi a "+nome,title:"Eventi a "+nome+" oggi e nei prossimi giorni",match:r=>slug(r.ev.citta)===id});
 const itemList=items=>jsonld({"@context":"https://schema.org","@type":"ItemList",itemListElement:items.map((x,i)=>({"@type":"ListItem",position:i+1,url:x.url,name:x.ev.titolo}))});
 for(const spec of hubSpecs){
   const items=rows.filter(spec.match),file="hub-"+spec.id+".html",path="eventi/"+file,url=base+path;
   const indexable=items.length>=3&&new Set(items.map(x=>x.ev.dataInizio)).size>=2;
   if(!indexable&&!oldHubs.has(file)&&spec.id!=="serate")continue;
   const introTesto=spec.id==="serate"
     ? "DJ set, musica dal vivo e altri appuntamenti nei locali. Scopri cosa c’è stasera a Cerignola, le prossime serate e le date nei comuni vicini."
     : "Appuntamenti pubblicati nell'agenda di Che Si Fa Cerignola. Apri la scheda per controllare date, indirizzi, disponibilità e fonti.";
   const desc=spec.id==="serate"?introTesto:breve(spec.title+": consulta gli appuntamenti in programma con date, luoghi, informazioni sull'accesso e fonti degli eventi.",155);
   const intro="<h1>"+esc(spec.title)+"</h1><p>"+esc(introTesto)+"</p>";
   const isCity=spec.id.startsWith("comune-");
   const focus=spec.id==="serate"?items.filter(x=>slug(x.ev.citta)==="cerignola"):items;
   const summary=oggiBox(spec.id==="serate"?focus.filter(x=>CsfEventTools.tonight(x.ev,oggi)):focus,spec.id==="serate"?"Serate a Cerignola oggi":"Appuntamenti di oggi",spec.id==="serate"?"Nessuna serata in città pubblicata per oggi. Consulta anche gli appuntamenti nei dintorni: l'agenda non comprende necessariamente tutte le iniziative.":"Non risultano appuntamenti pubblicati per oggi in questa sezione.");
   const next=prossimiBox(focus,spec.id==="serate"?"Prossime serate a Cerignola":"Prossimi appuntamenti");
   const nightlife=isCity?items.filter(x=>proponibile(x.ev)&&CsfEventTools.evening(x.ev)).sort((a,b)=>a.ev.dataInizio.localeCompare(b.ev.dataInizio)):[];
   const nightlifeSection=nightlife.length?"<section><h2>Serate, locali e discoteche a "+esc(spec.label.replace(/^Eventi a /,""))+"</h2>"+compact(nightlife.slice(0,8))+"</section>":"";
   const body=intro+filtriListe(items,'tema')+'<details><summary>Oggi e prossimi appuntamenti</summary>'+summary+next+nightlifeSection+"</details><h2>"+(isCity?"Calendario del comune":"Tutti gli appuntamenti della categoria")+"</h2>"+(items.length?lista(items):"<p>Non risultano appuntamenti pubblicati in questa sezione. Consulta l'agenda completa per le altre proposte.</p>")+'<p><a href="'+base+'eventi/weekend.html">Eventi del fine settimana</a> · <a href="'+base+'eventi/cerignola.html">Agenda di Cerignola</a></p>';
   files[path]=layout(breve(spec.title,60),desc,url,body,breadcrumbs([...crumbsAgenda,[spec.label,url]])+(items.length?itemList(items):""),"",indexable);
   if(indexable)hubs.push({url,label:spec.label});
 }
 const local=rows.filter(x=>x.ev.citta.toLowerCase()==="cerignola");
 const [ven,dom]=CsfEventTools.weekend(oggi);
 const dal=oggi>ven?oggi:ven;
 const weekend=rows.filter(x=>proponibile(x.ev)&&CsfEventTools.overlaps(x.ev,dal,dom));
 const puntuali=weekend.filter(x=>!programma(x)),lunghe=weekend.filter(programma);
 const weekendLocal=puntuali.filter(x=>slug(x.ev.citta)==="cerignola");
 const weekendDintorni=puntuali.filter(x=>slug(x.ev.citta)!=="cerignola");
 const weekendAgenda=(weekendLocal.length?"<h2>Questo weekend a Cerignola</h2>"+lista(weekendLocal,dal):"")+
   (weekendDintorni.length?"<h2>Questo weekend nei dintorni di Cerignola</h2>"+lista(weekendDintorni,dal):"")+
   (lunghe.length?"<h2>Programmi in corso</h2>"+lista(lunghe,dal):"");
 // Una sola pagina stagionale stabile, alimentata dai dati reali dell'archivio.
 const mese=Number(oggi.slice(5,7)),anno=Number(oggi.slice(0,4));
 const inStagione=mese>=10||(mese===1&&oggi.slice(8)==="01");
 const annoNuovo=mese===1?anno:anno+1;
 const fineAnno=(annoNuovo-1)+"-12-31",primoAnno=annoNuovo+"-01-01";
 const capodanno=inStagione?rows.filter(({ev})=>CsfEventTools.capodanno(ev,fineAnno,primoAnno)):[];
 const capPath="eventi/hub-capodanno.html",capUrl=base+capPath;
 const capIndex=capodanno.length>=2;
 { // URL stagionale stabile, anche senza eventi: noindex quando non indicizzabile.
   const titolo="Capodanno "+annoNuovo+" a Cerignola e dintorni";
   const locali=capodanno.filter(x=>slug(x.ev.citta)==="cerignola");
   const dintorni=capodanno.filter(x=>slug(x.ev.citta)!=="cerignola"&&Number.isFinite(distanza(x.ev))&&distanza(x.ev)<=50);
   const esterni=capodanno.filter(x=>!locali.includes(x)&&!dintorni.includes(x));
   const ordine=(a,b)=>dataOrdine(a.ev).localeCompare(dataOrdine(b.ev))||(distanza(a.ev)??Infinity)-(distanza(b.ev)??Infinity)||a.ev.citta.localeCompare(b.ev.citta,"it");
   const body="<h1>"+esc(titolo)+"</h1><p>Cenoni, veglioni, feste, concerti e pranzi di Capodanno del 31 dicembre e 1° gennaio con data confermata. Prima Cerignola, poi entro 50 km e infine le proposte fuori raggio o con distanza da verificare. Le date non confermate restano nell’agenda generale.</p><p>"+capodanno.length+" eventi pubblicati.</p><p data-csf-countdown=\""+esc(fineAnno)+"\" hidden></p>"+filtriListe(capodanno,"capodanno")+
     "<h2>Capodanno a Cerignola</h2>"+(locali.length?lista(locali.sort(ordine)):"<p>Al momento non risultano appuntamenti pubblicati per Capodanno in città. L'agenda non comprende necessariamente tutte le iniziative.</p>")+
     "<h2>Capodanno nei dintorni (entro 50 km)</h2>"+(dintorni.length?lista(dintorni.sort(ordine)):"<p>Al momento non risultano appuntamenti pubblicati nei dintorni.</p>")+(esterni.length?"<h2>Fuori raggio o distanza da verificare</h2>"+lista(esterni.sort(ordine)):"")+
     '<p><a href="'+base+'eventi/">Consulta tutti gli eventi</a> · <a href="'+base+'?installa=1" data-csf-install>Installa l’app</a></p>';
   files[capPath]=layout(titolo,"Cenoni, veglioni, feste e pranzi di Capodanno "+annoNuovo+" a Cerignola e nei comuni vicini: date, luoghi e fonti degli appuntamenti pubblicati.",capUrl,body,breadcrumbs([...crumbsAgenda,["Capodanno",capUrl]])+(capodanno.length?itemList(capodanno):""),"",capIndex);
   if(capIndex)hubs.push({url:capUrl,label:"Capodanno "+annoNuovo+" · cenoni, feste e pranzi"});
 }
 const navTemi=hubs.filter(h=>h.url===base+"eventi/hub-serate.html"||h.url===capUrl).map(h=>' · <a href="'+esc(h.url)+'">'+esc(h.url===capUrl?"Capodanno "+annoNuovo+" a Cerignola":"Serate e locali a Cerignola")+'</a>').join("");
 const nav=`<p><a href="${base}eventi/cerignola.html">Eventi a Cerignola</a> · <a href="${base}eventi/weekend.html">Cosa fare nel weekend</a>${navTemi}</p>`;
 const staseraVicino=rows.filter(x=>slug(x.ev.citta)!=="cerignola"&&proponibile(x.ev)&&CsfEventTools.evening(x.ev)&&CsfEventTools.tonight(x.ev,oggi)).slice(0,6);
 const alternativeStasera=staseraVicino.length?"<section><h2>Serate di oggi nei dintorni di Cerignola</h2>"+compact(staseraVicino)+"</section>":"";

 const navHub=hubs.length?`<details aria-label="Esplora per argomento o comune"><summary>Esplora gli eventi per argomento e comune</summary><ul>${hubs.map(h=>`<li><a href="${esc(h.url)}">${esc(h.label)}</a></li>`).join("")}</ul></details>`:"";
 const localBody="<h1>Eventi a Cerignola: cosa fare in città</h1><p>Agenda locale con appuntamenti pubblicati e verificabili tramite le rispettive fonti. Gli eventi di oggi e dei prossimi giorni sono elencati con luogo e data.</p>"+filtriListe(local,"comune")+"<details><summary>Oggi e prossimi appuntamenti</summary>"+oggiBox(local,"Cosa fare oggi a Cerignola","Non risultano eventi pubblicati in città per oggi. L'agenda potrebbe non comprendere tutte le iniziative locali.")+oggiBox(local.filter(x=>CsfEventTools.tonight(x.ev,oggi)),"Cosa fare stasera a Cerignola","Non risultano serate pubblicate in città per oggi. Consulta le prossime date e gli eventi nei dintorni.")+alternativeStasera+prossimiBox(local,"Prossimi appuntamenti in città")+"</details><h2>Calendario degli eventi di Cerignola</h2>"+(local.length?lista(local):"<p>Non risultano appuntamenti locali nel calendario pubblico. Consulta l'agenda completa o segnala un evento dall'app.</p>")+nav;
 const weekendBody="<h1>Cosa fare a Cerignola e dintorni nel weekend</h1><p><strong>"+esc(fmt(dal))+(dal===dom?"":" – "+esc(fmt(dom)))+"</strong></p><p>Appuntamenti del fine settimana ancora in programma. Controlla orari, prezzi e disponibilità nella scheda dell'evento.</p><p data-csf-current-count>"+weekend.length+" eventi pubblicati.</p>"+filtriListe(weekend,"weekend",[ven,new Date(Date.parse(ven)+86400000).toISOString().slice(0,10),dom].filter(d=>d>=dal))+(weekend.length?weekendAgenda+'<section><h2>Condividi il weekend</h2><p>Invia agli amici una selezione del programma del fine settimana.</p><button type="button" id="csf-share-weekend" data-share-text="'+esc(CsfEventTools.weekendDigest(puntuali.map(x=>x.ev),oggi))+'" hidden>Condividi weekend</button> <a class="btn" href="'+base+'?vista=weekend&amp;installa=1" data-csf-install>Apri e installa l’app</a></section>':"<p>Non risultano ancora eventi confermati per questo fine settimana nell'archivio pubblico. Consulta i prossimi appuntamenti nell'agenda completa.</p>")+nav;
 files["eventi/cerignola.html"]=layout("Eventi a Cerignola oggi e nei prossimi giorni","Scopri gli appuntamenti in programma a Cerignola: serate, concerti, attività e iniziative locali con date, luoghi e link alle fonti.",base+"eventi/cerignola.html",localBody,breadcrumbs([...crumbsAgenda,["Cerignola",base+"eventi/cerignola.html"]])+itemList(local),"",local.length>0);
 files["eventi/weekend.html"]=layout("Weekend "+dal.slice(8)+"/"+dal.slice(5,7)+(dal===dom?"":"–"+dom.slice(8)+"/"+dom.slice(5,7))+" a Cerignola e dintorni","Scopri cosa fare nel fine settimana tra Cerignola e dintorni: serate, discoteche, concerti e appuntamenti in programma con date, luoghi e fonti.",base+"eventi/weekend.html",weekendBody,breadcrumbs([...crumbsAgenda,["Weekend",base+"eventi/weekend.html"]])+itemList(weekend),"",weekend.length>0);
 const inProgramma=rows.filter(x=>proponibile(x.ev));
 const inProgrammaLocal=inProgramma.filter(x=>local.includes(x));
 const sezioni=[
   ["Oggi a Cerignola",inProgrammaLocal.filter(x=>x.ev.dataInizio<=oggi&&!programma(x))],
   ["Dintorni · oggi",inProgramma.filter(x=>!local.includes(x)&&x.ev.dataInizio<=oggi&&!programma(x))],
   ["Cerignola",inProgrammaLocal.filter(x=>x.ev.dataInizio>oggi&&!programma(x))],
   ["Dintorni",inProgramma.filter(x=>!local.includes(x)&&x.ev.dataInizio>oggi&&!programma(x))],
   ["Programmi su più giorni",inProgramma.filter(programma)],
   ["Date da confermare o appuntamenti previsti in precedenza",rows.filter(x=>!proponibile(x.ev))]
 ];
 const indice=sezioni.map(([titolo,gruppo],i)=>gruppo.length?"<h2>"+titolo+"</h2>"+lista(gruppo):i===0?"<p>Oggi a Cerignola non risultano singoli appuntamenti.</p>":"").join("");
 files["eventi/index.html"]=layout("Eventi a Cerignola e dintorni | Che Si Fa Cerignola","Consulta gli eventi in programma a Cerignola e nei comuni vicini: serate, concerti, sagre, escursioni e attività per famiglie.",base+"eventi/","<h1>Eventi a Cerignola e dintorni</h1><p>"+rows.length+" appuntamenti pubblicati.</p><p>Serate, concerti e attività in programma. Ordine: oggi a Cerignola, oggi nei dintorni, prossime date e programmi su più giorni. Le serie raggruppano più date senza ridurre il totale degli appuntamenti. Consulta i dettagli e le fonti disponibili.</p>"+nav+navHub+filtriListe(rows,"eventi")+indice+'<section><h2>Come funziona Che Si Fa Cerignola</h2><p>Agenda indipendente dedicata a Cerignola e ai comuni vicini. Le schede riportano data, luogo e collegamento alla fonte disponibile; gli appuntamenti provengono da fonti pubbliche e da segnalazioni del territorio. Gli organizzatori possono segnalare eventi dall’app. Per variazioni, disponibilità e prenotazioni consulta sempre la fonte indicata.</p><p><a href="'+base+'">Apri l’app e segnala un evento</a></p></section><p><a href="https://chesifacerignola.it/collabora.html">Informazioni per organizzatori, associazioni e stampa</a></p>',breadcrumbs(crumbsAgenda)+itemList(rows));
 // Feed RSS per lettori e aggregatori. GUID = pagina canonica; nessuna data di
 // pubblicazione inventata: le date degli appuntamenti sono nella descrizione.
 const xml=v=>esc(String(v??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,""));
 const rss=(name,file,items)=>'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>'+xml(name)+'</title><link>'+base+'eventi/</link><description>Appuntamenti futuri pubblicati da Che Si Fa Cerignola. Date e disponibilità da verificare sulla fonte indicata nella scheda.</description><language>it-IT</language><atom:link href="'+base+file+'" rel="self" type="application/rss+xml"/>'+items.slice(0,100).map(({ev,url})=>'<item><title>'+xml(CsfEventTools.titoloVisibile(ev)+" – "+ev.citta)+'</title><link>'+xml(url)+'</link><guid isPermaLink="true">'+xml(url)+'</guid><category>'+xml(ev.categoria||"Evento")+'</category><description>'+xml([quando(ev),CsfEventTools.luogoVisibile(ev)+", "+ev.citta,breve(ev.descrizione,300),"Consulta la scheda per fonte, variazioni e installazione gratuita dell’app."].filter(Boolean).join(" · "))+'</description></item>').join("\n")+'</channel></rss>\n';
 files["eventi/feed.xml"]=rss("Che Si Fa Cerignola – Eventi","eventi/feed.xml",rows);
 files["eventi/serate.xml"]=rss("Che Si Fa Cerignola – Serate e locali","eventi/serate.xml",rows.filter(x=>CsfEventTools.evening(x.ev)));
 // Un solo orario di Roma per la pagina, i dati strutturati e i calendari.
 const icsEsc=v=>String(v??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"").replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
 const icsDate=v=>v.replace(/-/g,"");
 const dayAfter=v=>{const d=new Date(v+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
 const fold=line=>{let parts=[],curr="",bytes=0;for(const ch of String(line)){const cp=ch.codePointAt(0),n=cp<128?1:cp<2048?2:cp<65536?3:4;if(bytes+n>75){parts.push(curr);curr=" "+ch;bytes=1+n;}else{curr+=ch;bytes+=n;}}parts.push(curr);return parts.join("\r\n");};
 const calendar=(name,items)=>["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Che Si Fa Cerignola//Agenda pubblica//IT","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:"+icsEsc(name),"X-WR-TIMEZONE:Europe/Rome","REFRESH-INTERVAL;VALUE=DURATION:PT6H","X-PUBLISHED-TTL:PT6H",...items.flatMap(({ev,url,path})=>[
   "BEGIN:VEVENT","UID:"+path.replace(/^eventi\//,"").replace(/\.html$/,"")+"@chesifacerignola",
   "DTSTAMP:"+icsDate(oggi)+"T000000Z",...(CsfEventTools.intervalloEvento(ev)?.ics||
     ["DTSTART;VALUE=DATE:"+icsDate(ev.dataInizio),"DTEND;VALUE=DATE:"+icsDate(dayAfter(ev.dataFine))]),
   "SUMMARY:"+icsEsc(CsfEventTools.titoloVisibile(ev)+" – "+ev.citta),"LOCATION:"+icsEsc(ev.indirizzoMappa&&!ev.indirizzoMappa.includes(CsfEventTools.luogoVisibile(ev))?CsfEventTools.luogoVisibile(ev)+" – "+ev.indirizzoMappa:ev.indirizzoMappa||CsfEventTools.luogoVisibile(ev)+", "+ev.citta),
   "DESCRIPTION:"+icsEsc([quando(ev),breve(ev.descrizione,400),"Accesso: "+prezzoLista(ev).label,"Verifica variazioni, orari e fonte nella scheda.",url].filter(Boolean).join("\n")),
   "URL:"+url,"TRANSP:TRANSPARENT","END:VEVENT"]),"END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
 for(const row of rows){
   // La data di creazione viene aggiunta al momento del download, non a ogni rigenerazione HTML.
   const ics=encodeURIComponent(calendar("Che Si Fa Cerignola – "+CsfEventTools.titoloVisibile(row.ev),[row]).replace(/^DTSTAMP:[^\r\n]*\r\n/m,""));
   files[row.path]=files[row.path].replace("<!--CSF_EVENT_ICS-->",()=>'<button type="button" data-csf-event-ics="'+esc(ics)+'" hidden>Aggiungi al calendario</button>');
 }
 const calendars=[
   ["calendario.ics","Tutti gli eventi",rows],
   ["calendario-cerignola.ics","Solo Cerignola",local],
   ["calendario-serate.ics","Serate e locali",rows.filter(x=>CsfEventTools.evening(x.ev))]
 ];
 for(const [file,label,items] of calendars)files["eventi/"+file]=calendar("Che Si Fa Cerignola – "+label,items);
 const calendarBody='<h1>Calendari di eventi di Cerignola e dintorni</h1><p><strong>'+rows.length+' eventi = '+local.length+' a Cerignola + '+(rows.length-local.length)+' nei dintorni e fuori raggio.</strong> Serate e locali comprende soltanto gli appuntamenti classificati Locali &amp; Serate con fascia serale o da confermare, escludendo eventi diurni, pranzi e attività per bambini. Le date delle serie contano singolarmente. Le esperienze senza data e i luoghi sono elenchi separati ed esclusi dal totale.</p><p>Scegli un calendario pubblico da sottoscrivere gratuitamente. Gli appuntamenti vengono aggiornati con l’archivio pubblico; i tempi di sincronizzazione dipendono dal servizio utilizzato. Gli orari confermati seguono il fuso italiano. Per le rassegne e gli appuntamenti senza un orario certo, consulta i dettagli nella descrizione.</p>'+calendars.map(([file,label,items])=>{
   const url=base+"eventi/"+file;
    const preview=items.filter(x=>proponibile(x.ev)).slice(0,3);
    return '<section><h2>📅 '+esc(label)+'</h2><p>'+items.length+' appuntamenti nell’archivio pubblico.</p><p><a class="btn" data-csf-calendar href="'+esc(url.replace("https://","webcal://"))+'">Sottoscrivi calendario</a> <a href="'+esc(url)+'" data-csf-calendar>Apri o scarica ICS</a> <button type="button" data-csf-copy-calendar="'+esc(url)+'" hidden>Copia indirizzo</button></p><p class="csf-calendar-copy-status" role="status"></p>'+(preview.length?'<h3>Prossimi appuntamenti</h3><ul>'+preview.map(x=>'<li><a href="'+esc(x.url)+'">'+esc(CsfEventTools.titoloVisibile(x.ev))+'</a> · '+esc(quando(x.ev))+'</li>').join("")+'</ul>':"")+'</section>';
 }).join("")+'<h2>Come aggiungerlo</h2><p>Apple Calendar: apri il collegamento di sottoscrizione. Google Calendar da computer: Altri calendari → Da URL, incolla l’indirizzo HTTPS. Outlook sul web: Aggiungi calendario → Sottoscrivi dal Web. Se scarichi il file e lo importi, sarà una copia e non si aggiornerà automaticamente.</p><p>Non sono incluse notifiche o prenotazioni. Il calendario non garantisce la disponibilità degli eventi; verifica sempre con l’organizzatore.</p><p><a class="btn" data-csf-install href="'+base+'?installa=1">Installa gratis l’app</a></p>';
 files["eventi/calendari.html"]=layout("Calendari eventi a Cerignola e dintorni","Sottoscrivi gratuitamente i calendari aggiornati di eventi a Cerignola, serate e appuntamenti nei dintorni.",base+"eventi/calendari.html",calendarBody,breadcrumbs([...crumbsAgenda,["Calendari",base+"eventi/calendari.html"]]));
 // Calendari sportivi delle società locali, separati dall'archivio degli eventi.
 // Le trasferte non diventano eventi locali e non incrementano i conteggi.
 const sport=require("./sport-calendario.json");
 const sportPath="eventi/sport.html",sportUrl=base+sportPath;
 const sportFonte=s=>'<a href="'+esc(safe(s))+'" target="_blank" rel="noopener noreferrer">Fonte ufficiale</a>';
 const teams=[sport.calcio,sport.volley,sport.podistica];
 const sportDate=d=>new Intl.DateTimeFormat("it-IT",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"));
 const sportBody=teams.map((team,i)=>{
   const records=team.incontri;
   const ids=new Set();
   if(!Array.isArray(records)||!safe(team.fonte)||!date(sport.verificatoIl))throw Error("Calendario sportivo non valido");
   for(const e of records){
     if(!date(e.data)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.ora)||!safe(e.fonte)||!e.id||ids.has(e.id)||!e.casa||!e.ospite||!e.luogo||typeof e.inCasa!=="boolean"||e.inCasa!==(e.casa===team.nome)||(e.casa!==team.nome&&e.ospite!==team.nome))throw Error("Incontro sportivo non valido");
     if(e.biglietti&&(!e.biglietti.nota||typeof e.biglietti.nota!=="string"||e.biglietti.nota.length>500||!safe(e.biglietti.fonte)||!safe(e.biglietti.restrizioniFonte)||!date(e.biglietti.verificatoIl)))throw Error("Informazioni biglietti non valide");
     ids.add(e.id);
   }
   const next=records.filter(e=>e.data>=oggi).sort((a,b)=>(a.data+a.ora).localeCompare(b.data+b.ora));
   const cards=next.map(e=>'<li class="sport-fixture" data-sport-date="'+esc(e.data)+'"><small class="muted">'+(e.inCasa?"IN CASA":"TRASFERTA")+' · '+esc(sportDate(e.data))+' · Ore '+esc(e.ora)+'</small><br><b>'+esc(e.casa)+' – '+esc(e.ospite)+'</b><br><span>'+esc(e.luogo)+'</span> · '+sportFonte(e.fonte)+(e.biglietti?'<p>'+esc(e.biglietti.nota)+'<br><a href="'+esc(safe(e.biglietti.fonte))+'" target="_blank" rel="noopener noreferrer">Nota del club riportata dalla stampa</a> · <a href="'+esc(safe(e.biglietti.restrizioniFonte))+'" target="_blank" rel="noopener noreferrer">Indicazioni ONMS</a><br><small>Informazioni verificate il '+esc(sportDate(e.biglietti.verificatoIl))+'</small></p>':'')+'</li>');
   return '<section class="sport-team" id="'+["audace","volley","podistica"][i]+'"><h2>'+esc(team.nome)+'</h2>'+ (team.campionato?'<p class="muted">'+esc(team.campionato)+'</p>':"")+
     (next.length?'<p class="sport-next-label"><strong>Prossimo appuntamento</strong></p><ul class="sport-fixtures sport-next">'+cards[0]+'</ul>'+(cards.length>1?'<details><summary>Altre '+(cards.length-1)+' partite in programma</summary><ul class="sport-fixtures">'+cards.slice(1).join("")+'</ul></details>':""):'<p>Al momento non risultano prossime gare verificate per questa società. Il calendario viene integrato man mano che le date sono confermate.</p>')+
     '<p>'+sportFonte(team.fonte)+(team.impiantoFonte?' · <a href="'+esc(safe(team.impiantoFonte))+'" target="_blank" rel="noopener noreferrer">Impianto e contatti</a>':"")+(team.sito?' · <a href="'+esc(safe(team.sito))+'" target="_blank" rel="noopener noreferrer">Informazioni società</a>':"")+'</p></section>';
 }).join("");
 const sportStyle='<style>.sport-team h2{margin-top:0}.sport-next-label{margin:.5rem 0}.sport-fixtures{padding:0;list-style:none;margin:.5rem 0}.sport-fixtures .sport-fixture{padding:.75rem .85rem;margin:.5rem 0;border:1px solid #c7d6e9;border-radius:12px;background:var(--card,#f6f9fd);overflow-wrap:anywhere}.sport-next .sport-fixture{border-left:4px solid #d5ab59}.sport-fixture small{display:block;font-weight:650;font-size:.81rem}.sport-fixture>b{line-height:1.35}.sport-fixture a{font-size:.87rem;font-weight:650}.sport-team details summary{cursor:pointer;padding:.35rem 0}.sport-team{scroll-margin-top:12px}</style>';
 const sportIntro='<h1>Sport a Cerignola: partite e gare</h1><p>Segui le prossime partite dell’Audace Cerignola, della Enzo FLV Cerignola e le gare della Podistica Santo Stefano. Calendari ufficiali consultati il <time datetime="'+esc(sport.verificatoIl)+'">'+esc(sportDate(sport.verificatoIl))+'</time>.</p><nav class="tabs" aria-label="Società sportive"><a href="#audace">Calcio</a><a href="#volley">Volley</a><a href="#podistica">Podismo</a></nav><p class="muted">Orari soggetti a variazioni: controlla le fonti prima di partire. Biglietti e modalità di accesso non sono indicati se non verificati. Le trasferte sono separate dal conteggio dell’agenda locale. Pagina indipendente, non ufficiale delle società.</p>';
 files[sportPath]=layout("Sport a Cerignola | Audace, FLV e Podistica Santo Stefano","Prossime partite dell’Audace Cerignola e della Enzo FLV: date, orari, casa e trasferta. Gare della Podistica Santo Stefano, fonti ufficiali e aggiornamenti.",sportUrl,sportIntro+sportBody+'<p><a class="btn" href="'+base+'?segnala=1">Segnala una gara o un evento sportivo</a></p>',breadcrumbs([...crumbsAgenda,["Sport a Cerignola",sportUrl]])+sportStyle);
 const urls=[base,base+"collabora.html",base+"eventi/calendari.html",base+"eventi/",sportUrl,...(local.length?[base+"eventi/cerignola.html"]:[]),...(weekend.length?[base+"eventi/weekend.html"]:[]),...hubs.map(x=>x.url),...rows.map(x=>x.url)];
 files["sitemap.xml"]='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`  <url><loc>${esc(u)}</loc></url>`).join("\n")+"\n</urlset>\n";
 if(typeof onCanonical==="function")onCanonical(rows.map(row=>row.ev));
 return files;
}
// Lastmod indica una modifica reale del documento, non l'ora dell'esecuzione.
genera.conLastmod=function(files,precedente,leggi,oggi){
 const vecchi=new Map([...String(precedente||"").matchAll(/<url><loc>([^<]+)<\/loc><lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod><\/url>/g)].map(m=>[m[1],m[2]]));
 files["sitemap.xml"]=files["sitemap.xml"].replace(/<url><loc>([^<]+)<\/loc><\/url>/g,(m,url)=>{
   if(url===base)return m;
   const path=url.slice(base.length)+(url.endsWith("/")?"index.html":"");
   if(!Object.hasOwn(files,path))return m;
   const old=leggi(path);
   // La data tecnica del filtro cambia a mezzanotte, non è un aggiornamento editoriale.
   const comparabile=html=>typeof html==="string"?html.replace(/(<form data-csf-list-filters data-mode="[^"]+" data-today=")\d{4}-\d{2}-\d{2}(")/g,"$1$2"):html;
   const lastmod=comparabile(old)!==comparabile(files[path])?oggi:vecchi.get(url);
   return lastmod?`<url><loc>${url}</loc><lastmod>${lastmod}</lastmod></url>`:m;
 });
 return files;
};
genera.politicaProposte=politicaProposte;
module.exports = genera;
genera.scrivi=function(files,oggi){
 const fs=require("node:fs"),path=require("node:path");
 const leggi=p=>{try{return fs.readFileSync(p,"utf8")}catch(_){return ""}};
 genera.conLastmod(files,leggi("sitemap.xml"),leggi,oggi);
 // Prima di scrivere o eliminare pagine, verifica l'integrità degli URL pubblici.
 const urls=[...files["sitemap.xml"].matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 if(new Set(urls).size!==urls.length)throw Error("URL duplicati nella sitemap");
 for(const url of urls){
   if(url===base)continue;
   if(!url.startsWith(base))throw Error("URL esterno nella sitemap: "+url);
   const p=url.slice(base.length)+(url.endsWith("/")?"index.html":"");
   const pagina=files[p]||(p==="collabora.html"?leggi(p):"");
   if(!pagina||!pagina.includes('<link rel="canonical" href="'+url+'">')||pagina.includes('name="robots" content="noindex,follow"'))throw Error("Pagina SEO incoerente: "+p);
 }
 fs.mkdirSync("eventi",{recursive:true});
 for(const name of fs.readdirSync("eventi"))if(name.endsWith(".html")&&!Object.hasOwn(files,"eventi/"+name))fs.unlinkSync(path.join("eventi",name));
 for(const [name,content] of Object.entries(files))fs.writeFileSync(name,content);
 console.log("Pagine eventi generate:",Object.keys(files).length-7);
};
if(require.main===module)require("./scripts/genera-archivio-pubblico.cjs").main().catch(()=>{console.error("Archivio pubblico non aggiornato: verifica fallita.");process.exitCode=1;});
