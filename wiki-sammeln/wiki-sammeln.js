/* =====================================================================
   Origins2 Helper – Wiki-Sammelstelle für Helfer (wiki-sammeln/)
   Zeigt den Kategorien-Baum aus wiki-baum.js mit Fortschritt je Bereich.
   Aufgaben = unterste Ebene („Pakete“). Läuft ohne Backend, speichert nichts.
   ===================================================================== */

const WS_LANG_KEY = "o2h.lang";   // gleiche Sprache wie auf der Website
const WS_TEXT = {
  de: {
    back: "Zur Website", eyebrow: "Für Helfer", title: "Wiki-Daten sammeln",
    intro: "Damit der Helper echte Werte aus dem Origins2-Wiki zeigen kann, brauchen wir Screenshots aller Wiki-Bereiche. Such dir ein freies Paket aus, mach die Bilder und schick sie uns.",
    step1: "Freies Paket (☐) wählen und „Paket übernehmen“ klicken – dein Name geht automatisch an unseren Discord, dann sammelt niemand doppelt.",
    step2: "Im Wiki-Bereich Screenshots machen (Tipps unten) und unten direkt hier senden.",
    step3: "Wir lesen die Werte aus, du bekommst Rückfragen bei Unklarem. Danach wird das Paket abgehakt.",
    of: "von {a} Paketen erfasst", stand: "Stand: {a}",
    st_offen: "Offen", st_arbeit: "In Arbeit", st_erfasst: "Erfasst", st_geprueft: "Geprüft",
    f_all: "Alle", f_open: "Noch offen", f_work: "In Arbeit", f_done: "Erledigt",
    search: "Suchen …", openAll: "Alles aufklappen", closeAll: "Alles zuklappen",
    langTitle: "Wichtig: nur englische Screenshots!", langText: "Stell das Wiki und das Spiel auf Englisch, bevor du Screenshots machst. Nur so passen die Namen zu unseren Originalnamen – Screenshots in anderer Sprache können wir nicht verwenden.", langShort: "Nur Screenshots auf Englisch!",
    overview: "Fortschritt je Bereich", jump: "Zum Bereich",
    count: "{a} von {b}", take: "Paket übernehmen", takeTitle: "Paket übernehmen", takeFor: "Du übernimmst:", takeGo: "Übernehmen", takeCancel: "Abbrechen",
    takeOk: "Gemeldet! „{a}“ ist für dich reserviert, sobald wir es eintragen. Bilder kannst du unten direkt senden.", takeMine: "Von dir gemeldet", takeTaken: "Dieses Paket hat gerade jemand anderes übernommen – bitte such dir ein anderes.", takeLimit: "Du hast schon 5 Pakete in Arbeit – schick erst Screenshots, dann nimm das nächste.", takeName: "Bitte gib einen Namen mit 2 bis 40 Zeichen an.",
    takeConsent: "Ich bin einverstanden, dass mein Name und das Paket an den Discord der Gilde geschickt und auf dieser Seite öffentlich als „In Arbeit von …“ angezeigt werden (siehe Datenschutz).",
    takeFail: "Melden hat nicht geklappt – schreib auf Discord einfach: „Ich übernehme: {a}“ an xZcRiTiCaLZz.", by: "Übernommen von {a}", empty: "Nichts gefunden.", emptyAll: "Noch keine Kategorien eingetragen.",
    sendTitle: "Screenshots direkt senden", sendIntro: "Du kannst deine Bilder hier direkt an unseren Discord schicken – ohne Umweg. Wähle das Paket, hänge die Screenshots an und sende.",
    fWho: "Dein Name (Ingame oder Discord)", fPack: "Paket", fFiles: "Screenshots (bis zu {a}, je max. {b} MB)", fNote: "Anmerkung (optional)",
    fConsent: "Ich bin einverstanden, dass meine Angaben und Bilder an den Discord der Gilde geschickt werden (siehe Datenschutz).", fSend: "Senden", privacy: "Datenschutz",
    eWho: "Bitte gib deinen Namen an.", ePack: "Bitte wähle ein Paket.", eFiles: "Bitte hänge mindestens einen Screenshot an.", eConsent: "Bitte stimme dem Senden zu.",
    eBad: "Nur Bilder sind erlaubt: {a}", eBig: "Zu groß (max. {b} MB): {a}", eMany: "Zu viele Bilder – höchstens {a}.", eWait: "Bitte warte noch {a} Sekunden.",
    eFail: "Senden hat nicht geklappt – schick die Bilder bitte direkt auf Discord an xZcRiTiCaLZz.", eOff: "Senden ist gerade nicht möglich – schick die Bilder bitte direkt auf Discord an xZcRiTiCaLZz.",
    okSent: "Gesendet – vielen Dank! Wir melden uns, wenn etwas unklar ist.", pickPack: "– Paket wählen –", remove: "Entfernen",
    tipsTitle: "So fotografierst du richtig",
    tips: [
      "Alles auf Englisch: Wiki und Spiel vorher auf Englisch umstellen – Screenshots in anderen Sprachen können wir nicht verwenden.",
      "Auf jedem Bild müssen die Überschrift des Bereichs und die Kategorie (z. B. Equipment › Weapons › Warrior › PvP) zu sehen sein.",
      "Lange Listen in mehreren Bildern, die sich ein Stück überlappen – so geht nichts verloren und man erkennt, wo es weitergeht.",
      "Spiel im Fenster- oder Vollbildmodus mit normaler Textgröße, nicht herangezoomt oder verkleinert. Zahlen müssen scharf lesbar sein.",
      "Wenn es Schalter oder Reiter gibt (z. B. 1 | 2 oder PvM | PvP), jede Stellung einzeln fotografieren.",
      "Nichts schätzen oder abschreiben – nur Screenshots schicken. Wir lesen die Werte aus und fragen nach, wenn etwas unklar ist.",
      "Das gewählte Paket und dein Name werden beim Senden automatisch mitgeschickt."
    ]
  },
  en: {
    back: "Back to site", eyebrow: "For helpers", title: "Collect wiki data",
    intro: "For the Helper to show real values from the Origins2 wiki, we need screenshots of every wiki section. Pick a free package, take the pictures and send them to us.",
    step1: "Pick a free package (☐) and click “Take this package” – your name goes to our Discord automatically, so nobody collects the same thing twice.",
    step2: "Take screenshots in that wiki section (tips below) and send them right here at the bottom.",
    step3: "We read the values and ask you if something is unclear. Then the package gets ticked off.",
    of: "of {a} packages collected", stand: "As of: {a}",
    st_offen: "Open", st_arbeit: "In progress", st_erfasst: "Collected", st_geprueft: "Checked",
    f_all: "All", f_open: "Still open", f_work: "In progress", f_done: "Done",
    search: "Search …", openAll: "Expand all", closeAll: "Collapse all",
    langTitle: "Important: English screenshots only!", langText: "Set the wiki and the game to English before you take screenshots. Only then do the names match our original names – we cannot use screenshots in any other language.", langShort: "English screenshots only!",
    overview: "Progress by section", jump: "Go to section",
    count: "{a} of {b}", take: "Take this package", takeTitle: "Take this package", takeFor: "You are taking:", takeGo: "Take it", takeCancel: "Cancel",
    takeOk: "Reported! “{a}” is reserved for you as soon as we enter it. You can send your pictures below.", takeMine: "Reported by you", takeTaken: "Someone else just took this package – please pick another one.", takeLimit: "You already have 5 packages in progress – send screenshots first, then take the next.", takeName: "Please enter a name with 2 to 40 characters.",
    takeConsent: "I agree that my name and the package are sent to the guild's Discord and shown publicly on this page as “taken by …” (see privacy page).",
    takeFail: "Reporting failed – just write to xZcRiTiCaLZz on Discord: “I'll take: {a}”.", by: "Taken by {a}", empty: "Nothing found.", emptyAll: "No categories entered yet.",
    sendTitle: "Send screenshots directly", sendIntro: "You can send your pictures straight to our Discord from here. Pick the package, attach the screenshots and send.",
    fWho: "Your name (in-game or Discord)", fPack: "Package", fFiles: "Screenshots (up to {a}, max. {b} MB each)", fNote: "Note (optional)",
    fConsent: "I agree that my details and pictures are sent to the guild's Discord (see privacy page).", fSend: "Send", privacy: "Privacy",
    eWho: "Please enter your name.", ePack: "Please pick a package.", eFiles: "Please attach at least one screenshot.", eConsent: "Please agree to sending.",
    eBad: "Images only: {a}", eBig: "Too large (max. {b} MB): {a}", eMany: "Too many pictures – {a} at most.", eWait: "Please wait {a} more seconds.",
    eFail: "Sending failed – please send the pictures to xZcRiTiCaLZz on Discord directly.", eOff: "Sending is not possible right now – please send the pictures to xZcRiTiCaLZz on Discord directly.",
    okSent: "Sent – thank you! We'll get back to you if something is unclear.", pickPack: "– pick a package –", remove: "Remove",
    tipsTitle: "How to take good screenshots",
    tips: [
      "Everything in English: switch the wiki and the game to English first – we cannot use screenshots in other languages.",
      "Every picture must show the section heading and the category (e.g. Equipment › Weapons › Warrior › PvP).",
      "Split long lists into several pictures that overlap a little – nothing gets lost and it is clear where it continues.",
      "Play in windowed or full-screen mode with normal text size, not zoomed in or out. Numbers must be sharp and readable.",
      "If there are switches or tabs (e.g. 1 | 2 or PvM | PvP), take each setting separately.",
      "Don't guess or type anything out – just send screenshots. We read the values and ask if something is unclear.",
      "The chosen package and your name are sent along automatically."
    ]
  }
};

