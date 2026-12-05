/* =====================================================================
   Origins2 Helper – Formular-Worker (Cloudflare Worker, kostenloses Kontingent)
   ---------------------------------------------------------------------
   Nimmt alle Formulare der Seite entgegen, prüft sie und leitet sie an
   Discord weiter. Die Webhook-URLs stehen NUR hier als Secrets – nie im
   Code der Webseite.

   Einrichtung: siehe worker/FORMULARE-ANLEITUNG.md

   Secrets (Worker → Settings → Variables and Secrets → Typ „Secret“):
     WEBHOOK_FEEDBACK     Bugs & Ideen                        (Pflicht)
     WEBHOOK_HELPER       Helfer-Bewerbungen                  (optional)
     WEBHOOK_PROMOTER     Promoter-Bewerbungen                (optional)
     WEBHOOK_WIKI         Wiki-Sammelstelle                   (optional, sonst WEBHOOK_FEEDBACK)
     WEBHOOK_TRANSLATION  Übersetzer-Tool                     (optional, sonst WEBHOOK_FEEDBACK)
     TURNSTILE_SECRET     Cloudflare Turnstile (Bot-Schutz)    (gesetzt = für ALLE Formulare Pflicht;
                          feedback nimmt ohne dieses Secret gar nicht an – 503 not_configured)
   Text-Variablen:
     ALLOWED_ORIGINS      z. B. https://society-origins2.github.io
     FEEDBACK_OPEN        "1" = Bug-/Ideenmeldungen annehmen. Fehlt oder anders → 503 not_open
                          (Freischaltung erst nach rechtlicher Klärung LEG-01)
     SUPABASE_URL         z. B. https://<projekt>.supabase.co   (für die Anmeldung der Freunde)
     SUPABASE_PUBLISHABLE_KEY  öffentlicher Publishable Key (sb_publishable_…) – KEIN Secret-/Service-Key
     SUPABASE_LEGACY_HS256 nur falls das Projekt noch alte HS256-Schlüssel nutzt: "1" = solche Tokens
                          beim Supabase-Auth-Server prüfen lassen (kein JWT-Secret im Worker!)
     FRIENDS_OPEN         "1" = Freunde-Formulare (wiki-*, translation) nehmen an. Ausdrückliche
                          serverseitige Freischaltung (Phase 2), unabhängig von den Seitenschaltern.
   Ohne FRIENDS_OPEN = "1" oder ohne SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY bleiben die
   Freunde-Formulare geschlossen (503 not_open) – geprüft wird dann gar nicht erst.
   Optionale Bindung:
     RATE_LIMITER         Workers Rate Limiting (siehe Anleitung)

   Wichtig: Origin-Prüfung und Mindest-Ausfüllzeit sind KEINE Authentifizierung –
   beides lässt sich von Skripten fälschen. Wirksamen Bot-Schutz bietet erst
   Turnstile (serverseitige Token-Prüfung). Die Rate-Limits sind eine Bremse
   „nach bestem Bemühen“ (je Worker-Instanz bzw. je Cloudflare-Standort),
   keine weltweit garantierte Grenze.

   Endpunkte:
     POST /submit/<formular>   multipart/form-data
     GET  /health              Lebenszeichen

   Zugang (Projektleitungsentscheidung LEG-01, 2026-12-05):
     feedback                  öffentlich, aber erst mit FEEDBACK_OPEN = "1"
     promoter, helper          abgeschaltet (404 disabled) – Code bleibt für später
     wiki-*, translation       nur eingeladene Freunde (Phase 2): Header
                               "Authorization: Bearer <Supabase-Access-Token>"; der Worker prüft
                               die Signatur (JWKS, ES256/RS256), iss/aud/role/exp und fragt die
                               Freundesliste LIVE ab (RPC freund_profil). Der Name („Von“) kommt
                               aus der Liste, nie aus dem Formular. Kein Turnstile nötig.
   Tokens und Header werden nie protokolliert oder weitergegeben (außer an Supabase zur Prüfung).
   ===================================================================== */

const DEFAULT_ORIGINS = "https://society-origins2.github.io";
const MB = 1024 * 1024;
const MAX_BODY = 11 * MB;                 // harte Obergrenze für den gesamten Anfrage-Körper (wird beim Einlesen gezählt)
const MAX_PARTS = 80;                     // höchstens so viele Multipart-Teile je Anfrage
const MAX_FIELD_CHARS = 5000;             // Obergrenze je Textfeld vor der eigentlichen Prüfung
const TURNSTILE_VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_ACTION = "forms";         // muss zu action in js/forms-api.js passen
const COMMON_FIELDS = ["website", "_elapsed", "_token"];
const MAX_IMAGE = 8 * MB;                 // wie bisher im Frontend
const MAX_MESSAGE_FILES = 10 * MB;        // Discord: Anhänge je Nachricht
const DISCORD_TIMEOUT_MS = 15000;
const BOT_NAME = "Origins2 Helper";

/* ---------- Auswahlwerte (gleich wie im Frontend) ---------- */
const FEEDBACK_AREAS = {
  uebersicht: "Übersicht", "upp-rechner": "Upp-Kalkulator", skilltree: "Skilltree", bosse: "Boss-Timer",
  kalender: "Kalender", "event-helper": "Event-Helper", team: "Team", other: "Sonstiges"
};
const HELPER_TASKS = {
  data: "Screenshots & Daten sammeln", translate: "Übersetzen", guides: "Guides schreiben",
  testing: "Testen & Fehler melden", design: "Design", promo: "Promotion", code: "Programmieren"
};
const HELPER_LANGS = ["Deutsch", "English", "Türkçe", "Română", "Polski", "Español", "Italiano", "Português", "Magyar", "Čeština"];
const HELPER_AGES = ["unter 16", "16–17", "18+"];
const HELPER_TIMES = ["", "unter 2 Std.", "2–5 Std.", "über 5 Std."];
const HELPER_GUILDS = { society: "Society", other: "Andere Gilde", none: "Keine Gilde" };
const WIKI_COMMENT_KINDS = ["korrektur", "kommentar", "frage"];
const NAME_LANGS = ["de", "en", "ro", "tr"];
const SITE_LANGS = ["de", "en", "ro", "tr"];
const ICON_SKIP_TEXT = "nicht benötigt (Teil einer Ingame-Textur o. Ä.)";   // wird von icon-namen.ps1 gelesen

