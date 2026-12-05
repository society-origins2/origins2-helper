/* =====================================================================
   Wiki-Sammelstelle – Einstellungen
   ---------------------------------------------------------------------
   Screenshots, Paket-Meldungen, Kommentare und Icon-Namen gehen über den
   Formular-Worker (../js/forms-api.js → FORMS_API_URL). Die Discord-Webhooks
   liegen nur noch als Secret im Worker (WEBHOOK_WIKI, sonst WEBHOOK_FEEDBACK).
   ===================================================================== */
const WIKI_COOLDOWN_SEC = 60;      // Pause zwischen zwei Sendungen
const WIKI_MAX_FILES = 40;         // wird automatisch auf mehrere Discord-Nachrichten verteilt (max. 10 Bilder / ca. 10 MB je Nachricht)
const WIKI_MAX_FILE_MB = 8;        // pro Bild

/* Sammelstelle nur für persönlich eingeladene Freunde (LEG-01).
   false = geschlossen: keine Verbindung zu Supabase, kein Senden, Hinweis oben.
   true  = geöffnet: ohne Anmeldung nur der öffentliche Fortschritt (ohne Namen),
           alles andere nur für angemeldete Freunde (FRIENDS_LOGIN_ENABLED in
           ../js/friends-config.js). Erst nach den Schritten in supabase/README.md! */
const WIKI_OPEN = false;
/* Supabase-Adresse und Publishable Key stehen jetzt in ../js/friends-config.js. */
