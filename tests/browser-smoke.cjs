const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");

async function verificaAutoplayRotazione(){
  const browser=await chromium.launch({args:["--autoplay-policy=no-user-gesture-required"]});
  try{
    const ctx=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:"block"});
    const page=await ctx.newPage();
    await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    const lista=JSON.parse(await readFile("audio/playlist-v2.json","utf8")).tracks;
    assert.ok(lista.length>=1&&lista.every(t=>!/fuck|shit/i.test(t.id+" "+t.title)&&t.license==="https://creativecommons.org/licenses/by/4.0/"));
    assert.ok(!/shut-the-fuck-up/i.test(await readFile("event-page.js","utf8")),"Nessun fallback esplicito");
    const ids=lista.map(t=>t.id);
    assert.deepEqual(ids,["body-in-motion-by-ende-dot-app","we-own-the-night-by-ende-dot-app"],"Solo il brano scelto dal titolare");
    // Le evaluate di Chromium possono simulare un'attivazione: misura dal documento,
    // prima di qualsiasi evaluate o azione Playwright, al primo avanzamento reale del brano.
    await page.addInitScript(()=>{
      let first=null,reported=false;
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        if(this.id==="csf-music-audio"&&first===null)first={activated:navigator.userActivation.hasBeenActive,state:document.readyState};
        return play.apply(this,args);
      };
      document.addEventListener("timeupdate",ev=>{
        const a=ev.target;
        if(!reported&&a.id==="csf-music-audio"&&!a.paused&&a.currentTime>.1){
          reported=true;
          console.log("CSF_AUTOPLAY_TEST "+JSON.stringify({first,activated:navigator.userActivation.hasBeenActive,src:a.src}));
        }
      },true);
    });
    const tracks=[];
    for(let i=0;i<ids.length+1;i++){
      const message=page.waitForEvent("console",{predicate:m=>m.text().startsWith("CSF_AUTOPLAY_TEST "),timeout:25000});
      const [m]=await Promise.all([message,i?page.reload():page.goto("http://127.0.0.1:8765/index.html")]);
      const proof=JSON.parse(m.text().slice("CSF_AUTOPLAY_TEST ".length));
      assert.deepEqual(proof.first,{activated:false,state:"loading"},"Primo play prima del DOM completo e senza attivazione");
      assert.equal(proof.activated,false,"Riproduzione effettiva senza gesto quando permessa");
      tracks.push(new URL(proof.src).pathname.split("/").pop().replace(/\.mp3$/,""));
    }
    assert.equal(tracks[0],ids[0],"Prima apertura: Body in Motion");
    assert.equal(new Set(tracks.slice(0,ids.length)).size,ids.length,"Tutti i brani ruotano a ogni apertura");
    assert.ok(tracks.every((id,i)=>ids.includes(id)&&(!i||ids.length===1||id!==tracks[i-1])),"Nessuna ripetizione tra aperture consecutive");
    // Ritorno immediato in PWA, anche senza ricaricare il documento.
    if(ids.length===1)await page.evaluate(()=>{document.getElementById("csf-music-audio").currentTime=30;});
    await page.evaluate(()=>{
      Object.defineProperty(navigator,"standalone",{configurable:true,value:true});
      window.dispatchEvent(new Event("pagehide"));
      window.dispatchEvent(new Event("pageshow"));
    });
    await page.waitForFunction(({last,single})=>{
      const a=document.getElementById("csf-music-audio");
      return !a.paused&&a.currentTime>.1&&(single?(a.src.endsWith("/"+last+".mp3")&&a.currentTime<5):!a.src.endsWith("/"+last+".mp3"))&&
        document.getElementById("csf-music-toggle").dataset.musicState==="playing";
    },{last:tracks.at(-1),single:ids.length===1},{timeout:10000});
    const heard=await page.evaluate(()=>localStorage.getItem("csf_music_last_open_v1"));
    assert.ok(ids.includes(heard)&&(ids.length===1?heard===tracks.at(-1):heard!==tracks.at(-1)));
    const fixture="http://127.0.0.1:8765/tests/music-fixture.html";
    // Una visita bloccata dal browser non deve far saltare il brano in coda.
    const blocked=await page.context().newPage();
    await blocked.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    await blocked.addInitScript(()=>{
      HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException("Test","NotAllowedError"));
    });
    await blocked.goto(fixture);
    await blocked.waitForFunction(()=>document.getElementById("csf-music-toggle").dataset.musicState==="blocked");
    assert.equal(await blocked.evaluate(()=>localStorage.getItem("csf_music_last_open_v1")),heard);
    const queued=await blocked.locator("#csf-music-audio").getAttribute("src");
    await blocked.close();
    await page.goto(fixture);
    await page.waitForFunction(()=>document.getElementById("csf-music-toggle").dataset.musicState==="playing");
    const song=await page.locator("#csf-music-audio").getAttribute("src");
    assert.equal(song.endsWith("/"+heard+".mp3"),ids.length===1);
    if(ids.length<=2)assert.equal(song,queued);
    const credits=await page.locator(".csf-music-credits").textContent();
    assert.ok(credits.includes(lista.find(t=>song.endsWith("/"+t.id+".mp3")).title)&&credits.includes("CC BY 4.0"));
    await page.evaluate(()=>{document.getElementById("csf-music-audio").currentTime=30;});
    await page.evaluate(()=>location.assign("/tests/music-fixture.html?interno=1"));
    await page.waitForURL("**/music-fixture.html?interno=1");
    assert.equal(await page.locator("#csf-music-audio").getAttribute("src"),song);
    await page.waitForFunction(()=>document.getElementById("csf-music-toggle").dataset.musicState==="playing");
    await page.waitForFunction(()=>document.getElementById("csf-music-audio").currentTime>=29);
    console.log("OK riapertura app, visita bloccata, crediti e link interno.");
    await page.locator("#csf-music-toggle").click();
    await page.reload();
    assert.equal(await page.locator("#csf-music-toggle").getAttribute("data-music-state"),"off");
    assert.ok(await page.locator("#csf-music-audio").evaluate(a=>a.paused));
    console.log("OK autoplay senza gesto quando consentito, rotazione completa e preferenza off.");
  }finally{await browser.close();}
}

async function verificaInstallazioneIphone(browser){
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"});
  try{
    await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    await p.goto("http://127.0.0.1:8765/index.html");
    await p.locator("#btn-add-home").click();
    assert.ok(await p.locator("#guide-ios").isVisible());
    assert.equal(await p.locator("#guide-ios ol li").count(),4);
    assert.ok(await p.locator("#guide-ios").getByText("Aggiungi alla schermata Home",{exact:true}).isVisible());
    assert.equal(await p.locator('a[href$=".apk"]').count(),0,"Nessun APK su iPhone");
    assert.ok(await p.locator("#guide-android").isHidden());
    await p.locator("#close-install-drawer").click();
    console.log("OK guida iPhone in quattro passaggi, APK non mostrato.");
  }finally{await p.close();}
}

async function verificaVisualizzazioniPeriodi(browser){
  const site="https://chesifacerignola.it/";
  const source=await readFile("index.html","utf8");
  const styles=[...source.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(x=>x[0]).join("");
  const row=source.match(/<header class="hero">[\s\S]*?<\/header>/)[0];
  const html='<html data-csf-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body>'+row+'<script src="/public-views.js"></script></body></html>';
  const page=await browser.newPage({viewport:{width:393,height:852},serviceWorkers:"block"});
  try{
    await page.route("**/*",route=>route.abort());
    await page.route(site,route=>route.fulfill({contentType:"text/html; charset=utf-8",body:html}));
    await page.route(site+"public-views.js",route=>route.fulfill({path:"public-views.js",contentType:"application/javascript; charset=utf-8"}));
    await page.addInitScript(()=>{
      let clock=Date.parse("2026-12-23T18:05:00Z");Date.now=()=>clock;
      const map={".info/serverTimeOffset":0,".info/connected":true,"statistiche/visualizzazioniTotali":956,
        "statistiche/periodiVisualizzazioni/meta":{startedAt:Date.now()-1,baseline:956},
        "statistiche/periodiVisualizzazioni/anchors":[
          {at:Date.parse("2026-12-16T05:49:01Z"),views:550},
          {at:Date.parse("2026-12-17T05:50:22Z"),views:573},
          {at:Date.parse("2026-12-22T12:39:44Z"),views:825},
          {at:Date.parse("2026-12-23T12:17:00Z"),views:904}]};
      const subscriptions={};
      const ref=path=>({
        orderByKey(){return this;},limitToLast(){return this;},
        on(_type,callback){subscriptions[path]=callback;queueMicrotask(()=>callback({val:()=>map[path]??null}));},
        transaction(){throw Error("Non inviare scritture legacy durante il test");},
        async update(changes){
          window.testUpdates.push(Object.keys(changes));
          if(path!=="statistiche")throw Error("Percorso inatteso");
          map["statistiche/visualizzazioniTotali"]++;
          subscriptions["statistiche/visualizzazioniTotali"]({val:()=>map["statistiche/visualizzazioniTotali"]});
        }
      });
      const database=()=>({ref});database.ServerValue={increment:n=>({".sv":{increment:n}})};
      window.firebase={apps:[{}],database};
      window.testPeriodData=(time,total,period)=>{
        clock=Date.parse(time);
        for(const [key,value] of Object.entries(period))map["statistiche/periodiVisualizzazioni/"+key]=value;
        map["statistiche/visualizzazioniTotali"]=total;
        for(const [path,cb] of Object.entries(subscriptions))cb({val:()=>map[path]??null});
      };
      window.testUpdates=[];window.testAllowed=false;window.CsfMetrics={aggregateAllowed:()=>window.testAllowed};
    });
    await page.goto(site);
    await page.waitForFunction(()=>document.getElementById("views-today").textContent==="≥52");
    assert.equal(await page.locator("#total-views-count").textContent(),"2.323");
    assert.equal(await page.locator("#views-seven").textContent(),"≥383");
    assert.equal(await page.locator("#views-thirty").textContent(),"1.079");
    assert.equal(await page.locator("#views-trend").textContent(),"—");
    assert.ok(await page.locator("#views-today").isVisible()&&await page.locator("#views-seven").isVisible()&&await page.locator("#views-trend").isHidden(),"Minimi certi visibili, trend incompleto nascosto");
    assert.ok(await page.locator("#views-thirty").isVisible()&&await page.locator("#total-views-count").isVisible(),"Dati certi e cumulativo restano visibili");
    assert.ok(await page.locator(".views-period-note").isHidden(),"La spiegazione non deve occupare la home");
    await page.locator(".views-period-info summary").click();
    assert.ok(await page.locator(".views-period-note").isVisible(),"Legenda accessibile su richiesta");
    await page.locator(".views-period-info summary").click();
    assert.ok(await page.locator(".views-period-note").isHidden());

    assert.equal(await page.evaluate(()=>window.testUpdates.length),0);
    for(const width of [320,360,393,430,601,768,1024,1366]){
      await page.setViewportSize({width,height:852});
      const rects=await page.locator(".views-period-grid>div:visible").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,scroll:el.scrollWidth,client:el.clientWidth};}));
      assert.equal(rects.length,3);assert.ok(rects.every(r=>r.left>=0&&r.right<=width&&r.top===rects[0].top&&r.scroll<=r.client),"Periodi fuori schermo "+width);
      const layout=await page.evaluate(()=>{
        const bounds=sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
        const text=document.createRange();text.selectNodeContents(document.querySelector(".hero h1"));
        const title=text.getBoundingClientRect();
        return {period:bounds("#views-periods"),skyline:bounds(".csf-skyline"),badges:bounds(".stats-row"),titleRight:title.right,views:bounds("#views-pill"),decorative:document.querySelector(".csf-skyline").getAttribute("aria-hidden")==="true",pointer:getComputedStyle(document.querySelector(".csf-skyline")).pointerEvents};
      });
      const {period,skyline,badges}=layout;
      if(width>=1100)assert.ok(period.left>=badges.right-1&&Math.abs((period.top+period.bottom)-(badges.top+badges.bottom))<=8,"Fascia allineata ai badge desktop "+width+" "+JSON.stringify(layout));else assert.ok(period.top>=badges.bottom,"La fascia non deve coprire i badge "+width);
      assert.ok(period.bottom-period.top<=32,"Fascia mensile troppo alta "+width+" "+JSON.stringify(layout));
      assert.ok(period.right-period.left<=Math.min(width-20,320),"Fascia mensile non compatta "+width);
      assert.ok(period.right<=skyline.left+1||period.top>=skyline.bottom-1,"Fascia sovrapposta alla cattedrale "+width+" "+JSON.stringify(layout));
      assert.ok(layout.decorative&&layout.pointer==="none","La decorazione non deve intercettare tap o lettori schermo");
      assert.ok(layout.titleRight<=skyline.left+1,"Il Duomo non deve coprire il titolo "+width+" "+JSON.stringify(layout));
      assert.ok(layout.views.right<=skyline.left+1||layout.views.top>=skyline.bottom-1,"Il Duomo non deve coprire il contatore "+width+" "+JSON.stringify(layout));
      if(width===393)assert.ok(skyline.bottom-skyline.top>=55&&skyline.bottom-skyline.top<=80,"La skyline deve essere riconoscibile ma discreta su mobile");
    }
    await page.evaluate(()=>{window.testAllowed=true;window.CsfPublicViews.aggiorna();});
    await page.waitForFunction(()=>document.getElementById("total-views-count").textContent==="2.324");
    assert.equal(await page.locator("#views-thirty").textContent(),"1.080");
    await page.evaluate(()=>window.CsfPublicViews.aggiorna());
    assert.equal(await page.evaluate(()=>window.testUpdates.length),1);
    // Dopo la mezzanotte completa: valore intero reale, anche zero; nessuna stima se mancano aperture.
    await page.evaluate(()=>window.testPeriodData("2026-12-24T11:00:00Z",960,{
      meta:{startedAt:Date.parse("2026-12-23T18:00:00Z"),baseline:956},tracked:4,
      hours:{[Math.floor(Date.parse("2026-12-24T08:00:00Z")/3600000)]:4}
    }));
    assert.equal(await page.locator("#views-today").textContent(),"4");
    assert.ok(await page.locator("#views-today").isVisible(),"Ricompare il giorno completo");
    assert.equal(await page.locator("#views-seven").textContent(),"≥135");
    assert.ok(await page.locator("#views-seven").isVisible());
    await page.evaluate(()=>window.testPeriodData("2026-12-24T11:00:00Z",961,{
      meta:{startedAt:Date.parse("2026-12-23T18:00:00Z"),baseline:956},tracked:4,
      hours:{[Math.floor(Date.parse("2026-12-24T08:00:00Z")/3600000)]:4}
    }));
    assert.equal(await page.locator("#views-today").textContent(),"≥4","Non attribuire al giorno aperture legacy non datate");
    assert.ok(await page.locator("#views-today").isVisible());
    await page.evaluate(()=>window.testPeriodData("2026-12-25T00:01:00Z",960,{
      meta:{startedAt:Date.parse("2026-12-23T18:00:00Z"),baseline:956},tracked:4,
      hours:{[Math.floor(Date.parse("2026-12-24T08:00:00Z")/3600000)]:4}
    }));
    assert.equal(await page.locator("#views-today").textContent(),"0","Zero solo se misurato");
    assert.ok(await page.locator("#views-today").isVisible(),"Zero realmente misurato resta visibile");
    await page.evaluate(()=>{
      const hours={};
      const day0=Date.parse("2027-01-21T23:00:00Z");
      for(let i=1;i<=14;i++)hours[Math.floor((day0-i*86400000+10*3600000)/3600000)]=i<=7?4:2;
      window.testPeriodData("2027-01-22T11:00:00Z",998,{
        meta:{startedAt:Date.parse("2026-12-23T18:00:00Z"),baseline:956},tracked:42,hours,anchors:[]
      });
    });
    assert.equal(await page.locator("#views-trend").textContent(),"+100%");
    assert.ok(await page.locator("#views-trend").isVisible());
    await page.evaluate(()=>{
      const hours={};
      const day0=Date.parse("2027-01-21T23:00:00Z");
      for(let i=1;i<=14;i++)hours[Math.floor((day0-i*86400000+10*3600000)/3600000)]=i<=7?4:2;
      window.testPeriodData("2027-01-22T11:00:00Z",999,{
        meta:{startedAt:Date.parse("2026-12-23T18:00:00Z"),baseline:956},tracked:42,hours,anchors:[]
      });
    });
    assert.equal(await page.locator("#views-trend").textContent(),"—","Nessun trend approssimato");
    assert.ok(await page.locator("#views-trend").isHidden());
    console.log("OK contatori periodo: cifre esatte e minimi certi, storico incompleto, mezzanotte, consenso, aggiornamento live, 320–1366 px.");
  }finally{await page.close();}
}

async function verificaAnalytics(browser) {
  const site="https://chesifacerignola.it/";
  const html='<html><head><script src="/metrics.js"></script></head><body><a class="csf-hero-kicker">Agenda degli eventi</a><section id="csf-consent" hidden><p>Statistiche</p><button id="csf-consent-yes">Consenti</button><button id="csf-consent-no">Rifiuta</button></section><button id="csf-consent-settings">Preferenze</button></body></html>';
  for(const [choice,excluded,expected] of [["",false,0],["yes",false,1],["no",false,0],["yes",true,0]]){
    const page=await browser.newPage({serviceWorkers:"block"});
    let requests=0;
    try{
      await page.addInitScript(({choice,excluded})=>{
        if(choice)localStorage.setItem("csf_statistiche_consent_v1",choice);
        if(excluded)localStorage.setItem("csf_escludi_visite","1");
      },{choice,excluded});
      await page.route("**/*",route=>route.abort());
      await page.route(site,route=>route.fulfill({contentType:"text/html",body:html}));
      await page.route(site+"metrics.js",route=>route.fulfill({path:"metrics.js"}));
      await page.route("https://www.googletagmanager.com/gtag/js?*",route=>{requests++;return route.fulfill({contentType:"application/javascript",body:"/* tag simulato; nessun invio reale */"});});
      await page.goto(site);
      await page.waitForLoadState("load");
      assert.equal(requests,expected,"GA4 solo dopo consenso sul dominio ufficiale");
      assert.equal(await page.evaluate(()=>window["ga-disable-G-M2QBFBHQXQ"]),expected===0);
      assert.equal(await page.locator("#csf-consent").isVisible(),!choice&&!excluded,"Invito visibile soltanto senza scelta sul dominio pubblico");
      if(!choice&&!excluded){
        await page.locator("#csf-consent-shortcut").click();
        assert.ok(await page.locator("#csf-consent").isVisible());
      }else assert.equal(await page.locator("#csf-consent-shortcut").count(),0);
      if(expected){
        assert.equal(await page.evaluate(()=>window.dataLayer.filter(x=>x[0]==="config"&&x[1]==="G-M2QBFBHQXQ").length),1);
        await page.evaluate(()=>window.dispatchEvent(new Event("online")));
        assert.equal(requests,1);
      }
    }finally{await page.close();}
  }
  // Primo accesso diretto a una pagina SEO: nessun hit prima della scelta,
  // consenso persistente dopo ricarica, rifiuto e revoca rispettati.
  for(const path of ["","eventi/cerignola.html"]){
    for(const choice of ["yes","no"]){
      const page=await browser.newPage({serviceWorkers:"block"});
      let requests=0;
      try{
        await page.route("**/*",route=>route.abort());
        await page.route(site+path,route=>route.fulfill({contentType:"text/html",body:html.replace('<body>','<body><main></main>')}));
        await page.route(site+"metrics.js",route=>route.fulfill({path:"metrics.js"}));
        await page.route("https://www.googletagmanager.com/gtag/js?*",route=>{requests++;return route.fulfill({contentType:"application/javascript",body:"/* tag simulato; nessun invio reale */"});});
        await page.goto(site+path);
        assert.equal(requests,0);
        assert.ok(await page.locator("main #csf-consent").isVisible());
        assert.equal(await page.locator("#csf-consent p").innerText(),"Utilizziamo cookie statistici facoltativi per migliorare il servizio.");
        assert.ok((await page.locator("#csf-consent p").innerText()).length<=125);
        assert.equal(await page.locator("#csf-consent-yes").innerText(),"Accetta");
        assert.equal(await page.locator("#csf-consent-no").innerText(),"Rifiuta tutto");
        const styles=await page.locator("#csf-consent").evaluate(el=>[...el.querySelectorAll("button")].map(b=>{const s=getComputedStyle(b);return [s.backgroundColor,s.color,s.fontWeight,s.minHeight]}));
        assert.deepEqual(styles[0],styles[1],"Le scelte hanno pari evidenza");
        await Promise.all([page.waitForNavigation({waitUntil:"load"}),page.locator("#csf-consent-"+choice).click()]);
        assert.equal(requests,choice==="yes"?1:0);
        assert.equal(await page.evaluate(()=>localStorage.getItem("csf_statistiche_consent_v1")),choice);
        assert.ok(await page.locator("#csf-consent").isHidden());
        if(choice==="yes"){
          await page.locator("#csf-consent-settings").click();
          await Promise.all([page.waitForNavigation({waitUntil:"load"}),page.locator("#csf-consent-no").click()]);
          assert.equal(requests,1);
          assert.equal(await page.evaluate(()=>window["ga-disable-G-M2QBFBHQXQ"]),true);
        }
      }finally{await page.close();}
    }
  }
  // Usa CSS e markup reali della home con il gestore del consenso invariato.
  const home=await readFile("index.html","utf8");
  const stileHome=home.match(/<style>[\s\S]*?<\/style>/)?.[0];
  const pannelloHome=home.match(/<section id="csf-consent"[\s\S]*?<\/section>/)?.[0];
  assert.ok(stileHome&&pannelloHome,"Pannello privacy della home presente");
  const privacyHome='<html><head><meta name="viewport" content="width=device-width, initial-scale=1">'+stileHome+'<script src="/metrics.js"></script></head><body><header class="hero"><a class="csf-hero-kicker">Agenda degli eventi</a></header><main><div class="csf-search-wrap">Ricerca</div><div style="min-height:110vh">Eventi</div></main><footer>'+pannelloHome+'<button id="csf-consent-settings">Privacy e cookie</button></footer><nav class="mobile-dock" style="min-height:56px">Esplora</nav></body></html>';
  for(const viewport of [{width:320,height:568},{width:393,height:852},{width:1280,height:800}]){
    const page=await browser.newPage({viewport,serviceWorkers:"block"});
    try{
      await page.route("**/*",route=>route.abort());
      await page.route(site,route=>route.fulfill({contentType:"text/html",body:privacyHome}));
      await page.route(site+"metrics.js",route=>route.fulfill({path:"metrics.js"}));
      await page.goto(site);
      assert.ok(await page.locator("#csf-consent-shortcut").isHidden(),"Niente preferenze nel titolo");
      const banner=page.locator("#csf-consent");
      assert.ok(await banner.isVisible());
      assert.equal(await banner.locator("h2").innerText(),"Privacy e cookie");
      assert.equal(await banner.evaluate(el=>getComputedStyle(el).position),"fixed");
      const bounds=await banner.boundingBox();
      assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=viewport.width+1&&bounds.y+bounds.height<=viewport.height+1,"Pannello entro lo schermo");
      if(viewport.width<=600){
        const dock=await page.locator(".mobile-dock").boundingBox();
        assert.ok(bounds.y+bounds.height<=dock.y,"Il pannello non copre la navigazione");
      }
      const buttons=await banner.locator("button").evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.color,s.minHeight,s.fontWeight]}));
      assert.deepEqual(buttons[0],buttons[1],"Accetta e Rifiuta con pari evidenza");
      assert.equal(buttons[0][2],"44px");
      await Promise.all([page.waitForNavigation({waitUntil:"load"}),banner.locator("#csf-consent-no").click()]);
      assert.ok(await banner.isHidden(),"Dopo il rifiuto la home resta libera");
      await page.locator("#csf-consent-settings").click();
      assert.ok(await banner.isVisible(),"Preferenze modificabili dal footer");
    }finally{await page.close();}
  }

}

async function verificaCambioAnno(browser){
  const base="http://127.0.0.1:8765/";
  const p=await browser.newPage({viewport:{width:393,height:852},serviceWorkers:"block",timezoneId:"America/New_York"});
  const evento=(titolo,data)=>({titolo,citta:"Cerignola",tipoContenuto:"evento",categoria:"Musica & Concerti",luogo:"Sala prova",
    descrizione:"Concerto in sala",dataInizio:data,dataFine:data,dataTesto:"Ore 13:00",fonteUrl:"https://example.test/"+data});
  const righe=[evento("Veglione di Capodanno","2026-12-31"),evento("Pranzo di Capodanno","2027-01-01"),
    evento("Arriva la Befana","2027-01-06"),evento("Concerto di Epifania","2027-01-05"),
    evento("Concerto senza tema","2027-01-06"),evento("Veglione di Capodanno","2027-12-31")];
  try{
    await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.route("**/eventi/agenda.json*",r=>r.fulfill({json:righe}));
    await p.clock.setFixedTime(new Date("2026-12-31T23:59:00+01:00"));
    await p.goto(base);
    const quick=p.locator("#csf-new-year-shortcut");
    await quick.waitFor({state:"visible"});
    await quick.click();
    assert.equal(await quick.getAttribute("aria-pressed"),"true");
    const cambia=async data=>{
      await p.clock.setFixedTime(new Date(data+"T00:01:00+01:00"));
      await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
      await p.waitForFunction(data=>oggi===data,data);
    };
    await cambia("2027-01-01");
    await quick.waitFor({state:"hidden"});
    assert.equal(await p.locator(".csf-new-year-hub-link:visible, #agenda-new-year:visible, a[data-csf-public-page]:visible").count(),0);
    assert.deepEqual(await p.evaluate(()=>[dataSelezionata,fineDataSelezionata]),["",""]);
    assert.equal(await p.locator("#events-container details").filter({hasText:"Pranzo di Capodanno"}).count(),1);
    const cerca=q=>p.evaluate(q=>tuttiEventiAttivi.filter(e=>corrispondeRicercaAgenda(e,intentoRicercaAgenda(q,["Cerignola"]),oggi)).map(e=>e.titolo).sort(),q);
    assert.deepEqual(await cerca("1° gennaio Cerignola"),["Pranzo di Capodanno"]);
    for(const q of ["Befana","Epifania Cerignola"])assert.deepEqual(await cerca(q),["Arriva la Befana","Concerto di Epifania"]);
    assert.deepEqual(await cerca("6 gennaio epifania"),["Arriva la Befana"]);
    await cambia("2027-01-02");
    assert.ok(await quick.isHidden());
    await cambia("2027-11-01");
    await quick.waitFor({state:"visible"});
    assert.equal(await p.locator("#csf-new-year-year").textContent(),"2028");
    await cambia("2028-11-01");
    await quick.waitFor({state:"hidden"});
    console.log("OK cambio anno italiano, filtri, repliche e ricerca delle feste.");
  }finally{await p.close();}
}

