"use strict";

// Liquid Touch: onde concentriche locali al tocco, nessuna cattura o modifica degli eventi.
(function(){
  if(window.CsfLiquidTouch)return;
  window.CsfLiquidTouch=true;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const style=document.createElement("style");
  style.textContent=
    ".csf-liquid-wave{position:fixed;left:0;top:0;width:112px;height:112px;pointer-events:none!important;z-index:2147483647;border-radius:50%;margin:-56px 0 0 -56px;transform-origin:center;contain:layout style paint;background:radial-gradient(circle,transparent 25%,rgba(95,170,255,.12) 38%,rgba(245,252,255,.54) 43%,rgba(49,117,202,.26) 46%,transparent 50%,rgba(116,184,255,.12) 57%,rgba(255,255,255,.42) 61%,transparent 66%);animation:csf-liquid-wave .66s cubic-bezier(.15,.58,.3,1) both}"+
    ".csf-liquid-wave::before{content:'';position:absolute;inset:16px;border-radius:50%;border:1px solid rgba(255,255,255,.65);box-shadow:inset 0 0 7px rgba(34,106,193,.25),0 0 8px rgba(73,158,245,.22)}"+
    "@keyframes csf-liquid-wave{0%{transform:scale(.12);opacity:.95}40%{opacity:.75}100%{transform:scale(1.9);opacity:0}}"+
    "@keyframes csf-page-arrive{from{opacity:.45;translate:0 7px}to{opacity:1;translate:0 0}}"+
    "@keyframes csf-sheet-arrive{from{opacity:.5;scale:.985}to{opacity:1;scale:1}}"+
    "@media(prefers-reduced-motion:no-preference){.csf-page-arrive main,.csf-page-arrive .hero{animation:csf-page-arrive .32s ease-out both}#csf-share-dialog[open],.modal-backdrop.open .modal-box{animation:csf-sheet-arrive .22s ease-out both}}"+
    "@media(prefers-reduced-motion:reduce){.csf-liquid-wave{display:none!important}.csf-page-arrive main,.csf-page-arrive .hero{animation:none!important}}";
  document.head.append(style);
  const active=new Set();
  function remove(el){active.delete(el);el.remove();}
  function clear(){for(const el of active)remove(el);}
  function wave(x,y,target){
    if(motion.matches||document.hidden||!Number.isFinite(x)||!Number.isFinite(y)||!document.body)return;
    while(active.size>=5)remove(active.values().next().value);
    const el=document.createElement("span");
    el.className="csf-liquid-wave";el.setAttribute("aria-hidden","true");
    const dialog=target instanceof Element?target.closest("dialog[open]"):null;
    // Il dialog nativo è nel top layer: l'onda va creata al suo interno.
    el.style.left=x+"px";el.style.top=y+"px";
    (dialog||document.body).append(el);active.add(el);
    el.addEventListener("animationend",()=>remove(el),{once:true});
    setTimeout(()=>remove(el),850);
  }
  const pointers=new Map();
  document.addEventListener("pointerdown",ev=>{
    if(!ev.isPrimary||ev.button!==0||motion.matches)return;
    pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,target:ev.target});
  },{passive:true,capture:true});
  document.addEventListener("pointermove",ev=>{
    const p=pointers.get(ev.pointerId);
    if(p&&Math.hypot(ev.clientX-p.x,ev.clientY-p.y)>12)pointers.delete(ev.pointerId);
  },{passive:true,capture:true});
  document.addEventListener("pointercancel",ev=>pointers.delete(ev.pointerId),{passive:true,capture:true});
  document.addEventListener("pointerup",ev=>{
    const p=pointers.get(ev.pointerId);pointers.delete(ev.pointerId);
    if(p&&Math.hypot(ev.clientX-p.x,ev.clientY-p.y)<=12)wave(ev.clientX,ev.clientY,ev.target);
  },{passive:true,capture:true});
  function arrive(){
    if(motion.matches)return;
    document.documentElement.classList.remove("csf-page-arrive");
    // Riavvia solo l'animazione di ingresso, anche quando si torna da cache.
    requestAnimationFrame(()=>requestAnimationFrame(()=>document.documentElement.classList.add("csf-page-arrive")));
  }
  window.addEventListener("pageshow",arrive);
  if(document.readyState==="complete")arrive();
  window.addEventListener("pagehide",()=>{clear();pointers.clear();});
  motion.addEventListener?.("change",()=>{if(motion.matches){clear();pointers.clear();}});
})();


