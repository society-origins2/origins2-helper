/* =====================================================================
   Wiki-Sammelstelle – Einstellungen
   ---------------------------------------------------------------------
   WIKI_WEBHOOK: Discord-Webhook für die Screenshots der Helfer.
   Leer lassen = es wird derselbe Kanal wie bei „Bugs & Ideen“ benutzt
   (FEEDBACK_WEBHOOK aus js/feedback.js). Für einen eigenen Kanal hier die
   Webhook-URL eintragen. Bei Spam in Discord neuen Webhook anlegen und ersetzen.
   ===================================================================== */
const WIKI_WEBHOOK = "";
const WIKI_COOLDOWN_SEC = 60;      // Pause zwischen zwei Sendungen
const WIKI_MAX_FILES = 40;         // wird automatisch auf mehrere Discord-Nachrichten verteilt (max. 10 Bilder / ca. 10 MB je Nachricht)
const WIKI_MAX_FILE_MB = 8;        // pro Bild

/* Live-Status mit Supabase (leer lassen = Seite nutzt nur die feste Liste aus wiki-baum.js).
   Nur Project URL und anon/public key eintragen – NIE den service_role-Key! */
const WIKI_SUPABASE_URL = "https://ytzzidicxzqceuebixui.supabase.co";
const WIKI_SUPABASE_ANON_KEY = "sb_publishable_8_nsXXLX3GMsUSHwzwpSNQ_ZTsTK8S-";
