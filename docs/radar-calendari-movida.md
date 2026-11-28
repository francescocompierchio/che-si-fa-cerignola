# Radar calendari movida — 28 novembre 2026

Nuove fonti pubbliche: Dr Why (FG, BAT), Il Cervellone (paginazione limitata), dataset ARET Pugliapromozione CC BY 4.0. Nessuna chiave, API a pagamento, scraping di social o modifica Firebase.

- Dr Why: https://rankings.drwhyquizlive.com/events/find?district=16&lang=it&nation=108&nresults=20&page=1&post=true&province=71&query= — appuntamenti datati e sedi; nessuna ricorrenza inferita dal giorno della settimana.
- Il Cervellone: https://www.ilcervellone.it/dove-si-gioca/ — elenco nazionale con date e comuni, scansione a blocchi; la copertura non è esaustiva.
- Regione: https://dati.puglia.it/v2/dataset/cosa-fare-in-puglia-progressivo — directory CSV aggiornata 28/11/2026 04:10. Lo schema reale e i record 2026 non sono stati scaricabili nell'ambiente di preparazione: connettore prudente, diagnostica colonne e conteggi, nessun record pubblicato se schema non riconosciuto.
- Artisti: Angelo Erinnio e 3puntozero/ZeroxZero documentati da https://www.cerignolaviva.it/notizie/l-autunno-a-cerignola-in-piazza-matteotti-vino-olio-ed-eccellenze-del-territorio/ e https://www.showgroup.it/vetrina/angelo-erinnio-dj; Vasco Rock https://vascorock.altervista.org/live/ (tappa Orta Nova storica, non evento futuro).

Controllo robots a runtime, stop su blocchi, intervalli 3h/24h con memoria esistente; normalizzazione e deduplicazione a valle. I test fixture non sostituiscono il collaudo live. Non vengono inferiti orari o prezzi.