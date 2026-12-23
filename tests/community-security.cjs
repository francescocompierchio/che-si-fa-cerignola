/* Eseguire solo con Firebase Emulator Suite, mai contro un DB reale.
   node --test tests/community-security.cjs (verifiche locali)
   CSFC_EMULATOR=1 FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000 node --test tests/community-security.cjs */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const rules=read("community-database.rules.json");
test("config Community separata e disattivazione sicura: nessun accesso DOM o Firebase quando spenta",()=>{
  const context={window:{}};
  vm.runInNewContext(read("community-config.js"),context);
  const config=context.window.CSF_COMMUNITY_CONFIG;
  assert.equal(config.enabled,true);
  assert.match(config.googleClientId,/^1064417630484-[a-z0-9]+\.apps\.googleusercontent\.com$/);
  assert.ok(!/signInWithRedirect\s*\(/.test(read("community.js")));
  assert.ok(!/signInWithPopup\s*\(/.test(read("community.js")));
  assert.ok(read("community-auth-callback.js").includes("signInWithCredential"));
  assert.ok(read("community-auth-callback.js").includes("history.replaceState"));
  assert.equal(config.firebase.projectId,"che-si-fa-community");
  assert.equal(new URL(config.firebase.databaseURL).hostname,"che-si-fa-community-default-rtdb.europe-west1.firebasedatabase.app");
  for (const disabled of [null,{...config,enabled:false}]) {
    vm.runInNewContext(read("community.js"),{window:{CSF_COMMUNITY_CONFIG:disabled}});
  }
  for(const firebase of [{projectId:"chesifa-cerignola",databaseURL:"https://example.com"},{projectId:"altro",databaseURL:"https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app"}]){
    vm.runInNewContext(read("community.js"),{window:{CSF_COMMUNITY_CONFIG:{enabled:true,firebase}}});
  }
  assert.equal(JSON.parse(rules).rules[".read"],false);
  assert.equal(JSON.parse(rules).rules[".write"],false);
});
test("modulo collegato senza modificare la logica eventi",()=>{
  const h=read("index.html");
  assert.ok(h.includes('src="community-config.js?v=4"'));
  assert.ok(h.includes('src="community.js?v=21"'));
  assert.ok(h.indexOf('src="community-config.js?v=4"')<h.indexOf('src="community.js?v=21"'));
});
test("conformità chat: sorgenti compilabili, accettazione, segnalazione esistente e percorso di cancellazione",()=>{
  const c=read("community.js"),privacy=read("community-privacy.html");
  new vm.Script(c);
  assert.match(c,/if\(!acceptedRules\)\{/);
  assert.ok(c.includes('Segnala messaggio e autore'));
  assert.ok(c.includes('db.ref("reports/"+uid).set'));
  assert.ok(c.includes('blockedAliases.has(code)'));
  assert.ok(c.includes('hiddenMessages.has(key)'));
  assert.ok(c.includes('blockedAliases.clear()'));
  assert.ok(c.includes('community-privacy.html#cancellazione-account'));
  assert.ok(c.includes('community-privacy.html#sicurezza-minori'));
  assert.ok(privacy.includes('id="sicurezza-minori"'));
  assert.ok(privacy.includes("CSAE")&&privacy.includes("CSAM")&&privacy.includes("Polizia Postale"));
  assert.ok(privacy.includes("Referente per la sicurezza dei minori"));
  assert.ok(read("index.html").includes("community-privacy.html#sicurezza-minori"));
  assert.ok(read("privacy.html").includes("community-privacy.html#sicurezza-minori"));
  assert.ok(!read("index.html").includes("app-release.apk"));
  assert.ok(privacy.includes('id="cancellazione-account"'));
  assert.ok(privacy.includes('https://wa.me/'));
  assert.ok(read("privacy.html").includes('community-privacy.html#cancellazione-account'));
});
test("regole effettive su emulatore: autorizzazioni, coda e segnalazioni",{skip:process.env.CSFC_EMULATOR!=="1"},async()=>{
  assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||"",/^127\.0\.0\.1:\d+$/);
  const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
  const {ref,set,get,query,orderByKey,limitToLast,serverTimestamp,update}=require("firebase/database");
  const [host,port]=process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
  const env=await initializeTestEnvironment({projectId:"demo-csf-community",database:{host,port:Number(port),rules}});
  try{
    const claims={email:"mario@example.com",email_verified:true,firebase:{sign_in_provider:"google.com"}};
    const user=env.authenticatedContext("reader",claims).database(), mod=env.authenticatedContext("moderator",claims).database(), guest=env.unauthenticatedContext().database();
    const id="-1234567890123456789";
    const msg={nick:"mar",domain:"example.com",email:"mario@example.com",shareEmail:true,text:"Quali eventi ci sono sabato?",createdAt:serverTimestamp(),state:"pending"};
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{settings:{open:true},moderators:{moderator:true}});});
    await assertFails(set(ref(guest,"submissions/reader"),msg));
    await assertFails(set(ref(user,"submissions/other"),msg));
    await assertFails(set(ref(user,"moderators/reader"),true));
    await assertFails(set(ref(user,"published/"+id),{nick:"Utente",text:"spam",createdAt:serverTimestamp()}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,state:"approved"}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,nick:"abc"}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,nick:"ma"}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,domain:"evil.com"}));
    const {email,shareEmail,...legacy}=msg;
    await assertFails(set(ref(user,"submissions/reader"),legacy));
    await assertFails(set(ref(user,"submissions/reader"),{...legacy,email}));
    await assertFails(set(ref(user,"submissions/reader"),{...legacy,shareEmail:true}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,shareEmail:false}));
    await assertFails(set(ref(user,"submissions/reader"),{...msg,email:"maria@example.com",shareEmail:true}));
    await assertFails(set(ref(mod,"submissions/reader"),{...msg,email:"mario@example.com",shareEmail:true}));
    const second=env.authenticatedContext("second",claims).database();
    await assertSucceeds(set(ref(second,"submissions/second"),{...msg,email:"mario@example.com",shareEmail:true}));
    await assertSucceeds(set(ref(user,"submissions/reader"),msg));
    await assertFails(set(ref(user,"submissions/reader"),msg));
    await assertFails(get(ref(user,"submissions")));
    await assertFails(get(ref(user,"published")));
    const approved={["published/"+id]:{nick:"mario@example.com",text:msg.text,createdAt:serverTimestamp()},["authors/"+id]:"reader","submissions/reader/state":"approved"};
    await assertFails(update(ref(mod),approved));
    await env.withSecurityRulesDisabled(async ctx=>{await update(ref(ctx.database()),approved);});
    await assertFails(get(query(ref(user,"published"),orderByKey(),limitToLast(40))));
    await assertSucceeds(get(query(ref(mod,"published"),orderByKey(),limitToLast(40))));
    await assertFails(get(query(ref(guest,"published"),orderByKey(),limitToLast(40))));
    await assertFails(get(ref(user,"authors/"+id)));
    await assertFails(set(ref(user,"submissions/reader"),msg));
    await assertSucceeds(set(ref(user,"reports/reader"),{messageId:id,createdAt:serverTimestamp(),state:"pending"}));
    await assertFails(set(ref(user,"reports/reader"),{messageId:id,createdAt:serverTimestamp(),state:"pending"}));
    await assertSucceeds(set(ref(mod,"bans/reader"),true));
    await assertFails(get(query(ref(user,"published"),orderByKey(),limitToLast(40))));
    await assertFails(set(ref(user,"submissions/reader"),msg));
  }finally{await env.cleanup();}
});

