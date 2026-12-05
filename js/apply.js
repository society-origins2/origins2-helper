/* =====================================================================
   PROMOTER-BEWERBUNG  –  schickt Bewerbungen in einen Discord-Kanal
   ---------------------------------------------------------------------
   Gesendet wird über den Formular-Worker (js/forms-api.js → FORMS_API_URL).
   Der Discord-Webhook liegt nur noch als Secret im Worker.
   ===================================================================== */

const APPLY_COOLDOWN_SEC = 60;


/* =====================================================================
   Ab hier nichts ändern
   ===================================================================== */
const APPLY_KEY = "o2h.applyLast";

function applyField(id) { const el = document.getElementById(id); return el ? el.value.trim() : ""; }

function openApply() {
  const d = document.getElementById("apply-dialog");
  if (!d) return;
  document.getElementById("apply-form").hidden = false;
  document.getElementById("apply-done").hidden = true;
  document.getElementById("apply-error").textContent = "";
  formsOpened("promoter");
  d.hidden = false;
  document.body.classList.add("modal-open");
  setTimeout(() => document.getElementById("ap-ingame")?.focus(), 50);
}
function closeApply() {
  const d = document.getElementById("apply-dialog");
  if (!d) return;
  d.hidden = true;
  document.body.classList.remove("modal-open");
}

async function submitApply(e) {
  e.preventDefault();
  const err = document.getElementById("apply-error");
  const btn = document.getElementById("apply-submit");
  err.textContent = "";

  // Bot-Falle: unsichtbares Feld muss leer bleiben
  if (applyField("ap-website")) { showApplyDone(); return; }

  if (!formsReady()) { err.textContent = t("fb.notReady"); return; }

  // Bremse
  let last = 0; try { last = +localStorage.getItem(APPLY_KEY) || 0; } catch {}
  const wait = Math.ceil((last + APPLY_COOLDOWN_SEC * 1000 - Date.now()) / 1000);
  if (wait > 0) { err.textContent = t("apply.wait", wait); return; }

  const v = {
    ingame: applyField("ap-ingame"), discord: applyField("ap-discord"),
    url: applyField("ap-url"), code: applyField("ap-code").toUpperCase()
  };
  const fileEl = document.getElementById("ap-shot");
  const file = fileEl && fileEl.files && fileEl.files[0];
  if (!v.ingame || !v.discord || !v.url || !v.code || !file) { err.textContent = t("apply.required"); return; }
  if (!/^https?:\/\//i.test(v.url)) { err.textContent = t("apply.badUrl"); return; }
  if (!/^image\//.test(file.type)) { err.textContent = t("apply.badFile"); return; }
  if (file.size > 8 * 1024 * 1024) { err.textContent = t("apply.tooBig"); return; }
  // erst ab 16 (Selbstauskunft, keine Geburts- oder Ausweisdaten)
  if (!document.getElementById("ap-age16").checked) { err.textContent = t("apply.age16Missing"); return; }

  const fields = { ingame: v.ingame, discord: v.discord, url: v.url, code: v.code, age16: "1", lang: LANG, website: applyField("ap-website") };

  btn.disabled = true; btn.classList.add("is-busy");
  try {
    const r = await formsSend("promoter", fields, [file]);
    if (!r.ok) { err.textContent = r.error === "age_required" ? t("apply.age16Missing") : formsErrorText(r, "fb.notReady"); return; }
    try { localStorage.setItem(APPLY_KEY, String(Date.now())); } catch {}
    document.getElementById("apply-form").reset();
    updateShotPreview();
    showApplyDone();
  } finally {
    btn.disabled = false; btn.classList.remove("is-busy");
  }
}

function updateShotPreview() {
  const inp = document.getElementById("ap-shot"), box = document.getElementById("ap-shot-preview");
  if (!inp || !box) return;
  const f = inp.files && inp.files[0];
  if (box.dataset.url) { URL.revokeObjectURL(box.dataset.url); delete box.dataset.url; }
  if (f && /^image\//.test(f.type)) {
    const u = URL.createObjectURL(f); box.dataset.url = u;
    box.innerHTML = `<img src="${u}" alt=""><span>${f.name.replace(/[<>&"]/g, "")}</span>`;
    box.classList.add("has-file");
  } else { box.innerHTML = `<span>${t("apply.shotHint")}</span>`; box.classList.remove("has-file"); }
}

function showApplyDone() {
  document.getElementById("apply-form").hidden = true;
  document.getElementById("apply-done").hidden = false;
}

function initApply() {
  const d = document.getElementById("apply-dialog");
  if (!d) return;
  document.querySelectorAll("[data-open-apply]").forEach(b => b.addEventListener("click", openApply));
  d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close-apply]")) closeApply(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !d.hidden) closeApply(); });
  document.getElementById("apply-form").addEventListener("submit", submitApply);
  document.getElementById("ap-shot").addEventListener("change", updateShotPreview);
  // Bild per Drag & Drop
  const drop = document.getElementById("ap-shot-preview");
  ["dragover", "dragenter"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("is-drag"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, () => drop.classList.remove("is-drag")));
  drop.addEventListener("drop", e => {
    e.preventDefault();
    const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
    const dt = new DataTransfer(); dt.items.add(f); document.getElementById("ap-shot").files = dt.files; updateShotPreview();
  });
  window.addEventListener("langchange", updateShotPreview);
  updateShotPreview();
}