async function verificaLinkEventoNellApp(browser) {
  const base="http://127.0.0.1:8765/",u=require("../event-tools.js"),genera=require("../genera_pagine_eventi.js");
  const ev={tipoContenuto:"evento",titolo:"Gran Galà di Capodanno Test",citta:"Cerignola",luogo:"Locale test",categoria:"Locali & Serate",dataInizio:"2026-12-31",dataFine:"2027-01-01",descrizione:"Cenone di Capodanno",fonteUrl:"https://example.test/evento",inEvidenza:true};
  const page=await browser.newPage({viewport:{width:393,height:852},serviceWorkers:"block",timezoneId:"Europe/Rome"});
  const path="eventi/"+u.id(ev)+".html";
  try{
    await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await page.route(/\/eventi\/agenda\.json(?:\?.*)?$/,route=>route.fulfill({json:[ev]}));
    await page.route(base+path+"?apri=app*",route=>route.fulfill({contentType:"text/html",body:genera([ev],[],"2026-12-10")[path].replaceAll("https://chesifacerignola.it/",base)}));
    await page.clock.setFixedTime(new Date("2026-12-10T18:00:00+01:00"));
    await page.goto(base+path+"?apri=app&utm_source=whatsapp");
    await page.waitForURL(url=>url.pathname==="/"&&url.hash.startsWith("#evento="));
    const card=page.locator("#events-container details").filter({has:page.getByRole("heading",{name:ev.titolo,exact:true})});
    await card.waitFor();
    assert.ok(await card.evaluate(d=>d.open),"Il link condiviso apre la scheda interattiva");
    assert.ok(await card.evaluate(d=>d.classList.contains("is-featured")));
    assert.equal(await page.locator("#csf-new-year-shortcut").getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#csf-events-title").textContent(),"Capodanno");
    assert.equal(new URL(page.url()).searchParams.get("utm_source"),"whatsapp");
    console.log("OK link pubblico con anteprima: apre la scheda nell’app, filtro Capodanno e tracciamento.");
  }finally{await page.close();}
}

async function verificaModerazionePagina(browser) {
  const genera = require("../genera_pagine_eventi.js");
  const moderazione = require("../event-moderation.js");
  const evento = {titolo:"Concerto di prova",luogo:"Sala Test",citta:"Cerignola",dataInizio:"2032-01-03",
    dataFine:"2032-01-03",categoria:"Musica & Concerti",fonteUrl:"https://example.test/evento",inEvidenza:true};
  const sito = "https://chesifacerignola.it/";
  const pagina = sito + "eventi/cerignola-2032-01-03-concerto-di-prova.html";
  const html = genera([evento], [], "2032-01-02")[pagina.slice(sito.length)];
  const registro = await moderazione.proietta(moderazione.elenco({[moderazione.chiave(evento)]:moderazione.record(evento,"nascosto")}),[evento]);
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
  try {
    let risposta = registro;
    await page.route("**/*",route=>route.abort());
    await page.route(pagina,route=>route.fulfill({contentType:"text/html",body:html}));
    await page.route(sito+"event-moderation.js?v=1",route=>route.fulfill({path:"event-moderation.js"}));
    await page.route("**/visibilitaEventi.json",route=>risposta===undefined
      ?route.abort():route.fulfill({json:risposta,headers:{"access-control-allow-origin":sito.slice(0,-1)}}));
    const avviso=page.locator("#csf-evento-rimosso");
    const scheda=page.locator("#csf-event-page");
    await page.goto(pagina);
    await avviso.waitFor({state:"visible"});
    assert.ok(await scheda.isHidden(),"Un link diretto recupera la rimozione appena pubblicata");
    risposta=undefined;
    await page.setViewportSize({width:1280,height:900});
    await page.reload();
    await avviso.waitFor({state:"visible"});
    assert.ok(await scheda.isHidden(),"La decisione sincronizzata vale anche senza risposta dalla rete");
    risposta={versione:1};
    await page.reload();
    await scheda.waitFor({state:"visible"});
    assert.ok(await avviso.isHidden(),"La rimozione della decisione ripristina la scheda");
  } finally { await page.close(); }
}

async function verificaAnteprimeLocandine(browser) {
  const base = "http://127.0.0.1:8765/";
  const remote = "https://poster.example.test/locandina.jpg";
  const broken = "https://poster.example.test/assente.jpg";
  const page = await browser.newPage({viewport:{width:393,height:852},serviceWorkers:"block",timezoneId:"Europe/Rome"});
  const fixture = (n, locandinaUrl = "") => ({titolo:`Evento anteprima ${String(n).padStart(2,"0")}`,
    citta:"Cerignola",categoria:"Locali & Serate",luogo:`Locale ${n}`,dataInizio:"2032-01-03",dataFine:"2032-01-03",
    dataTesto:"Ore 21:00",descrizione:"Contenuto di prova isolato",locandinaUrl});
  const items = [fixture(1,remote),fixture(2,broken),fixture(3),{...fixture(4,remote),locandineExtra:[{url:"https://chesifacerignola.it/locandine/csf-gallery-test-02.jpg",label:"Percorso di prova"},{url:"https://chesifacerignola.it/locandine/csf-gallery-test-03.jpg",label:"Medaglia di prova"}]},...Array.from({length:26},(_,i)=>fixture(i+5)),
    fixture(31,remote.replace("locandina", "lontana"))];
  const requests = [];
  let releaseRemote;
  const pendingRemote = new Promise(resolve=>{releaseRemote=resolve;});
  try {
    await page.route("**/*", route=>route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.route(/\/eventi\/agenda\.json(?:\?.*)?$/, route=>route.fulfill({json:items}));
    await page.route("**/locandine/csf-gallery-test-*.jpg",route=>route.fulfill({path:"locandine/baraonda-immacolata-2026-12-08.jpg",contentType:"image/jpeg"}));
    await page.route("https://poster.example.test/**", async route=>{
      const url = route.request().url();
      requests.push({url,referer:route.request().headers().referer});
      if(url===remote)await pendingRemote;
      return url===broken ? route.fulfill({status:404}) : route.fulfill({path:"locandine/baraonda-immacolata-2026-12-08.jpg",contentType:"image/jpeg"});
    });
    await page.clock.setFixedTime(new Date("2032-01-02T18:00:00+01:00"));
    await page.goto(base,{waitUntil:"domcontentloaded"});
    const card = n => page.locator("#events-container details").filter({has:page.getByRole("heading",{name:`Evento anteprima ${String(n).padStart(2,"0")}`,exact:true})});
    const poster = card(1).locator("summary img.event-poster");
    await card(1).locator("summary").scrollIntoViewIfNeeded();
    await card(1).locator("summary img[src]").waitFor({state:"attached"});
    assert.ok(await card(1).locator(".csf-poster-stage").isHidden(),"Nessun riquadro mentre la rete è in attesa");
    assert.ok(await card(1).locator(".csf-event-cover").isVisible(),"Cover durante il caricamento");
    releaseRemote();
    await poster.waitFor({state:"visible"});
    assert.ok(await card(1).locator(".csf-event-cover").isHidden(),"Locandina reale sostituisce la cover");
    await card(1).locator("summary img[src]").evaluate(img=>img.decode());
    assert.equal(await card(1).evaluate(d=>d.open),false,"Anteprima visibile su una scheda ordinaria chiusa");
    assert.equal(await card(1).locator("img.event-poster").count(),1);
    assert.ok(await card(1).evaluate(d=>{
      const img=d.querySelector("summary img.event-poster").getBoundingClientRect();
      const title=d.querySelector("h3").getBoundingClientRect();
      return img.width>0 && img.right<=title.left+1 && d.scrollWidth<=d.clientWidth+1;
    }),"La locandina non copre il titolo e non allarga la scheda");
    assert.ok(await poster.evaluate(img=>img.naturalWidth>0&&img.loading==="eager"));
    assert.equal(await card(31).locator("img").getAttribute("src"),null,"Locandina lontana senza richieste prima dello scroll");
    await card(2).locator("summary").scrollIntoViewIfNeeded();
    await card(2).locator("summary img[src]").waitFor({state:"attached"});
    await card(2).locator("img.event-poster").evaluate(img=>img.decode().catch(()=>{}));
    assert.ok(await card(2).locator(".csf-poster-stage").isHidden(),"Errore immagine: nessun riquadro");
    assert.equal(await card(3).locator(".csf-poster-stage").count(),0,"Nessuna locandina fittizia");
    for(const n of [2,3]){
      const fallback=card(n).locator(".csf-event-cover");
      assert.ok(await fallback.isVisible(),"Cover sempre presente su assenza/errore locandina");
      assert.match(await fallback.getAttribute("aria-label"),/Copertina grafica generata/);
      assert.equal(await fallback.locator(".csf-cover-symbol svg").count(),1,"Pittogramma grafico senza immagine fittizia");
      assert.match(await fallback.getAttribute("data-variant"),/^[012]$/);
      assert.equal(await card(n).locator(".csf-card-share").count(),1);
      assert.ok(await card(n).locator(".csf-card-cost").isVisible());
    }
    const gallery=card(4);
    await gallery.locator("summary").scrollIntoViewIfNeeded();
    await gallery.locator(".csf-gallery-controls").waitFor({state:"visible"});
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container .csf-gallery-controls span")).some(el=>el.textContent==="1 / 3"));
    assert.equal(await gallery.evaluate(d=>d.open),false,"La galleria è fruibile senza aprire i dettagli");
    assert.equal(await gallery.locator(".csf-gallery-slide:not([hidden])").count(),3);
    await page.setViewportSize({width:320,height:780});
    assert.ok(await gallery.locator(".csf-gallery-controls").evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Controlli del carosello senza overflow a 320 px");
    assert.equal(await gallery.locator(".csf-gallery-controls span").evaluate(el=>getComputedStyle(el).whiteSpace),"nowrap");
    await gallery.getByRole("button",{name:"Locandina successiva"}).click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container .csf-gallery-controls span")).some(el=>el.textContent==="2 / 3"));
    assert.equal(await gallery.evaluate(d=>d.open),false,"La freccia non apre i dettagli");
    await gallery.locator(".csf-gallery-track").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container .csf-gallery-controls span")).some(el=>el.textContent==="3 / 3"));
    assert.equal(await gallery.evaluate(d=>d.open),false);
    await gallery.locator("summary h3").click();
    assert.equal(await gallery.evaluate(d=>d.open),true);
    await gallery.locator("summary h3").click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container .csf-gallery-controls span")).some(el=>el.textContent==="1 / 3"));
    assert.equal(await gallery.evaluate(d=>d.open),false,"Alla chiusura torna la locandina principale");
    await page.setViewportSize({width:1280,height:900});
    const last=card(31).locator("summary img");
    await card(31).locator("summary").scrollIntoViewIfNeeded();
    await last.waitFor({state:"visible"});
    await card(31).locator("summary img[src]").evaluate(img=>img.decode());
    assert.equal(await card(31).evaluate(d=>d.open),false);
    assert.ok(requests.some(entry=>entry.url===remote));
    assert.ok(requests.every(entry=>!entry.referer),"Nessun referrer alle fonti esterne");
    await page.setViewportSize({width:393,height:852});
    await page.evaluate(([base,conGalleria])=>{
      eventiDaFirebase=[{...base,descrizione:"Testo da non importare",inEvidenza:true,
        locandineExtra:[...conGalleria.locandineExtra,...["04","05"].map(n=>({label:"Foto "+n,url:"https://chesifacerignola.it/locandine/csf-gallery-test-"+n+".jpg"})),null,{url:"https://example.test/esterna.jpg"}]},
        {...base,titolo:"Non pubblicato",locandineExtra:conGalleria.locandineExtra},
        {...conGalleria,locandineExtra:conGalleria.locandineExtra.slice(0,1)}];
      aggiornaListaCompleta();
    },[items[0],items[3]]);
    await card(1).locator("summary").scrollIntoViewIfNeeded();
    await card(1).getByText("1 / 5",{exact:true}).waitFor({state:"visible"});
    assert.equal(await card(1).evaluate(d=>d.open),false);
    assert.equal(await card(1).locator("summary img").count(),5);
    for(let i=2;i<=5;i++){
      await card(1).getByRole("button",{name:"Locandina successiva"}).click();
      await card(1).getByText(i+" / 5",{exact:true}).waitFor({state:"visible"});
      await page.waitForFunction(n=>[...document.querySelectorAll(".csf-gallery-track")].some(el=>
        el.children.length===5&&el.clientWidth>0&&Math.abs(el.scrollLeft-n*el.clientWidth)<=1),i-1,{timeout:5000});
      assert.equal(await card(1).evaluate(d=>d.open),false);
    }
    assert.equal(await card(4).locator("summary img").count(),3,"Mantiene la galleria già pubblicata");
    assert.equal(await page.locator("#events-container").getByText("Non pubblicato",{exact:true}).count(),0);
    assert.ok(!(await card(1).textContent()).includes("Testo da non importare"));
    console.log("OK locandine chiuse: eventi ordinari, mobile, desktop, caricamento allo scroll e recupero immagine non disponibile.");
  } finally { await page.close(); }
}

async function verificaPianoESeguiti(browser, errors) {
  const origine="http://127.0.0.1:8765/";
  const oggi="2032-01-02", sabato="2032-01-03";
  const evento=(titolo,luogo,dataTesto)=>({
    titolo,luogo,dataTesto,citta:"Cerignola",categoria:"Locali & Serate",dataInizio:sabato,dataFine:sabato
  });
  const programma=[
    evento("Apericena test","Locale Alfa","Ore 18:30–20:00"),
    evento("Cena spettacolo test","Locale Beta","Ore 21:00–22:00"),
    evento("DJ set test","Locale Beta","Ore 23:00–23:59"),
    {...evento("Karaoke test","Locale Gamma","Ore 22:00"),dataInizio:"2032-01-06",dataFine:"2032-01-06"}
  ];
  const page=await browser.newPage({viewport:{width:393,height:852},serviceWorkers:"block"});
  try {
    page.on("pageerror", e=>errors.push(e.message));
    await page.route("**/*",route=>route.request().url().startsWith(origine)?route.continue():route.abort());
    await page.route(origine+"eventi/agenda.json",route=>route.fulfill({json:programma}));
    const {id}=require("../event-tools.js");
    let rilevataIl=oggi+"T17:00:00+01:00";
    await page.route(origine+"eventi/tendenze.json",route=>route.fulfill({
      json:{rilevataIl,ids:[id(programma[2])]}
    }));
    await page.clock.setFixedTime(new Date(oggi+"T18:00:00+01:00"));
    await page.goto(origine);
    const consigli=page.locator("#csf-consigli-personali");
    assert.ok(await consigli.isHidden());
    const tendenze=page.locator("#csf-tendenze");
    await tendenze.getByRole("button",{name:"DJ set test · Cerignola"}).click();
    assert.ok(await page.locator("#events-container details",{hasText:"DJ set test"}).evaluate(el=>el.open));
    rilevataIl="2031-12-29T05:00:00Z";
    const risposta=page.waitForResponse(origine+"eventi/tendenze.json");
    await page.reload();
    await risposta;
    assert.ok(await tendenze.isHidden(),"Una rilevazione scaduta non viene mostrata");
    await page.locator("#dock-weekend").click();
    const piano=page.locator("#csf-weekend-plan");
    await piano.waitFor();
    assert.deepEqual(await piano.locator("li strong").allTextContents(),
      ["Aperitivo · Apericena test","Cena · Cena spettacolo test","DJ set · DJ set test"]);
    await piano.getByRole("button",{name:"Salva le tappe"}).click();
    assert.ok(await piano.getByRole("button",{name:"Tappe già nei Salvati"}).isDisabled());
    await page.locator("#dock-saved").click();
    await piano.getByRole("heading",{name:"Il tuo programma salvato"}).waitFor();
    assert.equal(await piano.locator("li").count(),3);
    await page.locator("#csf-attiva-consigli").check();
    const scheda=page.locator("#events-container details",{hasText:"Cena spettacolo test"});
    await scheda.locator("summary").click();
    await scheda.getByRole("button",{name:"Segui Locale Beta",exact:true}).click();
    assert.ok(await page.getByRole("button",{name:"Smetti di seguire Locale Beta",exact:true}).isVisible());
    await page.reload();
    await consigli.waitFor();
    assert.match(await consigli.innerText(),/Karaoke test/);
    assert.match(await consigli.locator("small").first().innerText(),/Dai tuoi salvati/);
    assert.ok(await consigli.locator("button").count()<=2);
    await page.locator("#dock-saved").click();
    await page.locator("#csf-attiva-consigli").uncheck();
    await page.getByRole("button",{name:"Smetti di seguire Locale Beta",exact:true}).click();
    assert.equal(await page.locator("#csf-seguiti li").count(),0);
    await page.locator("#dock-home").click();
    assert.ok(await consigli.isHidden());
    console.log("OK programma Weekend e preferenze: tappe compatibili, salvataggi, seguiti e consenso persistenti.");
  } finally { await page.close(); }
}

async function verificaAgendaPubblica(browser){
  const genera=require("../genera_pagine_eventi.js"), tools=require("../event-tools.js");
  const sito="https://chesifacerignola.it/";
  const esempio={titolo:"Concerto in piazza",citta:"Cerignola",luogo:"Piazza di prova",categoria:"Musica & Concerti",
    dataInizio:"2026-12-12",dataFine:"2026-12-12",dataTesto:"Ore 21:00",fonteUrl:"https://example.test/concerto"};
  const files=genera([esempio],[],"2026-12-12");
  const conPoster={...esempio,titolo:"Concerto con locandina",locandinaUrl:"https://chesifacerignola.it/locandine/baraonda-immacolata-2026-12-08.jpg",costo:"Ingresso libero"};
  const posterPath="eventi/"+tools.id(conPoster)+".html";
  files[posterPath]=genera([conPoster],[],"2026-12-12")[posterPath];
  const page=await browser.newPage({serviceWorkers:"block"});
  try{
    await page.route("**/*",route=>{
      const url=new URL(route.request().url()),path=url.pathname.slice(1);
      if(url.origin+"/"!==sito)return route.abort();
      if(["event-page.js","agenda-ui.js","agenda.css","404.html","locandine/baraonda-immacolata-2026-12-08.jpg"].includes(path))return route.fulfill({path});
      if(files[path])return route.fulfill({contentType:"text/html",body:files[path]});
      return route.abort();
    });
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:820});
      await page.goto(sito+"eventi/index.html");
      await page.evaluate(dark=>localStorage.setItem("csf_theme_v1",dark?"dark":"light"),width===390);
      await page.reload();
      assert.equal(await page.locator("html").getAttribute("data-csf-theme"),width===390?"dark":"light");
      const save=page.locator(".cards [data-save]");
      await save.click({timeout:3000});
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("csf_eventi_preferiti_v1"))),[tools.key(esempio)]);
      await page.locator(".csf-list-more > summary").click();
      assert.ok(await page.locator("[data-share]").isVisible(),"Condivisione raggiungibile nelle azioni secondarie");
      assert.equal(await page.locator(".csf-tile-brand").first().textContent(),"CSF · AGENDA");
      if(width===1280)assert.equal(await page.locator(".cards:visible").first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),2);
      assert.equal(await page.locator('[name="ordine"] option[value=""]').textContent(),"Per sezione");
      assert.ok(await page.locator("header .csf-static-brand #csf-views-wait").isVisible(),"Contatore in testata anche senza connessione");
      assert.equal(await page.locator(".cards>li>a>.csf-list-meta").count(),await page.locator(".cards>li .csf-list-meta").count(),"Metadati nella composizione della card");
      if(width===1280){
        const layout=await page.locator(".cards>li").first().evaluate(li=>{const art=li.querySelector(".art").getBoundingClientRect(),meta=li.querySelector(".csf-list-meta").getBoundingClientRect();return {w:art.width,artRight:art.right,metaLeft:meta.left,artBottom:art.bottom,metaTop:meta.top};});
        assert.ok(layout.w>=112&&layout.artRight<=layout.metaLeft+1&&layout.metaTop<layout.artBottom,"Locandina e dati affiancati desktop");
      }
      for(const path of ["eventi/index.html","eventi/cerignola.html","eventi/weekend.html","eventi/calendari.html","404.html","eventi/"+tools.id(esempio)+".html"]){
        await page.goto(sito+path);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+" a "+width);
        assert.ok(await page.locator(".actions :is(button,a):visible").evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44)));
        if(path==="eventi/cerignola.html"){
          assert.ok(await page.locator('[name="citta"]').isHidden()&&await page.locator('[name="zona"]').isHidden());
          assert.ok(await page.locator('[name="categoria"]').isVisible()&&await page.locator('[name="ordine"]').isVisible());
        }
        if(path==="404.html")assert.equal(await page.locator("form").getAttribute("action"),"/");
        if(path==="eventi/weekend.html")assert.equal(await page.locator("html").getAttribute("data-csf-signature"),"weekend");
        if(path==="eventi/calendari.html"){
          assert.equal(await page.locator("html").getAttribute("data-csf-signature"),"calendar");
          assert.equal(await page.locator(".csf-calendar-card").count(),3);
          assert.equal(await page.locator(".csf-calendar-actions [data-csf-calendar]").count(),6);
          assert.ok(await page.locator(".csf-calendar-coverage").isVisible(),"Istruzioni e copertura ancora visibili");
          assert.ok(await page.locator(".csf-calendar-actions :is(a,button):visible").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
        }
      }
      const single=page.locator("article [data-save]");
      assert.equal(await single.getAttribute("aria-pressed"),"true");
      assert.ok(await page.locator("#csf-event-page .csf-signature-cover").isVisible(),"Cover statica senza locandina");
      assert.match(await page.locator(".csf-signature-cover").getAttribute("aria-label"),/Copertina grafica generata/);
      assert.match(await page.locator(".csf-signature-date").innerText(),/12 dicembre 2026/);
      assert.match(await page.locator(".csf-signature-time").innerText(),/21:00/);
      await single.click();
      assert.equal(await single.getAttribute("aria-pressed"),"false","Rimozione preferito al primo clic anche mentre si avvia la musica");
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("csf_eventi_preferiti_v1"))),[]);
      await page.goto(sito+posterPath);
      await page.locator("#csf-event-page > img").scrollIntoViewIfNeeded();
      await page.locator("#csf-event-page > img").evaluate(img=>img.decode());
      assert.ok(await page.locator(".csf-signature-cover").isHidden(),"Locandina reale prioritaria");
      assert.match(await page.locator(".csf-signature-access").innerText(),/Gratis/,"Ingresso libero presentato come Gratis");
      await page.route("**/locandine/baraonda-immacolata-2026-12-08.jpg",route=>route.fulfill({status:404}));
      await page.reload();
      await page.locator(".csf-signature-cover").waitFor({state:"visible"});
      assert.ok(await page.locator("#csf-event-page > img").isHidden(),"Recupero locandina non disponibile");
      await page.unroute("**/locandine/baraonda-immacolata-2026-12-08.jpg");
    }
    console.log("OK agenda, weekend, calendari, 404 e scheda a 320/390/1280 px, temi e preferiti.");
  }finally{await page.close();}
}

async function verificaFiltriListeStatiche(browser){
  const genera=require("../genera_pagine_eventi.js"),tools=require("../event-tools.js"),sito="https://chesifacerignola.it/";
  const oggi="2026-12-12";
  const ev={titolo:"Concerto gratuito sabato",citta:"Cerignola",luogo:"Sala prova",categoria:"Musica & Concerti",dataInizio:oggi,dataFine:oggi,dataTesto:"Ore 21:00",costo:"Ingresso libero",fonteUrl:"https://example.test/a"};
  const dom={...ev,titolo:"Concerto gratuito domenica",citta:"Trani",dataInizio:"2026-12-13",dataFine:"2026-12-13",fonteUrl:"https://example.test/b"};
  const paid={...ev,titolo:"Concerto a pagamento sabato",costo:"20 €",fonteUrl:"https://example.test/c"};
  const cenone={...ev,titolo:"Cenone di San Silvestro",costo:"85 €",dataInizio:"2026-12-31",dataFine:"2026-12-31",fonteUrl:"https://example.test/d"};
  const veglione={...cenone,titolo:"Veglione di Capodanno",citta:"Trani",costo:"120 €",fonteUrl:"https://example.test/e"};
  const unknown={...cenone,titolo:"Pranzo di Capodanno",dataInizio:"2027-01-01",dataFine:"2027-01-01",costo:"",fonteUrl:"https://example.test/f"};
  const pages=genera([ev,dom,paid,cenone,veglione,unknown],[],oggi);
  const page=await browser.newPage({serviceWorkers:"block",acceptDownloads:true,viewport:{width:393,height:852}});
  try{
    await page.clock.setFixedTime(new Date("2026-12-12T12:00:00+01:00"));
    await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.__copiedCalendar=text;}},configurable:true}));
    await page.route("**/*",route=>{
      const url=new URL(route.request().url()),path=url.pathname.slice(1);
      if(url.origin+"/"!==sito)return route.abort();
      if(["event-page.js","agenda-ui.js","agenda.css"].includes(path))return route.fulfill({path});
      if(pages[path])return route.fulfill({contentType:"text/html",body:pages[path]});
      return route.abort();
    });
    const cards=()=>page.locator("main > .cards:visible > li > a > strong").allTextContents();
    await page.route(sito+"agenda.html",route=>route.fulfill({path:"agenda.html"}));
    await page.route(sito+"weekend.html",route=>route.fulfill({path:"weekend.html"}));
    await page.route(sito+"capodanno/",route=>route.fulfill({path:"capodanno/index.html",contentType:"text/html"}));
    await page.route(sito+"eventi/",route=>route.fulfill({body:pages["eventi/index.html"],contentType:"text/html"}));
    for(const [from,to] of [["agenda.html","eventi/"],["weekend.html","eventi/weekend.html"],["capodanno/","eventi/hub-capodanno.html"]]){
      await page.goto(sito+from,{waitUntil:"commit"});
      await page.waitForURL(sito+to,{timeout:5000});
      assert.ok(await page.locator("footer a[href$='hub-capodanno.html']").isVisible());
    }
    await page.goto(sito+"eventi/hub-capodanno.html");
    assert.ok(await page.locator("[data-csf-countdown]").isVisible());
    assert.match(await page.locator("[data-csf-filter-status]").textContent(),/3 eventi/);
    assert.match(await page.locator("[data-csf-countdown]").innerText(),/18 giorni, 12 ore e 0 min al 31 dicembre/);
    await page.locator('[name="ordine"]').selectOption("price");
    assert.deepEqual(await cards(),[cenone.titolo,veglione.titolo,unknown.titolo],"Prezzi crescenti, sconosciuto in fondo");
    await page.locator('[name="tipo"]').selectOption("veglione");
    await page.locator('[name="citta"]').selectOption("Trani");
    assert.deepEqual(await cards(),[veglione.titolo]);
    assert.match(await page.locator("[data-csf-filter-status]").textContent(),/1 risultato filtrato su 3/);
    await page.locator('[data-csf-list-filters] button[type="reset"]').click();
    assert.equal((await cards()).length,3);
    await page.goto(sito+"eventi/weekend.html");
    await page.locator('[name="giorno"]').selectOption(oggi);
    await page.locator('[name="gratis"]').check();
    assert.deepEqual(await cards(),[ev.titolo]);
    await page.locator('[name="citta"]').selectOption("Trani");
    assert.equal((await cards()).length,0);
    assert.match(await page.locator("[data-csf-filter-status]").textContent(),/0 risultati/);
    await page.locator('[data-csf-list-filters] button[type="reset"]').click();
    assert.equal((await cards()).length,3);
    await page.goto(sito+"eventi/index.html");
    assert.equal(await page.locator("main > h2").first().innerText(),"Oggi a Cerignola");
    await page.locator('[name="zona"]').selectOption("locale");
    await page.locator('[name="citta"]').selectOption("Trani");
    assert.match(await page.locator("[data-csf-filter-status]").textContent(),/Zona e città sono incompatibili/);
    assert.equal(await page.locator('[name="zona"]').inputValue(),"locale");
    assert.equal(await page.locator('[name="citta"]').inputValue(),"Trani");
    await page.locator('[name="citta"]').selectOption("");
    await page.locator('[name="categoria"]').selectOption("Musica & Concerti");
    await page.locator('[name="gratis"]').check();
    assert.deepEqual(await cards(),[ev.titolo]);
    await page.locator('[data-csf-list-filters] button[type="reset"]').click();
    await page.locator('[name="ordine"]').selectOption("distance");
    assert.deepEqual(await page.locator("main > .cards:visible > li [data-csf-card]").evaluateAll(nodes=>nodes.map(n=>n.dataset.city)),["Cerignola","Cerignola","Cerignola","Cerignola","Trani","Trani"]);
    await page.goto(sito+"eventi/calendari.html");
    await page.locator("[data-csf-copy-calendar]").first().click();
    assert.ok((await page.evaluate(()=>window.__copiedCalendar)).endsWith(".ics"));
    assert.ok(await page.getByText("Indirizzo copiato.",{exact:true}).isVisible());
    await page.goto(sito+"eventi/"+tools.id(ev)+".html");
    assert.match(await page.locator("[data-csf-event-time]").textContent(),/Oggi alle 21:00/);
    const follow=page.locator("[data-csf-follow-key]");
    await follow.click();
    assert.equal(await follow.getAttribute("aria-pressed"),"true");
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("csf_seguiti_v1"))[0].nome),ev.luogo);
    await follow.click();
    assert.equal(await follow.getAttribute("aria-pressed"),"false");
    const dl=page.waitForEvent("download");
    await page.locator("[data-csf-event-ics]").click();
    const download=await dl;
    const ics=await readFile(await download.path(),"utf8");
    assert.match(ics,/DTSTAMP:20261212T110000Z/);
    assert.match(ics,/DTSTART:20261212T200000Z/);
    assert.match(ics,/END:VEVENT/);
    const liberi=["Ingresso gratuito al villaggio","Ingresso gratuito fino a esaurimento posti","Ingresso libero · consumazioni con ticket"];
    const riservati=["Ingresso riservato ai soci","Ingresso solo su invito","Biglietto in prevendita","Pacchetto con pernottamento, tariffa da confermare"];
    const costi=[...liberi,...riservati,"Gratis per i bambini","Prenotazione gratuita","Ingresso libero con consumazione obbligatoria","15 €",""];
    const esempi=costi.map((costo,i)=>({...ev,titolo:"Serata di prova "+i,luogo:"Sala "+i,fonteUrl:sito+"fonte-"+i,costo}));
    const elenco=genera(esempi,[],oggi)["eventi/index.html"];
    await page.route(sito+"eventi/index.html",r=>r.fulfill({contentType:"text/html",body:elenco}));
    await page.goto(sito+"eventi/index.html");
    const prezziVisibili=()=>page.locator("main > .cards:visible > li:visible .csf-list-cost").allTextContents();
    const prima=await prezziVisibili();
    assert.equal(prima.length,costi.length);
    for(const testo of riservati)assert.ok(prima.includes(testo));
    await page.locator('[name="gratis"]').check();
    assert.deepEqual((await prezziVisibili()).sort(),[...liberi].sort(),"Il filtro conserva i limiti sull’ingresso e non confonde extra o agevolazioni con l’accesso gratuito");
    const tour=["Foggia","Bisceglie","Trani","Cerignola"].map((citta,i)=>({...ev,titolo:"Serata quiz Il Cervellone – Locale "+citta,citta,luogo:"Locale "+citta,dataInizio:i<2?oggi:"2026-12-13",dataFine:i<2?oggi:"2026-12-13",fonteUrl:"https://www.ilcervellone.it/dove-si-gioca/?pg=1&eventid="+i}));
    const tourPages=genera(tour,[],oggi);
    await page.route(sito+"eventi/index.html",r=>r.fulfill({contentType:"text/html",body:tourPages["eventi/index.html"]}));
    await page.goto(sito+"eventi/index.html");
    assert.equal(await page.locator('main > ul.cards > li:visible [data-csf-card][data-start="'+oggi+'"]').count(),2,"Oggi non raggruppa due locali differenti");
    await page.route(sito+"eventi/weekend.html",r=>r.fulfill({contentType:"text/html",body:tourPages["eventi/weekend.html"]}));
    await page.goto(sito+"eventi/weekend.html");
    await page.locator('[name="giorno"]').selectOption("2026-12-13");
    assert.equal((await cards()).length,2,"Giorno selezionato: due tappe su due schede");
    console.log("OK filtri statici Capodanno/Weekend, prezzo, countdown, copia, seguito e ICS singolo.");
  }finally{await page.close();}
}

