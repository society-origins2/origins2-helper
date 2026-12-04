/* =====================================================================
   FORMULARE  –  Anbindung an den eigenen Formular-Worker
   ---------------------------------------------------------------------
   FORMS_API_URL: Adresse des Cloudflare Workers (endet auf .workers.dev),
   siehe worker/FORMULARE-ANLEITUNG.md.
   Leer lassen = alle Formulare zeigen „gleich startklar“.

   Hier stehen KEINE Discord-Webhooks mehr – die liegen nur noch als
   Secret im Worker.
   ===================================================================== */

const FORMS_API_URL = "";


/* =====================================================================
   Ab hier nichts ändern
   ===================================================================== */
const FORMS_PAGE_T0 = Date.now();
const FORMS_OPENED = {};

function formsReady() { return !!FORMS_API_URL; }

/* Merkt sich, wann ein Formular geöffnet wurde (Schutz gegen Bots, die sofort absenden) */
function formsOpened(form) { FORMS_OPENED[form] = Date.now(); }

/* Schickt ein Formular an den Worker.
   fields: { name: Wert | [Werte] }   files: [File | Blob]
   Antwort: { ok, status, error, retryAfter } – wirft nie */
async function formsSend(form, fields, files) {
  if (!FORMS_API_URL) return { ok: false, status: 0, error: "not_configured" };
  const body = new FormData();
  Object.entries(fields || {}).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach(x => body.append(k, String(x)));
    else body.append(k, String(v));
  });
  body.append("_elapsed", String(Date.now() - (FORMS_OPENED[form] || FORMS_PAGE_T0)));
  (files || []).forEach(f => body.append("files", f, f.name || "datei"));
  try {
    const res = await fetch(FORMS_API_URL.replace(/\/+$/, "") + "/submit/" + form, { method: "POST", body });
    let data = {}; try { data = await res.json(); } catch {}
    return { ok: res.ok && !!data.ok, status: res.status, error: data.error || "", retryAfter: data.retry_after || 0 };
  } catch {
    return { ok: false, status: 0, error: "network" };
  }
}

/* Fehlermeldung für die Formulare der Hauptseite (nutzt t() aus js/i18n.js) */
function formsErrorText(r, notReadyKey) {
  if (typeof t !== "function") return "";
  if (r.status === 429) return t("apply.wait", r.retryAfter || 60);
  if (r.error === "not_configured") return t(notReadyKey || "fb.notReady");
  if (r.error === "bad_file") return t("apply.badFile");
  if (r.error === "file_too_large") return t("apply.tooBig");
  return t("apply.failed");
}
