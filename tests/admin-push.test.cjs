"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {privateStateRules,pendingHashes,computeChanges,message,safeDiagnostic}=require("../scripts/admin-push.cjs");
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
  assert.equal(m.webpush.fcmOptions.link,"https://francescocompierchio.github.io/che-si-fa-cerignola/admin.html");
  assert.equal(m.notification.body,"Nuovo evento da approvare.");
  assert.throws(()=>message("a b",1));assert.throws(()=>message("",1));
});

test("diagnostica limitata a codici noti, senza credenziali",()=>{
  assert.equal(safeDiagnostic({code:"messaging/authentication-error",message:"testo privato"}),"messaging/authentication-error");
  assert.equal(safeDiagnostic(new Error("invalid-recipient")),"invalid-recipient");
  assert.equal(safeDiagnostic({code:"token-segreto",message:"token-segreto"}),"causa-non-classificata");
});
