const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const out = path.resolve("visual-artifacts");
const origin = "http://127.0.0.1:8765";
const profiles = [
  ["android", { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }],
  ["iphone-layout", { ...devices["iPhone 13"], deviceScaleFactor: 1, defaultBrowserType: undefined }],
  ["tablet", { viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 1 }],
  ["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }]
];

function chatFixture(admin){
  return '<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/community.css"><style>body{margin:0;background:#f4f6fb;font:16px system-ui}#csfc-toggle{position:fixed;top:15px;left:auto;right:15px;transform:none;width:auto;height:44px}</style><script>'+ 
  'window.firebase=('+function(admin){
    const alias="0123456789abcdef";
    const user={uid:admin?"moderator":"guest1",isAnonymous:!admin,emailVerified:admin,email:admin?"mod@example.com":undefined};
    const now=Date.now();
    const rows=[["a".repeat(20),{nick:"Ospite 1111111111111111",text:"Ciao a tutti! Cosa si fa stasera a Cerignola?",createdAt:now-120000}],["b".repeat(20),{nick:"Ospite 2222222222222222",text:"Ho visto una serata con musica dal vivo!",createdAt:now-90000}],["c".repeat(20),{nick:"Ospite "+alias,text:"Bella idea, qualcuno viene?",createdAt:now-60000}],["d".repeat(20),{nick:"Ospite 333333333333",text:"Ci vediamo alle nove 🎵",createdAt:now-30000}]];
    const auth={currentUser:user,setPersistence:async()=>{},onAuthStateChanged:f=>{f(user);return()=>{};}};
    const db={goOnline(){},goOffline(){},ref(path){return {once:async()=>({val:()=>["settings/open","settings/guestOpen","settings/liveOpen"].includes(path)?true:path==="moderators/"+user.uid?admin:path==="liveAliases/"+user.uid?alias:null}),orderByKey(){return this},orderByChild(){return this},limitToLast(){return this},equalTo(){return this},limitToFirst(){return this},on(_type,fn){fn(path==="guestPublished"?{exists:()=>true,forEach:f=>rows.forEach(([key,value])=>f({key,val:()=>value}))}:{exists:()=>false,val:()=>path===".info/connected"?true:null});},off(){}}}};
    return {initializeApp:()=>({auth:()=>auth,database:()=>db}),auth:{Auth:{Persistence:{LOCAL:"local"}}}};
  }.toString()+')('+JSON.stringify(admin)+');</script><script src="/community-config.js"></script><script src="/community.js" defer></script></html>';
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const report = { commit: process.env.GITHUB_SHA || "local", engine: "Chromium", source: "local checkout, public static data only", capturedAt: new Date().toISOString(), screenshots: [], issues: [] };
  try {
    for (const [name, options] of profiles) {
      const context = await browser.newContext({ ...options, serviceWorkers: "block", timezoneId: "Europe/Rome", locale: "it-IT", reducedMotion: "reduce" });
      try {
        await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", e => errors.push(e.name || "Error"));
        page.setDefaultTimeout(12000);
        for (const theme of ["light", "dark"]) {
          await page.goto(origin + "/index.html", { waitUntil: "domcontentloaded" });
          await page.locator("#events-container").waitFor();
          await page.locator("#events-container details").first().waitFor();
          await page.evaluate(t => { document.documentElement.dataset.csfTheme = t; }, theme);
          await page.evaluate(() => document.fonts.ready);
          const prefix = name + "-" + theme;
          async function capture(label, locator) {
            const filename = prefix + "-" + label + ".png";
            const settings = { path: path.join(out, filename), animations: "disabled", caret: "hide", scale: "css", timeout: 15000 };
            if (locator) await locator.screenshot(settings);
            else await page.screenshot(settings);
            report.screenshots.push(filename);
          }
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture("home");
          const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
          if (dimensions.document > dimensions.viewport + 2) report.issues.push({ profile: prefix, check: "horizontal-overflow", ...dimensions });
          const card = page.locator("#events-container details.is-featured").first();
          const target = await card.count() ? card : page.locator("#events-container details").first();
          await target.scrollIntoViewIfNeeded();
          await target.locator("summary").scrollIntoViewIfNeeded();
          // Local posters may be lazy loaded; external requests remain blocked.
          await target.locator("img[src]").evaluateAll(async images => {
            // Una locandina lazy fuori dal viewport può non iniziare mai il download.
            // Solo nel collaudo, forza il caricamento e limita la decodifica a 5 s.
            for (const img of images) img.loading = "eager";
            let timer;
            try {
              await Promise.race([Promise.allSettled(images.map(img => img.decode())), new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
            } finally { clearTimeout(timer); }
          });
          await capture("event-closed", target);
          await target.evaluate(el => { el.open = true; });
          await target.locator(".details-body").waitFor({ state: "visible" });
          await target.locator("img[src]").evaluateAll(async images => {
            // Una locandina lazy fuori dal viewport può non iniziare mai il download.
            // Solo nel collaudo, forza il caricamento e limita la decodifica a 5 s.
            for (const img of images) img.loading = "eager";
            let timer;
            try {
              await Promise.race([Promise.allSettled(images.map(img => img.decode())), new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
            } finally { clearTimeout(timer); }
          });
          await capture("event-open", target);
          await target.evaluate(el => { el.open = false; });
          await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:"instant"}));
          const filter = page.locator('[data-smart-filter="NIGHT"]');
          await filter.scrollIntoViewIfNeeded();
          await filter.click();
          await page.locator("#events-container").waitFor();
          await page.locator(".smart-filters").scrollIntoViewIfNeeded();
          await capture("filters");
          if(name==="android"||name==="desktop"){
            const admin=theme==="dark";
            await page.emulateMedia({colorScheme:theme});
            const route=origin+"/chat-preview";
            await page.route(route,r=>r.fulfill({contentType:"text/html",body:chatFixture(admin)}));
            await page.goto(route);
            await page.locator("#csfc-toggle").click();
            const rules=page.locator("#csfc-rules-acceptance");
            await rules.waitFor({state:"visible"});
            await page.locator("#csfc-feed .csfc-empty").filter({hasText:"Accetta le regole"}).waitFor({state:"visible"});
            assert.equal(await page.locator("#csfc-feed .csfc-bubble").count(),0,"Nessun messaggio prima dell’accettazione");
            await capture("chat-regole",page.locator("#csfc-panel"));
            await rules.locator("input").check();
            await page.locator("#csfc-feed .csfc-bubble").first().waitFor();
            assert.ok(await rules.isHidden(),"Regole accettate");
            assert.equal(await page.locator("#csfc-toggle").textContent(),"Chat Live");
            assert.match(await page.locator("#csfc-connection").textContent(),/In diretta/);
            const names=await page.locator("#csfc-feed strong").allTextContents();
            assert.ok(names.length===4&&names.every(n=>!/\d|^Ospite /.test(n)),"Pseudonimi leggibili");
            assert.equal(await page.getByRole("button",{name:"Segnala",exact:true}).count(),0,"Nessun comando invasivo fuori dal menu");
            assert.equal(await page.locator(".csfc-message-actions").count(),3,"Menu sicurezza sui tre messaggi altrui");
            assert.equal(await page.getByRole("button",{name:"Elimina",exact:true}).count(),admin?4:1);
            if(!admin)assert.equal(await page.locator("#csfc-feed .csfc-bubble-own").getByRole("button",{name:"Elimina",exact:true}).count(),1);
            assert.equal(await page.locator("#csfc-feed .csfc-row button").filter({hasText:/^Blocca utente$/}).count(),admin?4:0,"Sospensione globale riservata al moderatore");
            const menu=page.locator(".csfc-message-actions").first();
            await menu.locator("summary").click();
            assert.ok(await menu.getByRole("button",{name:"Segnala messaggio e autore",exact:true}).isVisible());
            assert.ok(await menu.getByRole("button",{name:"Blocca utente",exact:true}).isVisible());
            assert.ok(await menu.getByRole("button",{name:"Nascondi messaggio",exact:true}).isVisible());
            await capture("chat-sicurezza",page.locator("#csfc-panel"));
            await menu.locator("summary").click();
            assert.ok(await page.locator("#csfc-rules-notice a").isVisible());
            assert.ok(await page.getByRole("button",{name:"Invia messaggio"}).isVisible());
            assert.equal(await page.locator("#csfc-feed .csfc-bubble-own").count(),1);
            await capture("chat",page.locator("#csfc-panel"));
            await page.unroute(route);
          }

          if (errors.length) report.issues.push({ profile: prefix, check: "page-errors", count: errors.length });
          errors.length = 0;
        }
      } finally { await context.close(); }
    }
    assert.equal(report.screenshots.length, profiles.length * 2 * 4 + 12);
  } finally {
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(err => { console.error("Visual capture failed:", err.name, String(err.message).slice(0,1800)); process.exitCode = 1; });
