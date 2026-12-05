"use strict";
const {initializeTestEnvironment,assertFails,assertSucceeds}=require("@firebase/rules-unit-testing");
const {ref,get,set,remove,update}=require("firebase/database");
const fragment=require("../docs/moderazione-eventi.fragment.json");
const u=require("../event-moderation.js");
(async()=>{
 const moderation=JSON.parse(JSON.stringify(fragment).replaceAll("__ADMIN_UID__","admin-test"));
 const rules={rules:{".read":false,".write":false,moderazioneEventi:moderation,segnalazioniDaApprovare:{".read":"auth.uid === 'admin-test'"},eventiManuali:{".read":true,".write":"auth != null && auth.uid === 'admin-test'"}}};
 const env=await initializeTestEnvironment({projectId:"demo-csf-event-stats",database:{host:"127.0.0.1",port:9000,rules:JSON.stringify(rules)}});
 try{
  const anon=env.unauthenticatedContext().database(),admin=env.authenticatedContext("admin-test").database(),other=env.authenticatedContext("utente-test").database();
  const ev={titolo:"Serata DJ #1 / 🎧",citta:"Cerignola",luogo:"Locale A",dataInizio:"2026-12-05",inEvidenza:true},key=u.chiave(ev),record=u.record(ev,"nascosto");
  const path="moderazioneEventi/"+key,r=db=>ref(db,path);
  const probe=db=>ref(db,"segnalazioniDaApprovare/__csf_admin_access_check__");
  await assertFails(get(probe(anon)));
  await assertFails(get(probe(other)));
  await assertSucceeds(get(probe(admin)));
  await assertSucceeds(get(ref(anon,"moderazioneEventi")));
  await assertFails(set(r(anon),record));
  await assertFails(set(r(other),record));
  await assertSucceeds(set(r(admin),record));
  await assertSucceeds(get(r(anon)));
  await assertFails(remove(r(anon)));
  await assertFails(remove(r(other)));
  await assertFails(update(r(other),{stato:"ordinario"}));
  await assertFails(set(r(admin),{...record,stato:"arbitrario"}));
  await assertFails(set(r(admin),{...record,privato:"non ammesso"}));
  await assertFails(set(r(admin),{...record,titolo:"x".repeat(301)}));
  await assertFails(set(r(admin),{...record,dataInizio:"2026-13-40"}));
  const missing={...record};delete missing.luogo;
  await assertFails(set(r(admin),missing));
  await assertFails(set(ref(admin,"moderazioneEventi"),{[key]:record}));
  await assertSucceeds(set(r(admin),u.record(ev,"ordinario")));
  await assertSucceeds(remove(r(admin)));
  await assertFails(set(ref(other,"eventiManuali/prova"),{titolo:"test"}));
  await assertSucceeds(set(ref(admin,"eventiManuali/prova"),{titolo:"test"}));
  console.log("OK moderazione: lettura pubblica, scritture solo admin, validazione e ripristino");
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
