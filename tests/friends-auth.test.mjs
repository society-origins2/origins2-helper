/* LEG-01 Phase 2 – Sitzungsrennen in js/friends-auth.js (Befund P1 ChatGPT 2, HQ #13, 2026-12-05)
   Deterministisch ohne Browser: echtes friends-auth.js in einer vm, supabase-js als steuerbare Attrappe.
   Nachgebildet wie supabase-js: signOut() meldet SIGNED_OUT noch während des Aufrufs,
   Ereignisse aus anderen Tabs kommen über onAuthStateChange. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "js/friends-auth.js"), "utf8");
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
const FRIENDS = { [A]: { anzeigename: "Anna", rolle: "freund" }, [B]: { anzeigename: "Bert", rolle: "admin" } };
const sess = (uid, n = 1) => ({ access_token: `tok-${uid.slice(0, 4)}-${n}`, user: { id: uid } });
const tick = () => new Promise(r => setTimeout(r, 5));

function setup({ stored = null, manual = false } = {}) {
  const sb = { session: stored, listeners: [], rpcCalls: [], pending: [], manual };
  sb.emit = (ev, s) => sb.listeners.forEach(fn => fn(ev, s));
  sb.signInOtherTab = s => { sb.session = s; sb.emit("SIGNED_IN", s); };
  sb.signOutOtherTab = () => { sb.session = null; sb.emit("SIGNED_OUT", null); };
  // Profil-RPC beantwortet mit dem Konto, dessen Token beim Aufruf gespeichert war
  sb.release = (i = 0) => { const p = sb.pending.splice(i, 1)[0]; p.resolve(); return tick(); };
  const client = {
    auth: {
      onAuthStateChange(fn) { sb.listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
      async getSession() { return { data: { session: sb.session }, error: null }; },
      async signOut() { sb.session = null; sb.emit("SIGNED_OUT", null); return { error: null }; },
      async signInWithOAuth() { return { error: null }; }
    },
    rpc(name) {
      const uid = sb.session && sb.session.user.id;
      sb.rpcCalls.push({ name, uid });
      const answer = () => uid ? { data: FRIENDS[uid] || null, error: null, status: 200 } : { data: null, error: { message: "jwt" }, status: 401 };
      if (!sb.manual) return Promise.resolve(answer());
      return new Promise(resolve => sb.pending.push({ uid, resolve: () => resolve(answer()) }));
    }
  };
  const ctx = {
    FRIENDS_LOGIN_ENABLED: true, FRIENDS_SUPABASE_URL: "https://abcdefgh.supabase.co", FRIENDS_SUPABASE_KEY: "sb_publishable_test",
    supabase: { createClient: () => client },
    document: { documentElement: { lang: "de" }, createElement: () => ({}) },
    location: { search: "", hash: "", pathname: "/wiki-sammeln/index.html", origin: "http://x" },
    history: { state: null, replaceState() {} },
    URLSearchParams, setTimeout, clearTimeout, Promise, console
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const FA = ctx.FriendsAuth;
  const seen = []; FA.onChange(s => seen.push(s));
  return { FA, sb, seen };
}
const friendStates = seen => seen.filter(s => s.state === "friend");

test("Abmelden in anderem Tab während der Profilprüfung → nicht Freund, kein Token", async () => {
  const { FA, sb, seen } = setup({ stored: sess(A), manual: true });
  await tick();
  assert.equal(sb.pending.length, 1, "Profilprüfung läuft");
  sb.signOutOtherTab();
  await sb.release();
  await FA.ready;
  assert.equal(FA.state().state, "signed_out");
  assert.equal(FA.token(), "");
  assert.equal(await FA.freshToken(), "");
  assert.deepEqual(friendStates(seen), [], "zwischendurch als Freund gemeldet");
});

test("Sitzung ohne Ereignis verschwunden (verpasstes SIGNED_OUT) → Ergebnis wird nicht übernommen", async () => {
  const { FA, sb, seen } = setup({ stored: sess(A), manual: true });
  await tick();
  sb.session = null;                      // z. B. Speicher in anderem Tab gelöscht, Ereignis kam nicht an
  await sb.release();
  await tick();
  assert.notEqual(FA.state().state, "friend");
  assert.equal(FA.token(), "");
  assert.deepEqual(friendStates(seen), []);
});

test("Kontowechsel während der Profilprüfung (A → B) → nie Freund A, danach Freund B", async () => {
  const { FA, sb, seen } = setup({ stored: sess(A), manual: true });
  await tick();
  sb.signInOtherTab(sess(B));             // Prüfung für A läuft noch
  await sb.release(0);                    // Antwort für A kommt spät
  await tick();
  assert.ok(!seen.some(s => s.state === "friend" && s.userId === A), "altes Konto A übernommen");
  while (sb.pending.length) await sb.release(0);
  await tick();
  assert.equal(FA.state().state, "friend");
  assert.equal(FA.state().userId, B);
  assert.equal(FA.state().name, "Bert");
  assert.equal(FA.token(), "tok-2222-1");
});

test("angemeldete Freundin A, in anderem Tab Konto B → erst gesperrt, dann B neu geprüft", async () => {
  const { FA, sb, seen } = setup({ stored: sess(A) });
  await FA.ready;
  assert.equal(FA.state().userId, A);
  const n = seen.length;
  sb.signInOtherTab(sess(B));
  assert.equal(FA.state().state, "loading", "Rechte von A bleiben während des Wechsels bestehen");
  assert.equal(FA.token(), "");
  await tick(); await tick();
  assert.equal(FA.state().state, "friend");
  assert.equal(FA.state().userId, B);
  assert.equal(FA.token(), "tok-2222-1");
  assert.ok(seen.slice(n).every(s => s.state !== "friend" || s.userId === B));
  assert.deepEqual(sb.rpcCalls.map(c => c.uid), [A, B], "B wurde nicht neu geprüft");
});

test("Kontowechsel auf ein Konto ohne Freigabe → kein Zugang, Sitzung entfernt", async () => {
  const { FA, sb } = setup({ stored: sess(A) });
  await FA.ready;
  sb.signInOtherTab(sess(C));
  await tick(); await tick();
  assert.equal(FA.state().state, "no_access");
  assert.equal(FA.token(), "");
  assert.equal(sb.session, null);
});

test("freshToken liefert nie das Token eines anderen Kontos", async () => {
  const { FA, sb } = setup({ stored: sess(A) });
  await FA.ready;
  sb.session = sess(B);                   // Speicher schon auf B, Ereignis noch nicht verarbeitet
  assert.equal(await FA.freshToken(), "");
  assert.notEqual(FA.state().userId, A);
  await tick(); await tick();
  assert.equal(FA.state().userId, B);
  assert.equal(await FA.freshToken(), "tok-2222-1");
});

test("SIGNED_OUT aus anderem Tab beendet den Freundes-Zustand", async () => {
  const { FA, sb } = setup({ stored: sess(A) });
  await FA.ready;
  assert.equal(FA.state().state, "friend");
  sb.signOutOtherTab();
  assert.equal(FA.state().state, "signed_out");
  assert.equal(FA.token(), "");
});

test("eigenes Abmelden ist sofort wirksam; späte Profilantwort ändert nichts", async () => {
  const { FA, sb, seen } = setup({ stored: sess(A), manual: true });
  await tick();
  FA.signOut();
  assert.equal(FA.state().state, "signed_out");
  await sb.release();
  await tick();
  assert.equal(FA.state().state, "signed_out");
  assert.deepEqual(friendStates(seen), []);
});

test("Token-Erneuerung (gleiches Konto) führt nur das Token nach", async () => {
  const { FA, sb } = setup({ stored: sess(A) });
  await FA.ready;
  sb.session = sess(A, 2);
  sb.emit("TOKEN_REFRESHED", sb.session);
  assert.equal(FA.state().state, "friend");
  assert.equal(FA.token(), "tok-1111-2");
  assert.equal(sb.rpcCalls.length, 1, "unnötig neu geprüft");
});

test("USER_UPDATED (gleiches Konto) prüft den Zugang neu – Entzug wird wirksam", async () => {
  const { FA, sb } = setup({ stored: sess(A) });
  await FA.ready;
  const saved = FRIENDS[A]; delete FRIENDS[A];
  try {
    sb.emit("USER_UPDATED", sb.session);
    await tick(); await tick();
    assert.equal(FA.state().state, "no_access");
  } finally { FRIENDS[A] = saved; }
});

test("nicht angemeldet, Anmeldung in anderem Tab → wird übernommen und geprüft", async () => {
  const { FA, sb } = setup();
  await FA.ready;
  assert.equal(FA.state().state, "signed_out");
  sb.signInOtherTab(sess(A));
  await tick(); await tick();
  assert.equal(FA.state().state, "friend");
  assert.equal(FA.state().userId, A);
});

test("kein Zugang: eigenes Abmelden überschreibt den Hinweis nicht", async () => {
  const { FA } = setup({ stored: sess(C) });
  await FA.ready;
  assert.equal(FA.state().state, "no_access");
});
