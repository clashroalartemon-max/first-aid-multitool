"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const journalKey = "pp-classroom-v1", consentKey = "pp-classroom-consent", languageKey = "pp-lang";
const fixtures = [
  { lang: "ru", next: "en", deny: journalKey, records: true, blocked: true, copy: true, warning: /Резервная копия JSON/ },
  { lang: "en", next: "zh", deny: consentKey, records: true, blocked: true, warning: /choose JSON backup/ },
  { lang: "zh", next: "en", deny: journalKey, records: true, blocked: true, warning: /JSON 备份/ },
  { lang: "ru", next: "en", deny: consentKey, records: false, blocked: false },
  { lang: "ru", next: "en", deny: "pp-classroom-active", records: true, blocked: false },
  { lang: "en", next: "zh", deny: languageKey, records: true, blocked: true, warning: /^The setting could not be confirmed\. The page language has not changed\.$/ }
];

async function settled(page){await page.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");}
async function summary(page) {
  return page.evaluate(([journal, consent, language]) => {
    const app = window.PP_CLASSROOM_APP;
    const state = app.getState();
    return {
      document: window.__teacherLanguageFixture,
      temporary: app.isTemporary(),
      records: state.sessions.length,
      score: state.sessions[0]?.students[0]?.scores[0] ?? null,
      bytes: [journal, consent, language].map(key => localStorage.getItem(key))
    };
  }, [journalKey, consentKey, languageKey]);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const fixture of fixtures) {
      const context = await browser.newContext({ locale: "ru-RU", acceptDownloads: true, serviceWorkers: "block" });
      try {
        const origin = new URL(base).origin;
        await context.route(/^https?:\/\//, route =>
          new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        await context.addInitScript(({ lang, deny, languageKey, origin }) => {
          if (window !== top || location.origin !== origin) return;
          const set = Storage.prototype.setItem;
          if (!sessionStorage.getItem("teacher-language-fixture")) {
            set.call(localStorage, languageKey, lang);
            sessionStorage.setItem("teacher-language-fixture", "1");
            window.__teacherLanguageFixture = "original";
          }
          Storage.prototype.setItem = function (key) {
            if (this === localStorage && key === deny) throw new DOMException("Test write denial", "QuotaExceededError");
            return set.apply(this, arguments);
          };
        }, { lang: fixture.lang, deny: fixture.deny, languageKey, origin });

        const page = await context.newPage(), errors = [];
        page.setDefaultTimeout(10000);
        page.on("pageerror", error => errors.push(error.message));
        await page.goto(base + "/teachers.html", { waitUntil: "load" });
        await page.waitForFunction(lang => window.PP_CLASSROOM_APP && document.documentElement.lang === lang, fixture.lang);
        await page.check("#pc-consent");await settled(page);
        if (fixture.records) {
          await page.fill("#pc-group", "QA");
          await page.fill("#pc-title", "Синтетическое занятие");
          await page.click("#pc-session-form button");await settled(page);
          await page.fill("#pc-student-code", "QA-LANG-01");
          await page.click("#pc-student-form button");await settled(page);
          await page.selectOption("#pc-score-0-0", "2");await settled(page);
        }
        const before = await summary(page);
        assert.equal(before.records, fixture.records ? 1 : 0);
        assert.equal(before.score, fixture.records ? 2 : null);
        assert.equal(before.temporary, [journalKey, consentKey].includes(fixture.deny));
        const picker = page.locator("[data-lang-select]");
        assert.equal(await picker.inputValue(), fixture.lang);
        await picker.focus();

        if (fixture.blocked) {
          await picker.selectOption(fixture.next);
          await page.waitForFunction(pattern => new RegExp(pattern).test(document.getElementById("pc-status").textContent), fixture.warning.source);
          assert.equal(await picker.inputValue(), fixture.lang);
          assert.equal(await page.evaluate(() => document.documentElement.lang), fixture.lang);
          assert.equal(await picker.evaluate(el => document.activeElement === el), true);
          const warning = page.locator("#pc-status");
          assert.match(await warning.textContent(), fixture.warning);
          assert.equal(await warning.getAttribute("data-state"), "warning");
          assert.deepEqual(await summary(page), before, "same document, accepted records and durable preference bytes retained");
          if (fixture.copy) {
            const [file] = await Promise.all([page.waitForEvent("download"), page.click("#pc-export-json")]);
            assert.equal(file.suggestedFilename(), "zhurnal-praktiki-backup.json");
            const stream = await file.createReadStream(), chunks = [];
            for await (const chunk of stream) chunks.push(chunk);
            const copy = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            assert.deepEqual(copy.sessions[0].students[0].scores, [2, null, null, null, null]);
            assert.deepEqual(await summary(page), before, "backup does not reload or change the journal");
          }
        } else {
          const loaded = page.waitForEvent("framenavigated", { predicate: frame => frame === page.mainFrame() });
          await picker.selectOption(fixture.next);
          await loaded;
          await page.waitForFunction(lang => window.PP_CLASSROOM_APP && document.documentElement.lang === lang, fixture.next);
          const after = await summary(page);
          assert.equal(after.document, undefined);
          assert.equal(after.records, fixture.records ? 1 : 0);
          assert.equal(after.score, fixture.records ? 2 : null);
          assert.deepEqual(after.bytes, [before.bytes[0], before.bytes[1], fixture.next]);
        }
        assert.deepEqual(errors, []);
        console.log("Language picker:", fixture.lang + "→" + fixture.next, fixture.deny,
          fixture.blocked ? "held with warning" : "allowed");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
