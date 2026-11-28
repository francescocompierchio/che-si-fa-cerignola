import unittest
from datetime import date, timedelta
from urllib.parse import parse_qs,urlsplit
import radar_autonomo_movida as r

TODAY=date(2026,11,28)
COMUNI={"Cerignola","Ordona","Carapelle","Foggia","Melfi"}
def fascia(c):
    return 0 if c=="Cerignola" else 1 if c in {"Ordona","Carapelle"} else 2
def ev(c,s,d="2026-12-01",url="https://example.it/evento/1",cat="Locali & Serate"):
    return dict(tipoContenuto="evento",citta=c,luogo=s,titolo="Serata DJ set",categoria=cat,dataInizio=d,fonteUrl=url)

class AutonomoTest(unittest.TestCase):
    def test_sedi_validate_e_deduplica(self):
        m={}
        rows=[ev("Cerignola","Club Aurora"),ev("Cerignola","Club Aurora"),ev("Cerignola","Via Roma 10"),
              ev("Roma","Pub Roma"),ev("Ordona","Pub Luna",cat="Famiglie & Bambini")]
        s=r.osserva(m,rows,TODAY,COMUNI,{},100)
        self.assertEqual(len(s["sedi"]),1)
        self.assertEqual(len(next(iter(s["sedi"].values()))["evidenze"]),1)
        r.osserva(m,rows,TODAY,COMUNI,{},200)
        self.assertEqual(s["nuoveSediUltimoCiclo"],0)
        self.assertEqual(len(next(iter(s["sedi"].values()))["evidenze"]),1)
    def test_rotazione_territoriale_e_limiti(self):
        m={}
        rows=[ev(c,"Club "+str(i),d) for c in COMUNI for i,d in enumerate(["2026-12-01","2026-12-02","2026-12-03"])]
        r.osserva(m,rows,TODAY,COMUNI,{},100)
        tasks=r.pianifica(m,100000,fascia,COMUNI,{"example.it"})
        slots=[t for t in tasks if t.get("radar_sede")]
        self.assertEqual(len(slots),5)
        self.assertEqual([sum(fascia(t["comune_radar"])==i for t in slots) for i in range(3)],[2,2,1])
        self.assertLessEqual(len(tasks),6)
        self.assertTrue(all(t["origini_note"] and t["max_schede_rss"]==2 for t in tasks))
        diag={t["nome"]:{"stato":"ok","novitaUtili":1} for t in tasks}
        r.registra(m,tasks,diag,100000)
        again=r.pianifica(m,100001,fascia,COMUNI,{"example.it"})
        self.assertFalse(set(t["nome"] for t in tasks)&set(t["nome"] for t in again))
    def test_editore_ignoto_solo_scoperta(self):
        m={}
        r.osserva(m,[ev("Ordona","Pub Luna"),ev("Ordona","Pub Luna","2026-12-02")],TODAY,COMUNI,{},100)
        tasks=r.pianifica(m,100000,fascia,COMUNI,set())
        t=next(t for t in tasks if "editore" in t["nome"])
        self.assertTrue(t["solo_scoperta"])
        self.assertIn("site:example.it",parse_qs(urlsplit(t["url"]).query)["q"][0])
    def test_memoria_scaduta_e_statico(self):
        m={}
        r.osserva(m,[ev("Cerignola","Club Aurora")],TODAY,COMUNI,{"Cerignola":[{"nome":"Club Aurora","alias":[]}]},100)
        self.assertTrue(next(iter(m["radarAutonomoMovida"]["sedi"].values()))["inRegistroStatico"])
        r.osserva(m,[],TODAY+timedelta(days=400),COMUNI,{},200)
        self.assertEqual(m["radarAutonomoMovida"]["sedi"],{})
    def test_social_solo_scoperta(self):
        m={}
        r.osserva(m,[ev("Cerignola","Club Aurora")],TODAY,COMUNI,{},100)
        t=next(t for t in r.pianifica(m,100000,fascia,COMUNI,set()) if "social" in t["nome"])
        self.assertTrue(t["solo_scoperta"])
        self.assertTrue(t["origini_note"])
