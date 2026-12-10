"use strict";
const assert=require("node:assert/strict"),{test}=require("node:test");
const {summarize,history,dashboard,diff}=require("../scripts/statistiche-aggregate.cjs");
const registry={"evento-a":{enabled:true,open:{count:7,at:123},share:{count:2},poster:{count:4}},"evento-b":{enabled:false,open:{count:3}}};
test("soli numeri, classifica attivi, nessun timestamp evento",()=>{
 const a=summarize(100,50,registry,new Date("2026-12-10T23:10:00Z"));
 assert.equal(a.date,"2026-12-11");assert.equal(a.open,10);
 assert.deepEqual(a.top.open,[{id:"evento-a",count:7}]);
 assert.ok(!JSON.stringify(a).includes('"at"'));
 assert.throws(()=>summarize(null,50,registry));
 assert.throws(()=>summarize(1,2,{"x":{enabled:true,open:{count:-1}}}));
});
test("stesso giorno idempotente, differenze e reset",()=>{
 const a=summarize(100,50,registry,new Date("2026-12-10T12:00:00Z"));
 const b=summarize(110,55,registry,new Date("2026-12-11T12:00:00Z"));
 const c=history(history(history([],a),b),b);
 assert.equal(c.length,2);assert.equal(diff(b,a,"views"),10);assert.equal(diff(a,b,"views"),null);
 assert.ok(dashboard(c,b).includes("| 2026-12-11 | 10 | 5 | 0 | 0 | 0 |"));
 assert.ok(!JSON.stringify(c).includes('"top"'));
});