/* ---------- Formulare ----------
   secrets   = Reihenfolge der Webhook-Secrets (erstes vorhandenes gilt)
   rate      = [Anzahl, Sekunden] je Besucher (IP) und Formular
   global    = [Anzahl, Sekunden] für alle Besucher zusammen (je Worker-Instanz)
   minFillMs = Mindestzeit zwischen Öffnen und Absenden (Schutz vor Bots)
   files     = erlaubte Dateien
   fields    = erlaubte Textfelder (alles andere → 400); multi = darf mehrfach vorkommen
   long      = Felder mit größerer Obergrenze (Zeichen)
   access    = "public" | "disabled" | "freund"
               disabled: sofort 404, ohne Körper zu lesen, ohne Turnstile, ohne Discord
               freund:   nur eingeladene Freunde mit gültiger Anmeldung (siehe oben)
   gate      = Text-Variable, die "1" sein muss, damit das Formular überhaupt annimmt
               (geprüft vor Anmeldung, Spam-Bremse und Körper)
   captcha   = true: nimmt nur an, wenn TURNSTILE_SECRET gesetzt ist (sonst 503 not_configured) –
               ein öffentliches Formular ist nie ohne serverseitigen Bot-Schutz offen */
const FORMS = {
  feedback:      { access: "public", gate: "FEEDBACK_OPEN", captcha: true, secrets: ["WEBHOOK_FEEDBACK"], rate: [3, 600], global: [30, 60], minFillMs: 3000, files: { min: 0, max: 1, kind: "image" }, build: buildFeedback,
                   fields: ["type", "area", "text", "discord", "page", "device", "lang"] },
  promoter:      { access: "disabled", secrets: ["WEBHOOK_PROMOTER"], rate: [2, 600], global: [20, 60], minFillMs: 3000, files: { min: 1, max: 1, kind: "image" }, build: buildPromoter,
                   fields: ["ingame", "discord", "url", "code", "lang"] },
  helper:        { access: "disabled", secrets: ["WEBHOOK_HELPER"],   rate: [2, 600], global: [20, 60], minFillMs: 5000, files: { min: 1, max: 1, kind: "image" }, build: buildHelper,
                   fields: ["ingame", "discord", "age", "since", "level", "time", "guild", "about", "tasks", "langs", "consent", "lang"], multi: ["tasks", "langs"] },
  "wiki-upload": { access: "freund", gate: "FRIENDS_OPEN", secrets: ["WEBHOOK_WIKI", "WEBHOOK_FEEDBACK"], rate: [20, 600], global: [60, 60], minFillMs: 2000, files: { min: 1, max: 10, kind: "image", total: MAX_MESSAGE_FILES }, build: buildWikiUpload,
                   fields: ["who", "pack", "note", "names", "lang", "consent", "part", "parts", "total", "offset"] },
  "wiki-event":  { access: "freund", gate: "FRIENDS_OPEN", secrets: ["WEBHOOK_WIKI", "WEBHOOK_FEEDBACK"], rate: [20, 600], global: [60, 60], minFillMs: 0, files: { min: 0, max: 0 }, build: buildWikiEvent,
                   fields: ["kind", "who", "pack", "pfad", "art", "stelle", "text", "frage"] },
  "wiki-icons":  { access: "freund", gate: "FRIENDS_OPEN", secrets: ["WEBHOOK_WIKI", "WEBHOOK_FEEDBACK"], rate: [6, 600],  global: [30, 60], minFillMs: 0, files: { min: 0, max: 0 }, build: buildWikiIcons,
                   fields: ["who", "rows"], long: { rows: 120000 } },
  translation:   { access: "freund", gate: "FRIENDS_OPEN", secrets: ["WEBHOOK_TRANSLATION", "WEBHOOK_FEEDBACK"], rate: [3, 600], global: [20, 60], minFillMs: 0, files: { min: 1, max: 1, kind: "json", maxSize: 1 * MB }, build: buildTranslation,
                   fields: ["who"] }
};


/* =====================================================================
   Einstieg
   ===================================================================== */
export default {
  async fetch(request, env) {
    try { return await handle(request, env || {}); }
    catch { return json({ error: "server_error" }, 500, {}); }   // nie Details nach außen geben
  }
};

