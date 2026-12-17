"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {privateStateRules,pendingHashes,computeChanges,message,safeDiagnostic,checkSummary}=require("../scripts/admin-push.cjs");
test("stato privato: nessuna concessione superiore o wildcard",()=>{
  assert.equal(privateStateRules({rules:{}}),true);
  assert.equal(privateStateRules({rules:{".read":false,adminPushState:{".read":false,".write":false}}}),true);
  assert.equal(privateStateRules({rules:{".read":"auth != null"}}),false);
  assert.equal(privateStateRules({rules:{"$other":{".read":true}}}),false);
  assert.equal(privateStateRules({rules:{adminPushState:{".write":"auth != null"}}}),false);
  assert.equal(privateStateRules({rules:{adminPushState:{foo:{".read":true}}}}),false);
});
test("solo chiavi, differenze e nessun reinvio per storico",()=>{
  const a=pendingHashes({one:true}),b=pendingHashes({one:true,two:true});
  assert.equal(a.length,1);assert.notEqual(a[0],"one");
  assert.deepEqual(computeChanges(null,"r",a),{first:true,newCount:0});
  assert.equal(computeChanges({recipient:"r",pending:a},"r",b).newCount,1);
  assert.equal(computeChanges({recipient:"r",pending:b},"r",b).newCount,0);
  assert.equal(computeChanges({recipient:"r",pending:b},"r",a).newCount,0);
  assert.equal(computeChanges({recipient:"old",pending:a},"new",b).first,true);
  assert.throws(()=>pendingHashes({one:{titolo:"riservato"}}));
});
test("destinatario singolo: niente topic, niente dati evento",()=>{
  const token="test-token-"+"A".repeat(70);
  const m=message(token,1);
  assert.equal(m.token,token);assert.equal(m.topic,undefined);assert.equal(m.condition,undefined);
  assert.equal(m.webpush.fcmOptions.link,"https://chesifacerignola.it/admin.html");
  assert.equal(m.notification.body,"Nuovo evento da approvare.");
  assert.throws(()=>message("a b",1));assert.throws(()=>message("",1));
});

test("diagnostica limitata a codici noti, senza credenziali",()=>{
  assert.equal(safeDiagnostic({code:"messaging/authentication-error",message:"testo privato"}),"messaging/authentication-error");
  assert.equal(safeDiagnostic(new Error("invalid-recipient")),"invalid-recipient");
  assert.equal(safeDiagnostic({code:"token-segreto",message:"token-segreto"}),"causa-non-classificata");
});

test("stato vuoto RTDB: ripristino legacy e marker persistente",()=>{
  const recipient="a".repeat(64), updatedAt=1796119200000;
  const current=pendingHashes({one:true});
  for(const previous of [{recipient,updatedAt},{recipient,updatedAt,pending:false}]){
    assert.deepEqual(computeChanges(previous,recipient,[]),{first:false,newCount:0});
    assert.deepEqual(computeChanges(previous,recipient,current),{first:false,newCount:1});
  }
  assert.deepEqual(computeChanges({recipient,updatedAt,pending:current},recipient,current),{first:false,newCount:0});
  assert.deepEqual(computeChanges({recipient,updatedAt,pending:current},recipient,[]),{first:false,newCount:0});
  for(const invalid of [{recipient},{recipient,updatedAt:0},{recipient,updatedAt,pending:null},{recipient,updatedAt,pending:true},{recipient,updatedAt,pending:{}},{recipient,updatedAt,pending:false,extra:true},{recipient,updatedAt,extra:true},{recipient,updatedAt,pending:["bad"]}]){
    assert.throws(()=>computeChanges(invalid,recipient,current),/invalid-state/);
  }
  assert.throws(()=>computeChanges({recipient:"r",updatedAt},"r",current),/invalid-state/);
});

test("diagnostica aggregata senza chiavi, contenuti o destinatario",()=>{
  const current=pendingHashes({segnalazioneRiservata:true});
  const output=checkSummary(current,{first:false,newCount:1});
  assert.match(output,/Coda osservata: 1 richieste; nuove rispetto allo stato salvato: 1/);
  assert.ok(!output.includes("segnalazioneRiservata"));
  assert.ok(!output.includes(current[0]));
  assert.match(checkSummary([],{first:true,newCount:0}),/inizializzazione: sì/);
});