test("OIDC: ritorno diretto, nonce, state monouso, scadenza, nessun access token",()=>{
  const {webcrypto}=require("node:crypto");
  const window={};vm.runInNewContext(read("community-auth-flow.js"),{window,URL,URLSearchParams,Uint8Array,atob});
  const api=window.CsfCommunityOIDC;
  const client="1064417630484-example.apps.googleusercontent.com",now=1700000000000;
  const store=new Map(),storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)};
  const start=()=>new URL(api.start(client,storage,webcrypto,now));
  function fragment(u,override={},state=u.searchParams.get("state")){
    const data={aud:client,iss:"https://accounts.google.com",sub:"test",email_verified:true,nonce:u.searchParams.get("nonce"),iat:now/1000,exp:now/1000+3600,...override};
    const tok="header."+Buffer.from(JSON.stringify(data)).toString("base64url")+".signature";
    return "#"+new URLSearchParams({state,id_token:tok}).toString();
  }
  let u=start();
  assert.equal(u.origin,"https://accounts.google.com");
  assert.equal(u.searchParams.get("response_type"),"id_token");
  assert.equal(api.CALLBACK,"https://chesifacerignola.it/community-accesso.html");
  assert.equal(u.searchParams.get("redirect_uri"),api.CALLBACK);
  assert.equal(u.searchParams.get("state").length,64);
  assert.notEqual(u.searchParams.get("state"),u.searchParams.get("nonce"));
  assert.throws(()=>api.consume(fragment(u,{},"wrong"),client,storage,now),/session/);
  assert.ok(api.consume(fragment(u),client,storage,now).endsWith(".signature"));
  assert.throws(()=>api.consume(fragment(u),client,storage,now),/session/);
  for(const bad of [{nonce:"wrong"},{aud:"other"},{iss:"https://evil.example"},{email_verified:false},{exp:now/1000-1}]){
    u=start();assert.throws(()=>api.consume(fragment(u,bad),client,storage,now),/credential/);
  }
  u=start();assert.throws(()=>api.consume(fragment(u),client,storage,now+600001),/session/);
  u=start();assert.throws(()=>api.consume("#"+new URLSearchParams({state:u.searchParams.get("state"),error:"access_denied"}),client,storage,now),/cancelled/);
});
test("sessione Community LOCAL: riapertura senza nuovo login",async()=>{
  const nodes=[];
  class El{constructor(tag){this.tag=tag;this.hidden=false;this.children=[];nodes.push(this);}setAttribute(k,v){this[k]=v;if(k==="hidden")this.hidden=true;}append(...x){this.children.push(...x);}prepend(...x){this.children.unshift(...x);}replaceChildren(...x){this.children=x;}get childElementCount(){return this.children.length;}addEventListener(){}focus(){}}
  let persistence,callback,navigations=0;
  const auth={currentUser:{uid:"test",emailVerified:true},setPersistence:async p=>{persistence=p;},onAuthStateChanged:f=>{callback=f;f(auth.currentUser);return()=>{}},signOut:async()=>{}};
  const db={goOffline(){},goOnline(){},ref:()=>({once:async()=>({val:()=>false})})};
  const firebase={initializeApp:()=>({auth:()=>auth,database:()=>db}),auth:{Auth:{Persistence:{LOCAL:"local"}}}};
  const window={firebase,CsfCommunityOIDC:{start:()=>"https://accounts.google.com/test"}},document={createElement:t=>new El(t),createTextNode:t=>({textContent:t}),body:new El("body"),head:new El("head"),addEventListener(){}};
  const location={search:"",assign:()=>navigations++};
  vm.runInNewContext(read("community-config.js"),{window});
  window.CSF_COMMUNITY_CONFIG.guestMode=false;
  vm.runInNewContext(read("community.js"),{window,document,firebase,location,URLSearchParams});
  const el=id=>nodes.find(n=>n.id===id),login=nodes.find(n=>n.textContent==="Accedi con Google");
  await el("csfc-toggle").onclick();
  assert.equal(persistence,"local");
  assert.equal(login.hidden,true);
  assert.equal(el("csfc-consent"),undefined);
  assert.equal(el("csfc-share-email"),undefined);
  assert.match(el("csfc-email-notice").textContent,/nome di fantasia/);
  await el("csfc-toggle").onclick();await el("csfc-toggle").onclick();
  assert.equal(login.hidden,true);assert.equal(navigations,0);
});

