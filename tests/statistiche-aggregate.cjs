"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
const {summarize,history,dashboard,diff}=require("../scripts/statistiche-aggregate.cjs");
const registry={"evento-a":{enabled:true,open:{count:7,at:123},share:{count:2},poster:{count:4}},"evento-b":{enabled:false,open:{count:3}}};
test("soli numeri, classifica attivi, nessun timestamp evento",()=>{
 const a=summarize(100,50,registry,new Date("2026-12-10T23:10:00Z"));
 assert.equal(a.date,"2026-12-11");assert.equal(a.open,10);
 assert.deepEqual(a.top.open,[{id:"evento-a",count:7}]);
 assert.ok(!JSON.stringify(a).includes('"at"'));
 assert.throws(()=>summarize(null,50,registry));
 assert.throws(()=>summarize(1,2,{"x":{enabled:true,open:{count:-1}}}));
});
test("stesso giorno idempotente, differenze e reset",()=>{
 const a=summarize(100,50,registry,new Date("2026-12-10T12:00:00Z"));
 const b=summarize(110,55,registry,new Date("2026-12-11T12:00:00Z"));
 const c=history(history(history([],a),b),b);
 assert.equal(c.length,2);assert.equal(diff(b,a,"views"),10);assert.equal(diff(a,b,"views"),null);
 assert.ok(dashboard(c,b).includes("| 2026-12-11 | 10 | 5 | 0 | 0 | 0 |"));
 assert.ok(!JSON.stringify(c).includes('"top"'));
});

test("durata privata aggregata, nessun dato individuale",()=>{
 const a=summarize(100,50,registry,new Date("2026-12-10T12:00:00Z"),{seconds:125,openings:2});
 assert.equal(a.durationSeconds,125);assert.ok(dashboard([a],a).includes("1 min 3 s"));
 assert.ok(dashboard([],summarize(100,50,registry)).includes("Nessun campione disponibile"));
});
test("timer conta solo primo piano, rispetta rifiuto ed esclusione, nessun ID",()=>{
 const {csfVisibleDuration}=require("../metrics.js");
 let now=0,visible=true,allowed=true,writes=[];
 const d=csfVisibleDuration({clock:()=>now,allowed:()=>allowed,visible:()=>visible,write:(s,o)=>writes.push([s,o])});
 d.step();now=30000;d.step();now=35000;visible=false;d.step();now=95000;d.step();visible=true;d.step();now=105000;d.step();
 assert.deepEqual(writes,[[30,1],[5,0],[10,0]]);
 allowed=false;now=120000;d.step();assert.equal(writes.length,3);
});

test("tendenze: incrementi recenti, esposizioni minime, reset e output pubblico minimo",()=>{
 const {osservazione,calcolaTendenze,convalidaPubblico}=require("../scripts/tendenze.cjs");
 const record=(poster,open,share)=>({enabled:true,posterEnabled:true,poster:{count:poster},open:{count:open},share:{count:share}});
 const prima=osservazione({osservato:record(30,8,2),storico:record(2000,600,80),reset:record(40,8,2),anomalo:record(100,80,0)},new Date("2026-12-10T05:00:00Z"));
 const dopo=osservazione({osservato:record(45,12,4),storico:record(2020,602,82),reset:record(50,1,1),anomalo:record(120,380,1),nuovo:record(50,30,4)},new Date("2026-12-11T05:00:00Z"));
 assert.deepEqual(calcolaTendenze(prima,dopo).ids,["osservato"]);
 assert.deepEqual(calcolaTendenze(dopo,dopo).ids,[]);
 assert.deepEqual(calcolaTendenze(null,dopo).ids,[]);
 const pubblica=convalidaPubblico({...calcolaTendenze(prima,dopo),raw:prima.eventi},Date.parse(dopo.rilevataIl));
 assert.deepEqual(pubblica,{rilevataIl:dopo.rilevataIl,ids:["osservato"]});
 assert.equal(convalidaPubblico(pubblica,Date.parse("2026-12-14T05:00:00Z")),null);
});

test("finestre reali, campioni mancanti e reset intermedi",()=>{
 const {intervalSummary}=require("../scripts/statistiche-aggregate.cjs");
 const make=(day,views,seconds,openings)=>summarize(views,views,registry,new Date("2026-12-"+day+"T06:00:00Z"),{seconds,openings});
 const a=make("04",100,500,10),b=make("10",140,800,15),c=make("11",150,900,17);
 assert.equal(intervalSummary([a,b,c],c,1).values.views,10);
 assert.equal(intervalSummary([a,b,c],c,7).values.durationSeconds,400);
 assert.equal(intervalSummary([a,b,c],c,30),null);
 assert.equal(intervalSummary([a,make("10",80,800,15),c],c,7).values.views,null);
 assert.equal(intervalSummary([a,b,c],c,7).values.durationOpenings,7);
 assert.match(dashboard([a,b,c],c),/\| 7 giorni \| 168 \| 50 \| 50 \| 0 \| 0 \| 0 \| 400 \| 7 \|/);
 assert.match(dashboard([a,b,c],c),/Installazioni, utenti unici e utenti di ritorno: non misurabili/);
 assert.equal(intervalSummary([a],c,1),null);
});

test("proiezione pubblica minima: nessuna statistica privata né identificativo",()=>{
 const {publicViewAnchors}=require("../scripts/statistiche-aggregate.cjs");
 const rows=[{capturedAt:"2026-12-22T12:00:00Z",views:825,visits:777,durationSeconds:900,top:{open:[{id:"privato"}]}},{capturedAt:"2026-12-23T12:00:00Z",views:904}];
 assert.deepEqual(publicViewAnchors(rows),[{at:Date.parse(rows[0].capturedAt),views:825},{at:Date.parse(rows[1].capturedAt),views:904}]);
 assert.throws(()=>publicViewAnchors([{...rows[0],views:1000},rows[1]]));
 assert.throws(()=>publicViewAnchors([{capturedAt:"bad",views:1}]));
});