const WS_LANGS = ["de", "en"];
const WL = (() => {
  const q = new URLSearchParams(location.search).get("lang");
  if (WS_LANGS.includes(q)) return q;
  try { const s = localStorage.getItem(WS_LANG_KEY); if (WS_LANGS.includes(s)) return s; } catch {}
  return (navigator.language || "de").toLowerCase().startsWith("de") ? "de" : "en";
})();
const wt = (k, a, b) => { const v = WS_TEXT[WL][k] ?? WS_TEXT.de[k] ?? k; return typeof v === "string" ? v.split("{a}").join(a ?? "").split("{b}").join(b ?? "") : v; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = id => document.getElementById(id);

/* ---------- Baum aufbauen ---------- */
const CATS = (typeof WIKI_KATEGORIEN !== "undefined" ? WIKI_KATEGORIEN : []).map(c => ({ ...c, kids: [] }));
const BY_P = new Map(CATS.map(c => [c.p, c]));
const ROOTS = [];
CATS.forEach(c => { const par = c.up && BY_P.get(c.up); (par ? par.kids : ROOTS).push(c); });
const isLeaf = c => !c.kids.length;
const isDone = c => c.s === "erfasst" || c.s === "geprueft";
const leavesOf = c => isLeaf(c) ? [c] : c.kids.flatMap(leavesOf);
const nm = c => (WL === "de" && c.d) ? c.d : c.n;                 // Anzeigename: DE = Übersetzung, EN = Wiki-Original
const pathLabels = c => { const out = []; for (let x = c; x; x = x.up && BY_P.get(x.up)) out.unshift(nm(x)); return out; };
const pathNames = c => { const out = []; for (let x = c; x; x = x.up && BY_P.get(x.up)) out.unshift(x.n); return out; };
const ALL_LEAVES = ROOTS.flatMap(leavesOf);
const WS_CLAIMS_KEY = "o2h.wikiClaims";
let WS_CLAIMS = {}; try { WS_CLAIMS = JSON.parse(localStorage.getItem(WS_CLAIMS_KEY) || "{}") || {}; } catch {}


/* ---------- Live-Status (Supabase, optional) ---------- */
const SB_URL = (typeof WIKI_SUPABASE_URL !== "undefined" ? WIKI_SUPABASE_URL : "").replace(/\/+$/, "");
const SB_KEY = typeof WIKI_SUPABASE_ANON_KEY !== "undefined" ? WIKI_SUPABASE_ANON_KEY : "";
const SB_ON = !!(SB_URL && SB_KEY);
const sbHead = () => (SB_KEY.startsWith("sb_") ? { apikey: SB_KEY } : { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY });   // neue Publishable-Keys nur als apikey
async function loadLive() {
  if (!SB_ON) return;
  try {
    const res = await fetch(SB_URL + "/rest/v1/wiki_pakete?select=pfad,status,bearbeiter&ist_paket=eq.true&limit=1000", { headers: sbHead() });
    if (!res.ok) return;
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return;
    rows.forEach(r => { const c = BY_P.get(r.pfad); if (c && isLeaf(c)) { c.s = r.status; c.w = r.bearbeiter || c.w; } });
    renderTotal(); if (!document.querySelector("#ws-tree details:focus-within") && !takeCat) renderTree();
  } catch {}
}
async function claimLive(pfad, name) {
  const res = await fetch(SB_URL + "/rest/v1/rpc/claim_paket", { method: "POST", headers: { ...sbHead(), "Content-Type": "application/json" }, body: JSON.stringify({ p_pfad: pfad, p_name: name }) });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

let show = "all", query = "", openAll = null;   // openAll: null = Standard, true/false = erzwungen

function matchesFilter(leaf) {
  if (show === "open" && leaf.s !== "offen") return false;
  if (show === "work" && leaf.s !== "arbeit") return false;
  if (show === "done" && !isDone(leaf)) return false;
  if (query) {
    const hay = (pathNames(leaf).join(" ") + " " + (() => { const o = []; for (let x = leaf; x; x = x.up && BY_P.get(x.up)) o.push(x.d || ""); return o.join(" "); })() + " " + (leaf.w || "")).toLowerCase();
    if (!hay.includes(query)) return false;
  }
  return true;
}
const visibleLeaves = c => leavesOf(c).filter(matchesFilter);

/* ---------- Anzeige ---------- */
function renderTotal() {
  const n = ALL_LEAVES.length, done = ALL_LEAVES.filter(isDone).length;
  const cnt = s => ALL_LEAVES.filter(l => l.s === s).length;
  $("ws-done").textContent = done;
  $("ws-of").textContent = wt("of", n);
  $("ws-stand").textContent = typeof WIKI_STAND !== "undefined" ? wt("stand", WIKI_STAND) : "";
  const pct = n ? Math.round(done / n * 100) : 0;
  $("ws-bar-fill").style.width = pct + "%";
  $("ws-bar").setAttribute("aria-valuenow", pct);
  $("ws-ring").style.setProperty("--p", pct);
  $("ws-ring").classList.toggle("is-full", pct >= 100);
  $("ws-ring-pct").textContent = pct + "%";
  $("ws-legend").innerHTML = ["offen", "arbeit", "erfasst", "geprueft"]
    .map(s => `<li><span class="ws-st ws-st-${s}">${wt("st_" + s)}</span> <b>${cnt(s)}</b></li>`).join("");
}

function nodeHtml(c, depth) {
  if (isLeaf(c)) {
    if (!matchesFilter(c)) return "";
    const who = c.w ? `<span class="ws-leaf-who">${wt("by", esc(c.w))}</span>` : "";
    const mine = c.s === "offen" && WS_CLAIMS[c.p];
    const take = mine ? `<span class="ws-leaf-who">${wt("takeMine")}: ${esc(mine)}</span>` : c.s === "offen" ? `<button type="button" class="btn-ghost-sq ws-take" data-take="${esc(c.p)}">${wt("take")}</button>` : "";
    return `<div class="ws-leaf${isDone(c) ? " is-done" : ""}">
      <span class="ws-st ws-st-${c.s}">${wt("st_" + c.s)}</span>
      <div class="ws-leaf-main"><span class="ws-leaf-name">${esc(nm(c))}</span>${who ? " · " + who : ""}
        <span class="ws-leaf-path">${esc(pathLabels(c).slice(0, -1).join(" › "))}</span></div>${take}</div>`;
  }
  const vis = visibleLeaves(c);
  if (!vis.length) return "";
  const all = leavesOf(c), done = all.filter(isDone).length, pct = Math.round(done / all.length * 100);
  const open = openAll !== null ? openAll : (!!query || show !== "all");
  return `<details class="ws-node${done === all.length ? " is-done" : ""}" data-p="${esc(c.p)}"${open ? " open" : ""}>
    <summary><span class="ws-name">${esc(nm(c))}</span>
      <span class="ws-mini" aria-hidden="true"><i style="width:${pct}%"></i></span>
      <span class="ws-count">${wt("count", done, all.length)}<b class="ws-pct">${pct}%</b></span></summary>
    <div class="ws-kids">${c.kids.map(k => nodeHtml(k, depth + 1)).join("")}</div></details>`;
}

function renderTree() {
  const html = ROOTS.map(r => nodeHtml(r, 0)).join("");
  $("ws-tree").innerHTML = html || `<p class="ws-empty panel">${wt(CATS.length ? "empty" : "emptyAll")}</p>`;
}

function applyTexts() {
  document.documentElement.lang = WL;
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = wt(el.dataset.t); });
  document.querySelectorAll("[data-tp]").forEach(el => { el.placeholder = wt(el.dataset.tp); });
  document.querySelectorAll(".lang-switch [data-lang]").forEach(b => b.classList.toggle("is-active", b.dataset.lang === WL));
  document.title = wt("title") + " · Origins2 Helper by Society";
  $("ws-show").innerHTML = [["all", "f_all"], ["open", "f_open"], ["work", "f_work"], ["done", "f_done"]]
    .map(([k, t]) => `<button type="button" class="chip${k === show ? " is-active" : ""}" data-show="${k}">${wt(t)}</button>`).join("");
  $("ws-tips").innerHTML = wt("tips").map(t => `<li>${esc(t)}</li>`).join("");
}
function renderPacks() {
  const sel = $("ws-pack"), keep = sel.value;
  const order = { offen: 0, arbeit: 1, erfasst: 2, geprueft: 3 };
  const opts = [...ALL_LEAVES].sort((a, b) => order[a.s] - order[b.s]);
  sel.innerHTML = `<option value="">${wt("pickPack")}</option>` + opts.map(c =>
    `<option value="${esc(c.p)}">${esc(pathLabels(c).join(" › "))} (${wt("st_" + c.s)})</option>`).join("");
  if (keep) sel.value = keep;
}
function renderForm() {
  const lab = document.querySelector('[data-t="fFiles"]'); if (lab) lab.textContent = wt("fFiles", WS_MAX_FILES, WS_MAX_MB);
  renderPacks(); renderFileList();
}
function renderAll() { applyTexts(); renderTotal(); renderTree(); renderForm(); }

