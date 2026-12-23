"use strict";
const {chromium,webkit,devices}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),crypto=require("node:crypto");
const playlist=JSON.parse(fs.readFileSync("audio/playlist-v2.json","utf8"));
assert.deepEqual(playlist.tracks.map(t=>t.id),["body-in-motion-by-ende-dot-app","we-own-the-night-by-ende-dot-app"]);
assert.ok(playlist.tracks.every(t=>t.license==="https://creativecommons.org/licenses/by/4.0/"));
const fallback=fs.readFileSync("event-page.js","utf8").match(/const local=(\[[\s\S]*?\]);/);
assert.ok(fallback,"Playlist immediata presente");
assert.deepEqual(JSON.parse(fallback[1]).map(t=>t.id),playlist.tracks.map(t=>t.id),"Fallback e manifest concordi");
for(const track of playlist.tracks){
  const filename="audio/"+track.id+".mp3";
  assert.ok(fs.existsSync(filename),"File musicale mancante: "+filename);
  assert.equal(crypto.createHash("sha256").update(fs.readFileSync(filename)).digest("hex"),track.sha256,"Integrità del file: "+filename);
}

(async()=>{
  for(const [name,engine,options] of [["iPhone WebKit",webkit,devices["iPhone 13"]],["Android Chromium",chromium,devices["Pixel 7"]]]){
    const browser=await engine.launch();
    try{
      const ctx=await browser.newContext({...options,serviceWorkers:"block"});
      const p=await ctx.newPage();
      await p.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
      await p.addInitScript(()=>{if(!sessionStorage.getItem("test_music_init")){localStorage.setItem("csf_music_v1","off");sessionStorage.setItem("test_music_init","1");}});
      // Fixture minima: carica esattamente lo script di produzione senza modificare i contatori.
      await p.addInitScript(()=>{const calls=[];Object.defineProperty(window,"__audioSessionCalls",{value:calls});const mock={get type(){return calls.at(-1)||"auto";},set type(v){calls.push(v);}};try{Object.defineProperty(navigator,"audioSession",{configurable:true,value:mock});}catch(_){}});
      await p.goto("http://127.0.0.1:8765/tests/music-fixture.html");
      const button=p.locator("#csf-music-toggle");
      await button.waitFor();
      assert.equal(await button.getAttribute("aria-pressed"),"false",name+" inizialmente spenta");
      await button.tap();
      await p.waitForFunction(()=>document.querySelector("#csf-music-toggle").dataset.musicState==="playing",null,{timeout:25000});
      {
        assert.ok(await p.evaluate(()=>window.__audioSessionCalls.includes("playback")),"Richiede categoria playback");
        const audio=p.locator("#csf-music-audio");
        await p.waitForFunction(()=>{const a=document.querySelector("#csf-music-audio");return a&&!a.paused&&a.currentTime>.2&&a.duration>100&&a.duration<700;},null,{timeout:20000});
        const src=await audio.getAttribute("src");
        assert.equal(new URL(src,"http://127.0.0.1:8765/").pathname,"/audio/"+playlist.tracks[0].id+".mp3");
        assert.ok(await audio.evaluate(a=>!a.muted&&a.volume>0));
      }
      const before=await p.locator("#csf-music-audio").getAttribute("src");
      await p.evaluate(()=>{const a=document.getElementById("csf-music-audio");a.currentTime=30;a.dispatchEvent(new Event("ended"));});
      await p.waitForFunction(({src,single})=>{const a=document.getElementById("csf-music-audio");return single?a.src===src&&!a.paused&&a.currentTime>.1&&a.currentTime<5:a.src!==src;},{src:before,single:playlist.tracks.length===1});
      await p.waitForFunction(()=>document.querySelector("#csf-music-toggle").dataset.musicState==="playing",null,{timeout:25000});
      assert.ok(await p.locator(".csf-music-credits").isVisible());
      assert.equal(new URL(await p.locator("#csf-music-audio").getAttribute("src")).pathname,"/audio/"+playlist.tracks[1].id+".mp3");
      assert.match(await p.locator(".csf-music-credits").textContent(),/We Own The Night.*Sascha Ende/);
      await button.tap();
      await p.waitForFunction(()=>document.querySelector("#csf-music-toggle").dataset.musicState==="off");
      assert.equal(await p.evaluate(()=>localStorage.getItem("csf_music_v1")),"off");
      if(name.startsWith("iPhone")){
        await p.evaluate(()=>{window.__oldAudio=document.getElementById("csf-music-audio");});
        await button.tap();
        await p.waitForFunction(()=>document.querySelector("#csf-music-toggle").dataset.musicState==="playing",null,{timeout:25000});
        assert.ok(await p.evaluate(()=>window.__oldAudio===document.getElementById("csf-music-audio")),"Lettore conservato quando non ci sono errori");
        assert.ok(await p.evaluate(()=>window.__audioSessionCalls.join(",").includes("auto,playback")),"Categoria audio riapplicata");
        await button.tap();
        await p.waitForFunction(()=>document.querySelector("#csf-music-toggle").dataset.musicState==="off");
      }
      await p.reload();
      assert.equal(await button.getAttribute("aria-pressed"),"false");
      console.log("OK "+name+": avvio con gesto, riproduzione, stop, preferenza persistente");
    }finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
