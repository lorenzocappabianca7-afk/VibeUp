# Privacy da aggiornare prima di attivare nuove funzioni

Questo file elenca cosa aggiungere all’informativa privacy **prima** di accendere funzioni oggi spente in produzione.

Non attivare queste funzioni finché la privacy non è aggiornata e rivista.

## Stripe (pagamenti)

Oggi i pagamenti non sono attivi in produzione. Prima di accendere Stripe, aggiungere alla privacy:

- quali dati di pagamento si raccolgono (importo, esito, identificativi della sessione di pagamento; non il numero completo della carta, se resta presso Stripe)
- a cosa servono (caparra, eventuale saldo, rimborsi)
- base giuridica
- tempi di conservazione, anche per obblighi fiscali
- che Stripe tratta i dati come fornitore
- dove Stripe tratta i dati e con quali garanzie, solo dopo averle verificate
- come l’utente può chiedere accesso o cancellazione, tenendo conto degli obblighi di legge

## Funzioni AI (OpenAI o altri)

Oggi nessuna funzione AI è attiva in produzione. Prima di accendere OpenAI o un altro fornitore AI, aggiungere alla privacy:

- quali dati inviamo al fornitore (per esempio foto, testi, listini, email o altri file caricati)
- a chi li inviamo (nome del fornitore)
- dove li tratta, solo dopo aver verificato la regione o il paese
- per quanto tempo il fornitore e VibeUp li conservano
- a cosa servono
- base giuridica
- se i dati vengono usati per addestrare modelli
- come chiedere cancellazione o opposizione

Se in futuro si aggiunge un altro fornitore AI, ripetere lo stesso elenco per quel fornitore.
