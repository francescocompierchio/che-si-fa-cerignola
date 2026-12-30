"use strict";
function strumenti(){
 const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const slug=v=>norm(v).replace(/ /g,"-");
 // Solo presentazione: chiavi, permalink e deduplicazione conservano il titolo originale.
 const titoliBrevi=new Map([
   ["https://www.cerignolaviva.it/notizie/il-marconi-apre-le-porte-alle-famiglie-open-day-il-16-e-17-dicembre/", "Open day della scuola dell’infanzia Marconi"],
   ["https://www.andriaviva.it/notizie/torna-la-musica-e-vita-il-20-dicembre-due-concerti-per-il-calcit-ad-andria/", "La musica è vita – Due concerti per il CALCIT"],
   ["https://www.barlettaviva.it/notizie/concerto-di-largo-ariosto-del-5-gennaio-ci-sara-anna-tatangelo/", "Anna Tatangelo e Neja in concerto"],
   ["https://www.cerignolaviva.it/notizie/il-circo-delle-meraviglie-al-pala-dileo-un-ora-di-spettacolo-dedicata-ai-piu-piccoli/", "Il Circo delle Meraviglie al Pala Dileo"],
   ["https://iltaccodibacco.it/puglia/eventi/337971.html", "American Christmas Gospel – The Women of God e l’Orchestra ICO della Magna Grecia"],
   ["https://iltaccodibacco.it/puglia/eventi/340769.html", "VS – Leggende della musica con Supremo e Roberta Di Gregorio"],
   ["https://www.canosaviva.it/notizie/domani-presso-le-scuole-carella-e-giovanni-paolo-ii-ritorna-la-maratona-telethon/", "Maratona Telethon in piazza Ferrara"],
   ["https://www.traniviva.it/notizie/a-carmelita-arriva-il-villaggio-di-babbo-natale-una-serata-di-festa-per-grandi-e-piccini/", "Villaggio di Babbo Natale a Carmelita"],
   ["https://www.barlettaviva.it/notizie/abilia-apre-le-porte-a-barletta-il-29-dicembre-open-day-dedicato-alla-fisioterapia-e-al-benessere-della-colonna/", "Open day di Abìlia dedicato alla fisioterapia e al benessere della colonna"],
   ["https://iltaccodibacco.it/puglia/eventi/335527.html", "Arrivano i dunque – Alessandro Bergonzoni"],
   ["https://xceed.me/it/barletta/event/classic-saturday-sabato-19-dicembre-2026/255598", "Classic Saturday"],
   ["https://iltaccodibacco.it/puglia/eventi/340711.html", "DJ Fest – Day 1"],
   ["https://iltaccodibacco.it/puglia/eventi/340714.html", "DJ Fest – Day 3"],
   ["https://www.ticketsms.it/it/event/New-Years-Eve-Capodanno-2027-Bisceglie-Divine-Club-Invernale-31-12-2026", "Red Carpet – Capodanno al Divine Club"],
   ["https://2night.it/8ddcba-/capodanno-2026-atrio-22.html", "Black & White Party – Atrio22"],
   ["https://www.cerignolaviva.it/notizie/rocco-hunt-protagonista-del-concerto-finale-de-la-notte-fantastica-2026-a-cerignola/", "Rocco Hunt – La Notte Fantastica a Cerignola"],
   ["https://vivoeventi.com/prodotto/gran-cenone-di-capodanno-con-delitto-tettuccio-barletta/", "Gran Cenone di Capodanno con Delitto – Tettuccio"],
   ["https://vivoeventi.com/prodotto/gran-cenone-di-capodanno-con-delitto-da-italo-1966-foggia/", "Gran Cenone di Capodanno con Delitto – Da Italo 1966"]
 ]);
 function titoloVisibile(ev){
   if(titoliBrevi.has(ev?.fonteUrl))return titoliBrevi.get(ev.fonteUrl);
   const titolo=String(ev?.titolo??"").replace(/,([A-Za-zÀ-ÿ])/g,", $1");
   const separatore=titolo.indexOf("|");
   let out=separatore>=0&&norm(ev?.citta)&&norm(titolo.slice(0,separatore))===norm(ev.citta)&&titolo.slice(separatore+1).trim()?titolo.slice(separatore+1).trim():titolo;
   // Modifica solo la visualizzazione, non il permalink o l'identità di moderazione.
   if(ev?.citta==="Andria"&&ev.dataInizio==="2026-12-24"&&ev.dataFine===ev.dataInizio&&ev.luogo==="Officina San Domenico"&&ev.fonteUrl==="https://andria.news24.city/2026/12/19/al-via-il-sando-natale-di-officina-san-domenico/"&&norm(out)==="la sanda vigilia andrisound mat toni e amarena999")return "Sanda Vigilia – Andrisound, MAT|TONI e Amarena";
   if(ev?.fonteUrl==="https://xceed.me/it/barletta/event/venerdi-25-dicembre-natale-atrio22-con-deeza-peppe-dipace/252261")return "Natale Atrio22 – Deeza & Peppe Dipace";
   if(ev?.fonteUrl==="https://xceed.me/it/barletta/event/concerto-di-natale-con-ceralacca-live-aftershow-domenica-20-dicembre-2026/256316")return "Concerto di Natale con Ceralacca live e aftershow";
   if(ev?.fonteUrl==="https://www.andriaviva.it/notizie/apre-le-porte-il-villaggio-di-babbo-natale-poi-gli-open-day-e-il-concerto-in-cattedrale-entra-nel-vivo-il-natale-dell-i-c-jannuzzi-mons-di-donna-di-andria/")return "Open day – Scuola Mons. Di Donna";
   if(norm(out)==="concerto di natale"||norm(out)==="capodanno in piazza")out+=" – "+(ev.luogo||ev.citta);
   if(ev?.citta==="Cerignola"&&norm(out)==="biagio izzo finche giudice non ci separi")return "Biagio Izzo – Finché giudice non ci separi";
   // Gli estratti del raccoglitore possono terminare al carattere 85.
   if(ev.titolo?.length===85&&/\p{L}$/u.test(ev.titolo)&&!/[.!?]$/.test(out))
     out=out.replace(/\s+\S+$/u,"")+"…";
   return out.replace(/\bTHE PEAK\b/g,"The Peak").replace(/\bLA CASA DEL PERREO\b/g,"La Casa del Perreo")
     .replace(/\bKAMIKAZE\b/g,"Kamikaze").replace(/\bILLUMINA\b/g,"Illumina").replace("LUMA - NEW YEAR'S EVE","Luma – New Year’s Eve")
     .replace(/\s+/g," ");
 }
 function luogoVisibile(ev){
   const l=norm(ev?.luogo);
   if(l.replace(/ /g,"")==="atrio22")return "Atrio22";
   if(l==="divine club invernale"||l==="divine club")return "Divine Club";
   if(l==="centro storico"||l==="sala consiliare")return ev.luogo+" di "+ev.citta;
   if(!l||l==="pubblico")return "Luogo da confermare";
   return ev.luogo;
 }
 function prezzo(ev){
   const t=String(ev?.costo||"").replace(/\s+/g," ").trim();
   if(/^(?:gratis|gratuit[oa]|ingresso (?:libero|gratuito))$/i.test(t))return {label:"Gratis",min:0};
   // Il filtro riguarda l'ingresso. Mantieni visibili i limiti e gli eventuali extra.
   if(/^ingresso (?:libero|gratuito) (?:fino ad? esaurimento posti|al villaggio|· consumazioni con ticket)$/i.test(t))return {label:t,min:0};
   if(/^(?:ingresso (?:riservato ai soci|solo su invito)|biglietto in prevendita|pacchetto con pernottamento, tariffa da confermare)$/i.test(t))return {label:t,min:null};
   if(/^gratuit[oa]; alcuni incontri a numero chiuso$/i.test(t))return {label:"Gratis · alcuni incontri a numero chiuso",min:0};
   if(/^gratis (?:· |con )prenotazione obbligatoria$/i.test(t))return {label:"Gratis · prenotazione obbligatoria",min:0};
   if(/^gratis con prenotazione$/i.test(t))return {label:"Gratis · prenotazione per i posti a sedere",min:0};
   if(/^(?:gratis|gratuit[oa]|ingresso gratuito) su prenotazione$/i.test(t))return {label:"Gratis · su prenotazione",min:0};
   if(/^a pagamento · tutto esaurito$/i.test(t))return {label:"A pagamento · tutto esaurito",min:null};
   if(/^prezzo non indicato · contattare il locale$/i.test(t))return {label:"Prezzo su richiesta",min:null};
   if(/^(?:prezzo )?su richiesta\b/i.test(t))return {label:"Prezzo su richiesta",min:null};
   if(/^(?:a pagamento|ingresso a pagamento|consulta (?:la )?biglietteria)\b/i.test(t)&&!/\d+\s*€/.test(t))return {label:"A pagamento · importo da verificare",min:null};
   const euro=t.replace(/^(?:da )/i,"Da ").replace(/(\d)\.(\d{2})(?=\s*€)/g,"$1,$2").replace(/€\s*(\d+(?:[.,]\d+)?)/g,"$1 €").replace(/(\d)\s*(?:€|euro\b)/gi,"$1 €");
   if(/\d+\s*€/.test(euro)){
     const m=euro.match(/^(?:da )?(\d+(?:[.,]\d+)?)\s*€/i);
     return {label:euro,min:m?Number(m[1].replace(",",".")):null};
   }
   return {label:"Prezzo da verificare",min:null};
 }
 const key=ev=>[ev.tipoContenuto||"evento",ev.titolo||"",ev.citta||"",ev.dataInizio||"",ev.luogo||""].join("|").toLowerCase();
 // Normalizza i riferimenti alle locandine locali già salvati prima della migrazione.
 function publicAsset(value){
   const legacy="https://francescocompierchio.github.io/che-si-fa-cerignola/locandine/";
   return typeof value==="string"&&value.startsWith(legacy)
     ?"https://chesifacerignola.it/locandine/"+value.slice(legacy.length)
     :value;
 }
 const id=ev=>[slug(ev.citta),ev.dataInizio,slug(ev.titolo).slice(0,115)].join("-");
 const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 function overlaps(ev,start,end){return ev.tipoContenuto!=="esperienza"&&validDate(ev.dataInizio)&&validDate(ev.dataFine||ev.dataInizio)&&ev.dataInizio<=end&&(ev.dataFine||ev.dataInizio)>=start;}
 function weekend(oggi){const d=new Date(oggi+"T12:00:00Z"),day=d.getUTCDay(),shift=day===6?-1:day===0?-2:(5-day+7)%7;d.setUTCDate(d.getUTCDate()+shift);const start=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+2);return [start,d.toISOString().slice(0,10)];}
 function fonteNormalizzata(fonte){
   if(!fonte)return "";
   try {
     const url=new URL(fonte);
     if(!["http:","https:"].includes(url.protocol)||url.pathname==="/")return "";
     url.hostname=url.hostname.replace(/^www\./,"");
     return url.href;
   } catch { return ""; }
 }
 // Orari esclusivamente dal campo orario, senza interpretare i numeri nella descrizione.
 function fasciaOraria(ev){
   const t=String(ev.dataTesto||"").trim();
   if(/\b(?:da (?:confermare|definire|verificare|annunciare)|non (?:comunicato|indicato)|indicativ[oa]|circa)\b/i.test(t))return null;
   const m=t.match(/(?:^|·\s*|\b(?:ore|dalle|alle|inizio|start|h)\s*)([01]?\d|2[0-3])[:.]([0-5]\d)\b(?!\.\d)(?:\s*(?:alle|[–—-])\s*(?:ore\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\b)?/i);
   if(m)return [m[1].padStart(2,"0")+":"+m[2],m[3]?m[3].padStart(2,"0")+":"+m[4]:""];
   const ora=t.match(/\b(?:ore|dalle|inizio|start|h)\s*([01]?\d|2[0-3])(?=\s|$)/i);
   return ora?[ora[1].padStart(2,"0")+":00",""]:null;
 }
 const roma=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 function istanteRoma(giorno,ora){
   const wall=giorno+"T"+ora;
   const validi=["+01:00","+02:00"].map(offset=>wall+":00"+offset).filter(iso=>{
     const d=new Date(iso);
     if(!Number.isFinite(d.getTime()))return false;
     const p=Object.fromEntries(roma.formatToParts(d).map(x=>[x.type,x.value]));
     return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute===wall;
   });
   return validi.length===1?validi[0]:"";
 }
 function intervalloEvento(ev){
   const fascia=fasciaOraria(ev),inizio=ev.dataInizio,fine=ev.dataFine||inizio;
   if(/^(?:turni|repliche)\b/i.test(ev.dataTesto))return null;
   if(!fascia||!validDate(inizio)||!validDate(fine))return null;
   const [da,a]=fascia;
   const domani=new Date(Date.parse(inizio)+86400000).toISOString().slice(0,10);
   const oltreMezzanotte=a&&a<da;
   if(fine!==inizio&&!(fine===domani&&oltreMezzanotte&&da>="18:00"&&a<="06:00"))return null;
   const start=istanteRoma(inizio,da);
   if(!start)return null;
   const end=a&&a!==da?istanteRoma(oltreMezzanotte?domani:inizio,a):"";
   const utc=s=>new Date(s).toISOString().replace(/[-:]|\.\d{3}/g,"");
   return {start,end,ics:["DTSTART:"+utc(start),...(end?["DTEND:"+utc(end)]:[])]};
 }
 const formatoData=new Intl.DateTimeFormat("it-IT",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
 function dataCompleta(ev){
   const data=d=>formatoData.format(new Date(d+"T12:00:00Z"));
   const da=ev.dataInizio,a=ev.dataFine||da;
   const testo=String(ev.dataTesto||"").trim();
   const separatore=/\boppure\b/i.test(testo)?" oppure ":" – ";
   const giorni=data(da)+(da!==a?separatore+data(a):"");
   // Conserva fasce, turni, note di incertezza e orari oltre mezzanotte.
   const parti=testo.split(/\s*·\s*/);
   if(/^(?:dal\s|dall['’]|il\s|(?:lun|mar|mer|gio|ven|sab|dom)\S*\s+\d|\d{1,2}\s*[–-]\s*\d{1,2}\s+[a-z]|\d{1,2}°?\s+[a-z]|\d{4}-\d\d-\d\d|\d{1,2}[/.]\d{1,2}[/.]\d{2,4})/i.test(parti[0])&&!/^dalle\b/i.test(parti[0])){
     const ora=parti[0].search(/\b(?:ore|dalle|alle|inizio|start|h)\s*\d|\b\d{1,2}:\d\d\b|\borari(?:o)?\b/i);
     if(ora<0)parti.shift();else parti[0]=parti[0].slice(ora);
   }
   const note=parti.filter(Boolean).join(" · ").replace(/orario (?:di ingresso )?(?:non comunicato|da annunciare|da verificare|da confermare)/ig,"Orario da confermare");
   return giorni+(note?" · "+note.replace(/\bOrario (?:non comunicato|da annunciare|da verificare)\b/gi,"Orario da confermare"):"")+(!fasciaOraria(ev)&&!/\borari(?:o)?\b|\b\d{1,2}:\d\d\b/i.test(note)?" · Orario da confermare":"");
 }
 function incongruenzaGiorno(ev){
   if(!validDate(ev.dataInizio)||ev.dataInizio!==(ev.dataFine||ev.dataInizio))return "";
   const giorni=["domenica","lunedi","martedi","mercoledi","giovedi","venerdi","sabato"];
   const titolo=norm(ev.titolo).split(" ");
   const citati=giorni.filter(g=>titolo.includes(g));
   const previsto=giorni[new Date(ev.dataInizio+"T12:00:00Z").getUTCDay()];
   return citati.length&&!citati.includes(previsto)?citati.join("/")+" nel titolo, "+previsto+" nella data ("+ev.dataInizio+")":"";
 }
 function capodanno(ev,inizio,fine){
   if(!ev||ev.tipoContenuto==="esperienza"||!validDate(ev.dataInizio)||ev.dataInizio<inizio||ev.dataInizio>fine)return false;
   const ultimo=ev.dataFine||ev.dataInizio;
   const testo=[ev.titolo,ev.dataTesto,ev.descrizione].join(" ");
   if(/\b(?:giorno|data)\s+(?:e\s+orario\s+)?da\s+confermare\b/i.test(testo))return false;
   const blackWhite=norm(ev.citta)==="barletta"&&norm(ev.luogo).replace(/ /g,"")==="atrio22"&&norm(ev.titolo)==="black white party atrio 22"&&ev.fonteUrl==="https://2night.it/8ddcba-/capodanno-2026-atrio-22.html";
   return ultimo>=ev.dataInizio&&ultimo<=fine&&(blackWhite||/\b(?:capodanno|cenon[ei]|veglion[ei]|san silvestro|ultimo dell anno|fine anno|new year(?: s)?(?: eve| day)?|nye)\b/.test(norm([ev.titolo,ev.descrizione].join(" "))));
 }
 function duplicate(a,b){
 if(!a||!b||a.tipoContenuto==="esperienza"||b.tipoContenuto==="esperienza"||!norm(a.citta)||norm(a.citta)!==norm(b.citta)||!validDate(a.dataInizio)||a.dataInizio!==b.dataInizio||(a.dataFine||a.dataInizio)!==(b.dataFine||b.dataInizio))return false;
 // Confronta soltanto l'orario d'inizio dichiarato; non dedurre l'ora da date o descrizioni.
 const sa=fasciaOraria(a)?.[0]??null,sb=fasciaOraria(b)?.[0]??null;
 if(sa!==null&&sb!==null&&sa!==sb)return false;
 const ta=norm(titoloVisibile(a)),tb=norm(titoloVisibile(b));
 const la=norm(a.luogo),lb=norm(b.luogo);
 // Alias di sede documentati per Trani: confronto con la stessa fonte evento,
 // titolo principale e orario esplicito identici, non con una pagina generica.
 const gota=norm(a.citta)==="trani"&&[la,lb].every(l=>["gota","gota restaurant beach bar"].includes(l));
 if(gota&&sa!==null&&sa===sb&&[ta,tb].every(v=>/\bbillionaire night\b/.test(v))){
   const source=fonteNormalizzata(a.fonteUrl);
   if(source&&source===fonteNormalizzata(b.fonteUrl)&&source==="https://2night.it/8ddcba-/capodanno-2026-gota-trani.html")return true;
 }
 // Stessa sede, fonte specifica e ora. Rimuovi dal titolo soltanto il nome
 // della sede e le formule equivalenti verificate, mai artisti o numeri di turno.
 if(la&&la===lb&&sa!==null&&sa===sb){
   if(ta&&ta===tb)return true;
   const fonte=fonteNormalizzata(a.fonteUrl);
   if(fonte&&fonte===fonteNormalizzata(b.fonteUrl)){
     const programma=t=>(" "+t+" ").replace(" "+la+" "," ").trim()
       .replace(/\bdi san silvestro\b|\banche di domenica\b/g,"").replace(/ +/g," ").trim();
     const nome=programma(ta);
     if(nome.length>=8&&nome===programma(tb))return true;
   }
 }
 const sagraCanosa=ev=>norm(ev.citta)==="canosa di puglia" &&
   /\bsagra (?:della )?(?:sfogliatella|sfegghj[eè]te)\b/.test(norm(ev.titolo)) &&
   /\b(?:piazza vittorio veneto|villa comunale aldo moro)\b/.test(norm(ev.luogo));
 if(sagraCanosa(a)&&sagraCanosa(b))return true;
 const divineClub=norm(a.citta)==="bisceglie"&&[la,lb].every(l=>["divine club","divine club invernale","divinae follie"].includes(l));
 // Identità di biglietteria stabile: slug diversi, stesso ID, data e sede.
 const xceedId=ev=>{
   try{const u=new URL(ev.fonteUrl);return u.hostname.replace(/^www\./,"")==="xceed.me"?(u.pathname.match(/^\/[a-z]{2}\/[^/]+\/event\/[^/]+\/(\d+)\/?$/)||[])[1]||"":"";}catch{return "";}
 };
 const xa=xceedId(a),xb=xceedId(b);
 if(xa&&xa===xb&&la&&la===lb)return true;
 // Solo coppia verificata, non qualunque serata del promoter Mirito.
 if(divineClub&&[a,b].every(ev=>norm(ev.categoria)==="locali serate")&&a.dataInizio==="2026-12-05"&&a.dataFine==="2026-12-05"&&b.dataFine==="2026-12-05"){
   const titoli=new Set([ta,tb]);
   if(titoli.has("mirito presents solto")&&titoli.has("mirito act i con solto"))return true;
 }
 if(divineClub&&[a,b].every(ev=>norm(ev.categoria)==="locali serate")){
   const titoloLocale=ev=>norm(ev.titolo).replace(/^bisceglie /,"").replace(/ con /," ");
   const [breve,esteso]=[titoloLocale(a),titoloLocale(b)].sort((x,y)=>x.length-y.length);
   if(breve.length>=9&&(" "+esteso+" ").includes(" "+breve+" "))return true;
 }
 const stop=new Set(["teatro","comunale","sala","piazza","palazzo","centro","parco","chiesa","auditorium","cinema","ristorante","locale","cerignola","foggia","barletta","andria","trani","manfredonia"]);
 const sameVenue=la&&lb&&(la===lb||la.split(" ").some(x=>x.length>=5&&!stop.has(x)&&lb.split(" ").includes(x)));
 if(!sameVenue)return false;
 if(ta===tb&&ta.length>=4)return true;
 // Un articolo può annunciare più spettacoli: confronta anche sede e nome principale.
 const nomePrincipale=titolo=>norm(String(titolo||"").split(/\s+[–—-]\s+|\s+\|\s+/)[0]);
 if(la===lb&&nomePrincipale(a.titolo).length>=6&&nomePrincipale(a.titolo)===nomePrincipale(b.titolo)){
   const fonte=fonteNormalizzata(a.fonteUrl);
   if(fonte&&fonte===fonteNormalizzata(b.fonteUrl))return true;
 }
 const shorter=ta.length<=tb.length?ta:tb,longer=ta.length<=tb.length?tb:ta;
 return shorter.length>=9&&(" "+longer+" ").includes(" "+shorter+" ");
 }
 function dedup(list){const out=[];for(const ev of list)if(ev&&!out.some(x=>duplicate(x,ev)))out.push(ev);return out;}
 function quality(ev){return Number(!!ev.locandinaUrl)*2+Number(!!ev.luogo)+Number(String(ev.descrizione||"").length>=60)+Number(!!ev.costo&& !/non indicato|da definire/i.test(ev.costo));}
 // Serate è una categoria editoriale, non un sinonimo di "dopo le 18".
 function evening(ev){
   if(!ev||ev.tipoContenuto==="esperienza"||norm(ev.categoria)!=="locali serate")return false;
   const title=norm(ev.titolo),note=norm(ev.dataTesto);
   if(/\b(?:pranzo|brunch|matinee|laboratori?\w*|bambin\w*|sagra)\b/.test(title)||/\b(?:evento diurno|attivita diurna|solo diurno|mattina|pranzo|matinee)\b/.test(note))return false;
   const fascia=fasciaOraria(ev),start=fascia?.[0];
   // Anche una festa che inizia di giorno ma ha un termine serale verificato
   // appartiene a Serate: stesso criterio temporale utilizzato da Stasera.
   return !start||start>="18:00"||start<="04:00"||Boolean(fascia?.[1]&&fascia[1]>="18:00");
 }
 // Stasera è un periodo, indipendente dalla categoria. Per i programmi
 // plurimi conserviamo solo quelli con aperture serali documentate.
 function tonight(ev,day){
   if(!ev||!overlaps(ev,day,day))return false;
   const start=fasciaOraria(ev),testo=[ev.dataTesto,ev.descrizione].join(" ");
   if(/\b(?:evento diurno|attivita diurna|solo diurno)\b/.test(norm(ev.dataTesto)))return false;
   if(ev.dataInizio===(ev.dataFine||ev.dataInizio)){
     if(/^Turni /i.test(ev.dataTesto)&&/\b(?:1[89]|2[0-3]):[0-5]\d\b/.test(ev.dataTesto))return true;
     if(start)return start[0]>="18:00"||Boolean(start[1]&&start[1]>="18:00")||(evening(ev)&&start[0]<="04:00");
     return evening(ev)&&!/\b(?:pranzo|mattina|pomeriggio)\b/i.test(ev.titolo);
   }
   if(/\b(?:giorno|data)\s+(?:e\s+orario\s+)?da\s+confermare\b/i.test(testo))return false;
   if(ev.fonteUrl==="https://www.cerignolaviva.it/notizie/cerignola-apre-il-villaggio-di-babbo-natale-magia-per-i-piu-piccoli/")
     return day>="2026-12-14"&&day<="2026-12-23";
   const range=/\b(?:dalle|ore)\s*(1[89]|2[0-3])[:.]([0-5]\d)\s*(?:alle|[–—-])\s*(?:ore\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)/i;
   // Programmi giornalieri e intervalli testuali verificati, non un orario di inaugurazione.
   return (/\b(?:ogni sera|tutte le sere|ogni giorno|tutti i giorni|quotidianamente)\b/i.test(testo)&&
      (evening(ev)||Boolean(start&&start[0]>="18:00")||range.test(testo)))||
      (ev.fonteUrl==="https://www.viverecerignola.it/2026/12/11/cerignola-accende-le-feste-al-via-il-villaggio-di-babbo-natale-al-pala-dileo-e-natale-al-borgo-nel-centro-storico/228733/"&&norm(ev.titolo).startsWith("natale al borgo antico")&&day>="2026-12-14"&&day<="2026-12-17"&&range.test(testo));
 }
 function appEventUrl(ev,base){return base+"#evento="+encodeURIComponent(key(ev));}
 function shareUrl(ev,available,base){const candidate=base+"eventi/"+id(ev)+".html";return available.has(candidate)?candidate+"?apri=app":appEventUrl(ev,base);}
 function weekendShareUrl(available,base){const candidate=base+"eventi/weekend.html";return available.has(candidate)?candidate:base+"?vista=weekend";}
 // Riepilogo aggiornato, senza esperienze non datate, eventi scaduti o doppioni.
 function weekendDigest(eventi,oggi){
   if(!validDate(oggi))return "";
   const [start,end]=weekend(oggi),from=oggi>start?oggi:start;
   const fmt=v=>new Intl.DateTimeFormat("it-IT",{timeZone:"UTC",weekday:"short",day:"numeric",month:"short"}).format(new Date(v+"T12:00:00Z"));
   const rows=dedup(eventi.filter(ev=>ev&&overlaps(ev,from,end)&&ev.titolo&&ev.citta&&ev.luogo)).sort((a,b)=>Number(norm(b.citta)==="cerignola")-Number(norm(a.citta)==="cerignola")||Number(evening(b))-Number(evening(a))||a.dataInizio.localeCompare(b.dataInizio)||String(a.titolo).localeCompare(String(b.titolo)));
   if(!rows.length)return "";
   // Limita a due appuntamenti per comune nel primo giro, poi completa fino a sei.
   const chosen=[],counts=new Map();
   for(const ev of rows){const c=norm(ev.citta);if((counts.get(c)||0)>=2)continue;chosen.push(ev);counts.set(c,(counts.get(c)||0)+1);if(chosen.length===6)break;}
   for(const ev of rows){if(chosen.length===6)break;if(!chosen.includes(ev))chosen.push(ev);}
   const lines=chosen.map(ev=>"• "+String(ev.titolo).replace(/\s+/g," ").slice(0,95)+" — "+fmt(ev.dataInizio)+ (ev.dataFine&&ev.dataFine!==ev.dataInizio?"–"+fmt(ev.dataFine):"")+" · "+ev.citta+" · "+String(ev.luogo).replace(/\s+/g," ").slice(0,70));
   return "CHE SI FA CERIGNOLA | Weekend "+fmt(start)+" – "+fmt(end)+"\n\n"+lines.join("\n")+(rows.length>chosen.length?"\n… e altri "+(rows.length-chosen.length)+" appuntamenti":"")+"\n\nConsulta il programma aggiornato, orari e fonti. Aggiungi l’app gratis al telefono.";
 }
 // Per comporre un percorso servono orari documentati. Una durata
 // assente è accettabile soltanto per l'ultima tappa.
 function tappeWeekend(eventi, oggi, minutiAttuali=-1){
   if(!validDate(oggi))return [];
   const [start,end]=weekend(oggi), from=oggi>start?oggi:start;
   const fasi=["Aperitivo","Cena","Dopocena","DJ set"];
   const candidati=dedup(eventi.filter(ev=>overlaps(ev,from,end))).flatMap(ev=>{
     if(!ev.luogo||!ev.citta||ev.dataInizio<from||ev.dataInizio>end)return [];
     const orario=String(ev.dataTesto||"");
     if(/\b(?:da (?:confermare|definire)|ogni giorno|ogni sera)\b/i.test(orario))return [];
     const fascia=orario.match(/\b(?:ore\s+|dalle\s+|inizio\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(?:[–—-]|\balle\b)\s*(?:ore\s+)?([01]?\d|2[0-3])[:.]([0-5]\d))?\b/i);
     if(!fascia)return [];
     const inizio=+fascia[1]*60 + +fascia[2];
     const fine=fascia[3]===undefined?null:+fascia[3]*60 + +fascia[4];
     const finisceGiornoDopo=fine!==null&&fine<inizio&&inizio>=18*60&&fine<=6*60;
     if(fine!==null&&fine<=inizio&&!finisceGiornoDopo)return [];
     if(ev.dataFine!==ev.dataInizio&&!(finisceGiornoDopo&&Date.parse(ev.dataFine)-Date.parse(ev.dataInizio)===86400000))return [];
     if(ev.dataInizio===oggi&&inizio<minutiAttuali)return [];
     const tema=norm(ev.titolo);
     let fase;
     if(/\b(?:aperitiv[oi]|apericen[ae])\b/.test(tema))fase=0;
     else if(/\b(?:cen[ae]|cenon[ei]|dinner)\b/.test(tema))fase=1;
     else if(/\b(?:dj(?: set)?|disco|dancefloor|clubbing)\b/.test(tema)||discoteca(ev))fase=3;
     else if(vitaNotturna(ev)||/\b(?:concert[oi]|live|karaoke|cover band|jam session)\b/.test(tema))fase=2;
     else return [];
     if(inizio<16*60&&!(fase>=2&&inizio<=4*60))return [];
     return [{ev,fase,label:fasi[fase],inizio,fine:fine===null?null:fine+(finisceGiornoDopo?1440:0)}];
   }).sort((a,b)=>a.ev.dataInizio.localeCompare(b.ev.dataInizio)||a.inizio-b.inizio);
   const piani=[];
   const punteggio=plan=>100*plan.length+plan.reduce((sum,t)=>sum+quality(t.ev),0);
   for(const [i,tappa] of candidati.entries()){
     let scelta=[tappa];
     for(let j=0;j<i;j++){
       const prima=candidati[j];
       if(prima.fine===null||prima.fase>=tappa.fase||prima.ev.dataInizio!==tappa.ev.dataInizio||
           norm(prima.ev.citta)!==norm(tappa.ev.citta))continue;
       const stessaSede=norm(prima.ev.luogo)===norm(tappa.ev.luogo);
       const attesa=tappa.inizio-prima.fine;
       if(attesa<(stessaSede?0:35)||attesa>150)continue;
       const piano=[...piani[j],tappa];
       if(punteggio(piano)>punteggio(scelta))scelta=piano;
     }
     piani.push(scelta);
   }
   return piani.filter(p=>p.length>1).sort((a,b)=>
     Number(norm(b[0].ev.citta)==="cerignola")-Number(norm(a[0].ev.citta)==="cerignola") ||
     punteggio(b)-punteggio(a) || a[0].ev.dataInizio.localeCompare(b[0].ev.dataInizio))[0]||[];
 }
 function discoteca(ev){
   if(ev.tipoContenuto==="esperienza")return false;
   const t=norm([ev.titolo,ev.luogo,ev.descrizione].join(" "));
   return /locali|serat/.test(norm(ev.categoria))&&/\b(?:discoteca|discoteche|club|dj|deejay|techno|house music|clubbing|dancefloor|dance floor|opening party|atrio22|aphelion|vyon)\b/.test(t);
 }
 function vitaNotturna(ev){return evening(ev);}
 // IN CORSO solo entro una fascia oraria esplicita, non da un semplice orario di inizio.
 function statoTemporale(ev,now=new Date()){
   const parti=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now).map(p=>[p.type,p.value]));
   const oggi=parti.year+"-"+parti.month+"-"+parti.day;
   if(!overlaps(ev,oggi,oggi))return "";
   if(ev.dataInizio!==(ev.dataFine||ev.dataInizio))return "OGGI";
   const t=String(ev.dataTesto||"");
   const m=t.match(/\b(?:ore\s+|dalle\s+)([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:[–—-]|\balle\b)\s*(?:ore\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\b/i);
   if(!m)return "OGGI";
   const inizio=Number(m[1])*60+Number(m[2]),fine=Number(m[3])*60+Number(m[4]),minuto=Number(parti.hour)*60+Number(parti.minute);
   return inizio<fine&&minuto>=inizio&&minuto<fine?"IN CORSO":"OGGI";
 }
 function prioritaScoperta(ev,oggi,fascia){
   if(ev.tipoContenuto==="esperienza")return 99;
   const d=new Date(oggi+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+6);
   const imminente=overlaps(ev,oggi,d.toISOString().slice(0,10));
   if(!imminente)return 6;
   if(fascia===0&&vitaNotturna(ev))return 0;
   if(fascia===0)return 1;
   if(fascia<=1&&vitaNotturna(ev))return 2;
   if(vitaNotturna(ev))return 3;
   if(fascia<=1)return 4;
   return 5;
 }
 // Solo raggruppamento visivo. Date, URL, salvataggi e UID restano indipendenti.
 function serie(ev){
   if(ev.tipoContenuto==="esperienza")return "";
   const titolo=norm(titoloVisibile(ev)).replace(/ (?:matinee |replica )?(?:per le scuole|scolastica|riservata alle scuole)$/,"");
   const luogo=norm(ev.luogo);
   if(!luogo||!titolo||!ev.citta)return "";
   if(norm(ev.citta)==="cerignola"&&luogo==="ossobuco steakhouse restaurant"&&ev.fonteUrl==="https://www.instagram.com/p/DgfSaaqCFEt/"&&/^(?:menu di natale|pranzo di santo stefano|menu di capodanno) ossobuco\b/.test(titolo))return "cerignola|ossobuco|menu-festivita-2026";
   // Il calendario ufficiale del quiz include tappe in comuni diversi.
   if(titolo.startsWith("serata quiz il cervellone ")&&ev.fonteUrl?.startsWith("https://www.ilcervellone.it/dove-si-gioca/"))return "tour|il-cervellone";
   if(luogo==="teatro comunale lucio dalla"&&/^arlecchino( luana gramegna)?$/.test(titolo)&&
      ["2027-02-28","2027-03-01"].includes(ev.dataInizio)&&/zaches teatro/i.test(ev.descrizione))return "manfredonia|zaches|arlecchino";
   const ricorrente=/^(?:concorso il presepe|circo |serata quiz il cervellone|mercatini straordinari )/.test(titolo);
   if(!ricorrente&&!/teatro|spettacoli/.test(norm(ev.categoria))&&!/^teatro /.test(luogo))return "";
   return [norm(ev.citta),luogo,titolo].join("|");
 }
 return {serie,norm,slug,titoloVisibile,luogoVisibile,prezzo,fasciaOraria,intervalloEvento,dataCompleta,incongruenzaGiorno,capodanno,key,id,publicAsset,overlaps,weekend,duplicate,dedup,quality,evening,tonight,appEventUrl,shareUrl,weekendShareUrl,weekendDigest,tappeWeekend,discoteca,vitaNotturna,statoTemporale,prioritaScoperta};
}
const CsfEventTools = strumenti();
if (typeof module !== "undefined" && module.exports) module.exports=CsfEventTools;