// CSF Signature: presentazione locale delle pagine pubbliche, senza modifiche SEO o dati.
(function(){
  function init(){
    if(!/^\/eventi(?:\/|$)/.test(location.pathname)||!document.querySelector('link[rel="stylesheet"][href*="agenda.css"]'))return;
    const root=document.documentElement;
    if(root.classList.contains("csf-signature-static"))return;
    root.classList.add("csf-signature-static");
    // Una pagina già aperta o salvata può precedere la nuova generazione.
    const guide=[...document.querySelectorAll('a[href$="/eventi/hub-capodanno.html"]')];
    if(guide.length){
      const dataRoma=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"});
      function aggiornaGuide(){
        const oggi=dataRoma.format(new Date());
        for(const link of guide){
          const anno=link.textContent.match(/20[0-9]{2}/)?.[0];
          const nascondi=oggi.slice(5,7)<"11"||!!anno&&Number(anno)!==Number(oggi.slice(0,4))+1;
          const voce=link.closest("li")||link;
          voce.hidden=nascondi;
          if(nascondi)voce.style.setProperty("display","none","important");
          else voce.style.removeProperty("display");
          const prima=link.previousSibling;
          if(prima?.nodeType===3&&prima.textContent.trim()==="·"){
            link.before(document.createElement("span"));
            link.previousSibling.append(prima);
          }
          if(link.previousSibling?.nodeName==="SPAN"&&link.previousSibling.textContent.trim()==="·")link.previousSibling.hidden=nascondi;
        }
      }
      aggiornaGuide();
      window.addEventListener("pageshow",aggiornaGuide);
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)aggiornaGuide();});
      setInterval(()=>{if(!document.hidden)aggiornaGuide();},60000);
    }
    const page=location.pathname.split("/").pop();
    root.dataset.csfSignature=({"hub-capodanno.html":"celebration","weekend.html":"weekend","calendari.html":"calendar","hub-musica.html":"music","hub-famiglie.html":"family","hub-serate.html":"night"})[page]||"agenda";
    const style=document.createElement("style");
    style.textContent=`
      html.csf-signature-static{--muted:#344760;--accent:#123e79}
      html.csf-signature-static[data-csf-theme=dark]{--muted:#d5e0f0;--accent:#c0dcff}
      html.csf-signature-static.csf-page-arrive main{animation:none!important}
      html.csf-signature-static main,html.csf-signature-static footer{max-width:1120px}
      html.csf-signature-static header{padding-inline:max(16px,calc(50% - 540px))}
      html.csf-signature-static main>h1{padding:clamp(20px,4vw,36px);margin:14px 0 12px;border-radius:22px;border:1px solid #d5b66d66;background:radial-gradient(ellipse at 100% 0%,#285ea0,transparent 65%),linear-gradient(135deg,#0b182e,#15345c);color:#fff;font-size:clamp(1.7rem,4vw,2.7rem)}
      html.csf-signature-static[data-csf-signature=celebration] main>h1{background:radial-gradient(ellipse at 100% 0%,#77531e,transparent 64%),linear-gradient(135deg,#0b182e,#243857);border-color:#d5b66d;color:#ffe4a0}
      html.csf-signature-static[data-csf-signature=weekend] main>h1{background:radial-gradient(ellipse at 100% 0%,#245f93,transparent 65%),linear-gradient(135deg,#101d39,#283f73)}
      html.csf-signature-static[data-csf-signature=calendar] main>h1{background:radial-gradient(ellipse at 100% 0%,#285ea0,transparent 65%),linear-gradient(135deg,#0b182e,#243857)}
      html.csf-signature-static[data-csf-signature=night] main>h1,html.csf-signature-static[data-csf-signature=music] main>h1{background:radial-gradient(ellipse at 100% 0%,#5a4297,transparent 65%),linear-gradient(135deg,#101b36,#302657)}
      html.csf-signature-static .cards>li>a>strong{grid-area:1/2;color:var(--text);font-size:clamp(1.12rem,2.5vw,1.35rem);font-weight:850}
      html.csf-signature-static .cards>li>a>.tag{grid-area:2/2;align-self:start;color:var(--accent);font-size:.84rem;font-weight:750}
      html.csf-signature-static .cards .csf-quando{font-weight:600;line-height:1.5;color:var(--text)}
      html.csf-signature-static .cards .muted{line-height:1.55}
      html.csf-signature-static .date-tile{background:radial-gradient(ellipse at 110% 0%,hsl(var(--csf-tone,215) 55% 40%),transparent 65%),linear-gradient(145deg,hsl(var(--csf-tone,215) 58% 20%),#0b172b);gap:3px}
      html.csf-signature-static .csf-tile-brand{font-size:.6rem;font-weight:850;letter-spacing:.07em;color:#f5d894}
      html.csf-signature-static [data-csf-cover-tone=night]{--csf-tone:256}
      html.csf-signature-static [data-csf-cover-tone=music]{--csf-tone:278}
      html.csf-signature-static [data-csf-cover-tone=food]{--csf-tone:23}
      html.csf-signature-static [data-csf-cover-tone=nature]{--csf-tone:158}
      html.csf-signature-static [data-csf-cover-tone=family]{--csf-tone:335}
      html.csf-signature-static [data-csf-cover-tone=sport]{--csf-tone:190}
      html.csf-signature-static #csf-event-page{max-width:900px;margin-inline:auto}
      html.csf-signature-static #csf-event-page h1{font-size:clamp(1.75rem,4vw,2.65rem);letter-spacing:-.04em}
      html.csf-signature-static #csf-event-page>p{line-height:1.55}
      html.csf-signature-static #csf-event-page>img{max-width:min(100%,520px)}
      html.csf-signature-static #csf-event-page .csf-static-gallery-track{max-width:540px}
      html.csf-signature-static .csf-signature-date{display:block;color:var(--text);font-size:1.08rem;font-weight:800}
      html.csf-signature-static .csf-signature-time{display:block;color:var(--text);font-size:.93rem;margin-top:3px;font-weight:650}
      html.csf-signature-static .csf-signature-access{padding:9px 12px;border-radius:12px;background:var(--tint);font-weight:750;color:var(--text)}
      html.csf-signature-static .csf-signature-cover{position:relative;isolation:isolate;overflow:hidden;padding:clamp(14px,3vw,24px);margin:12px 0;border-radius:18px;border:1px solid #efd08b66;background:radial-gradient(ellipse at 110% 0%,hsl(var(--csf-tone,215) 55% 43%),transparent 60%),linear-gradient(145deg,hsl(var(--csf-tone,215) 60% 19%),#0b172b);color:white;display:grid;gap:6px;min-height:136px}
      html.csf-signature-static .csf-signature-cover:before{content:"";position:absolute;inset:auto -12% -80% 56%;aspect-ratio:1;border:1px solid #efd08b66;border-radius:50%;box-shadow:0 0 0 18px #efd08b16,0 0 0 36px #efd08b0a;z-index:-1;pointer-events:none}
      html.csf-signature-static .csf-signature-cover small{color:#f5d894;font-size:.72rem;letter-spacing:.08em;font-weight:850}
      html.csf-signature-static .csf-signature-cover strong{font-size:clamp(1.2rem,4vw,1.8rem);line-height:1.2;overflow-wrap:anywhere;color:white}
      html.csf-signature-static .csf-signature-cover span{color:#edf3ff;font-size:.88rem;font-weight:650}
      html.csf-signature-static .csf-music-toggle.music-playing{background:#123d72;color:#fff;border:2px solid #efd08b}
      html.csf-signature-static[data-csf-signature=calendar] main>section:has([data-csf-calendar]){border-left:4px solid #c69b46}
      /* Stessa identità, layout più compatto: unico livello grafico già in uso nelle pagine statiche. */
      html.csf-signature-static header{border-bottom:2px solid #e8c67f;background:linear-gradient(112deg,#0b2045,#143669 65%,#20518a);border-radius:0 0 18px 18px}
      html.csf-signature-static header:has(>.csf-static-brand){display:grid;grid-template-columns:minmax(0,1fr) 140px;align-items:center}
      html.csf-signature-static header:has(>.csf-static-brand)>#csf-music-toggle{width:140px;min-width:140px;white-space:nowrap;flex:none}
      html.csf-signature-static .csf-static-brand{display:grid;gap:6px;min-width:0}
      html.csf-signature-static .csf-static-brand :is(#views-pill,#csf-views-wait){width:fit-content;max-width:100%;padding:4px 9px;min-height:26px;align-items:center;border:1px solid #ffffff36;border-radius:999px;background:#163965;color:#fff;font-size:.78rem;line-height:1.3;font-weight:650}
      html.csf-signature-static main>h1{padding:clamp(16px,3vw,26px);margin:10px 0 10px;border-radius:18px}
      html.csf-signature-static [data-csf-filter-panel]{padding:clamp(12px,2vw,17px)}
      html.csf-signature-static [data-csf-filter-panel] h2{margin-bottom:8px}
      html.csf-signature-static [data-csf-list-filters]{gap:8px;margin:6px 0}
      html.csf-signature-static [data-csf-filter-status]{margin:8px 0 0;font-size:.88rem}
      html.csf-signature-static .cards>li{padding:15px;border-radius:17px;gap:7px}
      html.csf-signature-static .cards>li>a{grid-template-rows:auto auto auto;gap:4px 12px}
      html.csf-signature-static .cards>li>a>.csf-list-meta{grid-column:1/-1;grid-row:3;gap:2px;line-height:1.35;font-size:.88rem}
      html.csf-signature-static .cards .csf-list-meta span:nth-child(-n+2){font-weight:750}
      html.csf-signature-static .cards .csf-list-cost{font-size:.92rem;font-weight:800}
      html.csf-signature-static .cards .csf-card-featured{--text:#f7f9ff;--muted:#e0f0eb;--accent:#ffe0a0;--card:#173e40;--tint:#245553;--border:#d5b66d66;background:radial-gradient(ellipse at 98% 0,#146259 0,transparent 65%),linear-gradient(145deg,#122938,#15584f);color:var(--text);border-color:#deb86e;box-shadow:inset 3px 0 #deb86e}
      html.csf-signature-static .cards>li.csf-card-featured :is(.tag,.csf-list-cost,.csf-list-more summary){color:#ffe0a0}
      html.csf-signature-static .cards>li.csf-card-featured .csf-list-meta{color:#f7f9ff}
      html.csf-signature-static .csf-calendar-card .csf-calendar-actions{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 4px;align-items:center}
      html.csf-signature-static .csf-calendar-actions>a,html.csf-signature-static .csf-calendar-actions>button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 11px;text-decoration:none;border:1px solid var(--border);border-radius:12px;background:var(--tint);color:var(--accent);font:700 .88rem/1.2 system-ui,sans-serif}
      html.csf-signature-static .csf-calendar-actions>a[href^="webcal:"]{background:linear-gradient(150deg,#245da7,#164181);color:#fff;border-color:#164181}
      html.csf-signature-static .csf-calendar-copy-status:empty{display:none}
      html.csf-signature-static .csf-calendar-card h3{margin:12px 0 4px;font-size:1rem}
      html.csf-signature-static .csf-calendar-card ul{margin:0;padding-left:1rem}
      html.csf-signature-static .csf-calendar-card li{font-size:.9rem;line-height:1.45}
      html.csf-signature-static .csf-calendar-card li a{padding-block:8px}
      html.csf-signature-static .csf-calendar-coverage{color:var(--muted);font-size:.94rem}
      @media(min-width:950px){
        html.csf-signature-static .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
        html.csf-signature-static .cards>li{min-width:0;margin:0}
        html.csf-signature-static .cards>li>a{grid-template-columns:minmax(112px,28%) minmax(0,1fr)}
        html.csf-signature-static .cards>li>a>.art{grid-row:1/4;align-self:start}
        html.csf-signature-static .cards>li>a>.csf-list-meta{grid-column:2;grid-row:3}
        html.csf-signature-static .cards .actions{margin-top:auto}
        html.csf-signature-static .csf-calendar-card{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr);gap:5px 20px;align-items:start}
        html.csf-signature-static .csf-calendar-card>h2{grid-column:1;grid-row:1;margin:0}
        html.csf-signature-static .csf-calendar-card>p{grid-column:1;margin:0}
        html.csf-signature-static .csf-calendar-card>.csf-calendar-actions{grid-column:1;grid-row:3}
        html.csf-signature-static .csf-calendar-card>h3{grid-column:2;grid-row:1;margin:0}
        html.csf-signature-static .csf-calendar-card>ul{grid-column:2;grid-row:2/span 3}
      }
      @media(prefers-reduced-motion:no-preference) and (hover:hover){html.csf-signature-static .cards>li{transition:border-color .15s,box-shadow .15s}html.csf-signature-static .cards>li:hover{border-color:#c69b46;box-shadow:0 8px 22px #132f5720}}
    `;
    document.head.append(style);
    const tone=cat=>{const s=String(cat||"").toLowerCase();return /locali|serat/.test(s)?"night":/music|concert/.test(s)?"music":/sagr|food/.test(s)?"food":/natura|escursion/.test(s)?"nature":/famigli|bambin/.test(s)?"family":/sport/.test(s)?"sport":"default";};
    // Il contatore mantiene lo stesso elemento e lo stesso dato, ma dentro la testata.
    const header=document.querySelector("header"),brandLink=header?.querySelector(":scope > a"),views=document.getElementById("views-pill");
    if(header&&brandLink&&views){
      const brand=document.createElement("div");brand.className="csf-static-brand";
      brandLink.before(brand);brand.append(brandLink,views);
    }
    // Etichette distinte, nessuna modifica al valore o all'ordinamento dei filtri.
    const defaultSort=document.querySelector('[data-csf-list-filters] select[name="ordine"] option[value=""]');
    if(defaultSort)defaultSort.textContent="Per sezione";
    // Nell’hub della città non duplicare con scelte geografiche impossibili.
    if(page==="cerignola.html"){
      const city=document.querySelector('[data-csf-list-filters] select[name="citta"]');
      if(city&&[...city.options].every(o=>!o.value||o.value.toLowerCase()==="cerignola"))for(const name of ["citta","zona"]){
        const field=document.querySelector('[data-csf-list-filters] select[name="'+name+'"]');
        const label=field?.closest("label");if(label){label.hidden=true;label.style.display="none";}
      }
    }
    for(const li of document.querySelectorAll(".cards>li")){
      const link=li.querySelector(":scope > a"),meta=li.querySelector(":scope > .csf-list-meta");
      if(link&&meta)link.append(meta);
      if(/^★\s*In evidenza/i.test(li.querySelector(".tag")?.textContent||""))li.classList.add("csf-card-featured");
      const tile=li.querySelector(".date-tile");
      if(!tile)continue;
      tile.dataset.csfCoverTone=tone(li.querySelector(".tag")?.textContent);
      const brand=document.createElement("span");brand.className="csf-tile-brand";brand.textContent="CSF · AGENDA";tile.prepend(brand);
    }
    if(root.dataset.csfSignature==="calendar"){
      const main=document.querySelector("main"),title=main?.querySelector(":scope > h1");
      const count=title?.nextElementSibling,intro=count?.nextElementSibling,stat=count?.querySelector("strong");
      if(count?.tagName==="P"&&intro?.tagName==="P"&&stat){
        const note=count.textContent.slice(stat.textContent.length).trim(),desc=intro.textContent;
        const split=desc.indexOf(". ");
        if(note&&split>0){
          const coverage=document.createElement("section");coverage.className="csf-calendar-coverage";
          const heading=document.createElement("h2");heading.textContent="Copertura e aggiornamenti";
          const p1=document.createElement("p"),p2=document.createElement("p");p1.textContent=note;p2.textContent=desc.slice(split+2);
          coverage.append(heading,p1,p2);
          const guide=[...main.children].find(e=>e.tagName==="H2"&&e.textContent==="Come aggiungerlo");
          if(guide){guide.before(coverage);count.replaceChildren(stat);intro.textContent=desc.slice(0,split+1);}
        }
      }
      for(const section of main?.querySelectorAll(":scope > section:has([data-csf-calendar])")||[]){
        section.classList.add("csf-calendar-card");
        section.querySelector("p:has([data-csf-calendar])")?.classList.add("csf-calendar-actions");
      }
    }
    const card=document.getElementById("csf-event-page");
    if(!card)return;
    const h1=card.querySelector("h1"),quando=card.querySelector(".csf-quando strong");
    if(quando){
      const text=quando.textContent,sep=text.indexOf(" · ");
      if(sep>=0){
        const date=document.createElement("span"),time=document.createElement("span");
        date.className="csf-signature-date";date.textContent=text.slice(0,sep);
        time.className="csf-signature-time";time.textContent=text.slice(sep+3);
        quando.replaceChildren(date,time);
      }
    }
    if(!h1)return;
    const paras=Array.from(card.children).filter(el=>el.tagName==="P");
    const access=paras.find(el=>/^Accesso:\s*/.test(el.textContent));
    if(access){access.classList.add("csf-signature-access");const anchor=paras.find(el=>el.classList.contains("csf-quando"));if(anchor){const place=anchor.nextElementSibling;(place&&place.tagName==="P"?place:anchor).after(access);}}
    const gallery=card.querySelector(".csf-static-gallery"),images=gallery?Array.from(gallery.querySelectorAll("img")):Array.from(card.children).filter(el=>el.tagName==="IMG");
    const cover=document.createElement("div");cover.className="csf-signature-cover";cover.dataset.csfCoverTone=tone(card.dataset.category);
    cover.setAttribute("role","img");cover.setAttribute("aria-label","Copertina grafica generata per "+h1.textContent);
    for(const [tag,value] of [["small","CSF · AGENDA"],["strong",card.dataset.category||"Evento"],["span",[card.dataset.city,card.dataset.date?.split("-").reverse().join("/")].filter(Boolean).join(" · ")]]){const el=document.createElement(tag);el.textContent=value;cover.append(el);}
    cover.hidden=images.length>0;
    (gallery||images[0]||card.querySelector(".csf-quando")||h1).before(cover);
    if(images.length){
      const failed=new Set();
      function check(){if(failed.size===images.length){cover.hidden=false;if(gallery)gallery.hidden=true;else for(const img of images)img.hidden=true;}}
      for(const img of images){
        const fail=()=>{failed.add(img);check();};
        img.addEventListener("error",fail,{once:true});
        if(img.complete&&!img.naturalWidth)fail();
      }
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

// Il contatore pubblico nasconde la cifra mentre manca una lettura confermata.
// Mantieni visibile lo stato senza attribuire uno zero né stimare le visite.
(function(){
  function init(){
    const pill=document.getElementById("views-pill");
    if(!pill||document.getElementById("csf-views-wait"))return;
    const wait=document.createElement("small");
    wait.id="csf-views-wait";
    if(pill.closest(".stats-row"))wait.className="live-pill";
    const staticPage=pill.closest(".csf-static-brand")!==null;
    wait.textContent=staticPage?"Visualizzazioni · —":"Visualizzazioni …";
    wait.title="In attesa del totale delle aperture del sito";
    pill.after(wait);
    const sync=()=>{wait.style.display=pill.style.display==="none"?"inline-flex":"none";};
    new MutationObserver(sync).observe(pill,{attributes:true,attributeFilter:["style"]});
    sync();
    setTimeout(()=>{
      wait.textContent=staticPage?"Visualizzazioni · —":"Visualizzazioni —";
      wait.title="Totale temporaneamente non disponibile. Si aggiorna alla riconnessione.";
      wait.setAttribute("aria-label",wait.title);
    },8000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

// CSF: playlist locale di registrazioni licenziate; nessun servizio a pagamento.
(function(){
  const key="csf_music_v1";
  const root=new URL("audio/",document.currentScript?.src||document.baseURI);
  const local=[
  {
    "id": "body-in-motion-by-ende-dot-app",
    "title": "Body in Motion",
    "artist": "Sascha Ende",
    "source": "https://ende.app/en/song/13346-body-in-motion"
  },
  {
    "id": "we-own-the-night-by-ende-dot-app",
    "title": "We Own The Night",
    "artist": "Sascha Ende",
    "source": "https://ende.app/en/song/12972-we-own-the-night"
  }
];
  let tracks=local.slice(),index=0,media=null,button=null,credits=null,enabled=true,pending=false,playing=false,error=false,attempt=0,failed=0;
  try{enabled=localStorage.getItem(key)!=="off";}catch(_){}
  const openingKey="csf_music_last_open_v1",sessionKey="csf_music_current_v1";
  const license="https://creativecommons.org/licenses/by/4.0/";
  let blocked=false,hiddenAt=null;
  function get(store,name){try{return window[store].getItem(name)||"";}catch(_){return "";}}
  function put(store,name,value){try{window[store].setItem(name,value);}catch(_){}}
  function remember(){put("sessionStorage",sessionKey,tracks[index].id);}
  const roundKey="csf_music_open_round_v1";
  let openingPending=false;
  function remaining(list){
    const ids=list.map(t=>t.id);
    // Solo gli ingressi in cui è partita la musica consumano il giro.
    const left=get("localStorage",roundKey).split(",").filter(id=>ids.includes(id));
    return left.length?left:ids;
  }
  function opening(list,fallback=""){
    const last=get("localStorage",openingKey)||fallback;
    const pool=remaining(list).filter(id=>id!==last);
    if(!pool.length)pool.push(...list.map(t=>t.id).filter(id=>id!==last));
    openingPending=true;
    // Prima installazione della playlist: rispetta il primo brano scelto; poi ruota senza ripetizioni.
    if(!list.some(t=>t.id===last))return list[0].id;
    return pool[Math.floor(Math.random()*pool.length)]||list[0].id;
  }
  function confirmOpening(){
    if(!openingPending)return;
    const id=tracks[index].id;
    openingPending=false;
    put("localStorage",roundKey,remaining(tracks).filter(other=>other!==id).join(","));
    put("localStorage",openingKey,id);
  }
  function setOrder(list,id){
    const first=list.find(t=>t.id===id)||list[0];
    const rest=list.filter(t=>t.id!==first.id);
    for(let i=rest.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [rest[i],rest[j]]=[rest[j],rest[i]];
    }
    tracks=[first,...rest];index=0;
    if(enabled)remember();
  }
  // Tra pagine interne si conserva il brano. Una ricarica è un nuovo ingresso.
  let internal=false;
  try{internal=performance.getEntriesByType("navigation")[0]?.type==="navigate"&&new URL(document.referrer).origin===location.origin;}catch(_){}
  const previous=get("sessionStorage",sessionKey),positionKey="csf_music_position_v1";
  let resumePosition=0;
  if(internal&&previous)try{const saved=JSON.parse(get("sessionStorage",positionKey));if(saved?.id===previous&&Number.isFinite(saved.time)&&saved.time>0)resumePosition=saved.time;}catch(_){}
  // Consumare la posizione solo per una navigazione interna; reload e nuove aperture ripartono normalmente.
  put("sessionStorage",positionKey,"");
  setOrder(local,internal&&local.some(t=>t.id===previous)?previous:opening(local,previous));
  // Conservata esclusivamente per il renderer archivistico del precedente brano originale.
  function composition(context){
    // "Oro al tramonto": 72 battute, 96 BPM, durata 3:00.
    // Forma completa: intro, tema, sviluppo, bridge, solo, ripresa e coda.
    const rate=22050,beat=60/96,bars=72,frames=Math.round(bars*4*beat*rate);
    const out=context.createBuffer(2,frames,rate),L=out.getChannelData(0),R=out.getChannelData(1);
    const tau=2*Math.PI,cache=new Map();
    function mix(i,v,pan=0){
      if(i<0||i>=frames)return;
      L[i]+=v*(1-.38*pan);R[i]+=v*(1+.38*pan);
    }
    function tone(at,beats,note,amp,kind,pan=0){
      const duration=beats*beat,n=Math.round(duration*rate),key=[kind,n,note].join(":");
      let sample=cache.get(key);
      if(!sample){
        sample=new Float32Array(n);
        const f=440*Math.pow(2,(note-69)/12);
        for(let i=0;i<n;i++){
          const x=i/rate,p=tau*f*x,tail=Math.min(1,(duration-x)/.10);
          let env,val;
          if(kind==="rhodes"){
            env=Math.min(1,x/.009)*Math.exp(-x*1.55)*tail;
            val=.72*Math.sin(p+.32*Math.exp(-x*3)*Math.sin(p*2.002))+.20*Math.sin(p*2.001)*Math.exp(-x*3.5)+.08*Math.sin(p*4.002)*Math.exp(-x*12);
            val*=.95+.05*Math.sin(tau*4.3*x);
          }else if(kind==="bass"){
            env=Math.min(1,x/.012)*Math.exp(-x*2.4)*tail;
            val=.72*Math.sin(p)+.20*Math.sin(2*p)*Math.exp(-x*2)+.06*Math.sin(3*p)*Math.exp(-x*4)+.02*Math.sin(5*p)*Math.exp(-x*12);
          }else if(kind==="guitar"){
            env=Math.min(1,x/.005)*Math.exp(-x*3.8)*tail;
            val=.58*Math.sin(p)+.24*Math.sin(p*2)*Math.exp(-x*2)+.12*Math.sin(p*3)*Math.exp(-x*5)+.06*Math.sin(p*5)*Math.exp(-x*9);
          }else if(kind==="pad"){
            env=Math.min(1,x/.32)*Math.min(1,(duration-x)/.5);
            val=.62*Math.sin(p)+.21*Math.sin(p*1.003)+.13*Math.sin(p*.997)+.04*Math.sin(p*2);
          }else{
            env=Math.min(1,x/.025)*Math.exp(-x*2.1)*tail;
            val=.74*Math.sin(p+.13*Math.sin(tau*4.8*x))+.20*Math.sin(p*2)*Math.exp(-x*2)+.06*Math.sin(p*3)*Math.exp(-x*3);
          }
          sample[i]=env*val;
        }
        cache.set(key,sample);
      }
      const offset=Math.round(at*rate),end=Math.min(n,frames-offset);
      for(let i=0;i<end;i++)mix(offset+i,amp*sample[i],pan);
    }
    // Cmaj9, Am9, Dm9, G13, Em9, A13, Fmaj9, Fm6, E7b9, Bm7b5, Bb13, Abmaj7.
    const harmony=[
      [36,[52,55,59,62,64]],[45,[55,59,60,64,67]],[38,[53,57,60,64,69]],
      [43,[53,57,59,64,69]],[40,[55,59,62,66,71]],[45,[55,59,61,66,69]],
      [41,[57,60,64,67,72]],[41,[56,60,62,65,68]],[40,[56,59,62,65,68]],
      [47,[53,57,62,65,69]],[46,[56,60,62,67,72]],[44,[55,60,63,67,72]]
    ];
    // Ogni blocco di otto battute ha armonia, arrangiamento e frase propri.
    const score=[
      {name:"Intro",ch:[0,4,6,3,0,1,2,3],p:.78,b:.48,g:0,m:.35,d:0,keys:"sparse"},
      {name:"Tema A",ch:[0,1,2,3,4,5,2,3],p:1,b:1,g:.55,m:1,d:.65,keys:"lounge"},
      {name:"Tema B",ch:[6,7,4,5,2,3,0,8],p:.88,b:1,g:.65,m:.9,d:.8,keys:"lounge"},
      {name:"Bridge",ch:[1,8,6,10,11,4,2,3],p:.85,b:.82,g:.25,m:.65,d:.35,keys:"sparse"},
      {name:"Solo chitarra",ch:[2,3,0,1,6,7,4,5],p:.67,b:1,g:1,m:.95,d:.85,keys:"sync"},
      {name:"Sviluppo",ch:[2,3,4,5,6,10,0,8],p:1,b:1,g:.5,m:1,d:1,keys:"sync"},
      {name:"Ripresa",ch:[1,2,3,0,6,7,4,5],p:1,b:.95,g:.55,m:.9,d:.75,keys:"lounge"},
      {name:"Tema finale",ch:[2,3,0,1,6,10,2,3],p:.9,b:.9,g:.7,m:.75,d:.6,keys:"lounge"},
      {name:"Coda",ch:[6,7,4,1,2,3,0,0],p:.7,b:.48,g:.2,m:.45,d:.15,keys:"sparse"}
    ];
    const patterns=[
      [[.5,1,.7],[1.5,2,.6],[2.75,3,.85]],
      [[0,3,.9],[1.75,2,.65],[3,1,.6]],
      [[.75,0,.55],[1.5,2,.7],[2.5,4,1.05]],
      [[0,4,.7],[1,3,.55],[2.25,1,1.25]],
      [[.25,2,.6],[1.25,4,.75],[2.5,3,.65],[3.25,1,.5]],
      [[.5,1,1.1],[2,3,.6],[3,2,.75]],
      [[0,2,.75],[1.25,1,.75],[2.75,0,.8]],
      [[.75,3,.7],[2,2,.7],[3,1,.65]]
    ];
    for(let bar=0;bar<bars;bar++){
      const section=Math.floor(bar/8),pos=bar%8,arr=score[section],at=bar*4*beat;
      const [root,ch]=harmony[arr.ch[pos]];
      const next=bar+1<bars?harmony[score[Math.floor((bar+1)/8)].ch[(bar+1)%8]][0]:36;
      const fade=section===8?Math.max(.35,1-pos*.09):1;
      const bassPattern=arr.keys==="sparse"?[[0,root,1.4],[2,root,.9]]:pos%2?
        [[0,root,.85],[1.5,root+7,.60],[2.5,root+12,.56],[3.5,next-1,.4]]:
        [[0,root,1.05],[1.5,root+7,.55],[2,root,.85],[3.5,next-1,.4]];
      for(const [step,note,len] of bassPattern)tone(at+step*beat,len,note,.13*arr.b*fade,"bass");
      const keys=arr.keys==="sparse"?[0,2.25]:arr.keys==="sync"?[.5,1.75,3]:pos%2?[0,1.5,3]:[0,1.75,2.75];
      for(const step of keys)ch.slice(0,4).forEach((note,j)=>tone(at+(step+j*.016)*beat,arr.keys==="sparse"?1.8:1.25,note,.036*arr.p*fade,"rhodes",-.35));
      if(section===0||section===3||section===8)ch.slice(1,4).forEach((note,j)=>tone(at,4.1,note,.014*fade,"pad",j%2?.7:-.7));
      if(arr.g)for(const step of (pos%2?[.75,2.25,3.25]:[.75,1.75,3.25]))ch.slice(1,4).forEach((note,j)=>tone(at+(step+j*.015)*beat,.50,note+12,.014*arr.g*fade,"guitar",.65));
      if(!(section===0&&pos<3)&&!(section===8&&pos>5)){
        const pattern=patterns[(pos+section*3+(pos>=4?1:0))%patterns.length];
        for(const [step,degree,len] of pattern){
          let note=ch[degree%ch.length];while(note<67)note+=12;
          if(section===4&&pos%3===1&&note<77)note+=12;
          const instrument=section===4||section===5&&pos%2?"guitar":"rhodes";
          tone(at+step*beat,len,note,.066*arr.m*fade,instrument,.20);
          if(section!==0&&section!==8)tone(at+(step+.34)*beat,len,note,.009*arr.m,"soft",.75);
        }
      }
    }
    let seed=67429;
    function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;}
    for(let step=0;step<bars*8;step++){
      const section=Math.floor(step/64),pos=Math.floor(step/8)%8,at=Math.round(step*.5*beat*rate);
      const d=score[section].d*(section===8?Math.max(0,1-pos/5):1);
      if(!d)continue;
      if(step%4===0||step%8===6){
        for(let i=0;i<rate*.19;i++){const x=i/rate;mix(at+i,.095*d*Math.min(1,x/.005)*Math.exp(-x*21)*Math.sin(tau*(55*x+28*(1-Math.exp(-35*x))/35)));}
      }
      if(step%4===2){
        let low=0;
        for(let i=0;i<rate*.18;i++){const x=i/rate,z=noise();low=.78*low+.22*z;mix(at+i,.030*d*(z-low)*Math.exp(-x*19)*Math.min(1,x/.007),.25);}
      }
      let prev=0;
      for(let i=0;i<rate*.045;i++){const x=i/rate,z=noise();mix(at+i,(step%2?.012:.008)*d*(z-prev)*Math.exp(-x*85),-.40);prev=z;}
    }
    // Coda reale: ultimo accordo, decadimento e silenzio; nessuna cucitura in loop.
    const endAt=(bars-1)*4*beat;
    harmony[0][1].forEach((note,j)=>tone(endAt,3.6,note,.028,"rhodes",j%2?.25:-.25));
    const fadeFrames=Math.round(3.2*rate);
    for(let i=0;i<frames;i++){
      const g=Math.min(1,i/(rate*.45),(frames-1-i)/fadeFrames);
      L[i]=Math.tanh(L[i]*1.22)*.85*g;R[i]=Math.tanh(R[i]*1.22)*.85*g;
    }
    return out;
  }
  const guide=document.getElementById("csf-wellness-panel");
  function running(){return Boolean(enabled&&!document.hidden&&playing&&media&&!media.paused);}
  function sessionePlayback(reset=false){
    try{const session=navigator.audioSession;if(session){if(reset)session.type="auto";session.type="playback";}}catch(_){}
  }
  function save(){try{localStorage.setItem(key,enabled?"on":"off");}catch(_){}}
  function render(){
    if(!button)return;
    const active=running(),track=tracks[index];
    button.setAttribute("aria-pressed",String(active));button.setAttribute("aria-label",active?"Disattiva musica di sottofondo":"Attiva musica di sottofondo");
    button.dataset.musicState=active?"playing":!enabled?"off":pending?"loading":blocked?"blocked":error?"error":"ready";
    const stato=button.querySelector(".csf-music-status");if(stato)stato.textContent=active?"Musica attiva":!enabled?"Attiva musica":pending?"Avvio musica":blocked?"Tocca per audio":error?"Riprova musica":"Attiva musica";
    button.title=active?"Disattiva musica · "+track.title:blocked?"Il browser richiede un tocco per avviare la musica":error?"Riprova musica":"Attiva musica";
    button.classList.toggle("music-playing",active);
    const mark=button.querySelector(".csf-music-mark");if(mark)mark.textContent=active?"♫":"♪";
    if(credits){credits.textContent=track.title+" — "+track.artist;credits.href=track.source;}
  }
  function ensureMedia(){
    if(media)return media;
    const el=document.createElement("audio");media=el;el.id="csf-music-audio";el.preload=enabled?"auto":"none";el.hidden=true;el.loop=false;el.setAttribute("playsinline","");
    el.volume=.16;
    el.src=new URL(tracks[index].id+".mp3",root).href;
    el.addEventListener("loadedmetadata",()=>{if(media!==el||!resumePosition)return;const pos=resumePosition;resumePosition=0;if(el.duration>pos+1)try{el.currentTime=pos;}catch(_){}},{once:true});
    el.addEventListener("playing",()=>{if(media!==el)return;if(!enabled||document.hidden||guide?.open){el.pause();return;}confirmOpening();playing=true;blocked=false;error=false;failed=0;render();});
    for(const ev of ["pause","waiting","stalled"])el.addEventListener(ev,()=>{if(media===el){playing=false;render();}});
    el.addEventListener("ended",()=>{if(media!==el)return;advance();if(enabled&&!document.hidden)play();});
    el.addEventListener("error",()=>{if(media!==el)return;playing=false;pending=false;error=true;if(enabled&&!document.hidden&&++failed<tracks.length){advance();play();}else render();});
    document.body.append(el);return el;
  }
  function advance(){
    ++attempt;pending=false;playing=false;error=false;blocked=false;index=(index+1)%tracks.length;remember();
    const el=ensureMedia();el.src=new URL(tracks[index].id+".mp3",root).href;render();
  }
  function play(){
    if(!enabled||document.hidden||guide?.open||pending||running())return;
    const el=ensureMedia();el.preload="auto";sessionePlayback(true);if(el.error)el.load();
    const id=++attempt;pending=true;blocked=false;error=false;render();
    try{Promise.resolve(el.play()).then(()=>{if(id!==attempt)return;pending=false;if(!enabled||document.hidden)el.pause();render();},err=>{if(id!==attempt)return;pending=false;playing=false;blocked=err?.name==="NotAllowedError";error=!blocked;render();});}
    catch(_){pending=false;playing=false;error=true;render();}
  }
  function pause(){++attempt;pending=false;playing=false;media?.pause();try{if(navigator.audioSession)navigator.audioSession.type="auto";}catch(_){}render();}
  function toggle(){if(running()||pending){enabled=false;save();pause();}else{const wasOff=!enabled;enabled=true;failed=0;save();if(wasOff)remember();play();}render();}
  async function aggiornaPlaylist(){
    try{
      const response=await fetch(new URL("playlist-v2.json",root),{cache:"no-cache"});if(!response.ok)return;
      const data=await response.json();if(!Array.isArray(data.tracks))return;
      const valid=data.tracks.slice(0,12).filter(t=>t&&t.license===license&&local.some(x=>x.id===t.id&&x.title===t.title&&x.artist===t.artist&&x.source===t.source));
      if(!valid.length||running()||pending||media?.currentTime>0)return;
      const current=tracks[index].id;
      setOrder(valid,current);if(media&&tracks[0].id!==current)media.src=new URL(tracks[0].id+".mp3",root).href;render();
    }catch(_){}
  }
  function init(){
    button=document.getElementById("csf-music-toggle");
    if(!button&&document.querySelector("header")){
      button=document.createElement("button");button.id="csf-music-toggle";button.type="button";button.className="csf-music-toggle";
      const mark=document.createElement("span");mark.className="csf-music-mark";mark.setAttribute("aria-hidden","true");mark.textContent="♪";button.append(mark);const stato=document.createElement("span");stato.className="csf-music-status";stato.style.fontSize=".70rem";button.append(stato);document.querySelector("header").append(button);
    }
    if(!button)return;
    const style=document.createElement("style");style.textContent=".csf-music-toggle{display:inline-grid;place-items:center;min-width:44px;min-height:44px;flex:0 0 44px;border:1px solid var(--border,#dde3ec);border-radius:14px;background:var(--card,#fff);color:var(--accent,#1746a2);font-size:1.3rem;font-weight:800;cursor:pointer;line-height:1;vertical-align:middle}.csf-music-toggle.music-playing{background:var(--premium-selected,#e7efff)}.csf-music-toggle:focus-visible{outline:3px solid var(--accent,#1746a2);outline-offset:3px}.csf-music-credits{font-size:.72rem;text-align:center;margin:10px auto;color:inherit}.csf-music-credits a{color:inherit}";
    style.textContent+="header #csf-music-toggle{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;gap:6px;width:auto;min-width:max-content;height:auto;padding:8px 10px;white-space:nowrap;overflow-wrap:normal;word-break:normal}header #csf-music-toggle .csf-music-status{line-height:1.3}header:has(> #csf-music-toggle){flex-wrap:wrap}header:has(> #csf-music-toggle)>a{flex:1 1 8rem}";
    document.head.append(style);
    const footer=document.querySelector("footer")||document.body;
    const note=document.createElement("p");note.className="csf-music-credits";note.append("Musica: ");
    credits=document.createElement("a");credits.target="_blank";credits.rel="noopener noreferrer";note.append(credits," · ");
    const lic=document.createElement("a");lic.href=license;lic.textContent="CC BY 4.0";lic.rel="noopener noreferrer";lic.target="_blank";note.append(lic," · ");
    const all=document.createElement("a");all.href=new URL("CREDITI.md",root).href;all.textContent="Crediti completi";note.append(all);footer.append(note);
    ensureMedia();render();
    button.addEventListener("click",toggle);
    // La guida mette in pausa il lettore della home senza cambiare la preferenza globale.
    guide?.addEventListener("wellnessaudiochange",()=>{
      guide.dataset.musicAllowed=String(enabled);
      if(guide.open)pause();
      else if(enabled)play();
    });
    const gesture=ev=>{if(ev.isTrusted&&enabled&&!ev.target?.closest?.("#csf-music-toggle,#csf-wellness,#csf-wellness-panel")&&!running())play();};
    for(const name of ["pointerup","touchend","click","keydown"])document.addEventListener(name,gesture,{capture:true,passive:true});
    document.addEventListener("pointerdown",ev=>{if(ev.pointerType==="mouse")gesture(ev);},{capture:true,passive:true});
    function suspend(){if(hiddenAt===null)hiddenAt=Date.now();pause();}
    function resume(){
      if(document.hidden)return;
      const elapsed=hiddenAt===null?0:Math.max(1,Date.now()-hiddenAt);hiddenAt=null;
      // Anche una riapertura rapida dall’icona può riusare la stessa pagina.
      const app=navigator.standalone||matchMedia("(display-mode: standalone)").matches||
        matchMedia("(display-mode: fullscreen)").matches||document.referrer.startsWith("android-app://")||/; wv\)/i.test(navigator.userAgent);
      if(enabled&&!guide?.open&&elapsed>0&&(app||elapsed>=3000)){
        setOrder(tracks,opening(tracks,tracks[index].id));const el=ensureMedia();
        ++attempt;pending=false;playing=false;blocked=false;error=false;el.src=new URL(tracks[index].id+".mp3",root).href;
      }
      if(enabled)play();
    }
    document.addEventListener("visibilitychange",()=>document.hidden?suspend():resume());
    window.addEventListener("pagehide",()=>{if(enabled&&media&&Number.isFinite(media.currentTime)&&media.currentTime>0)put("sessionStorage",positionKey,JSON.stringify({id:tracks[index].id,time:media.currentTime}));suspend();});window.addEventListener("pageshow",resume);
    if(enabled)play();
    void aggiornaPlaylist();
  }
  // La home ha già il pulsante e il footer quando carica lo script, prima di Firebase.
  if(document.getElementById("csf-music-toggle")||document.readyState!=="loading")init();
  else document.addEventListener("DOMContentLoaded",init,{once:true});
})();

function csfLinkPaginaTracciato(raw,source){
  try{
    const u=new URL(raw,"https://chesifacerignola.it/");
    // Migra soltanto URL della precedente origine ufficiale, preservando percorso, query e hash.
    if(u.origin==="https://francescocompierchio.github.io"&&!u.username&&!u.password&&
       (u.pathname==="/che-si-fa-cerignola"||u.pathname.startsWith("/che-si-fa-cerignola/"))){
      u.hostname="chesifacerignola.it";
      u.pathname=u.pathname.slice("/che-si-fa-cerignola".length)||"/";
    }
    if(u.origin!=="https://chesifacerignola.it")return raw;
    u.searchParams.set("utm_source",source);
    u.searchParams.set("utm_medium","social");
    u.searchParams.set("utm_campaign",u.pathname.endsWith("/eventi/weekend.html")?"condivisione_weekend":"condivisione_eventi");
    return u.href;
  }catch(_){return raw;}
}

// Condivisione esplicita, senza SDK social né richieste di rete prima della scelta.
window.CsfShare = (() => {
  function apri(titolo, testo, url, tracciamento=csfLinkPaginaTracciato){
    const old=document.getElementById("csf-share-dialog");
    if(old)old.remove();
    const invocante=document.activeElement;
    const dialog=document.createElement("dialog");
    dialog.id="csf-share-dialog";
    dialog.setAttribute("aria-labelledby","csf-share-title");
    Object.assign(dialog.style,{width:"min(92vw,420px)",maxHeight:"85vh",overflow:"auto",boxSizing:"border-box",border:"1px solid var(--border,#dce4ef)",borderRadius:"22px",padding:"18px",background:"var(--card,#fff)",color:"var(--text,#12213c)",boxShadow:"0 20px 70px #0005"});
    const style=document.createElement("style");
    style.textContent="#csf-share-dialog::backdrop{background:rgba(10,20,40,.62)}#csf-share-dialog a,#csf-share-dialog button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:45px;text-decoration:none;font:inherit;font-size:.9rem;font-weight:700;border:1px solid var(--border,#dce4ef);border-radius:12px;background:var(--premium-surface,#f4f7fc);color:var(--text,#12213c);padding:9px;cursor:pointer;text-align:center}#csf-share-dialog a:focus-visible,#csf-share-dialog button:focus-visible{outline:3px solid var(--accent,#1746a2);outline-offset:2px}";
    dialog.append(style);
    const heading=document.createElement("h2");
    heading.id="csf-share-title";heading.textContent="Condividi";heading.style.margin="0 0 5px";
    const sub=document.createElement("p");sub.textContent=titolo;Object.assign(sub.style,{margin:"0 0 14px",fontSize:".85rem",overflowWrap:"anywhere"});
    dialog.append(heading,sub);
    const grid=document.createElement("div");Object.assign(grid.style,{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"8px"});
    const status=document.createElement("p");status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.style.fontSize=".8rem";status.style.margin="12px 0";
    const enc=encodeURIComponent;
    const tracked=source=>tracciamento(url,source);
    const button=(label,fn,full=false)=>{
      const b=document.createElement("button");b.type="button";b.textContent=label;if(full)b.style.gridColumn="1 / -1";b.addEventListener("click",fn);grid.append(b);return b;
    };
    const link=(label,href)=>{
      const a=document.createElement("a");a.textContent=label;a.href=href;a.rel="noopener noreferrer";a.target="_blank";grid.append(a);
    };
    if(typeof navigator.share==="function"){
      button("Condividi con le app del telefono",async()=>{
        try{await navigator.share({title:titolo,text:testo,url:tracked("condivisione_app")});dialog.close();}
        catch(err){if(err?.name!=="AbortError")status.textContent="Menu di sistema non disponibile: scegli un social qui sotto.";}
      },true);
    }
    link("WhatsApp","https://wa.me/?text="+enc(testo+"\n"+tracked("whatsapp")));
    link("Telegram","https://t.me/share/url?url="+enc(tracked("telegram"))+"&text="+enc(testo));
    // I messaggi privati non sono post Facebook. Non fingere un invio
    // diretto quando il contenitore Android non espone la condivisione nativa.
    async function copia(source,messaggio=false){
      const value=messaggio?testo+"\n"+tracked(source):tracked(source);
      let copied=false;
      try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);copied=true;}}catch(_){}
      if(!copied){
        const input=document.createElement("textarea");input.value=value;input.setAttribute("aria-label","Testo da copiare");input.readOnly=true;input.style.width="100%";dialog.append(input);input.focus();input.select();
        try{copied=document.execCommand("copy");}catch(_){}
        if(copied)input.remove();
      }
      const nome={instagram:"Instagram Direct",messenger:"Messenger",whatsapp:"WhatsApp"}[source];
      status.textContent=copied?(nome?"Copiato. Apri "+nome+" dal pulsante qui sotto o dal telefono, scegli una chat e incolla il messaggio.":"Link copiato."):"Seleziona e copia manualmente il testo prima di aprire la chat.";
    }
    button("WhatsApp · copia messaggio",()=>copia("whatsapp",true));
    button("Instagram Direct · copia messaggio",()=>copia("instagram",true));
    link("Apri Direct","https://www.instagram.com/direct/inbox/");
    button("Messenger · copia messaggio",()=>copia("messenger",true));
    link("Apri Messenger","https://www.messenger.com/");
    button("Copia link",()=>copia("link_copiato"));
    dialog.append(grid,status);
    const close=document.createElement("button");close.type="button";close.textContent="Chiudi";close.style.width="100%";close.addEventListener("click",()=>{if(dialog.open&&typeof dialog.close==="function")dialog.close();else dialog.remove();});dialog.append(close);
    dialog.addEventListener("close",()=>{dialog.remove();if(invocante?.isConnected)invocante.focus();});
    document.body.append(dialog);
    try{if(typeof dialog.showModal!=="function")throw Error("dialog");dialog.showModal();}
    catch(_){dialog.setAttribute("open","");Object.assign(dialog.style,{position:"fixed",top:"15%",left:"50%",transform:"translateX(-50%)",zIndex:"1000"});}
  }
  return {apri};
})();

