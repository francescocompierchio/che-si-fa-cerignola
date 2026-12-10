// Diagnostica temporanea su PR: non integrare nel ramo principale.
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
(async()=>{
  const out=path.resolve("visual-artifacts");fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch();
  const report={url:"https://chesifacerignola.it/",capturedAt:new Date().toISOString(),screenshots:[],profiles:[]};
  const targets=["Try Moon","Billionaire Night","Meduza"];
  try{
    for(const [name,viewport] of [["android",{width:393,height:852}],["desktop",{width:1440,height:900}]]){
      const ctx=await browser.newContext({viewport,locale:"it-IT",timezoneId:"Europe/Rome",serviceWorkers:"block",isMobile:name==="android",hasTouch:name==="android",deviceScaleFactor:1});
      try{
        const page=await ctx.newPage();const item={name,events:[],errors:[]};report.profiles.push(item);
        page.on("pageerror",e=>item.errors.push(e.name));
        const response=await page.goto(report.url,{waitUntil:"domcontentloaded",timeout:45000});
        item.http=response?.status();item.finalUrl=page.url();
        await page.locator("#events-container").waitFor({timeout:30000});
        await page.locator("#events-container details").first().waitFor({timeout:30000});
        await page.waitForTimeout(5000);
        const capture=async(label,locator)=>{const filename=name+"-"+label+".png";const settings={path:path.join(out,filename),animations:"disabled",timeout:15000};if(locator)await locator.screenshot(settings);else await page.screenshot(settings);report.screenshots.push(filename);};
        await capture("home");
        item.cards=await page.locator("#events-container details").count();
        const filter=page.locator('[data-smart-filter="NIGHT"]');if(await filter.isVisible())await filter.click();
        await page.waitForTimeout(1500);
        await capture("serate");
        for(const target of targets){
          const card=page.locator("#events-container details").filter({hasText:target}).first();
          const found=await card.count()>0;const ev={target,found};item.events.push(ev);
          if(found){await card.scrollIntoViewIfNeeded();await card.evaluate(el=>{el.open=true});ev.text=(await card.innerText()).slice(0,600);await capture(target.replace(/\W+/g,"-"),card);}
        }
        item.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+2);
      }catch(e){report.profiles.at(-1).error=e.name+": "+e.message.slice(0,300);}
      finally{await ctx.close();}
    }
  }finally{fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));await browser.close();}
  console.log(JSON.stringify(report));
  if(!report.profiles.some(x=>x.http===200&&x.cards>0))process.exitCode=1;
})().catch(e=>{console.error(e.name);process.exitCode=1;});
