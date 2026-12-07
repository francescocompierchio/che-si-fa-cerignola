# Operazioni editoriali tramite GitHub

## Invio tramite il connettore

Utilizza questo percorso solo dopo l'attivazione registrata dal titolare. Serve una richiesta esplicita per l'operazione e l'evento indicato. L'identità restituita da `get_user_login` deve essere `francescocompierchio` (ID `359093856`). Una sessione ChatGPT con un altro account o con GitHub in sola lettura non può operare.

1. Controlla l'evento e le eventuali copie nell'app e negli archivi pubblici. Ricava la chiave di un evento manuale da `eventiManuali.json` e la decisione da `moderazioneEventi.json`, depositati nell'istanza RTDB pubblica dichiarata nel sito. Leggi solo ciò che serve e non copiare il contenuto integrale in commenti o log. Per le operazioni su una versione esistente calcola `contentVersion(record)` da `scripts/operazioni-eventi.cjs` sul record esatto. L'assenza di una decisione si rappresenta con `null`. Il digest è SHA-256 del JSON con chiavi ordinate ricorsivamente, senza spazi.
2. Genera un UUID v4 minuscolo. Crea `operazioni-eventi/<uuid>` da `main` con `create_branch`. Con `create_file` aggiungi `eventi-admin/richieste/<uuid>.json` in UTF-8. Il singolo file descrive una sola operazione. Scrivi solo dati editoriali già destinati alla pubblicazione. Il repository è pubblico.
3. Se c'è una locandina, prepara un JPEG reale fino a 300 KB e al massimo 2200 pixel per lato, senza metadati non necessari. Carica i byte con `create_blob` e `encoding=base64`, aggiungi `locandine/admin/<uuid>.jpg` con `create_tree` e `create_commit` e aggiorna soltanto il ramo della richiesta con `update_ref`. Nel JSON inserisci in `poster` lo SHA-256 dei byte JPEG. Il workflow confronta l'impronta e verifica che la risorsa HTTPS ancorata al commit sia raggiungibile. I contesti privi di accesso ai byte o agli strumenti Git Data possono inviare richieste indipendenti dalla locandina. Per una richiesta che include la locandina completa l'invio in un contesto con accesso al file e Git Data.
4. Apri una PR verso `main` con `create_pull_request`. Controlla che il diff contenga solo la richiesta e il JPEG previsto, entrambi aggiunti, sullo SHA esatto. Segui le revisioni richieste dal protocollo e da GitHub. Integra solo quando autorizzato. Issue, commenti, label, push su rami di lavoro e PR da fork non sono comandi di produzione.
5. Trova il job `pubblica` della PR unita nel workflow `Operazioni editoriali da GitHub`. Verifica ID richiesta, SHA unito, esito e link nel log. Il workflow conferma la rilettura anonima del dato pubblico. Apri il link per verificare la scheda, l'evidenza e l'immagine o la rimozione. Il badge delle pagine SEO statiche segue anche il successivo aggiornamento ordinario. Se il job fallisce dopo una possibile scrittura, rileggi prima lo stato pubblico. Occorre un nuovo UUID e una nuova verifica per un nuovo tentativo. La riesecuzione dello stesso lavoro è bloccata.

### Schema della richiesta

Ogni richiesta contiene `version: 1`, `id` corrispondente al nome del file e uno dei valori indicati in `action`.

| Azione | Campi aggiuntivi | Risultato |
| --- | --- | --- |
| `inserisci` | `event`, `poster` facoltativo | Crea una voce manuale. `event.inEvidenza` determina il valore di partenza. |
| `modifica` | `target`, `expected`, `event`, `poster` facoltativo | Aggiorna una voce manuale. Ometti `poster` per conservare la locandina. Usa `null` per rimuoverla. |
| `eliminaManuale` | `target`, `expected` | Elimina il record manuale identificato. Se la stessa sorgente esiste nell'archivio automatico può essere nascosta separatamente. |
| `evidenzia` | `event` come identità, `expected` | Aggiunge l'evidenza con una decisione reversibile. |
| `togliEvidenza` | `event` come identità, `expected` | Mostra l'evento come ordinario. |
| `nascondi` | `event` come identità, `expected` | Nasconde l'evento anche nei contenuti generati, rispettando la sincronizzazione del sito. |
| `ripristina` | `event` come identità, `expected` | Rimuove la decisione di moderazione, ripristinando lo stato originale. |