async function verificaScadenzaListeStatiche(browser){
  const genera=require("../genera_pagine_eventi.js"),sito="https://chesifacerignola.it/";
  const campione=[
    {titolo:"Notte con fine documentata",luogo:"Sala A",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Ore 21:00–04:00"},
    {titolo:"Cenone di ieri con fine ignota",luogo:"Sala B",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Gio 31 Dic 2026 · Orario da confermare"},
    {titolo:"Menù giorno da confermare",luogo:"Sala C",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic 2026 oppure 1 Gen 2027 · Giorno e orario da confermare"},
    {titolo:"Pranzo di Capodanno",luogo:"Sala D",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 13:00"},
    {titolo:"Veglione con repliche",luogo:"Sala E",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Ogni sera dalle 21:00 alle 03:00"},
    {titolo:"Concerto del primo gennaio",luogo:"Sala F",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 20:30"}
  ].map((e,i)=>({...e,citta:"Cerignola",categoria:"Locali & Serate",tipoContenuto:"evento",fonteUrl:"https://example.test/ora/"+i}));
  let pages=genera(campione,[],"2027-01-01",[],[],[],null,"2027-01-01T03:59:00+01:00");
  const p=await browser.newPage({serviceWorkers:"block",viewport:{width:393,height:852},timezoneId:"America/Los_Angeles"});
  try{
    await p.route("**/*",route=>{
      const url=new URL(route.request().url()),path=url.pathname.slice(1);
      if(url.origin+"/"!==sito)return route.abort();
      if(["event-page.js","agenda-ui.js","agenda.css"].includes(path))return route.fulfill({path});
      if(pages[path])return route.fulfill({contentType:"text/html",body:pages[path]});
      return route.abort();
    });
    const cards=()=>p.locator("main > .cards:visible > li:visible > a > strong").allTextContents();
    const setOra=ora=>p.clock.setFixedTime(new Date("2027-01-01T"+ora+":00+01:00"));
    const resume=()=>p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
    await setOra("03:59");
    await p.goto(sito+"eventi/weekend.html");
    assert.ok((await cards()).includes(campione[0].titolo));
    assert.ok((await cards()).includes(campione[1].titolo));
    assert.ok(!(await cards()).includes(campione[2].titolo));
    await p.locator('[name="giorno"]').selectOption("2027-01-01");
    await setOra("04:00");await resume();
    assert.ok(!(await cards()).includes(campione[0].titolo));
    assert.ok((await cards()).includes(campione[1].titolo));
    assert.ok(await p.locator("#csf-share-weekend").isDisabled());
    await setOra("05:59");await resume();assert.ok((await cards()).includes(campione[1].titolo));
    await setOra("06:00");await resume();assert.ok(!(await cards()).includes(campione[1].titolo));
    await p.locator('[data-csf-list-filters] button[type="reset"]').click();
    assert.deepEqual((await cards()).sort(),campione.slice(3).map(e=>e.titolo).sort());
    assert.match(await p.locator("[data-csf-current-count]").innerText(),/3 eventi/);
    // La pagina rimasta aperta non riporta gli scaduti col cambio dei filtri.
    await p.locator('[name="ordine"]').selectOption("time");
    assert.deepEqual((await cards()).sort(),campione.slice(3).map(e=>e.titolo).sort());
    // Dopo la rigenerazione lo storico resta consultabile, ma non nei filtri.
    pages=genera(campione,[],"2027-01-01",[],[],[],null,"2027-01-01T11:19:00+01:00");
    await setOra("11:19");
    await p.goto(sito+"eventi/index.html");
    for(const ev of campione.slice(0,3))assert.ok((await cards()).includes(ev.titolo));
    await p.locator('[name="citta"]').selectOption("Cerignola");
    assert.deepEqual((await cards()).sort(),campione.slice(3).map(e=>e.titolo).sort());
    await p.locator('[data-csf-list-filters] button[type="reset"]').click();
    for(const ev of campione.slice(0,3))assert.ok((await cards()).includes(ev.titolo));
    assert.equal(await p.locator("main > h2").filter({hasText:"Date da confermare o appuntamenti previsti in precedenza"}).count(),1);
    console.log("OK liste statiche: orario Roma, 04/06, pagina aperta, filtri, archivio e condivisione.");
  }finally{await p.close();}
}

async function verificaScadenzaNotturni(browser){
  const base="http://127.0.0.1:8765/", rows=[
    {titolo:"Gran Gala Notturno Ignoto",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Gio 31 Dic 2026 · Cenone e DJ set · Orario da confermare",inEvidenza:true},
    {titolo:"Veglione con fine documentata",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"Ore 21:00–04:00"},
    {titolo:"Cenone o pranzo giornata incerta",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic 2026 oppure 1 Gen 2027 · Giorno e orario da confermare"},
    {titolo:"Veglione con repliche",dataInizio:"2026-12-31",dataFine:"2027-01-01",dataTesto:"31 Dic 2026 · ogni sera dalle 21:00 alle 03:00"},
    {titolo:"Pranzo di Capodanno 2027",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 13:00"},
    {titolo:"Concerto Mario 2027",dataInizio:"2027-01-01",dataFine:"2027-01-01",dataTesto:"Ore 20:30"},
    {titolo:"Circo con più repliche",dataInizio:"2027-01-01",dataFine:"2027-01-04",dataTesto:"ogni giorno alle 17:00 e 19:30"}
  ].map(e=>({...e,tipoContenuto:"evento",citta:"Cerignola",luogo:"Sala test",categoria:"Locali & Serate",fonteUrl:"https://example.test/evento"}));
  for(const viewport of [{width:393,height:852},{width:1366,height:900}]){
    const p=await browser.newPage({viewport,timezoneId:"America/Los_Angeles",serviceWorkers:"block"});
    try{
      await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      let richiesteAgenda=0;
      await p.route(base+"eventi/agenda.json*",r=>{richiesteAgenda++;return r.fulfill({json:rows});});
      const card=t=>p.locator("#events-container details").filter({hasText:t});
      const tick=time=>p.clock.setFixedTime(new Date(time));
      await tick("2027-01-01T03:59:00+01:00");
      await p.goto(base);
      await card(rows[0].titolo).waitFor();
      assert.equal(await card(rows[1].titolo).locator(".badge-today").textContent(),"IN CORSO");
      assert.match(await card(rows[0].titolo).locator(".badge-notturno").textContent(),/INIZIATO IERI.*FINE NON CONFERMATA/);
      assert.equal(await card(rows[0].titolo).locator(".badge-today").count(),0);
      await tick("2027-01-01T04:00:00+01:00");
      await p.evaluate(()=>{aggiornaDataCorrente();aggiornaBadgeTemporali();});
      await card(rows[1].titolo).waitFor({state:"detached"});
      assert.equal(await card(rows[0].titolo).count(),1,"Non presume chiuso il cenone con fine ignota");
      await tick("2027-01-01T05:59:00+01:00");
      await p.evaluate(()=>{aggiornaDataCorrente();aggiornaBadgeTemporali();});
      assert.equal(await card(rows[0].titolo).count(),1);
      await p.locator("#csf-decide-open").click();
      await p.locator("#csf-decision-when").selectOption("TODAY");
      await p.locator("#csf-decision-form button[type=submit]").click();
      assert.ok(await p.evaluate(()=>proposteDecisione.some(ev=>ev.titolo==="Gran Gala Notturno Ignoto")));
      const richiestePrima=richiesteAgenda;
      await tick("2027-01-01T06:00:00+01:00");
      await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
      await p.waitForFunction(()=>!proposteDecisione.some(ev=>ev.titolo==="Gran Gala Notturno Ignoto"));
      assert.equal(richiesteAgenda,richiestePrima,"pageshow non ricarica inutilmente il feed");
      assert.ok(await p.locator("#csf-decision").evaluate(el=>el.open));
      await p.locator("#csf-decision-close").click();
      await card(rows[0].titolo).waitFor({state:"detached"});
      for(const row of rows.slice(2))assert.equal(await card(row.titolo).count(),1,"Conserva "+row.titolo);
      assert.equal(await p.evaluate(()=>notturniNonPromossi.size),2);
      assert.equal(await p.evaluate(()=>notturniNonPromossi.get(chiaveEvento([...notturniNonPromossi.values()].find(x=>x.ev.titolo==="Gran Gala Notturno Ignoto").ev)).stato),"fine-ignota");
      await p.goto(base+"?vista=oggi");
      await card(rows[2].titolo).waitFor();
      assert.equal(await card(rows[0].titolo).count(),0);
      assert.equal(await card(rows[1].titolo).count(),0);
      for(const row of rows.slice(2))assert.equal(await card(row.titolo).count(),1);
      await p.goto(base);
      await card(rows[2].titolo).waitFor();
      await p.locator("#search-input").fill(rows[0].titolo);
      await card(rows[0].titolo).waitFor();
      assert.match(await card(rows[0].titolo).locator(".badge-notturno").textContent(),/FINE NON CONFERMATA/);
      assert.equal(await card(rows[0].titolo).locator(".badge-featured,.badge-today").count(),0);
      await p.locator("#search-input").fill(rows[1].titolo);
      await card(rows[1].titolo).waitFor();
      assert.equal(await card(rows[1].titolo).locator(".badge-notturno").textContent(),"CONCLUSO");
      await p.locator(viewport.width===393?"#csf-surprise-more":"#surprise-me").click();
      assert.equal(await p.locator("#csf-surprise-result").getAttribute("data-event-key"),null,"Lo storico non torna nei suggerimenti");
      const key=await p.evaluate(ev=>CsfEventTools.key(ev),rows[0]);
      await p.goto(base+"?collaudo=notturno#evento="+encodeURIComponent(key));
      await card(rows[0].titolo).waitFor();
      assert.ok(await card(rows[0].titolo).evaluate(el=>el.open),"Il link storico apre davvero la scheda");
      await p.evaluate(()=>renderEventi());
      assert.equal(await card(rows[0].titolo).count(),1,"Il render successivo non perde la scheda richiesta");
      await card(rows[0].titolo).locator(".favorite-toggle").click();
      await p.locator(viewport.width===393?"#dock-saved":"#quick-favorites").click();
      await card(rows[0].titolo).waitFor();
      assert.equal(await card(rows[0].titolo).locator(".badge-today,.badge-featured").count(),0);
      await p.locator("#btn-home").click();
      assert.equal(await card(rows[0].titolo).count(),0,"Home non riammette lo storico");
      await tick("2027-01-02T00:01:00+01:00");
      await p.evaluate(()=>{aggiornaDataCorrente();aggiornaBadgeTemporali();});
      await p.waitForFunction(()=>oggi==="2027-01-02"&&notturniNonPromossi.size===0);
      assert.equal(await card(rows[6].titolo).count(),1,"Le repliche di gennaio continuano dopo il cambio data");
    }finally{await p.close();}
  }
  console.log("OK scadenza notturni: fine esplicita, incertezza alle 06 italiane, Oggi e ricerca, repliche e pranzi.");
}

async function verificaScadenzaCapodanno(browser){
  const base="http://127.0.0.1:8765/", rows=[
    {titolo:"Veglione di Capodanno 2027",dataInizio:"2026-12-31",dataFine:"2026-12-31"},
    {titolo:"Pranzo di Capodanno 2027",dataInizio:"2027-01-01",dataFine:"2027-01-01"},
    {titolo:"Concerto dopo le feste",dataInizio:"2027-01-02",dataFine:"2027-01-02"},
    {titolo:"Veglione di Capodanno 2028",dataInizio:"2027-12-31",dataFine:"2027-12-31"}
  ].map(e=>({...e,tipoContenuto:"evento",citta:"Cerignola",luogo:"Sala test",categoria:"Locali & Serate",dataTesto:"Ore 13:00",fonteUrl:"https://example.test/evento"}));
  for(const viewport of [{width:393,height:852},{width:1366,height:900}]){
    const p=await browser.newPage({viewport,timezoneId:"America/Los_Angeles",serviceWorkers:"block"});
    try{
      await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await p.route(base+"eventi/agenda.json*",r=>r.fulfill({json:rows}));
      await p.clock.setFixedTime(new Date("2026-12-31T23:59:00+01:00"));
      await p.goto(base);
      await p.locator("#events-container details").first().waitFor();
      const quick=p.locator("#csf-new-year-shortcut"),guides=p.locator(".csf-new-year-hub-link:visible"),footer=p.locator("footer a[href$='hub-capodanno.html']");
      assert.ok(await quick.isVisible());
      assert.equal(await guides.count(),1);
      assert.equal(await quick.locator("#csf-new-year-year").textContent(),"2027");
      // Simula un’app lasciata aperta a cavallo della mezzanotte italiana, pur con fuso del telefono diverso.
      await p.clock.setFixedTime(new Date("2027-01-01T00:01:00+01:00"));
      await p.evaluate(()=>aggiornaDataCorrente());
      await p.waitForFunction(()=>document.getElementById("csf-new-year-shortcut").hidden);
      assert.equal(await guides.count(),0);
      assert.ok(await p.locator("#agenda-new-year").isHidden());
      assert.ok(await footer.isHidden());
      assert.equal(await p.locator("#events-container details").filter({hasText:"Pranzo di Capodanno 2027"}).count(),1);
      assert.equal(await p.locator("#events-container details").filter({hasText:"Veglione di Capodanno 2027"}).count(),0);
      await p.locator("#search-input").fill("Capodanno");
      await p.waitForFunction(()=>document.querySelector("#csf-search-context").textContent.includes("Capodanno"));
      assert.equal(await p.locator("#events-container details").filter({hasText:"Pranzo di Capodanno 2027"}).count(),1);
      await p.clock.setFixedTime(new Date("2027-01-02T10:00:00+01:00"));
      await p.reload();
      await p.locator("#events-container details").first().waitFor();
      assert.ok(await quick.isHidden());
      assert.equal(await guides.count(),0);
      assert.equal(await p.locator("#events-container details").filter({hasText:"Pranzo di Capodanno 2027"}).count(),0);
      await p.clock.setFixedTime(new Date("2027-11-01T10:00:00+01:00"));
      await p.reload();
      await p.locator("#events-container details").first().waitFor();
      assert.ok(await quick.isVisible());
      assert.equal(await quick.locator("#csf-new-year-year").textContent(),"2028");
      assert.equal(await guides.count(),1);
      assert.ok(await footer.isVisible());
      assert.match(await guides.getAttribute("aria-label"),/2028/);
    }finally{await p.close();}
  }
  console.log("OK scadenza Capodanno automatica, mezzanotte italiana, eventi del 1° gennaio, ricerca e anno seguente.");
}

async function verificaPrimoRendering(browser){
  const base="http://127.0.0.1:8765/",u=require("../event-tools.js");
  const campione=Array.from({length:173},(_,i)=>({
    titolo:(i<25?"Capodanno ":"Concerto ")+i,citta:"Cerignola",luogo:"Sala "+i,
    dataInizio:"2026-12-31",dataFine:"2026-12-31",dataTesto:"Ore 21:00",categoria:"Locali & Serate"
  }));
  const page=await browser.newPage({serviceWorkers:"block",timezoneId:"Europe/Rome"});
  let completa;
  const attesa=new Promise(resolve=>{completa=resolve});
  try{
    await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.route(base+"eventi/agenda.json",async r=>{await attesa;await r.fulfill({json:campione});});
    await page.clock.setFixedTime(new Date("2026-12-12T12:00:00+01:00"));
    await page.addInitScript(()=>{
      window.conteggi=[];
      new MutationObserver(records=>{
        for(const m of records){
          if(["event-counter","csf-new-year-count","agenda-new-year"].includes(m.target.id))
            for(const node of m.addedNodes)if(/\d/.test(node.textContent))window.conteggi.push([m.target.id,node.textContent]);
        }
      }).observe(document,{childList:true,subtree:true});
    });
    await page.goto(base);
    // Simula le due notifiche iniziali di Firebase, prima e dopo la risposta lenta.
    const tardivi=[...campione.slice(17,25),...campione.slice(-14)];
    await page.evaluate(rows=>{eventiDaFirebase=rows;aggiornaListaCompleta();renderEventi();},tardivi);
    assert.deepEqual(await page.evaluate(()=>window.conteggi),[]);
    assert.equal(await page.locator("#event-counter").textContent(),"Caricamento…");
    completa();
    await page.waitForFunction(()=>document.querySelector("#event-counter").textContent==="173 eventi");
    await page.evaluate(rows=>{eventiDaFirebase=rows;aggiornaListaCompleta();},[...tardivi,{...tardivi[0],titolo:"Non ancora pubblicato"}]);
    const visti=await page.evaluate(()=>window.conteggi);
    assert.equal(new Set(visti.map(([id])=>id)).size,3);
    for(const [id,testo] of visti)assert.equal(Number(testo.match(/\d+/)[0]),id==="event-counter"?173:25);
    assert.equal(await page.locator("#csf-new-year-count").textContent(),"25 eventi");
    assert.deepEqual((await page.evaluate(()=>tuttiEventiAttivi.filter(e=>e.tipoContenuto!=="esperienza").map(e=>CsfEventTools.id(e)))).sort(),campione.map(u.id).sort());
    await page.locator("#search-input").fill("Concerto 100");
    await page.waitForFunction(()=>document.querySelector("#csf-result-count").textContent==="1 risultato",null,{timeout:4000});
    assert.equal(await page.locator("#event-counter").textContent(),"173 eventi");
    console.log("OK primo rendering lento, conteggi definitivi prima e dopo Firebase.");
  }finally{completa();await page.close();}
}

function verificaIdentitaEventi() {
  const u=require("../event-tools.js");
  const a={titolo:"Billionaire Night",citta:"Cerignola",luogo:"Locale prova",dataInizio:"2032-01-02",dataFine:"2032-01-02",dataTesto:"Ore 22:00"};
  const b={...a,titolo:"Cerignola | Billionaire Night – DJ set"};
  assert.ok(u.duplicate(a,b),"Prefisso del comune e titolo esteso: stesso evento");
  assert.deepEqual(u.dedup([a,b]),[a],"Precedenza della prima fonte");
  assert.ok(!u.duplicate(a,{...b,luogo:"Altro spazio"}),"Sedi distinte");
  assert.ok(!u.duplicate(a,{...b,dataTesto:"Ore 23:30"}),"Due orari dichiarati differenti");
  assert.ok(!u.duplicate(a,{...b,dataInizio:"2032-01-03",dataFine:"2032-01-03"}),"Due date distinte");
  const show={...a,titolo:"Meduza"};
  assert.ok(u.duplicate(show,{...show,titolo:"Cerignola | Meduza"}));
  assert.ok(!u.duplicate(show,{...show,dataTesto:"Ore 20:00"}));
  assert.ok(u.duplicate(a,{...a,dataTesto:"Orario da confermare"}),"Non inventare l'orario mancante");
  // Coppia reale rilevata nell'archivio pubblico dell'11 dicembre.
  const gota={titolo:"Billionaire Night – Capodanno",citta:"Trani",luogo:"Gota",dataInizio:"2026-12-31",dataFine:"2026-12-31",dataTesto:"Ore 21:00",fonteUrl:"https://2night.it/8ddcba-/capodanno-2026-gota-trani.html"};
  const esteso={...gota,titolo:"Billionaire Night – Capodanno 2027 al Gota",luogo:"Gota Restaurant & Beach Bar"};
  assert.ok(u.duplicate(gota,esteso));
  assert.deepEqual(u.dedup([gota,esteso]),[gota]);
  assert.ok(!u.duplicate(gota,{...esteso,fonteUrl:"https://example.test/altro"}));
  assert.ok(!u.duplicate(gota,{...esteso,dataTesto:"Ore 22:00"}));
  assert.ok(!u.duplicate(gota,{...esteso,luogo:"Altro locale"}));
}

async function verificaStaseraCerignola(browser, errors) {
  const base = "http://127.0.0.1:8765/";
  const giorno = "2032-01-02";
  const domani = "2032-01-03";
  const domenica = "2032-01-04";
  const pubblica = "https://chesifacerignola.it/";
  const paginaVicina = "eventi/orta-nova-" + domani + "-serata-a-orta-nova.html";
  const ora = "Ore 21:00";
  const evento = (titolo, citta, giornoEvento = giorno, dataTesto = ora, categoria = "Locali & Serate") => ({
    titolo, citta, luogo: titolo, dataInizio: giornoEvento, dataFine: giornoEvento, dataTesto, categoria
  });
  const eventi = [
    evento("Cena musicale", "Cerignola"),
    evento("Karaoke al pub", "Cerignola"),
    evento("Musica in piazza", "Cerignola", giorno, ora, "Musica & Concerti"),
    evento("Concerto nei dintorni", "Foggia"),
    {...evento("Concerto a Foggia", "Foggia", domani), fonteUrl: "https://example.test/foggia"},
    {...evento("Serata a Orta Nova", "Orta Nova", domani), fonteUrl: "https://example.test/orta-nova"},
    evento("Appuntamento senza fonte", "Stornara", domani),
    {...evento("Concerto da camera", "Stornara", domani, ora, "Musica & Concerti"),luogo:"Auditorium",fonteUrl:"https://example.test/concerto"},
    {...evento("Simona Molinari – La Donna è Mobile", "Andria", domenica, ora, "Musica & Concerti"),luogo:"Spazio Duende",fonteUrl:"https://example.test/arte"},
    {...evento("Evento fuori zona", "Napoli", domani), fonteUrl: "https://example.test/napoli"},
    evento("Evento di domenica", "Foggia", domenica, "Ore 10:00", "Famiglie & Bambini"),
    evento("Laboratorio di domani", "Cerignola", domani, "Ore 15:00", "Famiglie & Bambini"),
    evento("Evento di lunedì", "Foggia", "2032-01-05", "Ore 10:00", "Famiglie & Bambini"),
    evento("Laboratorio pomeridiano", "Cerignola", giorno, "Ore 15:00", "Famiglie & Bambini")
  ];
  const page = await browser.newPage({viewport: {width: 320, height: 568}, isMobile: true, hasTouch: true, serviceWorkers: "block"});
  const popupPeriodi=[];
  page.on("dialog", async d=>{popupPeriodi.push(d.message());await d.dismiss();});
  try {
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.route(base + "eventi/agenda.json", route => route.fulfill({json: eventi}));
    await page.route(base + "sitemap.xml", route => route.fulfill({
      contentType: "application/xml",
      body: "<urlset><url><loc>" + pubblica + paginaVicina + "</loc></url></urlset>"
    }));
    await page.clock.setFixedTime(new Date(giorno + "T18:00:00+01:00"));
    await page.goto(base);

    const section = page.locator("#csf-tonight");
    const anteprime = section.locator(".csf-tonight-event");
    await anteprime.first().waitFor();
    assert.ok(await page.getByRole("region", {name: "Stasera a Cerignola", exact: true}).isVisible());
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["Cena musicale", "Karaoke al pub"]);
    assert.match(await anteprime.first().innerText(), /Ore 21:00/);
    for (const [width, height] of [[320, 568], [1280, 900]]) {
      await page.setViewportSize({width, height});
      const bounds = await anteprime.first().boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width &&
        bounds.y + bounds.height < height - 70 && bounds.height >= 44,
        "Prima proposta subito visibile a " + width + " px: " + JSON.stringify(bounds));
    }

    await anteprime.first().focus();
    await page.keyboard.press("Enter");
    const scheda = page.locator("#events-container details").filter({has: page.getByRole("heading", {name: "Cena musicale", exact: true})});
    assert.ok(await scheda.evaluate(el => el.open && document.activeElement === el.querySelector("summary")));
    assert.match(await scheda.locator(".summary-info b").innerText(),/2 gennaio 2032[\s\S]*Ore 21:00/i,"Data strutturata visibile quando il testo contiene soltanto l'ora");
    assert.equal(await scheda.getByRole("link", {name: "Pagina dell’evento"}).count(), 0,
      "Le schede prive di URL canonico non espongono collegamenti");
    const scarica = page.waitForEvent("download");
    await scheda.getByRole("button", {name: "Aggiungi al calendario"}).click();
    const ics = await scarica;
    assert.equal(ics.suggestedFilename(), "cena-musicale.ics");
    assert.ok(await scheda.evaluate(el=>el.open),"Scaricare il calendario non chiude la scheda");
    const orariICS = testo => testo.split("\r\n").filter(riga => /^DT(?:START|END)/.test(riga));
    assert.deepEqual(orariICS(await readFile(await ics.path(), "utf8")), ["DTSTART:20320102T200000Z"]);

    const casiCalendario = [
      {inizio:"2032-01-03", testo:"Dalle 18:00 alle 22:00", atteso:["DTSTART:20320103T170000Z","DTEND:20320103T210000Z"]},
      {inizio:"2032-07-03", testo:"23.30 – 02:00", atteso:["DTSTART:20320703T213000Z","DTEND:20320704T000000Z"]},
      {inizio:"2032-10-31", testo:"Ore 02:30", atteso:["DTSTART;VALUE=DATE:20321031","DTEND;VALUE=DATE:20321101"]},
      {inizio:"2032-03-28", testo:"Ore 02:30", atteso:["DTSTART;VALUE=DATE:20320328","DTEND;VALUE=DATE:20320329"]},
      {inizio:"2032-01-03", testo:"Ore 18:00 da confermare", atteso:["DTSTART;VALUE=DATE:20320103","DTEND;VALUE=DATE:20320104"]},
      {inizio:"2032-01-03", fine:"2032-01-05", testo:"Dalle 18:00 alle 22:00", atteso:["DTSTART;VALUE=DATE:20320103","DTEND;VALUE=DATE:20320106"]}
    ];
    const calendari = await page.evaluate(casi => casi.map(({inizio, fine, testo}) =>
      creaTestoICS({titolo:"Evento di prova", dataInizio:inizio, dataFine:fine||inizio, dataTesto:testo})), casiCalendario);
    assert.deepEqual(calendari.map(orariICS), casiCalendario.map(caso => caso.atteso));

    await section.getByRole("button", {name: "Tutte le serate"}).click();
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(),
      ["Cena musicale", "Karaoke al pub", "Musica in piazza"]);
    assert.ok(await section.isHidden());
    const agenda = page.locator("#csf-discovery-options");
    const pulsanteDomani = agenda.locator(".agenda-date-btn").nth(1);
    await agenda.locator("summary").click();
    assert.match(await pulsanteDomani.innerText(), /1 evento/,
      "L’agenda conta gli eventi di domani anche partendo da Stasera filtrato per Cerignola");
    assert.match(await pulsanteDomani.innerText(), /Domani/i);
    await pulsanteDomani.focus();
    await page.keyboard.press("Enter");
    assert.equal(await pulsanteDomani.getAttribute("aria-pressed"), "true");
    assert.ok(await pulsanteDomani.evaluate(el => document.activeElement === el),
      "La data selezionata conserva il focus dopo l’aggiornamento dell’agenda");
    await page.keyboard.press("Tab");
    assert.ok(await agenda.locator(".agenda-date-btn").nth(2).evaluate(el => document.activeElement === el),
      "Tab prosegue dalla data selezionata");
    assert.equal(await page.locator('[data-smart-filter="TONIGHT"]').getAttribute("aria-pressed"), "false");
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(), ["Laboratorio di domani"]);
    // Domani e Gratis sono controlli separati: il periodo rispetta la città.
    const quickTomorrow=page.locator('[data-smart-filter="TOMORROW"]');
    assert.equal(await page.locator('[data-smart-filter="FREE"]').count(),1);
    assert.equal(await page.locator('[data-smart-filter="FREE"]').getAttribute("aria-pressed"),"false");
    await quickTomorrow.click();
    assert.equal(await quickTomorrow.getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#csf-events-title").innerText(),"Cosa fare domani");
    assert.match(await page.locator("#csf-options-status").innerText(),/Domani/);
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(), ["Laboratorio di domani"]);
    const quickTonight=page.locator('[data-smart-filter="TONIGHT"]');
    await quickTonight.click();
    assert.equal(await quickTonight.getAttribute("aria-pressed"),"true");
    assert.equal(await quickTomorrow.getAttribute("aria-pressed"),"false");
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(), ["Cena musicale", "Karaoke al pub", "Musica in piazza"]);
    await quickTomorrow.click();
    assert.equal(await quickTonight.getAttribute("aria-pressed"),"false");
    assert.equal(await quickTomorrow.getAttribute("aria-pressed"),"true");
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(), ["Laboratorio di domani"]);
    assert.equal(await page.locator('#filters [data-filter-id="CITY:Cerignola"]').getAttribute("aria-pressed"),"true");
    assert.deepEqual(popupPeriodi,[],"Nessun popup nel cambio Stasera/Domani o calendario");
    await quickTomorrow.click();
    assert.equal(await quickTomorrow.getAttribute("aria-pressed"),"false");
    await page.locator("#quick-weekend").click();
    const lunedi = agenda.locator(".agenda-date-btn").nth(3);
    const cittaLocale=page.locator('#filters [data-filter-id="CITY:Cerignola"]');
    assert.equal(await cittaLocale.getAttribute("aria-pressed"),"true","Weekend conserva il comune scelto");
    assert.match(await lunedi.innerText(), /0 eventi/, "Il lunedì di Foggia non è a Cerignola");
    await cittaLocale.click();
    assert.equal(await page.locator("#quick-weekend").getAttribute("aria-pressed"),"true");
    assert.match(await lunedi.innerText(), /1 evento/, "Il conteggio include anche i giorni fuori dal weekend attivo");
    await lunedi.click();
    assert.equal(await page.locator("#quick-weekend").getAttribute("aria-pressed"), "false");
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(), ["Evento di lunedì"]);
    const pulisci = agenda.getByRole("button", {name:"Tutte le date"});
    await pulisci.focus();
    await page.keyboard.press("Enter");
    assert.ok(await pulisci.isHidden());
    assert.ok(await lunedi.evaluate(el => document.activeElement === el),
      "Il focus torna alla data quando il pulsante Tutte le date scompare");
    await agenda.locator("summary").click();
    await page.locator("#quick-all").click();
    await page.locator("#search-input").fill("Karaoke");
    await section.waitFor({state: "hidden"});
    await page.locator("#search-input").fill("");
    await anteprime.first().waitFor();

    // La data da sola non rende una serata ancora disponibile.
    const finite = [
      evento("Aperitivo terminato test", "Cerignola", giorno, "Ore 19:00 – 20:00"),
      evento("DJ set in corso test", "Cerignola", giorno, "Ore 22:00 – 23:59"),
      evento("Concerto senza fine test", "Cerignola", giorno, "Ore 21:00")
    ];
    await page.clock.setFixedTime(new Date(giorno+"T23:30:00+01:00"));
    const esiti = await page.evaluate(({fixture,giorno})=>fixture.map(ev=>serataDisponibile(ev,giorno,Date.now())), {fixture:finite,giorno});
    assert.deepEqual(esiti,[false,true,true],"Esclude solo fine accertata, non inventa un orario di chiusura");
    const verificaAgenda=await page.evaluate(({giorno,ev})=>{
      const cerca=(query,costo)=>corrispondeRicercaAgenda({...ev,citta:"Cerignola",titolo:"Gran Galà",costo,dataTesto:"Cenone e DJ set"},intentoRicercaAgenda(query,["Cerignola"]),giorno);
      const serale={...ev,dataFine:spostaGiorniISO(giorno,3),dataTesto:"Ogni sera dalle 19:00 alle 22:00"};
      return [cerca("gratis a Cerignola","Ingresso libero"),cerca("gratis a Cerignola","20 €"),cerca("cenone","20 €"),
        serataDisponibile(serale,giorno,Date.parse(giorno+"T20:00:00+01:00")),
        serataDisponibile(serale,giorno,Date.parse(giorno+"T23:30:00+01:00"))];
    },{giorno,ev:finite[0]});
    assert.deepEqual(verificaAgenda,[true,false,true,true,false]);
    await page.evaluate(fixture=>renderSerateCerignola(fixture),finite);
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["DJ set in corso test", "Concerto senza fine test"], "Una sola anteprima per evento, nessuna serata conclusa");
    const ricercaArtista = await page.evaluate(()=>{
      const ev={titolo:"Concerto",artisti:["Rocco Hunt"],luogo:"Piazza",citta:"Cerignola",dataInizio:"2032-01-03",dataFine:"2032-01-03"};
      return corrispondeRicercaAgenda(ev,intentoRicercaAgenda("concerto di Rocco Hunt",["Cerignola"]),"2032-01-02");
    });
    assert.equal(ricercaArtista,true,"Ricerca composta anche nel campo artisti");
    await page.clock.setFixedTime(new Date(giorno+"T18:00:00+01:00"));
    // Le due anteprime danno precedenza agli inizi documentati dalle 22.
    // Un orario da confermare non ottiene la stessa precedenza.
    const tardive = [
      evento("Apericena test", "Cerignola", giorno, "Ore 19:30"),
      evento("Karaoke test", "Cerignola", giorno, "Ore 21:00"),
      evento("DJ set tardivo test", "Cerignola", giorno, "Ore 22:30"),
      evento("Party da verificare", "Cerignola", giorno, "Ore 23:00 da confermare")
    ];
    await page.evaluate(fixture => renderSerateCerignola(fixture), tardive);
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["DJ set tardivo test", "Apericena test"]);
    // Una serata locale futura non deve nascondere la possibilità di uscire oggi.
    const alternative = [
      {...evento("Domani in città test", "Cerignola", domani), fonteUrl:"https://example.test/domani"},
      {...evento("DJ set oggi test", "Orta Nova", giorno, "Ore 22:30"), fonteUrl:"https://example.test/oggi"}
    ];
    await page.evaluate(fixture => renderSerateCerignola(fixture), alternative);
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["DJ set oggi test"]);
    assert.ok(await page.getByRole("region", {name: "Stasera nei dintorni", exact: true}).isVisible());
    await page.evaluate(fixture => renderSerateCerignola(fixture), [alternative[0],{...alternative[1],citta:"Bisceglie"}]);
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["Domani in città test"],"Una serata oltre 50 km non è nei dintorni");
    await page.evaluate(fixture => renderSerateCerignola(fixture), alternative.slice(0,1));
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["Domani in città test"]);
    assert.ok(await page.getByRole("region", {name: "Prossime serate a Cerignola", exact: true}).isVisible());
    await page.evaluate(() => renderSerateCerignola(tuttiEventiAttivi));

    await page.clock.setFixedTime(new Date(domani + "T00:01:00+01:00"));
    await page.evaluate(() => window.csfRefreshContent());
    assert.deepEqual(await anteprime.locator("strong").allTextContents(), ["Serata a Orta Nova"],
      "Al cambio di data, privilegia una vera serata di locale con fonte, non il concerto da camera più vicino");
    assert.ok(await page.getByRole("region", {name: "Stasera nei dintorni", exact: true}).isVisible());
    assert.equal(await section.getByText("Stasera a Cerignola", {exact: true}).count(), 0);
    assert.match(await anteprime.first().innerText(), /Orta Nova.*Ore 21:00/s);
    await page.setViewportSize({width:393, height:740});
    const compatta = await section.boundingBox();
    assert.ok(compatta && compatta.height <= 104, "Una sola scheda compatta per la proposta nei dintorni");
    assert.ok(await section.locator("#csf-tonight-weekend").isHidden());
    assert.ok(await page.locator("#dock-weekend").isVisible());
    await page.setViewportSize({width:1280, height:900});
    await anteprime.first().click();
    const schedaVicina = page.locator("#events-container details").filter({has: page.getByRole("heading", {name: "Serata a Orta Nova", exact: true})});
    assert.ok(await schedaVicina.evaluate(el => el.open));
    assert.equal(await schedaVicina.getByRole("link", {name: "Fonte ufficiale ↗"}).getAttribute("href"), "https://example.test/orta-nova");
    const pagina = schedaVicina.getByRole("link", {name: "Pagina dell’evento"});
    await pagina.waitFor();
    assert.equal(await pagina.getAttribute("href"), paginaVicina);
    assert.equal(await page.getByRole("link", {name: "Eventi di Capodanno", exact: true}).count(), 0);
    await section.getByRole("button", {name: "Vedi il weekend"}).click();
    assert.ok(await section.isHidden());
    assert.equal(await page.locator("#quick-weekend").getAttribute("aria-pressed"), "true");
    assert.ok(await page.getByRole("heading", {name: "Evento di domenica"}).isVisible());
    await page.locator("#quick-all").click();
    await page.clock.setFixedTime(new Date(domenica + "T00:01:00+01:00"));
    await page.evaluate(() => window.csfRefreshContent());
    assert.equal(await anteprime.count(), 0,"Un concerto artistico non riempie la vetrina movida in assenza di serate");
    assert.match(await section.innerText(), /Nessuna serata in agenda in città/);
    assert.ok(await section.getByRole("button", {name: "Vedi il weekend"}).isVisible());
    await page.evaluate(()=>{
      const fixture=(titolo,citta,categoria,inizio,fine,dataTesto)=>({titolo,citta,luogo:"Locale test",categoria,dataInizio:inizio,dataFine:fine,dataTesto,tipoContenuto:"evento"});
      tuttiEventiAttivi.push(
        fixture("Trani lungo","Trani","Attività diurne","2032-01-04","2032-01-07","Ore 10:00"),
        fixture("Foggia lungo","Foggia","Attività diurne","2032-01-04","2032-01-07","Ore 10:00"),
        fixture("Trani serata","Trani","Locali & Serate","2032-01-06","2032-01-06","Ore 21:30"),
        fixture("Cerignola serata","Cerignola","Locali & Serate","2032-01-06","2032-01-06","Ore 21:30"),
        fixture("Foggia serata","Foggia","Locali & Serate","2032-01-06","2032-01-06","Ore 21:00"));
      impostaModalitaRapida("ALL");
      selezionaData("2032-01-06");
    });
    assert.deepEqual(await page.locator("#events-container details h3").allTextContents(),["Cerignola serata","Foggia serata","Foggia lungo","Trani serata","Trani lungo"],"Giorno futuro: comuni contigui per distanza, movida prima delle altre attività");
    const trani=page.locator("#events-container details").filter({has:page.getByRole("heading",{name:"Trani serata",exact:true})});
    assert.match(await trani.locator(".summary-info b").innerText(),/6 gennaio 2032[\s\S]*Ore 21:30/i);
    const date=await page.evaluate(()=>[
      testoDataEvento({dataInizio:"2032-01-06",dataFine:"2032-01-06",dataTesto:"Mar 6 Gen 2032 · Ore 21:30"}),
      testoDataEvento({dataInizio:"2032-01-06",dataFine:"2032-01-07",dataTesto:"Ore 21:30"}),
      testoDataEvento({dataInizio:"2032-01-06",dataFine:"2032-01-06",dataTesto:"Ore 21:30–04:00 del 7 gennaio"}),
      testoDataEvento({tipoContenuto:"esperienza",dataTesto:"Sempre disponibile"})
    ]);
    assert.equal(date[0],"martedì 6 gennaio 2032 · Ore 21:30");
    assert.match(date[1],/6 gennaio 2032 – .*7 gennaio 2032.*Ore 21:30/i);
    assert.match(date[2],/6 gennaio 2032.*Ore 21:30–04:00 del 7 gennaio/i);
    assert.equal(date[3],"Sempre disponibile");
    // Il tour ha una sola scheda. L'anteprima locale deve aprire la seconda tappa.
    await page.evaluate(()=>{
      tuttiEventiAttivi=["Foggia","Cerignola"].map((citta,i)=>({
        titolo:"Serata quiz Il Cervellone – Locale "+citta,citta,luogo:"Locale "+citta,
        dataInizio:"2032-01-0"+(5+i),dataFine:"2032-01-0"+(5+i),dataTesto:"Ore 21:00",
        categoria:"Locali & Serate",tipoContenuto:"evento",fonteUrl:"https://www.ilcervellone.it/dove-si-gioca/"+i
      }));
      impostaModalitaRapida("ALL");
    });
    const tourQuiz=page.locator("#events-container details");
    assert.equal(await tourQuiz.count(),1);
    assert.match(await tourQuiz.locator("h3").innerText(),/Foggia/);
    await anteprime.first().click();
    assert.match(await tourQuiz.locator("h3").innerText(),/Cerignola/);
    assert.match(await tourQuiz.locator(".summary-info b").innerText(),/6 gennaio/);
    assert.ok(await tourQuiz.evaluate(el=>el.open && el.querySelector("summary")===document.activeElement));
    // Due tappe del quiz lo stesso giorno sono appuntamenti distinti.
    await page.evaluate(()=>{
      tuttiEventiAttivi=tuttiEventiAttivi.map(ev=>({...ev,dataInizio:oggi,dataFine:oggi}));
      impostaModalitaRapida("ALL");filtroOggi=true;renderEventi();
    });
    assert.equal(await tourQuiz.count(),2,"Oggi: entrambe le tappe del quiz sono visibili");
    assert.equal(await page.locator("#csf-result-count").innerText(),"2 risultati");
    assert.deepEqual(popupPeriodi,[],"Nessuna conferma nei cambi di periodo");
    console.log("OK Stasera a Cerignola: selezione, viewport, dettagli, filtri, data italiana, dintorni e weekend.");
  } finally {
    await page.close();
  }
}

