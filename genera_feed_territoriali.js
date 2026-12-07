"use strict";
// Feed geografici derivati dagli eventi e dalle decisioni di moderazione pubbliche.
const fs=require("node:fs"), path=require("node:path"), crypto=require("node:crypto");
const tools=require("./event-tools.js");
const moderazioneEventi=require("./event-moderation.js");
const MAX_CHUNK=250000;
const digest=s=>crypto.createHash("sha256").update(s).digest("hex");
function build(automatici, editoriali, esperienze, oggi, maxBytes=MAX_CHUNK, moderazione=[]){
 if(![automatici,editoriali,esperienze].every(Array.isArray))throw Error("Archivio non valido");
 if(!Number.isInteger(maxBytes)||maxBytes<100||maxBytes>MAX_CHUNK)throw Error("Budget non valido");
 const groups=new Map(), files={}, omitted={senzaComune:0,nonAttivi:0};
 for(const ev of moderazioneEventi.applica([...editoriali,...automatici,...esperienze],moderazione)){
   if(!ev||typeof ev!=="object"||!ev.titolo||typeof ev.citta!=="string"||!tools.slug(ev.citta)){omitted.senzaComune++;continue;}
   if(ev.tipoContenuto!=="esperienza"&&!tools.overlaps(ev,oggi,"9999-12-31")){omitted.nonAttivi++;continue;}
   const name=tools.norm(ev.citta), id=tools.slug(ev.citta);
   const group=groups.get(name)||{id,comune:ev.citta,eventi:[],esperienze:[],keys:new Set()};
   if(ev.tipoContenuto==="esperienza"){
     const key=tools.key(ev);
     if(!group.keys.has(key)){group.esperienze.push(ev);group.keys.add(key);}
   }else group.eventi.push(ev);
   groups.set(name,group);
 }
 const comuni=[];
 for(const group of [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id))){
   // Deduplicazione per data e comune, non scansione quadratica dell'intero archivio nazionale.
   const byDate=new Map();
   for(const event of group.eventi){
     const key=event.dataInizio+"|"+(event.dataFine||event.dataInizio);
     const items=byDate.get(key)||[];items.push(event);byDate.set(key,items);
   }
   const events=[...byDate.values()].flatMap(items=>tools.dedup(items)).sort((a,b)=>a.dataInizio.localeCompare(b.dataInizio)||String(a.titolo).localeCompare(String(b.titolo)));
   const rows=[...events,...group.esperienze];
   let chunk=[], bytes=2, index=0, parts=[];
   function flush(){
     if(!chunk.length)return;
     const name=group.id+"-"+String(index++).padStart(4,"0")+".json";
     const payload=JSON.stringify(chunk);
     if(Object.hasOwn(files,name)||Buffer.byteLength(payload)>maxBytes)throw Error("Partizione non valida");
     files[name]=payload;
     parts.push({file:name,bytes:Buffer.byteLength(payload),sha256:digest(payload),record:chunk.length});
     chunk=[];bytes=2;
   }
   for(const row of rows){
     const length=Buffer.byteLength(JSON.stringify(row));
     if(length+2>maxBytes)throw Error("Record singolo oltre budget");
     if(chunk.length&&bytes+length+1>maxBytes)flush();
     bytes+=length+(chunk.length?1:0);chunk.push(row);
   }
   flush();
   comuni.push({id:group.id,comune:group.comune,eventi:events.length,esperienze:group.esperienze.length,partizioni:parts});
 }
 files["manifest.json"]=JSON.stringify({versione:1,perimetro:"pilota-cerignola",comuni,omessi:omitted});
 return files;
}
module.exports={build,MAX_CHUNK};
if(require.main===module)void moderazioneEventi.conRegistro(moderazione=>{
 const html=fs.readFileSync("index.html","utf8");
 const match=html.match(/const eventiEditoriali = (\[[\s\S]*?\]);/);
 if(!match)throw Error("Archivio editoriale assente");
 const read=n=>JSON.parse(fs.readFileSync(n,"utf8"));
 const oggi=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const files=build(read("eventi.json"),JSON.parse(match[1]),read("esperienze.json"),oggi,MAX_CHUNK,moderazione);
 const out="territori";
 if(fs.existsSync(out)&&fs.lstatSync(out).isSymbolicLink())throw Error("Directory non valida");
 fs.mkdirSync(out,{recursive:true});
 for(const name of fs.readdirSync(out)){
   if(/^[a-z0-9-]+-\d{4}\.json$/.test(name)&&!Object.hasOwn(files,name))fs.unlinkSync(path.join(out,name));
 }
 for(const [name,content] of Object.entries(files)){
   const target=path.join(out,name);
   if(fs.existsSync(target)&&fs.lstatSync(target).isSymbolicLink())throw Error("File non valido");
   const tmp=target+".tmp";
   fs.writeFileSync(tmp,content,{flag:"wx"});fs.renameSync(tmp,target);
 }
 console.log("Feed territoriali verificati:",JSON.parse(files["manifest.json"]).comuni.length);
});
