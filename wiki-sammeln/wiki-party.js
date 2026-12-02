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

  window.wsCelebrate = function (who, small) {
    try {
      let n = 0; try { n = (+localStorage.getItem(KEY) || 0) + 1; localStorage.setItem(KEY, String(n)); } catch {}
      const pool = P[L], isT = /traube/i.test(who || "");
      let pick;
      if (n > 0 && n % 5 === 0) pick = pool.mile(n);
      else { const a = isT ? pool.traube : pool.normal; pick = a[Math.floor(Math.random() * a.length)]; }
      document.querySelectorAll(".wp-toast").forEach(e => e.remove());
      const t = document.createElement("div"); t.className = "wp-toast"; t.setAttribute("role", "status");
      t.innerHTML = `<span class="wp-ico"></span><span class="wp-txt"></span>`;
      t.firstChild.textContent = pick[0]; t.lastChild.textContent = pick[1];
      document.body.appendChild(t);
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("is-in")));
      const close = () => { t.classList.remove("is-in"); setTimeout(() => t.remove(), 600); };
      t.addEventListener("click", close); setTimeout(close, 6000);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const bits = isT ? ["🍇", "🍇", "✨", "🪙"] : ["🪙", "✨", "🪙", "⭐"], cnt = small ? 14 : 30;
        for (let i = 0; i < cnt; i++) {
          const b = document.createElement("span"); b.className = "wp-bit"; b.textContent = bits[i % bits.length];
          b.style.left = (Math.random() * 96) + "vw"; b.style.animationDuration = (2.2 + Math.random() * 1.8) + "s"; b.style.animationDelay = (Math.random() * .9) + "s";
          document.body.appendChild(b); setTimeout(() => b.remove(), 5200);
        }
      }
    } catch {}
  };
})();
