/* =====================================================================
   WEIHNACHTSMODUS  –  Schneefall (weich, in Tiefenebenen) + Lichterkette mit Anhängern + Baum unter dem Logo, per Schalter
   ---------------------------------------------------------------------
   Schalter oben in der Kopfleiste (Schieberegler). Zustand bleibt in
   localStorage o2h.xmas = "on" | "off". Ohne eigene Wahl ist er im
   Zeitraum 1.12.–27.12. automatisch an, sonst aus.
   Respektiert „Bewegung reduzieren“ (dann kein Schneefall) und läuft
   nicht im Mini-Fenster.
   ===================================================================== */

const XMAS_KEY = "o2h.xmas";
// Wurzel der Seite, damit die Bilder auch von Unterseiten (z. B. wiki-sammeln/) gefunden werden
const XMAS_BASE = (document.currentScript?.src || "").replace(/js\/season\.js.*$/, "");
const XMAS_WINDOW = [[12, 1], [12, 27]];   // 1. bis 27. Dez (beide inkl.)

function xmasInWindow(d = new Date()) {
  const key = (m, day) => m * 100 + day;
  const [[sm, sd], [em, ed]] = XMAS_WINDOW;
  const now = key(d.getMonth() + 1, d.getDate()), start = key(sm, sd), end = key(em, ed);
  return start <= end ? now >= start && now <= end : now >= start || now <= end;   // 2. Fall: Fenster über den Jahreswechsel
}
function xmasIsMini() {
  return /(^|[?&])mini=/.test(location.search) || /\bis-mini/.test(document.documentElement.className);
}
function xmasReduced() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let snow = null;   // { canvas, ctx, flakes, raf, w, h, wind, t }
let snowSprites = null;

/* Weiche Flocken als vorgerenderte Sprites: kein harter weißer Punkt, sondern Kern + Hof.
   Drei Tiefenebenen (fern = klein, langsam, blass · nah = groß, schneller, unscharf). */