document.addEventListener("DOMContentLoaded",()=>{
 document.querySelectorAll("[data-csf-calendar]").forEach(a=>a.addEventListener("click",()=>window.CsfMetrics?.action?.("csf_calendar_subscribe")));
 // Le pagine generate condividono questi collegamenti anche dopo ogni aggiornamento del calendario.
 const installLinks=[...document.querySelectorAll("a[data-csf-install]")];
 const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const installed=navigator.standalone||window.matchMedia?.("(display-mode: standalone)").matches||document.referrer.startsWith("android-app://")||/CSFAndroid\//i.test(navigator.userAgent);
 const primary=installLinks.find(a=>!a.closest("footer"))||installLinks[0];
 installLinks.forEach(a=>{
   if(!installed&&!ios&&(a===primary||a.closest("footer"))){
     a.href="https://play.google.com/store/apps/details?id=com.francescocompierchio.chesifacerignola";
     a.textContent="Scarica su Google Play · Android";
     a.setAttribute("aria-label","Scarica su Google Play per Android, Che Si Fa Cerignola");
   }else if(!installed){
     const u=new URL(a.href);u.searchParams.delete("installa");u.searchParams.set("guida","installa");a.href=u.href;
     a.textContent="Installa su iPhone";
   }
   if(a.target==="_blank")a.rel="noopener noreferrer";
   a.addEventListener("click",()=>window.CsfMetrics?.action?.("csf_install_link"));
 });
 const weekend=document.getElementById("csf-share-weekend");
 if(weekend){
   weekend.hidden=false;
   weekend.addEventListener("click",async()=>{
     const text=weekend.dataset.shareText;
     if(!text)return;
     window.CsfMetrics?.action?.("csf_weekend_share");
     const url=document.querySelector('link[rel="canonical"]')?.href||location.href;
     window.CsfShare.apri("Weekend · Che Si Fa Cerignola",text,url);
   });
 }
 const card=document.getElementById("csf-event-page");
 if(!card)return;
 const ev={titolo:card.dataset.title,citta:card.dataset.city,dataInizio:card.dataset.date,categoria:card.dataset.category,luogo:card.dataset.venue};
 const key=["evento",ev.titolo||"",ev.citta||"",ev.dataInizio||"",ev.luogo||""].join("|").toLowerCase();
 const app=new URL("../",location.href);app.hash="evento="+encodeURIComponent(key);
 for(const name of ["utm_source","utm_medium","utm_campaign"]){const val=new URLSearchParams(location.search).get(name);if(val)app.searchParams.set(name,val);}
 if(new URLSearchParams(location.search).get("apri")==="app"){location.replace(app.href);return;}
 const openApp=document.getElementById("csf-open-event-app");if(openApp)openApp.href=app.href;
 window.CsfMetrics?.record("csf_event_open",ev);
 card.querySelectorAll("[data-csf-action]").forEach(a=>a.addEventListener("click",()=>window.CsfMetrics?.record(a.dataset.csfAction,ev)));
 const share=document.getElementById("csf-share-event");
 if(share){share.hidden=false;share.addEventListener("click",async()=>{
   window.CsfMetrics?.record("csf_event_share",ev);
   const url=new URL(document.querySelector('link[rel="canonical"]')?.href||location.href);url.searchParams.set("apri","app");
   window.CsfShare.apri(ev.titolo,ev.titolo+" – "+ev.citta,url.href);
 });}
});

