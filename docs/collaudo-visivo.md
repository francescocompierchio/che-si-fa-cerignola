# Collaudo visivo

Il workflow Collaudo visivo app genera screenshot PNG e report JSON, senza pubblicarli su GitHub Pages. Usa esclusivamente un server HTTP locale del checkout pubblico, contesti browser nuovi e richieste esterne bloccate. Non accede a Firebase, Analytics, account, token o notifiche reali. Non modifica l'app.

Quattro viewport (Android, layout iPhone, tablet, desktop), due temi, quattro viste (home, scheda chiusa, scheda aperta, filtri): 32 immagini per esecuzione. Il layout iPhone è simulato in Chromium, non Safari reale. I dati sono quelli del checkout; le immagini remote e i servizi esterni sono volutamente esclusi. Le segnalazioni di overflow/errori sono diagnostiche, non una certificazione estetica.

Su PR/push che modificano file di UI o questo sistema, oppure manualmente. Nessun timer. Runner Linux standard del repository pubblico. Artefatti temporanei per tre giorni, scaricabili dalla pagina Actions della singola esecuzione; nessuna pubblicazione sul sito. La suite funzionale esistente rimane invariata. Il proprietario può sospendere il workflow se necessario. Non introdurre servizi o runner a pagamento.
