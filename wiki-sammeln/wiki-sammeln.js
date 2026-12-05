/* =====================================================================
   Origins2 Helper – Wiki-Sammelstelle für Helfer (wiki-sammeln/)
   Zeigt den Kategorien-Baum aus wiki-baum.js mit Fortschritt je Bereich.
   Aufgaben = unterste Ebene („Pakete“). Läuft ohne Backend, speichert nichts.
   ===================================================================== */

const WS_LANG_KEY = "o2h.lang";   // gleiche Sprache wie auf der Website
const WS_TEXT = {
  de: {
    back: "Zur Website", eyebrow: "Für Helfer", title: "Wiki-Daten sammeln",
    closed: "Nur für persönlich eingeladene Freunde. Die Sammelstelle ist derzeit geschlossen – es werden keine Daten geladen oder gesendet.",
    publicNote: "Öffentlich siehst du nur den Fortschritt – ohne Namen. Pakete übernehmen, Screenshots senden und Daten ansehen können nur angemeldete Freunde.",
    intro: "Damit der Helper echte Werte aus dem Origins2-Wiki zeigen kann, brauchen wir Screenshots aller Wiki-Bereiche. Such dir ein freies Paket aus, mach die Bilder und schick sie uns.",
    step1: "Anmelden, freies Paket (☐) wählen und „Paket übernehmen“ klicken – dein Anzeigename geht automatisch an unseren Discord, dann sammelt niemand doppelt.",
    step2: "Im Wiki-Bereich Screenshots machen (Tipps unten) und unten direkt hier senden.",
    step3: "Wir lesen die Werte aus, du bekommst Rückfragen bei Unklarem. Danach wird das Paket abgehakt.",
    of: "von {a} Paketen erfasst", stand: "Stand: {a}",
    st_offen: "Offen", st_arbeit: "In Arbeit", st_erfasst: "Erfasst", st_geprueft: "Geprüft",
    f_all: "Alle", f_open: "Noch offen", f_work: "In Arbeit", f_done: "Erledigt",
    search: "Suchen …", openAll: "Alles aufklappen", closeAll: "Alles zuklappen",
    langTitle: "Wichtig: nur englische Screenshots!", langText: "Stell das Wiki und das Spiel auf Englisch, bevor du Screenshots machst. Nur so passen die Namen zu unseren Originalnamen – Screenshots in anderer Sprache können wir nicht verwenden.", langShort: "Nur Screenshots auf Englisch!",
    overview: "Fortschritt je Bereich", jump: "Zum Bereich",
    count: "{a} von {b}", take: "Paket übernehmen", takeTitle: "Paket übernehmen", takeFor: "Du übernimmst:", takeGo: "Übernehmen", takeCancel: "Abbrechen",
    takeOk: "Übernommen! „{a}“ ist jetzt für dich reserviert. Bilder kannst du unten direkt senden.", release: "Freigeben", releaseSure: "Wirklich freigeben?", releaseOk: "Freigegeben – das Paket ist wieder offen.", releaseFail: "Freigeben hat nicht geklappt – schreib uns kurz auf Discord.", takeTaken: "Dieses Paket hat gerade jemand anderes übernommen – bitte such dir ein anderes.", takeLimit: "Du hast schon sehr viele Pakete in Arbeit – schick erst Screenshots, dann nimm das nächste.", notYours: "Dieses Paket hat jemand anderes übernommen – freigeben kann es nur diese Person oder ein Admin.", needLogin: "Bitte melde dich zuerst an.",
    takeConsent: "Ich bin einverstanden, dass mein Anzeigename und das Paket an den Discord der Gilde geschickt und den anderen angemeldeten Freunden als „Übernommen von …“ angezeigt werden (siehe Datenschutz).",
    takeFail: "Melden hat nicht geklappt – schreib auf Discord einfach: „Ich übernehme: {a}“ an xZcRiTiCaLZz.", by: "Übernommen von {a}", empty: "Nichts gefunden.", emptyAll: "Noch keine Kategorien eingetragen.",
    sendTitle: "Screenshots direkt senden", sendIntro: "Du kannst deine Bilder hier direkt an unseren Discord schicken – ohne Umweg. Wähle das Paket, hänge die Screenshots an und sende.",
    hPaste: "Tipp: Screenshot mit Alt+Druck aufnehmen und hier mit Strg+V einfügen – oder Bilder einfach auf dieses Formular ziehen.", fWho: "Du sendest als", fPack: "Paket", fFiles: "Screenshots (bis zu {a}, je max. {b} MB)", fNote: "Anmerkung (optional)", fNames: "Namen von Items / Skills (optional)", hNames: "Wenn Symbole im Wiki keinen Namen zeigen: Namen hier eintippen, in der Reihenfolge wie im Wiki (z. B. „Level 40: Buch 1, …“). Dazu bitte den Bereich oder die Zeile angeben.",
    fConsent: "Ich bin einverstanden, dass mein Anzeigename, meine Angaben und Bilder an den Discord der Gilde geschickt werden (siehe Datenschutz).", fSend: "Senden", privacy: "Datenschutz",
    eWho: "Bitte melde dich zuerst an.", ePack: "Bitte wähle ein Paket.", eFiles: "Bitte hänge mindestens einen Screenshot an.", eConsent: "Bitte stimme dem Senden zu.",
    eBad: "Nur Bilder sind erlaubt: {a}", eBig: "Zu groß (max. {b} MB): {a}", eMany: "Zu viele Bilder – höchstens {a}.", eWait: "Bitte warte noch {a} Sekunden.",
    eFail: "Senden hat nicht geklappt – schick die Bilder bitte direkt auf Discord an xZcRiTiCaLZz.", eOff: "Senden ist gerade nicht möglich – schick die Bilder bitte direkt auf Discord an xZcRiTiCaLZz.",
    okSent: "Gesendet – vielen Dank! Wir melden uns, wenn etwas unklar ist.", pickPack: "– Paket wählen –", remove: "Entfernen",
    dView: "Erfasste Daten ansehen", qBadge: "{a} offene Fragen", dTitle: "Erfasste Daten", dDraft: "Entwurf – noch nicht geprüft", dChecked: "Geprüft", dStand: "Stand: {a}", dOpenTitle: "Offene Fragen", dNone: "Keine offenen Fragen.", dData: "Daten", dLoading: "Lade …", dLoadFail: "Daten konnten nicht geladen werden.", dClose: "Schließen",
    cTitle: "Korrekturen & Kommentare", cNone: "Noch keine Einträge.", cAdd: "Allgemeine Korrektur oder Kommentar (nicht zu einer Frage oben)", cArt: "Art", cKorrektur: "Korrektur", cKommentar: "Kommentar", cFrage: "Frage", cStelle: "Worauf bezieht es sich? (optional)", cText: "Dein Text", cSend: "Absenden", cDone: "Erledigt", cOk: "Danke! Dein Eintrag ist da und der Admin wurde informiert.", cFail: "Senden hat nicht geklappt – schreib es bitte auf Discord an xZcRiTiCaLZz.", cLimit: "Heute hast du schon sehr viele Einträge geschickt – bitte morgen wieder.", cBad: "Bitte einen Text mit 3 bis 1000 Zeichen angeben.",
    cConsent: "Ich bin einverstanden, dass mein Anzeigename und mein Text den anderen angemeldeten Freunden angezeigt und an den Discord der Gilde geschickt werden (siehe Datenschutz).",
    tipsTitle: "So fotografierst du richtig",
    tips: [
      "Alles auf Englisch: Wiki und Spiel vorher auf Englisch umstellen – Screenshots in anderen Sprachen können wir nicht verwenden.",
      "Auf jedem Bild müssen die Überschrift des Bereichs und die Kategorie (z. B. Equipment › Weapons › Warrior › PvP) zu sehen sein.",
      "Lange Listen in mehreren Bildern, die sich ein Stück überlappen – so geht nichts verloren und man erkennt, wo es weitergeht.",
      "Symbole ohne Namen: Viele Wiki-Seiten zeigen Items und Skills nur als Bild (z. B. Evolution, Skill-Bücher). Fahr mit der Maus über das Symbol, bis das Info-Fenster mit dem Namen erscheint, und mach einen Screenshot. Tipp: Ein Bild pro Symbol, oder bei einer Reihe ein Bild je Symbol in der Reihenfolge von links nach rechts.",
      "Bis ganz nach unten scrollen: Das erste Bild beginnt oben auf der Seite (mit der Überschrift), das letzte endet am Seitenende. Prüf vor dem Senden, ob dazwischen nichts fehlt.",
      "Spiel im Fenster- oder Vollbildmodus mit normaler Textgröße, nicht herangezoomt oder verkleinert. Zahlen müssen scharf lesbar sein.",
      "Wenn es Schalter oder Reiter gibt (z. B. 1 | 2 oder PvM | PvP), jede Stellung einzeln fotografieren.",
      "Nichts schätzen oder abschreiben – nur Screenshots schicken. Wir lesen die Werte aus und fragen nach, wenn etwas unklar ist.",
      "Das gewählte Paket und dein Anzeigename werden beim Senden automatisch mitgeschickt."
    ]
  },
  en: {
    back: "Back to the website", eyebrow: "For helpers", title: "Collect wiki data",
    closed: "Only for personally invited friends. The collection page is currently closed – no data is loaded or sent.",
    publicNote: "Without signing in you only see the progress – without names. Only signed-in friends can take packages, send screenshots and view the data.",
    intro: "For the Helper to show real values from the Origins2 wiki, we need screenshots of every wiki section. Pick a free package, take the pictures and send them to us.",
    step1: "Sign in, pick a free package (☐) and click “Take this package” – your display name goes to our Discord automatically, so nobody collects the same thing twice.",
    step2: "Take screenshots in that wiki section (tips below) and send them right here at the bottom.",
    step3: "We read the values and ask you if something is unclear. Then the package gets ticked off.",
    of: "of {a} packages collected", stand: "As of: {a}",
    st_offen: "Open", st_arbeit: "In progress", st_erfasst: "Collected", st_geprueft: "Checked",
    f_all: "All", f_open: "Still open", f_work: "In progress", f_done: "Done",
    search: "Search …", openAll: "Expand all", closeAll: "Collapse all",
    langTitle: "Important: English screenshots only!", langText: "Set the wiki and the game to English before you take screenshots. Only then do the names match our original names – we cannot use screenshots in any other language.", langShort: "English screenshots only!",
    overview: "Progress by section", jump: "Go to section",
    count: "{a} of {b}", take: "Take this package", takeTitle: "Take this package", takeFor: "You are taking:", takeGo: "Take it", takeCancel: "Cancel",
    takeOk: "Taken! “{a}” is now reserved for you. You can send your pictures below.", release: "Release", releaseSure: "Really release?", releaseOk: "Released – the package is open again.", releaseFail: "Releasing did not work – please tell us on Discord.", takeTaken: "Someone else just took this package – please pick another one.", takeLimit: "You already have a lot of packages in progress – send screenshots first, then take the next.", notYours: "Someone else took this package – only that person or an admin can release it.", needLogin: "Please sign in first.",
    takeConsent: "I agree that my display name and the package are sent to the guild's Discord and shown to the other signed-in friends as “taken by …” (see privacy page).",
    takeFail: "Reporting failed – just write to xZcRiTiCaLZz on Discord: “I'll take: {a}”.", by: "Taken by {a}", empty: "Nothing found.", emptyAll: "No categories entered yet.",
    sendTitle: "Send screenshots directly", sendIntro: "You can send your pictures straight to our Discord from here. Pick the package, attach the screenshots and send.",
    hPaste: "Tip: take a screenshot with Alt+PrintScreen and paste it here with Ctrl+V – or just drag images onto this form.", fWho: "You are sending as", fPack: "Package", fFiles: "Screenshots (up to {a}, max. {b} MB each)", fNote: "Note (optional)", fNames: "Names of items / skills (optional)", hNames: "If icons in the wiki show no name: type the names here, in the same order as in the wiki (e.g. \"Level 40: Book 1, …\"). Please say which section or row they belong to.",
    fConsent: "I agree that my display name, my details and pictures are sent to the guild's Discord (see privacy page).", fSend: "Send", privacy: "Privacy",
    eWho: "Please sign in first.", ePack: "Please pick a package.", eFiles: "Please attach at least one screenshot.", eConsent: "Please agree to sending.",
    eBad: "Images only: {a}", eBig: "Too large (max. {b} MB): {a}", eMany: "Too many pictures – {a} at most.", eWait: "Please wait {a} more seconds.",
    eFail: "Sending failed – please send the pictures to xZcRiTiCaLZz on Discord directly.", eOff: "Sending is not possible right now – please send the pictures to xZcRiTiCaLZz on Discord directly.",
    okSent: "Sent – thank you! We'll get back to you if something is unclear.", pickPack: "– pick a package –", remove: "Remove",
    dView: "View collected data", qBadge: "{a} open questions", dTitle: "Collected data", dDraft: "Draft – not checked yet", dChecked: "Checked", dStand: "As of: {a}", dOpenTitle: "Open questions", dNone: "No open questions.", dData: "Data", dLoading: "Loading …", dLoadFail: "Could not load the data.", dClose: "Close",
    cTitle: "Corrections & comments", cNone: "No entries yet.", cAdd: "General correction or comment (not about a question above)", cArt: "Type", cKorrektur: "Correction", cKommentar: "Comment", cFrage: "Question", cStelle: "What does it refer to? (optional)", cText: "Your text", cSend: "Submit", cDone: "Done", cOk: "Thanks! Your entry is there and the admin has been notified.", cFail: "Sending failed – please write it to xZcRiTiCaLZz on Discord.", cLimit: "You have sent a lot of entries today – please come back tomorrow.", cBad: "Please enter a text with 3 to 1000 characters.",
    cConsent: "I agree that my display name and text are shown to the other signed-in friends and sent to the guild's Discord (see privacy page).",
    tipsTitle: "How to take good screenshots",
    tips: [
      "Everything in English: switch the wiki and the game to English first – we cannot use screenshots in other languages.",
      "Every picture must show the section heading and the category (e.g. Equipment › Weapons › Warrior › PvP).",
      "Split long lists into several pictures that overlap a little – nothing gets lost and it is clear where it continues.",
      "Icons without names: many wiki pages show items and skills only as pictures (e.g. evolution, skill books). Move the mouse over the icon until the info window with its name appears, then take a screenshot. Tip: one picture per icon, or for a row one picture per icon from left to right.",
      "Scroll all the way down: the first picture starts at the top of the page (with the heading), the last one ends at the bottom of the page. Check before sending that nothing is missing in between.",
      "Play in windowed or full-screen mode with normal text size, not zoomed in or out. Numbers must be sharp and readable.",
      "If there are switches or tabs (e.g. 1 | 2 or PvM | PvP), take each setting separately.",
      "Don't guess or type anything out – just send screenshots. We read the values and ask if something is unclear.",
      "The chosen package and your display name are sent along automatically."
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
/* Alte, lokal gespeicherte Namen aus der Zeit vor der Anmeldung entfernen */
try { ["o2h.wikiClaims", "o2h.wikiWho"].forEach(k => localStorage.removeItem(k)); } catch {}


/* ---------- Live-Status (Supabase) ----------
   Ohne Anmeldung: nur die öffentliche View wiki_fortschritt (Status, ohne Namen).
   Angemeldete Freunde: Tabellen und RPCs mit ihrem eigenen Token – was sie sehen
   und dürfen, entscheidet die Datenbank (RLS, freund_profil). */
const SB_URL = (typeof FRIENDS_SUPABASE_URL !== "undefined" ? FRIENDS_SUPABASE_URL : "").replace(/\/+$/, "");
const SB_KEY = typeof FRIENDS_SUPABASE_KEY !== "undefined" ? FRIENDS_SUPABASE_KEY : "";
const WS_OPEN = typeof WIKI_OPEN !== "undefined" && WIKI_OPEN === true;
const SB_ON = WS_OPEN && !!(SB_URL && SB_KEY);
const FA = window.FriendsAuth || null;
let WS_ME = null;                                   // { name, role, userId } des angemeldeten Freundes
/* Konto-Generation: steigt bei jedem An-/Abmelden und Kontowechsel. Antworten, die
   unter einer älteren Generation angefordert wurden, werden verworfen – so können
   verspätete Freundesdaten nach dem Abmelden oder für ein anderes Konto nicht erscheinen. */
let wsGen = 0;
const isFriend = () => !!(WS_ME && FA && FA.isFriend());
/* Einziger Weg zu Supabase: ohne freigeschaltete Sammelstelle geht keine Anfrage hinaus */
function sbFetch(url, init) { return SB_ON ? fetch(url, init) : Promise.reject(new Error("geschlossen")); }
const sbHead = () => {
  const tok = isFriend() ? FA.token() : "";
  return tok ? { apikey: SB_KEY, Authorization: "Bearer " + tok } : { apikey: SB_KEY };   // Publishable Key nur als apikey
};
const sbPost = (fn, body) => sbFetch(SB_URL + "/rest/v1/rpc/" + fn, { method: "POST", headers: { ...sbHead(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
const KOMMENTAR_SPALTEN = "pfad,art,stelle,name,text,erstellt,erledigt";
async function loadLive() {
  if (!SB_ON) return;
  const friend = isFriend(), g = wsGen;
  try {
    const path = friend ? "wiki_pakete?select=pfad,status,bearbeiter,bearbeiter_id&ist_paket=eq.true&limit=1000"
                        : "wiki_fortschritt?select=pfad,status&ist_paket=eq.true&limit=1000";
    const res = await sbFetch(SB_URL + "/rest/v1/" + path, { headers: sbHead() });
    if (!res.ok) return;
    const rows = await res.json();
    if (!Array.isArray(rows) || g !== wsGen) return;              // inzwischen ab-/umgemeldet
    rows.forEach(r => { const c = BY_P.get(r.pfad); if (c && isLeaf(c)) { c.s = r.status; c.w = friend ? (r.bearbeiter || "") : ""; c.wid = friend ? (r.bearbeiter_id || "") : ""; } });
    renderTotal(); if (!document.querySelector("#ws-tree details:focus-within") && !takeCat) renderTree();
  } catch {}
  if (friend && g === wsGen) loadPublished();
}
const PUB = new Map();   // pfad -> { geprueft, q } – nur für angemeldete Freunde
async function loadPublished() {
  if (!isFriend()) return;
  const g = wsGen;
  try {
    const res = await sbFetch(SB_URL + "/rest/v1/wiki_seiten?select=pfad,geprueft,offen&limit=1000", { headers: sbHead() });
    if (!res.ok) return;
    const rows = await res.json(); if (!Array.isArray(rows) || g !== wsGen || !isFriend()) return;
    const sig = () => [...PUB].map(([k, v]) => k + v.q).join("|"), before = sig();
    rows.forEach(r => PUB.set(r.pfad, { geprueft: !!r.geprueft, q: Array.isArray(r.offen) ? r.offen.length : 0 }));
    if (sig() !== before && !document.querySelector("#ws-tree details:focus-within") && !takeCat) renderTree();
  } catch {}
}
async function claimLive(pfad) {
  const res = await sbPost("claim_paket", { p_pfad: pfad });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function releaseLive(pfad) {
  const res = await sbPost("release_paket", { p_pfad: pfad });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}
/* Freundes-Formulare senden mit dem Token; der Name kommt serverseitig aus der Freundesliste */
const wsAuth = { auth: () => (FA ? FA.freshToken() : Promise.resolve("")) };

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
    const friend = isFriend();
    const own = friend && c.s === "arbeit" && ((c.wid && c.wid === WS_ME.userId) || WS_ME.role === "admin");   // eigenes Paket (Admin: jedes)
    const take = !friend ? "" : c.s === "offen" ? `<button type="button" class="btn-ghost-sq ws-take" data-take="${esc(c.p)}">${wt("take")}</button>`
      : own ? `<button type="button" class="btn-ghost-sq ws-take ws-release" data-release="${esc(c.p)}">${wt("release")}</button>` : "";
    const qn = (PUB.get(c.p) || {}).q || 0;
    const qb = qn && isDone(c) ? `<span class="ws-q" title="${esc(wt("qBadge", qn))}">❓ ${esc(wt("qBadge", qn))}</span>` : "";
    const view = friend && PUB.has(c.p) ? `<button type="button" class="btn-ghost-sq ws-view" data-view="${esc(c.p)}">${wt("dView")}</button>` : "";
    return `<div class="ws-leaf${isDone(c) ? " is-done" : ""}">
      <span class="ws-st ws-st-${c.s}">${wt("st_" + c.s)}</span>
      <div class="ws-leaf-main"><span class="ws-leaf-name">${esc(nm(c))}</span>${who ? " · " + who : ""}${qb ? " " + qb : ""}
        <span class="ws-leaf-path">${esc(pathLabels(c).slice(0, -1).join(" › "))}</span></div>${view}${take}</div>`;
  }
  const vis = visibleLeaves(c);
  if (!vis.length) return "";
  const all = leavesOf(c), done = all.filter(isDone).length, pct = Math.round(done / all.length * 100);
  const open = openAll !== null ? openAll : (!!query || show !== "all");
  return `<details class="ws-node${done === all.length ? " is-done" : ""}" data-p="${esc(c.p)}"${open ? " open" : ""}>
    <summary><span class="ws-name">${esc(nm(c))}</span>
      <span class="ws-mini" aria-hidden="true"><i style="width:${pct}%"></i></span>
      <span class="ws-count">${all.some(l => isDone(l) && ((PUB.get(l.p) || {}).q || 0) > 0) ? `<span class="ws-q ws-q-sm" title="${esc(wt("qBadge", all.reduce((a, l) => a + (isDone(l) ? ((PUB.get(l.p) || {}).q || 0) : 0), 0)))}">❓</span> ` : ""}${wt("count", done, all.length)}<b class="ws-pct">${pct}%</b></span></summary>
    <div class="ws-kids">${c.kids.map(k => nodeHtml(k, depth + 1)).join("")}</div></details>`;
}

function renderTree() {
  const html = ROOTS.map(r => nodeHtml(r, 0)).join("");
  $("ws-tree").innerHTML = html || `<p class="ws-empty panel">${wt(CATS.length ? "empty" : "emptyAll")}</p>`;
}

function applyTexts() {
  document.documentElement.lang = WL;
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = wt(el.dataset.t); });
  const closedNote = document.getElementById("ws-closed"); if (closedNote) closedNote.hidden = WS_OPEN;
  const pubNote = document.getElementById("ws-public"); if (pubNote) pubNote.hidden = !WS_OPEN || isFriend();
  const me = document.getElementById("ws-me"); if (me) me.textContent = WS_ME ? WS_ME.name : "";
  // geschlossen: Senden-Formular und Icon-Benennung gar nicht anbieten
  ["ws-send"].forEach(id => { const el = document.getElementById(id); if (el) el.hidden = !WS_OPEN; });
  document.querySelectorAll(".ws-icons-bar").forEach(el => { el.hidden = !WS_OPEN; });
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
  if (tk) { const c = BY_P.get(tk.dataset.take); if (c) openTake(c); return; }
  const rl = e.target.closest("[data-release]");
  if (rl) {
    const c = BY_P.get(rl.dataset.release); if (!c || !isFriend()) return;
    if (!rl.classList.contains("is-sure")) {                         // erster Klick: nachfragen, zweiter Klick: freigeben
      rl.classList.add("is-sure"); rl.textContent = wt("releaseSure"); setTimeout(() => { if (rl.isConnected) { rl.classList.remove("is-sure"); rl.textContent = wt("release"); } }, 5000); return;
    }
    rl.disabled = true;
    const g = wsGen;
    try {
      const r = await releaseLive(c.p);
      if (g !== wsGen) return;                                       // inzwischen ab-/umgemeldet
      if (r === "nicht_deins") { rl.disabled = false; await loadLive(); say(wt("notYours"), true); return; }
      if (r !== "ok") throw new Error(r);
      c.s = "offen"; c.w = ""; c.wid = "";
      say(wt("releaseOk"), false); renderTotal(); renderTree();
      if (WS_SEND_ON) formsSend("wiki-event", { kind: "release", pack: pathNames(c).join(" › ").slice(0, 300) }, [], wsAuth);
    } catch { rl.disabled = false; say(wt("releaseFail"), true); }
  }
});
$("ws-search").addEventListener("input", e => { query = e.target.value.trim().toLowerCase(); openAll = null; renderTree(); });
$("ws-open").addEventListener("click", () => { openAll = true; renderTree(); });
$("ws-close").addEventListener("click", () => { openAll = false; renderTree(); });


/* ---------- Senden an Discord ---------- */
/* Gesendet wird über den Formular-Worker (../js/forms-api.js); Webhooks liegen nur dort als Secret */
const WS_SEND_ON = WS_OPEN && !!FA && FA.enabled && typeof formsReady === "function" && formsReady("wiki-upload");
const WS_MAX_FILES = typeof WIKI_MAX_FILES !== "undefined" ? WIKI_MAX_FILES : 10;
const WS_MAX_MB = typeof WIKI_MAX_FILE_MB !== "undefined" ? WIKI_MAX_FILE_MB : 8;
const WS_COOLDOWN = typeof WIKI_COOLDOWN_SEC !== "undefined" ? WIKI_COOLDOWN_SEC : 60;
const WS_LAST_KEY = "o2h.wikiLast";
let wsFiles = [];

const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
function renderFileList() {
  $("ws-filelist").innerHTML = wsFiles.map((f, i) =>
    `<li><span>${esc(f.name)}</span><small>${fmtSize(f.size)}</small><button type="button" data-rmfile="${i}" aria-label="${wt("remove")}">×</button></li>`).join("");
}
function formError(text) { const el = $("ws-err"); el.textContent = text || ""; return !text; }

function addFiles(list) {
  formError("");
  for (const f of list) {
    if (!/^image\//.test(f.type)) { formError(wt("eBad", f.name)); continue; }
    if (f.size > WS_MAX_MB * 1048576) { formError(wt("eBig", f.name, WS_MAX_MB)); continue; }
    if (wsFiles.length >= WS_MAX_FILES) { formError(wt("eMany", WS_MAX_FILES)); break; }
    wsFiles.push(f);
  }
  renderFileList();
}
$("ws-files").addEventListener("change", e => {
  const added = [...e.target.files];
  e.target.value = "";                      // gleiche Datei darf erneut gewählt werden
  addFiles(added);
});
/* Bild aus der Zwischenablage einfuegen (Strg+V, z. B. nach Alt+Druck) und Drag & Drop */
let wsPasteN = 0;
document.addEventListener("paste", e => {
  if (e.target && e.target.closest && e.target.closest("dialog")) return;
  const imgs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type));
  if (!imgs.length) return;                 // normaler Text darf weiter ueberall eingefuegt werden
  e.preventDefault();
  addFiles(imgs.map(f => new File([f], "einfuegen-" + (++wsPasteN) + "." + ((f.type.split("/")[1] || "png").replace("jpeg", "jpg")), { type: f.type })));
  const fl = $("ws-filelist"); if (fl && fl.scrollIntoView) fl.scrollIntoView({ block: "nearest", behavior: "smooth" });
});
const wsFrm = $("ws-form"), hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
["dragenter", "dragover"].forEach(t => wsFrm.addEventListener(t, e => { if (hasFiles(e)) { e.preventDefault(); wsFrm.classList.add("ws-drag"); } }));
wsFrm.addEventListener("dragleave", e => { if (!wsFrm.contains(e.relatedTarget)) wsFrm.classList.remove("ws-drag"); });
wsFrm.addEventListener("drop", e => { if (!hasFiles(e)) return; e.preventDefault(); wsFrm.classList.remove("ws-drag"); addFiles([...e.dataTransfer.files]); });
$("ws-filelist").addEventListener("click", e => {
  const b = e.target.closest("[data-rmfile]"); if (!b) return;
  wsFiles.splice(+b.dataset.rmfile, 1); renderFileList();
});

$("ws-form").addEventListener("submit", async e => {
  e.preventDefault();
  $("ws-ok").hidden = true;
  if ($("ws-website").value.trim()) { $("ws-ok").textContent = wt("okSent"); $("ws-ok").hidden = false; return; }   // Bot-Falle
  if (!isFriend()) return formError(wt("eWho"));
  if (!WS_SEND_ON) return formError(wt("eOff"));
  let last = 0; try { last = +localStorage.getItem(WS_LAST_KEY) || 0; } catch {}
  const wait = Math.ceil((last + WS_COOLDOWN * 1000 - Date.now()) / 1000);
  if (wait > 0) return formError(wt("eWait", wait));
  const pack = BY_P.get($("ws-pack").value), note = $("ws-note").value.trim(), itemNames = $("ws-names").value.trim();
  if (!pack) return formError(wt("ePack"));
  if (!wsFiles.length) return formError(wt("eFiles"));
  if (!$("ws-consent").checked) return formError(wt("eConsent"));
  formError("");

  const packName = pathNames(pack).join(" › ").slice(0, 300);
  // Aufteilen: je Nachricht höchstens 10 Anhänge und ca. 10 MB (Discord-Limit)
  const chunks = []; let cur = [], curSize = 0;
  wsFiles.forEach((f, i) => {
    if (cur.length && (cur.length >= 10 || curSize + f.size > 10 * 1048576)) { chunks.push(cur); cur = []; curSize = 0; }
    cur.push(i); curSize += f.size;
  });
  if (cur.length) chunks.push(cur);
  const postChunk = async (idxs, n) => {
    const fields = { pack: packName, note, names: itemNames, lang: WL, consent: "1", part: n + 1, parts: chunks.length, total: wsFiles.length, offset: idxs[0], website: $("ws-website").value.trim() };
    for (let tryNo = 0; tryNo < 3; tryNo++) {
      const r = await formsSend("wiki-upload", fields, idxs.map(fi => wsFiles[fi]), wsAuth);
      if (r.status === 429) { await new Promise(res => setTimeout(res, Math.min(15, Math.max(1, r.retryAfter || 2)) * 1000)); continue; }
      if (!r.ok) { const e = new Error(r.status); e.userText = r.message; throw e; }
      return;
    }
    throw new Error("rate");
  };

  const btn = $("ws-submit"); btn.classList.add("is-busy");
  const g = wsGen;
  try {
    for (let n = 0; n < chunks.length; n++) {
      if (n) await new Promise(r => setTimeout(r, 1200));
      if (g !== wsGen) return;                                   // ab-/umgemeldet: Rest nicht unter anderem Konto senden
      await postChunk(chunks[n], n);
    }
    try { localStorage.setItem(WS_LAST_KEY, String(Date.now())); } catch {}
    wsFiles = []; renderFileList(); $("ws-note").value = ""; $("ws-names").value = ""; $("ws-consent").checked = false;
    $("ws-ok").textContent = wt("okSent"); $("ws-ok").hidden = false;
    if (window.wsCelebrate && WS_ME) wsCelebrate(WS_ME.name);
  } catch (e) { formError((e && e.userText) || wt("eFail")); }
  finally { btn.classList.remove("is-busy"); }
});

/* ---------- Paket übernehmen (Meldung an Discord) ---------- */
let takeCat = null;
const takeDlg = $("ws-take-dlg");
function openTake(c) {
  if (!WS_OPEN) return;
  takeCat = c;
  $("ws-take-pack").textContent = pathLabels(c).join(" › ");
  $("ws-take-err").textContent = ""; $("ws-take-consent").checked = false;
  $("ws-take-me").textContent = WS_ME ? WS_ME.name : "";
  if (takeDlg.showModal) takeDlg.showModal(); else takeDlg.setAttribute("open", "");
  $("ws-take-consent").focus();
}
function closeTake() { if (takeDlg.close) takeDlg.close(); else takeDlg.removeAttribute("open"); takeCat = null; }
$("ws-take-cancel").addEventListener("click", closeTake);
$("ws-take-form").addEventListener("submit", async e => {
  e.preventDefault();
  const err = t => { $("ws-take-err").textContent = t || ""; };
  if ($("ws-take-website").value.trim()) { closeTake(); return; }              // Bot-Falle
  if (!takeCat) return;
  if (!isFriend()) return err(wt("needLogin"));
  if (!$("ws-take-consent").checked) return err(wt("eConsent"));
  let last = 0; try { last = +localStorage.getItem(WS_LAST_KEY + "Take") || 0; } catch {}
  const wait = Math.ceil((last + 15000 - Date.now()) / 1000);
  if (wait > 0) return err(wt("eWait", wait));
  const full = pathNames(takeCat).join(" › "), g = wsGen;
  const btn = $("ws-take-go"); btn.classList.add("is-busy");
  try {
    let r; try { r = await claimLive(takeCat.p); } catch { r = "fehler"; }
    if (g !== wsGen || !takeCat) return;                         // inzwischen ab-/umgemeldet
    if (r === "vergeben") { await loadLive(); closeTake(); say(wt("takeTaken"), true); return; }
    if (r === "limit") return err(wt("takeLimit"));
    if (r !== "ok") throw new Error(r);
    takeCat.s = "arbeit"; takeCat.w = WS_ME.name; takeCat.wid = WS_ME.userId;
    // Discord-Meldung nur als Hinweis; maßgeblich ist der Eintrag in der Datenbank
    if (WS_SEND_ON) formsSend("wiki-event", { kind: "take", pack: full.slice(0, 300), pfad: takeCat.p.slice(0, 200), website: $("ws-take-website").value.trim() }, [], wsAuth);
    try { localStorage.setItem(WS_LAST_KEY + "Take", String(Date.now())); } catch {}
    $("ws-pack").value = takeCat.p;
    say(wt("takeOk", pathLabels(takeCat).join(" › ")), false); closeTake(); renderTree();
  } catch (e) { err((e && e.userText) || wt("takeFail", full)); }
  finally { btn.classList.remove("is-busy"); }
});

/* ---------- Erfasste Daten ansehen + Korrekturen/Kommentare ---------- */
const dataDlg = $("ws-data-dlg");
let dataPfad = null, dataTitle = "", dataSeq = 0;   // dataSeq: nur die zuletzt geöffnete Ansicht wird gefüllt
const prettyKey = k => String(k).replace(/_/g, " ").replace(/^\w/, ch => ch.toUpperCase());
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
function renderVal(v, depth) {
  if (v === null || v === undefined || v === "") return `<span class="wd-nil">–</span>`;
  if (Array.isArray(v)) {
    if (!v.length) return `<span class="wd-nil">–</span>`;
    if (v.every(x => isObj(x) && Object.values(x).every(y => !isObj(y) && !Array.isArray(y)))) {
      const cols = [...new Set(v.flatMap(x => Object.keys(x)))];
      return `<div class="wd-scroll"><table class="wd-table"><thead><tr>${cols.map(k => `<th>${esc(prettyKey(k))}</th>`).join("")}</tr></thead><tbody>` +
        v.map(x => `<tr>${cols.map(k => `<td>${esc(x[k] ?? "–")}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>`;
    }
    return `<ul class="wd-list">${v.map(x => `<li>${renderVal(x, depth + 1)}</li>`).join("")}</ul>`;
  }
  // Tabellen im Format { spalten: [...], zeilen: [[...]] } als echte Tabelle zeigen
  if (isObj(v) && Array.isArray(v.spalten) && Array.isArray(v.zeilen) && v.zeilen.every(Array.isArray)) {
    return `<div class="wd-scroll"><table class="wd-table"><thead><tr>${v.spalten.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>` +
      v.zeilen.map(z => `<tr>${z.map(x => `<td>${renderVal(x, depth + 1)}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>`;
  }
  if (isObj(v)) {
    return `<dl class="wd-dl">${Object.entries(v).filter(([k]) => !k.startsWith("_")).map(([k, x]) =>
      `<dt>${esc(prettyKey(k))}</dt><dd>${renderVal(x, depth + 1)}</dd>`).join("")}</dl>`;
  }
  return esc(v);
}
function fmtDate(t) { try { return new Date(t).toLocaleDateString(WL === "de" ? "de-DE" : "en-GB"); } catch { return ""; } }
async function sbGet(path) {
  const res = await sbFetch(SB_URL + "/rest/v1/" + path, { headers: sbHead() });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}
function commentsHtml(rows) {
  if (!rows.length) return `<p class="wd-nil">${wt("cNone")}</p>`;
  return `<ul class="wd-comments">${rows.map(r => `<li class="${r.erledigt ? "is-done" : ""}">
    <span class="wd-art wd-art-${esc(r.art)}">${wt("c" + r.art.charAt(0).toUpperCase() + r.art.slice(1))}</span>
    <b>${esc(r.name)}</b> <small>${esc(fmtDate(r.erstellt))}</small>${r.erledigt ? ` <small class="wd-done">✓ ${wt("cDone")}</small>` : ""}
    ${r.stelle ? `<div class="wd-stelle">${esc(r.stelle)}</div>` : ""}<p>${esc(r.text)}</p></li>`).join("")}</ul>`;
}
// Antworten auf offene Fragen stehen direkt bei der Frage und nicht nochmal unten in der Liste
let dataOpen = [];
const otherComments = (rows, open) => { const k = wsQuestions.keys(open); return rows.filter(r => !k.has(r.stelle)); };
async function openData(pfad) {
  if (!WS_OPEN) return;
  const c = BY_P.get(pfad); if (!c) return;
  const seq = ++dataSeq, g = wsGen;
  const stale = () => seq !== dataSeq || g !== wsGen || dataPfad !== pfad || !isFriend();
  dataPfad = pfad; dataTitle = pathLabels(c).join(" › ");
  $("ws-data-title").textContent = dataTitle;
  $("ws-data-body").innerHTML = `<p class="wd-nil">${wt("dLoading")}</p>`;
  if (!isFriend()) return;
  $("ws-c-err").textContent = ""; $("ws-c-ok").hidden = true; $("ws-c-text").value = ""; $("ws-c-stelle").value = ""; $("ws-c-consent").checked = false;
  $("ws-c-me").textContent = WS_ME.name;
  if (dataDlg.showModal) dataDlg.showModal(); else dataDlg.setAttribute("open", "");
  try {
    const q = encodeURIComponent(pfad);
    const [pg, cm] = await Promise.all([sbGet("wiki_seiten?pfad=eq." + q + "&select=*"), sbGet("wiki_kommentare?pfad=eq." + q + "&select=" + KOMMENTAR_SPALTEN + "&order=erstellt.asc&limit=200")]);
    if (stale()) return;                                         // anderes Paket geöffnet, geschlossen oder abgemeldet
    const p = pg[0]; if (!p) throw new Error("none");
    const badge = p.geprueft ? `<span class="ws-st ws-st-geprueft">${wt("dChecked")}</span>` : `<span class="ws-st ws-st-arbeit">${wt("dDraft")}</span>`;
    const open = Array.isArray(p.offen) ? p.offen : [];
    const entries = Array.isArray(p.daten) ? p.daten : [];
    $("ws-data-body").innerHTML = `<p>${badge} ${p.stand ? `<small>${wt("dStand", esc(fmtDate(p.stand)))}</small>` : ""}</p>
      <h3 class="wd-h">${wt("dOpenTitle")}${open.length ? ` (${open.length})` : ""}</h3><div id="wq-box"></div>
      <h3 class="wd-h">${wt("dData")}</h3>
      ${entries.map(e => `<div class="wd-entry">${isObj(e.name) && (e.name[WL] || e.name.en) ? `<h4>${esc(e.name[WL] || e.name.en)}</h4>` : ""}${renderVal(e.daten, 0)}</div>`).join("")}
      <h3 class="wd-h">${wt("cTitle")}</h3><div id="ws-c-list">${commentsHtml(otherComments(cm, open))}</div>`;
    dataOpen = open; wsQuestions.render($("wq-box"), pfad, open, cm);
  } catch { if (!stale()) $("ws-data-body").innerHTML = `<p class="ws-err">${wt("dLoadFail")}</p>`; }
}
function closeData() { if (dataDlg.close) dataDlg.close(); else dataDlg.removeAttribute("open"); dataPfad = null; dataSeq++; }
$("ws-data-close").addEventListener("click", closeData);
document.addEventListener("click", e => { const b = e.target.closest("[data-view]"); if (b) openData(b.dataset.view); });
$("ws-c-form").addEventListener("submit", async e => {
  e.preventDefault();
  const err = t => { $("ws-c-err").textContent = t || ""; };
  err(""); $("ws-c-ok").hidden = true;
  if ($("ws-c-website").value.trim() || !dataPfad) return;
  if (!isFriend()) return err(wt("needLogin"));
  const text = $("ws-c-text").value.trim(), stelle = $("ws-c-stelle").value.trim(), art = $("ws-c-art").value;
  if (text.length < 3 || text.length > 1000) return err(wt("cBad"));
  if (!$("ws-c-consent").checked) return err(wt("eConsent"));
  let last = 0; try { last = +localStorage.getItem(WS_LAST_KEY + "Comment") || 0; } catch {}
  const wait = Math.ceil((last + 20000 - Date.now()) / 1000);
  if (wait > 0) return err(wt("eWait", wait));
  const btn = $("ws-c-go"); btn.classList.add("is-busy");
  const pfad = dataPfad, title = dataTitle, g = wsGen;
  try {
    const res = await sbPost("kommentar_senden", { p_pfad: pfad, p_art: art, p_stelle: stelle, p_text: text });
    if (!res.ok) throw new Error(res.status);
    const r = await res.json();
    if (g !== wsGen) return;                                     // inzwischen ab-/umgemeldet: Ansicht ist geleert
    if (r === "limit") return err(wt("cLimit"));
    if (r !== "ok") return err(wt("cBad"));
    try { localStorage.setItem(WS_LAST_KEY + "Comment", String(Date.now())); } catch {}
    if (WS_SEND_ON) formsSend("wiki-event", { kind: "comment", art, pack: String(title).slice(0, 300), pfad: pfad.slice(0, 200), stelle, text }, [], wsAuth);
    if (dataPfad !== pfad) return;                               // Dialog inzwischen für ein anderes Paket
    $("ws-c-text").value = ""; $("ws-c-stelle").value = "";
    $("ws-c-ok").textContent = wt("cOk"); $("ws-c-ok").hidden = false;
    const cm = await sbGet("wiki_kommentare?pfad=eq." + encodeURIComponent(pfad) + "&select=" + KOMMENTAR_SPALTEN + "&order=erstellt.asc&limit=200").catch(() => null);
    if (cm && g === wsGen && dataPfad === pfad && $("ws-c-list")) $("ws-c-list").innerHTML = commentsHtml(otherComments(cm, dataOpen));
  } catch { err(wt("cFail")); }
  finally { btn.classList.remove("is-busy"); }
});

/* ---------- Anmeldung (js/friends-auth.js) ---------- */
/* Private Inhalte vollständig verwerfen: Namen, Daten- und Kommentaransicht,
   Dialogfelder und noch nicht gesendete Formulareingaben (geteilter Rechner, Kontowechsel) */
function clearPrivate() {
  PUB.clear(); ALL_LEAVES.forEach(c => { c.w = ""; c.wid = ""; });
  dataOpen = [];
  if (dataDlg.open) closeData(); else { dataPfad = null; dataSeq++; }
  if (takeDlg.open) closeTake(); else takeCat = null;
  $("ws-data-title").textContent = ""; $("ws-data-body").replaceChildren();
  $("ws-c-text").value = ""; $("ws-c-stelle").value = ""; $("ws-c-consent").checked = false;
  $("ws-c-me").textContent = ""; $("ws-c-err").textContent = ""; $("ws-c-ok").hidden = true;
  $("ws-take-me").textContent = ""; $("ws-take-consent").checked = false; $("ws-take-err").textContent = "";
  wsFiles = []; $("ws-note").value = ""; $("ws-names").value = ""; $("ws-consent").checked = false; $("ws-ok").hidden = true; formError("");
}
function applyAuth(s) {
  const before = WS_ME ? WS_ME.userId : null;
  WS_ME = s && s.state === "friend" ? { name: s.name, role: s.role, userId: s.userId } : null;
  const changed = before !== (WS_ME ? WS_ME.userId : null);   // An-/Abmelden oder anderes Konto
  document.documentElement.classList.toggle("fa-friend", !!WS_ME && WS_OPEN);
  if (changed) { wsGen++; clearPrivate(); }                     // laufende Antworten verwerfen
  renderAll();
  if (changed) loadLive();
}
const authBox = $("ws-auth");
if (authBox) authBox.hidden = !WS_OPEN;
if (FA && WS_OPEN) { FA.mount(authBox); FA.onChange(applyAuth); }

renderAll();
if (FA && WS_OPEN) FA.ready.then(s => { applyAuth(s); if (!WS_ME) loadLive(); });
else loadLive();
if (SB_ON) setInterval(() => { if (!document.hidden) loadLive(); }, 60000);
