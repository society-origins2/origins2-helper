/* LEG-01 Phase 2: SQL-Tests auf einer frisch erzeugten WEGWERF-Postgres-Instanz (kein Supabase-Stack nötig)
   ---------------------------------------------------------------------
   Prüft Migration, Rollback und Wiederanlauf, die erweiterte Selbstkontrolle (Spaltenrechte,
   Positiv-Erwartungen, Policies) und den Zeitstempel "seit" der Paket-RPCs
   (Befunde P2 ChatGPT 2, HQ #13, 2026-12-05).
   Die Instanz liegt in einem eigenen Temp-Verzeichnis mit Markierungsdatei, lauscht nur auf einem
   Unix-Socket in diesem Verzeichnis (kein TCP) und wird am Ende samt Verzeichnis gelöscht.
   Ohne Postgres-Programme (initdb/pg_ctl) werden die Tests übersprungen.
   Supabase Auth/PostgREST werden durch supabase/tests/auth_nachbildung.sql nur minimal nachgebildet;
   REST-, Hook- und OAuth-Verhalten prüft weiterhin leg01-db.test.mjs gegen einen lokalen Stack.

   Ausführen: npm run test:sql */
import test, { before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, chownSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, randomBytes } from "node:crypto";

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(HERE, "../migrations/20261205120000_leg01_freunde_zugang.sql");
const ROLLBACK = join(HERE, "../rollback/20261205120000_leg01_freunde_zugang_rollback.sql");
const REENABLE = join(HERE, "../rollback/20261205120000_leg01_freunde_zugang_wiederanlauf.sql");
const REPLICA = join(HERE, "nachbildung_produktion.sql");
const AUTH = join(HERE, "auth_nachbildung.sql");
const MARK = "WEGWERF-leg01-sql-test";