test("ospiti: coda con UID, feed isolato, nessuna email, ban e ruoli",{skip:process.env.CSFC_EMULATOR!=="1"},async()=>{
  assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||"",/^127\.0\.0\.1:\d+$/);
  const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
  const {ref,set,get,query,orderByKey,limitToLast,serverTimestamp}=require("firebase/database");
  const [host,port]=process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
  const env=await initializeTestEnvironment({projectId:"demo-csf-community",database:{host,port:Number(port),rules}});
  try{
    const anon=env.authenticatedContext("guest1",{firebase:{sign_in_provider:"anonymous"}}).database();
    const mod=env.authenticatedContext("moderator",{email:"mod@example.com",email_verified:true,firebase:{sign_in_provider:"google.com"}}).database();
    const guest=env.unauthenticatedContext().database(),id="-1234567890123456789";
    const msg={guest:true,text:"Ci vediamo stasera?",createdAt:serverTimestamp(),state:"pending"};
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{settings:{open:true,guestOpen:false},moderators:{moderator:true},published:{[id]:{nick:"legacy@example.com",text:"Storico",createdAt:1}}});});
    await assertFails(set(ref(anon,"submissions/guest1"),msg));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"settings/guestOpen"),true);});
    await assertFails(set(ref(guest,"submissions/guest1"),msg));
    await assertFails(set(ref(anon,"submissions/other"),msg));
    await assertFails(set(ref(anon,"submissions/guest1"),{...msg,email:"fake@example.com"}));
    await assertFails(set(ref(anon,"moderators/guest1"),true));
    await assertFails(set(ref(anon,"guestPublished/"+id),{nick:"Ospite 0123456789ab",text:"spam",createdAt:1}));
    await assertFails(get(query(ref(anon,"published"),orderByKey(),limitToLast(40))));
    await assertSucceeds(set(ref(anon,"submissions/guest1"),msg));
    await assertFails(set(ref(anon,"submissions/guest1"),msg));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"guestPublished/"+id),{nick:"Ospite 0123456789ab",text:"Ciao",createdAt:1});});
    await assertSucceeds(get(query(ref(anon,"guestPublished"),orderByKey(),limitToLast(40))));
    await assertFails(get(ref(anon,"guestPublished")));
    await assertSucceeds(set(ref(anon,"reports/guest1"),{messageId:id,createdAt:serverTimestamp(),state:"pending"}));
    await assertSucceeds(set(ref(mod,"bans/guest1"),true));
    await assertFails(get(query(ref(anon,"guestPublished"),orderByKey(),limitToLast(40))));
    await assertFails(set(ref(anon,"submissions/guest1"),msg));
    await assertSucceeds(set(ref(mod,"guestPublished/"+id),null));
  }finally{await env.cleanup();}
});

