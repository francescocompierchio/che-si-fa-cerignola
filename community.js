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
  const root=$("aside",null,{id:"csfc","aria-label":"Chat Live"});
  const toggle=$("button","Chat Live",{id:"csfc-toggle",type:"button","aria-expanded":"false","aria-controls":"csfc-panel"});
  const panel=$("section",null,{id:"csfc-panel",hidden:"",role:"region","aria-labelledby":"csfc-title"});
  const title=$("h2","Chat Live",{id:"csfc-title"});
  const connection=$("span","Connessione…",{id:"csfc-connection","aria-live":"polite"});
  const heading=$("div",null,{class:"csfc-heading"});heading.append(title,connection);
  const close=$("button","×",{type:"button","aria-label":"Chiudi community"});
  const header=$("header");header.append(heading);
  const status=$("div","",{id:"csfc-status",role:"status"});
  const info=$("small","Chat moderata. Nella conversazione compare un nome di fantasia.",{id:"csfc-email-notice"});
  const feed=$("div",null,{id:"csfc-feed",role:"log","aria-label":"Conversazione pubblica"});
  const older=$("button","Carica messaggi precedenti",{type:"button",hidden:"",id:"csfc-older"});
  const rulesNotice=$("small","18+ · ",{id:"csfc-rules-notice"});
  const privacy=$("a","Privacy e regole",{href:"community-privacy.html",target:"_blank",rel:"noopener noreferrer"});rulesNotice.append(privacy);
  const login=$("button","Accedi con Google",{id:"csfc-admin-login",type:"button",class:"csfc-primary"});
  login.hidden=guestMode&&!adminEntry;
  const browserHint=$("small","L’accesso si apre nella stessa pagina e torna direttamente alla Community.",{hidden:""});
  const logout=$("button","Esci",{type:"button",hidden:"",class:"csfc-logout"});
  const actions=$("div",null,{class:"csfc-header-actions"});actions.append(logout,close);header.append(actions);
  const identity=$("small","",{id:"csfc-identity"});
  const msg=$("textarea",null,{required:"",maxlength:"300",rows:"1",placeholder:"Scrivi un messaggio…","aria-label":"Messaggio"});
  const send=$("button","Invia",{type:"submit",class:"csfc-primary","aria-label":"Invia messaggio"});
  const form=$("form",null,{hidden:""});const composer=$("div",null,{class:"csfc-composer"});composer.append(msg,send);form.append(identity,composer);
  const mod=$("div",null,{id:"csfc-moderation",hidden:"","aria-label":"Segnalazioni"});
  const heldBox=$("details",null,{id:"csfc-creator-held",hidden:"","aria-label":"Messaggi del creatore da rivedere"});
  const heldTitle=$("summary","I tuoi messaggi da rivedere"),heldList=$("div",null,{class:"csfc-held-list"});
  heldBox.append(heldTitle,heldList);
  const note=$("div",null,{class:"csfc-note"});note.append(info,rulesNotice);
  const controls=$("details",null,{class:"csfc-safety"});
  controls.append($("summary","Sicurezza e dati"));
  const safetyBody=$("div",null,{class:"csfc-safety-body"});
  const resetBlocks=button("Sblocca tutti e mostra i messaggi",async()=>{if(!confirm("Ripristinare la visualizzazione di tutti i messaggi su questo dispositivo?"))return;blockedAliases.clear();hiddenMessages.clear();saveSafety();renderSafety();status.textContent="Blocchi locali rimossi.";});
  const deleteLink=$("a","Richiedi cancellazione account e dati",{href:"community-privacy.html#cancellazione-account",target:"_blank",rel:"noopener noreferrer"});
  const childSafetyLink=$("a","Sicurezza minori e segnalazioni",{href:"community-privacy.html#sicurezza-minori",target:"_blank",rel:"noopener noreferrer"});
  safetyBody.append(deleteLink,resetBlocks,childSafetyLink);controls.append(safetyBody);note.append(controls);
  const acceptance=$("label",null,{id:"csfc-rules-acceptance",class:"csfc-acceptance"});
  const acceptCheck=$("input",null,{type:"checkbox",required:"","aria-label":"Confermo di avere almeno 18 anni e accetto le regole della chat"});
  acceptance.append(acceptCheck,document.createTextNode(" Ho almeno 18 anni e accetto le "),$("a","regole della chat",{href:"community-privacy.html#regole",target:"_blank",rel:"noopener noreferrer"}),document.createTextNode("."));
  form.prepend(acceptance);
  panel.append(header,note,older,feed,status,login,browserHint,form,heldBox,mod);
  root.append(toggle,panel);document.body.append(root);
  let app,auth,db,user,authUnsub,off=[],generation=0,opening=false,moderator=false,blocked=false;
  let authInit,persistenceLimited=false,feedReady=false;
  const activity=guestMode?window.CsfCommunityUnread?.start({
    win:window,doc:document,toggle,databaseURL:config.firebase.databaseURL,
    canRead:()=>!panel.hidden&&acceptedRules&&guestActive&&!blocked&&feedReady&&connection.getAttribute("data-connected")==="true"&&feed.scrollHeight-feed.scrollTop-(feed.clientHeight||0)<100
  }):null;
  feed.addEventListener("scroll",()=>activity?.markRead(),{passive:true});
  let safetyKey="",acceptedRules=false,blockedAliases=new Set(),hiddenMessages=new Set(),renderSafety=()=>{};
  function readSafety(uid){
    const key="csfc_safety_v1:"+uid;
    if(safetyKey===key)return;
    safetyKey=key;acceptedRules=false;blockedAliases=new Set();hiddenMessages=new Set();
    try{const v=JSON.parse(localStorage.getItem(key)||"{}");acceptedRules=v.accepted===true&&v.rulesVersion===2;blockedAliases=new Set((Array.isArray(v.aliases)?v.aliases:[]).filter(x=>typeof x==="string"&&/^[0-9a-f]{12}$|^[0-9a-f]{16}$/.test(x)));hiddenMessages=new Set((Array.isArray(v.messages)?v.messages:[]).filter(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{20}$/.test(x)));}catch{}
  }
  function saveSafety(){if(!safetyKey)return;try{localStorage.setItem(safetyKey,JSON.stringify({accepted:acceptedRules,rulesVersion:2,aliases:[...blockedAliases],messages:[...hiddenMessages]}));}catch{/* In memoria per la sessione. */}}
  function updateAcceptance(){acceptCheck.checked=acceptedRules;acceptance.hidden=acceptedRules;}
  acceptCheck.addEventListener("change",()=>{if(!user)return;acceptedRules=acceptCheck.checked;saveSafety();updateAcceptance();renderSafety();});
  async function reportMessage(id){
    if(!user||!guestActive||blocked)return;
    if(!confirm("Segnalare questo messaggio e il suo autore al moderatore?"))return;
    const uid=user.uid;
    try{
      const current=(await db.ref("reports/"+uid).once("value")).val();
      if(user?.uid!==uid||panel.hidden)return;
      if(current?.state==="pending"){status.textContent="Hai già una segnalazione in attesa. Per altre segnalazioni usa Sicurezza e dati → Sicurezza minori e segnalazioni. Puoi anche nascondere messaggi o bloccare gli autori.";return;}
      if(current&&Date.now()-Number(current.createdAt)<30000){status.textContent="Attendi 30 secondi tra le segnalazioni.";return;}
      await db.ref("reports/"+uid).set({messageId:id,createdAt:firebase.database.ServerValue.TIMESTAMP,state:"pending"});
      status.textContent="Segnalazione inviata al moderatore.";
    }catch{status.textContent="Segnalazione non inviata. Riprova o contatta il gestore da Sicurezza e dati → Sicurezza minori e segnalazioni.";}
  }
  const stop=()=>{feedReady=false;renderSafety=()=>{};generation++;for(const f of off.splice(0))f();feed.replaceChildren();older.hidden=true;mod.replaceChildren();heldBox.hidden=true;heldBox.open=false;heldList.replaceChildren();if(db)db.goOffline();};
  const error=()=>{status.textContent="Chat non disponibile. Riprova.";connection.textContent="Non connessa";connection.setAttribute("data-connected","false");};
  const listen=(q,cb,onError=error)=>{q.on("value",cb,onError);const cancel=()=>{q.off("value",cb);const i=off.indexOf(cancel);if(i>=0)off.splice(i,1);};off.push(cancel);return cancel;};
  function button(label,fn){const n=$("button",label,{type:"button"});n.addEventListener("click",async()=>{n.disabled=true;try{await fn();}catch{error();}finally{n.disabled=false;}});return n;}
  function safeText(v){return typeof v==="string"?v:"";}
  // Solo presentazione: nessun cambiamento a identità, storico, ban o autorizzazioni.
  const nickTitles="DJ|Capitan|Mastro|Boss|Super|Dottor|Professor|Sir|Zio|Don|Mister|Chef|Maestro|Baron|Conte|Re|Ninja|Agente|Coach|Bard|Turbo|Comandante|Cavaliere|Astronauta".split("|");
  const nickNames="Pinguino|Gatto|Polpo|Capibara|Procione|Criceto|Panda|Koala|Lama|Geco|Riccio|Gabbiano|Tucano|Tasso|Gufo|Alce|Yeti|Drago|Ninja|Robot|Folletto|Pirata|Dinosauro|Coccodrillo|Ranocchio|Canguro|Scoiattolo|Coniglio|Tricheco|Suricato|Axolotl|Cane|Pupazzo|Goku|Orso|Lupo|Gorilla|Rospo|Camaleonte|Pappagallo|Tapiro|Bisonte|Cervo|Falco|Corvo|Delfino|Squalo|Leone|Tigre|Rinoceronte|Ippopotamo|GattoMiao|Tostapane|Panzerotto|Tramezzino|Biscotto|Cannolo|Cornetto|Calzino|Piumino|Popcorn|Cavatello|Tarallo|Pistacchio".split("|");
  const nickTwists="in Ciabatte|in Pigiama|col Papillon|al Bar|in Discoteca|col Caffè|in Vacanza|sul Divano|in Tuta|col Gelato|in Vespa|col Cappello|coi Baffi|in Pizzeria|sulla Luna|col Kazoo|in Mongolfiera|col Ciuffo|in Fuga|in Ritardo|in Comitiva|al Karaoke|con la Pizza|col Tamburo|col Sax|in Pattini|col Mantello|col Monocolo|col Casco|in Missione|al Chiosco|col Megafono|in Infradito|col Pancione|sul Trampolino|col Biscotto|sul Monopattino|in Bermuda|in Vestaglia|in Festa|al Buffet|col Panino|in Motorino|col Ventaglio|in Pista|col Microfono|col Cravattino|in Salotto|al Jukebox|sul Tetto|col Palloncino|con le Cuffie|col Tutu|al Cinema|col Mestolo|in Bicicletta|col Frullato|in Marsupio|col Grembiule|sulla Nuvola|col Boomerang|sul Gommone|con la Tromba|col Corno".split("|");
  let creatorAliases=new Set();
  function aliasCode(nick){return /^Ospite ([0-9a-f]{12}|[0-9a-f]{16})$/.exec(safeText(nick))?.[1]||null;}
  function isCreatorNick(nick){const code=aliasCode(nick);return !!code&&creatorAliases.has(code);}
  function friendlyName(nick){
    const h=aliasCode(nick);if(!h)return "Utente";
    let n=2166136261;for(const ch of h){n=Math.imul(n^ch.charCodeAt(0),16777619)>>>0;}
    return nickTitles[n%nickTitles.length]+" "+nickNames[Math.floor(n/nickTitles.length)%nickNames.length]+" "+nickTwists[Math.floor(n/(nickTitles.length*nickNames.length))%nickTwists.length];
  }
  function displayName(nick){return isCreatorNick(nick)?"Che Si Fa Cerignola":friendlyName(nick);}
  function updateIdentity(){
    const creator=moderator&&((liveAlias&&creatorAliases.has(liveAlias))||(legacyAlias&&creatorAliases.has(legacyAlias)));
    identity.textContent=creator?"Tu: Creatore":moderator?"Modalità amministratore":liveAlias?"Tu: "+friendlyName("Ospite "+liveAlias):"Il tuo nome sarà assegnato automaticamente.";
  }
  function checkText(t){return t.length>0&&t.length<=300&&!/(https?:|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d[\d\s-]{7,}\d)/i.test(t);}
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
    stop();const g=generation;moderator=false;blocked=false;creatorAliases=new Set();
    const signed=!!user;
    guestActive=false;liveActive=false;liveAlias=null;legacyAlias=null;lastSend=0;connection.textContent="Connessione…";connection.setAttribute("data-connected","false");
    login.hidden=(guestMode&&!adminEntry)||(signed&&!user.isAnonymous);login.textContent=guestMode&&adminEntry?"Accesso amministratore":"Accedi con Google";login.disabled=false;rulesNotice.hidden=false;logout.hidden=!signed||!!user.isAnonymous;form.hidden=true;mod.hidden=true;browserHint.hidden=login.hidden||signed;
    info.textContent="Chat moderata. Nella conversazione compare un nome di fantasia.";
    if(!signed){status.textContent=guestMode?(adminEntry?"Accedi con il tuo account Google autorizzato.":"Accesso ospite non disponibile. Riapri la Community per riprovare."):"Accedi con Google per leggere e partecipare.";return;}
    readSafety(user.uid);updateAcceptance();db.goOnline();status.textContent="Connessione…";
    try{
      const [m,b,c,guest,live]=await Promise.all([db.ref("moderators/"+user.uid).once("value"),db.ref("bans/"+user.uid).once("value"),db.ref("settings/open").once("value"),guestMode?db.ref("settings/guestOpen").once("value"):Promise.resolve(null),guestMode?db.ref("settings/liveOpen").once("value").catch(()=>null):Promise.resolve(null)]);
      if(g!==generation||panel.hidden)return;
      moderator=!user.isAnonymous&&user.emailVerified===true&&m.val()===true;blocked=b.val()===true;
      guestActive=guestMode&&guest?.val()===true;liveActive=guestActive&&live?.val()===true;
      if(guestActive&&adminEntry)login.textContent="Accesso amministratore";
      if(c.val()!==true){status.textContent="Community non ancora aperta.";return;}
      if(blocked){status.textContent="Account sospeso dalla community.";return;}
      if(!guestActive){status.textContent="La chat non è disponibile al momento.";return;}
      try{const hash=await window.crypto.subtle.digest("SHA-256",new TextEncoder().encode("csfc-guest:"+user.uid));legacyAlias=Array.from(new Uint8Array(hash).slice(0,6),n=>n.toString(16).padStart(2,"0")).join("");}catch{}
      if(g!==generation||panel.hidden)return;
      if(liveActive){
        const [alias,rate]=await Promise.all([db.ref("liveAliases/"+user.uid).once("value"),db.ref("liveRate/"+user.uid).once("value")]);
        if(g!==generation||panel.hidden)return;
        liveAlias=/^[0-9a-f]{16}$/.test(alias.val()||"")?alias.val():null;lastSend=Number(rate.val()?.createdAt)||0;
      }
      updateIdentity();
      status.textContent=liveActive?"":persistenceLimited?"Accesso riuscito. Il browser potrebbe non conservare la sessione.":"Controllo automatico prima della pubblicazione.";form.hidden=false;send.disabled=false;
      const feedPath="guestPublished";
      // I messaggi non vengono mostrati prima dell’accettazione delle regole aggiornate.
      listen(db.ref(".info/connected"),s=>{if(g!==generation||panel.hidden)return;const connected=s.val()===true;connection.textContent=connected?(liveActive?"● In diretta":"● Connessa"):"Riconnessione…";connection.setAttribute("data-connected",String(connected));if(connected)activity?.markRead();});
      // Pagine limitate e ascoltate in tempo reale: nessun azzeramento alla chiusura dell'app.
      const pages=new Map(),bounds=new Map(),pageSizes=new Map(),pageSubs=new Map();let desiredPages=1;
      function renderFeed(scrollBottom){
        const all=new Map();for(const page of pages.values())for(const [id,value] of page)all.set(id,value);
        const rows=[...all].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
        const previousHeight=feed.scrollHeight,previousTop=feed.scrollTop;
        const nearBottom=previousHeight-previousTop-(feed.clientHeight||0)<100;
        feed.replaceChildren();
        if(!acceptedRules){feedReady=false;older.hidden=true;feed.append($("div","Chat riservata ai maggiorenni. Accetta le regole per visualizzare e partecipare.",{class:"csfc-empty"}));return;}
        const lastPage=Math.max(0,...pages.keys());
        older.hidden=(pageSizes.get(lastPage)||0)<40||!liveActive||pages.size<desiredPages;
        if(!rows.length){feed.append($("div","Inizia la conversazione! Quali eventi consigli?",{class:"csfc-empty"}));return;}
        for(const [key,v] of rows){
          const code=aliasCode(v.nick);
          if(hiddenMessages.has(key)||(code&&blockedAliases.has(code)))continue;
          const a=$("article"),h=$("div",null,{class:"csfc-row"});
          h.append($("strong",displayName(v.nick)));
          if(isCreatorNick(v.nick))h.append($("span","♛ Creatore",{class:"csfc-creator-badge","aria-label":"Creatore di Che Si Fa Cerignola"}));
          a.classList.add("csfc-bubble");
          const own=guestActive&&((liveAlias&&v.nick==="Ospite "+liveAlias)||(legacyAlias&&v.nick==="Ospite "+legacyAlias));
          if(own)a.classList.add("csfc-bubble-own");
          if(own||moderator){
            h.append(button("Elimina",async()=>{if(!confirm("Rimuovere il messaggio?"))return;await db.ref().update({["guestPublished/"+key]:null,["authors/"+key]:null});}));
          }
          if(moderator&&guestActive)h.append(button("Blocca utente",async()=>{if(!confirm("Bloccare l’autore e rimuovere il messaggio?"))return;const author=(await db.ref("authors/"+key).once("value")).val();if(typeof author!=="string"||!author)throw Error("missing author");await db.ref().update({["bans/"+author]:true,["guestPublished/"+key]:null,["authors/"+key]:null});}));
          a.append(h,$("p",safeText(v.text)));
          if(!own){
            const menu=$("details",null,{class:"csfc-message-actions"});
            menu.append($("summary","⋯",{ "aria-label":"Azioni per il messaggio di "+displayName(v.nick)}));
            const options=$("div",null,{class:"csfc-safety-body"});
            options.append(button("Segnala messaggio e autore",()=>reportMessage(key)));
            options.append(button("Nascondi messaggio",async()=>{hiddenMessages.add(key);saveSafety();renderFeed(false);status.textContent="Messaggio nascosto su questo dispositivo.";}));
            if(code)options.append(button("Blocca utente",async()=>{if(!confirm("Nascondere i messaggi di questo utente su questo dispositivo?"))return;blockedAliases.add(code);saveSafety();renderFeed(false);status.textContent="Utente bloccato su questo dispositivo. Puoi annullare da Sicurezza e dati.";}));
            menu.append(options);a.append(menu);
          }
          if(Number.isFinite(v.createdAt)){const date=new Date(v.createdAt);if(!Number.isNaN(date.getTime()))a.append($("time",date.toLocaleString("it-IT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Rome"}),{datetime:date.toISOString()}));}
          feed.append(a);
        }
        if(!feed.childElementCount)feed.append($("div","Nessun messaggio visibile. Gestisci i blocchi da Sicurezza e dati.",{class:"csfc-empty"}));
        if(scrollBottom&&nearBottom)feed.scrollTop=feed.scrollHeight;else feed.scrollTop=Math.max(0,previousTop+feed.scrollHeight-previousHeight);
        feedReady=pages.has(0);activity?.markRead();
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
      let heldRecords=[];
      function renderCreatorHeld(){
        heldList.replaceChildren();
        heldBox.hidden=!moderator||!acceptedRules||!heldRecords.length;
        if(heldBox.hidden)return;
        heldTitle.textContent="I tuoi messaggi da rivedere ("+heldRecords.length+")";
        for(const [id,v] of heldRecords){
          if(!v||typeof v.text!=="string")continue;
          const item=$("article",null,{class:"csfc-held-item"});
          item.append($("p",v.text),button("Riprendi bozza",async()=>{
            if(!acceptedRules||!moderator||panel.hidden)return;
            msg.value=v.text;heldBox.open=false;msg.focus();status.textContent="Bozza ripristinata. Rivedila e invia quando vuoi.";
          }),button("Elimina copia privata",async()=>{
            if(!confirm("Vuoi eliminare definitivamente questa copia privata?"))return;
            await db.ref("creatorHeld/"+id).remove();
          }));
          heldList.append(item);
        }
      }
      renderSafety=()=>{renderFeed(false);renderCreatorHeld();};
      subscribePage(0,null);
      // Identità del creatore verificata dal server; nessuna UID pubblicata.
      listen(db.ref("settings/creatorAliases"),s=>{
        if(g!==generation||panel.hidden)return;
        creatorAliases=new Set(Object.entries(s.val()||{}).filter(([code,value])=>/^[0-9a-f]{12}$|^[0-9a-f]{16}$/.test(code)&&value===true).map(([code])=>code));
        updateIdentity();renderFeed(false);
      },()=>{creatorAliases=new Set();if(g===generation&&!panel.hidden){updateIdentity();renderFeed(false);}});
      listen(db.ref("submissions/"+user.uid),s=>{
        const v=s.val();if(liveActive){if(v?.state==="pending")status.textContent="Chat live attiva. Un invio precedente è ancora in verifica.";return;}send.disabled=v?.state==="pending";
        if(v?.state==="pending")status.textContent="Messaggio ricevuto. Il controllo può richiedere alcuni minuti o più se il servizio è occupato.";
        else if(v?.state==="approved")status.textContent="Messaggio approvato e pubblicato.";
        else if(v?.state==="rejected")status.textContent="Messaggio non pubblicato. Puoi riprovare o chiedere un riesame."
      });
      if(moderator){
        // Il server permette la lettura soltanto al titolare verificato; altri moderatori non vedono nulla.
        listen(db.ref("creatorHeld").orderByKey().limitToLast(40),s=>{
          if(g!==generation||panel.hidden)return;
          heldRecords=Object.entries(s.val()||{}).reverse();renderCreatorHeld();
        },()=>{heldRecords=[];renderCreatorHeld();});
        mod.hidden=false;
        let reports=[];
        const render=()=>{
          mod.replaceChildren($("strong","Segnalazioni di messaggi e autori"));
          if(!reports.length){mod.hidden=true;return;}
          mod.hidden=false;
          for(const [uid,v] of reports){
            const a=$("article");a.append($("p","Messaggio segnalato: "+safeText(v.messageId)));
            const details=$("p","Caricamento del contenuto segnalato…");a.append(details);
            Promise.all([db.ref("published/"+v.messageId).once("value"),guestMode?db.ref("guestPublished/"+v.messageId).once("value"):Promise.resolve(null)]).then(([legacy,guest])=>{
              const m=guest?.val()||legacy.val();details.textContent=m?displayName(m.nick)+": "+safeText(m.text):"Messaggio già rimosso.";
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
    e.preventDefault();if(!user||!guestActive||blocked)return;
    if(!acceptedRules){status.textContent="Per partecipare conferma di avere almeno 18 anni e accetta le regole.";return;}
    const t=msg.value.trim().replace(/\s+/g," ");if(!checkText(t)){status.textContent="Usa 1–300 caratteri per il messaggio, senza link o recapiti.";return;}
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
        await db.ref().update(changes);lastSend=Date.now();msg.value="";status.textContent="";updateIdentity();feed.scrollTop=feed.scrollHeight;
      }catch{liveAlias=previousAlias;status.textContent="Invio non riuscito: attendi qualche secondo e riprova.";}
      finally{send.disabled=false;}return;
    }
    send.disabled=true;
    const submission={guest:true,text:t,createdAt:firebase.database.ServerValue.TIMESTAMP,state:"pending"};
    try{await db.ref("submissions/"+user.uid).set(submission);msg.value="";status.textContent="Messaggio ricevuto. In attesa del controllo.";}catch{send.disabled=false;status.textContent="Invio non riuscito. Riprova tra poco; il controllo potrebbe essere temporaneamente non disponibile.";}
  };
  // Il callback torna qui e riapre automaticamente il pannello.
  if(entry==="1"||entry==="admin"){
    const u=new URL(location.href);u.searchParams.delete("community");history.replaceState(null,"",u.pathname+u.search+u.hash);open();
  }
  window.addEventListener?.("pageshow",()=>{login.disabled=false;if(!panel.hidden&&auth){user=auth.currentUser;refresh();}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else if(!panel.hidden&&app){if(auth)user=auth.currentUser;refresh();}});
})();
