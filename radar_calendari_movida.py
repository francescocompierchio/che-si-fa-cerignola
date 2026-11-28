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

def fonti():
    out = [dict(nome="Quiz Dr Why "+nome, tipo="drwhy", url=DR+urlencode(
        dict(district=16,lang="it",nation=108,nresults=20,page=1,post="true",province=prov,query="")),
        focus_serate=True,nightlife=True,intervallo=10800)
        for prov,nome in ((71,"Foggia"),(110,"BAT"))]
    out += [dict(nome="Quiz Il Cervellone",tipo="cervellone",url=CV,focus_serate=True,nightlife=True,intervallo=10800),
            dict(nome="Open Data Puglia movida",tipo="opendata",url=OD,focus_serate=True,nightlife=True,intervallo=86400)]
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

def parse_drwhy(html,base,today,comuni):
    out=[]
    for tr in BeautifulSoup(html,"html.parser").select("tr"):
        cells=tr.find_all("td",recursive=False)
        if len(cells)<4:
            continue
        a=cells[0].select_one('a[href*="/events/pub/"]')
        url=_link(base,a,"/events/pub/")
        m=re.fullmatch(r"(Inaugurazione il|Prossimo evento)\s+(\d{2}/\d{2}/\d{4})",_text(cells[3]),re.I)
        addr=_text(cells[1])
        if not url or not m or " - " not in addr:
            continue
        street,city=addr.rsplit(" - ",1)
        venue=_text(a)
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
    """Non pubblica se le colonne indispensabili non sono riconosciute."""
    reader=csv.DictReader(io.StringIO(blob),dialect=csv.Sniffer().sniff(blob[:8192],delimiters=";,|\t"))
    headers=reader.fieldnames or []
    cols={k:next((h for h in headers if re.sub(r"[\s_-]+","",h).casefold() in names),None)
          for k,names in {
              "title":{"titolo","nomeevento","denominazione","title"},
              "city":{"comune","nomecomune","city","municipality"},
              "venue":{"luogo","sede","nomeluogo","locationname"},
              "start":{"datainizio","datainizioevento","startdate"},
              "end":{"datafine","datafineevento","enddate"},
              "url":{"url","urlevento","linkevento","eventurl","urlscheda"},
              "desc":{"descrizione","description","descrizioneevento"},
          }.items()}
    report={"colonne":headers[:80],"righe":0,"record2026":0,"recordFuturi":0,
            "schemaRiconosciuto":all(cols[k] for k in ("title","city","venue","start","url"))}
    out=[]
    for row in reader:
        report["righe"]+=1
        day=_date(row.get(cols["start"],""))
        if day and day.year==2026:
            report["record2026"]+=1
        if day and day>=today:
            report["recordFuturi"]+=1
        if not report["schemaRiconosciuto"]:
            continue
        def val(key):
            return str(row.get(cols[key]) or "").strip()
        title,city,venue,url,desc=(val(k) for k in ("title","city","venue","url","desc"))
        host=urlsplit(url).hostname or ""
        if urlsplit(url).scheme!="https" or not (host=="viaggiareinpuglia.it" or host.endswith(".viaggiareinpuglia.it")):
            continue
        if not re.search(r"\b(?:dj[\s-]*set|karaoke|quiz|discoteca|clubbing|musica dal vivo|cover band|cena spettacolo|aperitivo musicale|veglione|cenone)\b",title+" "+desc,re.I):
            continue
        if re.search(r"\b(?:annullat[oa]|rinviat[oa]|privat[oa])\b",title+" "+desc,re.I):
            continue
        raw=_record(title,city,venue,venue+", "+city,day,url,today,comuni,
                    (desc[:140]+" Fonte: ARET Pugliapromozione (CC BY 4.0).").strip())
        end=_date(val("end"))
        if raw and (not val("end") or end and end>=day and end<=today+timedelta(days=180)):
            if end:
                raw["dataFine"]=end.isoformat()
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