for(const [adminEntry,liveMode] of [[false,false],[true,false],[false,true]])test(liveMode?"UI chat live: pubblicazione diretta atomica senza attesa":adminEntry?"UI admin: collegamento diretto, Google visibile e nessuna elevazione di ruolo":"UI ospite: accesso automatico senza Google, invio minimo e sessione conservata",async()=>{
  const nodes=[],writes=[],listeners=new Map();
  class El{
    constructor(tag){this.tag=tag;this.hidden=false;this.children=[];this.classList={add(){}};nodes.push(this);}
    setAttribute(k,v){this[k]=v;if(k==="hidden")this.hidden=true;}
    append(...x){this.children.push(...x);}
    prepend(...x){this.children.unshift(...x);}
    replaceChildren(...x){this.children=x;}
    get childElementCount(){return this.children.length;}
    addEventListener(type,fn){this["on"+type]=fn;}focus(){}
  }
  let callback,signins=0,navigations=0;
  const auth={currentUser:adminEntry?{uid:"guest1",isAnonymous:true}:null,setPersistence:async()=>{},onAuthStateChanged:f=>{callback=f;f(auth.currentUser);return()=>{}},signInAnonymously:async()=>{signins++;auth.currentUser={uid:"guest1",isAnonymous:true};callback(auth.currentUser);return {user:auth.currentUser}}};
  const db={goOffline(){},goOnline(){},ref:path=>({once:async()=>({val:()=>["settings/open","settings/guestOpen"].includes(path)||(liveMode&&path==="settings/liveOpen")?true:null}),push:()=>({key:"x".repeat(20)}),update:async value=>writes.push({path,value}),orderByKey(){return this},limitToLast(){return this},on(_type,fn){listeners.set(path,fn);fn({exists:()=>false,val:()=>null})},off(){},set:async value=>writes.push({path,value})})};
  const firebase={initializeApp:()=>({auth:()=>auth,database:()=>db}),auth:{Auth:{Persistence:{LOCAL:"local"}}},database:{ServerValue:{TIMESTAMP:123}}};
  const window={firebase,crypto:{getRandomValues:a=>a.fill(1)},CsfCommunityOIDC:{start:()=>{if(!adminEntry)throw Error("accesso Google non richiesto");return "https://accounts.google.com/test";}}},document={createElement:t=>new El(t),createTextNode:t=>({textContent:t}),body:new El("body"),head:new El("head"),addEventListener(){}};
  const location={search:adminEntry?"?community=admin":"",href:"https://chesifacerignola.it/?community=admin",assign:()=>navigations++};
  vm.runInNewContext(read("community-config.js"),{window});
  window.CSF_COMMUNITY_CONFIG.guestMode=true;
  const stored=new Map();
  const localStorage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)};
  vm.runInNewContext(read("community.js"),{window,document,firebase,location,URLSearchParams,URL,history:{replaceState(){}},localStorage,confirm:()=>true});
  const toggle=nodes.find(n=>n.id==="csfc-toggle"),form=nodes.find(n=>n.tag==="form"),input=nodes.find(n=>n.tag==="textarea");
  const login=nodes.find(n=>n.id==="csfc-admin-login");
  if(adminEntry){
    await new Promise(setImmediate);assert.equal(signins,0);assert.equal(form.hidden,false);assert.equal(login.hidden,false);assert.equal(login.textContent,"Accesso amministratore");
    assert.equal(nodes.find(n=>n.id==="csfc-moderation").hidden,true,"Il link non conferisce privilegi");
    login.onclick();assert.equal(navigations,1);
    await toggle.onclick();await toggle.onclick();assert.equal(login.hidden,true,"Il link vale solo per la sessione del pannello");return;
  }
  await toggle.onclick();assert.equal(signins,1);assert.equal(form.hidden,false);assert.equal(login.hidden,true);login.onclick();assert.equal(navigations,0);
  const acceptance=nodes.find(n=>n.id==="csfc-rules-acceptance"),check=acceptance.children[0];
  assert.equal(acceptance.hidden,false);
  const gatedFeed=nodes.find(n=>n.id==="csfc-feed");
  listeners.get("guestPublished")({exists:()=>true,forEach(fn){fn({key:"z".repeat(20),val:()=>({nick:"Ospite "+"03".repeat(8),text:"Messaggio riservato ai maggiorenni"})});}});
  assert.ok(gatedFeed.children.some(n=>n.textContent?.includes("Accetta le regole")),"Feed protetto prima della conferma");
  assert.ok(!gatedFeed.children.some(n=>n.tag==="article"),"Nessun messaggio prima dell’accettazione");
  input.value="Ci vediamo stasera?";await form.onsubmit({preventDefault(){}});
  assert.equal(writes.length,0,"Invio negato senza accettazione");
  check.checked=true;check.onchange();assert.equal(acceptance.hidden,true);
  assert.equal(JSON.parse(stored.get("csfc_safety_v1:guest1")).rulesVersion,2);
  assert.ok(gatedFeed.children.some(n=>n.tag==="article"),"Feed visibile solo dopo accettazione");
  listeners.get("guestPublished")({exists:()=>false,val:()=>null});
  await form.onsubmit({preventDefault(){}});
  assert.equal(writes.length,1);
  if(liveMode){const id="x".repeat(20),alias="01".repeat(8),v=JSON.parse(JSON.stringify(writes[0].value));assert.equal(writes[0].path,undefined);assert.deepEqual(v["guestPublished/"+id],{nick:"Ospite "+alias,text:"Ci vediamo stasera?",createdAt:123});assert.equal(v["authors/"+id],"guest1");assert.equal(v["liveReview/"+id],true);assert.equal(v["liveAliasOwners/"+alias],"guest1");assert.deepEqual(v["liveRate/guest1"],{messageId:id,createdAt:123});assert.ok(!Object.keys(v).some(k=>k.startsWith("submissions/")));}
  else{assert.equal(writes[0].path,"submissions/guest1");assert.deepEqual(JSON.parse(JSON.stringify(writes[0].value)),{guest:true,text:"Ci vediamo stasera?",createdAt:123,state:"pending"});}
  if(liveMode){
    const render= listeners.get("guestPublished");
    render({exists:()=>true,forEach(fn){
      fn({key:"a".repeat(20),val:()=>({nick:"Ospite "+"01".repeat(8),text:"Mio messaggio"})});
      fn({key:"b".repeat(20),val:()=>({nick:"Ospite "+"02".repeat(8),text:"Altro messaggio"})});
      fn({key:"c".repeat(20),val:()=>({nick:"storico@example.com",text:"Messaggio archiviato"})});
    }});
    assert.equal(nodes.filter(n=>n.tag==="button"&&n.textContent==="Elimina").length,1);
    assert.ok(!nodes.some(n=>n.tag==="strong"&&n.textContent.includes("@")));
    assert.ok(nodes.some(n=>n.tag==="strong"&&/^(DJ|Capitan|Mastro|Boss|Super|Dottor|Professor|Sir|Zio|Don|Mister|Chef|Maestro|Baron|Conte|Re|Ninja|Agente|Coach|Bard|Turbo|Comandante|Cavaliere|Astronauta) /.test(n.textContent)));
    const names=nodes.filter(n=>n.tag==="strong").map(n=>n.textContent);
    listeners.get("settings/creatorAliases")({val:()=>({["02".repeat(8)]:true})});
    assert.ok(nodes.some(n=>n.tag==="span"&&n.textContent==="♛ Creatore"));
    assert.ok(nodes.some(n=>n.tag==="strong"&&n.textContent==="Che Si Fa Cerignola"));
    assert.ok(!nodes.find(n=>n.id==="csfc-identity").textContent.includes("Creatore"),"L’utente normale non ottiene il ruolo");
    const feed=nodes.find(n=>n.id==="csfc-feed");
    const message=text=>feed.children.find(a=>a.children.some(n=>n.tag==="p"&&n.textContent===text));
    const action=(a,label)=>a.children.find(n=>n.tag==="details").children[1].children.find(n=>n.textContent===label);
    const other=message("Altro messaggio");
    assert.ok(other,"Messaggio altrui presente");
    await action(other,"Segnala messaggio e autore").onclick();
    assert.deepEqual(JSON.parse(JSON.stringify(writes[1])),{path:"reports/guest1",value:{messageId:"b".repeat(20),createdAt:123,state:"pending"}});
    await action(other,"Blocca utente").onclick();
    assert.equal(message("Altro messaggio"),undefined,"Blocco locale nasconde autore");
    assert.ok(message("Mio messaggio"),"Messaggi propri conservati");
    assert.equal(writes.length,2,"Blocco non altera il database pubblico");
    assert.ok(JSON.parse(stored.get("csfc_safety_v1:guest1")).aliases.includes("02".repeat(8)));
    await nodes.find(n=>n.textContent==="Sblocca tutti e mostra i messaggi").onclick();
    assert.ok(message("Altro messaggio"),"Sblocco ripristina autore");
    await action(message("Altro messaggio"),"Nascondi messaggio").onclick();
    assert.equal(message("Altro messaggio"),undefined,"Nascondi funziona");
  }
  await toggle.onclick();await toggle.onclick();assert.equal(signins,1);assert.equal(navigations,0);assert.equal(login.hidden,true);assert.equal(acceptance.hidden,true,"Accettazione conservata alla riapertura");
});

