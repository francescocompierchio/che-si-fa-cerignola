/* Contatore funzionale: solo aggregato pubblico, mai testo, UID o alias. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else if(root)root.CsfCommunityUnread=api;
})(typeof window==="object"?window:null,()=>{
  "use strict";
  const HOUR=3600000,INTERVAL=180000,KEY="csfc_public_activity_seen_v1";
  const endpoint="https://che-si-fa-community-default-rtdb.europe-west1.firebasedatabase.app/settings/publicChatActivity.json";
  function valid(meta){
    if(!meta||typeof meta!=="object"||Object.keys(meta).sort().join(",")!=="buckets,seq,version"||meta.version!==1||!Number.isSafeInteger(meta.seq)||meta.seq<1||!meta.buckets||typeof meta.buckets!=="object"||Array.isArray(meta.buckets))return false;
    const keys=Object.keys(meta.buckets);
    return keys.length>0&&keys.length<=24&&keys.every(k=>/^\d{1,8}$/.test(k)&&Number.isInteger(meta.buckets[k])&&meta.buckets[k]>=1&&meta.buckets[k]<=10)&&keys.reduce((sum,k)=>sum+meta.buckets[k],0)<=meta.seq;
  }
  function seenValid(seen){return !!seen&&seen.version===1&&Number.isSafeInteger(seen.seq)&&seen.seq>=0;}
  function unread(meta,seen,now=Date.now()){
    if(!valid(meta))return 0;
    const hour=Math.floor(now/HOUR);
    if(Object.keys(meta.buckets).some(k=>Number(k)>hour+1))return 0;
    if(seenValid(seen)&&seen.seq<=meta.seq)return Math.min(10,meta.seq-seen.seq);
    return Math.min(10,meta.seq,Object.keys(meta.buckets).filter(k=>Number(k)>=hour-23&&Number(k)<=hour+1).reduce((sum,k)=>sum+meta.buckets[k],0));
  }
  const label=n=>n>9?"9+":n>0?String(n):"";
  function controller({fetchActivity,visible,canRead,readSeen,writeSeen,render,now=()=>Date.now()}){
    let seen=readSeen(),meta=null,last=-Infinity,inFlight=false,epoch=0;
    function draw(){render(unread(meta,seen,now()));}
    function markRead(){
      if(!visible()||!canRead()||!valid(meta))return false;
      if(!seenValid(seen)||seen.seq!==meta.seq){seen={version:1,seq:meta.seq};writeSeen(seen);}
      draw();return true;
    }
    async function check(){
      if(!visible()||inFlight||now()-last<INTERVAL)return false;
      last=now();inFlight=true;const g=epoch;
      try{
        const data=await fetchActivity();
        if(g!==epoch||!visible())return false;
        meta=valid(data)?data:null;
        if(!markRead())draw();return true;
      }catch{if(g===epoch){meta=null;draw();}return false;}
      finally{inFlight=false;}
    }
    function hide(){epoch++;meta=null;draw();}
    function storage(){seen=readSeen();draw();}
    return {check,markRead,hide,storage,draw};
  }
  function start({win,doc,toggle,canRead,databaseURL}){
    if(databaseURL!==endpoint.slice(0,endpoint.indexOf("/settings/"))||typeof win.fetch!=="function"||typeof win.AbortController!=="function"||typeof win.setTimeout!=="function")return null;
    let timer=null,abort=null,stopped=false,guest=0;
    const visible=()=>!doc.hidden&&!stopped;
    const readSeen=()=>{try{return JSON.parse(win.localStorage.getItem(KEY)||"null");}catch{return null;}};
    const writeSeen=value=>{try{win.localStorage.setItem(KEY,JSON.stringify(value));}catch{}};
    function render(n){
      guest=n;
      const official=toggle.getAttribute("data-official-unread")==="1"?1:0,total=n+official;
      if(total){
        const text=[official?"1 annuncio del creatore non letto":"",n?label(n)+" nuovi messaggi verificati":""].filter(Boolean).join(" e ");
        toggle.setAttribute("data-public-unread",label(total));toggle.setAttribute("aria-label","Chat Live, "+text);toggle.title=text;
      }else{
        toggle.removeAttribute("data-public-unread");toggle.removeAttribute("aria-label");toggle.removeAttribute("title");
      }
    }
    async function fetchActivity(){
      const ac=new win.AbortController();abort=ac;
      const timeout=win.setTimeout(()=>ac.abort(),5000);
      try{
        const resp=await win.fetch(endpoint,{credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:ac.signal});
        if(!resp.ok)throw Error("unavailable");
        const raw=await resp.text();
        if(raw.length>1024)throw Error("invalid");
        return JSON.parse(raw);
      }finally{win.clearTimeout(timeout);if(abort===ac)abort=null;}
    }
    const ctl=controller({fetchActivity,visible,canRead,readSeen,writeSeen,render});
    function cancel(){
      if(timer!==null){win.clearTimeout(timer);timer=null;}
      abort?.abort();ctl.hide();
    }
    async function tick(){
      timer=null;if(!visible())return;
      await ctl.check();
      if(visible()&&timer===null)timer=win.setTimeout(tick,INTERVAL);
    }
    function resume(){
      if(visible()&&timer===null)timer=win.setTimeout(tick,1500);
    }
    doc.addEventListener("visibilitychange",()=>{if(doc.hidden)cancel();else resume();});
    win.addEventListener("pagehide",()=>{stopped=true;cancel();});
    win.addEventListener("pageshow",()=>{stopped=false;resume();});
    win.addEventListener("storage",e=>{if(e.key===KEY||e.key===null)ctl.storage();});
    toggle.addEventListener("csfc-official-unread",()=>render(guest));
    resume();
    return {markRead:ctl.markRead};
  }
  return {valid,unread,label,controller,start};
});
