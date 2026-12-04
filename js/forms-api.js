/* =====================================================================
   FORMULARE  –  Anbindung an den eigenen Formular-Worker
   ---------------------------------------------------------------------
   FORMS_API_URL: Adresse des Cloudflare Workers (endet auf .workers.dev),
   siehe worker/FORMULARE-ANLEITUNG.md.
   Leer lassen = alle Formulare zeigen „gleich startklar“.

   FORMS_TURNSTILE_SITEKEY: öffentlicher Site-Key von Cloudflare Turnstile
   (kostenloser Bot-Schutz). Leer = kein Turnstile. Muss zusammen mit dem
   Secret TURNSTILE_SECRET im Worker gesetzt werden.

   Hier stehen KEINE Discord-Webhooks – die liegen nur als Secret im Worker.
   ===================================================================== */

const FORMS_API_URL = "";
const FORMS_TURNSTILE_SITEKEY = "";


/* =====================================================================
   Ab hier nichts ändern
   ===================================================================== */
const FORMS_PAGE_T0 = Date.now();
const FORMS_OPENED = {};
/* Mindest-Ausfüllzeit je Formular (gleich wie im Worker). Der Client wartet
   die Restzeit selbst ab, statt eine Sendung zu verlieren. */
const FORMS_MIN_FILL_MS = { feedback: 3000, promoter: 3000, helper: 5000, "wiki-upload": 2000 };

const FORMS_TEXT = {
  de: {
    captcha: "Die Sicherheitsprüfung hat nicht geklappt – bitte noch einmal senden.",
    too_fast: "Bitte warte noch einen Moment und sende dann noch einmal.",
    too_large: "Die Sendung ist zu groß.",
    network: "Keine Verbindung – bitte später noch einmal versuchen."
  },
  en: {
    captcha: "The security check failed – please send again.",
    too_fast: "Please wait a moment, then send again.",
    too_large: "The upload is too large.",
    network: "No connection – please try again later."
  }
};

function formsReady() { return !!FORMS_API_URL; }

/* Merkt sich, wann ein Formular geöffnet wurde */
function formsOpened(form) { FORMS_OPENED[form] = Date.now(); }

function formsLang() { return /^de/i.test(document.documentElement.lang || "de") ? "de" : "en"; }
function formsText(code) { const T = FORMS_TEXT[formsLang()]; return (T && T[code]) || ""; }

/* ---------- Cloudflare Turnstile (nur wenn ein Site-Key eingetragen ist) ---------- */
let formsTsLoad = null, formsTsWidget = null, formsTsWaiting = null, formsTsUsed = false;
function formsTurnstile() {
  if (!FORMS_TURNSTILE_SITEKEY) return Promise.resolve(null);
  if (formsTsLoad) return formsTsLoad;
  formsTsLoad = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => {
      const box = document.createElement("div");
      box.id = "forms-turnstile";
      // erscheint nur, wenn Cloudflare wirklich eine Interaktion braucht
      box.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000";
      document.body.appendChild(box);
      const done = (fn, v) => { const w = formsTsWaiting; formsTsWaiting = null; if (w) w[fn](v); };
      formsTsWidget = window.turnstile.render(box, {
        sitekey: FORMS_TURNSTILE_SITEKEY, execution: "execute", appearance: "interaction-only",
        language: formsLang(),
        callback: token => done("resolve", token),
        "error-callback": () => done("reject", new Error("captcha")),
        "expired-callback": () => done("reject", new Error("captcha"))
      });
      resolve(window.turnstile);
    };
    s.onerror = () => { formsTsLoad = null; reject(new Error("captcha")); };
    document.head.appendChild(s);
  });
  return formsTsLoad;
}
/* Holt für jede Sendung ein frisches Token (Tokens gelten nur einmal) */
async function formsToken() {
  const ts = await formsTurnstile();
  if (!ts) return "";
  return new Promise((resolve, reject) => {
    formsTsWaiting = { resolve, reject };
    if (formsTsUsed) ts.reset(formsTsWidget);
    formsTsUsed = true;
    ts.execute(formsTsWidget);
    setTimeout(() => { if (formsTsWaiting && formsTsWaiting.resolve === resolve) { formsTsWaiting = null; reject(new Error("captcha")); } }, 60000);
  });
}

const formsSleep = ms => new Promise(r => setTimeout(r, ms));

/* Schickt ein Formular an den Worker.
   fields: { name: Wert | [Werte] }   files: [File | Blob]
   Antwort: { ok, status, error, retryAfter, message } – wirft nie */
async function formsSend(form, fields, files) {
  if (!FORMS_API_URL) return { ok: false, status: 0, error: "not_configured", message: "" };
  const since = () => Date.now() - (FORMS_OPENED[form] || FORMS_PAGE_T0);
  for (let attempt = 0; attempt < 2; attempt++) {
    // Mindest-Ausfüllzeit lokal abwarten (höchstens ein paar Sekunden)
    const rest = (FORMS_MIN_FILL_MS[form] || 0) - since() + 150;
    if (rest > 0) await formsSleep(rest);
    let token = "";
    try { token = await formsToken(); }
    catch { return { ok: false, status: 0, error: "captcha", message: formsText("captcha") }; }
    const body = new FormData();
    Object.entries(fields || {}).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach(x => body.append(k, String(x)));
      else body.append(k, String(v));
    });
    body.append("_elapsed", String(since()));
    if (token) body.append("_token", token);
    (files || []).forEach(f => body.append("files", f, f.name || "datei"));
    let res, data = {};
    try {
      res = await fetch(FORMS_API_URL.replace(/\/+$/, "") + "/submit/" + form, { method: "POST", body });
      try { data = await res.json(); } catch {}
    } catch {
      return { ok: false, status: 0, error: "network", message: formsText("network") };
    }
    // Server meldet „zu schnell“: Restzeit abwarten und einmal neu senden (nichts geht verloren)
    if (data.error === "too_fast" && attempt === 0 && (data.retry_after || 0) <= 10) {
      await formsSleep((data.retry_after || 1) * 1000);
      continue;
    }
    const error = data.error || (res.ok ? "" : "upstream");
    return { ok: res.ok && !!data.ok, status: res.status, error, retryAfter: data.retry_after || 0, message: formsText(error) };
  }
  return { ok: false, status: 400, error: "too_fast", retryAfter: 1, message: formsText("too_fast") };
}

/* Fehlermeldung für die Formulare der Hauptseite (nutzt t() aus js/i18n.js) */
function formsErrorText(r, notReadyKey) {
  if (typeof t !== "function") return r.message || "";
  if (r.status === 429) return t("apply.wait", r.retryAfter || 60);
  if (r.error === "not_configured") return t(notReadyKey || "fb.notReady");
  if (r.error === "bad_file") return t("apply.badFile");
  if (r.error === "file_too_large" || r.error === "too_large") return t("apply.tooBig");
  if (r.message) return r.message;
  return t("apply.failed");
}