test("chat live: pubblicazione atomica visibile a due utenti, identità, storico, anti-abuso e rimozione",{skip:process.env.CSFC_EMULATOR!=="1"},async()=>{
  assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||"",/^127\.0\.0\.1:\d+$/);
  const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
  const {ref,set,get,update,query,orderByKey,limitToLast,endBefore,serverTimestamp}=require("firebase/database");
  const [host,port]=process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
  const env=await initializeTestEnvironment({projectId:"demo-csf-community",database:{host,port:Number(port),rules}});
  const claims={firebase:{sign_in_provider:"anonymous"}};
  const alice=env.authenticatedContext("live-a",claims).database(),bob=env.authenticatedContext("live-b",claims).database();
  const mod=env.authenticatedContext("moderator",{email:"mod@example.com",email_verified:true,firebase:{sign_in_provider:"google.com"}}).database();
  const outsider=env.unauthenticatedContext().database();
  const id="a".repeat(20),id2="b".repeat(20),id3="c".repeat(20),alias="1".repeat(16),alias2="2".repeat(16);
  function payload(uid,mid,code,text="Ci vediamo stasera?",register=true){
    const ts=serverTimestamp(),value={["guestPublished/"+mid]:{nick:"Ospite "+code,text,createdAt:ts},["authors/"+mid]:uid,["liveReview/"+mid]:true,["liveRate/"+uid]:{messageId:mid,createdAt:ts}};
    if(register){value["liveAliases/"+uid]=code;value["liveAliasOwners/"+code]=uid;}return value;
  }
  const feed=d=>query(ref(d,"guestPublished"),orderByKey(),limitToLast(40));
  try{
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{settings:{open:true,guestOpen:true,liveOpen:false},moderators:{moderator:true}});});
    await assertFails(update(ref(alice),payload("live-a",id,alias)));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"settings/liveOpen"),true);});
    const incomplete=payload("live-a",id,alias);delete incomplete["liveReview/"+id];
    await assertFails(update(ref(alice),incomplete));
    await assertFails(update(ref(alice),payload("live-a",id,alias,"Sei uno stronzo")));
    await assertFails(update(ref(alice),payload("live-a",id,alias,"scrivi a test@example.com")));
    await assertSucceeds(update(ref(alice),payload("live-a",id,alias)));
    const publicMsg=(await assertSucceeds(get(feed(bob)))).val()[id];
    assert.equal(publicMsg.text,"Ci vediamo stasera?");
    assert.equal(publicMsg.nick,"Ospite "+alias);
    assert.deepEqual(Object.keys(publicMsg).sort(),["createdAt","nick","text"]);
    await assertFails(get(feed(outsider)));await assertFails(get(ref(bob,"authors/"+id)));
    await assertFails(get(ref(bob,"liveAliasOwners/"+alias)));await assertFails(get(ref(bob,"liveReview/"+id)));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"settings/creatorAliases"),{[alias]:true});await set(ref(ctx.database(),"settings/creatorUid"),"owner");});
    assert.equal((await assertSucceeds(get(ref(bob,"settings/creatorAliases")))).val()[alias],true);
    await assertFails(get(ref(outsider,"settings/creatorAliases")));
    await assertFails(get(ref(bob,"settings/creatorUid")));
    await assertFails(set(ref(bob,"settings/creatorAliases/"+alias2),true));
    await assertFails(set(ref(mod,"settings/creatorAliases/"+alias2),true));
    await assertFails(update(ref(bob),payload("live-b",id2,alias)));
    await assertFails(update(ref(alice),payload("live-a",id3,alias,"Ancora",false)));
    await assertSucceeds(update(ref(bob),payload("live-b",id2,alias2,"Buonasera")));
    assert.equal(Object.keys((await get(feed(alice))).val()).length,2);
    const previous=await assertSucceeds(get(query(ref(alice,"guestPublished"),orderByKey(),endBefore(id2),limitToLast(40))));
    assert.ok(previous.val()[id]);
    await assertFails(set(ref(bob,"guestPublished/"+id+"/text"),"Alterato"));
    await assertFails(update(ref(bob),{["guestPublished/"+id]:null,["authors/"+id]:null}));
    await assertFails(set(ref(alice,"guestPublished/"+id),null));
    await assertSucceeds(update(ref(alice),{["guestPublished/"+id]:null,["authors/"+id]:null}));
    assert.equal((await get(feed(bob))).val()[id],undefined);
    await assertSucceeds(update(ref(mod),{["guestPublished/"+id2]:null,["authors/"+id2]:null}));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"bans/live-b"),true);});
    await assertFails(update(ref(bob),payload("live-b",id3,alias2,"Ciao",false)));
  }finally{await env.cleanup();}
});

