/* Fehlerberichte für Browsertests (QA-Pipeline, REL-02).
   Nur aktiv mit E2E_ARTIFACTS=<Ordner> (in der CI gesetzt, lokal aus): jeder Browser-Kontext
   zeichnet einen Playwright-Trace auf. Schlägt ein Test fehl, landen im Ordner
     <Test>-<n>.png   Screenshot jeder noch offenen Seite
     <Test>-<n>.zip   Trace (ansehen: npx playwright show-trace <Datei> oder trace.playwright.dev)
   Bestandene Tests hinterlassen nichts. */
import { afterEach } from "node:test";
import { mkdirSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const DIR = process.env.E2E_ARTIFACTS;
let seq = 0;
let live = [];   // Kontexte (offen oder im laufenden Test geschlossen) seit dem letzten Testende

export function instrument(browser) {
  if (!DIR || !browser) return browser;
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const ctx = await newContext(...args);
    await ctx.tracing.start({ screenshots: true, snapshots: true });
    const entry = { ctx, open: true, trace: null };
    live.push(entry);
    const close = ctx.close.bind(ctx);
    ctx.close = async (...a) => {
      if (entry.open) {
        entry.open = false;
        entry.trace = join(tmpdir(), `e2e-${process.pid}-${++seq}.zip`);
        await ctx.tracing.stop({ path: entry.trace }).catch(() => { entry.trace = null; });
      }
      return close(...a);
    };
    return ctx;
  };
  return browser;
}

if (DIR) afterEach(async t => {
  const entries = live;
  // offene Kontexte eines bestandenen Tests (über mehrere Tests geteilt) laufen weiter
  live = t.passed ? entries.filter(e => e.open) : [];
  if (t.passed) { for (const e of entries) if (e.trace) rmSync(e.trace, { force: true }); return; }
  mkdirSync(DIR, { recursive: true });
  const name = String(t.fullName || t.name).replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 120);
  let n = 0;
  for (const e of entries) {
    n++;
    if (e.open) {
      let k = 0;
      for (const page of e.ctx.pages())
        await page.screenshot({ path: join(DIR, `${name}-${n}${k++ ? "-" + k : ""}.png`), fullPage: true }).catch(() => {});
      await e.ctx.tracing.stop({ path: join(DIR, `${name}-${n}.zip`) }).catch(() => {});
      e.open = false;
      await e.ctx.close().catch(() => {});
    } else if (e.trace) {
      copyFileSync(e.trace, join(DIR, `${name}-${n}.zip`));
      rmSync(e.trace, { force: true });
    }
  }
});
