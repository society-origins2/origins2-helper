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

/* Welche Formulare senden dürfen (Projektleitungsentscheidung LEG-01, 2026-12-05).
   false = Formular zeigt „noch nicht startklar“ und sendet NICHTS.
   feedback:   erst nach rechtlicher Klärung (LEG-01) und FEEDBACK_OPEN = "1" im Worker
   promoter/helper: Bewerbungen abgeschaltet – Helfer und Promoter nur auf persönliche Einladung
   wiki-… und translation: nur eingeladene Freunde, erst mit Anmeldung (Phase 2) */
const FORMS_ENABLED = {
  feedback: false,
  promoter: false, helper: false,
  "wiki-upload": false, "wiki-event": false, "wiki-icons": false, translation: false
};
/* Bewerbungs-Knöpfe auf der Seite anzeigen? (Dialoge und Code bleiben erhalten) */
const APPLICATIONS_ENABLED = false;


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
    network: "Keine Verbindung – bitte später noch einmal versuchen.",
    auth_required: "Bitte melde dich zuerst an.",
    auth_invalid: "Deine Anmeldung ist abgelaufen – bitte melde dich neu an.",
    no_access: "Dein Konto ist für diesen Bereich nicht freigeschaltet."
  },
  en: {
    captcha: "The security check failed – please send again.",
    too_fast: "Please wait a moment, then send again.",
    too_large: "The upload is too large.",
    network: "No connection – please try again later.",
    auth_required: "Please sign in first.",
    auth_invalid: "Your sign-in has expired – please sign in again.",
    no_access: "Your account is not approved for this area."
  }
};

function formsReady(form) { return !!FORMS_API_URL && !!form && FORMS_ENABLED[form] === true; }
if (APPLICATIONS_ENABLED) document.documentElement.classList.add("apps-on");

/* Merkt sich, wann ein Formular geöffnet wurde */
function formsOpened(form) { FORMS_OPENED[form] = Date.now(); }

function formsLang() { return /^de/i.test(document.documentElement.lang || "de") ? "de" : "en"; }
function formsText(code) { const T = FORMS_TEXT[formsLang()]; return (T && T[code]) || ""; }

/* ---------- Cloudflare Turnstile (nur wenn ein Site-Key eingetragen ist) ----------
   Es gibt ein einziges unsichtbares Widget. Tokens werden darum strikt
   nacheinander geholt (Warteschlange): Parallele Sendungen warten aufeinander,
   jede bekommt ihr eigenes Token, und jeder Schritt hat ein Zeitlimit. */
const FORMS_TS_ACTION = "forms";             // muss zu TURNSTILE_ACTION im Worker passen
const FORMS_TS_LOAD_MS = 15000, FORMS_TS_TOKEN_MS = 60000;
let formsTsLoad = null, formsTsWidget = null, formsTsWaiting = null, formsTsUsed = false, formsTsQueue = Promise.resolve();

function formsTsFail() { return new Error("captcha"); }
function formsTurnstile() {
  if (formsTsLoad) return formsTsLoad;
  formsTsLoad = new Promise((resolve, reject) => {
    let settled = false;
    const fail = () => { if (settled) return; settled = true; clearTimeout(timer); formsTsLoad = null; s.remove(); reject(formsTsFail()); };
    const timer = setTimeout(fail, FORMS_TS_LOAD_MS);
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onerror = fail;
    s.onload = () => {
      if (settled) return;
      try {
        if (!window.turnstile) throw formsTsFail();
        let box = document.getElementById("forms-turnstile");
        if (!box) {
          box = document.createElement("div");
          box.id = "forms-turnstile";
          // erscheint nur, wenn Cloudflare wirklich eine Interaktion braucht
          box.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000";
          document.body.appendChild(box);
        }
        const done = (ok, v) => { const w = formsTsWaiting; formsTsWaiting = null; if (w) ok ? w.resolve(v) : w.reject(formsTsFail()); };
        formsTsWidget = window.turnstile.render(box, {
          sitekey: FORMS_TURNSTILE_SITEKEY, action: FORMS_TS_ACTION,
          execution: "execute", appearance: "interaction-only", language: formsLang(),
          callback: token => done(true, token),
          "error-callback": () => done(false),
          "expired-callback": () => done(false),
          "timeout-callback": () => done(false)
        });
        if (formsTsWidget === undefined || formsTsWidget === null) throw formsTsFail();
        settled = true; clearTimeout(timer);
        resolve(window.turnstile);
      } catch { fail(); }
    };
    document.head.appendChild(s);
  });
  return formsTsLoad;
}
/* Ein Token holen – genau eines gleichzeitig */
function formsTokenOnce(ts) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { formsTsWaiting = null; reject(formsTsFail()); }, FORMS_TS_TOKEN_MS);
    formsTsWaiting = {
      resolve: v => { clearTimeout(timer); resolve(v); },
      reject: e => { clearTimeout(timer); reject(e); }
    };
    try {
      if (formsTsUsed) ts.reset(formsTsWidget);   // Tokens gelten nur einmal
      formsTsUsed = true;
      ts.execute(formsTsWidget);
    } catch { formsTsWaiting.reject(formsTsFail()); formsTsWaiting = null; }
  });
}
/* Holt für jede Sendung ein frisches Token; Aufrufe werden hintereinander abgearbeitet */
function formsToken() {
  if (!FORMS_TURNSTILE_SITEKEY) return Promise.resolve("");
  const job = formsTsQueue.then(() => formsTurnstile()).then(ts => formsTokenOnce(ts));
  formsTsQueue = job.catch(() => {});            // ein Fehler blockiert die nächsten nicht
  return job;
}

const formsSleep = ms => new Promise(r => setTimeout(r, ms));

/* Schickt ein Formular an den Worker.
   fields: { name: Wert | [Werte] }   files: [File | Blob]
   opts.auth: async () => Zugriffstoken – für Freundes-Formulare (Phase 2).
              Dann geht das Token als Authorization-Header mit, Turnstile entfällt,
              und der Name kommt serverseitig aus der Freundesliste (kein „who“).
   Antwort: { ok, status, error, retryAfter, message } – wirft nie */
async function formsSend(form, fields, files, opts) {
  if (!formsReady(form)) return { ok: false, status: 0, error: "not_configured", message: "" };
  const auth = opts && typeof opts.auth === "function" ? opts.auth : null;
  const since = () => Date.now() - (FORMS_OPENED[form] || FORMS_PAGE_T0);
  for (let attempt = 0; attempt < 2; attempt++) {
    // Mindest-Ausfüllzeit lokal abwarten (höchstens ein paar Sekunden)
    const rest = (FORMS_MIN_FILL_MS[form] || 0) - since() + 150;
    if (rest > 0) await formsSleep(rest);
    let token = "", bearer = "";
    if (auth) {
      try { bearer = await auth(); } catch {}
      if (!bearer) return { ok: false, status: 401, error: "auth_required", message: formsText("auth_required") };
    } else {
      try { token = await formsToken(); }
      catch { return { ok: false, status: 0, error: "captcha", message: formsText("captcha") }; }
    }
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
      const init = { method: "POST", body };
      if (bearer) init.headers = { Authorization: "Bearer " + bearer };
      res = await fetch(FORMS_API_URL.replace(/\/+$/, "") + "/submit/" + form, init);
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