test("badge messaggi verificati: solo contatore valido, aggiornamento e lettura dopo consenso",async()=>{
  const {valid,unread,label,controller}=require("../community-unread.js");
  let time=500000*3600000,visible=true,consent=false,seen=null,value=0,fetches=0,fail=false;
  const meta=(seq,n=seq)=>({version:1,seq,buckets:{"500000":Math.min(10,n)}});
  let data=meta(3);
  assert.equal(valid(data),true);
  assert.equal(unread(data,null,time),3);assert.equal(unread(data,{version:1,seq:1},time),2);
  assert.equal(unread(meta(100),null,time),10);assert.equal(label(10),"9+");
  assert.equal(unread(data,null,time+24*3600000),0);
  assert.equal(unread({...data,uid:"x"},null,time),0);
  assert.equal(unread({...data,seq:-1},null,time),0);
  assert.equal(unread({...data,buckets:{"500000":11}},null,time),0);
  assert.equal(unread({...data,buckets:{"500000":5}},null,time),0);
  const c=controller({fetchActivity:async()=>{fetches++;if(fail)throw Error("no");return data;},visible:()=>visible,canRead:()=>consent,readSeen:()=>seen,writeSeen:x=>{seen=x;},render:x=>{value=x;},now:()=>time});
  assert.equal(await c.check(),true);assert.equal(value,3);assert.equal(seen,null);
  assert.equal(await c.check(),false);assert.equal(fetches,1);
  assert.equal(c.markRead(),false);assert.equal(value,3);assert.equal(seen,null);
  consent=true;assert.equal(c.markRead(),true);assert.equal(value,0);assert.deepEqual(seen,{version:1,seq:3});
  consent=false;data=meta(5);time+=180000;assert.equal(await c.check(),true);assert.equal(value,2);
  visible=false;c.hide();assert.equal(value,0);assert.equal(await c.check(),false);
  visible=true;time+=180000;assert.equal(await c.check(),true);assert.equal(value,2);
  seen={version:1,seq:4};c.storage();assert.equal(value,1);
  time+=180000;fail=true;assert.equal(await c.check(),false);assert.equal(value,0);
  time+=180000;fail=false;data={version:2,seq:5,buckets:{"500000":5}};await c.check();assert.equal(value,0);assert.equal(c.markRead(),false);
});