(async () => {
  const homeSource = await readFile("index.html", "utf8");
  assert.match(homeSource, /<a href="eventi\/hub-capodanno\.html" data-csf-public-page="eventi\/hub-capodanno\.html"/);
  assert.match(homeSource, /<link rel="icon" href="csf-icon-v2\.svg" type="image\/svg\+xml" sizes="any"/);
  const browser = await chromium.launch();
  try {
    await verificaGuidaAndroid(browser);
    await verificaVillaggi(browser);
    await verificaVigilia(browser);
    await verificaRicercaDateEsplicite(browser);
    await verificaLocalitaOggi(browser);
    const page = await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",timezoneId:"Europe/Rome",userAgent:"Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"});
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", r => r.request().url().startsWith("http://127.0.0.1:8765/") ? r.continue() : r.abort());
    // La raccolta elimina a scadenza gli eventi automatici. Solo nel browser di prova
    // ripristina i casi storici necessari al calendario simulato del 24 novembre.
    const sanSilvestro={tipoContenuto:"evento",dataInizio:"2026-12-31",dataFine:"2026-12-31",dataTesto:"Gio 31 Dic 2026",categoria:"Locali & Serate"};
    const campioni=[
      {...sanSilvestro,titolo:"Capodanno in Piazza",citta:"San Ferdinando di Puglia",luogo:"Piazza della Costituzione",costo:"Non specificato nella fonte"},
      {...sanSilvestro,titolo:"Capodanno al Curci – Dado, Angelo Mellone e Andrea Perroni",citta:"Barletta",luogo:"Teatro Curci",categoria:"Teatro & Spettacoli",costo:"Ingresso libero"},
      {...sanSilvestro,titolo:"Gran Galà di Capodanno 2027 | Regiohotel Manfredi",citta:"Manfredonia",luogo:"Regiohotel Manfredi",dataTesto:"Gio 31 Dic 2026 · Ore 20:30",costo:"Da € 80 a € 120"},
      {...sanSilvestro,titolo:"Mario Schifano e gli altri",citta:"Foggia",luogo:"Contemporanea Galleria D'Arte",categoria:"Attività diurne",dataInizio:"2026-11-25",dataFine:"2027-01-07",dataTesto:"Dal 25 Nov al 07 Gen 2027",costo:"Gratuito"}
    ].map((e,i)=>({...e,fonteUrl:"https://example.test/archivio/"+i}));
    const automatici=require("../eventi.json");
    const idStorico=e=>[e.citta,e.dataInizio,e.titolo].join("|");
    const giaPresenti=new Set(automatici.map(idStorico));
    const archivioStorico=require("../scripts/genera-archivio-pubblico.cjs").prepara(
      [...automatici,...campioni.filter(e=>!giaPresenti.has(idStorico(e)))],require("../event-moderation.js").estraiEditoriali(homeSource),[],
      "2026-11-24",[],[],[]);
    await page.route("**/eventi/agenda.json",r=>r.fulfill({contentType:"application/json",body:archivioStorico.pagine["eventi/agenda.json"]}));
    await page.clock.setFixedTime(new Date("2026-11-24T18:00:00+01:00"));
    await page.goto("http://127.0.0.1:8765/index.html");
    await page.locator("#events-container details").first().waitFor();
    // Restyling: anteprima reale, unica immagine per evento e categorie accessibili.
    assert.equal(await page.locator(".csf-hero-kicker").count(),1);
    assert.equal(await page.locator(".smart-filter-btn[data-smart-filter] .csf-category-icon").count(),10);
    assert.equal(await page.locator("a.csf-sport-link .csf-category-icon").count(),1);
    const previews=page.locator("#events-container .csf-poster-stage");
    assert.ok(await previews.count()>=5,"Anche le locandine oltre le prime quattro hanno un’anteprima");
    // L'ordine cronologico può portare una locandina remota al primo posto.
    // Verifichiamo il rendering con un asset locale noto; la suite isolata sotto
    // verifica separatamente locandine remote, errori e caricamento lazy.
    const firstPreview=page.locator("#events-container details").filter({hasText:"Serataccia Italiana – Carlito's"}).locator(".csf-poster-stage");
    await firstPreview.locator("xpath=ancestor::summary").scrollIntoViewIfNeeded();
    await firstPreview.waitFor({state:"visible"});
    await firstPreview.locator("img[src]").evaluate(img=>img.decode());
    const featured=firstPreview.locator("xpath=ancestor::details");
    assert.equal(await featured.locator("img.event-poster").count(),1);
    assert.ok(await featured.locator(".csf-event-cover").isHidden(),"Priorità alla locandina reale");
    assert.ok(await featured.locator(".csf-card-share").isVisible(),"Condivisione prima di aprire");
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:852});
      const geometry=await featured.evaluate(el=>{
        const share=el.querySelector(".csf-card-share"),fav=el.querySelector(".favorite-toggle"),meta=el.querySelector(".meta-top");
        const s=share.getBoundingClientRect(),f=fav.getBoundingClientRect(),m=meta.getBoundingClientRect();
        return {size:s.width>=44&&s.height>=44,adjacent:s.right<=f.left&&Math.abs(s.top-f.top)<1,clear:m.right<=s.left+1,icon:!!share.querySelector("svg"),label:share.getAttribute("aria-label"),text:share.textContent};
      });
      assert.ok(geometry.size&&geometry.adjacent&&geometry.clear&&geometry.icon&&!geometry.text&&geometry.label.startsWith("Condividi rapidamente:"),"Icone separate e accessibili a "+width+": "+JSON.stringify(geometry));
    }
    await page.setViewportSize({width:390,height:852});
    const statoPrimaShare=await featured.evaluate(el=>el.open);
    assert.equal(statoPrimaShare,false);
    const stella=featured.locator("summary .favorite-toggle");
    assert.ok(await stella.isVisible(),"Preferiti accessibili anche a scheda chiusa");
    const salvatoPrima=await stella.getAttribute("aria-pressed");
    await stella.click();
    assert.notEqual(await stella.getAttribute("aria-pressed"),salvatoPrima);
    assert.equal(await featured.evaluate(el=>el.open),false,"Salvare non apre la scheda");
    await stella.click();
    assert.equal(await stella.getAttribute("aria-pressed"),salvatoPrima);
    await featured.locator(".csf-card-share").click();
    const menuEvento=page.locator("#csf-share-dialog");
    await menuEvento.waitFor({state:"visible"});
    assert.match(await menuEvento.getByRole("link",{name:"WhatsApp",exact:true}).getAttribute("href"),/^https:\/\/wa\.me\//);
    await page.keyboard.press("Escape");
    assert.ok(await menuEvento.isHidden());
    assert.equal(await featured.evaluate(el=>el.open),statoPrimaShare,"Condividere non apre la scheda");
    assert.equal(await featured.getByRole("button",{name:"Condividi evento",exact:true,includeHidden:true}).count(),1,"Pulsante completo conservato");
    const primary=featured.locator(".csf-expanded-actions");
    assert.ok(await primary.isHidden(),"Azioni estese nascoste quando la card è chiusa");
    await featured.locator("summary h3").click();
    assert.ok(await featured.evaluate(el=>el.open));
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:852});
      const layout=await featured.evaluate(el=>{
        const title=el.querySelector("h3").getBoundingClientRect(),info=el.querySelector(".summary-info").getBoundingClientRect(),poster=el.querySelector(".csf-poster-stage").getBoundingClientRect(),actions=el.querySelector(".csf-expanded-actions").getBoundingClientRect();
        return title.bottom<=info.top+1&&info.bottom<=actions.top+1&&actions.bottom<=poster.top+1&&[...el.querySelectorAll(".csf-expanded-actions button")].every(b=>b.getBoundingClientRect().height>=44);
      });
      assert.ok(layout,"Titolo, dati e azioni precedono la locandina a "+width);
    }
    await primary.getByRole("button",{name:"Condividi evento",exact:true}).click();
    await menuEvento.waitFor({state:"visible"});
    await page.keyboard.press("Escape");
    assert.ok(await featured.evaluate(el=>el.open),"Condividere dai dettagli non chiude la card");
    await featured.locator("summary h3").click();
    assert.ok(await featured.evaluate(el=>!el.open));
    await page.setViewportSize({width:390,height:852});
    assert.ok(await page.locator("#events-container details").evaluateAll(els=>els.every(el=>el.querySelector(".csf-event-cover")&&el.querySelector(".csf-card-city"))),"Copertina e comune per tutte le schede");
    assert.ok(await firstPreview.locator("img").evaluate(img=>img.naturalWidth>0 && getComputedStyle(img).objectFit==="contain"));
    await page.evaluate(()=>window.scrollTo(0,0));
    // Home visual-first: funzioni secondarie raccolte, prima scheda più vicina.
    assert.equal(await page.locator("#csf-discovery-options").evaluate(el=>el.open),false);
    assert.equal(await page.locator("[data-smart-filter] .csf-category-icon svg").count(),10);assert.ok(await page.locator('[data-smart-filter="FREE"] .csf-category-icon svg').isVisible());
    assert.equal(await page.locator("a.csf-sport-link .csf-category-icon svg").count(),1);
    await page.evaluate(()=>window.scrollTo(0,0));
    const firstTop=await page.locator("#events-container details").first().evaluate(el=>el.getBoundingClientRect().top);
    assert.ok(firstTop<852,"Prima scheda raggiunge il viewport: "+firstTop);
    // Dock: stesso gradiente dei filtri, contrasto e dimensioni anche in tema scuro.
    for(const theme of ["light","dark"]){
      await page.evaluate(t=>document.documentElement.dataset.csfTheme=t,theme);
      for(const width of [320,360,393,430]){
        await page.setViewportSize({width,height:852});
        const dock=await page.locator(".mobile-dock").evaluate(el=>{
          const active=el.querySelector(".dock-btn.active"),items=[...el.querySelectorAll(".dock-btn")];
          const bounds=el.getBoundingClientRect();
          return {dockBg:getComputedStyle(el).backgroundImage,dockBorder:getComputedStyle(el).borderTopColor,dockShadow:getComputedStyle(el).boxShadow,activeColor:getComputedStyle(active).color,activeBg:getComputedStyle(active).backgroundImage,quickBg:getComputedStyle(document.getElementById("quick-all")).backgroundImage,items:items.map(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return {left:r.left,right:r.right,height:r.height,color:s.color,bg:s.backgroundImage,shadow:s.boxShadow};}),left:bounds.left,right:bounds.right};
        });
        assert.ok(dock.dockBg.includes(theme==="dark"?"rgb(11, 28, 62)":"rgb(16, 43, 97)"),"Dock blu profondo distinto dalla pagina");
        assert.equal(dock.dockBorder,theme==="dark"?"rgb(191, 161, 84)":"rgb(228, 189, 91)","Bordo dorato");
        assert.ok(dock.dockShadow!=="none","Ombra dock");
        assert.equal(dock.activeColor,"rgb(255, 255, 255)");
        assert.equal(dock.activeBg,dock.quickBg,"Gradiente uguale al comando rapido attivo");
        assert.ok(dock.items.length===4&&dock.items.every(b=>b.height>=44&&b.left>=dock.left&&b.right<=dock.right&&b.bg.includes("linear-gradient")&&b.shadow!=="none"),"Dock leggibile e in rilievo: "+theme+" "+width);
        const publish=page.getByRole("button",{name:"Pubblica evento",exact:true});
        assert.ok(await publish.isVisible(),"Azione principale riconoscibile");
        assert.equal(dock.items[3].color,"rgb(20, 43, 82)");
        assert.ok(dock.items[3].bg.includes("rgb(255, 229, 167)")&&dock.items.slice(0,3).every(b=>!b.bg.includes("rgb(255, 229, 167)")),"Solo Pubblica evento dorato");
        assert.ok(dock.items[3].right-dock.items[3].left>=dock.items[2].right-dock.items[2].left,"Azione più ampia ma nella barra");
        assert.ok(await publish.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector("span").scrollWidth<=el.querySelector("span").clientWidth+1),"Testo non tagliato");
      }
    }
    await page.evaluate(()=>document.documentElement.dataset.csfTheme="light");
    await page.setViewportSize({width:393,height:852});
    await page.getByRole("button",{name:"Pubblica evento",exact:true}).click();
    assert.ok(await page.locator("#modal-segnala").isVisible());
    await page.locator("#btn-chiudi-modale").click();
    assert.ok(await page.locator("#modal-segnala").isHidden());
    await page.locator("#dock-weekend").click();
    assert.equal(await page.locator("#dock-weekend").getAttribute("aria-pressed"), "true");
    const savedBefore=await page.evaluate(()=>localStorage.getItem("csf_eventi_preferiti_v1"));
    let navigationDialogs=0;const listener=async d=>{navigationDialogs++;await d.dismiss();};page.on("dialog",listener);
    await page.locator("#dock-saved").click();
    assert.equal(await page.locator("#dock-saved").getAttribute("aria-pressed"), "true");
    await page.locator("#dock-weekend").click();
    assert.equal(await page.locator("#dock-weekend").getAttribute("aria-pressed"), "true");
    assert.equal(navigationDialogs,0);page.off("dialog",listener);
    assert.equal(await page.evaluate(()=>localStorage.getItem("csf_eventi_preferiti_v1")),savedBefore,"Non perde i preferiti cambiando scheda");
    await page.locator("#dock-home").click();
    assert.equal(await page.locator("#dock-home").getAttribute("aria-pressed"), "true");
    console.log("OK dock: contrasto, gradiente, rilievo, temi e navigazione mobile.");
    // Pannelli laterali: chiusi per default, accesso alternativo, swipe e funzioni reali.
    const leftPanel=page.locator('dialog.csf-side-dialog[data-side="left"]'),rightPanel=page.locator('dialog.csf-side-dialog[data-side="right"]');
    assert.equal(await leftPanel.isVisible(),false);assert.equal(await rightPanel.isVisible(),false);
    await page.locator("#csf-open-left").click();
    await leftPanel.waitFor({state:"visible"});
    await leftPanel.locator('[data-side-action="city"]').click();
    await leftPanel.getByRole("combobox",{name:"Scegli comune"}).waitFor();
    await leftPanel.getByRole("button",{name:"Chiudi pannello"}).click();
    await page.locator("#csf-open-right").click();
    await rightPanel.waitFor({state:"visible"});
    await rightPanel.locator('[data-side-action="recent"]').click();
    await rightPanel.getByRole("button",{name:"Cancella cronologia"}).click();
    await page.keyboard.press("Escape");await rightPanel.waitFor({state:"hidden"});
    await page.evaluate(()=>window.scrollTo(0,0));
    const swipe=async(x,y,dx,dy)=>page.evaluate(({x,y,dx,dy})=>{
      const target=document.body;
      const event=(type,a,b)=>{const t=new Touch({identifier:1,target,clientX:a,clientY:b});target.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==="touchstart"?[t]:[],changedTouches:[t]}));};
      event("touchstart",x,y);event("touchend",x+dx,y+dy);
    },{x,y,dx,dy});
    await swipe(25,300,12,140);assert.equal(await leftPanel.isVisible(),false);
    await swipe(25,300,140,5);await leftPanel.waitFor({state:"visible"});
    await swipe(150,300,-130,0);await leftPanel.waitFor({state:"hidden"});
    // No attesa artificiale: il close deve liberare subito il lato opposto.
    await swipe(368,300,-140,5);await rightPanel.waitFor({state:"visible"});
    await rightPanel.getByRole("button",{name:"Chiudi pannello"}).click();
    assert.equal(await page.locator("html").evaluate(n=>n.classList.contains("csf-side-open")),false);
    // Touch reali via protocollo Chromium, con più movimenti e hit-testing del browser.
    const cdp=await page.context().newCDPSession(page);
    const realSwipe=async(x,y,dx,dy)=>{
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      for(let j=1;j<=6;j++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*j/6,y:y+dy*j/6}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    };
    await page.evaluate(()=>window.scrollTo(0,0));
    // Le linguette hanno un'etichetta accessibile e sono apribili anche senza swipe.
    for(const [side,panel] of [["left",leftPanel],["right",rightPanel]]){
      const tab=page.locator('.csf-side-swipe[data-side="'+side+'"]');
      await tab.waitFor({state:"visible"});assert.ok((await tab.boundingBox()).width>=12);
      await tab.tap();await panel.waitFor({state:"visible"});
      await panel.getByRole("button",{name:"Chiudi pannello"}).click();
      await panel.waitFor({state:"hidden"});
      assert.equal(await tab.evaluate(n=>document.activeElement===n),false,"Nessun focus touch residuo");
      assert.equal(await tab.evaluate(n=>getComputedStyle(n).outlineStyle),"none");
      assert.equal(await tab.evaluate(n=>n.querySelector(".csf-side-grip").getBoundingClientRect().width),10);
      assert.equal(await tab.evaluate(n=>getComputedStyle(n.querySelector(".csf-side-grip")).backgroundColor),"rgb(18, 59, 128)");
      assert.equal(await tab.evaluate(n=>n.querySelector(".csf-side-grip").getBoundingClientRect().height),40);
      assert.equal(await tab.evaluate(n=>getComputedStyle(n.querySelector(".csf-side-grip"),"::before").content),'""');
      assert.match(await tab.getAttribute("aria-label"),side==="left"?/territorio/:/spazio/);
    }
    // La home deve sempre esporre gli indicatori, anche quando il bordo è occupato.
    for(const [width,height] of [[320,568],[393,852],[430,740]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0));
      const edgePositions=()=>page.locator(".csf-side-swipe").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,width:r.width};}));
      const initial=await edgePositions();
      for(const y of [70,160,240,380,550,800,1200,2500,0]){
        await page.evaluate(y=>window.scrollTo(0,y),y);
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const current=await edgePositions();
        assert.ok(current.every((r,i)=>Math.abs(r.top-initial[i].top)<1&&r.width===initial[i].width),"Linguette stabili durante lo scroll "+width+" "+y);
        assert.ok(Math.abs(current[0].top-current[1].top)<1,"Linguette allineate");
      }
      for(const side of ["left","right"]){
        await page.locator('.csf-side-swipe[data-side="'+side+'"]').waitFor({state:"visible"});
        assert.equal(await page.locator("#csf-quick-"+side).count(),0,"Nessuna scritta laterale aggiuntiva in home");
      }
    }
    await page.setViewportSize({width:393,height:852});
    await page.locator('.csf-side-swipe[data-side="right"]').tap();
    await rightPanel.locator('[data-side-action="radio"]').click();
    assert.equal(await rightPanel.locator('a[href="https://www.radioitalia.it/"]').getAttribute("target"),"_blank");
    assert.equal(await rightPanel.locator('a[href="https://www.m2o.it/webradio/"]').getAttribute("rel"),"noopener noreferrer");
    await rightPanel.getByRole("button",{name:"Chiudi pannello"}).click();
    // Le frecce sono fisse nel margine: verifica il trascinamento nella stessa posizione.
    const areaL=await page.locator('.csf-side-swipe[data-side="left"]').boundingBox();
    const areaR=await page.locator('.csf-side-swipe[data-side="right"]').boundingBox();
    assert.ok(areaL&&areaR,"Fasce touch presenti sullo schermo");
    // Verifica che il pannello inizi a seguire il dito PRIMA del rilascio.
    const x=areaL.x+areaL.width/2,y=areaL.y+30;
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+12,y}]});
    await page.locator(".csf-side-preview").waitFor({state:"visible"});
    const p1=await page.locator(".csf-side-preview").evaluate(n=>n.getBoundingClientRect().right);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+25,y}]});
    const p2=await page.locator(".csf-side-preview").evaluate(n=>n.getBoundingClientRect().right);
    assert.ok(p2>p1,"Anteprima segue il dito");
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await leftPanel.waitFor({state:"visible"});
    assert.equal(await page.locator(".csf-side-preview").count(),0);
    await leftPanel.getByRole("button",{name:"Chiudi pannello"}).click();
    await realSwipe(areaR.x+areaR.width/2,areaR.y+30,-25,2);await rightPanel.waitFor({state:"visible"});
    await rightPanel.getByRole("button",{name:"Chiudi pannello"}).click();
    await realSwipe(areaL.x+areaL.width/2,areaL.y+30,3,100);assert.equal(await leftPanel.isVisible(),false);
    await cdp.detach();
    console.log("OK pannelli laterali: scomparsa, swipe, touch Chromium reale, accesso alternativo, comuni e cronologia.");
    // Community: il dock non deve coprire accesso o chiusura, anche su schermi piccoli.
    for(const [width,height] of [[320,568],[393,852],[430,740]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>window.scrollTo(0,0));
      const tab=await page.locator("#csfc-toggle").boundingBox();
      assert.ok(tab&&tab.x>=0&&tab.x+tab.width<=width&&tab.width>=44&&tab.height>=44,"Community leggibile e accessibile");
      assert.equal(await page.locator("#csfc-toggle").evaluate(el=>getComputedStyle(el).transform),"none","Community orizzontale, non ruotata");
      assert.equal(await page.locator("#csf-community-slot #csfc-toggle").count(),1,"Community integrata nella barra di ricerca");
      const search=await page.locator("#search-input").boundingBox();
      assert.ok(search&&search.x+search.width<=tab.x,"Community non copre la ricerca");
      await page.locator("#csfc-toggle").click();
      const panel=page.locator("#csfc-panel");
      await panel.waitFor({state:"visible"});
      const login=panel.locator("#csfc-admin-login");
      assert.equal(await panel.locator("#csfc-consent").count(),0,"Nessun consenso generico obbligatorio");
      assert.equal(await panel.locator("#csfc-rules-acceptance input[required]").count(),1,"Accettazione delle regole prima della pubblicazione");
      assert.equal(await panel.locator('.csfc-safety a[href$="#cancellazione-account"]').count(),1);
      assert.equal(await panel.locator('.csfc-safety a[href$="#sicurezza-minori"]').count(),1);
      assert.equal(await panel.locator("#csfc-share-email").count(),0,"Nessuna scelta nickname o email");
      assert.ok(await panel.locator("#csfc-email-notice").isVisible(),"Informazioni sulla partecipazione visibili");
      assert.ok(await panel.locator("#csfc-rules-notice a").isVisible(),"Informativa accessibile");
      assert.ok(await login.isHidden(),"Nessun accesso amministratore visibile nella Community ordinaria");
      const safety=panel.locator(".csfc-safety"),safetyBody=safety.locator(".csfc-safety-body"),note=panel.locator(".csfc-note");
      assert.ok(await safetyBody.isHidden(),"Comandi sicurezza nascosti all'apertura");
      const closedNote=await note.boundingBox();
      assert.ok(closedNote&&closedNote.height<=80,"Intestazione sicurezza compatta: "+JSON.stringify(closedNote));
      await safety.locator("summary").click();
      assert.ok(await safetyBody.isVisible(),"Menu sicurezza apribile");
      for(const href of ["#cancellazione-account","#sicurezza-minori"])assert.ok(await safety.locator('a[href$="'+href+'"]').isVisible(),"Accesso alle informazioni obbligatorie");
      assert.ok(await safety.getByRole("button",{name:"Sblocca tutti e mostra i messaggi"}).isVisible());
      const openNote=await note.boundingBox();
      assert.ok(openNote&&openNote.height<=closedNote.height+2,"Menu a comparsa senza sottrarre spazio alla chat");
      await safety.locator("summary").click();
      assert.ok(await safetyBody.isHidden(),"Menu richiudibile");

      // Il tema esplicito deve prevalere sulle preferenze del sistema.
      const themeBefore=await page.locator("html").getAttribute("data-csf-theme");
      for(const [theme,system,expected] of [["light","dark","rgb(234, 240, 250)"],["dark","light","rgb(20, 34, 56)"]]){
        await page.emulateMedia({colorScheme:system});
        await page.evaluate(t=>document.documentElement.dataset.csfTheme=t,theme);
        const geometry=await panel.evaluate(el=>{
          const feed=el.querySelector("#csfc-feed");
          const mock=document.createElement("article");mock.className="csfc-bubble";
          const row=document.createElement("div");row.className="csfc-row";
          const name=document.createElement("strong");name.textContent="Comandante Biscotto in Missione";
          const a=document.createElement("button"),b=document.createElement("button");
          a.type=b.type="button";a.textContent="Elimina";b.textContent="Blocca utente";
          row.append(name,a,b);mock.append(row);feed.append(mock);
          try{
            const r=mock.getBoundingClientRect(),ar=a.getBoundingClientRect(),br=b.getBoundingClientRect(),nr=name.getBoundingClientRect();
            return {bg:getComputedStyle(feed).backgroundColor,buttons:ar.height>=44&&br.height>=44&&Math.abs(ar.top-br.top)<1&&ar.right<=br.left&&br.right<=r.right&&nr.bottom<=ar.top+1};
          }finally{mock.remove();}
        });
        assert.equal(geometry.bg,expected,"Tema chat esplicito "+theme);
        assert.ok(geometry.buttons,"Comandi di moderazione su una riga, separata dal nome, a "+width);
      }
      await page.emulateMedia({colorScheme:null});
      await page.evaluate(t=>{if(t===null)delete document.documentElement.dataset.csfTheme;else document.documentElement.dataset.csfTheme=t;},themeBefore);
      const bounds=await panel.evaluate(el=>{const p=el.getBoundingClientRect(),d=document.querySelector(".mobile-dock").getBoundingClientRect();return {top:p.top,bottom:p.bottom,left:p.left,right:p.right,dock:d.top,width:document.documentElement.clientWidth};});
      assert.ok(bounds.top>=0&&bounds.left>=0&&bounds.right<=bounds.width+1&&bounds.bottom<=bounds.dock,"Community sopra il dock: "+JSON.stringify(bounds));
      await panel.getByRole("button",{name:"Chiudi community"}).click();
      assert.ok(await panel.isHidden());
    }
    await page.setViewportSize({width:393,height:852});

    const acq=page.locator("#events-container details").filter({hasText:"Acquolina in Cena Spettacolo"});
    assert.equal(await acq.count(),1,"Acquolina deve essere presente");
    assert.ok(await acq.evaluate(el=>el.classList.contains("is-featured")),"Acquolina in evidenza");
    assert.ok(await acq.locator("img.event-poster").count(),"Locandina Acquolina presente");
    for(const [titolo,filename] of [["Serataccia Italiana – Carlito's","carlitos-serataccia-2026-11-25.avif"],["La Grande Spaghettata – Lion's","lions-spaghettata-2026-11-26.avif"],["Karaoke di venerdì – Lion's","lions-karaoke-2026-11-27.avif"],["Love Generation 90 – Domus Disco","domus-love-generation-2026-11-28.avif"]]){
      const el=page.locator("#events-container details").filter({hasText:titolo});
      assert.equal(await el.count(),1,titolo+" presente una sola volta");
      assert.ok(await el.evaluate(d=>d.classList.contains("is-featured")),titolo+" in evidenza");
      assert.ok(await el.locator("img.event-poster").count(),titolo+" locandina presente");
    }
    assert.ok(await acq.evaluate(el=>{
      const map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
      const ev=map.get(el.dataset.eventKey);
      const precedenti=Array.from(el.parentElement.querySelectorAll("details")).slice(0,Array.from(el.parentElement.querySelectorAll("details")).indexOf(el)).map(d=>map.get(d.dataset.eventKey)).filter(Boolean);
      return precedenti.every(x=>ordinaEventiAgenda(x,ev)<=0&&
        (giornoAgenda(x)!==giornoAgenda(ev)||distanzaAgenda(x.citta)!==distanzaAgenda(ev.citta)||prioritaMovida(x)<prioritaMovida(ev)||!!x.inEvidenza));
    }),"Acquolina precede gli eventi ordinari a parità di data, distanza e priorità movida");
    await page.clock.setFixedTime(new Date("2026-11-25T12:27:00+01:00"));
    await page.reload();
    const serata=page.locator("#events-container details").filter({hasText:"Serataccia Italiana – Carlito's"});
    await serata.waitFor({state:"visible"});
    assert.equal(await serata.locator(".badge-today").textContent(),"OGGI");
    assert.ok(await serata.evaluate(el=>el.classList.contains("is-featured")&&el.classList.contains("is-today")));
    assert.equal(await serata.evaluate(el=>getComputedStyle(el).borderLeftColor),await page.locator("#events-container details").filter({hasText:"Acquolina in Cena Spettacolo"}).evaluate(el=>getComputedStyle(el).borderLeftColor),"Bordo dorato uniforme");
    await page.clock.setFixedTime(new Date("2026-11-24T18:00:00+01:00"));
    await page.reload();
    await page.locator("#events-container details").first().waitFor();
    assert.ok(await page.locator("#btn-apk-footer").isVisible());
    assert.ok(await page.locator("#btn-add-home").isVisible(),"WebView non nasconde installazione");
    assert.ok(await page.locator("a.csf-play-home").isVisible(),"WebView mostra il collegamento Play anche dopo installazione");
    assert.match(await page.locator("a.csf-play-home").textContent(),/Apri su Google Play/);
    assert.ok(await page.locator("#btn-share-home").isVisible(),"WebView mostra il pulsante Condividi app con testo");
    assert.ok(await page.locator("a.csf-play-footer").isVisible(),"WebView mostra Play nel footer");
    await page.locator("#btn-add-home").click();
    assert.ok(await page.locator("#install-box").isVisible());
    assert.ok(await page.locator("#guide-installed").isVisible(),"WebView già installata");
    assert.ok(await page.locator("a.csf-play-guide").isVisible(),"WebView mostra Play anche nella guida");
    assert.equal(await page.locator('a[href$=".apk"]').count(),0,"Nessun APK nella WebView");
    await page.locator("#close-install-drawer").click();
    assert.equal(await page.locator('a[href$=".apk"]').count(),0,"Nessun download APK nel footer");
    // La presenza reale continua a essere rilevata: il badge compare da due connessioni.
    for(const n of [null,0,1,2,3,7,2,null]){
      await page.evaluate(v=>mostraOnline(v),n);
      assert.equal(await page.locator("#live-pill").isVisible(),Number.isInteger(n)&&n>=2,"Soglia online "+n);
      if(n>=2)assert.equal(await page.locator("#online-users-count").textContent(),String(n));
    }
    // Simula valori pubblici senza contattare Firebase: tutti i badge devono stare sulla stessa riga.
    assert.ok(await page.locator("#csf-views-wait").isVisible(),"Stato del contatore senza connessione ai dati");
    const conteggioOriginale = await page.locator("#event-counter").textContent();
    await page.evaluate(()=>{
      document.getElementById("event-counter").textContent="89 eventi";
      mostraOnline(3);
      document.getElementById("total-views-count").textContent="1381";
      for(const id of ["live-pill","views-pill"])document.getElementById(id).style.display="inline-flex";
    });
    assert.ok(await page.locator("#csf-views-wait").isHidden(),"Il dato ricevuto sostituisce lo stato di attesa");
    for(const width of [320,360,393,430]){
      await page.setViewportSize({width,height:852});
      const badge=await page.locator(".stats-row > span").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,center:r.top+r.height/2};}));
      assert.equal(badge.length,3);
      assert.ok(badge.every(r=>Math.abs(r.center-badge[0].center)<2&&r.left>=0&&r.right<=width),"Contatori a capo o fuori schermo a "+width+" px");
    }
    await page.setViewportSize({width:393,height:852});
    await page.evaluate(originale=>{document.getElementById("event-counter").textContent=originale;for(const id of ["live-pill","views-pill"])document.getElementById(id).style.display="none";},conteggioOriginale);
    assert.ok(await page.locator(".agenda-panel").isHidden());
    for(const width of [320,360,393,430]){
      await page.setViewportSize({width,height:852});
      const actions=await page.locator("#csf-surprise-more, #csf-decide-open").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,top:r.top};}));
      assert.equal(actions.length,2);
      assert.ok(actions.every(r=>r.height>=44&&r.left>=0&&r.right<=width),"Decisione e sorpresa sempre accessibili a "+width);
      assert.ok(Math.abs(actions[0].top-actions[1].top)<2,"Azioni affiancate anche con filtri chiusi");
      assert.ok(await page.locator("#csf-surprise-more").isVisible());
    }
    await page.setViewportSize({width:393,height:852});
    await page.locator("#csf-discovery-options > summary").click();
    assert.ok(await page.locator(".agenda-panel").isVisible());
    for(const width of [320,360,393,430]){
      await page.setViewportSize({width,height:852});
      const layout=await page.evaluate(()=>{
        const rect=id=>{const r=document.getElementById(id).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,height:r.height};};
        const duplicates=["quick-all","quick-weekend","quick-favorites","surprise-me"].map(rect);
        const search=["search-input","csfc-toggle"].map(rect);
        const nav=["btn-home","csf-music-toggle","csf-theme-toggle","btn-share-nav"].map(rect);
        const shortcuts=["btn-add-home","btn-open-venues"].map(rect);
        return {duplicates,search,nav,shortcuts,agenda:document.querySelector(".agenda-panel").getBoundingClientRect().height,w:document.documentElement.clientWidth};
      });
      assert.ok(layout.duplicates.every(r=>r.height===0),"Comandi duplicati visibili a "+width);
      for (const row of [layout.search, layout.nav, layout.shortcuts]) {
        const center = r => r.top + r.height / 2;
        assert.ok(row.every(r=>Math.abs(center(r)-center(row[0]))<2&&r.left>=0&&r.right<=layout.w&&r.height>=44&&r.right-r.left>=44),
          "Comandi non allineati o troppo piccoli a "+width+": "+JSON.stringify(row));
      }
      assert.ok(layout.shortcuts[0].top >= layout.nav[0].top + layout.nav[0].height,
        "Installazione e locali su una riga distinta");
      assert.ok(await page.locator("#csf-surprise-more").isVisible(), "Sorprendimi resta disponibile anche con i filtri aperti");
      assert.ok(layout.agenda<155,"Agenda non compatta a "+width+": "+layout.agenda);
    }
    // La griglia ampia resta leggibile e non cambia l'ordine degli appuntamenti.
    await page.setViewportSize({width:1280,height:900});
    const desktopGrid=await page.locator("#events-container").evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(" ").length,width:el.getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}));
    assert.equal(desktopGrid.columns,2);
    assert.ok(desktopGrid.width>=1000&&!desktopGrid.overflow,"Griglia desktop responsiva");
    await page.setViewportSize({width:1024,height:852});
    const desktopButtons = await page.locator("#quick-all, #quick-weekend, #quick-favorites, #surprise-me").evaluateAll(els => els.map(el => {
      const {x,right,top,height} = el.getBoundingClientRect();
      return {x,right,top,height};
    }));
    assert.ok(desktopButtons.every(r=>Math.abs(r.top-desktopButtons[0].top)<2&&r.x>=0&&r.right<=1024&&r.height>=44),
      "Comandi desktop fuori riga");
    assert.ok(await page.locator(".mobile-dock").isHidden());
    await page.setViewportSize({width:393,height:852});
    const firma = page.locator("#author-signature");
    assert.equal(await firma.count(),1);
    assert.ok(await firma.isVisible());
    assert.match(await firma.textContent(),/© 2026 Che Si Fa Cerignola/);
    assert.match(await firma.textContent(),/Un progetto di Francesco Compierchio/);
    assert.ok(await firma.evaluate(el => el.closest("footer") !== null && el.classList.contains("footer-signature")));
    assert.equal(await page.locator(".author-card, #btn-author-ig, a[href*='francesco_c_92']").count(),0);
    assert.ok((await firma.boundingBox()).height <= 72,"La firma deve restare compatta su mobile");
    assert.equal(await page.locator(".footer-links a:not([data-csf-public-page]):not([href=\"eventi/sport.html\"])").count(),8);
    assert.ok(await page.locator(".footer-links a[href=\"eventi/sport.html\"]").isVisible());
    assert.ok(await page.locator(".footer-links a[href='eventi/hub-capodanno.html']").isVisible());
    const pill=await page.locator("#csf-music-toggle").boundingBox();
    assert.ok(pill&&pill.width>pill.height&&pill.height>=40,"Comando musica orizzontale");
    assert.equal(await page.getByRole("link",{name:"Sicurezza e segnalazioni",exact:true}).getAttribute("href"),"community-privacy.html#sicurezza-minori");
    assert.equal(await page.getByRole("link", {name: "Agenda degli eventi a Cerignola"}).getAttribute("href"), "eventi/cerignola.html");
    assert.equal(await page.getByRole("link", {name: "Serate e locali a Cerignola e dintorni"}).getAttribute("href"), "eventi/hub-serate.html");
    assert.equal(await page.getByRole("link", {name: "Collabora con l’agenda"}).getAttribute("href"), "collabora.html");
    // Decisione assistita: criteri espliciti, nessuna invenzione di prezzo e nessuna modifica al totale.
    const totaleDecisione=await page.locator("#event-counter").textContent();
    await page.evaluate(()=>{
      for(const [titolo,costo] of [["Test decisione gratuita","Ingresso libero"],["Test decisione senza prezzo",""]]){
        tuttiEventiAttivi.push({tipoContenuto:"evento",titolo,costo,citta:"Cerignola",categoria:"Famiglie & Bambini",dataInizio:spostaGiorniISO(oggi,1),dataFine:spostaGiorniISO(oggi,1),dataTesto:"Ore 18:00",luogo:"Locale test",descrizione:"Laboratorio per bambini",fonteUrl:"https://example.test/decisione"});
      }
    });
    await page.locator("#csf-decide-open").click();
    assert.ok(await page.locator("#csf-decision").isVisible());
    await page.locator("#csf-decision-when").selectOption("TOMORROW");
    await page.locator("#csf-decision-company").selectOption("FAMILY");
    await page.locator("#csf-decision-budget").selectOption("0");
    await page.locator("#csf-decision-distance").selectOption("0");
    await page.getByRole("button",{name:"Trova la mia proposta"}).click();
    assert.ok(await page.locator("#csf-decision-result").isVisible());
    assert.ok(await page.evaluate(()=>proposteDecisione.some(x=>x.titolo==="Test decisione gratuita")&&!proposteDecisione.some(x=>x.titolo==="Test decisione senza prezzo")));
    await page.locator("#csf-decision-close").click();
    assert.ok(await page.locator("#csf-decision").isHidden());
    await page.evaluate(()=>{for(let i=tuttiEventiAttivi.length-1;i>=0;i--)if(tuttiEventiAttivi[i].titolo.startsWith("Test decisione "))tuttiEventiAttivi.splice(i,1);renderEventi();});
    assert.equal(await page.locator("#event-counter").textContent(),totaleDecisione);
    // Stasera e città devono comporsi in entrambi gli ordini, senza modificare la grafica.
    const tonightButton=page.locator('[data-smart-filter="TONIGHT"]');
    const nightButton=page.locator('[data-smart-filter="NIGHT"]');
    assert.equal(await nightButton.getAttribute("aria-pressed"), "false");
    assert.equal(await tonightButton.getAttribute("aria-pressed"), "false");
    const inactiveStyle = await nightButton.evaluate(el => getComputedStyle(el).backgroundImage);
    assert.equal(inactiveStyle, "none", "Un filtro serale inattivo non usa il gradiente di selezione");
    const cityButton=page.locator("#filters .filter-btn").filter({hasText:/^Cerignola$/});
    const allFilter=page.locator("#filters .filter-btn").filter({hasText:/^Tutti$/});
    await page.evaluate(()=>{
      tuttiEventiAttivi.push({tipoContenuto:"evento",titolo:"Test filtro serale",citta:"Cerignola",categoria:"Locali & Serate",dataInizio:oggi,dataFine:oggi,dataTesto:"Ore 21:00",luogo:"Locale test",descrizione:"DJ set di prova",fonteUrl:"https://example.test/serata"});
      renderEventi();
    });
    // Regressione Cultura: prima si leggeva una variabile non definita.
    const cultureButton=page.locator('[data-smart-filter="CULTURE"]');
    await page.evaluate(()=>{
      tuttiEventiAttivi.push({tipoContenuto:"evento",titolo:"Test spettacolo teatrale",citta:"Cerignola",categoria:"Teatro & Spettacoli",dataInizio:oggi,dataFine:oggi,dataTesto:"Ore 18:00",luogo:"Teatro test",descrizione:"Spettacolo teatrale di prova",fonteUrl:"https://example.test/teatro"});
      renderEventi();
    });
    const totalePrimaCultura=await page.locator("#event-counter").textContent();
    await cultureButton.click();
    assert.equal(await cultureButton.getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test spettacolo teatrale"}).count(),1);
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test filtro serale"}).count(),0);
    assert.equal(await page.locator("#event-counter").textContent(),totalePrimaCultura);
    await cultureButton.click();
    assert.equal(await cultureButton.getAttribute("aria-pressed"),"false");
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test filtro serale"}).count(),1);
    await page.evaluate(()=>{const i=tuttiEventiAttivi.findIndex(ev=>ev.titolo==="Test spettacolo teatrale");if(i>=0)tuttiEventiAttivi.splice(i,1);renderEventi();});
    for(const order of [[tonightButton,cityButton],[cityButton,tonightButton]]){
      await allFilter.click();
      for(const button of order)await button.click();
      assert.equal(await tonightButton.getAttribute("aria-pressed"),"true");
      assert.ok(await cityButton.evaluate(el=>el.classList.contains("active")));
      assert.equal(await page.locator("#events-container details").filter({hasText:"Test filtro serale"}).count(),1);
      assert.ok(await page.evaluate(()=>{
        const map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
        return [...document.querySelectorAll("#events-container details")].every(el=>{
          const ev=map.get(el.dataset.eventKey);
          return ev&&ev.citta==="Cerignola"&&CsfEventTools.tonight(ev,oggi);
        });
      }));
    }
    await allFilter.click();
    for(const order of [[nightButton,tonightButton],[tonightButton,nightButton]]){
      await allFilter.click();
      for(const button of order)await button.click();
      for(const button of order)assert.equal(await button.getAttribute("aria-pressed"),"true");
      assert.equal(await page.locator("#events-container details").filter({hasText:"Test filtro serale"}).count(),1);
    }
    await allFilter.click();
    // Filtri indipendenti e ricerca recuperabile senza cancellare il termine.
    await page.evaluate(()=>{
      const fixture={tipoContenuto:"evento",titolo:"Test Gospel combinato",citta:"Cerignola",categoria:"Famiglie & Bambini",dataInizio:oggi,dataFine:oggi,dataTesto:"Ore 21:00",luogo:"Sala test",descrizione:"Per famiglie",costo:"Gratis",fonteUrl:"https://example.test/gospel"};
      tuttiEventiAttivi.push(fixture,{...fixture,titolo:"Test Gospel senza prezzo",costo:""},{...fixture,titolo:"Test Gospel altra città",citta:"Trani"});
      renderEventi();
    });
    const familyButton=page.locator('[data-smart-filter="FAMILY"]'),freeButton=page.locator('[data-smart-filter="FREE"]');
    for(const button of [tonightButton,familyButton,cityButton,freeButton])await button.click();
    for(const button of [tonightButton,familyButton,cityButton,freeButton])assert.equal(await button.getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test Gospel combinato"}).count(),1);
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test Gospel senza prezzo"}).count(),0);
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test Gospel altra città"}).count(),0);
    await page.locator("#search-input").fill("Test Gospel altra città");
    await page.locator(".empty-state").waitFor();
    assert.match(await page.locator(".empty-state").textContent(),/0 risultati per.*Test Gospel altra città/);
    const nyCounts=await page.evaluate(()=>[document.getElementById("agenda-new-year").textContent.match(/\d+$/)?.[0],document.getElementById("csf-new-year-count").textContent.match(/^\d+/)?.[0]]);
    assert.equal(nyCounts[0],nyCounts[1]);
    await page.getByRole("button",{name:"Cerca Test Gospel altra città ovunque",exact:true}).click();
    assert.equal(await page.locator("#search-input").inputValue(),"Test Gospel altra città");
    assert.equal(await page.locator("#events-container details").filter({hasText:"Test Gospel altra città"}).count(),1);
    await page.locator("#search-input").fill("");
    await page.evaluate(()=>{for(let i=tuttiEventiAttivi.length-1;i>=0;i--)if(tuttiEventiAttivi[i].titolo.startsWith("Test Gospel "))tuttiEventiAttivi.splice(i,1);renderEventi();});
    await allFilter.click();
    await page.evaluate(()=>{const i=tuttiEventiAttivi.findIndex(ev=>ev.titolo==="Test filtro serale");if(i>=0)tuttiEventiAttivi.splice(i,1);renderEventi();});
    // Capodanno: interpreta anche tutti e tre i termini senza preposizione.
    await page.evaluate(()=>{
      const fixture={tipoContenuto:"evento",titolo:"Capodanno Test CSF",citta:"Cerignola",categoria:"Locali & Serate",dataInizio:dateCapodanno()[0],dataFine:dateCapodanno()[0],dataTesto:"Ore 21:00",luogo:"Sala test",descrizione:"Festa di Capodanno",costo:"Prezzo su richiesta",fonteUrl:"https://example.test/ny"};
      tuttiEventiAttivi.push(fixture,{...fixture,titolo:"Capodanno Test CSF Foggia",citta:"Foggia",costo:"Gratuito su prenotazione"},{...fixture,titolo:"Capodanno Test CSF fuori data",dataInizio:spostaGiorniISO(fixture.dataInizio,-1),dataFine:spostaGiorniISO(fixture.dataInizio,-1),costo:"Gratis"});
      renderEventi();
    });
    const searchNY=page.locator("#search-input");
    await searchNY.fill("capodanno gratis cerignola");
    await page.locator(".empty-state").waitFor();
    assert.match(await page.locator("#csf-search-context").textContent(),/Capodanno.*Gratis.*Cerignola/i);
    assert.match(await page.locator(".empty-state").textContent(),/Nessun evento di Capodanno con ingresso gratuito confermato a Cerignola/i);
    assert.match(await page.locator(".empty-state").textContent(),/Capodanno Test CSF/);
    await page.getByRole("button",{name:/Vedi i .* eventi di Capodanno a Cerignola/}).click();
    assert.equal(await page.locator("#events-container details").filter({hasText:"Capodanno Test CSF fuori data"}).count(),0);
    assert.equal(await page.locator("#events-container details").filter({hasText:"Capodanno Test CSF"}).count(),1);
    await searchNY.fill("capodanno gratis cerignola");
    await page.locator(".empty-state").waitFor();
    await page.getByRole("button",{name:"Vedi Capodanno gratis entro 50 km"}).click();
    assert.equal(await page.locator("#events-container details").filter({hasText:"Capodanno Test CSF Foggia"}).count(),1);
    assert.equal(await page.locator("#events-container details").filter({hasText:"Capodanno Test CSF fuori data"}).count(),0);
    assert.equal(await page.evaluate(()=>CsfEventTools.prezzo({costo:"Gratuito su prenotazione"}).min),0);
    assert.equal(await page.evaluate(()=>CsfEventTools.prezzo({costo:"Prezzo su richiesta"}).min),null);
    await searchNY.fill("");
    await page.evaluate(()=>{for(let i=tuttiEventiAttivi.length-1;i>=0;i--)if(tuttiEventiAttivi[i].titolo.startsWith("Capodanno Test CSF"))tuttiEventiAttivi.splice(i,1);renderEventi();});
    await allFilter.click();
    // Una data oltre la settimana deve essere consultabile e mostrare solo eventi di quel giorno.
    await page.locator("#agenda-future-date").fill("2026-12-31");
    assert.ok(await page.locator("#events-container details").filter({hasText:"Capodanno in Piazza"}).count(),"Evento futuro già presente");
    assert.equal(await page.locator("#agenda-future-date").inputValue(),"2026-12-31");
    assert.ok(await page.locator("#agenda-selected-info").isVisible());
    assert.match(await page.locator("#csf-options-status").textContent(),/31/);
    await page.locator("#clear-selected-date").click();
    await page.locator("#dock-weekend").click();
    // L'accesso stagionale resta visibile anche con il pannello date chiuso.
    await page.locator("#csf-discovery-options").evaluate(el=>el.open=false);
    const capodannoRapido=page.locator("#csf-new-year-shortcut");
    assert.ok(await capodannoRapido.isVisible(),"Capodanno accessibile direttamente dalla home");
    const shortcutsLayout=await page.evaluate(()=>{
      const a=document.querySelector("#csf-discovery-options").getBoundingClientRect();
      const b=document.querySelector("#csf-new-year-shortcut").getBoundingClientRect();
      return {a:{top:a.top,right:a.right,height:a.height},b:{top:b.top,left:b.left,height:b.height}};
    });
    assert.ok(Math.abs(shortcutsLayout.a.top-shortcutsLayout.b.top)<2&&shortcutsLayout.a.right<=shortcutsLayout.b.left&&shortcutsLayout.a.height>=44&&shortcutsLayout.b.height>=44,"Data e Capodanno affiancati");
    const popupCapodanno=[];
    const rilevaPopupCapodanno=async d=>{popupCapodanno.push(d.message());await d.dismiss();};
    page.on("dialog",rilevaPopupCapodanno);
    await capodannoRapido.click();
    page.off("dialog",rilevaPopupCapodanno);
    assert.deepEqual(popupCapodanno,[],"Capodanno cambia periodo senza popup");
    assert.equal(await capodannoRapido.getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#agenda-new-year").getAttribute("aria-pressed"),"true");
    {
      const shownCount=await page.locator("#events-container details").count();
      const totalCount=await page.evaluate(()=>eventiCapodanno(tuttiEventiAttivi,...dateCapodanno()).length);
      assert.equal(await page.locator("#csf-new-year-count").textContent(),shownCount+(shownCount===1?" evento":" eventi")+(shownCount!==totalCount?" su "+totalCount:""));
    }
    await page.locator("#csf-discovery-options").evaluate(el=>el.open=true);
    assert.ok(await page.locator("#events-container details").filter({hasText:"Regiohotel Manfredi"}).count(),"Cenoni e pranzi di Capodanno");
    assert.ok(await page.locator("#events-container details").filter({hasText:"Capodanno in Piazza"}).count(),"Include feste in piazza");
    for(const title of ["Capodanno 2027 in piazza a Bari","Antonio Losacco Band – Music Live di Capodanno"]){
      const card=page.locator("#events-container details").filter({hasText:title});
      assert.equal(await card.count(),1,"Bari: "+title);
    }
    assert.ok(await page.evaluate(()=>tuttiEventiAttivi.filter(ev=>ev.citta==="Bari").length===2&&tuttiEventiAttivi.filter(ev=>ev.citta==="Bari").every(ev=>ev.locandinaUrl==="https://www.nataleabari.it/wp-content/uploads/2026/12/Social-Natale-a-Bari_hero-verticale-scaled.png"&&eventoCapodanno(ev,...dateCapodanno()))),"Bari: due concerti pubblici e grafica ufficiale della rassegna");
    assert.ok(await page.locator("#events-container details").filter({hasText:"Capodanno al Curci"}).count(),"Include spettacoli specifici di Capodanno");
    for(const titolo of ["Cenerentola 301","Mario Schifano e gli altri","Christmas Wonderland"]){
      assert.equal(await page.locator("#events-container details").filter({hasText:titolo}).count(),0,"Esclude intervalli generici: "+titolo);
    }
    assert.ok(await page.evaluate(()=>{
      const [start,end]=dateCapodanno(),map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
      const shown=[...document.querySelectorAll("#events-container details")].map(el=>map.get(el.dataset.eventKey));
      return shown.length>0&&shown.every(ev=>eventoCapodanno(ev,start,end))&&Number(document.getElementById("agenda-new-year").textContent.split("·").pop().trim())===shown.length;
    }),"Conteggio coerente con gli eventi specifici");
    assert.ok(await page.evaluate(()=>{
      const [start,end]=dateCapodanno();
      return eventoCapodanno({titolo:"Veglione di San Silvestro",descrizione:"Cena con DJ set",dataInizio:start},start,end)&&eventoCapodanno({titolo:"Veglione di Capodanno",descrizione:"Concerto e brindisi",dataInizio:start,dataFine:end},start,end)&&eventoCapodanno({titolo:"Pranzo di Capodanno",dataInizio:end},start,end)&&eventoCapodanno({titolo:"NYE DJ Set",dataInizio:start},start,end)&&!eventoCapodanno({titolo:"Mostra natalizia",dataInizio:"2026-12-06",dataFine:end},start,end)&&!eventoCapodanno({titolo:"Capodanno",dataInizio:start,dataFine:"2027-01-07"},start,end);
    }),"Classificazione tematica e date precise");
    await cityButton.click();
    assert.ok(await page.locator("#events-container details").filter({hasText:"La Notte di Hermes"}).count(),"Hermes a Cerignola");
    assert.equal(await page.locator("#events-container details").filter({hasText:"Menù di Capodanno – Ossobuco"}).count(),0,"Ossobuco: giorno non confermato, fuori dal filtro Capodanno");
    assert.ok(await page.evaluate(()=>tuttiEventiAttivi.some(ev=>ev.titolo.includes("Menù di Capodanno – Ossobuco"))),"Ossobuco rimane nell’agenda generale");
    {
      const shownCount=await page.locator("#events-container details").count();
      const totalCount=await page.evaluate(()=>eventiCapodanno(tuttiEventiAttivi,...dateCapodanno()).length);
      assert.equal(await page.locator("#csf-new-year-count").textContent(),shownCount+(shownCount===1?" evento":" eventi")+(shownCount!==totalCount?" su "+totalCount:""));
    }
    await allFilter.click();
    await page.locator("#clear-selected-date").click();
    assert.equal(await page.locator("#agenda-date-buttons button").count(),7);
    assert.equal(await page.locator("#sort-events").count(),0,"Ordinamento manuale eliminato");
    const ordinati=await page.evaluate(()=>{
      const map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
      return [...document.querySelectorAll("#events-container details")].map(el=>map.get(el.dataset.eventKey)).filter(ev=>ev&&ev.tipoContenuto!=="esperienza");
    });
    assert.ok(await page.evaluate(()=>{
      const map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
      const rows=[...document.querySelectorAll("#events-container details")].map(el=>map.get(el.dataset.eventKey)).filter(ev=>ev&&ev.tipoContenuto!=="esperienza");
      const prioritaria=ev=>comuneAgenda(ev.citta)==="cerignola"&&giornoAgenda(ev)<=spostaGiorniISO(oggi,3);
      const evento=illuminandiaInVetrinaHome(rows,oggi);
      const normali=rows.filter(ev=>ev!==evento);
      return (!evento||rows[0]===evento)&&normali.every((ev,i)=>i===0||Number(prioritaria(normali[i-1]))>Number(prioritaria(ev))||
        (prioritaria(normali[i-1])===prioritaria(ev)&&giornoAgenda(normali[i-1])<=giornoAgenda(ev)));
    }),"In Esplora priorità locale invariata, salvo la sola scelta editoriale Illuminandia");
    assert.ok(ordinati.length>0);
    const vetrinaTemporanea=await page.evaluate(()=>{
      const day="2027-01-02", fixture=(titolo,citta,inEvidenza,dataInizio=day,dataFine=day,tipoContenuto="evento",luogo="Locale prova")=>({titolo,citta,inEvidenza,dataInizio,dataFine,tipoContenuto,luogo});
      const rows=[fixture("Cerignola oggi","Cerignola",false),fixture("Cerignola domani","Cerignola",true,"2027-01-03","2027-01-03"),fixture("Altra gita in evidenza","Polignano a Mare",true),fixture("Illuminandia – Le avventure di Pinocchio","Monopoli",true,"2026-12-05","2027-01-24","evento","Piazza Vittorio Emanuele II"),fixture("Altra locandina in evidenza","Alberobello",true)];
      return {prima:rows.map(e=>e.titolo),dopo:portaIlluminandiaInVetrinaHome(rows,day).map(e=>e.titolo),scaduta:portaIlluminandiaInVetrinaHome(rows,"2027-01-25").map(e=>e.titolo),primaRichiesta:portaIlluminandiaInVetrinaHome(rows,"2027-01-01").map(e=>e.titolo),senzaEvidenza:portaIlluminandiaInVetrinaHome(rows.map(e=>({...e,inEvidenza:false})),day).map(e=>e.titolo),monopoli:distanzaAgenda("Monopoli"),polignano:distanzaAgenda("Polignano a Mare"),alberobello:distanzaAgenda("Alberobello")};
    });
    assert.deepEqual(vetrinaTemporanea.dopo,["Illuminandia – Le avventure di Pinocchio",...vetrinaTemporanea.prima.filter(x=>x!=="Illuminandia – Le avventure di Pinocchio")],"Solo Illuminandia come prima scheda, ordine degli altri preservato");
    assert.deepEqual(vetrinaTemporanea.scaduta,vetrinaTemporanea.prima,"Nessuna precedenza dopo il 24 gennaio");
    assert.deepEqual(vetrinaTemporanea.primaRichiesta,vetrinaTemporanea.prima,"Eccezione limitata alla richiesta del 2 gennaio");
    assert.deepEqual(vetrinaTemporanea.senzaEvidenza,vetrinaTemporanea.prima,"Rispetta rimozione evidenza");
    assert.deepEqual([vetrinaTemporanea.monopoli,vetrinaTemporanea.polignano,vetrinaTemporanea.alberobello],[122.356,114.513,124.321]);
    const esitoOrdine=await page.evaluate(()=>{
      const fixture=(titolo,citta,dataInizio,inEvidenza=false,tipoContenuto="evento")=>({titolo,citta,dataInizio,inEvidenza,tipoContenuto});
      const items=[
        fixture("Z Foggia","Foggia","2032-01-03",true),
        fixture("A Barletta","Barletta","2032-01-03"),
        fixture("Z Cerignola","Cerignola","2032-01-03"),
        fixture("A Orta Nova","Orta Nova","2032-01-03"),
        fixture("Z Stornara","Stornara","2032-01-03"),
        fixture("Prima data","Foggia","2032-01-02"),
        fixture("In evidenza","Cerignola","2032-01-03",true),
        fixture("Domani","Cerignola","2032-01-04",true),
        fixture("Sconosciuto","Località sconosciuta","2032-01-03"),
        fixture("Esperienza","Cerignola","2032-01-01",true,"esperienza")
      ];
      return {ordine:items.sort(ordinaEventiAgenda).map(ev=>ev.titolo),
        inCorso:giornoAgenda({dataInizio:"2026-06-27",dataFine:"2032-01-03"},"2032-01-02")==="2032-01-02",
        ordineInCorso:[{titolo:"Evento lungo",citta:"Foggia",dataInizio:"2026-06-27",dataFine:"2032-01-03"},{titolo:"Oggi a Cerignola",citta:"Cerignola",dataInizio:oggi,dataFine:oggi}].sort(ordinaEventiAgenda)[0].titolo,
        alias:distanzaAgenda("Canosa")===distanzaAgenda("Canosa di Puglia"),
        tutti:[...CINTURA_25_KM,...CINTURA_50_KM].every(c=>distanzaAgenda(c)<Number.MAX_SAFE_INTEGER)};
    });
    assert.deepEqual(esitoOrdine.ordine,["Prima data","In evidenza","Z Cerignola","Z Stornara","A Orta Nova","A Barletta","Z Foggia","Sconosciuto","Domani","Esperienza"]);
    const evidenzaGiornoSport=await page.evaluate(()=>{
      const day="2032-01-03", fixture=(titolo,citta,dataInizio,inEvidenza=false,tipoContenuto="evento")=>({titolo,citta,categoria:"Sport",dataInizio,dataFine:dataInizio,inEvidenza,tipoContenuto});
      const items=[fixture("Sport Cerignola","Cerignola",day),fixture("Gara nazionale","Foggia",day,true),
        fixture("Sport domani","Cerignola","2032-01-04",true),fixture("Esperienza","Cerignola",day,true,"esperienza")];
      return {esplicito:[...items].sort((a,b)=>ordinaEventiAgenda(a,b,day,true)).map(e=>e.titolo),
        esplora:[...items].sort((a,b)=>ordinaEventiAgenda(a,b,day)).map(e=>e.titolo)};
    });
    assert.deepEqual(evidenzaGiornoSport.esplicito,["Gara nazionale","Sport Cerignola","Sport domani","Esperienza"]);
    assert.deepEqual(evidenzaGiornoSport.esplora,["Sport Cerignola","Gara nazionale","Sport domani","Esperienza"]);
    assert.ok(esitoOrdine.alias&&esitoOrdine.tutti,"Distanze presenti per le località supportate");
    assert.ok(esitoOrdine.inCorso);
    assert.equal(esitoOrdine.ordineInCorso,"Oggi a Cerignola","Un evento di lunga durata fuori città non scavalca Cerignola oggi");
    const movida=await page.evaluate(()=>{
      const fixture=(titolo,citta,categoria,luogo,dataInizio="2032-01-03",dataTesto="Ore 21:00",inEvidenza=false)=>({titolo,citta,categoria,luogo,dataInizio,dataFine:dataInizio,dataTesto,inEvidenza});
      const items=[
        fixture("A mostra","Cerignola","Attività diurne","Museo","2032-01-03","Ore 21:00",true),
        fixture("Z DJ set","Cerignola","Locali & Serate","ADE rooftop"),
        fixture("Karaoke","Stornara","Locali & Serate","Pub"),
        fixture("A teatro","Stornara","Teatro & Spettacoli","Teatro"),
        fixture("A ieri","Foggia","Attività diurne","Piazza","2032-01-02"),
        fixture("A concerto","Andria","Musica & Concerti","Spazio Duende"),
        fixture("Z live music","Andria","Musica & Concerti","Pub"),
        fixture("Pranzo","Cerignola","Locali & Serate","Ristorante","2032-01-03","Ore 13:00")
      ];
      return {order:items.sort(ordinaEventiAgenda).map(e=>e.titolo),vetrina:items.filter(serataMovida).map(e=>e.titolo)};
    });
    assert.deepEqual(movida.order,["A ieri","Z DJ set","A mostra","Pranzo","Karaoke","A teatro","A concerto","Z live music"]);
    assert.deepEqual(movida.vetrina,["Z DJ set","Karaoke"],"La categoria Serate non include Musica & Concerti non riclassificati");
    assert.ok(await page.evaluate(()=>{
      const map=new Map(tuttiEventiAttivi.map(ev=>[chiaveEvento(ev),ev]));
      const visibili=[...document.querySelectorAll("#events-container details")].map(el=>map.get(el.dataset.eventKey)).filter(Boolean);
      return visibili.every((ev,i)=>i===0||ordinaEventiAgenda(visibili[i-1],ev)<=0);
    }),"La UI rispetta la stessa regola di ordinamento");
    const sorpresaAperta=()=>page.evaluate(()=>{
      const key=document.getElementById("csf-surprise-result").dataset.eventKey;
      const scheda=document.activeElement.closest("#events-container details[open]");
      return scheda?.dataset.eventKey===key && scheda.getBoundingClientRect().top>=0 &&
        scheda.getBoundingClientRect().top<innerHeight;
    });
    await page.locator("#csf-surprise-more").click();
    const hostSorpresa=page.locator("#csf-surprise-result");
    assert.ok(await hostSorpresa.isVisible());
    assert.ok(await sorpresaAperta(),"Sorprendimi apre la proposta e la porta in vista al primo tocco");
    const primaSorpresa=await hostSorpresa.getAttribute("data-event-key");
    assert.match(await page.locator("#csf-surprise-reason").textContent(),/oggi|prossimi 7 giorni|entro 14 giorni/i);
    assert.ok(await page.locator("#csf-surprise-open").isVisible());
    if(await page.locator("#csf-surprise-next").isEnabled()){
      await page.locator("#csf-surprise-next").click();
      assert.ok(await sorpresaAperta(),"Anche la proposta successiva si apre subito");
      assert.notEqual(primaSorpresa,await hostSorpresa.getAttribute("data-event-key"),"Sorprendimi non ripete subito");
    }
    assert.ok(await hostSorpresa.isVisible());
    await page.locator("#search-input").fill("Cosa fare nel weekend a Cerignola?");
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container details")).some(el=>el.textContent.includes("Il Sabato di ADE")));
    await page.waitForFunction(()=>document.getElementById("csf-search-context")?.textContent.includes("Weekend · Cerignola"));
    assert.match(await page.locator("#csf-search-context").textContent(),/Weekend · Cerignola/);
    await page.locator("#search-input").fill("Discoteche a Trani sabato sera");
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#events-container details")).some(el=>el.textContent.includes("APHELION CLUB")));
    assert.ok(await page.locator("#events-container details").filter({hasText:"APHELION CLUB"}).count());
    await page.waitForFunction(()=>document.getElementById("csf-search-context")?.textContent.includes("Sabato · Trani · Discoteche e DJ set · Sera"));
    assert.match(await page.locator("#csf-search-context").textContent(),/Sabato · Trani · Discoteche e DJ set · Sera/);
    // Annullamento della sola ricerca: nessun reset delle preferenze e nessun cambio al totale.
    const totalePrimaRicerca=await page.locator("#event-counter").textContent();
    await page.getByRole("button",{name:"Cancella ricerca"}).click();
    assert.equal(await page.locator("#search-input").inputValue(),"");
    assert.ok(await page.locator("#csf-clear-search").isHidden());
    assert.ok(await page.locator("#csf-search-context").isHidden());
    assert.equal(await page.locator("#event-counter").textContent(),totalePrimaRicerca);
    assert.ok(await page.locator("#search-input").evaluate(el=>document.activeElement===el));
    await page.locator("#search-input").fill("evento-inesistente-zzyyx");
    await page.locator(".empty-state").waitFor();
    await page.getByRole("button",{name:"Mostra tutte le proposte"}).click();
    assert.equal(await page.locator("#search-input").inputValue(),"");
    await page.locator("#search-input").fill("Il Sabato di ADE");
    await page.waitForFunction(()=>document.querySelectorAll("#events-container details").length===1);
    const card = page.locator("#events-container details").filter({hasText:"Il Sabato di ADE"});
    await card.first().waitFor(); assert.equal(await card.count(),1);
    await card.locator("summary").click();
    assert.ok(await card.evaluate(el => el.open));
    await page.evaluate(()=>renderEventi());
    assert.ok(await card.evaluate(el => el.open), "La scheda aperta deve sopravvivere al rendering");
    await card.locator(".favorite-toggle").click();
    await page.locator("#search-input").fill("ricercasenzarisultati");
    await page.locator("#dock-saved").click();
    assert.equal(await page.locator("#search-input").inputValue(),"");
    assert.equal(await page.locator("#events-container details").count(),1);
    await page.reload(); await page.locator("#events-container details").first().waitFor();
    await page.locator("#dock-saved").click();
    assert.equal(await page.locator("#events-container details").count(),1);
    await page.locator("#dock-weekend").click();
    assert.ok(await page.locator("#weekend-share").isVisible());
    assert.ok(await page.locator("#events-container details").filter({hasText:"Il Sabato di ADE"}).count());
    await page.locator("#btn-segnala-evento").click();
    assert.ok(await page.locator("#modal-segnala").isVisible());
    assert.ok(await page.locator("#form-segnalazione-pubblica").isHidden());
    await page.locator("#seg-gestore").click();
    assert.ok(await page.locator("#form-segnalazione-pubblica").isVisible());
    assert.equal(await page.locator("#btn-invia-segnalazione").textContent(),"Invia per verifica");
    const richiestaApprovazione = await page.evaluate(async () => {
      const richiesta = {titolo:"Evento professionale di prova"};
      return inviaRichiestaProfessionale({ref:percorso=>({push:dati=>({percorso,dati})})}, richiesta);
    });
    assert.deepEqual(richiestaApprovazione,{percorso:"segnalazioniDaApprovare",dati:{titolo:"Evento professionale di prova"}});
    assert.ok(await page.locator("#seg-dati-evento").isHidden(),"Prima scelta: locandina, non modulo lungo");
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),"none");
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector("#modal-segnala .modal-box")).overscrollBehaviorY),"none");
    assert.ok(await page.locator("#seg-contatto").evaluate(el=>el.required));
    await page.locator("#btn-invia-segnalazione").click();
    assert.match(await page.locator("#seg-invio-esito").textContent(),/Nome dell’evento/);
    assert.match(await page.locator("#seg-invio-esito").textContent(),/Dichiarazione/);
    assert.equal(await page.locator("#seg-titolo").getAttribute("aria-invalid"),"true");
    assert.ok(await page.locator("#seg-social-testo").isVisible(),"Anche il gestore può importare i dati del post");
    await page.locator("#seg-indietro").click();
    await page.locator("#seg-social").click();
    assert.ok(await page.locator("#seg-rapida").isVisible());
    assert.equal(await page.locator("#quick-invia").textContent(),"Confermo e invio");
    assert.match(await page.locator("#seg-rapida").textContent(),/non organizzare né rappresentare/);
    await page.locator("#quick-area-gestori").click();
    assert.ok(await page.locator("#form-segnalazione-pubblica").isVisible());
    assert.ok(await page.locator("#seg-rapida").isHidden());
    assert.ok(await page.locator("#seg-contatto").evaluate(el=>el.required));
    await page.locator("#seg-indietro").click();
    await page.locator("#seg-social").click();
    assert.ok(await page.locator("#seg-rapida").isVisible());
    assert.ok(await page.locator("#form-segnalazione-pubblica").isHidden());
    await page.locator("#quick-invia").click();
    assert.match(await page.locator("#quick-esito").textContent(),/Manca la prova/);
    // OCR sintetico e database simulato: nessuna segnalazione reale.
    const decoded=await page.evaluate(()=>{
      const fixture="FESTA DELLA MUSICA\nPiazza Duomo\nCerignola\nsabato 3 gennaio\n21:30";
      const full=completaBozzaLocandina(fixture,"2032-01-02",["Cerignola","Foggia"]);
      const ambiguous=completaBozzaLocandina(fixture+"\n22:30","2032-01-02",["Cerignola","Foggia"]);
      const stale=completaBozzaLocandina(fixture.replace("3 gennaio","3 gennaio 2025"),"2032-01-02",["Cerignola","Foggia"]);
      return {full,ambiguous,stale};
    });
    assert.equal(decoded.full.titolo,"FESTA DELLA MUSICA");
    assert.equal(decoded.full.luogo,"Piazza Duomo");
    assert.equal(decoded.full.citta,"Cerignola");
    assert.equal(decoded.full.dataInizio,"2032-01-03");
    assert.equal(decoded.full.dataTesto,"21:30");
    assert.equal(decoded.ambiguous.dataTesto,"");
    assert.equal(decoded.stale.dataInizio,"");
    await page.evaluate(()=>{
      quickImage="data:image/jpeg;base64,AAAA";
      quickDraft={titolo:"Evento isolato di prova",luogo:"Piazza Test",citta:"Cerignola",dataInizio:"2032-01-03",dataTesto:"",descrizione:""};
      showQuickDraft();
    });
    assert.deepEqual(await page.locator("#quick-fields [data-quick-field]:visible").evaluateAll(els=>els.map(x=>x.dataset.quickField)),["dataTesto"]);
    await page.locator("#quick-data-dataTesto").fill("21:30");
    await page.evaluate(()=>{showQuickDraft();});
    assert.equal(await page.locator("#quick-fields [data-quick-field]:visible").count(),0);
    await page.evaluate(()=>{
      window.__quickTestDb=dbGlobal;
      window.__quickTestPushes=[];
      dbGlobal={ref:path=>({push:item=>{window.__quickTestPushes.push({path,item});return Promise.reject({code:"permission-denied"});}})};
    });
    await page.locator("#quick-invia").click();
    await page.waitForFunction(()=>document.getElementById("quick-esito").classList.contains("report-error"));
    assert.doesNotMatch(await page.locator("#quick-esito").textContent(),/Inviata con successo/);
    await page.evaluate(()=>{dbGlobal={ref:path=>({push:item=>{window.__quickTestPushes.push({path,item});return Promise.resolve();}})};});
    await page.locator("#quick-invia").click();
    await page.locator("#quick-esito.report-success").waitFor({state:"visible"});
    assert.match(await page.locator("#quick-esito").textContent(),/Inviata con successo/);
    assert.ok(await page.evaluate(()=>{const calls=window.__quickTestPushes;dbGlobal=window.__quickTestDb;delete window.__quickTestDb;delete window.__quickTestPushes;return calls.length===2&&calls.every(x=>x.path==="segnalazioniDaApprovare"&&x.item.descrizione==="Evento isolato di prova presso Piazza Test, Cerignola."&&x.item.dataTesto==="Ore 21:30");}));
    // Formati brevi, intervalli e sede nota: non inventare dati ambigui.
    const extra=await page.evaluate(()=>{
      const cities=["Cerignola","Foggia"],today="2032-01-02";
      const full=completaBozzaLocandina("CONCERTO DI CAPODANNO\nPiazza Duomo\nCerignola\n3 GEN\n18:00 – 20:00",today,cities);
      const short=completaBozzaLocandina("CONCERTO\n03/01\n21:30",today,cities);
      const ambiguous=completaBozzaLocandina("CONCERTO\n03/01\n04/01\n21:30",today,cities);
      const rows=[{luogo:"Sala Aurora",citta:"Cerignola"}];
      const known=integraSedeNota({},"Sala Aurora",rows,cities);
      const unknown=integraSedeNota({},"Sala Aurora",[...rows,{luogo:"Sala Aurora",citta:"Foggia"}],cities);
      return {full,short,ambiguous,known,unknown};
    });
    assert.equal(extra.full.dataInizio,"2032-01-03");
    assert.equal(extra.full.dataTesto,"18:00");
    assert.equal(extra.short.dataInizio,"2032-01-03");
    assert.equal(extra.ambiguous.dataInizio,"");
    assert.deepEqual(extra.known,{luogo:"Sala Aurora",citta:"Cerignola"});
    assert.deepEqual(extra.unknown,{});
    // Il pulsante di invio immediato è un consenso esplicito; non inviare la bozza incompleta.
    await page.evaluate(()=>{
      window.__quickAutoDb=dbGlobal;window.__quickAutoRead=readQuickImage;
      window.__quickAutoCompress=CsfQuick.compress;window.__quickAutoCount=0;
      dbGlobal={ref:path=>({push:item=>{if(path!=="segnalazioniDaApprovare")throw Error("path");window.__quickAutoCount++;return Promise.resolve();}})};
      CsfQuick.compress=async()=>"data:image/jpeg;base64,AAAA";
      readQuickImage=async()=>({titolo:"Concerto sintetico",luogo:"Sala Aurora",citta:"Cerignola",dataInizio:"2032-01-03",dataTesto:""});
    });
    const autoPhoto={name:"locandina.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=","base64")};
    const choose=async()=>{const chooser=page.waitForEvent("filechooser");await page.locator("#quick-upload-send").click();await (await chooser).setFiles(autoPhoto);};
    await choose();
    await page.waitForFunction(()=>!quickBusy&&!quickDetails.hidden);
    assert.deepEqual(await page.locator("#quick-fields [data-quick-field]:visible").evaluateAll(els=>els.map(x=>x.dataset.quickField)),["dataTesto"]);
    assert.equal(await page.evaluate(()=>window.__quickAutoCount),0);
    await page.evaluate(()=>{readQuickImage=async()=>({titolo:"Concerto sintetico",luogo:"Sala Aurora",citta:"Cerignola",dataInizio:"2032-01-03",dataTesto:"21:30"});});
    await choose();
    await page.locator("#quick-esito.report-success").waitFor({state:"visible"});
    assert.equal(await page.evaluate(()=>window.__quickAutoCount),1);
    await page.evaluate(()=>{dbGlobal=window.__quickAutoDb;readQuickImage=window.__quickAutoRead;CsfQuick.compress=window.__quickAutoCompress;delete window.__quickAutoDb;delete window.__quickAutoRead;delete window.__quickAutoCompress;delete window.__quickAutoCount;});
    await page.locator("#quick-indietro").click();
    await page.locator("#seg-gestore").click();
    assert.ok(await page.locator("#seg-contatto").evaluate(el=>el.required));
    assert.equal(await page.locator("#seg-descrizione").evaluate(el=>el.required),false);
    assert.ok(await page.locator("#seg-autorizzato").evaluate(el=>el.required&&!el.checked));
    assert.ok(await page.locator("#seg-descrizione").isHidden());
    await page.locator("#seg-altri-dati summary").click();
    assert.ok(await page.locator("#seg-descrizione").isVisible());
    await page.locator("#seg-altri-dati summary").click();
    await page.locator("#modal-segnala .modal-box").evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.locator("#btn-chiudi-modale").click({trial:true});
    await page.locator("#btn-chiudi-modale").click();
    await page.locator("#btn-segnala-evento").click();
    assert.ok(await page.locator("#form-segnalazione-pubblica").isHidden());
    await page.locator("#seg-community").click();
    assert.ok(await page.locator("#modal-segnala").isHidden());
    assert.equal(await page.locator("#csfc-toggle").getAttribute("aria-expanded"),"true");
    await page.locator("#csfc-panel").getByRole("button",{name:"Chiudi community"}).click();
    assert.ok(await page.locator("#csf-consent").isHidden(), "Nessuna richiesta automatica di consenso");
    assert.equal(await page.evaluate(()=>window.CsfMetrics.allowed()),false);
    await page.locator("#csf-consent-settings").click();
    assert.ok(await page.locator("#csf-consent").isVisible());
    await page.locator("#csf-consent-no").click();
    await page.waitForFunction(() => localStorage.getItem("csf_statistiche_consent_v1")==="no");
    await page.locator("#events-container details").first().waitFor();
    assert.ok(await page.locator("#csf-consent").isHidden());
    await page.goto("http://127.0.0.1:8765/index.html?segnala=1&luogo=Locale%20Test&citta=Cerignola");
    assert.ok(await page.locator("#modal-segnala").isVisible());
    assert.equal(await page.locator("#seg-luogo").inputValue(),"Locale Test");
    assert.equal(await page.locator("#seg-citta").inputValue(),"Cerignola");
    const chrome=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"});
    chrome.on("pageerror",e=>errors.push(e.message));
    await chrome.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    await chrome.addInitScript(()=>{
      window.__csfMusicAttempts=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        if(this.id==="csf-music-audio")window.__csfMusicAttempts.push({state:document.readyState,src:this.src,activated:navigator.userActivation.hasBeenActive});
        return play.apply(this,args);
      };
      const proto=window.AudioBufferSourceNode?.prototype;
      if(!proto)return;
      const start=proto.start;
      proto.start=function(...args){
        if(this.buffer)window.__csfAudio={duration:this.buffer.duration,channels:this.buffer.numberOfChannels,loop:this.loop};
        return start.apply(this,args);
      };
    });
    await chrome.goto("http://127.0.0.1:8765/index.html");
    await chrome.locator("#events-container details").first().waitFor();
    assert.ok(await chrome.evaluate(()=>window.__csfMusicAttempts.some(a=>a.state==="loading"&&!a.activated)),"Tentativo autoplay immediato prima di SDK e interazione");
    assert.ok(await chrome.locator("#install-box").isHidden());
    assert.ok(await chrome.locator("#btn-add-home").isVisible());
    await chrome.emulateMedia({reducedMotion:"no-preference"});
    await chrome.evaluate(()=>document.addEventListener("pointerup",()=>{
      const wave=document.querySelector(".csf-liquid-wave");
      window.__waveOnTouch=wave?getComputedStyle(wave).pointerEvents:null;
    },{once:true}));
    await chrome.locator(".hero h1").tap();
    assert.equal(await chrome.evaluate(()=>window.__waveOnTouch),"none","Onda anche su testo non interattivo, senza intercettare i tocchi");
    await chrome.waitForFunction(()=>!document.querySelector(".csf-liquid-wave"));
    await chrome.waitForFunction(()=>document.getElementById("csf-music-toggle")?.dataset.musicState==="playing");
    await chrome.waitForFunction(()=>document.getElementById("csf-music-audio")?.duration>100);
    const activeMusicIds=JSON.parse(await readFile("audio/playlist-v2.json","utf8")).tracks.map(t=>t.id);
    assert.ok(await chrome.locator("#csf-music-audio").evaluate((a,ids)=>!a.paused&&!a.loop&&a.duration>100&&ids.some(id=>new URL(a.src).pathname==="/audio/"+id+".mp3"),activeMusicIds),"Playlist locale con registrazioni complete, senza loop del singolo brano");
    await chrome.locator("#csf-music-toggle").click();
    assert.equal(await chrome.locator("#csf-music-toggle").getAttribute("aria-pressed"),"false");
    assert.equal(await chrome.evaluate(()=>localStorage.getItem("csf_music_v1")),"off");
    await chrome.emulateMedia({reducedMotion:"reduce"});
    await chrome.locator(".hero h1").tap();
    assert.equal(await chrome.locator(".csf-liquid-wave").count(),0,"Rispetta movimento ridotto");
    await chrome.emulateMedia({reducedMotion:"no-preference"});
    await chrome.waitForFunction(()=>document.documentElement.classList.contains("csf-page-arrive"));
    assert.equal(await chrome.locator("#btn-add-home .nav-tool-copy strong").textContent(),"Installa app");
    assert.match(await chrome.locator("#btn-add-home .nav-tool-copy small").textContent(),/iPhone/);
    assert.equal(await chrome.locator("#btn-open-venues .nav-tool-copy strong").textContent(),"Storie dei locali");
    assert.match(await chrome.locator("#btn-open-venues .nav-tool-copy small").textContent(),/Instagram/);
    assert.ok(await chrome.locator("#btn-share-nav svg").isVisible());
    assert.equal(await chrome.locator("#btn-share-nav").getAttribute("aria-label"),"Condividi app");
    await chrome.locator("#btn-share-nav").click();
    const shareMenu=chrome.locator("#csf-share-dialog");
    await shareMenu.waitFor({state:"visible"});
    const waShare=await shareMenu.getByRole("link",{name:"WhatsApp",exact:true}).getAttribute("href");
    assert.match(waShare,/^https:\/\/wa\.me\//);
    assert.ok(decodeURIComponent(waShare).includes("https://chesifacerignola.it/"),"Condivisione app: dominio ufficiale");
    assert.ok(!decodeURIComponent(waShare).includes("francescocompierchio.github.io"),"Nessun vecchio dominio nel messaggio");
    assert.ok(decodeURIComponent(waShare).includes("https://play.google.com/store/apps/details?id=com.francescocompierchio.chesifacerignola"),"Condivisione app: link Play ufficiale e sito iPhone");
    const migrationLinks=await chrome.evaluate(()=>{
      const old="https://francescocompierchio.github.io/che-si-fa-cerignola/eventi/weekend.html?vista=weekend#evento=1";
      const foreign="https://francescocompierchio.github.io/altro/";
      return [linkCondivisioneTracciato(old,"whatsapp"),csfLinkPaginaTracciato(old,"telegram"),linkCondivisioneTracciato(foreign,"whatsapp"),csfLinkPaginaTracciato(foreign,"telegram")];
    });
    for(const link of migrationLinks.slice(0,2)){
      const u=new URL(link);assert.equal(u.origin,"https://chesifacerignola.it");assert.equal(u.pathname,"/eventi/weekend.html");assert.equal(u.searchParams.get("vista"),"weekend");assert.equal(u.hash,"#evento=1");assert.equal(u.searchParams.get("utm_campaign"),"condivisione_weekend");
    }
    for(const link of migrationLinks.slice(2))assert.equal(link,"https://francescocompierchio.github.io/altro/");
    assert.ok(!decodeURIComponent(waShare).includes("?installa=1"),"I nuovi link condivisi non aprono il pannello");
    assert.match(await shareMenu.getByRole("link",{name:"Telegram",exact:true}).getAttribute("href"),/^https:\/\/t\.me\/share\/url/);
    assert.match(await shareMenu.getByRole("link",{name:"Apri Messenger",exact:true}).getAttribute("href"),/^https:\/\/www\.messenger\.com\//);
    assert.ok(await shareMenu.getByRole("button",{name:"Messenger · copia messaggio",exact:true}).isVisible());
    assert.equal(await shareMenu.locator('a[href*="facebook.com/sharer"]').count(),0,"Nessun post pubblico Facebook al posto di Messenger");
    assert.ok(await shareMenu.getByRole("button",{name:"Instagram Direct · copia messaggio",exact:true}).isVisible());
    assert.match(await shareMenu.getByRole("link",{name:"Apri Direct",exact:true}).getAttribute("href"),/^https:\/\/www\.instagram\.com\/direct\/inbox\//);
    await shareMenu.getByRole("button",{name:"Chiudi"}).click();
    await chrome.locator("#btn-share-home").click();
    await shareMenu.waitFor({state:"visible"});
    const homeShare=decodeURIComponent(await shareMenu.getByRole("link",{name:"WhatsApp",exact:true}).getAttribute("href"));
    assert.ok(homeShare.includes("https://play.google.com/store/apps/details?id=com.francescocompierchio.chesifacerignola")&&homeShare.includes("https://chesifacerignola.it/"),"Condividi app sotto la ricerca include entrambi i link");
    await shareMenu.getByRole("button",{name:"Chiudi"}).click();
    await chrome.locator("#btn-add-home").click();
    assert.ok(await chrome.locator("#install-guide").isVisible());
    assert.ok(await chrome.locator("#btn-apk-top").isHidden(),"Nessun secondo pulsante di installazione");
    assert.equal(await chrome.locator('a[href$=".apk"]').count(),0,"Installazione browser senza APK");
    await chrome.locator("#close-install-drawer").click();
    assert.ok(await chrome.locator("#install-box").isHidden());
    for(const width of [320,360,393,430]){
      await chrome.setViewportSize({width,height:852});
      assert.ok(await chrome.locator(".top-nav-inner").evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Barra strumenti fuori schermo a "+width);
      const shortcuts=await chrome.locator(".nav-shortcuts :is(.nav-tool,.csf-play-home)").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,right:r.right,top:r.top,height:r.height,width:r.width};}));
      assert.equal(shortcuts.length,4,"Google Play, Condividi, guida e locali");
      assert.ok(shortcuts.every(r=>r.x>=0&&r.right<=width&&r.height>=44&&r.width>=44),"Area tocco o larghezza insufficiente a "+width);
      const rows=width<360?[shortcuts.slice(0,2),shortcuts.slice(2)]:[shortcuts];
      for(const row of rows){
        for(let i=1;i<row.length;i++){
          const left=row[i-1],right=row[i];
          assert.ok(Math.abs((left.top+left.height/2)-(right.top+right.height/2))<2,"Riga non allineata a "+width);
          assert.ok(right.x-left.right>=8,"Comandi troppo ravvicinati a "+width);
        }
      }
      if(rows.length===2)assert.ok(shortcuts[2].top>=shortcuts[0].top+shortcuts[0].height,"Righe dei comandi sovrapposte a "+width);
    }
    await chrome.setViewportSize({width:393,height:852});
    const searchTop=await chrome.locator("#search-input").evaluate(el=>el.getBoundingClientRect().top);
    await chrome.locator("#btn-open-venues").click();
    assert.ok(await chrome.locator("#venues-drawer").evaluate(el=>el.classList.contains("open")));
    for(const theme of ["light","dark"]){
      const initial=await chrome.locator("html").getAttribute("data-csf-theme");
      if(initial!==theme){await chrome.locator("#btn-close-venues").click();await chrome.locator("#csf-theme-toggle").click();await chrome.locator("#btn-open-venues").click();}
      for(const selector of ["#btn-open-venues","#venues-drawer","#venues-drawer .venue-card","#venues-drawer .btn-ig"]){
        assert.match(await chrome.locator(selector).first().evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/,"Instagram colorato in "+theme+": "+selector);
      }
    }
    await chrome.locator("#btn-close-venues").click();await chrome.locator("#csf-theme-toggle").click();await chrome.locator("#btn-open-venues").click();
    for(const [name,handle] of [["Hermes Club","hermesclub_official"],["Alfredo Pizza e Cucina","alfredo_pizzaecucina"],["Saint Patrick","saint_patrick_barletta"],["Santo Graal","santograaltrani"],["Minami Restaurant & Lounge","minamilounge"]]){
      const venue=chrome.locator("#venues-list .venue-card").filter({has:chrome.locator(".venue-name",{hasText:name})});
      assert.equal(await venue.count(),1,"Scheda locale unica: "+name);
      assert.equal(await venue.getByRole("link",{name:"Storie / profilo",exact:true}).getAttribute("href"),"https://www.instagram.com/"+handle+"/");
    }
    const groupCities=await chrome.locator(".venues-city-group").evaluateAll(els=>els.map(e=>e.dataset.city));
    assert.equal(groupCities[0],"cerignola");
    assert.ok(groupCities.length>=20,"Copertura territoriale con gruppi per comune");
    assert.ok(await chrome.evaluate(cities=>cities.every((c,i)=>!i||distanzaAgenda(cities[i-1])<=distanzaAgenda(c)),groupCities),"Distanza non decrescente");
    await chrome.locator("#venues-only-ig").check();
    assert.equal(await chrome.locator(".venue-card").count(),await chrome.locator(".venue-card a.btn-ig").count(),"Solo profili Instagram documentati");
    await chrome.locator("#venues-city").selectOption("orta nova");
    assert.ok(await chrome.locator(".venue-card").filter({hasText:"Broadway Music Pub"}).count());
    assert.equal(await chrome.locator(".venues-city-group").count(),1);
    await chrome.locator("#venues-city").selectOption("");
    await chrome.locator("#venues-only-ig").uncheck();
    await chrome.locator("#venues-census").check();
    assert.ok(await chrome.locator(".venue-card").filter({hasText:"Bar Royal"}).count());
    await chrome.locator("#venues-census").uncheck();
    await chrome.locator("#venues-search").fill("Trani");
    assert.ok(await chrome.locator("#venues-list .venue-card").filter({hasText:"Santo Graal"}).count());
    await chrome.locator("#venues-search").fill("");

    assert.equal(await chrome.locator("#search-input").evaluate(el=>el.getBoundingClientRect().top),searchTop,"Il pannello non deve spostare la homepage");
    await chrome.locator("#btn-close-venues").click();
    assert.equal(await chrome.locator("#btn-open-venues").getAttribute("aria-expanded"),"false");
    await chrome.reload();
    await chrome.locator("#events-container details").first().waitFor();
    await chrome.locator("#events-container details").first().locator("summary").click();
    assert.equal(await chrome.locator("#csf-music-toggle").getAttribute("data-music-state"),"off","Preferenza audio conservata dopo reload e tocco");
    assert.ok(await chrome.locator("#install-box").isHidden(),"Non mostrare una seconda sezione dopo apertura evento");
    await chrome.goto("http://127.0.0.1:8765/index.html?installa=1&utm_source=whatsapp");
    await chrome.locator("#events-container details").first().waitFor();
    assert.ok(await chrome.locator("#install-box").isHidden(),"I vecchi link aprono direttamente la home");
    assert.equal(await chrome.evaluate(()=>new URL(location.href).searchParams.has("installa")),false);
    assert.equal(await chrome.evaluate(()=>new URL(location.href).searchParams.get("utm_source")),"whatsapp");
    await chrome.locator("#btn-add-home").click();
    assert.ok(await chrome.locator("#install-guide").isVisible());
    await chrome.evaluate(()=>{const e=new Event("beforeinstallprompt");e.prompt=async()=>{window.__promptInvoked=true;};e.userChoice=Promise.resolve({outcome:"accepted"});window.dispatchEvent(e);});
    await chrome.locator("#btn-native-install").click();
    assert.ok(await chrome.evaluate(()=>window.__promptInvoked));
    await chrome.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
    assert.ok(await chrome.locator("#install-box").isHidden());
    assert.ok(await chrome.locator("#home-shortcut").isVisible(),"Controllo accessibile anche dopo appinstalled");
    await chrome.locator("#btn-add-home").click();
    assert.ok(await chrome.locator("#guide-installed").isVisible());
    await chrome.locator("#close-install-drawer").click();
    assert.equal(await chrome.locator('a[href$=".apk"]').count(),0,"PWA installata senza download APK");
    await chrome.close();
    const social=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram"});
    social.on("pageerror",e=>errors.push(e.message));
    await social.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    await social.goto("http://127.0.0.1:8765/index.html?installa=1");
    await social.locator("#events-container details").first().waitFor();
    assert.ok(await social.locator("#install-box").isHidden(),"Anche Instagram apre la home");
    await social.locator("#btn-add-home").click();
    assert.ok(await social.locator("#guide-social").isVisible());
    assert.equal(await social.locator('a[href$=".apk"]').count(),0,"Nessun APK nel browser social");
    // Il pannello installazione è modale: chiuderlo prima di interagire col footer.
    await social.locator("#close-install-drawer").click();
    assert.ok(await social.locator("#install-box").isHidden());
    assert.ok(await social.locator("#csf-consent").isHidden());
    assert.equal(await social.evaluate(()=>window.CsfMetrics.allowed()),false);
    await social.locator("#csf-consent-settings").click();
    await social.locator("#csf-consent-yes").click();
    await social.waitForFunction(()=>localStorage.getItem("csf_statistiche_consent_v1")==="yes" && window.CsfMetrics?.allowed());
    await social.locator("#csf-consent").waitFor({state:"hidden"});
    assert.ok(await social.locator("#install-box").isHidden(),"La scelta del consenso non deve riaprire il pannello Home");
    await social.locator("#csf-consent-settings").click();
    await social.locator("#csf-consent-no").click();
    await social.waitForFunction(()=>localStorage.getItem("csf_statistiche_consent_v1")==="no" && !window.CsfMetrics?.allowed());
    await social.close();
    await verificaPianoESeguiti(browser, errors);
    verificaIdentitaEventi();
    await verificaScadenzaNotturni(browser);
    await verificaScadenzaCapodanno(browser);
    await verificaPrimoRendering(browser);
    await verificaStaseraCerignola(browser, errors);
    await verificaAgendaPubblica(browser);
    await verificaScadenzaListeStatiche(browser);
    await verificaFiltriListeStatiche(browser);
    await verificaSport(browser);
    await verificaAnalytics(browser);
    await verificaVisualizzazioniPeriodi(browser);
    await verificaAutoplayRotazione();
    await verificaInstallazioneIphone(browser);
    await verificaModerazionePagina(browser);
    await verificaCambioAnno(browser);
    await verificaLinkEventoNellApp(browser);
    await verificaAnteprimeLocandine(browser);
    assert.deepEqual(errors,[]);
    console.log("OK: avvio, ricerca, scheda, preferiti persistenti, weekend, modulo, consenso.");
  } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});

