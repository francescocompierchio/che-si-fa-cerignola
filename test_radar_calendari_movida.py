import unittest
from datetime import date
import radar_calendari_movida as r

TODAY=date(2026,11,28)
COMUNI={"trinitapoli":"Trinitapoli","foggia":"Foggia"}

class TestCalendariMovida(unittest.TestCase):
    def test_drwhy_data_esplicita(self):
        html='<table><tr><td><a href="/events/pub/abc">Taverna del Cappio</a></td><td>Via Roma 76 - Trinitapoli</td><td></td><td>Inaugurazione il 01/12/2026</td></tr><tr><td><a href="/events/pub/def">Altro</a></td><td>Via Roma - Foggia</td><td></td><td>Venerdì</td></tr></table>'
        rows=r.parse_drwhy(html,r.DR,TODAY,COMUNI)
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["dataInizio"],"2026-12-01")
    def test_cervellone(self):
        html='<table><tr><td><a href="?eventid=12">Martedì01/12/2026</a></td><td><a href="?locid=2">Pub A</a></td><td>Foggia</td><td>FG</td><td>Puglia</td></tr><tr><td><a href="?eventid=13">01/12/2026</a></td><td><a>Pub B</a></td><td>Roma</td><td>RM</td><td>Lazio</td></tr></table>'
        rows=r.parse_cervellone(html,r.CV,TODAY,COMUNI)
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["luogo"],"Pub A")
    def test_opendata(self):
        blob="titolo;comune;luogo;dataInizio;dataFine;url;descrizione\nDJ set;Foggia;Pub A;2026-12-01;2026-12-01;https://viaggiareinpuglia.it/evento/1;Musica dal vivo\nDJ set;Roma;Pub B;2026-12-01;;https://viaggiareinpuglia.it/evento/2;Musica\n"
        rows,audit=r.parse_opendata(blob,TODAY,COMUNI)
        self.assertEqual(len(rows),1)
        self.assertEqual(audit["record2026"],2)
    def test_schema_sconosciuto(self):
        rows,audit=r.parse_opendata("x;y\n1;2\n",TODAY,COMUNI)
        self.assertFalse(audit["schemaRiconosciuto"])
        self.assertEqual(rows,[])
    def test_schema_regionale_date_multiple(self):
        blob="nm_evento_it;comune;nome_location;indirizzo;data_inizio;data_fine;tipo_scheda;abstract_evento_it\nDJ set;Foggia;Via Roma 1;Pub A;2026-12-01 | 2026-12-08;2026-12-01 | 2026-12-08;evento;Musica dal vivo\n"
        rows,audit=r.parse_opendata(blob,TODAY,COMUNI)
        self.assertTrue(audit["schemaRiconosciuto"])
        self.assertEqual([x["dataInizio"] for x in rows],["2026-12-01","2026-12-08"])
        self.assertEqual(rows[0]["luogo"],"Pub A")
        self.assertEqual(rows[0]["fonteUrl"],r.CATALOGO)
    def test_intervallo(self):
        f=r.fonti()[-1]
        self.assertFalse(r.scaduta(f,{"fonti":{f["nome"]:{"ultimoTentativo":100}}},200))
        self.assertTrue(r.scaduta(f,{},200))

if __name__=="__main__":
    unittest.main()