test("emulatore badge: solo aggregato pubblico, nessuna scrittura o estensione dei dati", {skip:process.env.CSFC_EMULATOR!=="1"},async()=>{
  assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||"",/^127\.0\.0\.1:\d+$/);
  const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
  const {ref,set,get,query,orderByKey,limitToLast}=require("firebase/database");
  const [host,port]=process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
  const env=await initializeTestEnvironment({projectId:"demo-csf-community",database:{host,port:Number(port),rules}});
  const path="settings/publicChatActivity",id="a".repeat(20),meta={version:1,seq:3,buckets:{"500000":3}};
  try{
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{settings:{open:true,guestOpen:true,liveOpen:true,creatorAliases:{"abcdef123456":true},creatorUid:"owner",publicChatActivity:meta},guestPublished:{[id]:{nick:"Ospite abcdef123456",text:"Fixture",createdAt:1700000000000}},authors:{[id]:"owner"},moderators:{owner:true}});});
    const publicDb=env.unauthenticatedContext().database();
    const anon=env.authenticatedContext("guest",{firebase:{sign_in_provider:"anonymous"}}).database();
    const owner=env.authenticatedContext("owner",{email_verified:true,firebase:{sign_in_provider:"google.com"}}).database();
    assert.deepEqual((await assertSucceeds(get(ref(publicDb,path)))).val(),meta);
    for(const forbidden of ["settings","settings/open","settings/creatorAliases","settings/creatorUid","authors","authors/"+id,"moderators","guestPublished","liveReview","submissions"])await assertFails(get(ref(publicDb,forbidden)));
    await assertFails(get(query(ref(publicDb,"guestPublished"),orderByKey(),limitToLast(40))));
    for(const db of [publicDb,anon,owner]){
      await assertFails(set(ref(db,path),{...meta,seq:99}));
      await assertFails(set(ref(db,path+"/seq"),99));
      await assertFails(set(ref(db,path),null));
    }
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"settings/guestOpen"),false);});
    await assertFails(get(ref(publicDb,path)));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"settings/guestOpen"),true);await set(ref(ctx.database(),"settings/open"),false);});
    await assertFails(get(ref(publicDb,path)));
  }finally{await env.cleanup();}
});

