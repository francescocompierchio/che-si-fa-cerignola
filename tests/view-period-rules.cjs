"use strict";
const assert=require("node:assert/strict");
const {initializeTestEnvironment,assertFails,assertSucceeds}=require("@firebase/rules-unit-testing");
const {ref,get,set,update,increment,remove}=require("firebase/database");
const fs=require("node:fs");
(async()=>{
 const fragment=JSON.parse(fs.readFileSync("docs/visibilita-contatori.fragment.json","utf8"));
 const rules={rules:{".read":false,".write":false,statistiche:{...fragment.statistiche,periodiVisualizzazioni:JSON.parse(fs.readFileSync("views-periods.rules.json","utf8")).rules.periodiVisualizzazioni}}};
 const env=await initializeTestEnvironment({projectId:"demo-csf-event-stats",database:{host:"127.0.0.1",port:9000,rules:JSON.stringify(rules)}});
 try{
  const seed=async()=>env.withSecurityRulesDisabled(async c=>set(ref(c.database(),"statistiche"),{visualizzazioniTotali:100,periodiVisualizzazioni:{meta:{startedAt:Date.now(),baseline:100}}}));
  await seed();const db=env.unauthenticatedContext().database(),r=ref(db,"statistiche"),hour=String(Math.floor(Date.now()/3600000));
  const path="periodiVisualizzazioni/hours/"+hour;
  const good=()=>({"visualizzazioniTotali":increment(1),"periodiVisualizzazioni/tracked":increment(1),[path]:increment(1)});
  await assertSucceeds(update(r,good()));await assertSucceeds(update(r,good()));
  const other=env.unauthenticatedContext().database();
  await Promise.all([assertSucceeds(update(r,good())),assertSucceeds(update(ref(other,"statistiche"),good()))]);
  assert.equal((await get(ref(db,"statistiche/visualizzazioniTotali"))).val(),104);
  assert.equal((await get(ref(db,"statistiche/"+path))).val(),4);
  assert.equal((await get(ref(db,"statistiche/periodiVisualizzazioni/tracked"))).val(),4);
  await assertFails(update(r,{[path]:increment(1)}));
  await assertFails(update(r,{"periodiVisualizzazioni/tracked":increment(1)}));
  await assertFails(update(r,{"visualizzazioniTotali":increment(1),[path]:increment(1)}));
  await assertFails(update(r,{"visualizzazioniTotali":increment(1),"periodiVisualizzazioni/tracked":increment(1)}));
  await assertFails(update(r,{...good(),["periodiVisualizzazioni/hours/"+(Number(hour)-1)]:increment(1)}));
  await assertFails(update(r,{...good(),[path]:increment(2)}));
  await assertFails(update(r,{...good(),["periodiVisualizzazioni/hours/"+(Number(hour)+1)]:increment(1)}));
  await assertFails(set(ref(db,"statistiche/periodiVisualizzazioni/meta"),{baseline:0,startedAt:0}));
  await assertFails(set(ref(db,"statistiche/periodiVisualizzazioni/anchors"),[1]));
  await assertFails(set(ref(db,"statistiche/periodiVisualizzazioni/extra"),5));
  await assertFails(remove(ref(db,"statistiche/"+path)));
  await assertSucceeds(update(r,{"visualizzazioniTotali":increment(1)})); // legacy unchanged
  assert.equal((await get(ref(db,"statistiche/visualizzazioniTotali"))).val(),105);
  await assertFails(get(r)); // no parent stats read or private data
  console.log("OK: atomic increments, current hour only, legacy, read-only anchors and no root read");
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
