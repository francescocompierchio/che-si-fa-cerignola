"use strict";
(function(){
  const TOP=1, LOCK=12, TRIGGER=100;
  let gesture=null, refreshing=false, indicator=null;
  const rootY=()=>Math.max(0,window.scrollY||0,document.scrollingElement?.scrollTop||0);
  const overlay=()=>!!document.querySelector("dialog[open],.modal-backdrop.open,.venues-drawer.open,#csfc-panel:not([hidden])");
  const ignored=(el)=>{
    if(!(el instanceof Element))return true;
    if(el.closest("input,textarea,select,button,a,summary,[contenteditable],iframe,.csf-side-swipe,.mobile-dock,.venues-drawer,.modal-box,[role=dialog],#csfc-panel"))return true;
    for(let n=el;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      const style=getComputedStyle(n);
      if(/auto|scroll|overlay/.test(style.overflowY)&&n.scrollHeight>n.clientHeight+1)return true;
    }
    return false;
  };
  function hide(){if(indicator)indicator.hidden=true;}
  function reset(){gesture=null;hide();}
  function show(ready){
    if(!indicator){
      indicator=document.createElement("div");
      indicator.className="csf-refresh-hint";
      indicator.setAttribute("role","status");
      document.body.append(indicator);
    }
    indicator.textContent=ready?"Rilascia per aggiornare":"Trascina per aggiornare";
    indicator.hidden=false;
  }
  document.addEventListener("touchstart",e=>{
    reset();
    if(refreshing||e.touches.length!==1||rootY()>TOP||overlay()||ignored(e.target))return;
    if(window.visualViewport&&window.visualViewport.scale>1.01)return;
    const t=e.touches[0];
    gesture={id:t.identifier,x:t.clientX,y:t.clientY,locked:false,ready:false};
  },{passive:true,capture:true});
  document.addEventListener("touchmove",e=>{
    const g=gesture;
    if(!g)return;
    if(e.touches.length!==1||rootY()>TOP||overlay()){reset();return;}
    const t=e.touches[0];
    if(t.identifier!==g.id){reset();return;}
    const dx=Math.abs(t.clientX-g.x),dy=t.clientY-g.y;
    if(dy < -LOCK || dx>LOCK&&dx>=Math.max(0,dy)*0.8){reset();return;}
    if(!g.locked){
      if(dy<LOCK||dy<dx*1.5)return;
      // Il browser deve ancora poter cedere il gesto. Non trasformare
      // uno scroll già avviato in un aggiornamento a metà gesto.
      if(!e.cancelable){reset();return;}
      g.locked=true;
    }
    if(!e.cancelable){reset();return;}
    e.preventDefault();
    g.ready=dy>=TRIGGER;
    show(g.ready);
  },{passive:false,capture:true});
  document.addEventListener("touchend",e=>{
    const g=gesture;
    const t=Array.from(e.changedTouches).find(t=>t.identifier===g?.id);
    const doRefresh=!!(g?.locked&&g.ready&&t&&e.touches.length===0&&
      t.clientY-g.y>=TRIGGER&&Math.abs(t.clientX-g.x)<(t.clientY-g.y)*0.8&&rootY()<=TOP&&!overlay());
    reset();
    if(!doRefresh||refreshing)return;
    if(e.cancelable)e.preventDefault();
    refreshing=true;
    // Ricarica solo dopo un gesto distinto iniziato già in cima.
    window.location.reload();
  },{passive:false,capture:true});
  document.addEventListener("touchcancel",reset,{passive:true,capture:true});
  window.addEventListener("pagehide",reset);
  window.addEventListener("pageshow",()=>{refreshing=false;reset();});
})();