async function handle(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(",").map(s => s.trim()).filter(Boolean);
  const originOk = allowed.includes(origin);
  const cors = originOk ? {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  } : { "Vary": "Origin" };

  if (request.method === "GET" && url.pathname === "/health") return json({ ok: true }, 200, cors);
  if (request.method === "OPTIONS") return new Response(null, { status: originOk ? 204 : 403, headers: cors });

  const m = url.pathname.match(/^\/submit\/([a-z-]+)$/);
  if (!m) return json({ error: "not_found" }, 404, cors);
  const form = Object.hasOwn(FORMS, m[1]) ? FORMS[m[1]] : null;
  if (!form) return json({ error: "not_found" }, 404, cors);
  // Abgeschaltete Formulare: vor allem anderen, ohne den Körper zu lesen
  if (form.access === "disabled") return json({ error: "disabled" }, 404, cors);
  if (request.method !== "POST") return json({ error: "method" }, 405, cors);
  if (!originOk) return json({ error: "forbidden" }, 403, cors);
  // Öffentliche Formulare nur nach ausdrücklicher Freischaltung (fail closed)
  if (form.gate && env[form.gate] !== "1") return json({ error: "not_open" }, 503, cors);
  // … und nie ohne wirksamen Bot-Schutz: ohne TURNSTILE_SECRET bleibt es zu (fail closed)
  if (form.captcha && !env.TURNSTILE_SECRET) return json({ error: "not_configured" }, 503, cors);
  // Freunde-Formulare: Anmeldung und Freundesliste prüfen, bevor irgendetwas gelesen wird
  let friend = null;
  if (form.access === "freund") {
    // Frühe Bremse für Anmeldeversuche (vor JWT-/JWKS-Prüfung und Profilabfrage):
    // ungültige oder massenhafte Tokens kosten so kein Kontingent bei Supabase
    const authWait = await authLimited(request.headers.get("CF-Connecting-IP") || "unknown");
    if (authWait) return json({ error: "rate_limited", retry_after: authWait }, 429, cors);
    const a = await checkFriend(request, env);
    if (a.error) return json({ error: a.error }, a.status, cors);
    friend = a;
  } else if (form.access !== "public") return json({ error: "not_open" }, 503, cors);

  const hook = form.secrets.map(k => env[k]).find(v => typeof v === "string" && /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\//.test(v));
  if (!hook) return json({ error: "not_configured" }, 503, cors);

  const ctype = request.headers.get("Content-Type") || "";
  if (!/^multipart\/form-data/i.test(ctype)) return json({ error: "bad_request" }, 400, cors);
  const len = +(request.headers.get("Content-Length") || 0);
  if (len > MAX_BODY) return json({ error: "too_large" }, 413, cors);

  // Spam-Bremse (vor dem Einlesen des Körpers)
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const limited = await rateLimited(env, m[1], friend ? "konto:" + friend.sub : ip, form);
  if (limited) return json({ error: "rate_limited", retry_after: limited }, 429, cors);

  // Körper mit harter Größengrenze einlesen – auch ohne oder mit falschem Content-Length
  let raw;
  try { raw = await readLimited(request, MAX_BODY); }
  catch (e) { return e === TOO_LARGE ? json({ error: "too_large" }, 413, cors) : json({ error: "bad_request" }, 400, cors); }
  let fd;
  try { fd = await new Response(raw, { headers: { "Content-Type": ctype } }).formData(); }
  catch { return json({ error: "bad_request" }, 400, cors); }

  // Nur erwartete Felder und Dateien
  const shapeErr = checkShape(fd, form);
  if (shapeErr) return json({ error: shapeErr }, 400, cors);

  // Bei Freunden kommt der Name aus dem Konto – ein mitgeschicktes "who" ist ein Fehler
  if (friend && fd.has("who")) return json({ error: "unexpected_field" }, 400, cors);

  // Bot-Falle (unsichtbares Feld): still „Erfolg“ melden, nichts senden
  if (str(fd, "website")) return json({ ok: true }, 200, cors);

  // Zu schnell abgeschickt: ehrliche, wiederholbare Antwort (nichts geht still verloren)
  const elapsed = +str(fd, "_elapsed");
  if (form.minFillMs && !(elapsed >= form.minFillMs)) {
    const wait = Math.min(Math.ceil((form.minFillMs - (elapsed > 0 ? elapsed : 0)) / 1000), Math.ceil(form.minFillMs / 1000)) || 1;
    return json({ error: "too_fast", retry_after: wait }, 400, cors);
  }

  // Bot-Schutz mit Cloudflare Turnstile (Pflicht, sobald TURNSTILE_SECRET gesetzt ist;
  // angemeldete Freunde sind bereits geprüft)
  if (env.TURNSTILE_SECRET && !friend) {
    const hosts = allowed.map(o => { try { return new URL(o).hostname; } catch { return ""; } }).filter(Boolean);
    const ok = await verifyTurnstile(env.TURNSTILE_SECRET, str(fd, "_token"), ip, hosts);
    if (!ok) return json({ error: "captcha" }, 403, cors);
  }

  // Dateien prüfen
  const files = fd.getAll("files");
  const fileErr = await checkFiles(files, form.files);
  if (fileErr) return json({ error: fileErr }, 400, cors);

  // Felder prüfen und Discord-Nachricht(en) bauen
  let messages;
  try { messages = await form.build(fd, files, friend ? { who: friend.name } : null); }
  catch (e) { return json({ error: e instanceof Invalid ? e.message : "bad_request" }, 400, cors); }

  for (let i = 0; i < messages.length; i++) {
    const r = await sendDiscord(hook, messages[i]);
    if (r.status === 429) return json({ error: "rate_limited", retry_after: r.retryAfter }, 429, cors);
    if (!r.ok) return json({ error: "upstream" }, 502, cors);
  }
  return json({ ok: true }, 200, cors);
}


/* =====================================================================
   Spam-Bremse
   1) optional: Cloudflare-Bindung RATE_LIMITER (je Cloudflare-Standort,
      nicht weltweit exakt)
   2) immer: Zähler im Speicher je Worker-Instanz (je IP + „global“ je Instanz)
   Beides ist eine Bremse nach bestem Bemühen, keine garantierte Obergrenze.
   ===================================================================== */
/* Zähler im Arbeitsspeicher. Gespeichert wird NICHT die IP-Adresse, sondern ein
   gekürzter SHA-256-Wert mit einem zufälligen Schlüssel, der nur im Speicher
   dieser Instanz existiert (nicht umkehrbar, nicht über Instanzen verknüpfbar).
   Abgelaufene Einträge werden bei jeder Anfrage weggeräumt (höchstens alle 30 s
   ein Durchlauf); eine minutengenaue Löschung kann eine Worker-Instanz ohne
   Anfragen aber nicht garantieren – sie verschwindet erst mit der Instanz. */
const HITS = new Map();                   // key → { times: [...], until: Zeitpunkt, ab dem der Eintrag wertlos ist }
const HIT_SALT = crypto.getRandomValues(new Uint8Array(16));
let HITS_SWEPT = 0;
async function ipKey(ip) {
  const data = new Uint8Array([...HIT_SALT, ...new TextEncoder().encode(String(ip))]);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...hash.slice(0, 12)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function sweepHits(now) {
  if (now - HITS_SWEPT < 30000) return;
  HITS_SWEPT = now;
  for (const [k, v] of HITS) if (v.until <= now) HITS.delete(k);
}
function countHit(key, max, sec, now) {
  sweepHits(now);
  const win = sec * 1000;
  const times = ((HITS.get(key) || {}).times || []).filter(t => now - t < win);
  if (times.length >= max) { HITS.set(key, { times, until: times[times.length - 1] + win }); return Math.ceil((times[0] + win - now) / 1000) || 1; }
  times.push(now); HITS.set(key, { times, until: now + win });
  if (HITS.size > 5000) for (const k of HITS.keys()) { HITS.delete(k); if (HITS.size < 4000) break; }
  return 0;
}
async function rateLimited(env, name, ip, form) {
  const who = await ipKey(ip);
  if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === "function") {
    try { const { success } = await env.RATE_LIMITER.limit({ key: name + ":" + who }); if (!success) return 60; } catch {}
  }
  const now = Date.now();
  return countHit("ip:" + name + ":" + who, form.rate[0], form.rate[1], now)
      || countHit("all:" + name, form.global[0], form.global[1], now);
}

/* Anmeldeversuche an Freunde-Formulare: je IP und je Instanz, großzügig für echte Nutzung
   (Konto-Limits der Formulare greifen danach zusätzlich) */
const AUTH_RATE = [60, 60], AUTH_GLOBAL = [600, 60];
async function authLimited(ip) {
  const now = Date.now();
  return countHit("auth:" + await ipKey(ip), AUTH_RATE[0], AUTH_RATE[1], now)
      || countHit("auth:all", AUTH_GLOBAL[0], AUTH_GLOBAL[1], now);
}

/* nur für Tests: Blick in den Zähler (enthält keine IP-Adressen) */
globalThis[Symbol.for("origins2.forms.test")] = { hits: () => HITS, sweep: now => { HITS_SWEPT = 0; sweepHits(now); } };


/* =====================================================================
   Einlesen mit Größengrenze, Form der Anfrage, Turnstile
   ===================================================================== */
const TOO_LARGE = new Error("too_large");
async function readLimited(request, max) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const parts = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { try { await reader.cancel(); } catch {} throw TOO_LARGE; }
    parts.push(value);
  }
  const out = new Uint8Array(total); let off = 0;
  for (const p of parts) { out.set(p, off); off += p.byteLength; }
  return out;
}

