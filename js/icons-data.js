/* =====================================================================
   Item-Icons als Data-URLs – Nachlader (DEV-01b, Performance)
   ---------------------------------------------------------------------
   Die eigentlichen Daten (ca. 356 KB) stehen in js/icons-data-full.js und
   werden nur für den PNG-Download der Einkaufsliste gebraucht (Upp-Rechner,
   Skilltree). Sie werden erst beim ersten Klick auf „Bild herunterladen“
   geladen.

   Ablauf (Review QA #7):
   - Es gibt höchstens EIN Skript-Element. Läuft es noch, wenn ein Aufrufer
     aufgibt (Zeitlimit), wird es NICHT ersetzt – ein späterer Aufruf wartet
     erneut auf dasselbe Skript; kommt es verspätet an, wird es genutzt.
   - Erst nach einem echten Fehler (Netzfehler oder Skript ohne Daten) wird
     das Element entfernt und ein neuer Versuch erlaubt.
   - Das Datenskript registriert sich idempotent (self.ITEM_ICON_DATA = … || …).
   - Jeder Aufrufer bekommt true/false; abgelehnt wird nie. Bei false
     zeichnen die Aufrufer die normalen Bilddateien.

   Wer die Icon-Daten neu erzeugt: Ausgabe nach js/icons-data-full.js
   schreiben (NICHT in diese Datei), Kopf wie dort beibehalten und
   ITEM_ICON_DATA_FULL_VERSION unten hochzählen.
   ===================================================================== */
const ITEM_ICON_DATA_FULL_VERSION = "20261205-2";
const ITEM_ICON_DATA_SRC = (() => {
  const me = document.currentScript && document.currentScript.src;
  return me ? new URL("icons-data-full.js", me).href : "js/icons-data-full.js";
})();
const itemIconLoad = { state: "idle", el: null, waiters: [] };   // state: idle | loading | failed | done

function itemIconDataReady() {
  return typeof ITEM_ICON_DATA !== "undefined" && !!ITEM_ICON_DATA && typeof ITEM_ICON_DATA === "object";
}

function itemIconSettle(ok) {
  const w = itemIconLoad.waiters; itemIconLoad.waiters = [];
  w.forEach(fn => fn(ok));
}

function itemIconStart() {
  const s = document.createElement("script");
  itemIconLoad.state = "loading"; itemIconLoad.el = s;
  s.async = true;
  s.src = ITEM_ICON_DATA_SRC + "?v=" + ITEM_ICON_DATA_FULL_VERSION;
  s.onload = () => {
    if (itemIconDataReady()) { itemIconLoad.state = "done"; itemIconSettle(true); return; }
    itemIconFail();                                    // geladen, aber keine Daten → wie Fehler
  };
  s.onerror = itemIconFail;
  document.head.appendChild(s);
}
function itemIconFail() {
  if (itemIconLoad.el) itemIconLoad.el.remove();
  itemIconLoad.el = null; itemIconLoad.state = "failed";
  itemIconSettle(false);
}

/* Lädt die Icon-Daten einmalig. Gibt true zurück, wenn sie verfügbar sind. */
function loadItemIconData(timeoutMs = 8000) {
  if (itemIconDataReady()) { itemIconLoad.state = "done"; return Promise.resolve(true); }
  if (itemIconLoad.state !== "loading") itemIconStart();   // idle oder nach Fehler: (neu) laden
  return new Promise(resolve => {
    let done = false;
    const finish = ok => { if (done) return; done = true; clearTimeout(timer); resolve(ok); };
    const timer = setTimeout(() => {                          // nur dieser Aufrufer gibt auf; Skript lädt weiter
      itemIconLoad.waiters = itemIconLoad.waiters.filter(f => f !== finish);
      finish(itemIconDataReady());
    }, timeoutMs);
    itemIconLoad.waiters.push(finish);
  });
}

/* Data-URL eines Icons, falls geladen – sonst null.
   Funktioniert auch mit einer alten, noch gecachten icons-data.js, die die Daten direkt enthält. */
function itemIconDataUrl(id) {
  return (itemIconDataReady() && ITEM_ICON_DATA[id]) || null;
}
