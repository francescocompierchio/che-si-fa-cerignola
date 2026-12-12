const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"});
    await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
    await page.goto("http://127.0.0.1:8765/index.html");
    await page.locator("#events-container details").first().waitFor();
    let reloads=0,refreshes=0;
    assert.equal(await page.locator("html").getAttribute("data-csf-refresh-version"),"3");
    page.on("request",r=>{if(new URL(r.url()).pathname.endsWith("/eventi/agenda.json"))refreshes++;});
    page.on("framenavigated",f=>{if(f===page.mainFrame())reloads++;});
    // Real touch on the main page: vertical scrolling must not reload.
    const cdp=await page.context().newCDPSession(page);
    const realSwipe=async(x,y,dy)=>{
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      for(let j=1;j<=8;j++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y+dy*j/8}]});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    };
    // Real Instagram venues drawer, not a synthetic placeholder.
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForFunction(()=>scrollY<=1);
    const homeScroll=await page.evaluate(()=>document.scrollingElement.scrollTop);
    const beforeDrawer=refreshes;
    await page.locator("#btn-open-venues").tap();
    const drawer=page.locator("#venues-drawer"),body=drawer.locator(".drawer-body");
    await drawer.waitFor({state:"visible"});
    await page.waitForFunction(()=>document.documentElement.classList.contains("csf-scroll-isolated"));
    await page.waitForFunction(()=>scrollY<=1);
    await page.waitForFunction(()=>document.querySelector("#venues-drawer").getBoundingClientRect().right<=innerWidth+1);
    // The existing browser-smoke suite separately checks the exact home element position.
    // Dynamic content may reflow independently; this test measures scroll displacement.
    assert.ok(Math.abs((await page.evaluate(()=>document.scrollingElement.scrollTop))-homeScroll)<=1,"Drawer must preserve the home scroll position");
    await body.evaluate(n=>n.scrollTop=Math.min(500,n.scrollHeight-n.clientHeight));
    const initial=await body.evaluate(n=>n.scrollTop);
    assert.ok(initial>30,"Instagram drawer has a real scroll range");
    const bounds=await body.boundingBox();
    await realSwipe(bounds.x+bounds.width/2,bounds.y+100,Math.min(250,bounds.height-150));
    await page.waitForFunction(v=>document.querySelector("#venues-drawer .drawer-body").scrollTop<v,initial);
    assert.ok(await page.evaluate(()=>scrollY<=1),"Root scroll stays isolated");
    await body.evaluate(n=>n.scrollTop=0);
    await realSwipe(bounds.x+bounds.width/2,bounds.y+100,Math.min(180,bounds.height-150));
    assert.equal(reloads,0,"Drawer overscroll must not navigate");
    assert.equal(refreshes,beforeDrawer,"Drawer overscroll must not refresh the archive");
    assert.equal(await body.evaluate(n=>n.scrollTop),0);
    await page.locator("#btn-close-venues").tap();
    await page.waitForFunction(()=>!document.documentElement.classList.contains("csf-scroll-isolated"));
    await page.waitForFunction(()=>scrollY<=1);
    await page.evaluate(()=>window.scrollTo(0,700));
    await realSwipe(195,240,350);
    assert.equal(reloads,0);
    assert.ok(await page.evaluate(()=>scrollY<700),"Scorrimento reale verso l'alto");
    // Simulate a single touch which starts below the top and crosses it.
    // Also cover horizontal, short, canceled, nested and explicit gestures.
    const gesture=async({start=0,dy=150,dx=0,cross=false,cancel=false,nested=false,overlay=false}={})=>page.evaluate(({start,dy,dx,cross,cancel,nested,overlay})=>{
      window.scrollTo(0,start);
      let target=document.body;
      if(nested){target=document.createElement("div");target.style.cssText="height:40px;overflow-y:auto";target.innerHTML='<div style="height:300px"></div>';document.body.append(target);}
      if(overlay){target=document.createElement("div");target.className="modal-backdrop open";document.body.append(target);}
      const emit=(type,x,y,active)=>{const t=new Touch({identifier:1,target,clientX:x,clientY:y});target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:active?[t]:[],changedTouches:[t]}));};
      emit("touchstart",190,180,true);
      if(cross)window.scrollTo(0,0);
      emit("touchmove",190+dx,180+dy,true);
      emit(cancel?"touchcancel":"touchend",190+dx,180+dy,false);
      if(nested||overlay)target.remove();
    },{start,dy,dx,cross,cancel,nested,overlay});
    await gesture({start:200,cross:true});assert.equal(reloads,0,"Non ricarica al raggiungimento della cima nello stesso gesto");
    await gesture({dy:50});assert.equal(reloads,0);
    await gesture({dy:150,dx:200});assert.equal(reloads,0);
    await gesture({cancel:true});assert.equal(reloads,0);
    await gesture({nested:true});assert.equal(reloads,0);
    await gesture({overlay:true});assert.equal(reloads,0);
    await page.evaluate(()=>scrollTo(0,0));
    // A separate deliberate gesture refreshes content without navigating.
    // Wait for the initial archive request to finish, then observe the next one.
    await page.waitForFunction(()=>typeof window.csfRefreshContent==="function");
    const before=refreshes;
    await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/eventi/agenda.json")),gesture()]);
    assert.ok(refreshes>before);
    assert.equal(reloads,0);
    // Real CDP touch on the hero, not just synthetic TouchEvents.
    await page.waitForFunction(()=>document.querySelector(".csf-refresh-hint")?.textContent==="Controllo completato");
    await page.waitForFunction(()=>document.querySelector(".csf-refresh-hint")?.hidden);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForFunction(()=>document.documentElement.classList.contains("csf-refresh-at-top"));
    const hero=await page.locator(".hero h1").boundingBox();
    assert.ok(hero);
    await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/eventi/agenda.json")),realSwipe(hero.x+hero.width/2,hero.y+hero.height/2,180)]);
    assert.equal(reloads,0,"Real intentional pull updates archive without navigating");
    console.log("OK refresh: scroll normale, attraversamento cima, gesti brevi/orizzontali/annullati, pannelli e aggiornamento intenzionale con touch Chromium reale.");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
