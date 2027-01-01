"use strict";
(()=>{
  try{document.documentElement.dataset.csfTheme=localStorage.getItem("csf_theme_v1")==="dark"?"dark":"light";}catch{}
  for(const a of document.querySelectorAll(".tabs a"))if(a.pathname===location.pathname)a.setAttribute("aria-current","page");
  for(const img of document.querySelectorAll(".art img")){
    img.addEventListener("error",()=>img.hidden=true);
    if(img.complete&&!img.naturalWidth)img.hidden=true;
  }
  const key="csf_eventi_preferiti_v1";
  const leggi=()=>new Set(JSON.parse(localStorage.getItem(key)||"[]"));
  const bottoni=document.querySelectorAll("button[data-save]");
  function aggiorna(){
    try{
      const salvati=leggi();
      for(const b of bottoni){
        const salvo=salvati.has(b.dataset.save);
        b.textContent=salvo?"✓ Salvato":"Salva";
        b.setAttribute("aria-pressed",String(salvo));
        b.hidden=false;
      }
    }catch{for(const b of bottoni)b.hidden=true;}
  }
  aggiorna();
  window.addEventListener("pageshow",aggiorna);
  window.addEventListener("storage",aggiorna);
  for(const b of bottoni)b.addEventListener("click",()=>{
    try{
      const salvati=leggi(), id=b.dataset.save;
      if(salvati.has(id))salvati.delete(id);else salvati.add(id);
      localStorage.setItem(key,JSON.stringify([...salvati]));
      aggiorna();
    }catch{b.textContent="Salvataggio non riuscito";}
  });
  if(window.CsfShare)for(const b of document.querySelectorAll("button[data-share]")){
    b.hidden=false;
    b.addEventListener("click",()=>{
      const a=b.closest("li").querySelector("a"), nome=a.querySelector("strong").textContent;
      window.CsfShare.apri(nome,nome,a.href+"?apri=app");
    });
  }
})();


