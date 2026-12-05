/* =====================================================================
   Item-Icons als Data-URLs – Nachlader (DEV-01b, Performance)
   ---------------------------------------------------------------------
   Die eigentlichen Daten (ca. 356 KB) stehen in js/icons-data-full.js und
   werden nur für den PNG-Download der Einkaufsliste gebraucht (Upp-Rechner,
   Skilltree). Früher wurden sie bei jedem Seitenaufruf geladen; jetzt erst
   beim ersten Klick auf „Bild herunterladen“.

   Wer die Icon-Daten neu erzeugt: Ausgabe nach js/icons-data-full.js
   schreiben (NICHT in diese Datei) und FULL_VERSION unten hochzählen.
   ===================================================================== */
const ITEM_ICON_DATA_FULL_VERSION = "20261205-1";
const ITEM_ICON_DATA_SRC = (() => {
  const me = document.currentScript && document.currentScript.src;
  return me ? new URL("icons-data-full.js", me).href : "js/icons-data-full.js";
})();
let itemIconDataPromise = null;

/* Lädt die Icon-Daten einmalig nach. Wird nie abgelehnt: Schlägt das Laden fehl
   oder dauert es zu lange, zeichnen die Aufrufer die normalen Bilddateien. */
function loadItemIconData(timeoutMs = 8000) {
  if (typeof ITEM_ICON_DATA !== "undefined") return Promise.resolve(true);
  if (itemIconDataPromise) return itemIconDataPromise;
  itemIconDataPromise = new Promise(resolve => {
    const s = document.createElement("script");
    let done = false;
    const finish = ok => {
      if (done) return; done = true; clearTimeout(timer);
      if (!ok) itemIconDataPromise = null;           // späterer Versuch erlaubt
      resolve(ok && typeof ITEM_ICON_DATA !== "undefined");
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    s.src = ITEM_ICON_DATA_SRC + "?v=" + ITEM_ICON_DATA_FULL_VERSION;
    s.async = true;
    s.onload = () => finish(true);
    s.onerror = () => { s.remove(); finish(false); };
    document.head.appendChild(s);
  });
  return itemIconDataPromise;
}

/* Data-URL eines Icons, falls bereits geladen – sonst null */
function itemIconDataUrl(id) {
  return (typeof ITEM_ICON_DATA !== "undefined" && ITEM_ICON_DATA[id]) || null;
}
