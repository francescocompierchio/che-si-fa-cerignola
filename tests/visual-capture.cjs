const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const out=path.resolve("visual-artifacts"),site="https://chesifacerignola.it/";
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 const report={source:"dominio ufficiale, senza servizi esterni e senza conteggi",screenshots:[],checks:[]};
 try{
  for(const [name,viewport] of [["android",{width:393,height:852}],["desktop",{width:1440,height:900}]]){
   const context=await browser.newContext({viewport,isMobile:name==="android",hasTouch:name==="android",serviceWorkers:"block",timezoneId:"Europe/Rome",locale:"it-IT",reducedMotion:"reduce"});
   try{
    await context.route("**/*",r=>new URL(r.request().url()).origin===new URL(site).origin?r.continue():r.abort());
    const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.name));
    let live=false;
    for(let i=0;i<12;i++){
     const res=await page.goto(site+"?escludi=1&collaudo="+Date.now(),{waitUntil:"domcontentloaded"});
     if(res?.ok()&&await page.locator('[data-smart-filter="TOMORROW"]').count()&&!(await page.locator('[data-smart-filter="FREE"]').count())){live=true;break;}
     await page.waitForTimeout(5000);
    }
    assert.ok(live,"Nuova home non ancora servita dal dominio");
    await page.locator("#events-container details").first().waitFor({timeout:20000});
    assert.equal(await page.locator('[data-smart-filter="FREE"]').count(),0);
    assert.ok(await page.locator('[data-smart-filter="TOMORROW"]').isVisible());
    assert.ok(await page.locator("#btn-add-home").isVisible()||await page.locator("#home-shortcut").isHidden());
    assert.ok(await page.locator("#btn-open-venues").isVisible());
    assert.ok(await page.locator("#csfc-toggle").isVisible());
    assert.ok(await page.locator('script[src="side-panels.js?v=5"]').count());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
    await page.screenshot({path:path.join(out,name+"-home.png"),animations:"disabled",scale:"css"});report.screenshots.push(name+"-home.png");
    const tomorrow=page.locator('[data-smart-filter="TOMORROW"]');
    await tomorrow.click();assert.equal(await tomorrow.getAttribute("aria-pressed"),"true");
    assert.ok(await page.getByText("Cosa fare domani",{exact:true}).isVisible());
    await page.screenshot({path:path.join(out,name+"-domani.png"),animations:"disabled",scale:"css"});report.screenshots.push(name+"-domani.png");
    await tomorrow.click();
    const night=page.locator('[data-smart-filter="NIGHT"]');await night.click();assert.equal(await night.getAttribute("aria-pressed"),"true");
    assert.deepEqual(errors,[]);
    report.checks.push({profile:name,home:true,tomorrow:true,freeRemoved:true,night:true,overflow:false});
   }finally{await context.close();}
  }
 }finally{fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error("Collaudo produzione:",e.message);process.exitCode=1;});
