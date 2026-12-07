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
   Geöffnet wird sie erst mit der Anmeldung (Phase 2). */
const WIKI_OPEN = false;

/* Live-Status mit Supabase (leer lassen = Seite nutzt nur die feste Liste aus wiki-baum.js).
   Nur Project URL und anon/public key eintragen – NIE den service_role-Key! */
const WIKI_SUPABASE_URL = "https://ytzzidicxzqceuebixui.supabase.co";
const WIKI_SUPABASE_ANON_KEY = "sb_publishable_8_nsXXLX3GMsUSHwzwpSNQ_ZTsTK8S-";
