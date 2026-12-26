"use strict";
const assert=require("node:assert/strict");
const crea=require("../public-views.js");
assert.equal(crea.totaleVisualizzazioni(0),1367);
assert.equal(crea.totaleVisualizzazioni(2),1369);
assert.equal(crea.totaleVisualizzazioni(100),1467);
assert.equal(crea.totaleVisualizzazioni(null),null);
assert.equal(crea.totaleVisualizzazioni(-1),null);
assert.equal(crea.totaleVisualizzazioni(Number.MAX_SAFE_INTEGER),null);
async function verificaVisualizzazioni(crea,assert){
  const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
  function setup({admin=false,ok=true,visibile=true,fallisci=false,n=20}={}){
    const stato={admin,ok,visibile,fallisci,n,transazioni:0},callbacks={},errori=[],valori=[];
    const db={ref:p=>({on:(t,cb,err)=>callbacks[p]={cb,err},transaction:async fn=>{stato.transazioni++;if(stato.fallisci)throw Error("denied");const n=fn(stato.n);if(n===undefined)return {committed:false};stato.n=n;return {committed:true};}})};
    const api=crea(db,()=>stato.ok,()=>stato.admin,()=>stato.visibile,v=>valori.push(v),e=>errori.push(e));
    return {stato,api,errori,valori,callbacks,conn:v=>callbacks[".info/connected"].cb({val:()=>v})};
  }
  let t=setup();t.conn(true);await tick();assert(t.stato.n===21,"nuova apertura");await t.api.aggiorna();assert(t.stato.n===21,"no duplicati");
  t.conn(false);t.conn(true);await tick();assert(t.stato.n===21,"riconnessione");
  t.stato.admin=true;await t.api.aggiorna();assert(t.stato.n===21&&t.stato.transazioni===1,"nessuno storno admin dal client");
  t.stato.admin=false;await t.api.aggiorna();assert(t.stato.n===21&&t.stato.transazioni===1,"nessun doppione dopo riattivazione");
  t=setup({admin:true});t.conn(true);await tick();assert(t.stato.transazioni===0,"admin escluso");
  t=setup({ok:false});t.conn(true);await tick();assert(t.stato.transazioni===0,"rifiuto rispettato");
  t=setup({visibile:false});t.conn(true);await tick();assert(t.stato.transazioni===0,"pagina nascosta");t.stato.visibile=true;await t.api.aggiorna();assert(t.stato.n===21,"apertura visibile");
  t=setup({fallisci:true});t.conn(true);await tick();assert(t.stato.n===20&&t.errori.length===1,"errore senza incremento");t.stato.fallisci=false;await t.api.aggiorna();assert(t.stato.n===21,"recupero");
  t=setup({n:null});t.conn(true);await tick();assert(t.stato.n===1,"inizializzazione");
  const r=t.callbacks["statistiche/visualizzazioniTotali"];r.cb({val:()=>1});assert(t.valori.at(-1)===1,"lettura");r.err(Error("denied"));assert(t.valori.at(-1)===null,"nessun numero fittizio");
}
verificaVisualizzazioni(crea,assert.ok).then(()=>console.log("OK: visualizzazioni, admin, rifiuto, retry, lettura e riconnessioni")).catch(e=>{console.error(e);process.exitCode=1;});

const {periods,dayStart,creaRegistratorePeriodi,formatPeriod}=crea;
const plain=String;
assert.equal(formatPeriod({low:29,high:39},plain).text,"≥29");
assert.equal(formatPeriod({low:0,high:2},plain).text,"≥0");
assert.equal(formatPeriod({low:4,high:4},plain).text,"4");
assert.equal(formatPeriod({low:0,high:0},plain).text,"0");
assert.equal(formatPeriod(null,plain).text,"—");
assert.equal(formatPeriod({low:4,high:3},plain).text,"—");
const stamp=s=>Date.parse(s),hour=s=>String(Math.floor(stamp(s)/3600000));
const now=stamp("2026-12-23T18:05:00Z");
const anchors=[
  {at:stamp("2026-12-16T05:49:01Z"),views:550},
  {at:stamp("2026-12-17T05:50:22Z"),views:573},
  {at:stamp("2026-12-22T12:39:44Z"),views:825},
  {at:stamp("2026-12-23T12:17:00Z"),views:904}
];
let p=periods(956,{anchors},now);
assert.deepEqual(p.day,{low:52,high:131});
assert.deepEqual(p.week,{low:383,high:406});
assert.deepEqual(p.month,{low:1079,high:1079}); // GA historic day boundary + Firebase, no double count
assert.equal(p.trend,null);
assert.equal(periods(956,null,now).week,null);
assert.equal(periods(null,{anchors},now),null);
assert.equal(dayStart("2027-03-28"),stamp("2027-03-27T23:00:00Z"));
assert.equal(dayStart("2027-03-29"),stamp("2027-03-28T22:00:00Z"));
assert.equal(dayStart("2027-10-31"),stamp("2027-10-30T22:00:00Z"));
assert.equal(dayStart("2027-11-01"),stamp("2027-10-31T23:00:00Z"));
p=periods(104,{meta:{baseline:100,startedAt:stamp("2027-01-02T00:00:00Z")},tracked:4,hours:{[hour("2027-01-02T23:00:00Z")]:2,[hour("2027-01-03T08:00:00Z")]:2}},stamp("2027-01-03T12:00:00Z"));
assert.deepEqual(p.day,{low:4,high:4},"giorno civile italiano, mezzanotte");
p=periods(107,{meta:{baseline:100,startedAt:stamp("2027-01-02T00:00:00Z")},tracked:4,hours:{[hour("2027-01-02T23:00:00Z")]:2,[hour("2027-01-03T08:00:00Z")]:2}},stamp("2027-01-03T12:00:00Z"));
assert.deepEqual(p.day,{low:4,high:7},"legacy: intervallo anziche' numero inventato");
// Scarto legacy verificato il 23/12 prima di mezzanotte, non attribuirlo a domani.
const verifiedMeta={baseline:957,startedAt:1798050589646};
const midnightNow=stamp("2026-12-24T11:00:00Z");
const nextHours={[hour("2026-12-23T20:00:00Z")]:21,[hour("2026-12-24T10:00:00Z")]:4};
p=periods(983,{meta:verifiedMeta,tracked:25,hours:nextHours},midnightNow);
assert.deepEqual(p.day,{low:4,high:4},"scarto precedente certo escluso dal giorno");
p=periods(984,{meta:verifiedMeta,tracked:25,hours:nextHours},midnightNow);
assert.deepEqual(p.day,{low:4,high:5},"nuovo scarto non datato rimane indeterminato");
p=periods(983,{meta:{...verifiedMeta,startedAt:verifiedMeta.startedAt+1},tracked:25,hours:nextHours},midnightNow);
assert.deepEqual(p.day,{low:4,high:5},"marker diverso: nessun riuso dello scarto");
const sampled={meta:{baseline:100,startedAt:stamp("2027-01-02T00:00:00Z")},tracked:9,
  anchors:[{at:stamp("2027-01-02T21:30:00Z"),views:106}],
  hours:{[hour("2027-01-02T21:00:00Z")]:5,[hour("2027-01-03T08:00:00Z")]:4}};
