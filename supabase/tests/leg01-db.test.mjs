/* LEG-01 Phase 2: Datenbank-Tests gegen einen LOKALEN Supabase-Stack (nie Produktion)
   ---------------------------------------------------------------------
   Voraussetzung: `supabase start` (lokal) mit Hook in supabase/config.toml:
     [auth.hook.before_user_created]
     enabled = true
     uri = "pg-functions://postgres/freunde/vor_kontoanlage"
   Umgebungsvariablen (Werte aus `supabase status`):
     SB_LOCAL_DB, SB_LOCAL_API, SB_LOCAL_PUBLISHABLE_KEY, SB_LOCAL_JWT_SECRET
   Ohne diese Variablen werden die Tests übersprungen.
   Schutz: SB_LOCAL_DB und SB_LOCAL_API müssen auf 127.0.0.1/localhost zeigen.

   Ausführen: npm run test:db */
import test, { before, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const { SB_LOCAL_DB: DB, SB_LOCAL_API: API, SB_LOCAL_PUBLISHABLE_KEY: KEY, SB_LOCAL_JWT_SECRET: SECRET } = process.env;
const local = u => /^(postgres(ql)?:\/\/[^@]*@|https?:\/\/)(127\.0\.0\.1|localhost)[:/]/.test(u || "");
const SKIP = !(DB && API && KEY && SECRET) ? "lokaler Supabase-Stack nicht konfiguriert"
  : !(local(DB) && local(API)) ? "SB_LOCAL_DB/SB_LOCAL_API zeigen nicht auf localhost – abgebrochen" : false;

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(HERE, "../migrations/20261205120000_leg01_freunde_zugang.sql");
const ROLLBACK = join(HERE, "../rollback/20261205120000_leg01_freunde_zugang_rollback.sql");
const REPLICA = join(HERE, "nachbildung_produktion.sql");

const psql = (args, input) => execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-qAt", ...args], { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
const sql = q => psql(["-c", q]).trim();
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims) {
  const now = Math.floor(Date.now() / 1000);
  const body = { aud: "authenticated", role: "authenticated", iat: now, exp: now + 600, is_anonymous: false, ...claims };
  const head = b64({ alg: "HS256", typ: "JWT" }) + "." + b64(body);
  return head + "." + createHmac("sha256", SECRET).update(head).digest("base64url");
}
async function rest(path, { token, body, method } = {}) {
  const headers = { apikey: KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(API + "/rest/v1/" + path, { method: method || (body ? "POST" : "GET"), headers, body: body && JSON.stringify(body) });
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, data };
}
const rpc = (fn, token, body = {}) => rest("rpc/" + fn, { token, body });

/* Testkonten (direkt in auth.users/auth.identities, wie sie Supabase Auth nach Discord-Login anlegt) */
const U = {
  anna:  { id: randomUUID(), discord: "111111111111111111", name: "Anna" },
  ben:   { id: randomUUID(), discord: "222222222222222222", name: "Ben" },
  chef:  { id: randomUUID(), discord: "333333333333333333", name: "Chef" },
  fremd: { id: randomUUID(), discord: "444444444444444444", name: "Fremd" },   // Discord-Konto, aber nicht eingeladen
  mail:  { id: randomUUID(), discord: null, name: "Mail" }                       // E-Mail-Konto mit gefälschter Discord-ID in user_metadata
};
const tok = {};

function resetDb({ withE1 = false } = {}) {
  psql([], `
    drop schema if exists freunde cascade;
    drop schema if exists leg01_backup cascade;
    drop view if exists public.wiki_fortschritt;
    drop table if exists public.wiki_kommentare, public.wiki_pakete, public.wiki_seiten cascade;
    do $$ declare f regprocedure; begin
      for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace
               and proname in ('claim_paket','release_paket','kommentar_senden','freund_profil','ist_freund') loop
        execute format('drop function %s', f); end loop; end $$;
    delete from auth.users where email like '%@leg01.test';
  `);
  psql(["-f", REPLICA]);
  if (withE1) psql([], `revoke all on table public.wiki_kommentare, public.wiki_pakete, public.wiki_seiten from public, anon, authenticated;`);
  // mehr Seiten und Pakete für die Tests
  psql([], `insert into public.wiki_seiten(pfad) select 'p/' || g from generate_series(1, 40) g;
            insert into public.wiki_pakete(pfad, status) select 'p/' || g, 'offen' from generate_series(1, 40) g;`);
}
function createUsers() {
  for (const [k, u] of Object.entries(U)) {
    const provider = u.discord ? "discord" : "email";
    const meta = u.discord ? { provider_id: u.discord, sub: u.discord, full_name: u.name } : { provider_id: U.anna.discord, sub: U.anna.discord };
    psql([], `insert into auth.users (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
              values ('${u.id}', 'authenticated', 'authenticated', '${k}@leg01.test',
                      '${JSON.stringify({ provider, providers: [provider] })}', '${JSON.stringify(meta)}', now(), now());
              insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)
              values (gen_random_uuid(), '${u.id}', '${provider}', '${u.discord || u.id}', '${JSON.stringify({ sub: u.discord || u.id })}', now(), now());`);
    tok[k] = jwt({ sub: u.id, email: `${k}@leg01.test` });
  }
  psql([], `insert into freunde.zugang (discord_id, anzeigename, rolle) values
            ('${U.anna.discord}', 'Anna', 'freund'), ('${U.ben.discord}', 'Ben', 'freund'), ('${U.chef.discord}', 'Chef', 'admin');`);
}

