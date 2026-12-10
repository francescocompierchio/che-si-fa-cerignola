"use strict";

const fs = require("node:fs");
const ID = /^[a-z0-9-]{1,180}$/;
const ORE = 60 * 60 * 1000;
const valido = n => Number.isSafeInteger(n) && n >= 0;

function osservazione(registro, data) {
  const eventi = {};
  for (const [id, record] of Object.entries(registro)) {
    if (!ID.test(id) || record?.enabled !== true || record.posterEnabled !== true) continue;
    const valori = ["poster", "open", "share"].map(campo => record[campo]?.count ?? 0);
    if (valori.every(valido)) eventi[id] = valori;
  }
  return {rilevataIl:data.toISOString(), eventi};
}

function calcolaTendenze(prima, dopo) {
  const ids = [];
  const intervallo = Date.parse(dopo.rilevataIl) - Date.parse(prima?.rilevataIl);
  if (!(intervallo >= 18 * ORE && intervallo <= 52 * ORE)) {
    return {rilevataIl:dopo.rilevataIl, ids};
  }
  const candidati = [];
  for (const [id, attuali] of Object.entries(dopo.eventi)) {
    const precedenti = prima.eventi?.[id];
    if (!Array.isArray(precedenti) || precedenti.length !== 3 || !precedenti.every(valido)) continue;
    const [esposizioni, aperture, condivisioni] = attuali.map((n, i) => n - precedenti[i]);
    if (esposizioni < 12 || aperture < 3 || aperture + condivisioni < 5 ||
        condivisioni < 0 || aperture > 2 * esposizioni || condivisioni > aperture) continue;
    const punteggio = (aperture + 2 * condivisioni) / (esposizioni + 20);
    candidati.push({id, punteggio});
  }
  candidati.sort((a,b) => b.punteggio - a.punteggio || a.id.localeCompare(b.id));
  return {rilevataIl:dopo.rilevataIl, ids:candidati.slice(0,4).map(x => x.id)};
}

function convalidaPubblico(dati, ora=Date.now()) {
  const eta = ora - Date.parse(dati?.rilevataIl);
  if (!(eta >= 0 && eta <= 52 * ORE) || !Array.isArray(dati.ids) ||
      dati.ids.length > 4 || new Set(dati.ids).size !== dati.ids.length ||
      !dati.ids.every(id => typeof id === "string" && ID.test(id))) return null;
  return {rilevataIl:dati.rilevataIl, ids:dati.ids};
}

module.exports = {osservazione,calcolaTendenze,convalidaPubblico};
if (require.main === module) {
  try {
    const [input, output] = process.argv.slice(2);
    if (!input || !output || fs.statSync(input).size > 4096) throw Error();
    const pubblico = convalidaPubblico(JSON.parse(fs.readFileSync(input,"utf8")));
    if (!pubblico) throw Error();
    fs.writeFileSync(output,JSON.stringify(pubblico) + "\n");
  } catch {
    console.error("Rilevazione tendenze assente, scaduta o non valida.");
    process.exitCode = 1;
  }
}
