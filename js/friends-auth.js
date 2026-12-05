/* =====================================================================
   Anmeldung für eingeladene Freunde (LEG-01, Phase 2)
   ---------------------------------------------------------------------
   Discord-Login über Supabase Auth (PKCE). Zugang hat nur, wer auf der
   serverseitigen Freundesliste steht: Das prüft die Datenbank
   (RPC freund_profil, Auth-Hook vor der Kontoanlage) – nicht diese Seite.
   Diese Datei steuert nur die Anzeige; jede Freigabe von Daten
   entscheidet der Server anhand des Tokens.

   Braucht: vendor/supabase-js-2.120.0/supabase.js und js/friends-config.js.
   Tokens werden nie ausgegeben, geloggt oder in die Adresse geschrieben.

   Zustände (FriendsAuth.state().state):
     closed     – Anmeldung abgeschaltet (FRIENDS_LOGIN_ENABLED = false)
     loading    – wird geprüft
     signed_out – nicht angemeldet
     denied     – Discord-Konto nicht freigeschaltet (Hook hat abgelehnt)
     no_access  – angemeldet, aber nicht (mehr) auf der Freundesliste
     friend     – angemeldeter Freund { name, role, userId }
     error      – Anmeldedienst gerade nicht erreichbar
   ===================================================================== */
