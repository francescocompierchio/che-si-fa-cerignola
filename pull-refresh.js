"use strict";
(function(){
  const TOP=1, LOCK=12, TRIGGER=100;
  let gesture=null, refreshing=false, indicator=null, panelLock=null, innerGesture=null;
  document.documentElement.dataset.csfRefreshVersion="2";
  const modalSelector="dialog[open],.modal-backdrop.open,.venues-drawer.open";
  const innerSelector=".drawer-body,.modal-box,.csf-side-dialog,#csfc-panel,#csfc-feed,#csfc-moderation";
  // A fixed drawer is not the document's scroll container. Keep its backdrop
  // stationary, and keep a small nonzero document offset in the native WebView.
  // The original offset is restored on close; no visible change to the panel.
  function syncPanel(){
    const open=!!document.querySelector(modalSelector);
    if(open&&!panelLock){
      const y=rootY();
      // Only a native Android WebView needs the nonzero root offset.
      // Compensate it with equal document padding, preserving all screen coordinates.
      const nativeGuard=/\bwv\b/i.test(navigator.userAgent)&&y<8;
      panelLock={original:y,anchor:y+(nativeGuard?8:0),nativeGuard};
      document.documentElement.classList.add("csf-scroll-isolated");
      if(nativeGuard)document.documentElement.classList.add("csf-native-scroll-guard");
      window.scrollTo(0,panelLock.anchor);
    }else if(!open&&panelLock){
      const locked=panelLock;
      const displaced=Math.abs(rootY()-locked.anchor)>1;
      const y=displaced?Math.max(0,rootY()-(locked.nativeGuard?8:0)):locked.original;
      panelLock=null;
      document.documentElement.classList.remove("csf-scroll-isolated","csf-native-scroll-guard");
      window.scrollTo(0,y);
    }
  }
  const observer=new MutationObserver(syncPanel);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["class","open"],childList:true});
  // Watch only scroll displacement caused by chaining/focus while a modal is open.
  window.addEventListener("scroll",()=>{
    if(panelLock&&Math.abs(rootY()-panelLock.anchor)>1)window.scrollTo(0,panelLock.anchor);
  },{passive:true});
  function scrollParents(target){
    const out=[];
    for(let n=target instanceof Element?target:null;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      if(n.matches(innerSelector)||(/auto|scroll|overlay/.test(getComputedStyle(n).overflowY)&&n.scrollHeight>n.clientHeight+1))out.push(n);
    }
    return out;
  }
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
    innerGesture=null;
    if(e.touches.length===1){
      const containers=scrollParents(e.target);
      if(containers.length||overlay()){
        const t=e.touches[0];
        innerGesture={id:t.identifier,x:t.clientX,y:t.clientY,containers};
        return;
      }
    }
    if(refreshing||e.touches.length!==1||rootY()>TOP||overlay()||ignored(e.target))return;
    if(window.visualViewport&&window.visualViewport.scale>1.01)return;
    const t=e.touches[0];
    gesture={id:t.identifier,x:t.clientX,y:t.clientY,locked:false,ready:false};
  },{passive:true,capture:true});
  document.addEventListener("touchmove",e=>{
    if(innerGesture){
      const g=innerGesture,t=e.touches[0];
      if(e.touches.length!==1||t.identifier!==g.id){innerGesture=null;return;}
      const dx=t.clientX-g.x,dy=t.clientY-g.y;
      g.x=t.clientX;g.y=t.clientY;
      if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>0){
        const canScroll=g.containers.some(n=>dy>0?n.scrollTop>1:n.scrollTop+n.clientHeight<n.scrollHeight-1);
        // Consume overscroll only at the edge; leave normal vertical scrolling native.
        if(!canScroll&&e.cancelable)e.preventDefault();
      }
      return;
    }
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
    innerGesture=null;
    const g=gesture;
    const t=Array.from(e.changedTouches).find(t=>t.identifier===g?.id);
    const doRefresh=!!(g?.locked&&g.ready&&t&&e.touches.length===0&&
      t.clientY-g.y>=TRIGGER&&Math.abs(t.clientX-g.x)<(t.clientY-g.y)*0.8&&rootY()<=TOP&&!overlay());
    reset();
    if(!doRefresh||refreshing)return;
    if(e.cancelable)e.preventDefault();
    refreshing=true;
    // Aggiorna i dati, non l'intera pagina: conserva filtri, pannelli e sessione.
    show(false);
    indicator.textContent="Aggiornamento…";
    Promise.resolve().then(()=>window.csfRefreshContent?.()).catch(()=>{}).finally(()=>{
      refreshing=false;
      hide();
    });
  },{passive:false,capture:true});
  document.addEventListener("touchcancel",()=>{innerGesture=null;reset();},{passive:true,capture:true});
  window.addEventListener("pagehide",reset);
  window.addEventListener("pageshow",()=>{refreshing=false;innerGesture=null;reset();syncPanel();});
})();