function xmasSprite(r, blur) {
  const pad = Math.ceil(blur * 2 + 2), size = Math.ceil((r + pad) * 2);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), m = size / 2;
  const grad = g.createRadialGradient(m, m, 0, m, m, r + blur);
  grad.addColorStop(0, "rgba(236,243,255,1)");
  grad.addColorStop(Math.max(0.05, r / (r + blur) * 0.8), "rgba(226,236,255,.85)");
  grad.addColorStop(1, "rgba(220,232,255,0)");
  g.fillStyle = grad; g.beginPath(); g.arc(m, m, r + blur, 0, Math.PI * 2); g.fill();
  return c;
}
const SNOW_LAYERS = [
  { share: .55, r: [.9, 1.5], blur: .5, sp: [10, 20], o: [.30, .55] },   // fern
  { share: .33, r: [1.8, 2.8], blur: 1.2, sp: [22, 38], o: [.45, .75] }, // mittel
  { share: .12, r: [4, 6.5], blur: 3.2, sp: [48, 78], o: [.22, .42] }    // nah, weich
];
function xmasStartSnow() {
  if (snow || xmasReduced() || xmasIsMini()) return;
  const canvas = document.createElement("canvas");
  canvas.className = "xmas-snow";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  snow = { canvas, ctx, flakes: [], raf: 0, w: 0, h: 0, wind: 0, t: 0 };
  if (!snowSprites) snowSprites = SNOW_LAYERS.map(L => xmasSprite((L.r[0] + L.r[1]) / 2, L.blur));
  xmasResizeSnow();
  const n = Math.round(Math.min(110, Math.max(40, innerWidth / 14)));
  SNOW_LAYERS.forEach((L, li) => { for (let i = 0; i < Math.round(n * L.share); i++) snow.flakes.push(xmasFlake(true, li)); });
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(50, now - last); last = now;
    xmasDrawSnow(dt);
    snow.raf = requestAnimationFrame(tick);
  };
  snow.raf = requestAnimationFrame(tick);
  addEventListener("resize", xmasResizeSnow);
}
function xmasFlake(spread, li) {
  const L = SNOW_LAYERS[li], rnd = ([a, b]) => a + Math.random() * (b - a);
  const base = (L.r[0] + L.r[1]) / 2;
  return {
    li, x: Math.random() * (snow ? snow.w : innerWidth),
    y: spread ? Math.random() * (snow ? snow.h : innerHeight) : -12,
    k: rnd(L.r) / base,                         // Größenfaktor relativ zum Sprite
    sp: rnd(L.sp), sw: Math.random() * Math.PI * 2, sa: 6 + Math.random() * 12 + li * 6,
    o: rnd(L.o)
  };
}
function xmasResizeSnow() {
  if (!snow) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  snow.w = innerWidth; snow.h = innerHeight;
  snow.canvas.width = snow.w * dpr; snow.canvas.height = snow.h * dpr;
  snow.canvas.style.width = snow.w + "px"; snow.canvas.style.height = snow.h + "px";
  snow.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function xmasDrawSnow(dt) {
  const s = dt / 1000, { ctx, w, h } = snow;
  snow.t += s;
  snow.wind = Math.sin(snow.t * .23) * 14 + Math.sin(snow.t * .61 + 1.3) * 6;   // sanfte, wechselnde Böen
  ctx.clearRect(0, 0, w, h);
  for (const f of snow.flakes) {
    const par = 0.5 + f.li * 0.5;                                              // nähere Flocken reagieren stärker auf Wind
    f.y += f.sp * s;
    f.sw += s * (0.7 + f.li * 0.25);
    f.x += (snow.wind * par + Math.sin(f.sw) * f.sa) * s;
    if (f.y > h + 14) { Object.assign(f, xmasFlake(false, f.li)); }
    if (f.x < -14) f.x = w + 14; else if (f.x > w + 14) f.x = -14;
    const spr = snowSprites[f.li], d = spr.width * f.k;
    ctx.globalAlpha = f.o;
    ctx.drawImage(spr, f.x - d / 2, f.y - d / 2, d, d);
  }
  ctx.globalAlpha = 1;
}
function xmasStopSnow() {
  if (!snow) return;
  cancelAnimationFrame(snow.raf);
  removeEventListener("resize", xmasResizeSnow);
  snow.canvas.remove();
  snow = null;
}

/* Lichterkette unter der Kopfleiste: warmes Gold, durchhängend, ruhig flackernd – passt zur Pergament/Gold-Optik.
   Keine Clipart-Deko mehr. Wird bei Größenänderung neu berechnet. */
/* Anhänger der Lichterkette: Datei, Seitenverhältnis (Breite/Höhe), Höhe in px am PC */
const XMAS_PENDANTS = [["kugel-rot", .82, 46], ["schneeflocke", .88, 44], ["strumpf", .605, 52], ["zuckerstange", .86, 48]];

function xmasBuildLights() {
  if (document.querySelector(".xmas-lights") || xmasIsMini()) return;
  const el = document.createElement("div");
  el.className = "xmas-lights"; el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
  xmasLayoutLights();
  addEventListener("resize", xmasLayoutLights);
  const hero = document.querySelector(".hero");   // Kopfbereich ändert seine Höhe (Schrift, Karten) → Kette nachziehen
  if (hero && window.ResizeObserver) { xmasHeroWatch = new ResizeObserver(xmasLayoutLights); xmasHeroWatch.observe(hero); }
}
function xmasLayoutLights() {
  const el = document.querySelector(".xmas-lights"); if (!el) return;
  const bar = document.querySelector(".topbar, .ws-top");
  const top = bar ? Math.round(bar.getBoundingClientRect().bottom + scrollY) : 0;
  const w = innerWidth, seg = w < 700 ? 150 : 210, n = Math.max(2, Math.round(w / seg)), sw = w / n, sag = w < 700 ? 9 : 13;
  let d = `M0 1`, bulbs = "", k = 0;
  for (let i = 0; i < n; i++) {
    const x0 = i * sw, x1 = x0 + sw;
    d += ` Q${(x0 + x1) / 2} ${1 + sag * 2} ${x1} 1`;
    for (let j = 1; j <= (w < 700 ? 3 : 4); j++) {
      const t = j / ((w < 700 ? 3 : 4) + 1), x = x0 + sw * t, y = 1 + 2 * sag * 2 * t * (1 - t) / 1;   // y der Quadratkurve
      if (j === 2 && i % 2 === 0) {   // jede zweite Girlande: Anhänger, die Motive wechseln sich ab
        const [file, bw, bh] = XMAS_PENDANTS[(i / 2) % XMAS_PENDANTS.length];
        const ih = Math.round(bh * (w < 700 ? .68 : 1)), iw = Math.round(ih * bw);
        bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="xl-sway xl-s${(i / 2) % 3}"><line x1="0" y1="0" x2="0" y2="9" class="xl-wire"/><image href="${XMAS_BASE}assets/xmas/${file}.webp" x="${-iw / 2}" y="7" width="${iw}" height="${ih}" class="xl-img xl-${file}"/></g></g>`;
        continue;
      }
      bulbs += `<g class="xl xl${k++ % 5}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="9" class="xl-halo"/><circle r="2.6" class="xl-core"/></g>`;
    }
  }
  el.style.top = top + "px";
  el.innerHTML = `<svg width="${w}" height="${sag * 2 + 74}" viewBox="0 0 ${w} ${sag * 2 + 74}"><path d="${d}" class="xl-wire"/>${bulbs}</svg>`;
}
let xmasHeroWatch = null;
function xmasRemoveLights() { xmasHeroWatch?.disconnect(); document.querySelector(".xmas-lights")?.remove(); removeEventListener("resize", xmasLayoutLights); }

/* Baum mit Geschenken direkt unter dem Origins2-Logo; die Baumspitze überlappt das Logo etwas */
function xmasBuildScene() {
  const wrap = document.querySelector(".hero-logo-wrap");
  if (!wrap || document.querySelector(".xmas-scene") || xmasIsMini()) return;
  const el = document.createElement("div");
  el.className = "xmas-scene"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = ["geschenk xs-gift-l", "baum xs-tree", "geschenk xs-gift-r"].map(s => {
    const [file, cls] = s.split(" ");
    return `<img src="assets/xmas/${file}.webp" alt="" class="${cls}">`;
  }).join("");
  wrap.append(el);
}
function xmasRemoveScene() { document.querySelector(".xmas-scene")?.remove(); }

function xmasApply(on) {
  document.documentElement.classList.toggle("xmas", on);
  document.querySelectorAll("[data-xmas-toggle]").forEach(b => b.setAttribute("aria-checked", on ? "true" : "false"));
  if (on) { xmasStartSnow(); xmasBuildScene(); xmasBuildLights(); } else { xmasStopSnow(); xmasRemoveLights(); xmasRemoveScene(); }
}
function xmasState() {
  let saved = null;
  try { saved = localStorage.getItem(XMAS_KEY); } catch {}
  if (saved === "on") return true;
  if (saved === "off") return false;
  return xmasInWindow();   // keine eigene Wahl → Saison entscheidet
}
function xmasSet(on) {
  try { localStorage.setItem(XMAS_KEY, on ? "on" : "off"); } catch {}
  xmasApply(on);
}

function initSeason() {
  if (xmasIsMini()) return;   // kein Weihnachtskram im Mini-Fenster
  xmasApply(xmasState());
  document.querySelectorAll("[data-xmas-toggle]").forEach(b => {
    b.addEventListener("click", () => xmasSet(b.getAttribute("aria-checked") !== "true"));
    b.addEventListener("keydown", e => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); xmasSet(b.getAttribute("aria-checked") !== "true"); }
    });
  });
  // Schneefall anhalten, wenn der Tab im Hintergrund ist (spart Akku)
  document.addEventListener("visibilitychange", () => {
    if (!document.documentElement.classList.contains("xmas")) return;
    if (document.hidden) xmasStopSnow(); else xmasStartSnow();
  });
  // Anderer Tab hat den Schalter umgelegt
  addEventListener("storage", e => { if (e.key === XMAS_KEY) xmasApply(xmasState()); });
}
initSeason();