(function () {
  const TEXT = {
    de: {
      closed: "Dieser Bereich ist nur für persönlich eingeladene Freunde und derzeit geschlossen.",
      loading: "Anmeldung wird geprüft …",
      signed_out: "Nur für persönlich eingeladene Freunde. Melde dich mit deinem Discord-Konto an.",
      login: "Mit Discord anmelden",
      denied: "Dieses Discord-Konto ist nicht freigeschaltet. Der Bereich ist nur für persönlich eingeladene Freunde.",
      no_access: "Dein Konto steht nicht (mehr) auf der Freundesliste. Du wurdest abgemeldet.",
      friend: "Angemeldet als",
      logout: "Abmelden",
      error: "Die Anmeldung ist gerade nicht erreichbar – bitte später noch einmal versuchen.",
      retry: "Erneut versuchen",
      privacy: "Datenschutz"
    },
    en: {
      closed: "This area is only for personally invited friends and is currently closed.",
      loading: "Checking sign-in …",
      signed_out: "Only for personally invited friends. Sign in with your Discord account.",
      login: "Sign in with Discord",
      denied: "This Discord account is not approved. This area is only for personally invited friends.",
      no_access: "Your account is not (or no longer) on the friends list. You have been signed out.",
      friend: "Signed in as",
      logout: "Sign out",
      error: "Sign-in is not reachable right now – please try again later.",
      retry: "Try again",
      privacy: "Privacy"
    }
  };
  const lang = () => (/^de/i.test(document.documentElement.lang || "") ? "de" : "en");
  const tx = k => TEXT[lang()][k] || TEXT.en[k] || k;

  const URL_OK = typeof FRIENDS_SUPABASE_URL === "string" && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(FRIENDS_SUPABASE_URL);
  const KEY_OK = typeof FRIENDS_SUPABASE_KEY === "string" && /^sb_publishable_[A-Za-z0-9_-]+$/.test(FRIENDS_SUPABASE_KEY);
  const ENABLED = typeof FRIENDS_LOGIN_ENABLED !== "undefined" && FRIENDS_LOGIN_ENABLED === true && URL_OK && KEY_OK
    && !!(window.supabase && typeof window.supabase.createClient === "function");

  let st = { state: ENABLED ? "loading" : "closed" };
  let token = "";
  let client = null;
  const subs = new Set(), mounts = new Set();

  function set(next) {
    st = next;
    if (next.state !== "friend") token = "";
    mounts.forEach(render);
    subs.forEach(fn => { try { fn(state()); } catch {} });
  }
  function state() { return { ...st }; }

  /* Fehler aus dem OAuth-Rücksprung (z. B. Hook hat abgelehnt) lesen und
     alle Auth-Parameter aus der Adresse entfernen (kein Code/Token in der History) */
  const AUTH_PARAMS = ["code", "error", "error_code", "error_description", "state", "access_token", "refresh_token", "provider_token", "expires_at", "expires_in", "token_type", "type"];
  function readReturnError() {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    return !!(q.get("error") || h.get("error") || q.get("error_description") || h.get("error_description"));
  }
  function cleanUrl() {
    const q = new URLSearchParams(location.search);
    let changed = false;
    AUTH_PARAMS.forEach(k => { if (q.has(k)) { q.delete(k); changed = true; } });
    let hash = location.hash;
    if (/(^#|&)(access_token|error|error_description)=/.test(hash)) { hash = ""; changed = true; }
    if (changed) {
      const s = q.toString();
      try { history.replaceState(history.state, "", location.pathname + (s ? "?" + s : "") + hash); } catch {}
    }
  }

  async function profile() {
    const { data, error, status } = await client.rpc("freund_profil");
    if (error) {
      const e = new Error("rpc"); e.status = status || 0; throw e;
    }
    return data && typeof data === "object" ? data : null;
  }

  /* Jede Auth-Änderung (Ereignis, Abmelden, neue Prüfung) erhöht die Generation.
     Eine Profilprüfung übernimmt ihr Ergebnis nur, wenn sie danach noch die neueste
     ist UND die aktuelle Sitzung noch zum selben Konto gehört (Abmelden oder
     Kontowechsel in einem anderen Tab während der Prüfung). */
  let gen = 0, ownSignOut = 0;
  async function localSignOut() {
    ownSignOut++;
    try { await client.auth.signOut({ scope: "local" }); } catch {} finally { ownSignOut--; }
  }
  async function currentUserId() {
    try { const { data } = await client.auth.getSession(); return (data && data.session && data.session.user && data.session.user.id) || ""; }
    catch { return ""; }
  }
  async function check(session, g = ++gen) {
    if (!session || !session.access_token || !session.user) { if (g === gen) set({ state: "signed_out" }); return; }
    const uid = session.user.id;
    let p;
    try { p = await profile(); }
    catch (e) {
      if (g !== gen) return;
      if (e.status === 401 || e.status === 403) { await localSignOut(); if (g === gen) set({ state: "signed_out" }); }
      else set({ state: "error" });
      return;
    }
    if (g !== gen) return;                                       // überholt (Abmelden, anderes Konto, neue Prüfung)
    if (await currentUserId() !== uid || g !== gen) {            // Sitzung inzwischen weg oder anderes Konto
      if (g === gen) recheck();
      return;
    }
    if (!p || typeof p.anzeigename !== "string") {
      await localSignOut();                                      // Sitzung ohne Zugang nicht behalten
      if (g === gen) set({ state: "no_access" });
      return;
    }
    const { data } = await client.auth.getSession().catch(() => ({ data: null }));
    if (g !== gen) return;
    token = (data && data.session && data.session.user && data.session.user.id === uid && data.session.access_token) || session.access_token;
    set({ state: "friend", name: p.anzeigename, role: p.rolle === "admin" ? "admin" : "freund", userId: uid });
  }
  /* Neu prüfen: sofort keine Freundesrechte mehr anzeigen, dann aktuelle Sitzung prüfen */
  function recheck() {
    const g = ++gen;
    set({ state: "loading" });
    return client.auth.getSession().then(r => check(r.data && r.data.session, g)).catch(() => { if (g === gen) set({ state: "error" }); });
  }

  let started = false;
  async function init() {
    if (!ENABLED) return state();
    const returnError = readReturnError();
    try {
      client = window.supabase.createClient(FRIENDS_SUPABASE_URL, FRIENDS_SUPABASE_KEY, {
        auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "o2h.auth" }
      });
      client.auth.onAuthStateChange((event, session) => {
        // hier nichts awaiten (supabase-js-Sperre); Prüfungen laufen danach
        if (ownSignOut) return;                                  // eigenes Abmelden in check(): Ergebnis setzt check()
        const uid = session && session.user ? session.user.id : "";
        if (event === "SIGNED_OUT" || (!session && event !== "INITIAL_SESSION")) {
          gen++;                                                 // laufende Prüfungen verwerfen
          if (st.state === "friend" || st.state === "loading") set({ state: "signed_out" });
          return;
        }
        if (event === "INITIAL_SESSION" || !uid) return;         // Start prüft init() selbst
        if (st.state === "friend" && uid !== st.userId) {        // anderes Konto (z. B. Anmeldung in anderem Tab)
          gen++; token = ""; set({ state: "loading" });
          setTimeout(recheck, 0);
          return;
        }
        if (st.state === "friend") {                             // gleiches Konto: nur Token nachführen
          if (session.access_token) token = session.access_token;
          if (event === "USER_UPDATED") setTimeout(recheck, 0);  // Kontodaten geändert: Zugang neu prüfen
          return;
        }
        if (event === "SIGNED_IN" && started && st.state !== "loading") setTimeout(recheck, 0);   // Anmeldung in anderem Tab
      });
      const { data, error } = await client.auth.getSession();
      cleanUrl();
      started = true;
      if (error || !data || !data.session) { set({ state: returnError ? "denied" : "signed_out" }); return state(); }
      await check(data.session);
    } catch {
      cleanUrl();
      set({ state: returnError ? "denied" : "error" });
    }
    return state();
  }

  async function signIn() {
    if (!client) return;
    const redirectTo = location.origin + location.pathname;
    try {
      const { error } = await client.auth.signInWithOAuth({ provider: "discord", options: { redirectTo } });
      if (error) set({ state: "error" });
    } catch { set({ state: "error" }); }
  }
  async function signOut() {
    if (!client) return;
    gen++; token = "";
    set({ state: "signed_out" });                                // sofort, nicht erst nach der Antwort
    await localSignOut();
  }
  /* Aktuelles Zugriffstoken (vorher ggf. erneuert). Leer, wenn kein Freund. */
  async function freshToken() {
    if (!client || st.state !== "friend") return "";
    const uid = st.userId, g = gen;
    try {
      const { data } = await client.auth.getSession();
      if (g !== gen || st.state !== "friend" || st.userId !== uid) return "";
      const s = data && data.session;
      if (!s || !s.access_token || !s.user) { gen++; set({ state: "signed_out" }); return ""; }
      if (s.user.id !== uid) { recheck(); return ""; }          // anderes Konto: nie mit dessen Token als uid senden
      token = s.access_token;
    } catch {}
    return st.state === "friend" && st.userId === uid ? token : "";
  }

  /* ---------- Anzeige: kleine Karte mit Status und Knöpfen ---------- */
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function render(box) {
    if (!box.isConnected) { mounts.delete(box); return; }
    box.replaceChildren();
    box.className = "fa-card panel fa-" + st.state;
    box.setAttribute("role", "status");
    const s = st.state;
    if (s === "friend") {
      const p = el("p", "fa-text");
      p.append(tx("friend") + " ", el("b", "fa-name", st.name));
      const out = el("button", "btn-ghost-sq fa-logout", tx("logout")); out.type = "button"; out.dataset.faLogout = "";
      out.addEventListener("click", signOut);
      box.append(p, out);
      return;
    }
    box.append(el("p", "fa-text", tx(s === "no_access" ? "no_access" : s)));
    if (s === "signed_out" || s === "denied" || s === "no_access") {
      const b = el("button", "btn-gold fa-login"); b.type = "button"; b.dataset.faLogin = "";
      b.append(el("span", null, tx("login")));
      b.addEventListener("click", signIn);
      box.append(b);
    } else if (s === "error") {
      const b = el("button", "btn-ghost-sq", tx("retry")); b.type = "button";
      b.addEventListener("click", () => { client ? recheck() : init(); });
      box.append(b);
    }
    if (s !== "closed" && s !== "loading") {
      const a = el("a", "ws-privacy fa-privacy", tx("privacy"));
      a.href = (box.dataset.privacy || "../datenschutz/index.html") + "#anmeldung";
      box.append(a);
    }
  }
  function mount(box) { if (!box) return; mounts.add(box); render(box); }
  function onChange(fn) { subs.add(fn); return () => subs.delete(fn); }
  function refresh() { mounts.forEach(render); }

  const ready = init();
  window.FriendsAuth = {
    enabled: ENABLED, ready, state, onChange, mount, refresh, signIn, signOut, freshToken,
    token: () => (st.state === "friend" ? token : ""),
    isFriend: () => st.state === "friend"
  };
})();
