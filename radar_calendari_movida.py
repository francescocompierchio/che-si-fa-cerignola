"""Calendari pubblici della movida; nessun servizio a pagamento."""
import csv
import io
import re
from datetime import datetime, timedelta
from urllib.parse import urljoin, urlsplit, parse_qs, urlencode
from urllib.robotparser import RobotFileParser
from bs4 import BeautifulSoup
import requests

BOT = "CheSiFaCerignola"
DR = "https://rankings.drwhyquizlive.com/events/find?"
CV = "https://www.ilcervellone.it/dove-si-gioca/"
OD = "https://osservatorio.dms.puglia.it/opendata/puglia_eventi_attivita/eventi_attivita.csv"
CATALOGO = "https://dati.puglia.it/v2/dataset/cosa-fare-in-puglia-progressivo/risorsa/42f8e0d3-bc1b-46b7-9fa6-7d2a8ab94992"

def fonti():
    out = [dict(nome="Quiz Dr Why v3 "+nome, tipo="drwhy", url=DR+urlencode(
        dict(district=16,lang="it",nation=108,nresults=20,page=1,post="true",province=prov,query="")),
        focus_serate=True,nightlife=True,intervallo=10800)
        for prov,nome in ((71,"Foggia"),(110,"BAT"))]
    out += [dict(nome="Quiz Il Cervellone",tipo="cervellone",url=CV,focus_serate=True,nightlife=True,intervallo=10800),
            dict(nome="Open Data Puglia movida v2",tipo="opendata",url=OD,focus_serate=True,nightlife=True,intervallo=86400)]
    return out

def scaduta(fonte,memoria,now):
    last=memoria.get("fonti",{}).get(fonte["nome"],{}).get("ultimoTentativo",0)
    return not last or now-last>=fonte["intervallo"]

def _text(el):
    return " ".join(el.stripped_strings)

def _date(value):
    for fmt in ("%d/%m/%Y","%Y-%m-%d"):
        try:
            return datetime.strptime(str(value or "").strip()[:10],fmt).date()
        except ValueError:
            pass
    return None

def _record(title,city,venue,address,day,url,today,comuni,desc):
    city=comuni.get(city.strip().casefold())
    if not city or not venue.strip() or not day or not today<=day<=today+timedelta(days=180):
        return None
    return dict(titolo=title,citta=city,luogo=venue.strip(),indirizzoMappa=address.strip(),
                dataInizio=day.isoformat(),dataFine=day.isoformat(),fonteUrl=url,
                descrizione=desc,categoria="Locali & Serate")

def _link(base,el,prefix):
    if not el:
        return ""
    url=urljoin(base,el.get("href",""))
    a,b=urlsplit(base),urlsplit(url)
    return url if b.scheme=="https" and a.netloc==b.netloc and b.path.startswith(prefix) else ""

DRWHY_SEDI = {
    "/events/pub/6aff274d7796b311c8fa7523": ("Trinitapoli", "La Taverna del Cappio"),
    "/events/pub/6ab2891a7796b034e4d06c9d": ("Foggia", "Al Posto Giusto"),
}

def nome_sede_drwhy(url,city):
    p=urlsplit(url)
    sede=DRWHY_SEDI.get(p.path.rstrip("/")) if p.hostname=="rankings.drwhyquizlive.com" else None
    return sede[1] if sede and sede[0].casefold()==str(city).strip().casefold() else ""

def correggi_sede_drwhy(raw):
    """Ripara anche le schede già pubblicate, limitatamente agli ID verificati."""
    sede=nome_sede_drwhy(str(raw.get("fonteUrl") or ""),raw.get("citta",""))
    if not sede:
        return raw
    titolo=str(raw.get("titolo") or "")
    luogo=str(raw.get("luogo") or "")
    if luogo==sede and titolo.endswith(" – "+sede):
        return raw
    if not re.match(r"^(?:Inaugurazione|Serata quiz) Dr\. Why\b",titolo,re.I):
        return raw
    return dict(raw,luogo=sede,titolo=titolo.split(" – ",1)[0]+" – "+sede)

