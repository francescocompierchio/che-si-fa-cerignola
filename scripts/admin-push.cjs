"use strict";
const crypto=require("node:crypto");
const DB_URL="https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app";
const ADMIN_URL="https://francescocompierchio.github.io/che-si-fa-cerignola/admin.html";
const STATE_PATH="adminPushState";
const hash=value=>crypto.createHash("sha256").update(String(value)).digest("hex");
const denied=value=>value===undefined||value===false||value==="false";
function privateStateRules(document){
  const rules=document?.rules;
  if(!rules||!denied(rules[".read"])||!denied(rules[".write"])||Object.keys(rules).some(k=>k.startsWith("$")))return false;
  const state=rules[STATE_PATH];
  if(state===undefined)return true; // default deny, no ancestor grant or wildcard
  return !!state&&typeof state==="object"&&!Array.isArray(state)&&Object.keys(state).every(k=>[".read",".write"].includes(k))&&denied(state[".read"])&&denied(state[".write"]);
}
function pendingHashes(value){
  if(value===null)return [];
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("invalid-queue");
  const keys=Object.keys(value);
  if(keys.length>1000||keys.some(k=>!k||value[k]!==true))throw Error("queue-limit-or-invalid");
  return keys.map(hash).sort();
}
function computeChanges(state,recipient,current){
  if(!state||state.recipient!==recipient)return {first:true,newCount:0};
  if(!Array.isArray(state.pending)||state.pending.length>1000||state.pending.some(k=>typeof k!=="string"||!/^[a-f0-9]{64}$/.test(k)))throw Error("invalid-state");
  const previous=new Set(state.pending);
  return {first:false,newCount:current.filter(k=>!previous.has(k)).length};
}
function message(token,count,test=false){
  if(typeof token!=="string"||token.length<50||token.length>4096||/\s/.test(token))throw Error("invalid-recipient");
  const body=test?"Notifica di prova. Apri il pannello admin.":count===1?"Nuovo evento da approvare.":count+" nuovi eventi da approvare.";
  return {token,notification:{title:"Che Si Fa Cerignola",body},webpush:{headers:{TTL:"3600"},notification:{tag:"csf-admin-push",icon:"https://francescocompierchio.github.io/che-si-fa-cerignola/csf-icon-v2.svg"},fcmOptions:{link:ADMIN_URL}}};
}
async function run(){
  const {initializeApp,cert,deleteApp}=require("firebase-admin/app");
  const {getDatabase}=require("firebase-admin/database");
  const {getMessaging}=require("firebase-admin/messaging");
  const token=(process.env.ADMIN_PUSH_TOKEN||"").trim();
  message(token,1); // reject malformed/missing single-device recipient before credentials
  const raw=JSON.parse(process.env.EVENT_STATS_FIREBASE_SERVICE_ACCOUNT||"null");
  if(raw?.project_id!=="chesifa-cerignola")throw Error("invalid-project");
  const credential=cert(raw);
  const app=initializeApp({credential,databaseURL:DB_URL});
  try{
    const db=getDatabase(app);
    if(process.env.ADMIN_PUSH_TEST==="true"){
      await getMessaging(app).send(message(token,0,true));
      console.log("Notifica di prova accettata da FCM (ricezione da verificare sul dispositivo).");
      return;
    }
    const rules=await db.getRulesJSON();
    if(!privateStateRules(rules))throw Error("private-state-rules-not-verified");
    // REST shallow reads keys only: never download titles, posters, contacts or bodies.
    const access=await credential.getAccessToken();
    const res=await fetch(DB_URL+"/segnalazioniDaApprovare.json?shallow=true",{headers:{Authorization:"Bearer "+access.access_token},redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error("queue-read-failed");
    const current=pendingHashes(await res.json());
    const ref=db.ref(STATE_PATH);
    const previous=(await ref.get()).val();
    const recipient=hash(token);
    const changes=computeChanges(previous,recipient,current);
    if(changes.newCount>0)await getMessaging(app).send(message(token,changes.newCount));
    // Keep previous state if delivery request fails. At-least-once if state save fails.
    await ref.set({recipient,pending:current,updatedAt:Date.now()});
    console.log(changes.first?"Inizializzazione: nessuna notifica per lo storico.":changes.newCount>0?"Richiesta di notifica accettata da FCM.":"Nessuna nuova richiesta.");
  }finally{await deleteApp(app);}
}
module.exports={privateStateRules,pendingHashes,computeChanges,message};
if(require.main===module)run().catch(()=>{console.error("Invio sospeso: verifica configurazione, regole private e autorizzazioni FCM. Nessun dato sensibile nei log.");process.exitCode=1;});
