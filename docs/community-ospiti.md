# Proposta: Community ospiti

Candidato non attivo. Accesso senza email, password o azioni di login da parte del visitatore: Firebase Anonymous Auth crea un UID tecnico persistente sul dispositivo. L'amministratore conserva Google e il controllo del ruolo nel database. I messaggi ospite restano nella coda moderata, con alias pseudonimo generato dal server; il feed guestPublished è separato dallo storico published che contiene email. Nessun IP raccolto o memorizzato. Il ban UID può essere aggirato cancellando la sessione; un blocco IP affidabile richiede un backend fidato, informativa, conservazione limitata e misure contro i falsi positivi. Non usare servizi IP client o IP dichiarati dall'utente.

## Attivazione dopo revisione indipendente
- Verificare regole effettive e revisione del diff; non sovrascrivere regole sconosciute. Test emulatore e modello obbligatori. Il file previous contiene le regole del main di partenza, non certifica quelle live.
- Verificare l'informativa privacy aggiornata nel candidato, definire eliminazione dei dati e trattamento degli UID; nessuna esposizione dello storico agli ospiti. Attivare Anonymous nel progetto separato che-si-fa-community senza passare a Blaze.
- Rilasciare soltanto dopo tutti i controlli; tenere settings/guestOpen assente/false finché client, moderatore, regole e accesso admin non sono verificati. Il vecchio flusso Google rimane utilizzabile con guestOpen false. Impostare guestOpen true in console soltanto dopo prova completa e verifica privacy.
- Collaudo reale: ospite da browser pulito, invio, moderazione, alias, visibilità, segnalazione, blocco e accesso amministratore Google; prova negativa su storico e ruoli. Disattivare guestOpen se emerge un problema.
