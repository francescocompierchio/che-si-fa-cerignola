"""Apprendimento operativo da eventi confermati, non da annunci ipotetici.

La memoria è salvata dal checkpoint esistente. Nuovi domini non sono mai
visitati direttamente o aggiunti alla allowlist; si usa discovery indicizzata.
"""
import re
from datetime import date, timedelta
from hashlib import sha256
from urllib.parse import urlencode
import radar_territorio

MAX_SEDI = 350
MAX_DOMINI = 150
MAX_EVIDENZE = 24
MAX_ETA = 365
TEMI = '(serata OR "dj set" OR karaoke OR "cena spettacolo" OR "musica dal vivo" OR "cover band" OR party OR quiz)'
GENERICI = {"pub", "bar", "locale", "ristorante", "discoteca", "centro storico",
            "centro città", "piazza", "location", "da definire", "varie sedi", "online"}
AGGREGATORI = {"news.google.com", "google.com", "facebook.com", "instagram.com",
              "t.me", "telegram.me", "dati.puglia.it", "viaggiareinpuglia.it"}

def nome(val):
    s = radar_territorio.nome_locale(val)
    if not s or s.casefold() in GENERICI or re.search(
            r"^(?:via|viale|piazza|corso|largo|contrada|strada|vicolo|teatro|chiesa|auditorium)\b", s, re.I):
        return ""
    return s

def chiave(citta, sede):
    return citta + "/" + re.sub(r"[\W_]+", "", sede.casefold())

def _iso(s):
    try:
        return date.fromisoformat(str(s))
    except (ValueError, TypeError):
        return None

def _stato(memoria):
    return memoria.setdefault("radarAutonomoMovida", {"sedi": {}, "editori": {}})

def _riduci_evidenze(evidenze, soglia):
    return dict(sorted(((k,v) for k,v in evidenze.items() if isinstance(v,str) and v>=soglia),
                       key=lambda kv:(kv[1],kv[0]),reverse=True)[:MAX_EVIDENZE])

def osserva(memoria, eventi, oggi, comuni, registro_statico, now):
    """Solo sedi documentate in eventi già validati/pubblicati o approvati.
    Una data/titolo ripetuta non aumenta il punteggio né rinnova la scadenza.
    """
    s = _stato(memoria)
    sedi, editori = s.setdefault("sedi",{}), s.setdefault("editori",{})
    prima = set(sedi)
    limite = (oggi-timedelta(days=MAX_ETA)).isoformat()
    noti = {chiave(c,nome(a)) for c,rr in registro_statico.items() for r in rr
            for a in [r.get("nome","")]+r.get("alias",[]) if nome(a)}
    for ev in eventi:
        if ev.get("tipoContenuto","evento")!="evento" or ev.get("categoria")!="Locali & Serate":
            continue
        c, v = ev.get("citta",""), nome(ev.get("luogo"))
        giorno = _iso(ev.get("dataInizio"))
        titolo = str(ev.get("titolo") or "").strip()
        host = radar_territorio.host_pubblico(ev.get("fonteUrl"))
        if c not in comuni or not v or v.casefold()==c.casefold() or not giorno or not titolo or not host:
            continue
        if not oggi-timedelta(days=MAX_ETA)<=giorno<=oggi+timedelta(days=180):
            continue
        k = chiave(c,v)
        # Una sede con due annunci dello stesso giorno non ottiene due voti.
        # Data e sede, non URL, sono il riferimento minimo conservativo.
        id_ev = sha256((k+"|"+giorno.isoformat()).encode()).hexdigest()[:16]
        ent = sedi.setdefault(k, {"citta":c,"nome":v,"evidenze":{},"primaOsservazione":now})
        ent["evidenze"][id_ev]=giorno.isoformat()
        ent["inRegistroStatico"] = k in noti
        if host not in AGGREGATORI:
            ed = editori.setdefault(host, {"evidenze":{},"comuni":{},"primaOsservazione":now})
            ed["evidenze"][id_ev]=giorno.isoformat()
            ed["comuni"][c]=max(ed["comuni"].get(c,""),giorno.isoformat())
    for ent in sedi.values():
        ent["evidenze"]=_riduci_evidenze(ent.get("evidenze",{}),limite)
        ent["inRegistroStatico"]=chiave(ent["citta"],ent["nome"]) in noti
    for ed in editori.values():
        ed["evidenze"]=_riduci_evidenze(ed.get("evidenze",{}),limite)
        ed["comuni"]={c:d for c,d in ed.get("comuni",{}).items() if c in comuni and d>=limite}
    ordine=sorted(((k,v) for k,v in sedi.items() if v["evidenze"] and v["citta"] in comuni),
                  key=lambda kv:(kv[1]["citta"]!="Cerignola",kv[1]["inRegistroStatico"],
                                 -len(kv[1]["evidenze"]),-max(date.fromisoformat(d).toordinal() for d in kv[1]["evidenze"].values()),kv[0]))
    s["sedi"]=dict(ordine[:MAX_SEDI])
    s["editori"]=dict(sorted(((h,v) for h,v in editori.items() if v["evidenze"] and v["comuni"]),
                            key=lambda kv:(-len(kv[1]["evidenze"]),kv[0]))[:MAX_DOMINI])
    s["nuoveSediUltimoCiclo"]=len(set(s["sedi"])-prima)
    return s

