/**
 * Versioned legal copy. Bump the matching version when the sentence changes,
 * so consent_log keeps who accepted which text.
 */
export const LEGAL_VERSIONS = {
  privacy: "privacy-v5",
  contactShare: "contact-share-v1",
  rules: "rules-v2",
  marketing: "marketing-v1",
  realInterestWhatsapp: "real-interest-whatsapp-v1",
  realInterestEmail: "real-interest-email-v1",
  realInterest: "real-interest-v3",
} as const;

export const consentText = {
  summary: [
    "Raccogliamo solo i dati che inserisci nel modulo.",
    "Servono per la community, la gara inviti e per avvisarti al lancio dell’app.",
    "Puoi cancellarli in qualsiasi momento scrivendo a info@vibeupevents.com.",
  ],
  privacy:
    "Ho letto l’informativa privacy e acconsento al trattamento dei miei dati per partecipare alla community VibeUp",
  privacyLink: "informativa privacy",
  rules: "Accetto il regolamento della gara inviti",
  rulesLink: "regolamento",
  required: "Ho letto l’informativa privacy e accetto il regolamento della gara inviti",
  marketing: "Voglio ricevere novità e offerte da VibeUp via email, SMS o WhatsApp",
} as const;

export const googleApiUserDataPolicyUrl =
  "https://developers.google.com/terms/api-services-user-data-policy";

export const googleApiLimitedUseStatement =
  "VibeUp's use and transfer of information received from Google APIs to any other app will adhere to the Google API Services User Data Policy, including the Limited Use requirements.";

