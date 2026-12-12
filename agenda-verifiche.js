"use strict";
// Suggerimenti per il moderatore. Nessuna decisione automatica su eventi simili.
function verificheAgenda(eventi,tools){
  const segnalazioni=[],gruppi=new Map();
  const parole=testo=>new Set(tools.norm(testo).split(" ").filter(t=>t.length>=3));
  const simili=(a,b)=>{
    const comuni=[...a].filter(t=>b.has(t)).length;
    return comuni>=2&&2*comuni/(a.size+b.size)>=0.58;
  };
  const annualita=new Map([
    ["gruppo-di-lettura-biblioteca-di-comunita","2026-12-18"],
    ["cerimonia-di-conferimento-della-cittadinanza-onoraria-a-fra-giovanni","2027-02-14"],
    ["il-sangue-mai-lavato","2027-03-31"]
  ]);
  for(const e of eventi){
    const aggiungi=motivo=>segnalazioni.push({motivo,schede:[e]});
    const percorso="https://comune.cerignola.fg.it/vivere-il-comune/eventi/";
    if(e.fonteUrl?.startsWith(percorso)&&annualita.get(e.fonteUrl.slice(percorso.length).replace(/\/$/,""))===e.dataInizio)
      aggiungi("Verificare l’anno della fonte comunale prima di confermare la data");
    if(tools.dataCompleta(e).includes("Orario non comunicato"))aggiungi("Orario non comunicato");
    else if(/orario? da (verificare|confermare)/i.test(e.dataTesto))aggiungi("Orari da verificare con l’organizzatore");
    const gruppo=e.dataInizio+"|"+tools.norm(e.citta);
    const altri=gruppi.get(gruppo)||[];
    const nome=tools.norm(tools.titoloVisibile(e)), titolo=parole(nome);
    const ora=tools.fasciaOraria(e)?.[0], luogo=tools.norm(e.luogo);
    for(const a of altri){
      const sede=luogo&&(luogo===a.luogo||simili(parole(luogo),parole(a.luogo)));
      const stessoOrario=ora&&ora===a.ora;
      const simile=nome===a.nome||simili(titolo,a.titolo);
      if((sede&&stessoOrario)||(simile&&(sede||stessoOrario)))
        segnalazioni.push({motivo:"Possibile doppione · "+[simile?"titoli simili":"",sede?"stessa sede":"",stessoOrario?"stesso orario":""].filter(Boolean).join(" · "),schede:[a.e,e]});
    }
    altri.push({e,titolo,luogo,ora,nome});
    gruppi.set(gruppo,altri);
  }
  return segnalazioni.sort((a,b)=>b.schede.length-a.schede.length);
}
if(typeof module!=="undefined"&&module.exports)module.exports=verificheAgenda;
