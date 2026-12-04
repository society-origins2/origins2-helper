/* Look-Umschalter Klassisch / Skizze. Zustand: localStorage o2h.look = "classic" | "sketch" (Standard: classic).
   Wird im <head> geladen, damit beim Öffnen nichts kurz im falschen Look aufblitzt. Mini-Fenster bleiben klassisch. */
(function () {
  const KEY = "o2h.look", root = document.documentElement;
  if (/(^|[?&])mini=/.test(location.search)) return;
  const read = () => { try { return localStorage.getItem(KEY) === "sketch" ? "sketch" : "classic"; } catch { return "classic"; } };
  let look = read();
  const apply = () => {
    root.classList.toggle("skizze", look === "sketch");
    document.querySelectorAll("[data-look]").forEach(b => {
      b.classList.toggle("is-active", b.dataset.look === look);
      b.setAttribute("aria-pressed", String(b.dataset.look === look));
    });
  };
  apply();
  const changed = () => { apply(); dispatchEvent(new Event("resize")); };
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-look]").forEach(b => b.addEventListener("click", () => {
      look = b.dataset.look;
      try { localStorage.setItem(KEY, look); } catch {}
      changed();
    }));
    apply();
  });
  addEventListener("storage", e => { if (e.key === KEY) { look = read(); changed(); } });
})();