function checkShape(fd, form) {
  const allowed = new Set([...form.fields, ...COMMON_FIELDS]);
  const multi = new Set(form.multi || []);
  const seen = new Map(); let n = 0;
  for (const [key, value] of fd.entries()) {
    if (++n > MAX_PARTS) return "too_many_fields";
    if (key === "files") { if (typeof value === "string") return "unexpected_field"; continue; }
    if (!allowed.has(key) || typeof value !== "string") return "unexpected_field";
    const c = (seen.get(key) || 0) + 1; seen.set(key, c);
    if (c > 1 && !multi.has(key)) return "unexpected_field";
    if (value.length > ((form.long && form.long[key]) || MAX_FIELD_CHARS)) return "invalid_" + key;
  }
  return "";
}

/* Token bei Cloudflare prüfen. Gültig nur, wenn es für eine unserer Seiten
   (hostname aus ALLOWED_ORIGINS) und für unsere action ausgestellt wurde –
   sonst ließe sich ein Token einer fremden Seite mit eigenem Widget verwenden. */
async function verifyTurnstile(secret, token, ip, hosts) {
  if (!token || token.length > 2048) return false;
  const body = new FormData();
  body.append("secret", secret); body.append("response", token);
  if (ip && ip !== "unknown") body.append("remoteip", ip);
  try {
    const res = await fetch(TURNSTILE_VERIFY, { method: "POST", body, signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS) });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data && data.success === true
      && typeof data.hostname === "string" && hosts.includes(data.hostname.toLowerCase())
      && data.action === TURNSTILE_ACTION;
  } catch { return false; }       // im Zweifel ablehnen
}


/* =====================================================================
   Prüfen
   ===================================================================== */
class Invalid extends Error {}
const fail = code => { throw new Invalid(code); };

