"use strict";
const assert=require("node:assert/strict"),crypto=require("node:crypto");
const {build}=require("../genera_feed_territoriali.js");
const e={tipoContenuto:"evento",titolo:"Concerto",citta:"Cerignola",luogo:"Piazza centrale",dataInizio:"2026-12-01",dataFine:"2026-12-01"};
const exp={tipoContenuto:"esperienza",titolo:"Passeggiata",citta:"Foggia",luogo:"Parco"};
const files=build([e,{...e,citta:"Foggia"},{...e,dataInizio:"2020-01-01",dataFine:"2020-01-01"}],[{...e,locandinaUrl:"foto.jpg"}],[exp],"2026-11-29");
const manifest=JSON.parse(files["manifest.json"]);
assert.equal(manifest.comuni.length,2);
assert.equal(manifest.omessi.nonAttivi,1);
assert.equal(JSON.parse(files["cerignola-0000.json"])[0].locandinaUrl,"foto.jpg");
assert.equal(JSON.parse(files["foggia-0000.json"]).length,2);
for(const c of manifest.comuni)for(const p of c.partizioni){
 assert.equal(p.bytes,Buffer.byteLength(files[p.file]));
 assert.equal(p.sha256,crypto.createHash("sha256").update(files[p.file]).digest("hex"));
}
const many=Array.from({length:20},(_,i)=>({...e,titolo:"Evento numero "+i,luogo:"Sede "+i}));
const split=build(many,[],[],"2026-11-29",450);
assert.ok(JSON.parse(split["manifest.json"]).comuni[0].partizioni.length>1);
assert.equal(JSON.parse(split["manifest.json"]).comuni[0].eventi,20);
assert.deepEqual(build([e],[],[],"2026-11-29"),build([e],[],[],"2026-11-29"));
console.log("OK: partizioni territoriali, deduplica, scadenze, integrita e dimensione.");