async function verificaVillaggi(browser){
  const elenco=[
    {titolo:"Villaggio di Babbo Natale",citta:"Canosa di Puglia",luogo:"Via Alcide De Gasperi",dataTesto:"Ore 18:00"},
    {titolo:"Inaugurazione del Villaggio di Babbo Natale",citta:"Cerignola",luogo:"PalaDileo",dataTesto:"Taglio del nastro alle ore 20:30",costo:"Gratuito"}
  ].map(e=>({tipoContenuto:"evento",categoria:"Famiglie & Bambini",dataInizio:"2026-12-12",dataFine:"2026-12-12",descrizione:"Villaggio natalizio per le famiglie.",...e}));
  elenco.push({...elenco[1],titolo:"Natale al Borgo Antico",luogo:"Via Chiesa Madre",dataInizio:"2026-12-13",dataFine:"2026-12-17",dataTesto:"Inaugurazione 13 dicembre ore 20:30",descrizione:"Presepe vivente nel Borgo Antico."});
  for(const width of [360,1280]){
    const p=await browser.newPage({viewport:{width,height:840},timezoneId:"Europe/Rome",serviceWorkers:"block"});
    try{
      await p.clock.setFixedTime(new Date("2026-12-12T14:15:00+01:00"));
      await p.route("**/*",r=>{
        const u=new URL(r.request().url());
        if(u.origin==="https://chesifacerignola.it"&&["/event-page.js","/agenda.css","/agenda-ui.js"].includes(u.pathname))
          return r.fulfill({path:u.pathname.slice(1)});
        if(u.origin!=="http://127.0.0.1:8765")return r.abort();
        if(u.pathname==="/eventi/agenda.json")return r.fulfill({json:elenco});
        if(u.pathname==="/esperienze.json")return r.fulfill({json:[]});
        return r.continue();
      });
      await p.goto("http://127.0.0.1:8765/index.html");
      const input=p.locator("#search-input"),cards=p.locator("#events-container details[data-event-key]");
      for(const q of ["Villaggio di Babbo Natale","Natàle Babbo Villagio","Inaugurazione Villaggio"]){
        await input.fill(q);
        await p.waitForFunction(t=>document.querySelector("#csf-active-filters").textContent.includes(t),q);
        assert.equal(await cards.count(),q.startsWith("Inaugurazione")?1:2);
        assert.match(await cards.first().innerText(),/20:30/);
        assert.match(await cards.first().innerText(),/Cerignola/);
        if(await cards.count()===2)assert.match(await cards.last().innerText(),/18:00/);
      }
      assert.match(await p.evaluate(()=>creaTestoICS(tuttiEventiAttivi.find(e=>e.citta==="Cerignola"))),/DTSTART:20261212T193000Z/);
      await input.fill("Natale al Borgo Antico");
      await p.waitForFunction(()=>document.querySelector("#csf-active-filters").textContent.includes("Natale al Borgo Antico"));
      await p.evaluate(()=>proponiSorpresa());
      const programma=await p.locator("#csf-surprise-reason").innerText();
      assert.match(programma,/programma su più giorni.*Inaugurazione 13 dicembre ore 20:30/s);
      assert.doesNotMatch(programma,/orario da verificare/);
      await input.fill("Risultatoassente");
      await p.locator(".empty-state").waitFor();
      await p.evaluate(()=>proponiSorpresa());
      assert.match(await p.locator("#csf-surprise-reason").innerText(),/Risultatoassente/);
      await p.locator("#csf-surprise-reset").click();
      assert.equal(await input.inputValue(),"");
      assert.ok(await p.locator("#csf-surprise-open").isVisible());
      await p.evaluate(()=>document.querySelector("#csf-decide-open").click());
      for(const [name,value] of [["company","FAMILY"],["budget","0"],["distance","0"]])await p.locator("#csf-decision-"+name).selectOption(value);
      await p.getByRole("button",{name:"Trova la mia proposta"}).click();
      assert.match(await p.locator("#csf-decision-result").innerText(),/20:30/);
      await p.goto("http://127.0.0.1:8765/eventi/weekend.html");
      const status=p.locator("header #csf-music-toggle .csf-music-status");
      await status.waitFor();
      assert.ok(await status.evaluate(el=>el.offsetHeight<26&&el.getBoundingClientRect().right<=innerWidth));
    }finally{await p.close();}
  }
  console.log("OK Villaggi, ricerca e refuso, ICS, Sorprendimi, Decidi e musica su mobile e desktop.");
}

