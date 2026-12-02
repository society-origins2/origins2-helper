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
  const TRAUBE_IMGS = ["party/lvl1.webp?v=1", "party/lvl2.webp?v=1", "party/sh1.webp?v=1", "party/sh2.webp?v=1", "party/kr3.webp?v=1", "party/kr2.webp?v=1", "party/su1.webp?v=1", "party/su2.webp?v=1", "party/su4.webp?v=2", "party/ni1.webp?v=1", "party/ni2.webp?v=1", "party/kr4.webp?v=1"];
  const TRAUBE_MILE = ["party/lvl3t.webp?v=1", "party/sh3.webp?v=1", "party/kr1.webp?v=1", "party/su3.webp?v=1"];   // jede 5. Lieferung
  const ALT = { de: "Die Ninja-Kriegerin bedankt sich", en: "The ninja warrior says thank you" };
  const IMG = { 1: "party/lvl1.webp?v=1", 2: "party/lvl2.webp?v=1", 3: "party/lvl3.webp?v=1", "3t": "party/lvl3t.webp?v=1" };
  css.textContent += `
  .wp-card{position:fixed;right:1rem;bottom:1rem;z-index:80;width:min(19rem,78vw);transform:translateX(120%);transition:transform .5s cubic-bezier(.2,1.2,.4,1);cursor:pointer;border:2px solid var(--color-gold-300,#e6bd6c);border-radius:16px;overflow:hidden;background:#17130e;box-shadow:0 12px 40px rgb(0 0 0/.65),0 0 30px rgb(212 162 76/.35)}
  .wp-card.is-in{transform:translateX(0)}
  .wp-card img{display:block;width:100%;height:auto;max-height:85vh;object-fit:cover}
  .wp-card .wp-x{position:absolute;top:.35rem;right:.45rem;width:1.5rem;height:1.5rem;border-radius:50%;border:0;background:rgb(0 0 0/.55);color:#fff;font-size:1rem;line-height:1;cursor:pointer}
  @media (max-width:520px){.wp-card{right:50%;margin-right:-39vw}}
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
      const base = mile ? TRAUBE_MILE : TRAUBE_IMGS, pool = base.filter(x => x !== last), list = pool.length ? pool : base;
      const src = list[Math.floor(Math.random() * list.length)];
      try { localStorage.setItem(KEY + "Last", src); } catch {}
      document.querySelectorAll(".wp-card").forEach(e => e.remove());
      const card = document.createElement("div"); card.className = "wp-card"; card.setAttribute("role", "status");
      const img = new Image(); img.alt = ALT[L]; img.decoding = "async";
      img.onerror = () => { card.remove(); const pool = P[L]; textToast(mile ? pool.mile(n) : (isT ? pool.traube : pool.normal)[Math.floor(Math.random() * (isT ? pool.traube : pool.normal).length)]); };
      img.onload = () => {
        card.appendChild(img);
        const x = document.createElement("button"); x.type = "button"; x.className = "wp-x"; x.setAttribute("aria-label", L === "de" ? "Schließen" : "Close"); x.textContent = "×"; card.appendChild(x);
        document.body.appendChild(card);
        requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("is-in")));
        const close = () => { card.classList.remove("is-in"); setTimeout(() => card.remove(), 600); };
        card.addEventListener("click", close); setTimeout(close, 7500);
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
