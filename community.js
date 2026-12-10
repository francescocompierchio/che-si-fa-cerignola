/* Community separata: nessuna connessione finché non configurata. */
(() => {
  "use strict";
  const config=window.CSF_COMMUNITY_CONFIG;
  if(!config || config.enabled!==true || !config.firebase || !config.firebase.projectId ||
     !config.firebase.databaseURL || config.firebase.projectId==="chesifa-cerignola" || /chesifa-cerignola-default-rtdb/i.test(config.firebase.databaseURL)) return;
  const guestMode=config.guestMode===true;
  const entry=typeof location!=="undefined"?new URLSearchParams(location.search).get("community"):null;
  let adminEntry=entry==="admin",guestActive=false,liveActive=false,liveAlias=null,legacyAlias=null,lastSend=0;
  const $=(tag,text,attrs={})=>{
    const n=document.createElement(tag);
    if(text!==null)n.textContent=text;
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    return n;
  };
  const root=$("aside",null,{id:"csfc","aria-label":"Community"});
  const toggle=$("button","Community",{id:"csfc-toggle",type:"button","aria-expanded":"false","aria-controls":"csfc-panel"});
  const panel=$("section",null,{id:"csfc-panel",hidden:"",role:"region","aria-labelledby":"csfc-title"});
  const title=$("h2","Che Si Fa Community",{id:"csfc-title"});
  const close=$("button","Chiudi",{type:"button","aria-label":"Chiudi community"});
  const header=$("header");header.append(title,close);
  const status=$("div","",{id:"csfc-status",role:"status"});
  const info=$("small",guestMode?"Accesso ospite senza email. Non condividere dati personali.":"Il tuo indirizzo Google completo sarà visibile agli iscritti quando pubblichi un messaggio. Non condividere altri dati personali.",{id:"csfc-email-notice"});
  const feed=$("div",null,{id:"csfc-feed",role:"log","aria-label":"Conversazione pubblica"});
  const older=$("button","Carica messaggi precedenti",{type:"button",hidden:"",id:"csfc-older"});
  const rulesNotice=$("small","Community riservata ai maggiorenni. ",{id:"csfc-rules-notice"});
  const privacy=$("a","Regole e informativa privacy",{href:"community-privacy.html",target:"_blank",rel:"noopener noreferrer"});rulesNotice.append(privacy);
  const login=$("button","Accedi con Google",{id:"csfc-admin-login",type:"button",class:"csfc-primary"});
  login.hidden=guestMode&&!adminEntry;
  const browserHint=$("small","L’accesso si apre nella stessa pagina e torna direttamente alla Community.",{hidden:""});
  const logout=$("button","Esci",{type:"button",hidden:"",class:"csfc-logout"});
  const actions=$("div",null,{class:"csfc-header-actions"});actions.append(logout,close);header.append(actions);
  const identity=$("small","",{id:"csfc-identity"});
  const msg=$("textarea",null,{required:"",maxlength:"300",rows:"3",placeholder:"Scrivi un messaggio sugli eventi…","aria-label":"Messaggio"});
  const send=$("button","Invia messaggio",{type:"submit",class:"csfc-primary"});
  const form=$("form",null,{hidden:""});form.append(identity,msg,send);
  const mod=$("div",null,{id:"csfc-moderation",hidden:"","aria-label":"Segnalazioni"});
  panel.append(header,info,status,older,feed,rulesNotice,login,browserHint,form,mod);
  root.append(toggle,panel);document.body.append(root);
  let app,auth,db,user,authUnsub,off=[],generation=0,opening=false,moderator=false,blocked=false;
  let authInit,persistenceLimited=false;
  const stop=()=>{generation++;for(const f of off.splice(0))f();feed.replaceChildren();older.hidden=true;mod.replaceChildren();if(db)db.goOffline();};
  const error=()=>{status.textContent="Community temporaneamente non disponibile. Nessun messaggio è stato pubblicato automaticamente.";};
  const listen=(q,cb)=>{q.on("value",cb,error);const cancel=()=>{q.off("value",cb);const i=off.indexOf(cancel);if(i>=0)off.splice(i,1);};off.push(cancel);return cancel;};
  function button(label,fn){const n=$("button",label,{type:"button"});n.addEventListener("click",async()=>{n.disabled=true;try{await fn();}catch{error();}finally{n.disabled=false;}});return n;}
  function safeText(v){return typeof v==="string"?v:"";}
  function checkText(t){return t.length>0&&t.length<=300&&!/(https?:|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d[\d\s-]{7,}\d)/i.test(t);}
  function identityFromEmail(u){
    if(!u?.emailVerified||typeof u.email!=="string"||u.email.length>254||! /^[A-Za-z0-9._+%-]+@[A-Za-z0-9.-]+$/.test(u.email))return null;
    const at=u.email.lastIndexOf("@");if(at<1)return null;
    const nick=u.email.slice(0,at).slice(0,3),domain=u.email.slice(at+1);
    if(!/^[A-Za-z0-9._+%-]{1,3}$/.test(nick)||! /^[A-Za-z0-9.-]{1,100}$/.test(domain))return null;
    return {nick,domain,email:u.email};
  }
  async function loadAuth(){
    if(window.firebase?.auth)return;
    await new Promise((resolve,reject)=>{const s=$("script",null,{src:"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"});s.onload=resolve;s.onerror=reject;document.head.append(s);});
  }
  function beginGoogle(){
    if(panel.hidden||login.hidden||(guestMode&&!adminEntry)||(user&&!user.isAnonymous)||login.disabled)return;
    try{
      login.disabled=true;
      status.textContent="Apertura accesso Google…";
      location.assign(window.CsfCommunityOIDC.start(config.googleClientId,localStorage,window.crypto));
    }catch{
      login.disabled=false;browserHint.hidden=false;
      status.textContent="Il browser non consente di avviare l’accesso. Apri la Community in Chrome e riprova.";
    }
  }
  async function init(){
    if(authInit)return authInit;
    authInit=(async()=>{
      await loadAuth();
      app=firebase.apps?.find(a=>a.name==="csf-community")||firebase.initializeApp(config.firebase,"csf-community");
      auth=app.auth();db=app.database();
      // Firebase gestisce e rinnova la sessione: nessun token copiato a mano.
      try{await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);}
      catch{persistenceLimited=true;}
      // Attendi il ripristino della sessione prima di proporre un nuovo accesso.
      await new Promise((resolve,reject)=>{
        let first=true;
        authUnsub=auth.onAuthStateChanged(u=>{
          user=u;
          if(first){first=false;resolve();return;}
          if(!panel.hidden)refresh();
        },e=>{if(first){first=false;reject(e);}else error();});
      });
    })().catch(e=>{authInit=null;throw e;});
    return authInit;
  }
  async function refresh(){
    stop();const g=generation;moderator=false;blocked=false;
    const signed=!!user;
    guestActive=false;liveActive=false;liveAlias=null;legacyAlias=null;lastSend=0;
    login.hidden=(guestMode&&!adminEntry)||(signed&&!user.isAnonymous);login.textContent=guestMode&&adminEntry?"Accesso amministratore":"Accedi con Google";login.disabled=false;rulesNotice.hidden=false;logout.hidden=!signed||!!user.isAnonymous;form.hidden=true;mod.hidden=true;browserHint.hidden=login.hidden||signed;
    info.textContent=guestMode?"Accesso ospite senza email. I messaggi vengono moderati; usa la chat senza condividere dati personali.":"Il tuo indirizzo Google completo sarà visibile agli iscritti quando pubblichi un messaggio. Non condividere altri dati personali.";
    if(!signed){status.textContent=guestMode?(adminEntry?"Accedi con il tuo account Google autorizzato.":"Accesso ospite non disponibile. Riapri la Community per riprovare."):"Accedi con Google per leggere e partecipare.";return;}
    db.goOnline();status.textContent="Connessione…";
    try{
      const [m,b,c,guest,live]=await Promise.all([db.ref("moderators/"+user.uid).once("value"),db.ref("bans/"+user.uid).once("value"),db.ref("settings/open").once("value"),guestMode?db.ref("settings/guestOpen").once("value"):Promise.resolve(null),guestMode?db.ref("settings/liveOpen").once("value").catch(()=>null):Promise.resolve(null)]);
      if(g!==generation||panel.hidden)return;
      moderator=!user.isAnonymous&&user.emailVerified===true&&m.val()===true;blocked=b.val()===true;
      guestActive=guestMode&&guest?.val()===true;liveActive=guestActive&&live?.val()===true;
      if(guestActive&&adminEntry)login.textContent="Accesso amministratore";
      if(c.val()!==true){status.textContent="Community non ancora aperta.";return;}
      if(blocked){status.textContent="Account sospeso dalla community.";return;}
      const verified=identityFromEmail(user);
      if(!guestActive&&!verified){status.textContent="Accesso ospite non ancora aperto.";return;}
      if(liveActive){
        const [alias,rate]=await Promise.all([db.ref("liveAliases/"+user.uid).once("value"),db.ref("liveRate/"+user.uid).once("value")]);
        if(g!==generation||panel.hidden)return;
        liveAlias=/^[0-9a-f]{16}$/.test(alias.val()||"")?alias.val():null;lastSend=Number(rate.val()?.createdAt)||0;
        try{const hash=await window.crypto.subtle.digest("SHA-256",new TextEncoder().encode("csfc-guest:"+user.uid));legacyAlias=Array.from(new Uint8Array(hash).slice(0,6),n=>n.toString(16).padStart(2,"0")).join("");}catch{}
        if(g!==generation||panel.hidden)return;
      }
      identity.textContent=guestActive?(moderator?"Amministratore · scrivi con alias automatico.":"Scrivi come ospite con alias automatico."):("Scrivi come "+verified.email+" (visibile agli iscritti).");
      if(!guestActive)info.textContent="Il tuo indirizzo Google completo sarà visibile agli iscritti quando pubblichi un messaggio. Non condividere altri dati personali.";
      status.textContent=liveActive?"Chat pubblica in tempo reale · rispetta le regole.":persistenceLimited?"Accesso riuscito. Il browser potrebbe non conservare la sessione.":"Controllo automatico prima della pubblicazione.";form.hidden=false;send.disabled=false;
      const feedPath=guestActive?"guestPublished":"published";
      // Pagine limitate e ascoltate in tempo reale: nessun azzeramento alla chiusura dell'app.
      const pages=new Map(),bounds=new Map(),pageSizes=new Map(),pageSubs=new Map();let desiredPages=1;
      function renderFeed(scrollBottom){
        const all=new Map();for(const page of pages.values())for(const [id,value] of page)all.set(id,value);
        const rows=[...all].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
        const previousHeight=feed.scrollHeight,previousTop=feed.scrollTop;
        feed.replaceChildren();
        const lastPage=Math.max(0,...pages.keys());
        older.hidden=(pageSizes.get(lastPage)||0)<40||!liveActive||pages.size<desiredPages;
        if(!rows.length){feed.append($("div","Inizia la conversazione! Quali eventi consigli?",{class:"csfc-empty"}));return;}
        for(const [key,v] of rows){
          const a=$("article"),h=$("div",null,{class:"csfc-row"});
          h.append($("strong",safeText(v.nick)),button("Segnala",async()=>{
            if(!confirm("Segnalare questo messaggio alla moderazione?"))return;
            await db.ref("reports/"+user.uid).set({messageId:key,createdAt:firebase.database.ServerValue.TIMESTAMP,state:"pending"});
            status.textContent="Segnalazione inviata.";
          }));
          a.classList.add("csfc-bubble");
          if(!guestActive&&v.nick===verified?.email)a.classList.add("csfc-bubble-own");
          const own=guestActive&&((liveAlias&&v.nick==="Ospite "+liveAlias)||(legacyAlias&&v.nick==="Ospite "+legacyAlias));
          if(own)a.classList.add("csfc-bubble-own");
          if(guestActive&&(moderator||own)){
            h.append(button(own?"Elimina":"Rimuovi",async()=>{if(!confirm("Rimuovere il messaggio?"))return;await db.ref().update({["guestPublished/"+key]:null,["authors/"+key]:null});}));
          }
          if(moderator&&guestActive)h.append(button("Blocca autore",async()=>{if(!confirm("Bloccare l’autore e rimuovere il messaggio?"))return;const author=(await db.ref("authors/"+key).once("value")).val();if(typeof author!=="string"||!author)throw Error("missing author");await db.ref().update({["bans/"+author]:true,["guestPublished/"+key]:null,["authors/"+key]:null});}));
          a.append(h,$("p",safeText(v.text)));
          if(Number.isFinite(v.createdAt)){const date=new Date(v.createdAt);if(!Number.isNaN(date.getTime()))a.append($("time",date.toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Rome"}),{datetime:date.toISOString()}));}
          feed.append(a);
        }
        if(scrollBottom)feed.scrollTop=feed.scrollHeight;else feed.scrollTop=Math.max(0,previousTop+feed.scrollHeight-previousHeight);
      }
      function subscribePage(index,before){
        const prior=pageSubs.get(index);if(prior&&prior.before===before)return;
        if(prior)prior.cancel?.();
        const sub={before,cancel:null};pageSubs.set(index,sub);
        let query=db.ref(feedPath).orderByKey();if(before)query=query.endBefore(before);query=query.limitToLast(40);
        sub.cancel=listen(query,snap=>{
          if(g!==generation||panel.hidden||pageSubs.get(index)!==sub)return;
          const page=new Map();if(snap.exists())snap.forEach(child=>{page.set(child.key,child.val());});
          pages.set(index,page);pageSizes.set(index,page.size);const cursor=page.keys().next().value;bounds.set(index,cursor);
          if(index+1<desiredPages){
            if(cursor&&page.size===40)subscribePage(index+1,cursor);
            else{for(const i of [...pageSubs.keys()])if(i>index){pageSubs.get(i).cancel?.();pageSubs.delete(i);pages.delete(i);bounds.delete(i);pageSizes.delete(i);}desiredPages=index+1;}
          }
          renderFeed(index===0&&(!before&&desiredPages===1));
        });
      }
      older.onclick=()=>{const index=desiredPages-1;const before=bounds.get(index);if(!before||older.hidden)return;older.hidden=true;desiredPages++;subscribePage(index+1,before);};
      subscribePage(0,null);
      listen(db.ref("submissions/"+user.uid),s=>{
        const v=s.val();if(liveActive){if(v?.state==="pending")status.textContent="Chat live attiva. Un invio precedente è ancora in verifica.";return;}send.disabled=v?.state==="pending";
        if(v?.state==="pending")status.textContent="Messaggio ricevuto. Il controllo può richiedere alcuni minuti o più se il servizio è occupato.";
        else if(v?.state==="approved")status.textContent="Messaggio approvato e pubblicato.";
        else if(v?.state==="rejected")status.textContent="Messaggio non pubblicato. Puoi riprovare o chiedere un riesame."
      });
      if(moderator){
        mod.hidden=false;
        let reports=[];
        const render=()=>{
          mod.replaceChildren($("strong","Segnalazioni (facoltative)"));
          if(!reports.length){mod.hidden=true;return;}
          mod.hidden=false;
          for(const [uid,v] of reports){
            const a=$("article");a.append($("p","Messaggio segnalato: "+safeText(v.messageId)));
            const details=$("p","Caricamento del contenuto segnalato…");a.append(details);
            Promise.all([db.ref("published/"+v.messageId).once("value"),guestMode?db.ref("guestPublished/"+v.messageId).once("value"):Promise.resolve(null)]).then(([legacy,guest])=>{
              const m=guest?.val()||legacy.val();details.textContent=m?safeText(m.nick)+": "+safeText(m.text):"Messaggio già rimosso.";
            }).catch(()=>{details.textContent="Contenuto non disponibile.";});
            a.append(button("Rimuovi messaggio",async()=>{if(!confirm("Rimuovere questo messaggio?"))return;const ch={};ch["published/"+v.messageId]=null;if(guestMode)ch["guestPublished/"+v.messageId]=null;ch["authors/"+v.messageId]=null;ch["reports/"+uid+"/state"]="resolved";await db.ref().update(ch);}),button("Sospendi autore e rimuovi",async()=>{
              if(!confirm("Sospendere l'autore e rimuovere il messaggio?"))return;
              const author=(await db.ref("authors/"+v.messageId).once("value")).val();
              if(typeof author!=="string"||!author)throw Error("missing author");
              const ch={};ch["bans/"+author]=true;ch["published/"+v.messageId]=null;if(guestMode)ch["guestPublished/"+v.messageId]=null;ch["authors/"+v.messageId]=null;ch["reports/"+uid+"/state"]="resolved";await db.ref().update(ch);
            }),button("Archivia",()=>db.ref("reports/"+uid+"/state").set("resolved")));mod.append(a);
          }
        };
        listen(db.ref("reports").orderByChild("state").equalTo("pending").limitToFirst(40),s=>{reports=Object.entries(s.val()||{});render();});
      }
    }catch{if(g===generation)error();}
  }
  async function open(){if(opening)return;opening=true;panel.hidden=false;toggle.setAttribute("aria-expanded","true");status.textContent="Caricamento…";try{await init();if(guestMode&&!adminEntry&&!auth.currentUser){try{const result=await auth.signInAnonymously();user=result.user;}catch{/* Il visitatore può riprovare; nessun login obbligatorio. */}}if(!panel.hidden)await refresh();}catch{error();}finally{opening=false;}}
  function shut(){panel.hidden=true;adminEntry=false;login.hidden=guestMode;browserHint.hidden=true;toggle.setAttribute("aria-expanded","false");stop();toggle.focus();}
  toggle.onclick=()=>panel.hidden?open():shut();close.onclick=shut;
  panel.addEventListener("keydown",e=>{if(e.key==="Escape")shut();});
  login.onclick=beginGoogle;
  logout.onclick=async()=>{try{await auth.signOut();if(guestMode){const result=await auth.signInAnonymously();user=result.user;await refresh();}}catch{error();}};
  form.onsubmit=async e=>{
    e.preventDefault();if(!user||blocked)return;
    const verified=identityFromEmail(user),t=msg.value.trim().replace(/\s+/g," ");if((!guestActive&&!verified)||!checkText(t)){status.textContent="Usa 1–300 caratteri per il messaggio, senza link o recapiti.";return;}
    if(liveActive){
      if(send.disabled)return;
      const folded=t.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[013457@$]/g,x=>({"0":"o","1":"i","3":"e","4":"a","5":"s","7":"t","@":"a","$":"s"})[x]).replace(/[^a-z]/g,"");
      if(/vaffanculo|coglion[ei]|stronz[oaie]|puttan[ae]|troi[ae]|fottiti|porcodio|diocane|ricchione|frocio|ammazzati|cazzo|minchia/.test(folded)){status.textContent="Il messaggio contiene parole non consentite.";return;}
      if(Date.now()-lastSend<5000){status.textContent="Attendi qualche secondo prima di inviare un altro messaggio.";return;}
      send.disabled=true;const previousAlias=liveAlias;
      try{
        if(!liveAlias)liveAlias=Array.from(window.crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,"0")).join("");
        const id=db.ref("guestPublished").push().key,ts=firebase.database.ServerValue.TIMESTAMP,changes={};
        changes["guestPublished/"+id]={nick:"Ospite "+liveAlias,text:t,createdAt:ts};changes["authors/"+id]=user.uid;changes["liveReview/"+id]=true;changes["liveRate/"+user.uid]={messageId:id,createdAt:ts};
        if(!previousAlias){changes["liveAliases/"+user.uid]=liveAlias;changes["liveAliasOwners/"+liveAlias]=user.uid;}
        await db.ref().update(changes);lastSend=Date.now();msg.value="";status.textContent="Messaggio pubblicato nella chat.";identity.textContent=(moderator?"Amministratore · ":"")+"Ospite "+liveAlias;
      }catch{liveAlias=previousAlias;status.textContent="Invio non riuscito: attendi qualche secondo e riprova.";}
      finally{send.disabled=false;}return;
    }
    send.disabled=true;
    const submission=guestActive?{guest:true,text:t,createdAt:firebase.database.ServerValue.TIMESTAMP,state:"pending"}:{nick:verified.nick,domain:verified.domain,email:verified.email,shareEmail:true,text:t,createdAt:firebase.database.ServerValue.TIMESTAMP,state:"pending"};
    try{await db.ref("submissions/"+user.uid).set(submission);msg.value="";status.textContent="Messaggio ricevuto. In attesa del controllo.";}catch{send.disabled=false;status.textContent="Invio non riuscito. Riprova tra poco; il controllo potrebbe essere temporaneamente non disponibile.";}
  };
  // Il callback torna qui e riapre automaticamente il pannello.
  if(entry==="1"||entry==="admin"){
    const u=new URL(location.href);u.searchParams.delete("community");history.replaceState(null,"",u.pathname+u.search+u.hash);open();
  }
  window.addEventListener?.("pageshow",()=>{login.disabled=false;if(!panel.hidden&&auth){user=auth.currentUser;refresh();}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else if(!panel.hidden&&app){if(auth)user=auth.currentUser;refresh();}});
})();