def parse_drwhy(html,base,today,comuni):
    out=[]
    for tr in BeautifulSoup(html,"html.parser").select("tr"):
        cells=tr.find_all("td",recursive=False)
        if len(cells)<4:
            continue
        a=tr.select_one('a[href*="/events/pub/"]')
        url=_link(base,a,"/events/pub/")
        m=next((m for cell in cells for m in [re.search(r"(Inaugurazione\s+il|Prossimo\s+evento)\s*:?\s*(\d{2}/\d{2}/\d{4})",_text(cell),re.I)] if m),None)
        addr=next((_text(cell) for cell in cells if " - " in _text(cell) and _text(cell).rsplit(" - ",1)[-1].strip().casefold() in comuni),"")
        if not url or not m or not addr:
            continue
        street,city=addr.rsplit(" - ",1)
        venue=nome_sede_drwhy(url,city)
        if not venue:
            # La prima colonna "Nome pub" contiene il nome e il pulsante Visualizza;
            # il link può invece contenere l'indirizzo o essere solo un'icona.
            venue=re.sub(r"\s*\bVisualizza\b\s*"," ",_text(cells[0]),flags=re.I).strip()
            if not venue or venue.casefold()==addr.casefold() or re.match(r"^(?:via|viale|piazza|corso|largo|contrada|strada|vicolo)\b",venue,re.I) or " - " in venue and venue.rsplit(" - ",1)[-1].strip().casefold() in comuni:
                continue
        title=("Inaugurazione Dr. Why" if m[1].casefold().startswith("inaugurazione") else "Serata quiz Dr. Why")+" – "+venue
        raw=_record(title,city,venue,street+", "+city,_date(m[2]),url,today,comuni,
                    "Quiz dal vivo Dr. Why. Orari e modalità di accesso da verificare presso il locale.")
        if raw:
            out.append(raw)
    return out

def parse_cervellone(html,base,today,comuni):
    out=[]
    for tr in BeautifulSoup(html,"html.parser").select("tr"):
        cells=tr.find_all("td",recursive=False)
        if len(cells)<5:
            continue
        a=cells[0].select_one('a[href*="eventid="]')
        url=_link(base,a,"/dove-si-gioca/")
        d=re.search(r"\d{2}/\d{2}/\d{4}",_text(cells[0]))
        venue=cells[1].select_one("a")
        if not url or not parse_qs(urlsplit(url).query).get("eventid") or not d or not venue:
            continue
        city,name=_text(cells[2]),_text(venue)
        raw=_record("Serata quiz Il Cervellone – "+name,city,name,name+", "+city,_date(d[0]),url,today,comuni,
                    "Quiz dal vivo Il Cervellone. Orari e modalità di accesso da verificare presso il locale.")
        if raw:
            out.append(raw)
    return out

def _robots(session,url):
    p=urlsplit(url)
    rp=session.get(p.scheme+"://"+p.netloc+"/robots.txt",headers={"User-Agent":BOT},timeout=(5,12),allow_redirects=False)
    if rp.status_code in (404,410):
        return True
    if rp.status_code!=200:
        return False
    robot=RobotFileParser()
    robot.parse(rp.text.splitlines())
    return robot.can_fetch(BOT,url)

def _get(session,url,stream=False):
    return session.get(url,headers={"User-Agent":BOT},timeout=(5,25),allow_redirects=False,stream=stream)

