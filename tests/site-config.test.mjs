/* LEG-01 Phase 2: Prüfung der ausgelieferten Seite (ohne Browser)
   - keine Geheimnisse (service_role, secret keys, JWTs, Webhooks) in Seite und Skripten
   - supabase-js liegt lokal, fest auf 2.120.0, mit SRI-Prüfsumme eingebunden
   - ausgelieferte Schalter: Anmeldung, Sammelstelle und Freundes-Formulare aus */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, extname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["node_modules", ".git", "tests", "supabase", "worker", "vendor"]);
const SUPA = "vendor/supabase-js-2.120.0/supabase.js";
const SUPA_SHA384 = "52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV";   // Datei aus dem npm-Paket @supabase/supabase-js@2.120.0 (dist/umd)

function files(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (!SKIP.has(n) && !n.startsWith(".")) files(p, out); }
    else if ([".html", ".js", ".json", ".css"].includes(extname(n))) out.push(p);
  }
  return out;
}
const SITE = files(ROOT);
const read = f => readFileSync(join(ROOT, f), "utf8");

test("keine Geheimnisse in Seiten und Skripten", () => {
  const bad = [
    [/service_role/i, "service_role"], [/sb_secret_/, "Secret Key"], [/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/, "JWT"],
    [/discord(app)?\.com\/api\/webhooks/i, "Discord-Webhook"], [/jwt[_-]?secret/i, "JWT-Secret"]
  ];
  for (const f of SITE) {
    const src = readFileSync(f, "utf8");
    for (const [re, what] of bad) assert.ok(!re.test(src), `${what} in ${relative(ROOT, f)}`);
  }
});

test("Supabase-Zugang auf der Seite: nur Project URL und Publishable Key", () => {
  const cfg = read("js/friends-config.js");
  assert.match(cfg, /const FRIENDS_SUPABASE_URL = "https:\/\/[a-z0-9]+\.supabase\.co";/);
  assert.match(cfg, /const FRIENDS_SUPABASE_KEY = "sb_publishable_[A-Za-z0-9_-]+";/);
  const keys = new Set(SITE.flatMap(f => readFileSync(f, "utf8").match(/sb_[a-z]+_[A-Za-z0-9_-]+/g) || []));
  assert.ok([...keys].every(k => k.startsWith("sb_publishable_")), [...keys].join(", "));
});

test("supabase-js lokal, fest auf 2.120.0 und mit passender SRI-Prüfsumme", () => {
  const sha = createHash("sha384").update(readFileSync(join(ROOT, SUPA))).digest("base64");
  assert.equal(sha, SUPA_SHA384, "vendor-Datei verändert");
  assert.match(read("vendor/supabase-js-2.120.0/LICENSE"), /MIT License/);
  for (const f of SITE.filter(f => f.endsWith(".html"))) {
    const src = readFileSync(f, "utf8");
    // keine Skripte von fremden Servern (CDN), außer Cloudflare Turnstile, das forms-api.js bei Bedarf lädt
    for (const m of src.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) assert.ok(!/^(https?:)?\/\//.test(m[1]), `fremdes Skript ${m[1]} in ${relative(ROOT, f)}`);
    if (src.includes("supabase.js")) {
      const tag = src.match(/<script src="([^"]*supabase\.js)"([^>]*)>/);
      assert.ok(tag && tag[1].endsWith(SUPA), "supabase.js nicht aus vendor/ in " + relative(ROOT, f));
      assert.match(tag[2], new RegExp(`integrity="sha384-${SUPA_SHA384.replace(/[+/]/g, c => "\\" + c)}"`), "SRI fehlt in " + relative(ROOT, f));
      // Reihenfolge: supabase-js → friends-config → friends-auth → forms-api
      const order = ["supabase.js", "friends-config.js", "friends-auth.js", "forms-api.js"].map(n => src.indexOf(n));
      assert.deepEqual([...order].sort((a, b) => a - b), order, "Skript-Reihenfolge in " + relative(ROOT, f));
    }
  }
});

test("ausgelieferter Stand: Anmeldung, Sammelstelle und Freundes-Formulare aus", () => {
  assert.match(read("js/friends-config.js"), /const FRIENDS_LOGIN_ENABLED = false;/);
  assert.match(read("wiki-sammeln/wiki-config.js"), /const WIKI_OPEN = false;/);
  const forms = read("js/forms-api.js");
  for (const f of ['"wiki-upload": false', '"wiki-event": false', '"wiki-icons": false', "translation: false"]) assert.ok(forms.includes(f), f);
});

test("keine frei eingetippten Namen mehr in den Freundes-Bereichen", () => {
  for (const f of ["wiki-sammeln/index.html", "uebersetzen/index.html"]) {
    assert.ok(!/id="(ws-who|ws-take-who|ws-c-who|wi-who|tr-who)"/.test(read(f)), "Namensfeld in " + f);
  }
  for (const f of ["wiki-sammeln/wiki-sammeln.js", "wiki-sammeln/wiki-fragen.js", "wiki-sammeln/wiki-icons.js", "uebersetzen/uebersetzen.js"]) {
    assert.ok(!/p_name/.test(read(f)), "p_name in " + f);
    assert.ok(!/formsSend\([^)]*\bwho\b/.test(read(f)), "who an den Worker in " + f);
  }
});
