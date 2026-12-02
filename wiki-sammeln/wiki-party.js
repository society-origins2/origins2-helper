/* Kleine Belohnung nach dem Absenden (Easter Egg): motivierender Spruch + Konfetti. */
(function () {
  const L = (typeof WL !== "undefined" && WL === "en") ? "en" : "de";
  const P = {
    de: {
      normal: [
        ["🔥", "Boom! Wieder ein Stück Wiki gerettet."],
        ["🫡", "Der Server liefert keine Daten – du schon. Respekt!"],
        ["⚔️", "Dein Beitrag ist ab sofort auf +9. Fast legendär!"],
        ["🍀", "Beim Sammeln hast du mehr Glück als beim Upp."],
        ["💪", "Moralbonus +5 %. Dauer: für immer."],
        ["💎", "Selbst der Metin-Stein zittert vor so viel Fleiß."],
        ["🙇", "Die Gilde Society verneigt sich."],
        ["🎒", "Kein Drop, aber die Daten sind sicher im Beutel."]
      ],
      traube: [
        ["🍇", "Traube liefert! Süß wie immer – und richtig stark."],
        ["🍷", "Eine Traube macht noch keinen Wein – aber du ein ganzes Wiki!"],
        ["🍇", "Frisch gepflückt, sauber geliefert. Die Ernte ist gut!"],
        ["✨", "Traube-Alarm: Motivation +100, Reifegrad: Premium."]
      ],
      mile: n => ["🏆", `Lieferung Nr. ${n}! Du bist offiziell Wiki-Held.`]
    },
    en: {
      normal: [
        ["🔥", "Boom! Another piece of the wiki saved."],
        ["🫡", "The server won't hand out data – you did. Respect!"],
        ["⚔️", "Your contribution just hit +9. Almost legendary!"],
        ["🍀", "You are luckier at collecting than at upgrading."],
        ["💪", "Morale bonus +5%. Duration: forever."],
        ["💎", "Even the Metin stone trembles at this much effort."],
        ["🙇", "The guild Society bows to you."],
        ["🎒", "No drop, but the data is safe in your bag."]
      ],
      traube: [
        ["🍇", "Traube delivers! Sweet as ever – and seriously strong."],
        ["🍷", "One grape doesn't make wine – but you make a whole wiki!"],
        ["🍇", "Freshly picked, neatly delivered. Great harvest!"],
        ["✨", "Grape alert: motivation +100, ripeness: premium."]
      ],
      mile: n => ["🏆", `Delivery #${n}! You are officially a wiki hero.`]
    }
  };
  const KEY = "o2h.partyCount";
  const css = document.createElement("style");
  css.textContent = `
  .wp-toast{position:fixed;left:50%;bottom:1.2rem;z-index:80;transform:translate(-50%,140%);display:flex;gap:.8rem;align-items:center;max-width:min(26rem,calc(100vw - 1.5rem));padding:.85rem 1.1rem;border:1px solid var(--line-strong,#4a3d2a);border-radius:14px;background:linear-gradient(180deg,#2a231a,#17130e);color:var(--color-parch-100,#f1e9da);box-shadow:0 10px 36px rgb(0 0 0/.6),0 0 26px rgb(212 162 76/.25);cursor:pointer;transition:transform .45s cubic-bezier(.2,1.3,.4,1)}
  .wp-toast.is-in{transform:translate(-50%,0)}
  .wp-ico{font-size:2rem;line-height:1}
  .wp-txt{font-size:.92rem;line-height:1.35}
  .wp-bit{position:fixed;top:-2rem;z-index:79;pointer-events:none;font-size:1.4rem;animation:wp-fall linear forwards}
  @keyframes wp-fall{to{transform:translateY(112vh) rotate(540deg);opacity:.9}}
  @media (prefers-reduced-motion:reduce){.wp-toast{transition:none}}`;
  document.head.appendChild(css);

  // Weitere Bilder: Datei in den Ordner party/ legen und hier in die Liste eintragen.
  const TRAUBE_IMGS = ["party/lvl1.webp?v=3", "party/lvl2.webp?v=3", "party/sh1.webp?v=3", "party/sh2.webp?v=3", "party/kr3.webp?v=3", "party/kr2.webp?v=3", "party/su1.webp?v=3", "party/su2.webp?v=3", "party/su4.webp?v=3", "party/ni1.webp?v=3", "party/ni2.webp?v=3", "party/kr4.webp?v=3"];
  const TRAUBE_MILE = ["party/lvl3t.webp?v=3", "party/sh3.webp?v=3", "party/kr1.webp?v=3", "party/su3.webp?v=3"];   // jede 5. Lieferung
  const ALT = { de: "Die Ninja-Kriegerin bedankt sich", en: "The ninja warrior says thank you" };
  const IMG = { 1: "party/lvl1.webp?v=1", 2: "party/lvl2.webp?v=1", 3: "party/lvl3.webp?v=1", "3t": "party/lvl3t.webp?v=1" };
  css.textContent += `
  .wp-card{position:fixed;left:50%;top:50%;z-index:80;width:min(27rem,92vw);transform:translate(-50%,-44%) scale(.8);opacity:0;transition:transform .5s cubic-bezier(.2,1.2,.4,1),opacity .35s ease;cursor:pointer;border:2px solid var(--color-gold-300,#e6bd6c);border-radius:18px;overflow:hidden;background:#17130e;box-shadow:0 16px 54px rgb(0 0 0/.7),0 0 44px rgb(212 162 76/.45)}
  .wp-card.is-in{transform:translate(-50%,-50%) scale(1);opacity:1}
  .wp-card img{display:block;width:100%;height:auto;max-height:calc(92vh - 3.2rem);object-fit:cover}
  .wp-card .wp-x{position:absolute;top:.4rem;right:.5rem;width:1.75rem;height:1.75rem;border-radius:50%;border:0;background:rgb(0 0 0/.6);color:#fff;font-size:1.1rem;line-height:1;cursor:pointer}
  .wp-card .wp-bar{display:flex;justify-content:center;padding:.55rem .75rem;background:linear-gradient(#17130e,#241b0f);border-top:1px solid rgb(230 189 108/.35)}
  .wp-card .wp-dl{display:inline-flex;align-items:center;gap:.45rem;padding:.45rem 1rem;border-radius:999px;border:1px solid var(--color-gold-300,#e6bd6c);background:rgb(230 189 108/.14);color:var(--color-gold-300,#e6bd6c);font-weight:600;font-size:.85rem;cursor:pointer}
  .wp-card .wp-dl:hover{background:rgb(230 189 108/.28)}
  @media (prefers-reduced-motion:reduce){.wp-card{transition:none}}`;

  function confetti(isT, small) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bits = isT ? ["🍇", "🍇", "✨", "🪙"] : ["🪙", "✨", "🪙", "⭐"], cnt = small ? 14 : 30;
    for (let i = 0; i < cnt; i++) {
      const b = document.createElement("span"); b.className = "wp-bit"; b.textContent = bits[i % bits.length];
      b.style.left = (Math.random() * 96) + "vw"; b.style.animationDuration = (2.2 + Math.random() * 1.8) + "s"; b.style.animationDelay = (Math.random() * .9) + "s";
      document.body.appendChild(b); setTimeout(() => b.remove(), 5200);
    }
  }
  function textToast(pick) {
    document.querySelectorAll(".wp-toast").forEach(e => e.remove());
    const t = document.createElement("div"); t.className = "wp-toast"; t.setAttribute("role", "status");
    t.innerHTML = `<span class="wp-ico"></span><span class="wp-txt"></span>`;
    t.firstChild.textContent = pick[0]; t.lastChild.textContent = pick[1];
    document.body.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("is-in")));
    const close = () => { t.classList.remove("is-in"); setTimeout(() => t.remove(), 600); };
    t.addEventListener("click", close); setTimeout(close, 6000);
  }

  window.wsCelebrate = function (who, small, test) {
    try {
      if (!/traube/i.test(who || "")) return;   // Easter Egg gilt erstmal nur fuer xTraube
      let n = 0; if (!test) { try { n = (+localStorage.getItem(KEY) || 0) + 1; localStorage.setItem(KEY, String(n)); } catch {} }
      const isT = /traube/i.test(who || ""), mile = test === "mile" || (n > 0 && n % 5 === 0);
      // Bilder fuer xTraube: Meilenstein = lvl3t, sonst zufaellig aus der Liste (nie zweimal dasselbe hintereinander)
      let last = ""; try { last = localStorage.getItem(KEY + "Last") || ""; } catch {}
      const base = mile ? TRAUBE_MILE : TRAUBE_IMGS, bk = KEY + (mile ? "BagM" : "BagN");
      // Faire Reihenfolge: erst werden alle Bilder einmal gezeigt (gemischt), dann wird neu gemischt
      let bag = []; try { bag = JSON.parse(localStorage.getItem(bk) || "[]").filter(x => base.includes(x)); } catch {}
      if (!bag.length) {
        bag = base.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        if (bag.length > 1 && bag[bag.length - 1] === last) { const t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t; }
      }
      const src = bag.pop();
      try { localStorage.setItem(bk, JSON.stringify(bag)); } catch {}
      try { localStorage.setItem(KEY + "Last", src); } catch {}
      document.querySelectorAll(".wp-card").forEach(e => e.remove());
      const card = document.createElement("div"); card.className = "wp-card"; card.setAttribute("role", "status");
      const img = new Image(); img.alt = ALT[L]; img.decoding = "async";
      img.onerror = () => { card.remove(); const pool = P[L]; textToast(mile ? pool.mile(n) : (isT ? pool.traube : pool.normal)[Math.floor(Math.random() * (isT ? pool.traube : pool.normal).length)]); };
      img.onload = () => {
        const ratio = img.naturalWidth / img.naturalHeight;   // Querformat groesser, Hochformat durch die Bildschirmhoehe begrenzt
        card.style.width = ratio > 1.2 ? "min(44rem,94vw)" : `min(32rem,92vw,calc((92vh - 3.4rem) * ${ratio.toFixed(3)}))`;
        card.appendChild(img);
        const x = document.createElement("button"); x.type = "button"; x.className = "wp-x"; x.setAttribute("aria-label", L === "de" ? "Schließen" : "Close"); x.textContent = "×"; card.appendChild(x);
        const bar = document.createElement("div"); bar.className = "wp-bar";
        const dl = document.createElement("button"); dl.type = "button"; dl.className = "wp-dl"; dl.textContent = L === "de" ? "⬇ Bild speichern" : "⬇ Save image"; bar.appendChild(dl); card.appendChild(bar);
        document.body.appendChild(card);
        requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("is-in")));
        let timer = 0, hover = false;
        const close = () => { clearTimeout(timer); card.classList.remove("is-in"); setTimeout(() => card.remove(), 600); };
        const arm = () => { clearTimeout(timer); timer = setTimeout(() => { if (hover) arm(); else close(); }, 15000); };
        card.addEventListener("mouseenter", () => { hover = true; }); card.addEventListener("mouseleave", () => { hover = false; arm(); });
        card.addEventListener("click", close); arm();
        dl.addEventListener("click", ev => {
          ev.stopPropagation(); clearTimeout(timer);
          const name = "xTraube-Belohnung-" + (src.match(/party\/([a-z0-9]+)\./i) || [, "bild"])[1] + ".png";
          const save = url => { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
          try {
            const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d").drawImage(img, 0, 0);
            c.toBlob(b => { if (b) { const u = URL.createObjectURL(b); save(u); setTimeout(() => URL.revokeObjectURL(u), 4000); } else save(src); }, "image/png");
          } catch { save(src); }
          dl.textContent = L === "de" ? "✓ Gespeichert" : "✓ Saved"; arm();
        });
        confetti(isT, small);
      };
      img.src = src;
    } catch {}
  };
  // Zum Ansehen: ...wiki-sammeln/?party=1 (normale Belohnung) oder ?party=5 (Meilenstein, jede 5. Lieferung)
  try {
    const q = new URLSearchParams(location.search).get("party");
    if (q) setTimeout(() => window.wsCelebrate("xTraube", false, q === "5" ? "mile" : "normal"), 900);
  } catch {}
})();