async function verificaGuidaAndroid(browser){
  for(const width of [360,432]){
    const p=await browser.newPage({viewport:{width,height:width===360?740:936},isMobile:true,hasTouch:true,serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 16; wv) Chrome/140 Mobile CSFAndroid/1.4"});
    try{
      const url="http://127.0.0.1:8765/";
      await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
      await p.goto(url+"?vista=weekend");
      assert.ok(await p.locator("#csf-tour").isHidden());
      await p.goto(url);
      const tour=p.locator("#csf-tour"),back=()=>p.evaluate(()=>window.csfAndroidBack());
      assert.ok(await tour.isVisible());
      assert.ok(await p.evaluate(()=>document.querySelector(".stats-row").getBoundingClientRect().bottom<=document.querySelector("#csf-tour").getBoundingClientRect().top));
      await p.locator("#tour-skip").click();
      await p.reload();
      assert.ok(await tour.isHidden());
      await p.locator("#btn-add-home").click();
      await p.locator("#tour-replay").click();
      await p.addStyleTag({content:"html{font-size:200%!important}"});
      for(let n=1;n<=4;n++){
        assert.equal(await p.locator("#tour-step").innerText(),"Guida · "+n+" di 4");
        assert.ok(await tour.evaluate(t=>t.scrollWidth<=t.clientWidth));
        assert.equal(await p.locator("#tour-next").textContent(),n===4?"Inizia":"Avanti");
        await p.locator("#tour-next").evaluate(b=>b.scrollIntoView({block:"center",behavior:"instant"}));
        await p.locator("#tour-next").click();
      }
      await p.reload();
      assert.ok(await tour.isHidden());
      await p.locator('[data-smart-filter="FREE"]').click();
      await p.locator("#csf-decide-open").click();
      assert.equal(await back(),"handled");
      assert.ok(await p.locator("#csf-decision").isHidden());
      assert.equal(await p.locator('[data-smart-filter="FREE"]').getAttribute("aria-pressed"),"true");
      assert.equal(await back(),"handled");
      assert.equal(await back(),"confirm");
      await p.locator("#events-container details summary").first().evaluate(s=>s.click());
      assert.equal(await back(),"handled");
      assert.equal(await p.locator("#events-container details[open]").count(),0);
      await p.locator("#btn-add-home").click();
      await p.locator("#tour-confirm-exit").uncheck();
      assert.equal(await back(),"handled");
      await p.reload();
      assert.equal(await back(),"exit");
    }finally{await p.close();}
  }
}

async function verificaVigilia(browser){
  const base="http://127.0.0.1:8765/";
  for(const viewport of [{width:393,height:852},{width:1280,height:800}]){
    const p=await browser.newPage({viewport,serviceWorkers:"block"});
    try{
      await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      // Fixture delle date storiche: il ciclo dopo mezzanotte le rimuove legittimamente dall'archivio.
      // Si mantengono le stesse asserzioni e si aggiungono soltanto i record assenti nel feed di prova.
      const storico=[
        {"titolo":"Vigilia al Baraonda – Capri Band e DJ set","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Gio 24 Dic 2026 · Ore 11:00–21:00","luogo":"Baraonda","costo":"","inEvidenza":true,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Dante’s Christmas Fest – La Vigilia in via Dante","citta":"Foggia","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Ore 11:00–19:30","luogo":"Via Dante","costo":"","inEvidenza":false,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Vigilia in musica – Bar Gorizia e Jamie Lewis","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Gio 24 Dic 2026 · Dalle ore 11:30","luogo":"Bar Gorizia; tappe in città","costo":"","inEvidenza":true,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Vigilia con Narrow","citta":"Barletta","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Gio 24 Dic 2026 · Ore 11:30","luogo":"Caffè Letterario","costo":"Consulta la fonte","tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Vigilia da Bubbles","citta":"Trani","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Gio 24 Dic 2026 · Ore 12:00","luogo":"Bubbles","costo":"Consulta la fonte","tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Black & Blues – Concerto della Vigilia con la Caffetteria Goodness","citta":"Andria","categoria":"Musica & Concerti","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Ore 14:30–16:30","luogo":"Via Spaventa – Caffetteria Goodness","costo":"","inEvidenza":false,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Deeza DJ Set – Vigilia di Natale","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Gio 24 Dic 2026 · Ore 19:00","luogo":"Piazza Mezza Luna","costo":"Prezzo da verificare","inEvidenza":true,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Xmas in Plaza","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-24","dataFine":"2026-12-24","dataTesto":"Giovedì 24 dicembre 2026 · evento diurno, orario non comunicato","luogo":"Caffè Plaza","costo":"Non comunicato","inEvidenza":false,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"New Concept – Boiler Room di Natale all’ADE","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-25","dataFine":"2026-12-25","dataTesto":"Ore 23:00","luogo":"ADE - Rooftop & Luxury Space","costo":"Ingresso libero","inEvidenza":true,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"La Notte di Hermes – Cenone di Capodanno 2027","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-31","dataFine":"2027-01-01","dataTesto":"Gio 31 Dic 2026 · Orario da confermare","luogo":"Hermes Club","costo":"Prezzo non indicato · Contattare il locale","inEvidenza":false,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Shadow & Gold – Gran Galà di Capodanno 2027 – ADE","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-31","dataFine":"2027-01-01","dataTesto":"Gio 31 Dic 2026 · Cenone e DJ set · Orario di ingresso da confermare","luogo":"ADE - Rooftop & Luxury Space","costo":"Prezzo non indicato · Contattare il locale","inEvidenza":true,"tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"},
        {"titolo":"Natale a Palazzo – Escape room della Befana","citta":"Cerignola","categoria":"Famiglie & Bambini","dataInizio":"2027-01-05","dataFine":"2027-01-05","dataTesto":"Mar 05 Gen 2027 · Orario da confermare","luogo":"Palazzo Fornari","costo":"Non specificato nella fonte","tipoContenuto":"evento","fonteUrl":"https://example.test/fixture","descrizione":"Gioco alla vigilia dell’Epifania."},
        {"titolo":"Evento di collaudo del 23 dicembre","citta":"Cerignola","categoria":"Locali & Serate","dataInizio":"2026-12-23","dataFine":"2026-12-23","dataTesto":"Ore 18:00","luogo":"Sede di collaudo","costo":"Prezzo da verificare","tipoContenuto":"evento","fonteUrl":"https://example.test/fixture"}
      ];
      const corrente=require("../eventi/agenda.json");
      const chiave=e=>[e.titolo,e.citta,e.dataInizio].join("|");
      const presenti=new Set(corrente.map(chiave));
      const archivio=[...corrente,...storico.filter(e=>!presenti.has(chiave(e)))];
      await p.route("**/eventi/agenda.json*",r=>r.fulfill({contentType:"application/json",body:JSON.stringify(archivio)}));
      await p.clock.setFixedTime(new Date("2026-12-23T09:00:00+01:00"));
      await p.goto(base);
      await p.locator("#events-container details").first().waitFor();
      assert.ok(await p.locator("#csf-vigilia-summary").isHidden(),"La home non ripete il box Vigilia");
      assert.ok(await p.locator("#csf-vigilia-nearby").isHidden(),"Alternative solo nella ricerca pertinente");
      assert.equal(await p.locator(".csf-new-year-hub-link:visible").count(),1,"Una sola guida visibile");
      assert.equal(await p.locator(".csf-new-year-hub-link:visible").innerText(),"Guida Capodanno ›");
      assert.equal(await p.locator(".csf-new-year-hub-link:visible").getAttribute("href"),"eventi/hub-capodanno.html");
      if(viewport.width<=600){
        const spazi=await p.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const cap=rect("#csf-new-year-shortcut"),guida=rect(".csf-new-year-hub-mobile"),titolo=rect("#csf-events-title"),sorpresa=rect("#csf-surprise-more"),decidi=rect("#csf-decide-open");
          return {gap:Math.min(titolo.top,guida.top)-cap.bottom,azioni:sorpresa.top-Math.max(titolo.bottom,guida.bottom),altezze:[sorpresa.height,decidi.height],guida:guida.height,stessaRiga:Math.abs((titolo.top+titolo.bottom)-(guida.top+guida.bottom))<=4,sovrapposte:titolo.right>guida.left||Math.max(titolo.bottom,guida.bottom)>Math.min(sorpresa.top,decidi.top)};
        });
        assert.ok(!spazi.sovrapposte&&spazi.stessaRiga,"Home mobile: guida e titolo affiancati senza sovrapporsi alle azioni");
        assert.ok(spazi.gap<=8&&spazi.azioni<=4,"Home mobile: rimossa la riga vuota della guida");
        assert.ok(spazi.guida>=28&&spazi.altezze.every(h=>h>=44),"Guida e pulsanti restano comodamente selezionabili");
      }else{
        const spazi=await p.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const cap=rect("#csf-new-year-shortcut"),guida=rect(".csf-new-year-hub-mobile"),titolo=rect("#csf-events-title"),decidi=rect("#csf-decide-open");
          return {gap:Math.min(titolo.top,guida.top,decidi.top)-cap.bottom,stessaRiga:Math.abs((titolo.top+titolo.bottom)-(decidi.top+decidi.bottom))<=4&&Math.abs((guida.top+guida.bottom)-(decidi.top+decidi.bottom))<=4,sovrapposte:titolo.right>guida.left||guida.right>decidi.left,altezza:decidi.height};
        });
        assert.ok(spazi.stessaRiga&&!spazi.sovrapposte&&spazi.gap<=18&&spazi.altezza>=44,"Desktop: guida, titolo e Decidi su una sola riga "+JSON.stringify(spazi));
        assert.equal(await p.locator(".discovery-actions .csf-nav-icon").count(),4);
        for(const y of [900,1600,2500]){
          await p.evaluate(y=>scrollTo(0,y),y);
          await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const barra=await p.evaluate(()=>{const n=document.querySelector(".top-nav").getBoundingClientRect(),b=document.querySelector(".discovery-toolbar").getBoundingClientRect(),btn=document.querySelector("#quick-publish").getBoundingClientRect();return {nav:n.bottom,top:b.top,bottom:b.bottom,btnTop:btn.top,btnBottom:btn.bottom,pos:getComputedStyle(document.querySelector(".discovery-toolbar")).position,hit:document.elementFromPoint(btn.x+btn.width/2,btn.y+btn.height/2)?.closest("button")?.id};});
          assert.ok(barra.pos==="sticky"&&Math.abs(barra.nav-barra.top)<=2&&barra.btnTop>=barra.top&&barra.btnBottom<=barra.bottom&&barra.hit==="quick-publish","Barra desktop visibile e cliccabile durante lo scroll "+JSON.stringify(barra));
        }
        await p.locator("#quick-publish").click();assert.ok(await p.locator("#modal-segnala").isVisible());
        await p.locator("#btn-chiudi-modale").click();assert.ok(await p.locator("#modal-segnala").isHidden());
        await p.evaluate(()=>scrollTo(0,0));
      }
      const temaIniziale=await p.evaluate(()=>document.documentElement.dataset.csfTheme);
      for(const tema of ["light","dark"]){
        await p.evaluate(t=>document.documentElement.dataset.csfTheme=t,tema);
        const colore=await p.locator("#events-container details.is-featured").first().evaluate(e=>({sfondo:getComputedStyle(e).backgroundImage,testo:getComputedStyle(e).color,bordo:getComputedStyle(e).borderColor}));
        const normale=await p.locator("#events-container details:not(.is-featured)").first().evaluate(e=>getComputedStyle(e).backgroundImage);
        assert.match(colore.sfondo,/rgb\(21, 88, 79\)/,"Petrolio e smeraldo in entrambi i temi");
        assert.match(await p.locator("#csf-featured-night").evaluate(e=>getComputedStyle(e).backgroundImage),/rgb\(21, 88, 79\)/,"Banner coordinato con le schede in evidenza");
        assert.notEqual(colore.sfondo,normale);assert.equal(colore.testo,"rgb(247, 249, 255)");
        assert.equal(colore.bordo,"rgb(222, 184, 110)");
      }
      await p.evaluate(t=>document.documentElement.dataset.csfTheme=t,temaIniziale);
      const primaScheda=p.locator("#events-container details").first();
      assert.ok(await primaScheda.locator(".meta-top").isVisible());
      assert.ok(await primaScheda.locator(".csf-card-city").isHidden());
      await primaScheda.locator("summary").click({position:{x:12,y:12}});
      assert.ok(await primaScheda.locator(".csf-card-city").isVisible());
      const night=p.locator('[data-smart-filter="NIGHT"]'),tonight=p.locator('[data-smart-filter="TONIGHT"]'),free=p.locator('[data-smart-filter="FREE"]');
      const colore=loc=>loc.evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(await colore(night),await colore(free));assert.equal(await colore(tonight),await colore(free));
      await night.click();assert.equal(await night.getAttribute("aria-pressed"),"true");
      assert.equal(await p.locator(".csf-new-year-hub-link:visible").count(),1,"La guida resta accessibile con filtro attivo");
      await p.waitForFunction(()=>getComputedStyle(document.querySelector('[data-smart-filter="NIGHT"]')).backgroundColor!==getComputedStyle(document.querySelector('[data-smart-filter="FREE"]')).backgroundColor,null,{timeout:3000});
      assert.notEqual(await colore(night),await colore(free));
      await p.goto(base+"?vista=oggi&utm_source=collaudo");
      await p.locator("#events-container details").first().waitFor();
      assert.equal(new URL(p.url()).searchParams.get("vista"),"oggi");
      await p.locator("#btn-home").click();
      assert.equal(new URL(p.url()).searchParams.has("vista"),false);
      assert.equal(new URL(p.url()).searchParams.get("utm_source"),"collaudo");
      await p.goto(base+"?q=vigilia%20cerignola");
      await p.locator("#events-container details").filter({hasText:"Xmas in Plaza"}).waitFor();
      assert.match(await p.locator("#csf-search-context").innerText(),/Vigilia di Natale.*24 dicembre.*Cerignola/);
      assert.equal(await p.locator("#events-container details").filter({hasText:"Escape room della Befana"}).count(),0);
      assert.equal(await p.locator("#csf-vigilia-summary").innerText(),"Vigilia di Natale a Cerignola · 24 dicembre");
      assert.doesNotMatch(await p.locator("#csf-vigilia-summary").innerText(),/un solo|attualmente pubblicati/i);
      assert.ok(await p.locator("#csf-vigilia-nearby").isVisible());
      if(await p.locator("#events-container details").count()<=2){
        assert.ok(await p.locator("#csf-local-report").isVisible());
        await p.locator("#csf-local-report-open").click();
        assert.ok(await p.locator("#seg-rapida").isVisible());
        assert.ok(await p.locator("#quick-foto").isVisible());
        await p.locator("#btn-chiudi-modale").click();
      }
      for(const city of ["Andria","Trani","Barletta","Foggia"])assert.ok(await p.locator("#csf-vigilia-nearby").getByRole("link",{name:new RegExp("^"+city+":")}).count());
      assert.equal(await p.getByRole("link",{name:"Capodanno 2027 a Cerignola e dintorni",exact:true}).getAttribute("href"),"eventi/hub-capodanno.html");
      // Il feed reale può avere una descrizione che non ripete la parola "vigilia".
      // La ricerca deve interpretare la data del 5 gennaio, anche senza quella parola.
      const vigiliaBefana=await p.evaluate(()=>{const q=intentoRicercaAgenda("vigilia befana cerignola",["Cerignola"]);return {data:q.data,parole:q.parole,epifania:q.epifania};});
      assert.equal(vigiliaBefana.data,"2027-01-05");
      assert.ok(vigiliaBefana.epifania&&!vigiliaBefana.parole.includes("vigilia"),"Interpreta la vigilia dell'Epifania come data");
      await p.locator("#search-input").fill("vigilia befana cerignola");
      await p.locator("#events-container details").filter({hasText:"Escape room della Befana"}).waitFor();
      assert.ok(await p.locator("#csf-vigilia-nearby").isHidden());
      await p.locator("#search-input").fill("capodanno cerignola");
      await p.locator("#events-container details").filter({hasText:"Shadow & Gold"}).waitFor();
      assert.equal(await p.locator("#events-container details").filter({hasText:"Xmas in Plaza"}).count(),0);
      await p.locator("#search-input").fill("capodanno gratis cerignola");
      await p.locator(".empty-state").waitFor();
      assert.match(await p.locator(".empty-state").innerText(),/Nessun evento di Capodanno con ingresso gratuito confermato a Cerignola/);
      assert.ok(await p.locator("#csf-local-report").isVisible());
      await p.locator("#csf-local-report-open").click();
      assert.ok(await p.locator("#seg-rapida").isVisible());
      await p.locator("#btn-chiudi-modale").click();
      await p.goto(base+"?pubblica=gestore&segnala=1&luogo=Caff%C3%A8%20Plaza&citta=Cerignola");
      assert.ok(await p.locator("#form-segnalazione-pubblica").isVisible());
      assert.equal(await p.locator("#seg-luogo").inputValue(),"Caffè Plaza");
      assert.equal(await p.locator("#seg-citta").inputValue(),"Cerignola");
      await p.goto(base);
      await p.locator("#events-container details").first().waitFor();
      // Fixture autonoma: dopo le feste i dati reali saranno archiviati.
      await p.evaluate(()=>{
        tuttiEventiAttivi=[
          {titolo:"Deeza DJ Set – Vigilia di Natale",citta:"Cerignola",luogo:"Piazza Mezza Luna",categoria:"Locali & Serate",tipoContenuto:"evento",inEvidenza:true,dataInizio:"2026-12-24",dataFine:"2026-12-24",dataTesto:"Ore 19:00",costo:"Prezzo da verificare",fonteUrl:"https://www.kodocollective.it/"},
          {titolo:"New Concept – Boiler Room di Natale all’ADE",citta:"Cerignola",luogo:"ADE - Rooftop & Luxury Space",categoria:"Locali & Serate",tipoContenuto:"evento",inEvidenza:true,dataInizio:"2026-12-25",dataFine:"2026-12-25",dataTesto:"Ore 23:00",costo:"Ingresso libero",fonteUrl:"https://example.test/ade"}
        ];
        oggi="2026-12-24";impostaModalitaRapida("ALL");
      });
      const vetrina=p.locator("#csf-featured-night");
      assert.match(await vetrina.innerText(),/Oggi 24 dic[\s\S]*Deeza[\s\S]*19:00/i);
      assert.ok(await p.locator("#csf-vigilia-summary").isHidden(),"Vigilia in evidenza senza box aggiuntivo");
      await p.evaluate(()=>{oggi="2026-12-25";renderEventi();});
      assert.match(await vetrina.innerText(),/25 dic[\s\S]*Boiler Room/i);
    }finally{await p.close();}
  }
  // Il gesto non è sul comando audio: deve sbloccare anche un clic normale, senza intercettare il controllo.
  const p=await browser.newPage({serviceWorkers:"block"});
  try{
    await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+"tests/music-fixture.html");
    await p.locator("header").click({position:{x:200,y:15}});
    await p.waitForFunction(()=>{const a=document.querySelector("#csf-music-audio");return a&&!a.paused&&a.currentTime>.1;});
    await p.locator("#csf-music-toggle").click();
    await p.locator("header").click({position:{x:200,y:15}});
    assert.equal(await p.locator("#csf-music-toggle").getAttribute("data-music-state"),"off");
  }finally{await p.close();}
  console.log("OK Vigilia Natale e separazione Befana, alternative, Capodanno, gesto non audio.");
}

