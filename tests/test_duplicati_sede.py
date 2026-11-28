import unittest
from aggiorna_eventi import integra_dettagli_serata, sono_duplicati, evento_incontro_autore

class TestDuplicatiSede(unittest.TestCase):
    def test_titolo_breve_stessa_sede(self):
        a = dict(citta="Cerignola", titolo="Cerignola | La Mandragola - Massimo Venturiello", luogo="Teatro Mercadante", dataInizio="2027-02-23", dataFine="2027-02-23")
        b = dict(a, titolo="LA MANDRAGOLA", luogo="Teatro Comunale S. Mercadante")
        self.assertTrue(sono_duplicati(a,b))
        self.assertFalse(sono_duplicati(a,dict(b,dataInizio="2027-02-24",dataFine="2027-02-24")))

    def test_around_us_alias_documentati_della_sede(self):
        nightoutz = dict(citta="Bisceglie", categoria="Locali & Serate", titolo="Around Us",
                        luogo="Divine Club", dataInizio="2026-11-28", dataFine="2026-11-28")
        editore = dict(nightoutz, luogo="Divinae Follie",
                       titolo="Bisceglie | Around Us con Salomé Le Chat, Skizzo e Innocent Soul")
        self.assertTrue(sono_duplicati(nightoutz, editore))
        self.assertFalse(sono_duplicati(nightoutz, dict(editore, luogo="Idol Club")))
        self.assertFalse(sono_duplicati(nightoutz, dict(editore, dataInizio="2026-11-29", dataFine="2026-11-29")))

    def test_around_us_conserva_orario_e_locandina(self):
        nightoutz = dict(citta="Bisceglie", categoria="Locali & Serate", titolo="Around Us",
                        luogo="Divine Club", dataInizio="2026-11-28", dataFine="2026-11-28",
                        dataTesto="Sab 28 Nov 2026 · Ore 23:00")
        editore = dict(nightoutz, luogo="Divinae Follie", dataTesto="Sab 28 Nov 2026",
                       locandinaUrl="https://editore.example/locandina.jpg")
        unito = integra_dettagli_serata(editore, nightoutz)
        self.assertEqual(unito["locandinaUrl"], editore["locandinaUrl"])
        self.assertIn("23:00", unito["dataTesto"])
        self.assertEqual(integra_dettagli_serata(nightoutz, editore)["locandinaUrl"], editore["locandinaUrl"])
        self.assertEqual(integra_dettagli_serata(editore, dict(nightoutz, luogo="Idol Club")), editore)

    def test_veglione_regiohotel_stesso_programma_conserva_dettagli(self):
        a = dict(citta="Manfredonia", luogo="Regiohotel Manfredi", categoria="Locali & Serate",
                 dataInizio="2026-12-31", dataFine="2026-12-31",
                 fonteUrl="https://regiohotel.it/it/promo/cenone-di-san-silvestro-e-pranzo-di-capodanno",
                 titolo="Cenone / veglione di Capodanno – Regiohotel Manfredi",
                 dataTesto="Gio 31 Dic 2026", locandinaUrl="https://example.org/poster.jpg")
        b = dict(a, titolo="Gran Galà di San Silvestro – Regiohotel Manfredi",
                 dataTesto="Gio 31 Dic 2026 · Ore 20:30", costo="120 €", locandinaUrl="")
        self.assertTrue(sono_duplicati(a,b))
        self.assertEqual(integra_dettagli_serata(a,b), integra_dettagli_serata(b,a))
        self.assertEqual(integra_dettagli_serata(a,b)["costo"], "120 €")
        self.assertEqual(integra_dettagli_serata(a,b)["dataTesto"], b["dataTesto"])
        self.assertEqual(integra_dettagli_serata(a,b)["locandinaUrl"], a["locandinaUrl"])
        pranzo = dict(b, titolo="Pranzo di Capodanno – Regiohotel Manfredi",
                      dataInizio="2027-01-01", dataFine="2027-01-01")
        self.assertFalse(sono_duplicati(a,pranzo))
        self.assertFalse(sono_duplicati(a,dict(b,luogo="Hotel diverso")))

    def test_incontri_autore_non_spettacoli(self):
        self.assertTrue(evento_incontro_autore("Il vizio della ferocia – Festival", "A dialogare con l'autore sarà una giornalista."))
        self.assertTrue(evento_incontro_autore("Presentazione del romanzo", ""))
        self.assertFalse(evento_incontro_autore("Concerto di Natale", "A dialogare con l'autore sarà un musicista."))
        self.assertFalse(evento_incontro_autore("Festival musicale", "Un evento con autori e artisti."))

    def test_xceed_identificativo_invariato_titoli_diversi(self):
        a=dict(citta="Barletta",luogo="Luma Club",categoria="Locali & Serate",
               dataInizio="2026-12-05",dataFine="2026-12-05",titolo="The peak w/INKAARI",
               fonteUrl="https://xceed.me/it/barletta/event/the-peak-w-inkaari/254347",
               locandinaUrl="https://example.org/stale.png")
        b=dict(a,titolo="UNA NOCHE DE PERREO",fonteUrl="https://xceed.me/it/barletta/event/luma-club-presents-una-noche-de-perreo/254347",locandinaUrl="https://example.org/current.png")
        self.assertTrue(sono_duplicati(a,b))
        self.assertEqual(integra_dettagli_serata(a,b),b)
        self.assertEqual(integra_dettagli_serata(b,a),b)
        self.assertFalse(sono_duplicati(a,dict(b,dataInizio="2026-12-06",dataFine="2026-12-06")))
        self.assertFalse(sono_duplicati(a,dict(b,fonteUrl=b["fonteUrl"].replace("254347","254348"))))
