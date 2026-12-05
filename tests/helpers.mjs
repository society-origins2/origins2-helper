/* Gemeinsame Hilfen für die Tests des Formular-Workers.
   Discord wird NIE wirklich aufgerufen: globalThis.fetch wird durch einen
   simulierten Webhook ersetzt, der alle Sendungen mitschreibt. */

export const ORIGIN = "https://society-origins2.github.io";
export const HOOKS = {
  WEBHOOK_FEEDBACK: "https://discord.com/api/webhooks/111/test-feedback",
  WEBHOOK_HELPER: "https://discord.com/api/webhooks/222/test-helper",
  WEBHOOK_PROMOTER: "https://discord.com/api/webhooks/333/test-promoter",
  WEBHOOK_WIKI: "https://discord.com/api/webhooks/444/test-wiki",
  WEBHOOK_TRANSLATION: "https://discord.com/api/webhooks/555/test-translation"
};
export const ENV = { ...HOOKS, ALLOWED_ORIGINS: ORIGIN, FEEDBACK_OPEN: "1", FRIENDS_OPEN: "1" };

/* Simulierter Discord-Webhook */
export const TURNSTILE_OK = "gueltiges-test-token";
export const TURNSTILE_HOST = "society-origins2.github.io";
/* turnstile: undefined = Standard (gültig nur für TURNSTILE_OK), "down" = Cloudflare nicht erreichbar,
   oder Funktion(v) → true/false bzw. ein eigenes siteverify-Ergebnis */
export function mockDiscord(respond = () => new Response(null, { status: 204 }), { turnstile, hostname = TURNSTILE_HOST } = {}) {
  const calls = [];
  const verifications = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    // simulierte Turnstile-Prüfung (Cloudflare siteverify)
    if (String(url).startsWith("https://challenges.cloudflare.com/turnstile/")) {
      const v = { secret: init.body.get("secret"), response: init.body.get("response"), remoteip: init.body.get("remoteip") };
      verifications.push(v);
      if (turnstile === "down") throw new Error("down");
      const r = turnstile ? turnstile(v) : v.response === TURNSTILE_OK;
      const result = typeof r === "object" ? r
        : r ? { success: true, hostname, action: "forms", challenge_ts: new Date().toISOString() }
        : { success: false, "error-codes": ["invalid-input-response"] };
      return new Response(JSON.stringify(result), { status: 200 });
    }
    const call = { url: String(url), payload: null, files: [] };
    if (init.body instanceof FormData) {
      call.payload = JSON.parse(init.body.get("payload_json"));
      for (const [k, v] of init.body.entries()) {
        if (k.startsWith("files[")) call.files.push({ field: k, name: v.name, type: v.type, size: v.size, text: v.type === "application/json" ? await v.text() : null });
      }
    } else {
      call.payload = JSON.parse(init.body);
    }
    calls.push(call);
    return respond(call, calls.length);
  };
  return { calls, verifications, restore: () => { globalThis.fetch = original; } };
}

let ipCounter = 0;
export const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

export function makeRequest(form, fields = {}, files = [], { origin = ORIGIN, ip = freshIp(), elapsed = 60000 } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) v.forEach(x => fd.append(k, String(x)));
    else if (v !== undefined) fd.append(k, String(v));
  }
  if (elapsed !== null) fd.append("_elapsed", String(elapsed));
  files.forEach(f => fd.append("files", f, f.name));
  const headers = { "CF-Connecting-IP": ip };
  if (origin) headers.Origin = origin;
  return new Request("https://forms.example.workers.dev/submit/" + form, { method: "POST", body: fd, headers });
}

/* Testbilder: nur die Datei-Signatur zählt */
const SIG = {
  png: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
  jpg: [0xFF, 0xD8, 0xFF, 0xE0],
  gif: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
  webp: [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]
};
export function image(kind = "png", name = "bild." + kind, size = 2048) {
  const bytes = new Uint8Array(size);
  bytes.set(SIG[kind]);
  return new File([bytes], name, { type: "image/" + (kind === "jpg" ? "jpeg" : kind) });
}
export function fakeImage(name = "virus.png", text = "<script>alert(1)</script>") {
  return new File([text], name, { type: "image/png" });
}
export async function body(res) { return JSON.parse(await res.text()); }

export const VALID = {
  feedback: { type: "bug", area: "upp-rechner", text: "Der Rechner zeigt falsche Werte an.", discord: "tester", page: "society-origins2.github.io/#upp-rechner", device: "Chrome · Windows · 1440×900", lang: "de" },
  promoter: { ingame: "Krieger", discord: "krieger_dc", url: "https://kick.com/krieger", code: "krieger1", lang: "de" },
  helper: { ingame: "Schami", discord: "schami_dc", age: "18+", since: "Server-Start", level: "120", time: "2–5 Std.", guild: "society", about: "Ich helfe gern.", tasks: ["data", "testing"], langs: ["Deutsch", "English"], consent: "1", lang: "en" },
  wikiUpload: { who: "Akrios", pack: "Bosse › Normal", note: "Alles drauf", names: "", lang: "de", consent: "1", part: 1, parts: 1, total: 1, offset: 0 }
};