test("badge DOM: somma annuncio e messaggi, nessun accesso al feed o credenziali",async()=>{
  const {start}=require("../community-unread.js");
  const handlers=new Map(),attributes=new Map([["data-official-unread","1"]]),timers=new Map(),store=new Map();
  let id=0,calls=0,canRead=false;
  const toggle={setAttribute:(k,v)=>attributes.set(k,v),getAttribute:k=>attributes.get(k)??null,removeAttribute:k=>attributes.delete(k),addEventListener:(k,fn)=>handlers.set("toggle:"+k,fn)};
  const doc={hidden:false,addEventListener:(k,fn)=>handlers.set("doc:"+k,fn)};
  const win={AbortController,setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:key=>timers.delete(key),addEventListener:(k,fn)=>handlers.set("win:"+k,fn),localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},fetch:async(url,opts)=>{
    calls++;assert.equal(url,"https://che-si-fa-community-default-rtdb.europe-west1.firebasedatabase.app/settings/publicChatActivity.json");
    assert.equal(opts.credentials,"omit");assert.equal(opts.referrerPolicy,"no-referrer");assert.equal(opts.redirect,"error");
    return {ok:true,text:async()=>JSON.stringify({version:1,seq:3,buckets:{[Math.floor(Date.now()/3600000)]:3}})};
  }};
  const wrong=start({win,doc,toggle,canRead:()=>canRead,databaseURL:"https://example.com"});assert.equal(wrong,null);
  const api=start({win,doc,toggle,canRead:()=>canRead,databaseURL:"https://che-si-fa-community-default-rtdb.europe-west1.firebasedatabase.app"});
  const [first,task]=[...timers][0];timers.delete(first);await task.fn();
  assert.equal(calls,1);assert.equal(attributes.get("data-public-unread"),"4");
  attributes.delete("data-official-unread");handlers.get("toggle:csfc-official-unread")();assert.equal(attributes.get("data-public-unread"),"3");
  assert.equal(api.markRead(),false);assert.equal(store.size,0);
  canRead=true;assert.equal(api.markRead(),true);assert.equal(store.size,1);assert.equal(attributes.has("data-public-unread"),false);
  doc.hidden=true;handlers.get("doc:visibilitychange")();assert.equal(timers.size,0);
  doc.hidden=false;handlers.get("doc:visibilitychange")();const [second,next]=[...timers][0];timers.delete(second);await next.fn();assert.equal(calls,1);
  handlers.get("win:pagehide")();assert.equal(timers.size,0);
});

test("creatore: coda privata riservata al titolare verificato e sola cancellazione", {skip:process.env.CSFC_EMULATOR!=="1"},async()=>{
  assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||"",/^127\.0\.0\.1:\d+$/);
  const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
  const {ref,set,get,query,orderByKey,limitToLast}=require("firebase/database");
  const [host,port]=process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(":");
  const env=await initializeTestEnvironment({projectId:"demo-csf-community",database:{host,port:Number(port),rules}});
  const id="a".repeat(20),record={text:"Annuncio ufficiale fittizio",createdAt:1700000000000,heldAt:1700000000001};
  const claims={email_verified:true,firebase:{sign_in_provider:"google.com"}};
  try{
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{settings:{open:true,guestOpen:true,creatorUid:"owner"},moderators:{owner:true,other:true},creatorHeld:{[id]:record}});});
    const owner=env.authenticatedContext("owner",claims).database();
    const others=[env.unauthenticatedContext().database(),env.authenticatedContext("other",claims).database(),env.authenticatedContext("owner",{firebase:{sign_in_provider:"anonymous"}}).database(),env.authenticatedContext("guest",claims).database()];
    const held=db=>query(ref(db,"creatorHeld"),orderByKey(),limitToLast(40));
    assert.deepEqual((await assertSucceeds(get(held(owner)))).val(),{[id]:record});
    for(const db of others){
      await assertFails(get(held(db)));await assertFails(set(ref(db,"creatorHeld/"+id),null));
    }
    await assertFails(get(ref(owner,"creatorHeld")));
    await assertFails(set(ref(owner,"creatorHeld/"+id),{...record,text:"Sostituzione"}));
    await assertFails(set(ref(owner,"creatorHeld/"+"b".repeat(20)),record));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"moderators/owner"),false);});
    await assertFails(get(held(owner)));
    await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),"moderators/owner"),true);});
    await assertSucceeds(set(ref(owner,"creatorHeld/"+id),null));
    assert.equal((await assertSucceeds(get(held(owner)))).exists(),false);
  }finally{await env.cleanup();}
});