def _feed(nome_fonte,q,citta="",alias=(),scoperta=False):
    return {"nome":nome_fonte,"url":"https://news.google.com/rss/search?"+urlencode(
        {"q":q+" when:30d","hl":"it","gl":"IT","ceid":"IT:it"}),
        "radar_autonomo":True,"radar_movida":True,"nightlife":True,"focus_serate":True,
        "solo_cerignola":citta=="Cerignola","prioritaria":citta=="Cerignola",
        "comune_radar":citta,"alias_movida":list(alias),"max_schede_rss":2,
        "origini_note":True,"solo_scoperta":scoperta}

def pianifica(memoria,now,priorita_km,comuni,domini_noti):
    """Max 6 feed: 2 Cerignola, 2 cintura 25, 1 cintura 50, 1 editore/social.
    Sedi nuove ricevono un turno; successivamente contano novità pubblicate
    e tempo dall'ultima ricerca. Il nome della query resta stabile.
    """
    s=_stato(memoria)
    fonti=memoria.get("fonti",{})
    esiti=s.setdefault("esiti",{})
    candidati=[]
    for k,v in s.get("sedi",{}).items():
        c,n=v["citta"],nome(v["nome"])
        if c not in comuni or not n or not v.get("evidenze"):
            continue
        key="Radar autonomo sede "+sha256(k.encode()).hexdigest()[:16]
        last=esiti.get(key,{})
        f=fonti.get(key,{})
        # Novità vere, non il numero di risultati del motore di ricerca.
        score=float(f.get("valoreAppreso",0))
        ts=max(last.get("ultimoTentativo",0),f.get("ultimoTentativo",0))
        ore=6 if score>0 or c=="Cerignola" else 24
        if ts and now-ts<ore*3600 or f.get("prossimoTentativo",0)>now:
            continue
        ordine=(bool(ts),v.get("inRegistroStatico",False),-score,ts,-len(v["evidenze"]),k)
        task=_feed(key,f'"{n}" "{c}" {TEMI}',c,[n])
        task.update(radar_sede=k)
        candidati.append((priorita_km(c),ordine,task))
    out=[]
    for fascia,budget in ((0,2),(1,2),(2,1)):
        out.extend(t for _,_,t in sorted((x for x in candidati if x[0]==fascia),key=lambda x:x[1])[:budget])
    # Esplorazione di un editore con evidenza reale oppure ricerca indicizzata
    # social di un locale osservato. Nessuna autorizzazione di nuovi host.
    extra=[]
    for host,v in s.get("editori",{}).items():
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{2,180}\.[a-z]{2,24}",host) or host in AGGREGATORI:
            continue
        if len(v.get("evidenze",{}))<2:
            continue
        cs=sorted(c for c in v.get("comuni",{}) if c in comuni)
        if not cs:
            continue
        key="Radar autonomo editore "+host
        last=esiti.get(key,{}).get("ultimoTentativo",0)
        if last and now-last<24*3600:
            continue
        c=cs[0] if len(cs)==1 else ""
        q=f'site:{host} ('+" OR ".join('"'+x+'"' for x in cs[:6])+f') {TEMI}'
        task=_feed(key,q,c,scoperta=host not in domini_noti)
        extra.append((last,0,key,task))
    for k,v in s.get("sedi",{}).items():
        c,n=v["citta"],nome(v["nome"])
        if c not in comuni or not n or not v.get("evidenze"):
            continue
        key="Radar autonomo social "+sha256(k.encode()).hexdigest()[:16]
        last=esiti.get(key,{}).get("ultimoTentativo",0)
        if last and now-last<48*3600:
            continue
        task=_feed(key,f'"{n}" "{c}" (site:instagram.com OR site:facebook.com) {TEMI}',c,[n],True)
        extra.append((last,1 if c=="Cerignola" else 2,key,task))
    if extra:
        out.append(min(extra,key=lambda x:x[:3])[3])
    return out

def registra(memoria,fonti,diagnostica,now):
    s=_stato(memoria)
    esiti=s.setdefault("esiti",{})
    report=[]
    for f in fonti:
        d=diagnostica.get(f["nome"],{})
        esito=d.get("stato","non_eseguita")
        row={"fonte":f["nome"],"comune":f.get("comune_radar",""),"sede":f.get("radar_sede",""),
             "esito":esito,"soloScoperta":bool(f.get("solo_scoperta")),
             "eventiEstratti":d.get("eventiEstratti",0),"novitaUtili":d.get("novitaUtili",0)}
        if esito not in ("pausa","non_eseguita"):
            old=esiti.get(f["nome"],{})
            esiti[f["nome"]]={"ultimoTentativo":now,"tentativi":old.get("tentativi",0)+1,
                               "novitaTotali":old.get("novitaTotali",0)+int(row["novitaUtili"]),"ultimoEsito":esito}
        report.append(row)
    s["esiti"]=dict(sorted(((k,v) for k,v in esiti.items() if now-v["ultimoTentativo"]<=MAX_ETA*86400),
                          key=lambda kv:(-kv[1]["ultimoTentativo"],kv[0]))[:1000])
    return {"sediApprese":len(s.get("sedi",{})),
            "sediNonInRegistroStatico":sum(not v.get("inRegistroStatico") for v in s.get("sedi",{}).values()),
            "nuoveSedi":s.get("nuoveSediUltimoCiclo",0),"editoriOsservati":len(s.get("editori",{})),
            "ricerche":report}