`target` è la chiave RTDB di una voce manuale. Per `inserisci` e `modifica`, `event` contiene `titolo`, `citta`, `categoria`, `luogo`, `dataInizio`, `dataFine`, `dataTesto`, `indirizzoMappa`, `descrizione`, `costo`, `fonteUrl` e `inEvidenza`. Le date sono ISO, l'orario pubblico usa `HH:MM` e l'evidenza è booleana. Usa stringa vuota per costo o fonte assenti. L'identità ridotta contiene solo `titolo`, `citta`, `luogo` e `dataInizio`. Per modificare titolo, luogo, comune o data di un evento già moderato occorre prima risolvere la decisione attiva, così un'identità modificata non rende visibile una scheda nascosta per errore.

## Attivazione riservata al titolare o all'operatore autorizzato

1. Integra il codice revisionato con il workflow di produzione spento. Controlla il deploy del lettore di moderazione prima di usare lo stato `evidenza`.
2. In Firebase Authentication crea un utente tecnico distinto dall'amministratore, mediante il provider email/password già in uso. Genera una password casuale nella sessione autorizzata. Mantieni Firebase Spark. L'identità è un normale utente Firebase, senza ruoli IAM, account di servizio o privilegi Admin SDK.
3. Nell'ambiente GitHub `produzione-eventi` limita i deployment al ramo `main`. Imposta `CSF_EVENT_WORKER_EMAIL` e `CSF_EVENT_WORKER_PASSWORD` come Environment Secrets, `CSF_FIREBASE_API_KEY` e `CSF_EVENT_WORKER_UID` come variabili dell'ambiente. La chiave web Firebase è configurazione pubblica del progetto. Conserva la password soltanto nel secret, senza transitarla nelle chat, nelle PR, nei log o nei file locali. Lascia disattivata la variabile repository `CSF_EVENT_WORKER_ENABLED` fino alla fine.
4. Confronta le regole attive con `operazioni-eventi.rules.fragment.json`. Inserisci la nuova scrittura sul solo figlio di `eventiManuali` e la nuova alternativa sul solo figlio di `moderazioneEventi`. Conserva tutte le regole, i validatori preesistenti e la condizione del titolare. Sostituisci i due UID segnaposto nella console, mai in Git. Se nell'istanza esistono condizioni aggiuntive, verifica e mantienile anche per l'identità tecnica. Ripeti il collaudo con emulatore sulle regole risultanti e confronta il diff prima della pubblicazione.
5. Quando rilascio, ambiente e regole sono verificati, imposta a `true` la variabile repository `CSF_EVENT_WORKER_ENABLED`. Collauda una correzione editoriale concordata usando il connettore, verifica produttore della PR, esiti dei controlli, rilettura in sola lettura e browser. Per arrestare il canale togliendo `CSF_EVENT_WORKER_ENABLED`, disabilita l'utente tecnico e ritira le due alternative di scrittura. Non serve cambiare il piano o il ciclo di raccolta.

GitHub registra autore, merge, SHA e run. Il job verifica l'identità numerica del repo e del titolare, il ramo sorgente, l'insieme dei file e il contenuto del merge. Gli input sono trattati come dati. Il codice in esecuzione proviene dallo SHA fidato del workflow sul ramo di base. Firebase limita l'identità tecnica ai due percorsi. La scrittura condizionale mediante ETag impedisce a una richiesta con versione vecchia di sovrascrivere un cambiamento concorrente.