def parse_opendata(blob,today,comuni):
    """Schema regionale reale; non trasforma date multiple in intervalli continui."""
    reader=csv.DictReader(io.StringIO(blob),dialect=csv.Sniffer().sniff(blob[:8192],delimiters=";,|\t"))
    headers=reader.fieldnames or []
    cols={k:next((h for h in headers if re.sub(r"[\s_-]+","",h).casefold() in names),None)
          for k,names in {
              "title":{"titolo","nomeevento","denominazione","title","nmeventoit"},
              "city":{"comune","nomecomune","city","municipality"},
              "venue":{"luogo","sede","nomeluogo","locationname","nomelocation"},
              "start":{"datainizio","datainizioevento","startdate"},
              "end":{"datafine","datafineevento","enddate"},
              "url":{"url","urlevento","linkevento","eventurl","urlscheda"},
          }.items()}
    report={"colonne":headers[:100],"righe":0,"record2026":0,"recordFuturi":0,
            "recordFuturiLocali":0,"recordMovidaLocali":0,
            "schemaRiconosciuto":all(cols[k] for k in ("title","city","venue","start","end"))}
    regional="nm_evento_it" in headers
    out=[]
    def dates(s):
        parts=[p.strip() for p in str(s or "").split("|")]
        return [_date(p) if re.fullmatch(r"\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4}",p) else None for p in parts]
    for row in reader:
        report["righe"]+=1
        starts=dates(row.get(cols["start"],""))
        if any(d and d.year==2026 for d in starts):
            report["record2026"]+=1
        if not any(d and d>=today for d in starts):
            continue
        report["recordFuturi"]+=1
        if not report["schemaRiconosciuto"]:
            continue
        def val(key):
            return str(row.get(cols[key]) or "").strip()
        title,city,venue,url=(val(k) for k in ("title","city","venue","url"))
        if city.casefold() not in comuni:
            continue
        report["recordFuturiLocali"]+=1
        if regional and str(row.get("tipo_scheda") or "").strip().casefold()!="evento":
            continue
        desc=next((str(row.get(k)).strip() for k in ("abstract_evento_it","snippet_evento_it","descrizione","description","dsc_evento_it") if row.get(k)), "")
        if not re.search(r"\b(?:dj[\s-]*set|karaoke|quiz|discoteca|clubbing|musica dal vivo|cover band|cena spettacolo|aperitivo musicale|veglione|cenone)\b",title+" "+desc,re.I):
            continue
        if re.search(r"\b(?:annullat[oa]|rinviat[oa]|privat[oa])\b",title+" "+desc,re.I):
            continue
        report["recordMovidaLocali"]+=1
        host=urlsplit(url).hostname or ""
        if urlsplit(url).scheme!="https" or not (host=="viaggiareinpuglia.it" or host.endswith(".viaggiareinpuglia.it")):
            if not regional:
                continue
            url=CATALOGO
        address=str(row.get("indirizzo") or "").strip()
        street=re.compile(r"^(?:via|viale|piazza|corso|largo|contrada|strada|vicolo)\b",re.I)
        if regional and street.search(venue) and address and not street.search(address):
            venue,address=address,venue
        if not venue or venue.casefold() in {"nd","n.d.","nan","none",city.casefold()}:
            continue
        ends=dates(val("end")) if val("end") else starts
        if len(ends)!=len(starts) or any(d is None for d in starts+ends):
            continue
        for day,end in zip(starts,ends):
            if end<day or end>today+timedelta(days=180):
                continue
            if regional and day!=end:
                if str(row.get("flg_continuato") or "").casefold()!="true" or str(row.get("giorni_chiusura") or "").strip() or str(row.get("cadenza") or "").strip().casefold() not in ("","nessuna"):
                    continue
            clean=BeautifulSoup(desc,"html.parser").get_text(" ",strip=True)
            raw=_record(title,city,venue,(address or venue)+", "+city,day,url,today,comuni,
                        (clean[:140]+" Fonte: ARET Pugliapromozione (CC BY 4.0).").strip())
            if raw:
                raw["dataFine"]=end.isoformat()
                raw["raccoltaAutomatica"]=True
                out.append(raw)
    return out,report

def raccogli(session,fonte,today,comuni):
    url=fonte["url"]
    report={"pagineScaricate":0,"eventiEstratti":0}
    result=[]
    try:
        if not _robots(session,url):
            return [],dict(report,stato="robots_non_verificato_o_vietato")
        if fonte["tipo"]=="opendata":
            with _get(session,url,stream=True) as resp:
                if resp.status_code!=200:
                    return [],dict(report,stato=f"HTTP {resp.status_code}")
                data=bytearray()
                for chunk in resp.iter_content(65536):
                    data.extend(chunk)
                    if len(data)>32*1024*1024:
                        return [],dict(report,stato="dimensione_eccessiva")
                result,audit=parse_opendata(data.decode("utf-8-sig"),today,comuni)
                report.update(audit,pagineScaricate=1)
                return result,dict(report,stato="ok" if audit["schemaRiconosciuto"] else "schema_da_verificare")
        resp=_get(session,url)
        if resp.status_code!=200:
            return [],dict(report,stato=f"HTTP {resp.status_code}")
        report["pagineScaricate"]=1
        if fonte["tipo"]=="drwhy":
            result=parse_drwhy(resp.text,url,today,comuni)
            report["righeConDataEsplicita"]=len(re.findall(r"(?:Inaugurazione\s+il|Prossimo\s+evento)", BeautifulSoup(resp.text,"html.parser").get_text(" ",strip=True),re.I))
        else:
            result=parse_cervellone(resp.text,url,today,comuni)
            soup=BeautifulSoup(resp.text,"html.parser")
            m=re.search(r"Totale serate[^:]*:\s*(\d+)",soup.get_text(" ",strip=True),re.I)
            pages=min(40,(int(m[1])+19)//20) if m else 1
            if pages>1:
                slot=datetime.now().astimezone().hour//3+today.toordinal()*8
                for i in range(min(5,pages-1)):
                    page=2+(slot*5+i)%(pages-1)
                    next_url=url+"?"+urlencode({"pg":page})
                    if not _robots(session,next_url):
                        break
                    rr=_get(session,next_url)
                    if rr.status_code!=200:
                        return result,dict(report,stato=f"HTTP {rr.status_code}")
                    report["pagineScaricate"]+=1
                    result+=parse_cervellone(rr.text,next_url,today,comuni)
        return result,dict(report,stato="ok")
    except (requests.RequestException,UnicodeError,csv.Error,ValueError):
        return [],dict(report,stato="errore")