export const privacyPage = {
  title: "Privacy",
  description:
    "Informativa privacy di VibeUp: chi tratta i dati, quali dati raccogliamo, perché, per quanto tempo e come esercitare i tuoi diritti.",
  versionLabel: "Versione",
  manage: "Gestisci i tuoi dati",
  sections: [
    {
      heading: "Titolare del trattamento e contatti",
      paragraphs: [
        "I contitolari del trattamento sono Lorenzo Cappabianca e Federico Bossotti, persone fisiche.",
        "Recapito: Via Pietro Francesco Guala 128, 10135 Torino (TO), Italia.",
        "Email per privacy e contatti: info@vibeupevents.com.",
      ],
    },
    {
      heading: "Dati raccolti",
      paragraphs: [
        "Community, gara inviti e avviso di lancio: nome, cognome, nome utente, email, telefono, data di nascita, liceo, locale desiderato, codice amico, codice invito, consensi e un codice tecnico dell’indirizzo IP.",
        "Account della piattaforma: email, nome visualizzato, telefono, ruolo e dati di accesso.",
        "Locali e servizi: nome, descrizione, città, indirizzo, foto e dati della scheda pubblicata dal gestore.",
        "Richieste e feste: date, orari, numero di ospiti, locale scelto, stato della richiesta e messaggi collegati alla prenotazione.",
        "Chat: partecipanti, testo dei messaggi e orario di invio.",
        "Google Calendar, solo se il gestore lo collega: email dell’account Google, token di accesso cifrati, date occupate e identificativi degli eventi “Festa VibeUp”.",
        "Demo: se chiedi un contatto reale, salviamo locale, data, numero di ospiti, servizi e il recapito che indichi.",
      ],
    },
    {
      heading: "Finalità e base giuridica",
      paragraphs: [
        "Community e gara inviti: gestire l’iscrizione, il codice amico e la classifica. Base giuridica: il tuo consenso e l’esecuzione delle regole della gara che accetti.",
        "Avviso di lancio: scriverti quando l’app è disponibile. Base giuridica: il consenso dato in iscrizione.",
        "Novità e offerte: solo se spunti il consenso facoltativo. Base giuridica: consenso, revocabile in ogni momento.",
        "Account, locali, richieste, feste e chat: far funzionare la piattaforma, rispondere alle richieste e permettere a ragazzi e gestori di organizzarsi. Base giuridica: esecuzione del servizio richiesto.",
        "Dopo la conferma della festa condividiamo i contatti del ragazzo con il locale scelto e i contatti del locale con il ragazzo, per organizzare l’evento. Base giuridica: il consenso dato all’invio della richiesta ed esecuzione del servizio richiesto.",
        "Google Calendar: mostrare le date non disponibili del locale e aggiungere le feste confermate al calendario del gestore. Base giuridica: consenso del gestore, dato collegando l’account Google.",
        "Registri tecnici di sicurezza: proteggere gli account e il sito. Base giuridica: legittimo interesse.",
        "Obblighi di legge: rispondere alle autorità quando la legge lo richiede. Base giuridica: obblighi legali.",
      ],
    },
    {
      heading: "Conservazione",
      paragraphs: [
        "Le iscrizioni non verificate si cancellano dopo 7 giorni. I codici email si cancellano dopo l’uso o alla scadenza.",
        "Le iscrizioni verificate alla community restano fino alla cancellazione da parte tua, oppure fino a 24 mesi dopo il lancio se non usi più il servizio.",
        "Account, locali, richieste, feste e chat restano finché l’account è attivo. Se cancelli l’account, li eliminiamo subito e comunque entro 30 giorni, salvo obblighi di legge.",
        "I dati di Google Calendar restano solo finché il collegamento è attivo. Quando il gestore scollega, li cancelliamo subito.",
        "Il registro dei consensi è conservato finché conserviamo i dati a cui si riferisce.",
        "I registri tecnici di sicurezza si tengono al massimo 12 mesi.",
      ],
    },
    {
      heading: "Destinatari",
      paragraphs: [
        "I dati sono trattati solo dai fornitori necessari a far funzionare il servizio. Non li vendiamo e non li usiamo per pubblicità.",
        "Supabase: database, accesso agli account e archivio dei dati.",
        "Vercel: hosting del sito e dell’app.",
        "Resend: invio delle email di servizio, come codici, link di accesso e avvisi sulle richieste.",
        "Register.it: casella email del dominio vibeupevents.com, dove arrivano i messaggi scritti a info@vibeupevents.com.",
        "Google: accesso e sincronizzazione di Google Calendar, solo se il gestore lo collega.",
        "Apple o il servizio del calendario scelto: solo se il gestore collega un calendario Apple o un link iCal.",
        "Il locale scelto, solo dopo la conferma della festa: nome, telefono ed email del ragazzo, per organizzare l’evento. Nello stesso momento il ragazzo riceve nome, indirizzo, telefono ed email del locale.",
      ],
    },
    {
      heading: "Trasferimenti fuori UE",
      paragraphs: [
        "Supabase: il database di produzione è nel Regno Unito. Il trasferimento è coperto dalla decisione di adeguatezza della Commissione europea verso il Regno Unito. Con il fornitore c’è un accordo sul trattamento dei dati (DPA).",
        "Vercel: le funzioni del server sono eseguite nel Regno Unito (Londra); i file statici del sito sono distribuiti tramite la rete globale di Vercel.",
        "Resend: fornitore con sede negli Stati Uniti, per l’invio delle email. Garanzie: EU-US Data Privacy Framework e/o clausole contrattuali standard.",
        "Google: fornitore con sede negli Stati Uniti, per Google Calendar. Garanzie: EU-US Data Privacy Framework e/o clausole contrattuali standard.",
        "Register.it: la casella email del dominio è in Italia.",
        "Apple o il servizio del calendario scelto: solo se il gestore collega quel calendario. Se il trattamento avviene fuori dallo Spazio economico europeo, si usano le garanzie previste per quel fornitore.",
      ],
    },
    {
      heading: "Diritti dell’utente",
      paragraphs: [
        "Puoi chiedere accesso, rettifica, cancellazione, limitazione, opposizione, portabilità e revoca del consenso.",
        "Per i dati della community usa la pagina Gestisci i tuoi dati: inserisci l’email, ricevi un codice e puoi scaricare o cancellare l’iscrizione.",
        "Puoi anche scrivere a info@vibeupevents.com. Rispondiamo entro 30 giorni.",
        "Se hai un account, puoi cancellarlo dalle impostazioni del profilo. Il gestore può scollegare Google Calendar dalla scheda Calendario.",
      ],
    },
    {
      heading: "Minori",
      body: "L’iscrizione e l’uso di VibeUp sono riservati a chi ha almeno 14 anni.",
    },
    {
      heading: "Reclamo al Garante privacy",
      body: "Hai diritto di proporre reclamo al Garante per la protezione dei dati personali, con sede in Piazza Venezia 11, 00187 Roma, www.garanteprivacy.it.",
    },
    {
      heading: "Data di aggiornamento",
      body: "Questa informativa è aggiornata al 25 dicembre 2026.",
    },
    {
      heading: "Dati da Google Calendar",
      paragraphs: [
        "Se un gestore collega Google Calendar, VibeUp legge solo gli orari occupato o libero del calendario principale e l’email dell’account Google. Non legge titoli, descrizioni, invitati né altri dettagli degli impegni già presenti in quel calendario.",
        "Quando una festa del locale è confermata, VibeUp scrive sul calendario principale un evento “Festa VibeUp” con il nome della festa, l’orario, il numero di ospiti e il link alla richiesta. Non inserisce il telefono né l’email del ragazzo.",
        "Questi dati servono a mostrare le date non disponibili del locale e ad aggiungere le feste confermate al calendario del gestore.",
        "I token di accesso restano cifrati e si usano solo lato server. Finché il collegamento è attivo conserviamo anche l’email dell’account Google, le date occupate e l’identificativo degli eventi VibeUp creati.",
        "I dati di Google Calendar sono trattati solo dai fornitori necessari a far funzionare il servizio: Google, per leggere e aggiornare il calendario; Supabase, per conservare token cifrati, date occupate e identificativi degli eventi; Vercel, per ospitare l’app. Non li vendiamo e non li usiamo per pubblicità.",
        "Il gestore può scollegare Google Calendar dalla scheda Calendario, aprendo Gestisci e scegliendo Scollega Google Calendar. Può anche chiedere la cancellazione scrivendo a info@vibeupevents.com.",
        "Quando scollega, VibeUp prova a cancellare dal calendario Google gli eventi “Festa VibeUp” che aveva creato, revoca il permesso su Google e cancella token, email dell’account Google, date occupate, identificativi degli eventi e la riga del collegamento.",
        googleApiLimitedUseStatement,
      ],
      link: {
        href: googleApiUserDataPolicyUrl,
        label: "Google API Services User Data Policy",
      },
    },
  ],
} as const;

export const privacyRequestCopy = {
  title: "Gestisci i tuoi dati",
  lead: "Inserisci l’email dell’iscrizione. Se è registrata, ti inviamo un codice di 6 cifre. Poi puoi scaricare i dati o cancellarli.",
  emailPlaceholder: "nome@email.com",
  send: "Invia il codice",
  sent: "Se l’email è registrata, ti abbiamo inviato un codice. Vale 10 minuti.",
  codePlaceholder: "Codice",
  download: "Scarica i miei dati",
  downloaded: "File scaricato.",
  delete: "Cancella i miei dati",
  deleteConfirm: "Conferma cancellazione",
  deleteHint: "Elimina l’iscrizione e i consensi. Gli inviti che avevi fatto restano solo come numero, senza il tuo nome.",
  deleted: "I tuoi dati sono stati cancellati.",
  resend: "Invia di nuovo",
  resendIn: "Invia di nuovo tra",
  backHome: "Torna al sito",
  unsubscribeTitle: "Novità e offerte",
  unsubscribeOk: "Non riceverai più novità e offerte da VibeUp.",
  unsubscribeInvalid: "Questo link non è valido.",
} as const;
