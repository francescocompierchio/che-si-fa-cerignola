"use strict";
function creaModerazioneEventi(){
  const norm=v=>String(v??"").normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("it");
  function identita(ev){
    if(!ev||ev.tipoContenuto==="esperienza")return null;
    const out={};
    for(const k of ["titolo","citta","luogo","dataInizio"]){
      if(typeof ev[k]!=="string"||!ev[k].trim()||ev[k].length>300)return null;
      out[k]=ev[k].trim();
    }
    const d=out.dataInizio;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||Number.isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)return null;
    return out;
  }
  function chiave(ev){
    const i=identita(ev);if(!i)return "";
    try {
      const k=encodeURIComponent(JSON.stringify([i.dataInizio,norm(i.citta),norm(i.luogo),norm(i.titolo)])).replace(/\./g,"%2E");
      return k.length<=700?k:"";
    }catch{return "";}
  }
  function record(ev,stato){
    if(!["nascosto","ordinario","evidenza"].includes(stato)||!chiave(ev))return null;
    return {...identita(ev),stato};
  }
  function elenco(val){
    if(!val||typeof val!=="object"||Array.isArray(val))return [];
    return Object.entries(val).flatMap(([k,v])=>v&&chiave(v)===k&&record(v,v.stato)?[{key:k,...record(v,v.stato)}]:[]);
  }
  // La vetrina pubblica contiene solo impronte e l'effetto visibile sulle schede.
  // Non attribuisce alcun permesso. Il registro completo rimane privato.
  const CACHE_KEY="csf_vetrina_v2";
  const REGISTRO_URL="https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app/visibilitaEventi.json";
  const MAX_REGISTRO=500000;
  const effetti=["nascosto","ordinario","evidenza"];
  const impronte=new Map();
  async function impronta(key){
    if(!key)throw Error("Evento senza identità");
    if(impronte.has(key))return impronte.get(key);
    const digest=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
    const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
    if(impronte.size>=4000)impronte.clear();
    impronte.set(key,id);
    return id;
  }
  function verifica(v){
    if(!v||v.versione!==1||Array.isArray(v)||JSON.stringify(v).length>MAX_REGISTRO||
       !Object.entries(v).every(([k,n])=>k==="versione"||(/^[a-f0-9]{64}$/.test(k)&&[0,1,2].includes(n))))
      throw Error("Indice pubblico non valido");
    return v;
  }
  // Applicata sul lato autorizzato anche alle varianti di titolo già note.
  async function proietta(records,archivio){
    const out={versione:1};
    for(const ev of [...records,...archivio]){
      const s=stato(ev,records);
      if(s!==null)out[await impronta(chiave(ev))]=effetti.indexOf(s);
    }
    return verifica(out);
  }
  async function risolvi(v,archivio){
    verifica(v);
    if(Object.keys(v).length===1)return [];
    const result=await Promise.all(archivio.map(async ev=>{
      const key=chiave(ev);if(!key)return null;
      const n=v[await impronta(key)];
      return n===undefined?null:{key,...record(ev,effetti[n])};
    }));
    return result.filter(Boolean);
  }
  function caricaCache(storage){
    try{
      storage.removeItem("csf_moderazione_eventi_v1");
      const raw=storage.getItem(CACHE_KEY);
      if(raw&&raw.length<=MAX_REGISTRO)return verifica(JSON.parse(raw));
    }catch{}
    return {versione:1};
  }
  function salvaCache(storage,v){
    const raw=JSON.stringify(verifica(v));
    try{storage.setItem(CACHE_KEY,raw);}catch{}
  }
  function corrisponde(a,b){
    const x=identita(a),y=identita(b);
    if(!x||!y||x.dataInizio!==y.dataInizio||norm(x.citta)!==norm(y.citta)||norm(x.luogo)!==norm(y.luogo))return false;
    const titolo=v=>norm(v).replace(/[^\p{L}\p{N}]+/gu," ").trim();
    const [breve,esteso]=[titolo(x.titolo),titolo(y.titolo)].sort((s,t)=>s.length-t.length);
    return Boolean(breve&&(breve===esteso||(breve.length>=12&&(" "+esteso+" ").includes(" "+breve+" "))));
  }
  function stato(ev,records){
    const k=chiave(ev);if(!k)return null;
    const abbinamenti=records.filter(x=>x.key===k||corrisponde(ev,x));
    return abbinamenti.some(x=>x.stato==="nascosto")?"nascosto":abbinamenti[0]?.stato||null;
  }
  function applica(events,records){
    return events.flatMap(ev=>{
      const s=stato(ev,records);
      return s==="nascosto"?[]:[s?{...ev,inEvidenza:s==="evidenza"}:ev];
    });
  }
  function elencoAdmin(manuali,editoriali,automatici,records,oggi){
    const map=new Map();
    for(const ev of [...manuali.map(e=>({...e,inEvidenza:e.inEvidenza!==false})),...editoriali,...automatici]){
      const key=chiave(ev);if(!key||map.has(key))continue;
      if(ev.dataFine&&ev.dataFine<oggi)continue;
      map.set(key,{...ev,key});
    }
    const saved=new Map(records.map(x=>[x.key,x]));
    for(const x of records)if(!map.has(x.key))map.set(x.key,{...x,inEvidenza:false});
    return [...map.values()].filter(ev=>ev.inEvidenza||saved.has(ev.key)).map(ev=>({...ev,stato:saved.get(ev.key)?.stato||"evidenza"})).sort((a,b)=>a.dataInizio.localeCompare(b.dataInizio)||a.titolo.localeCompare(b.titolo));
  }
  function estraiEditoriali(html){
    const match=html.match(/const eventiEditoriali = (\[[\s\S]*?\]);/);
    if(!match)throw Error("Archivio editoriale non trovato");
    const result=JSON.parse(match[1]);
    if(!Array.isArray(result))throw Error("Archivio editoriale non valido");
    return result;
  }
  async function leggiRegistro(leggi=fetch){
    const reply=await leggi(REGISTRO_URL,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
    if(!reply.ok)throw Error("Registro di moderazione non disponibile");
    const raw=await reply.text();
    if(raw.length>MAX_REGISTRO)throw Error("Registro di moderazione oltre il limite");
    return verifica(JSON.parse(raw));
  }
  async function conRegistro(genera){
    let records;
    try { records=await leggiRegistro(); }
    catch { console.warn("Registro di moderazione non disponibile. I contenuti derivati già pubblicati sono preservati."); return; }
    return genera(records);
  }
  return {impronta,verifica,proietta,risolvi,identita,chiave,record,elenco,corrisponde,stato,applica,elencoAdmin,estraiEditoriali,caricaCache,salvaCache,leggiRegistro,conRegistro};
}
const CsfEventModeration=creaModerazioneEventi();
if(typeof module!=="undefined"&&module.exports)module.exports=CsfEventModeration;
if(typeof document!=="undefined"){
  const pagina=document.querySelector("article[data-moderazione-evento]");
  if(pagina){
    const {title:titolo,city:citta,venue:luogo,date:dataInizio}=pagina.dataset;
    const evento={titolo,citta,luogo,dataInizio};
    const mostra=records=>{
      const esito=CsfEventModeration.stato(evento,records);
      const avviso=document.getElementById("csf-evento-rimosso");
      if(avviso)avviso.hidden=esito!=="nascosto";
      pagina.hidden=esito==="nascosto";
      const evidenza=pagina.querySelector(".featured");
      if(evidenza)evidenza.hidden=esito==="ordinario";
    };
    let storage;
    try{storage=localStorage;}catch{}
    let versione=0;
    async function aggiornaModerazionePagina(){
      const turno=++versione;
      try{
        const cached=CsfEventModeration.caricaCache(storage);
        const prima=await CsfEventModeration.risolvi(cached,[evento]);
        if(turno!==versione)return;
        mostra(prima);
        const v=await CsfEventModeration.leggiRegistro();
        const records=await CsfEventModeration.risolvi(v,[evento]);
        if(turno!==versione)return;
        CsfEventModeration.salvaCache(storage,v);
        mostra(records);
      }catch{}
    }
    void aggiornaModerazionePagina();
    window.addEventListener("pageshow",event=>{if(event.persisted)void aggiornaModerazionePagina();});
  }
}
