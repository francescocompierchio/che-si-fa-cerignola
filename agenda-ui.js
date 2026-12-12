"use strict";
(()=>{
  try{document.documentElement.dataset.csfTheme=localStorage.getItem("csf_theme_v1")==="dark"?"dark":"light";}catch{}
  for(const a of document.querySelectorAll(".tabs a"))if(a.pathname===location.pathname)a.setAttribute("aria-current","page");
  for(const img of document.querySelectorAll(".art img")){
    img.addEventListener("error",()=>img.hidden=true);
    if(img.complete&&!img.naturalWidth)img.hidden=true;
  }
  const key="csf_eventi_preferiti_v1";
  const leggi=()=>new Set(JSON.parse(localStorage.getItem(key)||"[]"));
  const bottoni=document.querySelectorAll("button[data-save]");
  function aggiorna(){
    try{
      const salvati=leggi();
      for(const b of bottoni){
        const salvo=salvati.has(b.dataset.save);
        b.textContent=salvo?"✓ Salvato":"Salva";
        b.setAttribute("aria-pressed",String(salvo));
        b.hidden=false;
      }
    }catch{for(const b of bottoni)b.hidden=true;}
  }
  aggiorna();
  window.addEventListener("pageshow",aggiorna);
  window.addEventListener("storage",aggiorna);
  for(const b of bottoni)b.addEventListener("click",()=>{
    try{
      const salvati=leggi(), id=b.dataset.save;
      if(salvati.has(id))salvati.delete(id);else salvati.add(id);
      localStorage.setItem(key,JSON.stringify([...salvati]));
      aggiorna();
    }catch{b.textContent="Salvataggio non riuscito";}
  });
  if(window.CsfShare)for(const b of document.querySelectorAll("button[data-share]")){
    b.hidden=false;
    b.addEventListener("click",()=>{
      const a=b.closest("li").querySelector("a"), nome=a.querySelector("strong").textContent;
      window.CsfShare.apri(nome,nome,a.href+"?apri=app");
    });
  }
})();