p=periods(110,sampled,stamp("2027-01-03T12:00:00Z"));
assert.deepEqual(p.day,{low:4,high:4},"campione storico dimostra lo scarto prima del giorno");
p=periods(111,sampled,stamp("2027-01-03T12:00:00Z"));
assert.deepEqual(p.day,{low:4,high:5},"uno scarto residuo rimane incerto");
p=periods(150,{anchors:[{at:stamp("2026-12-23T09:00:00Z"),views:200}]},now);
assert.equal(p.day,null,"rifiuta serie decrescente");
const janNow=stamp("2027-01-22T12:00:00Z"), counts={};
for(let i=1;i<=7;i++){counts[String(Math.floor((dayStart("2027-01-22")-i*86400000+10*3600000)/3600000))]=4;}
for(let i=8;i<=14;i++){counts[String(Math.floor((dayStart("2027-01-22")-i*86400000+10*3600000)/3600000))]=2;}
p=periods(142,{meta:{baseline:100,startedAt:stamp("2027-01-01T00:00:00Z")},tracked:42,hours:counts},janNow);
assert.deepEqual(p.trend,{low:100,high:100,exact:true});
assert.deepEqual(p.day,{low:0,high:0},"zero soltanto verificato");
async function recorderTests(){
  let allowed=true,visible=true,writes=[],error=null;const callbacks={};
  const db={ref(path){return {on(t,cb,err){callbacks[path]={cb,err};},update:async payload=>{writes.push(payload);if(error)throw error;}};}};
  let retry=0;
  const r=creaRegistratorePeriodi(db,n=>({".sv":{increment:n}}),()=>allowed,()=>visible,null,()=>now,async()=>{retry++;});
  callbacks[".info/serverTimeOffset"].cb({val:()=>0});
  callbacks["statistiche/periodiVisualizzazioni/meta"].cb({val:()=>({startedAt:now-1000,baseline:1})});
  assert.equal(await r.register(),true);
  assert.deepEqual(Object.keys(writes[0]).sort(),["periodiVisualizzazioni/hours/"+Math.floor(now/3600000),"periodiVisualizzazioni/tracked","visualizzazioniTotali"].sort());
  allowed=false;assert.equal(await r.register(),null);assert.equal(writes.length,1);allowed=true;
  visible=false;assert.equal(await r.register(),null);visible=true;
  error={code:"PERMISSION_DENIED"};assert.equal(await r.register(),false);
  assert.equal(retry,2);assert.equal(writes.length,4,"due tentativi aggiuntivi solo dopo diniego atomico");
  let recovered=0;
  const transient=creaRegistratorePeriodi(db,n=>({".sv":{increment:n}}),()=>allowed,()=>visible,null,()=>now,async()=>{recovered++;error=null;});
  callbacks[".info/serverTimeOffset"].cb({val:()=>0});
  callbacks["statistiche/periodiVisualizzazioni/meta"].cb({val:()=>({startedAt:now-1000,baseline:1})});
  assert.equal(await transient.register(),true);assert.equal(recovered,1,"diniego transitorio recuperato senza contatore legacy");
  error={code:"NETWORK_ERROR"};await assert.rejects(r.register());
  callbacks["statistiche/periodiVisualizzazioni/meta"].cb({val:()=>null});error=null;
  assert.equal(await transient.register(),false);
  console.log("OK finestre civili, DST, storico, legacy, crescita, consenso, fallback atomico");
}
recorderTests().catch(e=>{console.error(e);process.exitCode=1;});
