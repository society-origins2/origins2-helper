/* Offene Fragen: jede Frage als eigene Karte – Bildausschnitt, eigene Antwort, Icons direkt benennen.
   Bildausschnitte stehen in fragen.json (Zuordnung ueber den genauen Fragetext). Antworten laufen ueber
   die vorhandene Kommentar-Funktion: "stelle" = ❓ + Fragetext, daran werden sie wiedererkannt. */
(function () {
  const T = {
    de: {
      hint: "Jede Frage kannst du einzeln beantworten. Name und Zustimmung gibst du nur einmal an.", lang: "",
      who: "Dein Name", consent: "Ich bin einverstanden, dass mein Name und meine Antworten hier öffentlich angezeigt und an den Discord der Gilde geschickt werden (siehe Datenschutz).",
      q: "Frage {a}", st0: "offen", st1: "1 Antwort", stn: "{a} Antworten", done: "✓ erledigt", answer: "✍ Antworten", cancel: "Schließen", ph: "Deine Antwort zu dieser Frage", send: "Antwort senden",
      zoom: "Bildausschnitt aus dem Wiki – antippen zum Vergrößern", alt: "Ausschnitt zur Frage {a}", close: "Schließen",
      bad: "Bitte oben deinen Namen angeben (2–40 Zeichen).", badText: "Bitte schreib eine Antwort (3–1000 Zeichen).", noc: "Bitte setz oben den Haken bei der Zustimmung.",
      ok: "Danke! Deine Antwort ist gespeichert.",
      icons: "🖼 Icons benennen ({a})", iconCard: "Unbenannte Icons aus diesem Paket", iconHint: "Trag nur ein, was du sicher weißt. Die Namen werden geprüft und später eingetragen.",
      iph: "Name im Spiel", img: "Bild {a}", skip: "Nicht benötigt", skipOn: "✓ Nicht benötigt", isend: "Namen senden", ibad: "Trag mindestens einen Namen ein oder markiere ein Icon als nicht benötigt.",
      iok: "Gesendet – vielen Dank!", sent: "gesendet: {a}"
    },
    en: {
      hint: "You can answer each question on its own. Enter your name and consent just once.", lang: "The questions themselves are written in German.",
      who: "Your name", consent: "I agree that my name and answers are shown publicly here and sent to the guild's Discord (see privacy page).",
      q: "Question {a}", st0: "open", st1: "1 answer", stn: "{a} answers", done: "✓ done", answer: "✍ Answer", cancel: "Close", ph: "Your answer to this question", send: "Send answer",
      zoom: "Crop from the wiki – tap to enlarge", alt: "Crop for question {a}", close: "Close",
      bad: "Please enter your name above (2–40 characters).", badText: "Please write an answer (3–1000 characters).", noc: "Please tick the consent box above.",
      ok: "Thanks! Your answer has been saved.",
      icons: "🖼 Name icons ({a})", iconCard: "Unnamed icons from this package", iconHint: "Only fill in what you are sure about. Names are checked and added later.",
      iph: "Name in game", img: "Image {a}", skip: "Not needed", skipOn: "✓ Not needed", isend: "Send names", ibad: "Enter at least one name or mark an icon as not needed.",
      iok: "Sent – thank you!", sent: "sent: {a}"
    }
  };
  const L = T[WL] ? WL : "de";
  const t = (k, a) => String(T[L][k] ?? "").split("{a}").join(a ?? "");
  const KEY_SENT = "o2h.iconSent";
  const info = fetch("fragen.json?v=20261204-1").then(r => r.ok ? r.json() : null).then(d => (d && d.fragen) || {}).catch(() => ({}));
  const keyOf = q => ("❓ " + q).slice(0, 200).trim();
  const readSent = () => { try { return JSON.parse(localStorage.getItem(KEY_SENT)) || {}; } catch { return {}; } };
  let box = null, pfad = null, questions = [];

  function answersHtml(q, comments) {
    return comments.filter(c => c.stelle === keyOf(q)).map(c => `<li class="${c.erledigt ? "is-done" : ""}"><b>${esc(c.name)}</b> <small>${esc(fmtDate(c.erstellt))}${c.erledigt ? " · " + t("done") : ""}</small><p>${esc(c.text)}</p></li>`).join("");
  }
  function statusHtml(q, comments) {
    const a = comments.filter(c => c.stelle === keyOf(q));
    if (a.length && a.every(c => c.erledigt)) return `<span class="wq-st is-done">${t("done")}</span>`;
    return a.length ? `<span class="wq-st is-has">${a.length === 1 ? t("st1") : t("stn", a.length)}</span>` : `<span class="wq-st">${t("st0")}</span>`;
  }
  function iconsHtml(list, uid) {
    if (!list.length) return "";
    const sent = readSent(), cols = window.wsIconApi.cols();
    const cards = list.map(i => {
      const b = [...new Set((i.q || []).filter(x => x.p === pfad).map(x => x.b))].join(", ");
      const mine = sent[i.id];
      return `<div class="wi-card${mine ? " is-done" : ""}"><span class="wi-ico" role="img" aria-label="${esc(i.id)}" style="background-position:-${(i.i % cols) * 64}px -${Math.floor(i.i / cols) * 64}px"></span>
        <small>${esc(i.id)}${b ? "<br>" + esc(t("img", b)) : ""}</small>${mine ? `<span class="wi-name">✓ ${esc(t("sent", mine))}</span>` :
        `<input class="field-input text" data-id="${esc(i.id)}" maxlength="60" autocomplete="off" aria-label="${esc(t("iph") + " " + i.id)}" placeholder="${esc(t("iph"))}">
         <button type="button" class="wi-skip" data-skip aria-pressed="false">${t("skip")}</button>`}</div>`;
    }).join("");
    return `<details class="wq-icons"${list.length <= 12 ? " open" : ""}><summary>${t("icons", list.length)}</summary><p class="ws-icons-hint">${t("iconHint")}</p>
      <div class="wi-grid">${cards}</div><button type="button" class="btn-gold" data-isend><span>${t("isend")}</span></button><p class="wq-msg" role="status"></p></details>`;
  }

  window.wsQuestions = {
    keys: list => new Set(list.map(keyOf)),
    async render(el, p, list, comments) {
      box = el; pfad = p; questions = list;
      const [all] = await Promise.all([info, window.wsIconApi ? window.wsIconApi.ready : null]);
      if (pfad !== p || !el.isConnected) return;
      const meta = all[p] || {};
      const icons = window.wsIconApi ? window.wsIconApi.unnamed(p) : [];
      const inQuestion = list.some(q => meta[q] && meta[q].icons);
      if (!list.length && !icons.length) { el.innerHTML = `<p class="wd-nil">${wt("dNone")}</p>`; return; }
      let who = ""; try { who = $("ws-who").value.trim() || localStorage.getItem(WS_WHO_KEY) || ""; } catch {}
      el.innerHTML = `<p class="wd-hint">${t("hint")} ${t("lang")}</p>
        <div class="wq-me"><label class="field"><span class="field-label">${t("who")}</span><input id="wq-who" class="field-input text" maxlength="40" autocomplete="off" value="${esc(who)}"></label>
          <label class="ws-consent"><input type="checkbox" id="wq-consent"><span>${t("consent")}</span></label>
          <a class="ws-privacy" href="../datenschutz/index.html">${wt("privacy")}</a></div>
        ${icons.length && !inQuestion ? `<section class="wq-card"><div class="wq-head"><b>${t("iconCard")}</b></div>${iconsHtml(icons)}</section>` : ""}
        ${list.map((q, n) => {
          const m = meta[q] || {};
          return `<section class="wq-card" data-q="${n}"><div class="wq-head"><b>${t("q", n + 1)}</b><span data-status>${statusHtml(q, comments)}</span></div>
            <p class="wq-text">${esc(q)}</p>
            ${m.img ? `<div class="wq-imgs">${m.img.map(i => `<button type="button" class="wq-img" data-zoom="fragen/${esc(i.src)}" title="${t("zoom")}"><img src="fragen/${esc(i.src)}" width="${+i.w}" height="${+i.h}" loading="lazy" alt="${t("alt", n + 1)}"></button>`).join("")}</div><small class="wq-cap">${t("zoom")}</small>` : ""}
            ${m.icons ? iconsHtml(icons) : ""}
            <ul class="wq-answers">${answersHtml(q, comments)}</ul>
            <button type="button" class="btn-ghost-sq wq-toggle" data-toggle aria-expanded="false">${t("answer")}</button>
            <div class="wq-form" hidden><textarea class="field-input text" rows="3" maxlength="1000" placeholder="${t("ph")}" aria-label="${t("ph")}"></textarea>
              <button type="button" class="btn-gold" data-send><span>${t("send")}</span></button></div>
            <p class="wq-msg" data-msg role="status"></p></section>`;
        }).join("")}`;
    }
  };

  function say(el, text, good) { el.textContent = text || ""; el.classList.toggle("is-ok", !!good); }
  function checkMe(msg) {
    const who = $("wq-who").value.trim();
    if (who.length < 2 || who.length > 40) { say(msg, t("bad")); $("wq-who").focus(); return null; }
    if (!$("wq-consent").checked) { say(msg, t("noc")); $("wq-consent").focus(); return null; }
    return who;
  }
  const waitFor = (key, sec) => { let last = 0; try { last = +localStorage.getItem(key) || 0; } catch {} return Math.ceil((last + sec * 1000 - Date.now()) / 1000); };

  async function sendAnswer(card, btn) {
    const n = +card.dataset.q, q = questions[n], p = pfad, title = dataTitle;
    const msg = card.querySelector("[data-msg]"), area = card.querySelector("textarea"), text = area.value.trim();
    say(msg, "");
    const who = checkMe(msg); if (!who) return;
    if (text.length < 3) return say(msg, t("badText"));
    const wait = waitFor(WS_LAST_KEY + "Answer", 5); if (wait > 0) return say(msg, wt("eWait", wait));
    btn.classList.add("is-busy");
    try {
      const res = await fetch(SB_URL + "/rest/v1/rpc/kommentar_senden", { method: "POST", headers: { ...sbHead(), "Content-Type": "application/json" },
        body: JSON.stringify({ p_pfad: p, p_art: "kommentar", p_stelle: keyOf(q), p_name: who, p_text: text }) });
      if (!res.ok) throw new Error(res.status);
      const r = await res.json();
      if (r === "limit") return say(msg, wt("cLimit"));
      if (r !== "ok") return say(msg, wt("cBad"));
      try { localStorage.setItem(WS_LAST_KEY + "Answer", String(Date.now())); localStorage.setItem(WS_WHO_KEY, who); } catch {}
      if (WS_WEBHOOK) {
        const cut = (x, m) => (x.length > m ? x.slice(0, m - 1) + "…" : x) || "–";
        fetch(WS_WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "Origins2 Helper", allowed_mentions: { parse: [] }, embeds: [{
          title: "❓ Antwort auf offene Frage", color: 0x6aa9ff,
          fields: [{ name: "Paket", value: cut(title, 300) }, { name: "Von", value: cut(who, 100), inline: true }, { name: "Pfad", value: "`" + p.slice(0, 200) + "`", inline: true },
            { name: "Frage", value: cut(q, 600) }, { name: "Antwort", value: cut(text, 1000) }], timestamp: new Date().toISOString() }] }) }).catch(() => {});
      }
      area.value = ""; card.querySelector(".wq-form").hidden = true; toggleLabel(card);
      say(msg, t("ok"), true);
      const cm = await sbGet("wiki_kommentare?pfad=eq." + encodeURIComponent(p) + "&select=*&order=erstellt.asc&limit=200").catch(() => null);
      if (cm && card.isConnected) { card.querySelector(".wq-answers").innerHTML = answersHtml(q, cm); card.querySelector("[data-status]").innerHTML = statusHtml(q, cm); }
    } catch { say(msg, wt("cFail")); }
    finally { btn.classList.remove("is-busy"); }
  }
  function toggleLabel(card) {
    const open = !card.querySelector(".wq-form").hidden, b = card.querySelector("[data-toggle]");
    b.textContent = open ? t("cancel") : t("answer"); b.setAttribute("aria-expanded", open);
  }
  async function sendIcons(wrap, btn) {
    const msg = wrap.querySelector(".wq-msg"); say(msg, "");
    const rows = [];
    wrap.querySelectorAll("input[data-id]").forEach(i => {
      if (i.disabled) rows.push({ id: i.dataset.id, skip: true });
      else if (i.value.trim()) rows.push({ id: i.dataset.id, name: i.value.trim() });
    });
    const who = checkMe(msg); if (!who) return;
    if (!rows.length) return say(msg, t("ibad"));
    const wait = waitFor("o2h.iconLast", 10); if (wait > 0) return say(msg, wt("eWait", wait));
    btn.classList.add("is-busy");
    try {
      await window.wsIconApi.send(rows, who);
      const sent = readSent();
      rows.forEach(r => {
        sent[r.id] = r.skip ? t("skip") : r.name;
        const card = wrap.querySelector(`input[data-id="${r.id}"]`).closest(".wi-card");
        card.querySelector("input").remove(); card.querySelector("[data-skip]").remove();
        card.classList.add("is-done"); card.classList.remove("is-skip");
        card.insertAdjacentHTML("beforeend", `<span class="wi-name">✓ ${esc(t("sent", sent[r.id]))}</span>`);
      });
      try { localStorage.setItem(KEY_SENT, JSON.stringify(sent)); } catch {}
      say(msg, t("iok"), true);
    } catch { say(msg, window.wsIconApi.failText); }
    finally { btn.classList.remove("is-busy"); }
  }
  function zoom(src, alt) {
    let d = $("wq-zoom");
    if (!d) {
      document.body.insertAdjacentHTML("beforeend", `<dialog id="wq-zoom" class="wq-zoom"><button type="button" class="btn-ghost-sq">${t("close")}</button><div><img alt=""></div></dialog>`);
      d = $("wq-zoom");
      d.addEventListener("click", e => { if (e.target.tagName !== "IMG") d.close(); });
    }
    const img = d.querySelector("img"); img.src = src; img.alt = alt;
    d.showModal();
  }
  $("ws-data-body").addEventListener("click", e => {
    const z = e.target.closest("[data-zoom]"); if (z) return zoom(z.dataset.zoom, z.querySelector("img").alt);
    const skip = e.target.closest("[data-skip]");
    if (skip) {
      const card = skip.closest(".wi-card"), on = !card.classList.contains("is-skip");
      card.classList.toggle("is-skip", on); card.querySelector("input").disabled = on;
      skip.classList.toggle("is-on", on); skip.setAttribute("aria-pressed", on); skip.textContent = on ? t("skipOn") : t("skip");
      return;
    }
    const is = e.target.closest("[data-isend]"); if (is) return sendIcons(is.closest(".wq-icons"), is);
    const tg = e.target.closest("[data-toggle]");
    if (tg) {
      const card = tg.closest(".wq-card"), f = card.querySelector(".wq-form");
      f.hidden = !f.hidden; toggleLabel(card); if (!f.hidden) f.querySelector("textarea").focus();
      return;
    }
    const sb = e.target.closest("[data-send]"); if (sb) sendAnswer(sb.closest(".wq-card"), sb);
  });
})();