async function verificaLocalitaOggi(browser){
  const base="http://127.0.0.1:8765/", giorno="2027-01-02", domani="2027-01-03";
  const ev=(titolo,citta,d=giorno)=>({titolo,citta,luogo:"Sede prova "+citta,categoria:"Famiglie & Bambini",dataInizio:d,dataFine:d,dataTesto:"Ore 17:00",tipoContenuto:"evento",fonteUrl:"https://example.test/fixture"});
  const rows=[ev("Test Monopoli oggi","Monopoli"),ev("Test Alberobello oggi","Alberobello"),ev("Test Polignano domani","Polignano a Mare",domani),ev("Test Cerignola oggi","Cerignola")];
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",timezoneId:"Europe/Rome"});
  try{
    await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.route("**/eventi/agenda.json*",r=>r.fulfill({contentType:"application/json",body:JSON.stringify(rows)}));
    await p.clock.setFixedTime(new Date("2027-01-02T12:00:00+01:00"));
    await p.goto(base);
    await p.locator("#events-container details").first().waitFor();
    const oggiFast=p.locator("#csf-today-fast"),options=p.locator("#csf-discovery-options");
    assert.ok(await oggiFast.isVisible(),"Oggi è accessibile senza aprire i filtri");
    const borghi=p.locator("#csf-borghi-fast");
    assert.ok(await borghi.isVisible(),"Borghi e gite visibile in home senza aprire filtri");
    assert.ok((await borghi.boundingBox()).height>=44,"Target tattile minimo 44 px");
    assert.equal(await options.getAttribute("open"),null);
    const wellness=p.locator("#csf-wellness-panel"), wellnessButton=p.locator("#csf-wellness");
    const cards=wellness.locator(".csf-wellness-card");
    assert.ok(await wellnessButton.isVisible(),"Terme e SPA visibile in home");
    assert.ok((await wellnessButton.boundingBox()).height>=44);
    assert.equal(await wellness.getAttribute("open"),null);
    assert.ok(!(await cards.first().isVisible()));
    await wellnessButton.click();
    assert.equal(new URL(p.url()).hash,"#terme-spa");
    assert.equal(await cards.count(),12,"Primo gruppo di schede");
    assert.equal(await wellness.locator("#spa-count").innerText(),"241 strutture");
    for(let i=0;i<21&&await wellness.locator("#spa-more").isVisible();i++)await wellness.locator("#spa-more").click();
    assert.equal(await cards.count(),241);
    assert.equal(await wellness.locator('[data-kind="termale"]').count(),10);
    assert.equal(await wellness.locator('[data-kind="pacchetto"]').count(),4);
    assert.equal(new Set(await cards.locator("h3").allTextContents()).size,241,"Schede senza duplicati");
    assert.equal(await wellness.locator('a[href^="tel:+39"]').count(),241);
    const distances=await cards.evaluateAll(items=>items.map(c=>Number(c.dataset.distance)));
    assert.deepEqual(distances,[...distances].sort((a,b)=>a-b),"Terme ordinate per distanza");
    assert.match(await cards.filter({hasText:"Villa Pesce 1820"}).innerText(),/45 €/);
    assert.equal(await wellness.locator('a[href^="https://www.google.com/maps/dir/"]').count(),241);
    assert.equal(await wellness.locator(".csf-wellness-grid").evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
    assert.match(await cards.filter({hasText:"Villa Pesce 1820"}).innerText(),/16 km · 19 min/);
    assert.equal(await wellness.locator(".spa-photos img").count(),0,"Nessuna foto remota caricata all'apertura");
    const shareUrls=await cards.locator(".spa-share").evaluateAll(links=>links.map(a=>{
      const url=new URL(a.href),text=url.searchParams.get("text")||"";
      return url.origin==="https://wa.me"&&url.pathname==="/"&&text.includes(a.closest("article").querySelector("h3").textContent)?text.split("\n").at(-1):"";
    }));
    assert.equal(new Set(shareUrls).size,241,"Ogni proposta ha un suo link WhatsApp");
    assert.ok(shareUrls.every(url=>/^https:\/\/chesifacerignola\.it\/#terme-spa\/\d+-/.test(url)));
    assert.equal(await cards.locator(".spa-reviews").count(),241);
    assert.equal(await cards.locator(".spa-book").count(),241);
    assert.ok(await cards.locator(".spa-reviews,.spa-book,.spa-share").evaluateAll(links=>links.every(a=>a.protocol==="https:"&&a.target==="_blank"&&a.rel.includes("noopener"))));
    assert.equal(await cards.filter({hasText:"Aquatio Cave"}).locator(".spa-book").evaluate(a=>new URL(a.href).pathname.includes("aquatio")),true);
    const orderSPA=wellness.locator("#spa-order");
    await orderSPA.selectOption("far");
    assert.equal(await cards.first().getAttribute("data-distance"),String(distances.at(-1)));
    await orderSPA.selectOption("cheap");
    const minima=await cards.locator(".spa-price b").allTextContents();
    assert.equal(minima.length,12);
    const prezzi=minima.map(v=>Number(v.match(/\d+/)[0]));
    assert.deepEqual(prezzi,[...prezzi].sort((a,b)=>a-b));
    await orderSPA.selectOption("rating");
    const votes=(await cards.locator(".spa-vote").allTextContents()).map(s=>s.replace(",",".").split("/").map(Number)).map(([n,max])=>n/max);
    assert.equal(votes.length,12);
    assert.deepEqual(votes,[...votes].sort((a,b)=>b-a));
    await orderSPA.selectOption("value");
    assert.equal(await cards.locator(".spa-value").count(),12);
    await orderSPA.selectOption("stars");
    assert.equal(await cards.first().locator(".spa-class").getAttribute("aria-label"),"Hotel 5 stelle");
    await orderSPA.selectOption("popular");
    const totals=(await cards.locator(".spa-reviews span span").allTextContents()).map(v=>parseInt(v.replace(/\./g,""),10));
    assert.deepEqual(totals,[...totals].sort((a,b)=>b-a));
    await orderSPA.selectOption("smart");
    assert.equal(await cards.count(),12);
    await wellness.locator("#spa-clear").click();
    assert.equal(await orderSPA.inputValue(),"near");
    const lastShare=new URL(shareUrls.at(-1));
    await p.evaluate(hash=>{location.hash=hash;},lastShare.hash);
    await p.waitForFunction(()=>document.querySelectorAll(".csf-wellness-card").length===1);
    assert.equal(new URL(await cards.locator(".spa-share").getAttribute("href")).searchParams.get("text").split("\n").at(-1),lastShare.href);
    await wellness.locator("#spa-pick button").click();
    assert.equal(await cards.count(),12);
    assert.equal(new URL(p.url()).hash,"#terme-spa");
    await p.goBack();
    assert.equal(await wellness.getAttribute("open"),"");
    await wellness.locator('[data-choice="private"]').click();
    await wellness.locator("#spa-budget").selectOption("100");
    assert.ok(await cards.count()>=2,"Ci sono percorsi privati sotto 100 € per due");
    assert.equal(await cards.filter({hasText:"Residenze Romano SPA"}).count(),0,"L'ingresso condiviso non copre il prezzo della SPA privata");
    assert.ok((await cards.locator(".spa-price b").allTextContents()).every(t=>t.includes("Esclusiva per due")&&Number(t.match(/\d+/)[0])<=100));
    await wellness.locator("#spa-surprise").click();
    assert.equal(await cards.count(),1);
    const firstSPA=await cards.locator("h3").innerText();
    await wellness.locator("#spa-surprise").click();
    assert.notEqual(await cards.locator("h3").innerText(),firstSPA,"La seconda proposta è diversa");
    await wellness.locator("#spa-pick button").click();
    assert.ok(await cards.count()>=2);
    await wellness.locator("#spa-clear").click();
    await wellness.locator('[data-choice="deal"]').click();
    assert.ok(await cards.filter({hasText:"San Valentino"}).count());
    assert.ok(await cards.filter({hasText:"Epifania"}).count());
    await wellness.locator("#spa-clear").click();
    await wellness.locator('[data-choice="terme"]').click();
    assert.equal(await cards.count(),10);
    await wellness.locator("#spa-search").fill("rapolla");
    assert.equal(await cards.count(),1);
    await wellness.locator(".spa-heart").click();
    await wellness.locator("#spa-range").selectOption("0");
    assert.equal(await cards.count(),0);
    await wellness.locator("#spa-clear").click();
    await wellness.locator('[data-choice="saved"]').click();
    assert.equal(await cards.count(),1);
    assert.match(await cards.innerText(),/Terme di Rapolla/);
    await wellness.locator("#spa-close").click();
    await p.waitForFunction(()=>location.hash!=="#terme-spa");
    assert.equal(await wellness.getAttribute("open"),null);
    assert.ok(await p.evaluate(()=>!document.getElementById("spa-track")||document.getElementById("spa-track").paused));
    await borghi.click();
    assert.equal(await borghi.getAttribute("aria-pressed"),"true");
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),await p.evaluate(()=>["Alberobello","Monopoli"].sort((a,b)=>distanzaAgenda(a)-distanzaAgenda(b)).map(c=>"Test "+c+" oggi").concat("Test Polignano domani")),"Borghi: ordine per data poi distanza");
    assert.match(await p.locator("#csf-options-status").innerText(),/Borghi e gite/);
    await oggiFast.click();
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),await p.evaluate(()=>["Alberobello","Monopoli"].sort((a,b)=>distanzaAgenda(a)-distanzaAgenda(b)).map(c=>"Test "+c+" oggi")),"Oggi + Borghi: ordine per distanza");
    await borghi.click();
    assert.equal(await oggiFast.getAttribute("aria-pressed"),"true","Togliere Borghi mantiene Oggi");
    assert.ok((await p.locator("#events-container details h3").allTextContents()).includes("Test Cerignola oggi"));
    await oggiFast.click();
    await oggiFast.click();
    assert.equal(await oggiFast.getAttribute("aria-pressed"),"true");
    assert.match(await p.locator("#csf-options-status").innerText(),/Oggi/);
    await options.locator("summary").click();
    const select=p.locator("#csf-localita-select");
    for(const nome of ["Monopoli","Alberobello","Polignano a Mare"])assert.equal(await select.locator('option[value="CITY:'+nome+'"]').count(),1,"Località "+nome+" disponibile");
    await select.selectOption("CITY:Monopoli");
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),["Test Monopoli oggi"]);
    assert.match(await p.locator("#csf-options-status").innerText(),/Oggi.*Monopoli/);
    await select.selectOption("CITY:Alberobello");
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),["Test Alberobello oggi"]);
    await select.selectOption("CITY:Polignano a Mare");
    assert.equal(await p.locator("#events-container details").count(),0);
    await select.selectOption("ALL");
    assert.equal(await oggiFast.getAttribute("aria-pressed"),"true","Cancella solo la località, non la data");
    assert.ok(await p.locator("#events-container details").filter({hasText:"Test Monopoli oggi"}).count());
    await oggiFast.click();
    await p.locator("#search-input").fill("eventi oggi a Monopoli");
    await p.waitForFunction(()=>document.querySelector("#csf-result-count").textContent==="1 risultato"&&document.querySelector("#events-container details h3")?.textContent==="Test Monopoli oggi");
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),["Test Monopoli oggi"]);
    await p.locator("#search-input").fill("eventi oggi ad Alberobello");
    await p.waitForFunction(()=>document.querySelector("#csf-result-count").textContent==="1 risultato"&&document.querySelector("#events-container details h3")?.textContent==="Test Alberobello oggi");
    assert.deepEqual(await p.locator("#events-container details h3").allTextContents(),["Test Alberobello oggi"]);
    console.log("OK Oggi rapido, comuni dinamici, filtro geografico indipendente e ricerca naturale.");
  }finally{await p.close();}
}

