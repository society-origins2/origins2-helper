/* Unbenannte Icons: Helfer tragen Namen ein, Absenden geht an den Discord der Gilde. */
(function () {
  const T = {
    de: {
      open: "Unbenannte Icons benennen", hint: "Im Wiki stehen Items oft nur als Bild. Kennst du ein Icon? Dann schreib den Namen dazu.",
      title: "Unbenannte Icons", close: "Schließen",
      intro: "Trag nur ein, was du sicher weißt – leere Felder bleiben einfach leer. Schreib den Namen so, wie er im Spiel steht (Tooltip: Maus über das Item).",
      all: "Auch schon benannte anzeigen", filled: "{a} ausgefüllt", ph: "Name im Spiel", where: "Fundort", img: "Bild", named: "Name",
      who: "Dein Name", consent: "Ich bin einverstanden, dass mein Name und meine Eingaben an den Discord der Gilde geschickt werden.",
      send: "Namen senden", bad: "Bitte gib deinen Namen (2–40 Zeichen) an und trag mindestens einen Icon-Namen ein oder markiere ein Icon als nicht benötigt.",
      noc: "Bitte stimme der Übermittlung an Discord zu.", wait: "Bitte warte noch {a} Sekunden.", fail: "Senden hat nicht geklappt – schick die Namen bitte direkt auf Discord an xZcRiTiCaLZz.",
      ok: "Gesendet – vielen Dank! Die Namen werden geprüft und dann eingetragen.", none: "Alle Icons sind benannt – danke!", cnt: "{a} offen", tr: "Schon vorhandene Item-Namen übersetzen →", skip: "Nicht benötigt", skipOn: "Als nicht benötigt markiert", skipTxt: "nicht benötigt (Teil einer Ingame-Textur o. Ä.)"
    },
    en: {
      open: "Name unnamed icons", hint: "In the wiki, items are often only shown as a picture. Know one? Write its name next to it.",
      title: "Unnamed icons", close: "Close",
      intro: "Only fill in what you are sure about – empty fields stay empty. Use the name as it appears in the game (tooltip: hover over the item).",
      all: "Also show named ones", filled: "{a} filled in", ph: "Name in game", where: "Found in", img: "Image", named: "Name",
      who: "Your name", consent: "I agree that my name and my entries are sent to the guild's Discord.",
      send: "Send names", bad: "Please enter your name (2–40 characters) and at least one icon name or mark an icon as not needed.",
      noc: "Please agree to the transfer to Discord.", wait: "Please wait {a} more seconds.", fail: "Sending failed – please send the names to xZcRiTiCaLZz on Discord.",
      ok: "Sent – thank you! The names will be checked and added.", none: "All icons are named – thanks!", cnt: "{a} open", tr: "Translate existing item names →", skip: "Not needed", skipOn: "Marked as not needed", skipTxt: "not needed (part of an in-game texture etc.)"
    }
  };
  const L = (typeof WL !== "undefined" && T[WL]) ? WL : "de";
  const t = (k, a) => String(T[L][k] ?? T.de[k] ?? k).split("{a}").join(a ?? "");
  const q = id => document.getElementById(id);
  const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEY_LAST = "o2h.iconLast", KEY_WHO = (typeof WS_WHO_KEY !== "undefined" ? WS_WHO_KEY : "o2h.wikiWho");
  let ICONS = [], COLS = 20;

  function label(p) {
    try { const c = BY_P.get(p); if (c) return pathLabels(c).join(" › "); } catch {}
    return p.replace(/\//g, " › ");
  }

  function setStatic() {
    q("wi-open-t").textContent = t("open"); if (q("wi-tr")) q("wi-tr").textContent = t("tr"); q("wi-hint").textContent = t("hint");
    q("wi-title").textContent = t("title"); q("wi-close").textContent = t("close");
    q("wi-intro").textContent = t("intro"); q("wi-all-t").textContent = t("all");
    q("wi-who-l").textContent = t("who"); q("wi-consent-t").textContent = t("consent"); q("wi-go").textContent = t("send");
  }
  const SKIP = new Set();
  function todo() { return ICONS.filter(i => !i.n && !i.x); }
  function render() {
    const showAll = q("wi-all").checked, list = showAll ? ICONS : todo();
    // eingegebene Werte merken
    const keep = {}; q("wi-grid").querySelectorAll("input[data-id]").forEach(i => { if (i.value.trim()) keep[i.dataset.id] = i.value; });
    q("wi-grid").innerHTML = list.length ? list.map(i => {
      const s = i.q && i.q[0];
      const src = s ? `${t("where")}: ${h(label(s.p))}, ${t("img")} ${s.b}` : "";
      const sk = SKIP.has(i.id);
      const body = i.n ? `<span class="wi-name">${h(i.n)}</span>` : `<input class="field-input text" data-id="${h(i.id)}" maxlength="60" autocomplete="off" placeholder="${h(t("ph"))}" value="${h(keep[i.id] || "")}"${sk ? " disabled" : ""}><button type="button" class="wi-skip${sk ? " is-on" : ""}" data-skip="${h(i.id)}" aria-pressed="${sk}">${h(sk ? "✓ " + t("skipOn") : t("skip"))}</button>`;
      return `<div class="wi-card${i.n ? " is-done" : ""}${sk ? " is-skip" : ""}"><span class="wi-ico" role="img" aria-label="${h(i.id)}" style="background-position:-${(i.i % COLS) * 64}px -${Math.floor(i.i / COLS) * 64}px"></span><small>${h(i.id)}<br>${src}</small>${body}</div>`;
    }).join("") : `<p class="ws-icons-hint">${t("none")}</p>`;
    count();
  }
  function count() {
    const n = [...q("wi-grid").querySelectorAll("input[data-id]")].filter(i => i.value.trim() && !i.disabled).length + SKIP.size;
    q("wi-filled").textContent = t("filled", n);
  }
  function openDlg() {
    setStatic(); render();
    try { q("wi-who").value = q("wi-who").value || localStorage.getItem(KEY_WHO) || ""; } catch {}
    q("wi-err").textContent = ""; q("wi-ok").hidden = true;
    const d = q("wi-dlg"); if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  function closeDlg() { const d = q("wi-dlg"); if (d.close) d.close(); else d.removeAttribute("open"); }

  q("wi-open").addEventListener("click", openDlg);
  q("wi-close").addEventListener("click", closeDlg);
  q("wi-all").addEventListener("change", render);
  q("wi-grid").addEventListener("input", count);
  q("wi-grid").addEventListener("click", e => {
    const b = e.target.closest("[data-skip]"); if (!b) return;
    const id = b.dataset.skip; if (SKIP.has(id)) SKIP.delete(id); else SKIP.add(id);
    render();
  });

  // Namen an den Discord schicken (auch von wiki-fragen.js benutzt). Die Zeilen liest icon-namen.ps1,
  // deshalb steht "nicht benoetigt" dort immer auf Deutsch.
  async function send(rows, who) {
    const hook = (typeof WS_WEBHOOK !== "undefined") ? WS_WEBHOOK : "";
    if (!hook) throw new Error("kein Webhook");
    const byId = Object.fromEntries(ICONS.map(i => [i.id, i]));
    const lines = rows.map(r => { const s = byId[r.id] && byId[r.id].q && byId[r.id].q[0]; return `\`${r.id}\` → ${r.skip ? "🚫 **" + T.de.skipTxt + "**" : "**" + r.name.replace(/[*_`~|>]/g, "") + "**"}${s ? ` (${s.p}, #${s.b})` : ""}`; });
    const chunks = []; let cur = "";
    lines.forEach(l => { if ((cur + "\n" + l).length > 3800) { chunks.push(cur); cur = l; } else cur = cur ? cur + "\n" + l : l; });
    if (cur) chunks.push(cur);
    for (let i = 0; i < Math.min(chunks.length, 5); i++) {
      const res = await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        username: "Origins2 Helper", allowed_mentions: { parse: [] },
        embeds: [{ title: "🖼️ Icon-Namen" + (chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : ""), color: 0xe0b852, description: chunks[i],
          fields: [{ name: "Von", value: who.slice(0, 100), inline: true }, { name: "Anzahl", value: String(rows.length), inline: true }], timestamp: new Date().toISOString() }] }) });
      if (!res.ok) throw new Error(res.status);
    }
    try { localStorage.setItem(KEY_LAST, String(Date.now())); localStorage.setItem(KEY_WHO, who); } catch {}
  }

  q("wi-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = x => { q("wi-err").textContent = x || ""; };
    err(""); q("wi-ok").hidden = true;
    if (q("wi-website").value.trim()) return;
    const who = q("wi-who").value.trim();
    const rows = [...q("wi-grid").querySelectorAll("input[data-id]")].filter(i => !SKIP.has(i.dataset.id)).map(i => ({ id: i.dataset.id, name: i.value.trim() })).filter(r => r.name)
      .concat([...SKIP].map(id => ({ id, skip: true })));
    if (who.length < 2 || who.length > 40 || !rows.length) return err(t("bad"));
    if (!q("wi-consent").checked) return err(t("noc"));
    const hook = (typeof WS_WEBHOOK !== "undefined") ? WS_WEBHOOK : "";
    if (!hook) return err(t("fail"));
    let last = 0; try { last = +localStorage.getItem(KEY_LAST) || 0; } catch {}
    const wait = Math.ceil((last + 30000 - Date.now()) / 1000);
    if (wait > 0) return err(t("wait", wait));
    const btn = q("wi-go"); btn.classList.add("is-busy");
    try {
      await send(rows, who);
      q("wi-grid").querySelectorAll("input[data-id]").forEach(i => { i.value = ""; }); SKIP.clear(); render();
       q("wi-ok").textContent = t("ok"); q("wi-ok").hidden = false; if (window.wsCelebrate) wsCelebrate(who, true);
    } catch { err(t("fail")); }
    finally { btn.classList.remove("is-busy"); }
  });

  const ready = fetch("icons.json?v=20261204-1").then(r => r.ok ? r.json() : null).then(d => {
    if (!d || !Array.isArray(d.icons)) { q("wi-open").hidden = true; return; }
    ICONS = d.icons; COLS = d.cols || 20; setStatic();
    const n = todo().length; q("wi-count").textContent = n ? "(" + t("cnt", n) + ")" : "";
  }).catch(() => { q("wi-open").hidden = true; });
  window.wsIconApi = { ready, send, failText: t("fail"), cols: () => COLS, unnamed: p => todo().filter(i => (i.q || []).some(x => x.p === p)) };
  setStatic();
})();