describe("LEG-01 Phase 2: Datenbank (lokal)", { skip: SKIP }, () => {
  before(() => {
    resetDb({ withE1: true });
    const out = execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-qAt", "-f", MIGRATION], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    createUsers();
    sql("notify pgrst, 'reload schema'");
    return new Promise(r => setTimeout(r, 1200)).then(() => out);
  });

  test("anon: keine Tabelle, keine RPC; öffentlicher Fortschritt ohne Namen", async () => {
    for (const t of ["wiki_pakete", "wiki_kommentare", "wiki_seiten"]) {
      const r = await rest(t + "?select=*");
      assert.ok([401, 403].includes(r.status), t + " " + r.status);
    }
    for (const f of ["claim_paket", "release_paket", "kommentar_senden", "freund_profil", "ist_freund"]) {
      const r = await rpc(f, null, f === "kommentar_senden" ? { p_pfad: "a/b", p_art: "kommentar", p_stelle: "", p_text: "hallo" } : f.endsWith("paket") ? { p_pfad: "p/1" } : {});
      assert.ok([401, 403].includes(r.status), f + " " + r.status);
    }
    const v = await rest("wiki_fortschritt?select=*&order=pfad");
    assert.equal(v.status, 200);
    assert.ok(v.data.length >= 40);
    assert.deepEqual(Object.keys(v.data[0]).sort(), ["geprueft", "ist_paket", "pfad", "status"]);
    assert.ok(!JSON.stringify(v.data).includes("Testname"), "Name in öffentlicher View");
    const bad = await rest("wiki_fortschritt?select=bearbeiter");
    assert.equal(bad.status, 400);
    const ab = v.data.find(r => r.pfad === "a/b");
    assert.equal(ab.status, "arbeit"); assert.equal(ab.geprueft, true);
  });

  test("Freundesliste und Hook sind über die API nicht erreichbar", async () => {
    const r1 = await fetch(API + "/rest/v1/zugang?select=*", { headers: { apikey: KEY, "Accept-Profile": "freunde", Authorization: "Bearer " + tok.chef } });
    assert.notEqual(r1.status, 200);
    const r2 = await rpc("vor_kontoanlage", tok.chef, { event: {} });
    assert.notEqual(r2.status, 200);
  });

  test("Angemeldet, aber nicht eingeladen: sieht nichts, darf nichts", async () => {
    for (const who of ["fremd", "mail"]) {
      const r = await rest("wiki_kommentare?select=*", { token: tok[who] });
      assert.equal(r.status, 200); assert.deepEqual(r.data, [], who + " sieht Kommentare");
      const p = await rest("wiki_pakete?select=*", { token: tok[who] });
      assert.deepEqual(p.data, []);
      const prof = await rpc("freund_profil", tok[who]);
      assert.equal(prof.status, 200); assert.equal(prof.data, null);
      const c = await rpc("claim_paket", tok[who], { p_pfad: "p/1" });
      assert.equal(c.status, 403, who + " claim " + c.status);
      const k = await rpc("kommentar_senden", tok[who], { p_pfad: "p/1", p_art: "kommentar", p_stelle: "", p_text: "hallo" });
      assert.equal(k.status, 403);
    }
  });

  test("E-Mail-Konto mit gefälschter Discord-ID in user_metadata bekommt keinen Zugang", async () => {
    const prof = await rpc("freund_profil", tok.mail);
    assert.equal(prof.data, null);
  });

  test("Anonyme Sitzung (is_anonymous) eines Freundes zählt nicht", async () => {
    const t = jwt({ sub: U.anna.id, is_anonymous: true });
    assert.equal((await rpc("freund_profil", t)).data, null);
  });

  test("Freund: liest Daten, Profil kommt aus der Liste", async () => {
    const prof = await rpc("freund_profil", tok.anna);
    assert.deepEqual(prof.data, { anzeigename: "Anna", rolle: "freund" });
    const k = await rest("wiki_kommentare?select=name,text", { token: tok.anna });
    assert.equal(k.status, 200); assert.equal(k.data[0].name, "Testname");
    const s = await rest("wiki_seiten?select=pfad", { token: tok.anna });
    assert.ok(s.data.length >= 40);
  });

  test("Alte Signaturen sind weg: p_name wird nicht mehr angenommen", async () => {
    const r = await rpc("claim_paket", tok.anna, { p_pfad: "p/2", p_name: "Fremder Name" });
    assert.equal(r.status, 404);
    const old = sql(`select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'claim_paket'`);
    assert.equal(old, "1");
  });

  test("Übernehmen: Name aus dem Konto; vergeben; Freigeben nur eigenes, Admin alles", async () => {
    assert.equal((await rpc("claim_paket", tok.anna, { p_pfad: "p/3" })).data, "ok");
    assert.equal(sql(`select bearbeiter || '|' || (bearbeiter_id = '${U.anna.id}') from public.wiki_pakete where pfad = 'p/3'`), "Anna|true");
    assert.equal((await rpc("claim_paket", tok.ben, { p_pfad: "p/3" })).data, "vergeben");
    assert.equal((await rpc("release_paket", tok.ben, { p_pfad: "p/3" })).data, "nicht_deins");
    assert.equal((await rpc("release_paket", tok.anna, { p_pfad: "p/3" })).data, "ok");
    assert.equal((await rpc("claim_paket", tok.ben, { p_pfad: "p/3" })).data, "ok");
    assert.equal((await rpc("release_paket", tok.chef, { p_pfad: "p/3" })).data, "ok");
    // altes Paket ohne Konto-Bezug (aus der Zeit vor Phase 2): nur Admin
    assert.equal((await rpc("release_paket", tok.anna, { p_pfad: "a/b" })).data, "nicht_deins");
    assert.equal((await rpc("release_paket", tok.chef, { p_pfad: "a/b" })).data, "ok");
    assert.equal((await rpc("claim_paket", tok.anna, { p_pfad: "gibt/es/nicht" })).data, "fehler");
  });

  test("Gleichzeitiges Übernehmen: genau einer gewinnt", async () => {
    const rs = await Promise.all([...Array(8)].map((_, i) => rpc("claim_paket", i % 2 ? tok.anna : tok.ben, { p_pfad: "p/5" })));
    assert.equal(rs.filter(r => r.data === "ok").length, 1);
    assert.equal(rs.filter(r => r.data === "vergeben").length, 7);
  });

  test("Kommentar: Name aus dem Konto, Prüfungen, Limit 30/Tag atomar je Konto", async () => {
    assert.equal((await rpc("kommentar_senden", tok.anna, { p_pfad: "p/1", p_art: "frage", p_stelle: "Stelle", p_text: "Wie heißt das?" })).data, "ok");
    assert.equal(sql(`select name || '|' || (autor_id = '${U.anna.id}') from public.wiki_kommentare where text = 'Wie heißt das?'`), "Anna|true");
    for (const bad of [{ p_art: null }, { p_art: "spam" }, { p_text: "x" }, { p_text: "y".repeat(1001) }, { p_pfad: "gibt/es/nicht" }, { p_stelle: "s".repeat(601) }])
      assert.equal((await rpc("kommentar_senden", tok.anna, { p_pfad: "p/1", p_art: "kommentar", p_stelle: "", p_text: "gültiger Text", ...bad })).data, "ungueltig", JSON.stringify(bad));
    // Ben: 25 vorhandene, 12 gleichzeitige Versuche → genau 5 ok
    sql(`insert into public.wiki_kommentare (pfad, art, name, text, autor_id) select 'p/1', 'kommentar', 'Ben', 'alt ' || g, '${U.ben.id}' from generate_series(1, 25) g`);
    const rs = await Promise.all([...Array(12)].map((_, i) => rpc("kommentar_senden", tok.ben, { p_pfad: "p/1", p_art: "kommentar", p_stelle: "", p_text: "parallel " + i })));
    assert.equal(rs.filter(r => r.data === "ok").length, 5, JSON.stringify(rs.map(r => r.data)));
    assert.equal(rs.filter(r => r.data === "limit").length, 7);
    // Namenswechsel umgeht das Limit nicht mehr (Name kommt aus der Liste, gezählt wird je Konto)
    sql(`update freunde.zugang set anzeigename = 'Benjamin' where discord_id = '${U.ben.discord}'`);
    assert.equal((await rpc("kommentar_senden", tok.ben, { p_pfad: "p/1", p_art: "kommentar", p_stelle: "", p_text: "neuer Name" })).data, "limit");
    sql(`update freunde.zugang set anzeigename = 'Ben' where discord_id = '${U.ben.discord}'`);
  });

  test("Entzug wirkt sofort (gleiches Token)", async () => {
    sql(`update freunde.zugang set aktiv = false where discord_id = '${U.anna.discord}'`);
    assert.deepEqual((await rest("wiki_kommentare?select=*", { token: tok.anna })).data, []);
    assert.equal((await rpc("claim_paket", tok.anna, { p_pfad: "p/7" })).status, 403);
    assert.equal((await rpc("freund_profil", tok.anna)).data, null);
    sql(`update freunde.zugang set aktiv = true where discord_id = '${U.anna.discord}'`);
    assert.deepEqual((await rpc("freund_profil", tok.anna)).data, { anzeigename: "Anna", rolle: "freund" });
  });

  test("Hook: nur eingeladene Discord-Identitäten", () => {
    const call = ev => JSON.parse(sql(`select freunde.vor_kontoanlage('${JSON.stringify(ev).replace(/'/g, "''")}'::jsonb)`));
    const user = (provider, meta) => ({ metadata: { name: "before-user-created" }, user: { app_metadata: provider ? { provider } : {}, user_metadata: meta } });
    assert.deepEqual(call(user("discord", { provider_id: U.anna.discord, sub: U.anna.discord })), {});
    assert.equal(call(user("discord", { provider_id: U.fremd.discord, sub: U.fremd.discord })).error.http_code, 403);
    assert.equal(call(user("email", { provider_id: U.anna.discord, sub: U.anna.discord })).error.http_code, 403);
    assert.equal(call(user(null, { provider_id: U.anna.discord })).error.http_code, 403);
    assert.equal(call(user("discord", {})).error.http_code, 403);
    sql(`update freunde.zugang set aktiv = false where discord_id = '${U.anna.discord}'`);
    assert.equal(call(user("discord", { provider_id: U.anna.discord })).error.http_code, 403);
    sql(`update freunde.zugang set aktiv = true where discord_id = '${U.anna.discord}'`);
  });

  test("Hook im echten Auth-Server: E-Mail-Registrierung wird vor der Kontoanlage abgelehnt", async () => {
    const email = "neu-" + Date.now() + "@leg01.test";
    const res = await fetch(API + "/auth/v1/signup", { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Test-Passwort-123", data: { provider_id: U.anna.discord, sub: U.anna.discord } }) });
    const body = await res.json().catch(() => ({}));
    assert.equal(res.status, 403, JSON.stringify(body));
    assert.match(JSON.stringify(body), /eingeladene Freunde/);
    assert.equal(sql(`select count(*) from auth.users where email = '${email}'`), "0");
    const anon = await fetch(API + "/auth/v1/signup", { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}" });
    assert.notEqual(anon.status, 200, "anonyme Anmeldung darf kein Konto anlegen");
  });

  test("Rollback schließt alles (fail closed)", async () => {
    psql(["-f", ROLLBACK]);
    sql("notify pgrst, 'reload schema'"); await new Promise(r => setTimeout(r, 1000));
    for (const t of ["wiki_pakete", "wiki_kommentare", "wiki_seiten", "wiki_fortschritt"]) {
      assert.ok([401, 403, 404].includes((await rest(t + "?select=*")).status), "anon " + t);
      const r = await rest(t + "?select=*", { token: tok.anna });
      assert.ok([401, 403, 404].includes(r.status), "Freund " + t + " " + r.status);
    }
    assert.ok([401, 403, 404].includes((await rpc("claim_paket", tok.anna, { p_pfad: "p/9" })).status));
    // Daten und Freundesliste bleiben erhalten
    assert.equal(sql(`select count(*) > 0 from public.wiki_kommentare`), "t");
    assert.equal(sql(`select count(*) from freunde.zugang`), "3");
  });
});