// Steuerzeichen raus, Erwähnungen entschärfen (@everyone, @here, <@123>, <@&123>)
function clean(s) {
  return String(s ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/@(everyone|here)/gi, "@\u200B$1")
    .replace(/<(@[!&]?|#)(\d+)>/g, "<$1\u200B$2>")
    .trim();
}
const oneLine = s => clean(s).replace(/\s+/g, " ");
const noTicks = s => oneLine(s).replace(/`/g, "'");
function str(fd, key) { const v = fd.get(key); return typeof v === "string" ? v : ""; }
function field(fd, key, { min = 0, max, line = true, re } = {}) {
  const v = line ? oneLine(str(fd, key)) : clean(str(fd, key));
  if ([...v].length < min || [...v].length > max) fail("invalid_" + key);
  if (re && v && !re.test(v)) fail("invalid_" + key);
  return v;
}
function pick(fd, key, list) {
  const v = str(fd, key).trim();
  if (!list.includes(v)) fail("invalid_" + key);
  return v;
}
const cut = (s, n) => { s = String(s || ""); return ([...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s) || "–"; };

async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const has = (arr, off = 0) => arr.every((x, i) => b[off + i] === x);
  if (has([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return "png";
  if (has([0xFF, 0xD8, 0xFF])) return "jpg";
  if (has([0x47, 0x49, 0x46, 0x38]) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return "gif";
  if (has([0x52, 0x49, 0x46, 0x46]) && has([0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return "";
}
async function checkFiles(files, rule) {
  if (files.length < rule.min) return "file_required";
  if (files.length > rule.max) return "too_many_files";
  let total = 0;
  for (const f of files) {
    total += f.size;
    if (rule.kind === "image") {
      if (f.size > MAX_IMAGE || f.size === 0) return "file_too_large";
      const ext = await sniff(f);
      if (!ext) return "bad_file";
      f._ext = ext;
    } else if (rule.kind === "json") {
      if (f.size > (rule.maxSize || MB) || f.size === 0) return "file_too_large";
    }
  }
  if (rule.total && total > rule.total) return "file_too_large";
  return "";
}

const MIME = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
function imageFile(f, base) {
  const name = `${base}.${f._ext}`;
  return { blob: new Blob([f], { type: MIME[f._ext] }), name };
}


/* =====================================================================
   Nachrichten bauen – je Formular
   ===================================================================== */
function message(embed, files = [], content) {
  const payload = { username: BOT_NAME, allowed_mentions: { parse: [] } };
  if (embed) payload.embeds = [embed];
  if (content) payload.content = content;
  return { payload, files };
}

async function buildFeedback(fd, files) {
  const type = pick(fd, "type", ["bug", "idea"]);
  const area = pick(fd, "area", Object.keys(FEEDBACK_AREAS));
  const text = field(fd, "text", { min: 10, max: 1500, line: false });
  const discord = field(fd, "discord", { max: 40 });
  const page = field(fd, "page", { max: 300 });
  const device = field(fd, "device", { max: 150 });
  const lang = pick(fd, "lang", SITE_LANGS);
  const isBug = type === "bug";
  const img = files[0] ? imageFile(files[0], "screenshot") : null;
  const embed = {
    title: isBug ? "🐞 Bug-Meldung" : "💡 Verbesserungsvorschlag",
    color: isBug ? 0xe5484d : 0xd4a24c,
    description: cut(text, 3500),
    fields: [
      { name: "Bereich", value: FEEDBACK_AREAS[area], inline: true },
      { name: "Discord", value: cut(discord, 100), inline: true },
      { name: "Seite", value: cut(page, 300), inline: false },
      { name: "Gerät", value: cut(device + " · " + lang.toUpperCase(), 200), inline: false }
    ],
    timestamp: new Date().toISOString()
  };
  if (img) embed.image = { url: `attachment://${img.name}` };
  return [message(embed, img ? [img] : [])];
}

async function buildPromoter(fd, files) {
  const ingame = field(fd, "ingame", { min: 1, max: 40 });
  const discord = field(fd, "discord", { min: 1, max: 40 });
  const link = field(fd, "url", { min: 1, max: 200 });
  const code = field(fd, "code", { min: 1, max: 20 }).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) fail("invalid_code");
  const lang = pick(fd, "lang", SITE_LANGS);
  let host = "";
  try {
    const u = new URL(link);
    if (u.protocol !== "https:" && u.protocol !== "http:") fail("invalid_url");
    host = u.hostname.replace(/^www\./, "");
  } catch (e) { if (e instanceof Invalid) throw e; fail("invalid_url"); }
  const platform = /(^|\.)kick\.com$/.test(host) ? "Kick" : /(^|\.)twitch\.tv$/.test(host) ? "Twitch" : /(^|\.)(youtube\.com|youtu\.be)$/.test(host) ? "YouTube" : (host || "–");
  const img = imageFile(files[0], "charakter");
  return [message({
    title: "📝 Neue Promoter-Bewerbung",
    color: 0xd4a24c,
    fields: [
      { name: "Ingame-Name", value: cut(ingame, 100), inline: true },
      { name: "Discord", value: cut(discord, 100), inline: true },
      { name: "Referral-Code", value: cut(code, 30), inline: true },
      { name: `Kanal (${cut(platform, 60)})`, value: cut(link, 300), inline: false }
    ],
    image: { url: `attachment://${img.name}` },
    footer: { text: `Seite: ${lang.toUpperCase()}` },
    timestamp: new Date().toISOString()
  }, [img])];
}

async function buildHelper(fd, files) {
  const ingame = field(fd, "ingame", { min: 1, max: 40 });
  const discord = field(fd, "discord", { min: 1, max: 40 });
  const age = pick(fd, "age", HELPER_AGES);
  const since = field(fd, "since", { min: 1, max: 40 });
  const level = field(fd, "level", { max: 5 });
  const time = pick(fd, "time", HELPER_TIMES);
  const guild = pick(fd, "guild", Object.keys(HELPER_GUILDS));
  const about = field(fd, "about", { max: 800, line: false });
  const lang = pick(fd, "lang", SITE_LANGS);
  if (str(fd, "consent") !== "1") fail("consent_missing");
  const tasks = [...new Set(fd.getAll("tasks").map(String))];
  const langs = [...new Set(fd.getAll("langs").map(String))];
  if (!tasks.length || tasks.length > Object.keys(HELPER_TASKS).length || tasks.some(k => !HELPER_TASKS[k])) fail("invalid_tasks");
  if (!langs.length || langs.length > HELPER_LANGS.length || langs.some(l => !HELPER_LANGS.includes(l))) fail("invalid_langs");
  const img = imageFile(files[0], "charakter");
  return [message({
    title: "🛠️ Neue Helfer-Bewerbung", color: 0x7fb466,
    fields: [
      { name: "Charakter", value: cut(ingame, 100), inline: true },
      { name: "Discord", value: cut(discord, 100), inline: true },
      { name: "Alter", value: age, inline: true },
      { name: "Spielt Origins2 seit", value: cut(since, 60), inline: true },
      { name: "Höchstes Level", value: cut(level, 20), inline: true },
      { name: "Gilde", value: HELPER_GUILDS[guild], inline: true },
      { name: "Möchte helfen bei", value: cut(tasks.map(k => HELPER_TASKS[k]).join(", "), 300), inline: false },
      { name: "Sprachen", value: cut(langs.join(", "), 200), inline: true },
      { name: "Zeit pro Woche", value: cut(time, 40), inline: true },
      { name: "Über mich / Motivation", value: cut(about, 1000), inline: false }
    ],
    image: { url: `attachment://${img.name}` },
    footer: { text: `Einwilligung erteilt · Seite: ${lang.toUpperCase()}` },
    timestamp: new Date().toISOString()
  }, [img])];
}

/* Name: bei angemeldeten Freunden aus der Freundesliste, sonst (nur Testkopie) aus dem Formular */
const whoOf = (fd, ctx, min) => ctx && ctx.who ? ctx.who : field(fd, "who", { min, max: 40 });
const footerOf = ctx => ctx && ctx.who ? VERIFIED : UNVERIFIED;
async function buildWikiUpload(fd, files, ctx) {
  const who = whoOf(fd, ctx, 1);
  const pack = field(fd, "pack", { min: 1, max: 300 });
  const note = field(fd, "note", { max: 800, line: false });
  const names = field(fd, "names", { max: 2000, line: false });
  const lang = pick(fd, "lang", SITE_LANGS);
  const part = +str(fd, "part"), parts = +str(fd, "parts"), total = +str(fd, "total");
  if (!Number.isInteger(parts) || parts < 1 || parts > 10 || !Number.isInteger(part) || part < 1 || part > parts) fail("invalid_part");
  if (!Number.isInteger(total) || total < files.length || total > 40) fail("invalid_total");
  if (str(fd, "consent") !== "1") fail("consent_missing");
  const offset = Math.max(0, +str(fd, "offset") || 0);
  const imgs = files.map((f, i) => imageFile(f, `bild-${Math.min(offset + i + 1, 99)}`));
  if (part > 1) return [message(null, imgs, `↳ Teil ${part}/${parts} – ${cut(who, 60)} – ${cut(pack, 150)}`)];
  const desc = [note, names ? "**Item/Skill names:**\n" + names : ""].filter(Boolean).join("\n\n");
  const embed = {
    title: "🧩 Wiki-Screenshots",
    color: 0xd4a24c,
    fields: [
      { name: "Paket", value: cut(pack, 300), inline: false },
      { name: "Von", value: cut(who, 100), inline: true },
      { name: "Bilder", value: String(total), inline: true },
      { name: "Sprache", value: lang.toUpperCase(), inline: true }
    ],
    image: { url: `attachment://${imgs[0].name}` },
    footer: footerOf(ctx),
    timestamp: new Date().toISOString()
  };
  if (desc) embed.description = cut(desc, 3500);
  return [message(embed, imgs)];
}

const UNVERIFIED = { text: "Angabe aus dem Formular – nicht mit der Datenbank abgeglichen" };
const VERIFIED = { text: "Name aus der Freundesliste (angemeldet)" };
/* Ereignisse (übernommen/freigegeben/Kommentar/Antwort) meldet die Seite selbst: Der Name ist
   geprüft, das Ereignis selbst wird NICHT mit der Datenbank abgeglichen – maßgeblich ist die DB */
const EVENT_VERIFIED = { text: VERIFIED.text + " · Ereignis von der Seite gemeldet – nicht mit der Datenbank abgeglichen" };
async function buildWikiEvent(fd, files, ctx) {
  const kind = pick(fd, "kind", ["take", "release", "comment", "answer"]);
  const who = whoOf(fd, ctx, 1);
  const footer = ctx && ctx.who ? EVENT_VERIFIED : UNVERIFIED;
  const pack = field(fd, "pack", { min: 1, max: 300 });
  const pfad = kind === "release" ? "" : noTicks(field(fd, "pfad", { min: 1, max: 200 }));
  const ts = new Date().toISOString();
  if (kind === "take") return [message({ title: "🙋 Paket übernommen", color: 0x7fd99a, timestamp: ts, footer,
    fields: [{ name: "Paket", value: cut(pack, 300) }, { name: "Von", value: cut(who, 100), inline: true }, { name: "Pfad", value: "`" + pfad + "`", inline: true }] })];
  if (kind === "release") return [message({ title: "↩️ Paket freigegeben", color: 0xe6a23c, timestamp: ts, footer,
    fields: [{ name: "Paket", value: cut(pack, 300) }, { name: "Von", value: cut(who, 100), inline: true }] })];
  const text = field(fd, "text", { min: 3, max: 1000, line: false });
  if (kind === "comment") {
    const art = pick(fd, "art", WIKI_COMMENT_KINDS);
    const stelle = field(fd, "stelle", { max: 200 });
    return [message({ title: "💬 Wiki-Daten: " + art, color: 0x6aa9ff, timestamp: ts, footer,
      fields: [{ name: "Paket", value: cut(pack, 300) }, { name: "Von", value: cut(who, 100), inline: true }, { name: "Pfad", value: "`" + pfad + "`", inline: true },
        ...(stelle ? [{ name: "Bezug", value: cut(stelle, 200) }] : []), { name: "Text", value: cut(text, 1000) }] })];
  }
  const frage = field(fd, "frage", { min: 1, max: 600, line: false });
  return [message({ title: "❓ Antwort auf offene Frage", color: 0x6aa9ff, timestamp: ts, footer,
    fields: [{ name: "Paket", value: cut(pack, 300) }, { name: "Von", value: cut(who, 100), inline: true }, { name: "Pfad", value: "`" + pfad + "`", inline: true },
      { name: "Frage", value: cut(frage, 600) }, { name: "Antwort", value: cut(text, 1000) }] })];
}

async function buildWikiIcons(fd, files, ctx) {
  const who = whoOf(fd, ctx, 2);
  let rows;
  try { rows = JSON.parse(str(fd, "rows")); } catch { fail("invalid_rows"); }
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) fail("invalid_rows");
  const lines = rows.map(r => {
    if (!r || typeof r !== "object") fail("invalid_rows");
    const id = String(r.id || "");
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) fail("invalid_rows");
    const name = r.skip ? "" : oneLine(r.name).replace(/[*_`~|>]/g, "");
    if (!r.skip && ([...name].length < 1 || [...name].length > 80)) fail("invalid_rows");
    const src = r.src ? oneLine(r.src).replace(/[`*]/g, "") : "";
    if ([...src].length > 120) fail("invalid_rows");
    return `\`${id}\` → ${r.skip ? "🚫 **" + ICON_SKIP_TEXT + "**" : "**" + name + "**"}${src ? ` (${src})` : ""}`;
  });
  const chunks = []; let cur = "";
  lines.forEach(l => { if ((cur + "\n" + l).length > 3800) { chunks.push(cur); cur = l; } else cur = cur ? cur + "\n" + l : l; });
  if (cur) chunks.push(cur);
  if (chunks.length > 5) fail("invalid_rows");
  return chunks.map((c, i) => message({
    title: "🖼️ Icon-Namen" + (chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : ""), color: 0xe0b852, description: c,
    fields: [{ name: "Von", value: cut(who, 100), inline: true }, { name: "Anzahl", value: String(rows.length), inline: true }],
    footer: footerOf(ctx), timestamp: new Date().toISOString()
  }));
}

