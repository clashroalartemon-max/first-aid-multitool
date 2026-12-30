"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const journalKey = "pp-classroom-v1", boardKey = "pp-live-classroom-v1";
const title = "Синтетическое занятие для проверки двух вкладок";

async function settled(page){await page.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending!=="true");}

async function durable(page) {
  return page.evaluate(([journal, board]) => ({
    journal: localStorage.getItem(journal),
    board: localStorage.getItem(board)
  }), [journalKey, boardKey]);
}

function scores(snapshot) {
  return JSON.parse(snapshot.journal).sessions[0].students[0].scores;
}

async function backupAfterRestoredRead(browser, temporaryConsent) {
  const context = await browser.newContext({ locale: "ru-RU", acceptDownloads: true, serviceWorkers: "block" });
  try {
    await context.addInitScript(({ journalKey, temporaryConsent }) => {
      const storageGet = Storage.prototype.getItem, storageSet = Storage.prototype.setItem;
      const anchorClick = HTMLAnchorElement.prototype.click;
      window.__quotaFixture = { denyRead: false, anchorDownloads: 0 };
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && key === journalKey && window.__quotaFixture.denyRead) {
          throw new DOMException("Test read denied", "SecurityError");
        }
        return storageGet.apply(this, arguments);
      };
      Storage.prototype.setItem = function (key) {
        if (this === localStorage && (key === journalKey || (temporaryConsent && key === "pp-classroom-consent"))) {
          throw new DOMException("Test storage quota reached", "QuotaExceededError");
        }
        return storageSet.apply(this, arguments);
      };
      HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute("download")) window.__quotaFixture.anchorDownloads++;
        return anchorClick.call(this);
      };
    }, { journalKey, temporaryConsent });

    const page = await context.newPage();
    await page.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" });
    await page.check("#pc-consent"); await settled(page);
    await page.fill("#pc-group", "QA");
    await page.fill("#pc-title", "Временная запись для проверки восстановления");
    await page.click("#pc-session-form button"); await settled(page);
    await page.fill("#pc-student-code", "QA-03");
    await page.click("#pc-student-form button"); await settled(page);
    await page.selectOption("#pc-score-0-0", "2"); await settled(page);
    assert.equal(await page.inputValue("#pc-score-0-0"), "2");
    assert.equal((await durable(page)).journal, null);
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-classroom-consent")), temporaryConsent ? null : "1");
    assert.equal(await page.evaluate(() => window.PP_CLASSROOM_APP.isTemporary()), true);

    await page.evaluate(() => { window.__quotaFixture.denyRead = true; });
    await page.selectOption("#pc-score-0-1", "1"); await settled(page);
    assert.equal(await page.inputValue("#pc-score-0-1"), "");
    await page.click("#pc-export-json");
    assert.equal(await page.evaluate(() => window.__quotaFixture.anchorDownloads), 0);
    await page.evaluate(() => { window.__quotaFixture.denyRead = false; });

    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#pc-export-json")]);
    assert.equal(download.suggestedFilename(), "zhurnal-praktiki-backup.json");
    const stream = await download.createReadStream(), chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const copy = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.deepEqual(copy.sessions[0].students[0].scores, [2, null, null, null, null]);
    assert.equal((await durable(page)).journal, null);
    await page.selectOption("#pc-score-0-1", "1"); await settled(page);
    assert.equal(await page.inputValue("#pc-score-0-1"), "", "restored reads permit backup, not stale writes");
    console.log("Restored reads recover the accepted temporary JSON backup without enabling writes:", temporaryConsent ? "temporary consent" : "durable consent");
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const context = await browser.newContext({ locale: "ru-RU", serviceWorkers: "block" });
    try {
      const origin = new URL(base).origin;
      await context.route(/^https?:\/\//, route =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const a = await context.newPage(), b = await context.newPage(), errors = [];
      for (const page of [a, b]) {
        page.setDefaultTimeout(10000);
        page.on("pageerror", error => errors.push(error.message));
      }
      await a.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" });
      await a.check("#pc-consent"); await settled(a);
      await a.fill("#pc-group", "QA");
      await a.fill("#pc-title", title);
      await a.click("#pc-session-form button"); await settled(a);
      await a.fill("#pc-student-code", "QA-01");
      await a.click("#pc-student-form button"); await settled(a);
      await a.click("#pc-live-create");
      assert.ok(JSON.parse((await durable(a)).board).runs.length > 0, "linked board must be durable");

      await b.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" });
      await b.locator("#pc-score-0-0").waitFor();
      assert.match(await b.locator("#pc-current").innerText(), /Синтетическое занятие/);
      assert.deepEqual(scores(await durable(a)), [null, null, null, null, null]);

      await a.selectOption("#pc-score-0-0", "2"); await settled(a);
      await a.fill("#pc-student-code", "QA-02");
      await a.click("#pc-student-form button"); await settled(a);
      await a.waitForFunction(k=>(localStorage.getItem(k)||"").includes("QA-02"),boardKey);
      const latest = await durable(a);
      assert.deepEqual(scores(latest), [2, null, null, null, null]);
      assert.match(latest.board, /QA-02/, "new participant must reach the linked board");
      assert.equal(await b.inputValue("#pc-score-0-0"), "", "second tab has the stale course snapshot");

      await b.selectOption("#pc-score-0-1", "1"); await settled(b);
      assert.deepEqual(await durable(b), latest, "stale grade must not overwrite journal or linked board bytes");
      assert.equal(await b.inputValue("#pc-score-0-1"), "", "unsaved grade must not appear accepted");
      const warning = b.locator("#pc-conflict-status");
      await warning.waitFor();
      assert.match(await warning.innerText(), /Изменение не сохранено.*Обновите страницу/);

      await b.fill("#pc-student-code", "QA-DRAFT");
      await b.click("#pc-student-form button"); await settled(b);
      assert.equal(await b.inputValue("#pc-student-code"), "QA-DRAFT", "retain the unsubmitted form draft");
      let staleDialogs = 0;
      const staleDialogListener = async dialog => { staleDialogs++; await dialog.dismiss(); };
      b.on("dialog", staleDialogListener);
      await b.click("#pc-delete-session"); await settled(b);
      await b.click("#pc-consent"); await settled(b);
      assert.equal(staleDialogs, 0, "stale destructive actions are blocked before confirmation");
      assert.equal(await b.isChecked("#pc-consent"), true, "stale opt-out is rejected without side effects");
      assert.deepEqual(await durable(b), latest, "stale delete and opt-out must retain exact journal and board bytes");
      assert.doesNotMatch(await b.innerText("#pc-status"), /удалён|добавлен|сохранены/);

      // Recovery is a deliberate reload of the retained unsent QA-DRAFT.
      // Do not let the earlier stale destructive-confirm dismiss handler
      // cancel this genuine native beforeunload guard.
      b.off("dialog", staleDialogListener);
      const reloadDialogs = [];
      const intentionalReload = async dialog => {
        reloadDialogs.push(dialog.type());
        if(dialog.type()==="beforeunload")await dialog.accept();
        else await dialog.dismiss();
      };
      b.on("dialog", intentionalReload);
      try { await b.reload({ waitUntil: "domcontentloaded" }); }
      finally { b.off("dialog", intentionalReload); }
      assert.deepEqual(reloadDialogs,["beforeunload"],"intentional reload explicitly accepts only the native unsent draft guard");
      await b.locator("#pc-score-0-0").waitFor();
      assert.deepEqual(await durable(b),latest,"intentional reload keeps accepted journal and board bytes exact");
      assert.equal(await b.inputValue("#pc-student-code"),"","explicitly discarded unsent draft is not replayed after reload");
      assert.equal(await b.inputValue("#pc-score-0-0"), "2");
      assert.match(await b.locator("#pc-roster").innerText(), /QA-02/);
      await b.selectOption("#pc-score-0-1", "1"); await settled(b);
      assert.deepEqual(scores(await durable(b)), [2, 1, null, null, null]);
      // Revocation in a refreshed tab must hide the old view in the other tab.
      await a.reload({ waitUntil: "domcontentloaded" });
      await a.locator("#pc-score-0-0").waitFor();
      await b.focus("#pc-score-0-1");
      const confirmation = a.waitForEvent("dialog").then(dialog => dialog.accept());
      await Promise.all([confirmation, a.click("#pc-consent")]);await settled(a);
      await b.locator("#pc-conflict-status").waitFor();
      assert.match(await b.locator("#pc-conflict-status").innerText(), /Сохранение журнала отключено/);
      assert.equal(await b.locator("#pc-workspace").isVisible(), false);
      assert.equal(await b.locator("#pc-live-workspace").isVisible(), false);
      assert.equal(await b.locator("#pc-export-json").isVisible(), false);
      assert.equal(await b.locator("#pc-print").isVisible(), false);
      assert.equal(await b.evaluate(() => document.activeElement.id), "pc-conflict-status");
      assert.deepEqual(await durable(b), { journal: null, board: null });
      // If browser deletion fails, do not claim success or delete the linked board.
      await a.reload({ waitUntil: "domcontentloaded" });
      await a.check("#pc-consent"); await settled(a);
      await a.fill("#pc-group", "QA");
      await a.fill("#pc-title", title);
      await a.click("#pc-session-form button"); await settled(a);
      await a.fill("#pc-student-code", "QA-02");
      await a.click("#pc-student-form button"); await settled(a);
      await a.click("#pc-live-create");
      const deletionBefore = await durable(a);
      async function denyRemoval(key) {
        await a.evaluate(key => {
          if (!window.__testNativeRemove) window.__testNativeRemove = Storage.prototype.removeItem;
          const original = window.__testNativeRemove;
          Storage.prototype.removeItem = function (entry) {
            if (this === localStorage && entry === key) throw new DOMException("Test removal denied", "SecurityError");
            return original.apply(this, arguments);
          };
        }, key);
        const confirmDelete = a.waitForEvent("dialog").then(dialog => dialog.accept());
        await Promise.all([confirmDelete, a.click("#pc-consent")]);await settled(a);
      }
      await denyRemoval("pp-classroom-consent");
      assert.deepEqual(await durable(a), deletionBefore);
      assert.equal(await a.isChecked("#pc-consent"), true);
      assert.match(await a.locator("#pc-status").innerText(), /не разрешил отключить.*не удалён/);
      await denyRemoval(journalKey);
      assert.deepEqual(await durable(a), deletionBefore);
      assert.equal(await a.evaluate(() => localStorage.getItem("pp-classroom-consent")), null);
      assert.equal(await a.isChecked("#pc-consent"), false);
      assert.equal(await a.locator("#pc-workspace").isVisible(), false);
      assert.match(await a.locator("#pc-status").innerText(), /остался в хранилище.*Само обновление ничего не удаляет/);
      assert.deepEqual(errors, []);
      console.log("Journal stale-tab guard: no overwrite or board pruning, draft retained, reload works, revocation hides reports, and partial deletion is reported truthfully.");
    } finally { await context.close(); }
    await backupAfterRestoredRead(browser, false);
    await backupAfterRestoredRead(browser, true);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