async function verificaRicercaDateEsplicite(browser){
  const base="http://127.0.0.1:8765/";
  for(const viewport of [{width:360,height:800},{width:1366,height:900}]){
    const p=await browser.newPage({viewport,serviceWorkers:"block"});
    try{
      await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await p.clock.setFixedTime(new Date("2026-12-25T10:00:00+01:00"));
      await p.goto(base);
      await p.locator("#events-container details").first().waitFor();
      const titoli=["Circo Città di Roma – spettacoli delle feste","New Concept – Boiler Room di Natale all’ADE","Menù di Natale – Ossobuco"];
      await p.evaluate(titoli=>{
        const comune="Cerignola", row=(titolo,dataInizio,dataFine,extra={})=>({titolo,citta:comune,luogo:titolo,categoria:"Locali & Serate",tipoContenuto:"evento",dataInizio,dataFine,dataTesto:"Ore 23:00",costo:"Prezzo da verificare",fonteUrl:"https://example.test/evento",...extra});
        tuttiEventiAttivi=[
          row(titoli[0],"2026-12-25","2026-12-29",{categoria:"Famiglie & Bambini",descrizione:"Debutto il 25 dicembre"}),
          row(titoli[1],"2026-12-25","2026-12-25",{costo:"Ingresso libero",inEvidenza:true,descrizione:"La notte di Natale all’ADE"}),
          row(titoli[2],"2026-12-25","2026-12-25",{descrizione:"La data del 25 dicembre è desunta dal titolo natalizio"}),
          row("Natale a Palazzo – Concerto gospel","2026-12-27","2026-12-27"),
          row("Concerto a Barletta","2026-12-25","2026-12-25",{citta:"Barletta",descrizione:"Cerignola 25 dicembre"}),
          row("Evento del 26","2026-12-26","2026-12-26",{descrizione:"25 dicembre a Cerignola"}),
          row("Concerto di gennaio","2027-01-01","2027-01-01"),
          row("Esperienza in città","2026-12-25","2026-12-25",{tipoContenuto:"esperienza",descrizione:"25 dicembre"})
        ];
        oggi="2026-12-25";impostaModalitaRapida("ALL");
      },titoli);
      const keys=()=>p.locator("#events-container details").evaluateAll(els=>els.map(e=>e.dataset.eventKey).sort());
      const keyPerTitoli=ts=>p.evaluate(ts=>tuttiEventiAttivi.filter(e=>ts.includes(e.titolo)).map(e=>CsfEventTools.key(e)).sort(),ts);
      const attesi=await keyPerTitoli(titoli);
      await p.evaluate(()=>{filtroOggi=true;filtroAttivo="CITY:Cerignola";renderEventi();});
      assert.deepEqual(await keys(),attesi,"Oggi, Cerignola: tre appuntamenti");
      await p.evaluate(()=>{filtroOggi=false;filtroAttivo="ALL";renderEventi();});
      const ricerca=async q=>{
        await p.evaluate(()=>{
          window.__dateRenderDone=false;
          const observer=new MutationObserver(()=>{window.__dateRenderDone=true;observer.disconnect();});
          observer.observe(document.getElementById("events-container"),{childList:true});
        });
        await p.locator("#search-input").fill(q);
        await p.waitForFunction(q=>queryRicerca===q&&window.__dateRenderDone,q);
      };
      for(const q of ["25 dicembre cerignola","25 dic 2026 a cerignola","eventi 25/12 cerignola","2026-12-25 cerignola","cerignola 25 dicembre"]){
        await ricerca(q);
        assert.deepEqual(await keys(),attesi,"Data esplicita, città esatta, programmi in corso, nessuna esperienza o falso positivo: "+q);
        assert.match(await p.locator("#csf-search-context").innerText(),/25 dicembre 2026.*Cerignola/);
        assert.equal(await p.locator("#csf-result-count").innerText(),"3 risultati");
      }
      await ricerca("25 dicembre barletta");
      assert.deepEqual(await keys(),await keyPerTitoli(["Concerto a Barletta"]));
      await ricerca("25 dicembre gratis cerignola");
      assert.deepEqual(await keys(),await keyPerTitoli([titoli[1]]));
      await ricerca("1 gennaio cerignola");
      assert.deepEqual(await keys(),await keyPerTitoli(["Concerto di gennaio"]));
      await ricerca("31 febbraio cerignola");
      assert.equal((await keys()).length,0,"Data impossibile non normalizzata ad altra data");
      await ricerca("natale cerignola");
      assert.deepEqual(await keys(),await keyPerTitoli([titoli[1],titoli[2],"Natale a Palazzo – Concerto gospel"]),"La ricerca tematica non cambia");
      const playURL="https://play.google.com/store/apps/details?id=com.francescocompierchio.chesifacerignola";
      for(const pos of ["home","guide","footer"]){
        const link=p.locator("a.csf-play-"+pos);
        assert.equal(await link.getAttribute("href"),playURL);
        assert.equal(await link.getAttribute("rel"),"noopener noreferrer");
        assert.match(await link.getAttribute("aria-label"),/Google Play.*Android/);
      }
      const footer=p.locator("#btn-apk-footer");
      assert.equal(await footer.getAttribute("href"),"?guida=installa");
      await footer.click();
      assert.ok(await p.locator("#install-box").isVisible(),"Il footer apre la stessa guida della home");
      await p.locator("#close-install-drawer").click();
      await p.goto(base+"?guida=installa&utm_source=collaudo");
      assert.ok(await p.locator("#install-box").isVisible(),"Link diretto di installazione funzionante");
      assert.equal(new URL(p.url()).searchParams.get("utm_source"),"collaudo");
      assert.equal(new URL(p.url()).searchParams.has("guida"),false);
      await p.locator("#close-install-drawer").click();
      console.log("OK date esplicite, ricerca tematica, filtri, footer e link guida: "+viewport.width+"px.");
    }finally{await p.close();}
  }
}

async function verificaSport(browser){
  const genera=require("../genera_pagine_eventi.js"),site="https://chesifacerignola.it/",base="http://127.0.0.1:8765/";
  const markup=genera([],[],"2026-12-24")["eventi/sport.html"];
  const page=await browser.newPage({serviceWorkers:"block"});
  try{
    await page.route("**/*",r=>{
      const u=new URL(r.request().url());
      if(u.href===base+"eventi/sport.html")return r.fulfill({contentType:"text/html",body:markup});
      if(u.href.startsWith(base))return r.continue();
      if(u.href.startsWith(site)&&["/agenda.css","/agenda-ui.js","/event-page.js"].includes(u.pathname))return r.fulfill({path:u.pathname.slice(1)});
      return r.abort();
    });
    for(const width of [320,393,1366]){
      await page.setViewportSize({width,height:820});
      await page.goto(base+"index.html?escludi=1");
      const link=page.getByRole("link",{name:"Sport a Cerignola: calendari Audace, volley e podistica"});
      await link.scrollIntoViewIfNeeded();
      assert.ok(await link.evaluate(el=>el.getBoundingClientRect().height>=44));
      await link.click();
      await page.waitForURL("**/eventi/sport.html");
      assert.equal(await page.locator("[data-sport-date]").count(),27);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.getByRole("link",{name:"Volley",exact:true}).click();
      await page.getByText("Altre 14 partite in programma",{exact:true}).click();
      assert.ok(await page.getByText("Lavinia Group Volley Trani – Enzo FLV Cerignola",{exact:true}).isVisible());
    }
    console.log("OK calendario sport, collegamento home, tre risoluzioni e partite espandibili.");
  }finally{await page.close();}
}
