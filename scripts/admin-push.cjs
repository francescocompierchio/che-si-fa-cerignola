"use strict";
const crypto=require("node:crypto");
const DB_URL="https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app";
const ADMIN_URL="https://chesifacerignola.it/admin.html";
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
  // RTDB removes empty arrays. Accept only the exact legacy empty-state shape
  // written by this script, or the explicit empty marker used from now on.
  const validStamp=Number.isSafeInteger(state.updatedAt)&&state.updatedAt>0;
  const validRecipient=typeof state.recipient==="string"&&/^[a-f0-9]{64}$/.test(state.recipient);
  const own=key=>Object.prototype.hasOwnProperty.call(state,key);
  const legacyEmpty=!own("pending")&&Object.keys(state).length===2&&own("recipient")&&own("updatedAt");
  const explicitEmpty=state.pending===false&&Object.keys(state).length===3&&own("recipient")&&own("pending")&&own("updatedAt");
  const pending=(validStamp&&validRecipient&&(legacyEmpty||explicitEmpty))?[]:state.pending;
  if(!Array.isArray(pending)||pending.length>1000||pending.some(k=>typeof k!=="string"||!/^[a-f0-9]{64}$/.test(k)))throw Error("invalid-state");
  const previous=new Set(pending);
  return {first:false,newCount:current.filter(k=>!previous.has(k)).length};
}
function checkSummary(current,changes){
  return "Coda osservata: "+current.length+" richieste; nuove rispetto allo stato salvato: "+changes.newCount+"; inizializzazione: "+(changes.first?"sì":"no")+".";
}
function message(token,count,test=false){
  if(typeof token!=="string"||token.length<50||token.length>4096||/\s/.test(token))throw Error("invalid-recipient");
  const body=test?"Notifica di prova. Apri il pannello admin.":count===1?"Nuovo evento da approvare.":count+" nuovi eventi da approvare.";
  return {token,notification:{title:"Che Si Fa Cerignola",body},webpush:{headers:{TTL:"3600"},notification:{tag:"csf-admin-push",icon:"https://chesifacerignola.it/csf-icon-v2.svg"},fcmOptions:{link:ADMIN_URL}}};
}
const diagnosticCodes=new Set([
  "invalid-recipient","invalid-project","private-state-rules-not-verified","queue-read-failed","invalid-queue","queue-limit-or-invalid","invalid-state",
  "messaging/invalid-argument","messaging/invalid-registration-token","messaging/registration-token-not-registered",
  "messaging/mismatched-credential","messaging/authentication-error","messaging/third-party-auth-error",
  "messaging/invalid-apns-credentials","messaging/server-unavailable","messaging/internal-error","messaging/unknown-error",
  "messaging/message-rate-exceeded","messaging/quota-exceeded","app/invalid-credential","app/invalid-argument","app/network-error",
  "PERMISSION_DENIED","UNAUTHENTICATED"
]);
let stage="configurazione";
function safeDiagnostic(error){
  if(diagnosticCodes.has(error?.code))return error.code;
  if(diagnosticCodes.has(error?.message))return error.message;
  return "causa-non-classificata";
}
async function run(){
  const {initializeApp,cert,deleteApp}=require("firebase-admin/app");
  const {getDatabase}=require("firebase-admin/database");
  const {getMessaging}=require("firebase-admin/messaging");
  const token=(process.env.ADMIN_PUSH_TOKEN||"").trim();
  message(token,1); // reject malformed/missing single-device recipient before credentials
  stage="credenziale-progetto";
  const raw=JSON.parse(process.env.EVENT_STATS_FIREBASE_SERVICE_ACCOUNT||"null");
  if(raw?.project_id!=="chesifa-cerignola")throw Error("invalid-project");
  const credential=cert(raw);
  const app=initializeApp({credential,databaseURL:DB_URL});
  try{
    const db=getDatabase(app);
    if(process.env.ADMIN_PUSH_TEST==="true"){
      stage="invio-FCM-test";
      await getMessaging(app).send(message(token,0,true));
      console.log("Notifica di prova accettata da FCM (ricezione da verificare sul dispositivo).");
      return;
    }
    stage="lettura-regole";
    const rules=await db.getRulesJSON();
    if(!privateStateRules(rules))throw Error("private-state-rules-not-verified");
    // REST shallow reads keys only: never download titles, posters, contacts or bodies.
    stage="lettura-coda";
    const access=await credential.getAccessToken();
    const res=await fetch(DB_URL+"/segnalazioniDaApprovare.json?shallow=true",{headers:{Authorization:"Bearer "+access.access_token},redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error("queue-read-failed");
    const current=pendingHashes(await res.json());
    const ref=db.ref(STATE_PATH);
    stage="lettura-stato";
    const previous=(await ref.get()).val();
    const recipient=hash(token);
    const changes=computeChanges(previous,recipient,current);
    console.log(checkSummary(current,changes));
    stage="invio-FCM";
    if(changes.newCount>0)await getMessaging(app).send(message(token,changes.newCount));
    // Keep previous state if delivery request fails. At-least-once if state save fails.
    stage="salvataggio-stato";
    await ref.set({recipient,pending:current.length?current:false,updatedAt:Date.now()});
    console.log(changes.first?"Inizializzazione: nessuna notifica per lo storico.":changes.newCount>0?"Richiesta di notifica accettata da FCM.":"Nessuna nuova richiesta.");
  }finally{await deleteApp(app);}
}
module.exports={privateStateRules,pendingHashes,computeChanges,message,safeDiagnostic,checkSummary};
if(require.main===module)run().catch(error=>{console.error("Invio sospeso. Fase: "+stage+"; codice: "+safeDiagnostic(error)+". Nessun dato sensibile nei log.");process.exitCode=1;});
