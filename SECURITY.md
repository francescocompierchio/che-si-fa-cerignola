# Sicurezza e continuità del progetto

## Segnalazioni responsabili
Non pubblicare credenziali, dati personali, vulnerabilità sfruttabili o esportazioni dei database in issue o pull request. Utilizzare la segnalazione privata di vulnerabilità di GitHub se abilitata dal titolare; in alternativa concordare un canale privato tramite i contatti ufficiali indicati nell'informativa privacy.

## Regole di manutenzione
- Il sito pubblico e le attività automatiche devono continuare a funzionare. Le modifiche passano da branch e pull request, con collaudi prima della pubblicazione.
- Non introdurre servizi a pagamento, cambiare piano Firebase, modificare visibilità del repository o ruotare credenziali senza una migrazione verificata e l'accesso amministrativo necessario.
- Conservare token, chiavi private e credenziali di servizio esclusivamente nei gestori di segreti. Le chiavi Firebase di configurazione client non equivalgono a credenziali amministrative: la sicurezza dei dati dipende da autenticazione e regole effettivamente distribuite.
- Non pubblicare dump Firebase, chiavi di firma Android o backup di dati personali. Conservare backup indipendenti e cifrati quando contengono materiale riservato.
- I controlli automatici sulle credenziali non sostituiscono secret scanning di GitHub, controllo della cronologia, revisione dei permessi e audit del backend live.
- Non inserire nuove chiavi in chat, screenshot, commit o log. Se una credenziale è stata condivisa, revocarla/ruotarla presso il fornitore e sostituirla nei secret senza divulgarne il valore.
- Le modifiche del codice con ChatGPT continuano tramite il connettore GitHub autorizzato dal titolare. Nessun accesso di terzi è necessario.

## Ripristino
Il branch `backup-pre-tutela-20261129` conserva lo stato precedente a questi interventi. È un riferimento nello stesso repository, non un backup indipendente. Prima di un ripristino verificare i cambiamenti più recenti, non sovrascrivere gli eventi pubblicati e non forzare il push su main.