/* ---------- Bedienung ---------- */
let msgTimer = 0;
function say(text, bad) {
  const el = $("ws-msg"); el.textContent = text; el.classList.toggle("is-bad", !!bad);
  clearTimeout(msgTimer); msgTimer = setTimeout(() => { el.textContent = ""; }, 12000);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {   // Ausweichweg für ältere Browser / file://
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch { return false; }
}

document.addEventListener("click", async e => {
  const lang = e.target.closest(".lang-switch [data-lang]");
  if (lang) { try { localStorage.setItem(WS_LANG_KEY, lang.dataset.lang); } catch {} location.search = "?lang=" + lang.dataset.lang; return; }
  const sh = e.target.closest("[data-show]");
  if (sh) { show = sh.dataset.show; openAll = null; renderAll(); return; }
  const tk = e.target.closest("[data-take]");
  if (tk) { const c = BY_P.get(tk.dataset.take); if (c) openTake(c); }
});
$("ws-search").addEventListener("input", e => { query = e.target.value.trim().toLowerCase(); openAll = null; renderTree(); });
$("ws-open").addEventListener("click", () => { openAll = true; renderTree(); });
$("ws-close").addEventListener("click", () => { openAll = false; renderTree(); });


/* ---------- Senden an Discord ---------- */
const WS_WEBHOOK = (typeof WIKI_WEBHOOK !== "undefined" && WIKI_WEBHOOK) || (typeof FEEDBACK_WEBHOOK !== "undefined" ? FEEDBACK_WEBHOOK : "");
const WS_MAX_FILES = typeof WIKI_MAX_FILES !== "undefined" ? WIKI_MAX_FILES : 10;
const WS_MAX_MB = typeof WIKI_MAX_FILE_MB !== "undefined" ? WIKI_MAX_FILE_MB : 8;
const WS_COOLDOWN = typeof WIKI_COOLDOWN_SEC !== "undefined" ? WIKI_COOLDOWN_SEC : 60;
const WS_LAST_KEY = "o2h.wikiLast", WS_WHO_KEY = "o2h.wikiWho";
let wsFiles = [];

const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
function renderFileList() {
  $("ws-filelist").innerHTML = wsFiles.map((f, i) =>
    `<li><span>${esc(f.name)}</span><small>${fmtSize(f.size)}</small><button type="button" data-rmfile="${i}" aria-label="${wt("remove")}">×</button></li>`).join("");
}
function formError(text) { const el = $("ws-err"); el.textContent = text || ""; return !text; }

$("ws-files").addEventListener("change", e => {
  formError("");
  const added = [...e.target.files];
  e.target.value = "";                      // gleiche Datei darf erneut gewählt werden
  for (const f of added) {
    if (!/^image\//.test(f.type)) { formError(wt("eBad", f.name)); continue; }
    if (f.size > WS_MAX_MB * 1048576) { formError(wt("eBig", f.name, WS_MAX_MB)); continue; }
    if (wsFiles.length >= WS_MAX_FILES) { formError(wt("eMany", WS_MAX_FILES)); break; }
    wsFiles.push(f);
  }
  renderFileList();
});
$("ws-filelist").addEventListener("click", e => {
  const b = e.target.closest("[data-rmfile]"); if (!b) return;
  wsFiles.splice(+b.dataset.rmfile, 1); renderFileList();
});
try { $("ws-who").value = localStorage.getItem(WS_WHO_KEY) || ""; } catch {}

$("ws-form").addEventListener("submit", async e => {
  e.preventDefault();
  $("ws-ok").hidden = true;
  if ($("ws-website").value.trim()) { $("ws-ok").textContent = wt("okSent"); $("ws-ok").hidden = false; return; }   // Bot-Falle
  if (!WS_WEBHOOK) return formError(wt("eOff"));
  let last = 0; try { last = +localStorage.getItem(WS_LAST_KEY) || 0; } catch {}
  const wait = Math.ceil((last + WS_COOLDOWN * 1000 - Date.now()) / 1000);
  if (wait > 0) return formError(wt("eWait", wait));
  const who = $("ws-who").value.trim(), pack = BY_P.get($("ws-pack").value), note = $("ws-note").value.trim();
  if (!who) return formError(wt("eWho"));
  if (!pack) return formError(wt("ePack"));
  if (!wsFiles.length) return formError(wt("eFiles"));
  if (!$("ws-consent").checked) return formError(wt("eConsent"));
  formError("");

  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s) || "–";
  const names = wsFiles.map((f, i) => `bild-${i + 1}.${((f.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "")) || "png"}`);
  const embed = {
    title: "🧩 Wiki-Screenshots",
    color: 0xd4a24c,
    description: note ? cut(note, 1500) : undefined,
    fields: [
      { name: "Paket", value: cut(pathNames(pack).join(" › "), 300), inline: false },
      { name: "Von", value: cut(who, 100), inline: true },
      { name: "Bilder", value: String(wsFiles.length), inline: true },
      { name: "Sprache", value: WL.toUpperCase(), inline: true }
    ],
    image: { url: `attachment://${names[0]}` },
    timestamp: new Date().toISOString()
  };
  // Aufteilen: je Nachricht höchstens 10 Anhänge und ca. 10 MB (Discord-Limit)
  const chunks = []; let cur = [], curSize = 0;
  wsFiles.forEach((f, i) => {
    if (cur.length && (cur.length >= 10 || curSize + f.size > 10 * 1048576)) { chunks.push(cur); cur = []; curSize = 0; }
    cur.push(i); curSize += f.size;
  });
  if (cur.length) chunks.push(cur);
  const postChunk = async (idxs, n) => {
    const body = new FormData();
    const payload = { username: "Origins2 Helper", allowed_mentions: { parse: [] } };
    if (n === 0) payload.embeds = [embed];
    else payload.content = `↳ Teil ${n + 1}/${chunks.length} – ${cut(who, 60)} – ${cut(pathNames(pack).join(" › "), 150)}`;
    body.append("payload_json", JSON.stringify(payload));
    idxs.forEach((fi, k) => body.append(`files[${k}]`, wsFiles[fi], names[fi]));
    for (let tryNo = 0; tryNo < 3; tryNo++) {
      const res = await fetch(WS_WEBHOOK, { method: "POST", body });
      if (res.status === 429) {
        let wait = 2; try { wait = Math.min(15, Math.max(1, (await res.json()).retry_after || 2)); } catch {}
        await new Promise(r => setTimeout(r, wait * 1000)); continue;
      }
      if (!res.ok) throw new Error(res.status);
      return;
    }
    throw new Error("rate");
  };

  const btn = $("ws-submit"); btn.classList.add("is-busy");
  try {
    for (let n = 0; n < chunks.length; n++) {
      if (n) await new Promise(r => setTimeout(r, 1200));
      await postChunk(chunks[n], n);
    }
    try { localStorage.setItem(WS_LAST_KEY, String(Date.now())); localStorage.setItem(WS_WHO_KEY, who); } catch {}
    wsFiles = []; renderFileList(); $("ws-note").value = ""; $("ws-consent").checked = false;
    $("ws-ok").textContent = wt("okSent"); $("ws-ok").hidden = false;
  } catch { formError(wt("eFail")); }
  finally { btn.classList.remove("is-busy"); }
});

/* ---------- Paket übernehmen (Meldung an Discord) ---------- */
let takeCat = null;
const takeDlg = $("ws-take-dlg");
function openTake(c) {
  takeCat = c;
  $("ws-take-pack").textContent = pathLabels(c).join(" › ");
  $("ws-take-err").textContent = ""; $("ws-take-consent").checked = false;
  try { $("ws-take-who").value = $("ws-who").value.trim() || localStorage.getItem(WS_WHO_KEY) || ""; } catch {}
  if (takeDlg.showModal) takeDlg.showModal(); else takeDlg.setAttribute("open", "");
  $("ws-take-who").focus();
}
function closeTake() { if (takeDlg.close) takeDlg.close(); else takeDlg.removeAttribute("open"); takeCat = null; }
$("ws-take-cancel").addEventListener("click", closeTake);
$("ws-take-form").addEventListener("submit", async e => {
  e.preventDefault();
  const err = t => { $("ws-take-err").textContent = t || ""; };
  if ($("ws-take-website").value.trim()) { closeTake(); return; }              // Bot-Falle
  if (!takeCat) return;
  if (!WS_WEBHOOK) return err(wt("eOff"));
  const who = $("ws-take-who").value.trim();
  if (!who) return err(wt("eWho"));
  if (!$("ws-take-consent").checked) return err(wt("eConsent"));
  let last = 0; try { last = +localStorage.getItem(WS_LAST_KEY + "Take") || 0; } catch {}
  const wait = Math.ceil((last + 15000 - Date.now()) / 1000);
  if (wait > 0) return err(wt("eWait", wait));
  const cut = (x, n) => (x.length > n ? x.slice(0, n - 1) + "…" : x) || "–";
  const full = pathNames(takeCat).join(" › ");
  const payload = { username: "Origins2 Helper", allowed_mentions: { parse: [] }, embeds: [{
    title: "🙋 Paket übernommen", color: 0x7fd99a,
    fields: [{ name: "Paket", value: cut(full, 300) }, { name: "Von", value: cut(who, 100), inline: true }, { name: "Pfad", value: "`" + takeCat.p.slice(0, 200) + "`", inline: true }],
    timestamp: new Date().toISOString() }] };
  const btn = $("ws-take-go"); btn.classList.add("is-busy");
  try {
    if (SB_ON) {
      let r; try { r = await claimLive(takeCat.p, who); } catch { r = "fehler"; }
      if (r === "vergeben") { await loadLive(); closeTake(); say(wt("takeTaken"), true); return; }
      if (r === "limit") return err(wt("takeLimit"));
      if (r === "name") return err(wt("takeName"));
      if (r === "ok") { takeCat.s = "arbeit"; takeCat.w = who; }
      else if (r !== "fehler") throw new Error(r);
    }
    const res = await fetch(WS_WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error(res.status);
    WS_CLAIMS[takeCat.p] = who;
    try { localStorage.setItem(WS_LAST_KEY + "Take", String(Date.now())); localStorage.setItem(WS_WHO_KEY, who); localStorage.setItem(WS_CLAIMS_KEY, JSON.stringify(WS_CLAIMS)); } catch {}
    $("ws-pack").value = takeCat.p; if (!$("ws-who").value.trim()) $("ws-who").value = who;
    say(wt("takeOk", pathLabels(takeCat).join(" › ")), false); closeTake(); renderTree();
  } catch { err(wt("takeFail", full)); }
  finally { btn.classList.remove("is-busy"); }
});

renderAll();
loadLive(); if (SB_ON) setInterval(() => { if (!document.hidden) loadLive(); }, 60000);
