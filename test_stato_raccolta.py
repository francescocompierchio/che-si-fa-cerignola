import unittest
import tempfile
from pathlib import Path
import stato_raccolta as s

class StatoFontiTests(unittest.TestCase):
    def test_blocco_riprova_e_recupero(self):
        m={"fonti": {}}
        t=[(None, {"nome":"locale"})]
        m=s.aggiorna(m, {"locale":{"stato":"HTTP 429"}}, 1000)
        self.assertEqual(s.pianifica(t,m,1001)[0],t)
        m=s.aggiorna(m, {"locale":{"stato":"HTTP 429"}}, 2000)
        self.assertEqual(s.pianifica(t,m,2001)[1],["locale"])
        self.assertEqual(s.pianifica(t,m,2001,True)[1],["locale"])
        self.assertEqual(s.pianifica(t,m,5600)[0],t)
        m=s.aggiorna(m, {"locale":{"stato":"ok","eventiEstratti":2}}, 5600)
        self.assertEqual(m["fonti"]["locale"]["blocchiConsecutivi"],0)
        self.assertEqual(s.pianifica(t,m,5601)[0],t)

    def test_vuoti_non_sospesi(self):
        m={"fonti":{}}
        for i in range(6):
            s.aggiorna(m,{"locale":{"stato":"ok","eventiEstratti":0}},i)
        self.assertEqual(s.riepilogo(m,[])["fontiDaRivedere"],["locale"])
        self.assertEqual(s.pianifica([(None,{"nome":"locale"})],m,7)[1],[])

    def test_adattiva(self):
        m={"fonti":{}}
        for i in range(12):
            s.aggiorna(m,{"secondaria":{"stato":"ok","eventiEstratti":0},"locale":{"stato":"ok","eventiEstratti":0,"prioritaria":True}},i)
        task=[(None,{"nome":"secondaria"}),(None,{"nome":"locale","prioritaria":True})]
        self.assertEqual(s.pianifica(task,m,12)[1],["secondaria"])
        self.assertEqual(s.pianifica(task,m,12)[0],[task[1]])
        self.assertEqual(len(s.pianifica(task,m,12,True)[0]),2)

    def test_la_pausa_dipende_dai_riscontri_pubblicati_e_rispetta_la_priorita_locale(self):
        memoria = {"fonti": {}}
        estrazioni_scartate = {"stato": "ok", "eventiEstratti": 20, "eventiUtili": 0}
        for ora in range(8):
            s.aggiorna(memoria, {
                "rumore": estrazioni_scartate,
                "cerignola": dict(estrazioni_scartate, prioritaria=True),
                "conferme": dict(estrazioni_scartate, eventiUtili=2),
            }, ora)
        compiti = [
            (None, {"nome": "rumore"}),
            (None, {"nome": "cerignola", "prioritaria": True}),
            (None, {"nome": "conferme"}),
        ]
        attivi, pause = s.pianifica(compiti, memoria, 8)
        self.assertEqual(pause, ["rumore"])
        self.assertEqual(attivi, compiti[1:])
        self.assertEqual(memoria["fonti"]["rumore"]["produttivita"], 0)
        self.assertEqual(memoria["fonti"]["conferme"]["produttivita"], 2)

    def test_movida_prima_senza_ignorare_blocchi(self):
        t=[(None,{"nome":"cultura","solo_cerignola":True}),(None,{"nome":"foggia","nightlife":True}),(None,{"nome":"cerignola","focus_serate":True,"solo_cerignola":True}),(None,{"nome":"altro"})]
        m={"fonti":{"cultura":{"valoreAppreso":20}}}
        self.assertEqual([x[1]["nome"] for x in s.pianifica(t,m,100)[0]],["cerignola","foggia","cultura","altro"])
        m["fonti"]["cerignola"]={"prossimoTentativo":200,"blocchiConsecutivi":2}
        self.assertEqual(s.pianifica(t,m,100)[1],["cerignola"])
        for i in range(12):
            s.aggiorna(m,{"foggia":{"stato":"ok","eventiEstratti":0,"focus_serate":True}},i)
        self.assertLessEqual(m["fonti"]["foggia"]["prossimoTentativo"],3611)

    def test_cache_invalida(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"fonti.json"
            p.write_text("non-json")
            self.assertEqual(s.carica(p),{"fonti":{}})

    def test_priorita_temporale_non_supera_pause(self):
        import apprendimento as a
        now=1760000000
        m={"fonti":{"a":{"prossimoTentativo":now+10,"blocchiConsecutivi":2,"fasce":{a.fascia(now):{"prove":20,"novita":2}}}}}
        tasks=[(None,{"nome":"a","prioritaria":True}),(None,{"nome":"b","prioritaria":True})]
        self.assertEqual(s.pianifica(tasks,m,now)[1],["a"])


    def test_budget_google_e_ripresa(self):
        def task(n,**kw):
            return (None,dict(nome=n,url="https://news.google.com/rss/search?q="+n,**kw))
        m={"fonti":{}}
        tasks=[task("auto",radar_autonomo=True,prioritaria=True,nightlife=True)]
        tasks += [task("locale"+str(i),prioritaria=True,nightlife=True) for i in range(10)]
        tasks += [task("territorio"+str(i),nightlife=True) for i in range(10)]
        tasks += [task("altro"+str(i)) for i in range(10)]
        tasks += [(None,{"nome":"diretto","url":"https://example.it/eventi"})]
        motivi={}
        attivi,pause=s.pianifica(tasks,m,100,motivi=motivi)
        self.assertEqual(len(attivi),5)
        self.assertEqual(attivi[0][1]["nome"],"auto")
        self.assertTrue(all(motivi[n]=="rotazione_budget_rss" for n in pause))
        s.aggiorna(m,{"auto":{"stato":"HTTP 429","dominio":s.GOOGLE_RSS,"riprovaDopoSecondi":7200}},100)
        self.assertEqual(s.budget_google(m,7299),0)
        self.assertEqual([x[1]["nome"] for x in s.pianifica(tasks,m,7299,True)[0]],["diretto"])
        attivi,pause=s.pianifica(tasks,m,7300)
        self.assertEqual(len(attivi),2)
        s.aggiorna(m,{"auto":{"stato":"ok","dominio":s.GOOGLE_RSS}},7300)
        self.assertEqual(s.budget_google(m,7301),3)

    def test_budget_google_rotazione(self):
        tasks=[(None,dict(nome="locale"+str(i),url="https://news.google.com/rss/search?q="+str(i),prioritaria=True,nightlife=True)) for i in range(12)]
        m={"fonti":{}}
        a,_=s.pianifica(tasks,m,100000)
        s.aggiorna(m,{t[1]["nome"]:{"stato":"ok","dominio":s.GOOGLE_RSS} for t in a},100000)
        b,_=s.pianifica(tasks,m,101800)
        self.assertFalse(set(t[1]["nome"] for t in a)&set(t[1]["nome"] for t in b))
        self.assertEqual(len(b),6)
