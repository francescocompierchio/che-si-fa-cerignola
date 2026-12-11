"use strict";
const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict");
const listeners={},storage=new Map();let online=true, calls=[],status=200;
const cache={match:async key=>storage.get(String(key.url||key))?.clone(),put:async(key,r)=>storage.set(String(key.url||key),r.clone()),delete:async key=>storage.delete(String(key.url||key))};
const context=vm.createContext({URL,Request,Response,console,self:{location:new URL("https://example.test/"),registration:{scope:"https://example.test/"},addEventListener:(name,cb)=>listeners[name]=cb},caches:{open:async()=>cache},fetch:async(req,opts)=>{calls.push(opts);if(!online)throw Error("offline");return new Response(status===200?"fresh":"missing",{status});}});
vm.runInContext(fs.readFileSync("sw.js","utf8"),context);
const shell=vm.runInContext("SHELL_FILES",context);
const html=fs.readFileSync("index.html","utf8");
for(const asset of ["event-tools.js","metrics.js"]){
  const script=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]).find(src=>src.startsWith(asset+"?v="));
  assert.ok(script,"Versione esplicita nella home: "+asset);
  assert.ok(shell.includes(new URL(script,"https://example.test/").href),"Precache coerente con la home: "+script);
}
async function request(path){
  let pending;listeners.fetch({request:new Request("https://example.test/"+path),respondWith:p=>pending=p,waitUntil:()=>{}});
  return pending ? await pending : undefined;
}
(async()=>{
  for(const path of ["eventi/agenda.json","eventi.json","esperienze.json","territori/manifest.json","territori/cerignola-0000.json","eventi/tendenze.json","audio/playlist-v2.json"]){
    online=true;status=200;
    assert.equal(await (await request(path+"?t=1")).text(),"fresh",path);
    assert.equal(calls.at(-1).cache,"reload",path);
    online=false;
    assert.equal(await (await request(path+"?t=2")).text(),"fresh","fallback offline "+path);
    online=true;status=404;
    assert.equal((await request(path+"?t=3")).status,404,"no stale "+path);
    assert.ok(!storage.has("https://example.test/"+path),"cache invalidated "+path);
  }
  online=true;status=200;
  assert.equal(await request("audio/test.mp3"),undefined,"audio no SW");
  console.log("OK: archivi territoriali, tendenze e playlist aggiornati dalla rete, fallback offline e rimozione cache scaduta.");
})().catch(err=>{console.error(err);process.exitCode=1;});