const BIN = (() => { try { const v = readdirSync("/usr/lib/postgresql").sort((a, b) => b - a)[0]; const b = `/usr/lib/postgresql/${v}/bin`; return existsSync(b + "/initdb") ? b : null; } catch { return null; } })();
const ROOT = process.getuid && process.getuid() === 0;
const SKIP = !BIN ? "Postgres (initdb/pg_ctl) nicht gefunden" : false;
const run = (cmd, args) => execFileSync(ROOT ? "runuser" : cmd, ROOT ? ["-u", "postgres", "--", cmd, ...args] : args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

let DIR = null, DB = null;
const psql = (args, input) => execFileSync("psql", [DB, "-X", "-v", "ON_ERROR_STOP=1", "-qAt", ...args], { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
const sql = q => psql(["-c", q]).trim();
const file = f => psql(["-f", f]);
/* Fehlertext eines erwarteten Abbruchs */
function fails(fn) { try { fn(); } catch (e) { return String(e.stderr || e.message); } assert.fail("kein Abbruch"); }

/* als angemeldetes Konto (wie PostgREST: Rolle + request.jwt.claims) */
const asUser = (uid, q) => sql(`begin; set local role authenticated; set local request.jwt.claims = '{"sub":"${uid}","role":"authenticated"}'; ${q}; commit;`);
const asAnon = q => sql(`begin; set local role anon; set local request.jwt.claims = '{"role":"anon"}'; ${q}; commit;`);

const ANNA = randomUUID(), FREMD = randomUUID();
function freshDb({ migrate = true } = {}) {
  const name = "leg01_" + randomBytes(4).toString("hex");
  run(BIN + "/createdb", ["-h", DIR, "-U", "postgres", name]);
  DB = `postgresql:///${name}?host=${DIR}&user=postgres`;
  file(AUTH); file(REPLICA);
  psql([], `insert into public.wiki_seiten(pfad) select 'p/' || g from generate_series(1, 5) g;
            insert into public.wiki_pakete(pfad, status) select 'p/' || g, 'offen' from generate_series(1, 5) g;
            -- Spalten-Grant aus der Zeit vor E1 (has_table_privilege sieht ihn nicht)
            grant select (pfad, bearbeiter) on public.wiki_pakete to anon;`);
  if (!migrate) return;
  file(MIGRATION);
  psql([], `insert into auth.users (id) values ('${ANNA}'), ('${FREMD}');
            insert into auth.identities (user_id, provider, provider_id) values ('${ANNA}', 'discord', '111111111111111111'), ('${FREMD}', 'discord', '444444444444444444');
            insert into freunde.zugang (discord_id, anzeigename) values ('111111111111111111', 'Anna');`);
}
/* Selbstkontrolle der Migration einzeln ausführen (gleicher Text wie im Migrationsskript) */
const SELF_CHECK = (() => { const m = readFileSync(MIGRATION, "utf8"); const i = m.indexOf("do $$\ndeclare fehler text;"); return m.slice(i, m.indexOf("commit;", i)); })();

describe("LEG-01 Phase 2: SQL auf Wegwerf-Postgres", { skip: SKIP }, () => {
  before(() => {
    DIR = mkdtempSync(join(tmpdir(), "leg01-sql-wegwerf."));
    writeFileSync(join(DIR, MARK), randomUUID());
    if (ROOT) { const uid = +execFileSync("id", ["-u", "postgres"], { encoding: "utf8" }); chownSync(DIR, uid, uid); }
    run(BIN + "/initdb", ["-D", join(DIR, "data"), "-U", "postgres", "--auth=trust"]);
    run(BIN + "/pg_ctl", ["-D", join(DIR, "data"), "-o", `-k ${DIR} -c listen_addresses='' -c cluster_name=leg01_sql_wegwerf`, "-l", join(DIR, "log"), "-w", "start"]);
  });
  after(() => {
    if (!DIR || !existsSync(join(DIR, MARK))) return;      // nur das eigene, markierte Verzeichnis
    try { run(BIN + "/pg_ctl", ["-D", join(DIR, "data"), "-m", "fast", "stop"]); } catch {}
    rmSync(DIR, { recursive: true, force: true });
  });

  test("Migration: Selbstkontrolle ok; alte Spalten-Grants an anon sind danach weg", () => {
    freshDb({ migrate: false });
    assert.equal(sql("select has_any_column_privilege('anon', 'public.wiki_pakete', 'SELECT')"), "t", "Testvoraussetzung");
    const out = execFileSync("psql", [DB, "-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", MIGRATION], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    assert.equal(out.trim(), "");
    assert.equal(sql("select has_any_column_privilege('anon', 'public.wiki_pakete', 'SELECT')"), "f");
    assert.equal(sql("select obj_description('freunde'::regnamespace, 'pg_namespace')"), "o2h:leg01-phase2");
  });

  test("Paket übernehmen setzt seit, freigeben leert seit (wie die alten RPCs)", () => {
    freshDb();
    assert.equal(asUser(ANNA, "select public.claim_paket('p/1')"), "ok");
    const [st, who, id, fresh] = sql(`select status, bearbeiter, bearbeiter_id, (now() - seit) < interval '1 minute' from public.wiki_pakete where pfad = 'p/1'`).split("|");
    assert.deepEqual([st, who, id, fresh], ["arbeit", "Anna", ANNA, "t"]);
    assert.equal(asUser(ANNA, "select public.release_paket('p/1')"), "ok");
    assert.equal(sql(`select status || '|' || coalesce(seit::text, 'null') || '|' || coalesce(bearbeiter, 'null') from public.wiki_pakete where pfad = 'p/1'`), "offen|null|null");
    assert.match(fails(() => asUser(FREMD, "select public.claim_paket('p/2')")), /kein Zugang/);
  });

  test("Selbstkontrolle erkennt Spaltenrechte, fehlende Positivrechte und fremde Policies", () => {
    freshDb();
    psql(["-c", SELF_CHECK]);   // Ausgangslage ok
    const cases = [
      ["grant update (status) on public.wiki_pakete to authenticated", /authenticated Spalte public\.wiki_pakete UPDATE/],
      ["grant select (pfad) on public.wiki_kommentare to anon", /anon Spalte public\.wiki_kommentare SELECT/],
      ["revoke execute on function public.claim_paket(text) from authenticated", /fehlt: authenticated EXECUTE public\.claim_paket\(text\)/],
      ["revoke select on public.wiki_fortschritt from anon", /fehlt: anon SELECT wiki_fortschritt/],
      ["revoke select on public.wiki_seiten from authenticated", /fehlt: authenticated SELECT public\.wiki_seiten/],
      [`create policy "offen" on public.wiki_seiten for select to anon using (true)`, /Policies wiki_seiten/],
      ["alter table public.wiki_kommentare disable row level security", /RLS aus: wiki_kommentare/]
    ];
    for (const [change, expect] of cases) {
      const msg = fails(() => psql([], `begin; ${change}; ${SELF_CHECK} commit;`));
      assert.match(msg, expect, change);
    }
    psql(["-c", SELF_CHECK]);   // nichts davon ist hängen geblieben
  });

  test("Rollback schließt alles; zweimal ausführen geht; ohne Migration bricht er ab", () => {
    freshDb();
    file(ROLLBACK);
    file(ROLLBACK);
    for (const t of ["wiki_pakete", "wiki_kommentare", "wiki_seiten"]) {
      assert.match(fails(() => asUser(ANNA, `select count(*) from public.${t}`)), /permission denied/);
      assert.match(fails(() => asAnon(`select count(*) from public.${t}`)), /permission denied/);
    }
    assert.equal(sql("select to_regclass('public.wiki_fortschritt') is null"), "t");
    assert.equal(sql("select count(*) from pg_policies where schemaname = 'public'"), "0");
    assert.match(fails(() => asUser(ANNA, "select public.claim_paket('p/1')")), /permission denied/);
    freshDb({ migrate: false });
    assert.match(fails(() => file(ROLLBACK)), /Phase-2-Migration ist nicht eingespielt/);
  });

  test("Wiederanlauf nach Rollback: gleicher Zustand wie nach der Migration, Daten erhalten", () => {
    freshDb();
    asUser(ANNA, "select public.claim_paket('p/3')");
    const vorher = sql(`select string_agg(format('%s/%s/%s', pfad, status, bearbeiter), ',' order by pfad) from public.wiki_pakete`);
    file(ROLLBACK);
    const out = execFileSync("psql", [DB, "-X", "-v", "ON_ERROR_STOP=1", "-At", "-f", REENABLE], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    assert.ok(!/ERROR/.test(out));
    assert.equal(sql(`select string_agg(format('%s/%s/%s', pfad, status, bearbeiter), ',' order by pfad) from public.wiki_pakete`), vorher);
    assert.equal(asUser(ANNA, "select count(*) from public.wiki_seiten"), "7");
    assert.equal(asUser(FREMD, "select count(*) from public.wiki_seiten"), "0", "RLS: kein Freund sieht nichts");
    assert.equal(asAnon("select count(*) from public.wiki_fortschritt"), "7");
    assert.match(fails(() => asAnon("select count(*) from public.wiki_pakete")), /permission denied/);
    assert.equal(asUser(ANNA, "select public.release_paket('p/3')"), "ok");
    psql(["-c", SELF_CHECK]);
  });

  test("Wiederanlauf bricht ab: schon offen, ohne Migration, fremde Policy, fehlende Funktion", () => {
    freshDb();
    assert.match(fails(() => file(REENABLE)), /nicht geschlossen/);
    file(ROLLBACK);
    psql([], `create policy "alt" on public.wiki_seiten for select to anon using (true)`);
    assert.match(fails(() => file(REENABLE)), /unerwartete Policies/);
    assert.equal(sql("select to_regclass('public.wiki_fortschritt') is null"), "t", "Abbruch hat etwas geändert");
    psql([], `drop policy "alt" on public.wiki_seiten; drop function public.ist_freund() cascade;`);
    assert.match(fails(() => file(REENABLE)), /Funktionen fehlen: public\.ist_freund\(\)/);
    freshDb({ migrate: false });
    assert.match(fails(() => file(REENABLE)), /Phase-2-Migration ist nicht eingespielt/);
  });

  test("Migration zweimal: bricht sauber ab, nichts geändert", () => {
    freshDb();
    const vorher = sql("select count(*) from pg_policies");
    assert.match(fails(() => file(MIGRATION)), /schema "freunde" already exists/);
    assert.equal(sql("select count(*) from pg_policies"), vorher);
  });
});