async function buildTranslation(fd, files, ctx) {
  const who = whoOf(fd, ctx, 1);
  let data;
  try { data = JSON.parse(await files[0].text()); } catch { fail("bad_file"); }
  if (!data || typeof data !== "object" || !Array.isArray(data.items) || !data.items.length || data.items.length > 3000) fail("bad_file");
  const langs = Array.isArray(data.sprachen) ? data.sprachen.filter(l => NAME_LANGS.includes(l)) : [];
  // Nur bekannte Felder übernehmen – die Datei wird neu geschrieben, nicht durchgereicht
  const items = data.items.map(it => {
    if (!it || typeof it !== "object" || !/^[A-Za-z0-9_-]{1,40}$/.test(String(it.id || ""))) fail("bad_file");
    const out = { id: String(it.id) };
    NAME_LANGS.forEach(l => {
      const e = it[l]; if (!e || typeof e !== "object") return;
      const alt = oneLine(e.alt || ""), neu = oneLine(e.neu || "");
      if ([...alt].length > 120 || [...neu].length > 120) fail("bad_file");
      if (neu) out[l] = { alt, neu };
      else if (e.bestaetigt === true) out[l] = { alt, bestaetigt: true };
    });
    return out;
  });
  const now = new Date().toISOString();
  const clean = { tool: "Origins2 Helper – Item-Namen", version: 1, von: who, datum: now, spracheSeite: SITE_LANGS.includes(data.spracheSeite) ? data.spracheSeite : "de", sprachen: langs, anzahl: items.length, items };
  const safe = who.replace(/[^\wäöüÄÖÜß-]+/g, "_").slice(0, 30) || "helfer";
  const name = `item-namen_${safe}_${now.slice(0, 10)}.json`;
  const cnt = (l, k) => items.filter(x => x[l] && x[l][k]).length;
  const preview = items.filter(x => NAME_LANGS.some(l => x[l] && x[l].neu)).slice(0, 12).map(x =>
    NAME_LANGS.filter(l => x[l] && x[l].neu).map(l => `\`${x.id}\` ${l.toUpperCase()}: ${(x[l].alt || "–").replace(/[*`]/g, "")} → **${x[l].neu.replace(/[*`]/g, "")}**`).join("\n")).join("\n");
  return [message({
    title: "🌐 Item-Namen-Übersetzung", color: 0x4f9dde,
    description: cut(preview || "Nur Bestätigungen (siehe Datei).", 3800),
    fields: [
      { name: "Von", value: cut(who, 100), inline: true },
      { name: "Einträge", value: String(items.length), inline: true },
      { name: "Sprachen", value: langs.map(l => l.toUpperCase()).join(", ") || "–", inline: true },
      { name: "Neu", value: NAME_LANGS.map(l => `${l.toUpperCase()} ${cnt(l, "neu")}`).join(" · "), inline: false },
      { name: "Bestätigt", value: NAME_LANGS.map(l => `${l.toUpperCase()} ${cnt(l, "bestaetigt")}`).join(" · "), inline: false }
    ],
    footer: { text: footerOf(ctx).text + " · Datei im Anhang – zum Übernehmen an Claude geben" },
    timestamp: now
  }, [{ blob: new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" }), name }])];
}


/* =====================================================================
   Anmeldung der Freunde (Supabase Auth)
   ---------------------------------------------------------------------
   1) Token-Signatur lokal prüfen: nur ES256/RS256 mit Schlüssel aus dem
      JWKS des Projekts (<SUPABASE_URL>/auth/v1/.well-known/jwks.json).
      HS256 (alte Projekte) nur mit SUPABASE_LEGACY_HS256 = "1" – dann
      prüft der Supabase-Auth-Server das Token; ein JWT-Secret liegt NIE
      im Worker. alg "none" und alles andere: abgelehnt.
   2) Claims streng: iss, aud = authenticated, role = authenticated, exp,
      iat/nbf nicht in der Zukunft, sub als UUID, keine anonyme Sitzung.
   3) Freundesliste LIVE: RPC freund_profil mit dem Token des Nutzers.
      Supabase nicht erreichbar → 503 (fail closed), kein Freund → 403.
   ===================================================================== */
const JWT_ALGS = { ES256: { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256", kty: "EC" },
                   RS256: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", kty: "RSA" } };
const JWKS_TTL_MS = 10 * 60 * 1000, JWKS_RETRY_MS = 30 * 1000, AUTH_TIMEOUT_MS = 5000, SKEW_S = 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let JWKS = { base: "", keys: new Map(), at: 0, forcedAt: 0 };
let JWKS_LOADING = null;   // { base, force, promise }: gleichzeitige Abrufe teilen sich eine Anfrage

const b64uBytes = s => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const b64uJson = s => JSON.parse(new TextDecoder().decode(b64uBytes(s)));
const supaBase = env => String(env.SUPABASE_URL || "").replace(/\/+$/, "");

async function loadJwks(base, force) {
  const now = Date.now();
  // force (unbekannte kid): höchstens alle 30 s außer der Reihe nachladen
  if (JWKS.base === base && (force ? now - JWKS.forcedAt < JWKS_RETRY_MS : now - JWKS.at < JWKS_TTL_MS)) return JWKS.keys;
  if (JWKS_LOADING && JWKS_LOADING.base === base && (JWKS_LOADING.force || !force)) return JWKS_LOADING.promise;
  const promise = fetchJwks(base, force, now);
  JWKS_LOADING = { base, force, promise };
  try { return await promise; } finally { if (JWKS_LOADING && JWKS_LOADING.promise === promise) JWKS_LOADING = null; }
}
async function fetchJwks(base, force, now) {
  const res = await fetch(base + "/auth/v1/.well-known/jwks.json", { signal: AbortSignal.timeout(AUTH_TIMEOUT_MS) });
  if (!res.ok) throw new Error("jwks");
  const data = await res.json();
  const keys = new Map();
  for (const k of (data && Array.isArray(data.keys) ? data.keys : [])) {
    const alg = k.alg || (k.kty === "EC" ? "ES256" : k.kty === "RSA" ? "RS256" : "");
    const spec = JWT_ALGS[alg];
    if (!spec || !k.kid || k.kty !== spec.kty || (k.use && k.use !== "sig") || (spec.namedCurve && k.crv !== spec.namedCurve)) continue;
    try {
      const { kid, alg: _a, use: _u, key_ops: _o, ext: _e, ...jwk } = k;
      const key = await crypto.subtle.importKey("jwk", jwk, spec.namedCurve ? { name: spec.name, namedCurve: spec.namedCurve } : { name: spec.name, hash: spec.hash }, false, ["verify"]);
      keys.set(kid, { alg, key });
    } catch {}
  }
  JWKS = { base, keys, at: now, forcedAt: force ? now : (JWKS.base === base ? JWKS.forcedAt : 0) };
  return keys;
}

function claimsOk(p, base) {
  const now = Math.floor(Date.now() / 1000);
  if (!p || typeof p !== "object") return false;
  if (p.iss !== base + "/auth/v1") return false;
  const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
  if (!aud.includes("authenticated")) return false;
  if (p.role !== "authenticated") return false;
  if (typeof p.exp !== "number" || p.exp <= now) return false;
  if (typeof p.iat === "number" && p.iat > now + SKEW_S) return false;
  if (typeof p.nbf === "number" && p.nbf > now + SKEW_S) return false;
  if (typeof p.sub !== "string" || !UUID_RE.test(p.sub)) return false;
  if (p.is_anonymous === true) return false;
  return true;
}

/* Liefert die geprüften Claims oder null */
async function verifyToken(token, env) {
  const base = supaBase(env);
  if (typeof token !== "string" || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(x => !/^[A-Za-z0-9_-]+$/.test(x))) return null;
  let head, payload;
  try { head = b64uJson(parts[0]); payload = b64uJson(parts[1]); } catch { return null; }
  if (!head || typeof head.alg !== "string") return null;
  if (!claimsOk(payload, base)) return null;

  const spec = JWT_ALGS[head.alg];
  if (spec) {
    if (typeof head.kid !== "string") return null;
    let keys = await loadJwks(base, false);
    if (!keys.has(head.kid)) keys = await loadJwks(base, true);     // Schlüsselwechsel: einmal neu laden
    const k = keys.get(head.kid);
    if (!k || k.alg !== head.alg) return null;
    const ok = await crypto.subtle.verify(spec.namedCurve ? { name: spec.name, hash: spec.hash } : { name: spec.name },
      k.key, b64uBytes(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    return ok ? payload : null;
  }
  if (head.alg === "HS256" && env.SUPABASE_LEGACY_HS256 === "1") {
    // Altes Verfahren: Signatur prüft der Supabase-Auth-Server (kein Secret im Worker)
    const res = await fetch(base + "/auth/v1/user", { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token }, signal: AbortSignal.timeout(AUTH_TIMEOUT_MS) });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) throw new Error("auth_unavailable");
    const u = await res.json().catch(() => null);
    return u && u.id === payload.sub ? payload : null;
  }
  return null;
}

async function checkFriend(request, env) {
  const base = supaBase(env);
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)) return { error: "not_open", status: 503 };
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(String(env.SUPABASE_PUBLISHABLE_KEY || ""))) return { error: "not_open", status: 503 };
  const m = (request.headers.get("Authorization") || "").match(/^Bearer ([^\s]+)$/);
  if (!m) return { error: "auth_required", status: 401 };
  let claims;
  try { claims = await verifyToken(m[1], env); } catch { return { error: "auth_unavailable", status: 503 }; }
  if (!claims) return { error: "auth_invalid", status: 401 };
  let res;
  try {
    res = await fetch(base + "/rest/v1/rpc/freund_profil", { method: "POST", body: "{}", signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + m[1], "Content-Type": "application/json" } });
  } catch { return { error: "auth_unavailable", status: 503 }; }
  if (res.status === 401 || res.status === 403) return { error: "auth_invalid", status: 401 };
  if (!res.ok) return { error: "auth_unavailable", status: 503 };
  const prof = await res.json().catch(() => undefined);
  if (prof === null) return { error: "no_access", status: 403 };
  const name = prof && typeof prof.anzeigename === "string" ? oneLine(prof.anzeigename) : "";
  if ([...name].length < 2 || [...name].length > 40) return { error: "auth_unavailable", status: 503 };
  return { sub: claims.sub, name };
}


/* =====================================================================
   Discord
   ===================================================================== */
async function sendDiscord(hook, { payload, files }) {
  let init;
  if (files && files.length) {
    const body = new FormData();
    body.append("payload_json", JSON.stringify(payload));
    files.forEach((f, i) => body.append(`files[${i}]`, f.blob, f.name));
    init = { method: "POST", body };
  } else {
    init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) };
  }
  try {
    const res = await fetch(hook, { ...init, signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS) });
    if (res.status === 429) {
      let wait = 2; try { wait = Math.min(30, Math.max(1, Math.ceil((await res.json()).retry_after || 2))); } catch {}
      return { ok: false, status: 429, retryAfter: wait };
    }
    return { ok: res.ok, status: res.status };
  } catch { return { ok: false, status: 0 }; }
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
