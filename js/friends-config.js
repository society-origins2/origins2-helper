/* =====================================================================
   Anmeldung für eingeladene Freunde (LEG-01, Phase 2)
   ---------------------------------------------------------------------
   FRIENDS_LOGIN_ENABLED: false = Anmeldung abgeschaltet. Dann wird keine
   Verbindung zu Supabase aufgebaut und die Freundes-Bereiche
   (Wiki-Sammelstelle, Übersetzer) bleiben geschlossen.
   Erst einschalten, wenn die Projektleitung die Schritte aus
   supabase/README.md erledigt hat (Migration, Hook, Discord, Freundesliste).

   Hier stehen NUR die öffentliche Project URL und der Publishable Key –
   NIE einen geheimen Schlüssel (Secret- oder Service-Key) und kein Signier-Geheimnis.
   ===================================================================== */
const FRIENDS_LOGIN_ENABLED = false;
const FRIENDS_SUPABASE_URL = "https://ytzzidicxzqceuebixui.supabase.co";
const FRIENDS_SUPABASE_KEY = "sb_publishable_8_nsXXLX3GMsUSHwzwpSNQ_ZTsTK8S-";