// Liste pubbliche: nessuna nuova richiesta di rete, le schede sono quelle già generate.
(()=>{
  const form=document.querySelector("[data-csf-list-filters]");
  if(form){
    const panel=form.closest("[data-csf-filter-panel]"),status=panel.querySelector("[data-csf-filter-status]");
    const groups=[...document.querySelectorAll("main > ul.cards")].map(list=>({
      list,heading:list.previousElementSibling?.tagName==="H2"?list.previousElementSibling:null,
      cards:[...list.children].filter(el=>el.querySelector("[data-csf-card]"))
    })).filter(g=>g.cards.length);
    const all=groups.flatMap(g=>g.cards),result=document.createElement("ul");
    const mode=form.dataset.mode,weekend=mode==="weekend";
    const clockRoma=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"});
    const hourRoma=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",hour:"2-digit",hourCycle:"h23"});
    const dati=card=>card.querySelector("[data-csf-card]").dataset;
    const istante=()=>{
      const now=new Date();return {ms:now.getTime(),day:clockRoma.format(now),hour:Number(hourRoma.format(now))};
    };
    const archiviata=(card,now)=>{
      const d=dati(card);
      if(d.archive==="true")return true;
      if(d.nightEnd&&Number.isFinite(Date.parse(d.nightEnd)))return Date.parse(d.nightEnd)<=now.ms;
      // Per una notte senza orario finale questo è solo il limite delle
      // proposte, non una conferma che il locale abbia chiuso.
      return !!d.nightDay&&(now.day>d.nightDay||(now.day===d.nightDay&&now.hour>=6));
    };
    const impronta=now=>all.map(card=>archiviata(card,now)?"1":"0").join("");
    let ultimaImpronta="";
    result.className="cards";result.hidden=true;panel.after(result);panel.hidden=false;
    const value=name=>form.elements.namedItem(name)?.value||"";
    const metric=(card,key)=>{
      const v=card.querySelector("[data-csf-card]").dataset[key];if(!v)return Infinity;
      const n=key==="time"?Date.parse(v):Number(v);return Number.isFinite(n)?n:Infinity;
    };
    function update(){
      const zone=value("zona"),day=value("giorno"),city=value("citta"),cat=value("categoria"),type=value("tipo"),sort=value("ordine");
      const free=Boolean(form.elements.namedItem("gratis")?.checked),active=Boolean(zone||day||city||cat||type||sort||free);
      const now=istante();ultimaImpronta=impronta(now);
      const disponibili=all.filter(card=>!archiviata(card,now));
      // L'archivio resta leggibile nella lista generale senza filtri;
      // non entra mai nelle proposte o nei risultati filtrati.
      const visibile=card=>!archiviata(card,now)||(!active&&!weekend&&dati(card).archive==="true");
      const leggibili=all.filter(visibile);
      const filtered=leggibili.filter(el=>{
        const d=dati(el);
        const km=metric(el,"distance");
        if(zone==="locale"&&km!==0||zone==="vicino"&&km>25||zone==="raggio"&&km>50||zone==="esterno"&&d.out!=="true")return false;
        return (!day||(d.start<=day&&d.end>=day))&&(!city||d.city===city)&&(!cat||(cat==="Locali & Serate"?d.evening==="true":d.category===cat))&&(!type||d.type.split(" ").includes(type))&&(!free||d.price==="0");
      });
      if(sort)filtered.sort((a,b)=>{
        const av=metric(a,sort),bv=metric(b,sort);
        return av===bv?0:av<bv?-1:1;
      });
      for(const card of all){
        card.hidden=!visibile(card);
        card.querySelector(".csf-series-links")?.remove();
      }
      const series=new Map();
      const ordineSerie=(a,b)=>{const da=a.querySelector("[data-csf-card]").dataset,db=b.querySelector("[data-csf-card]").dataset;return da.start.localeCompare(db.start)||(da.hour||"23:59").localeCompare(db.hour||"23:59")||(metric(a,"distance")-metric(b,"distance")||0)||a.querySelector("strong").textContent.localeCompare(b.querySelector("strong").textContent,"it");};
      for(const card of [...filtered].sort(ordineSerie)){
        const d=card.querySelector("[data-csf-card]").dataset,id=d.series;
        // I singoli appuntamenti del giorno (anche due tappe dello stesso tour)
        // restano indipendenti. Le date future della serie rimangono raggruppate.
        const today=form.dataset.today;
        if(d.archive==="true"||!id||day||(today&&d.start<=today&&d.end>=today))continue;
        if(!series.has(id)){series.set(id,card);continue;}
        const first=series.get(id);
        let links=first.querySelector(".csf-series-links");
        if(!links){
          links=document.createElement("details");links.className="csf-series-links";
          const summary=document.createElement("summary");summary.textContent="Altre date della serie";links.append(summary);
          first.querySelector(".csf-list-cost").after(links);
        }
        const link=document.createElement("a");
        link.href=card.querySelector("a").href;
        link.textContent=[card.querySelector("strong").textContent,...[...card.querySelectorAll(".csf-list-meta > *")].map(x=>x.textContent),card.querySelector(".csf-list-cost").textContent].join(" · ");
        links.append(link);links.querySelector("summary").textContent=(links.children.length-1)+" altre date della serie";card.hidden=true;
      }
      for(const group of groups){
        group.list.hidden=active||group.cards.every(c=>c.hidden);
        group.heading?.classList.toggle("csf-filter-group-hidden",group.list.hidden);
      }
      if(active){
        result.replaceChildren(...filtered);
        result.hidden=!filtered.length;
        status.textContent=filtered.length+(filtered.length===1?" risultato filtrato su ":" risultati filtrati su ")+disponibili.length+" eventi"+(filtered.length?".":". Prova a cambiare o azzerare i filtri.")+(sort==="price"?" · Prezzi non confrontabili in fondo.":"");
      }else{
        for(const group of groups)group.list.append(...group.cards);
        result.replaceChildren();result.hidden=true;
        status.textContent=(weekend?disponibili.length:leggibili.length)+" eventi pubblicati.";
      }
      if(weekend){
        const count=document.querySelector("[data-csf-current-count]");if(count)count.textContent=disponibili.length+" eventi pubblicati.";
        const share=document.getElementById("csf-share-weekend");
        if(share){const scaduti=all.some(card=>archiviata(card,now));share.disabled=scaduti;share.title=scaduti?"Riapri la pagina per condividere il programma aggiornato.":"";}
      }
      if(filtered.some(card=>card.hidden))status.textContent+=" "+filtered.filter(card=>!card.hidden).length+" schede: le altre date delle serie sono raggruppate.";
      if(zone&&city){
        const sameCity=disponibili.filter(el=>dati(el).city===city);
        const compatible=sameCity.some(el=>{const km=metric(el,"distance"),d=el.querySelector("[data-csf-card]").dataset;return zone==="locale"?km===0:zone==="vicino"?km<=25:zone==="raggio"?km<=50:zone==="esterno"?d.out==="true":true;});
        if(sameCity.length&&!compatible)status.textContent="Zona e città sono incompatibili: "+city+" non appartiene alla zona selezionata. Modifica uno dei due filtri; entrambe le selezioni sono conservate.";
      }
    }
    form.addEventListener("submit",ev=>ev.preventDefault());
    form.addEventListener("change",update);
    form.addEventListener("reset",ev=>{
      ev.preventDefault();
      for(const field of form.querySelectorAll("select"))field.selectedIndex=0;
      for(const field of form.querySelectorAll('input[type="checkbox"]'))field.checked=false;
      update();
    });
    update();
    if(all.some(card=>dati(card).nightEnd||dati(card).nightDay)){
      const aggiornaScadenze=()=>{if(!document.hidden&&impronta(istante())!==ultimaImpronta)update();};
      setInterval(aggiornaScadenze,60000);
      document.addEventListener("visibilitychange",aggiornaScadenze);
      window.addEventListener("pageshow",aggiornaScadenze);
    }
  }
  const countdown=document.querySelector("[data-csf-countdown]");
  if(countdown){
    const target=Date.parse(countdown.dataset.csfCountdown+"T00:00:00+01:00");
    if(Number.isFinite(target)){
      const tick=()=>{
        const mins=Math.max(0,Math.floor((target-Date.now())/60000)),days=Math.floor(mins/1440),hours=Math.floor(mins%1440/60);
        countdown.hidden=false;
        countdown.textContent=target<=Date.now()?(Date.now()<target+86400000?"Oggi è il 31 dicembre":"Buon anno!") :days+" giorni, "+hours+" ore e "+mins%60+" min al 31 dicembre";
      };
      tick();setInterval(tick,60000);
    }
  }
  for(const button of document.querySelectorAll("[data-csf-copy-calendar]")){
    button.hidden=false;
    button.addEventListener("click",async()=>{
      const status=button.closest("section")?.querySelector(".csf-calendar-copy-status");
      if(!status)return;
      try{await navigator.clipboard.writeText(button.dataset.csfCopyCalendar);status.textContent="Indirizzo copiato.";}
      catch{
        const input=document.createElement("input");input.type="text";input.readOnly=true;input.value=button.dataset.csfCopyCalendar;input.setAttribute("aria-label","Indirizzo del calendario da copiare");
        status.replaceChildren(document.createTextNode("Copia manualmente: "),input);input.focus();input.select();
      }
    });
  }
  for(const button of document.querySelectorAll("[data-csf-event-ics]")){
    button.hidden=false;
    button.addEventListener("click",()=>{
      const stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,"");
      const ics=decodeURIComponent(button.dataset.csfEventIcs).replace("BEGIN:VEVENT\r\n","BEGIN:VEVENT\r\nDTSTAMP:"+stamp+"\r\n");
      const blob=new Blob([ics],{type:"text/calendar;charset=utf-8"}),url=URL.createObjectURL(blob);
      const a=document.createElement("a");a.href=url;a.download="evento.ics";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
  }
  const status=document.querySelector("[data-csf-event-time]");
  if(status&&status.dataset.csfEventTime){
    const time=new Date(status.dataset.csfEventTime);
    if(Number.isFinite(time.getTime())){
      const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"});
      const clock=new Intl.DateTimeFormat("it-IT",{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
      const now=new Date(),ms=time-now;
      status.textContent=day.format(time)===day.format(now)?(ms>=0?"Oggi alle ":"Inizio previsto oggi alle ")+clock.format(time):ms>0&&ms<=86400000?"Tra circa "+Math.max(1,Math.ceil(ms/3600000))+" ore":"";
      status.hidden=!status.textContent;
    }
  }
  for(const button of document.querySelectorAll("[data-csf-follow-key]")){
    const key="csf_seguiti_v1",entity={chiave:button.dataset.csfFollowKey,nome:button.dataset.csfFollowName,tipo:"locale"};
    const read=()=>{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[];};
    function paint(){
      try{const active=read().some(x=>x?.chiave===entity.chiave);button.hidden=false;button.textContent=active?"Segui già "+entity.nome:"Segui "+entity.nome;button.setAttribute("aria-pressed",String(active));}catch{button.hidden=true;}
    }
    paint();window.addEventListener("storage",paint);window.addEventListener("pageshow",paint);
    button.addEventListener("click",()=>{
      try{
        const list=read(),active=list.some(x=>x?.chiave===entity.chiave);
        if(!active&&list.length>=100){button.textContent="Limite di 100 seguiti raggiunto";return;}
        localStorage.setItem(key,JSON.stringify(active?list.filter(x=>x?.chiave!==entity.chiave):[...list,entity]));paint();
      }catch{button.textContent="Preferenza non salvata";}
    });
  }
})();
