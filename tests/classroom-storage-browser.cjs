"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const protocol = "pp-teacher-protocol-v1", history = "pp-learner-history-v1";
const checkpoint = "pp-learner-checkpoint-v1";

// Keep a separate reader for assertions, even when the app is denied access.
async function fixture(browser, key, lang, raw, denyRead = false) {
  const page = await browser.newPage({ serviceWorkers: "block", reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ key, lang, raw, denyRead }) => {
    localStorage.setItem("pp-lang", lang);
    if (!sessionStorage.getItem("test-seeded")) {
      if (raw !== null) localStorage.setItem(key, raw);
      sessionStorage.setItem("test-seeded", "1");
    }
    const { getItem, setItem } = Storage.prototype;
    const test = window.storageTest = {
      denyRead, denyWrite: false, writes: 0, prints: 0,
      raw: () => getItem.call(localStorage, key),
      replace: value => setItem.call(localStorage, key, value)
    };
    const denial = sessionStorage.getItem("test-denial");
    if (denial) test[denial] = true;
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === key && test.denyRead) throw new DOMException("Test", "SecurityError");
      return getItem.apply(this, arguments);
    };
    Storage.prototype.setItem = function (k) {
      if (this === localStorage && k === key) {
        test.writes++;
        if (test.denyWrite) throw new DOMException("Test", "QuotaExceededError");
      }
      return setItem.apply(this, arguments);
    };
    window.print = () => { if (document.body.classList.contains("print-protocol")) test.prints++; };
  }, { key, lang, raw, denyRead });
  return { page, errors };
}
async function stored(page) { return page.evaluate(() => window.storageTest.raw()); }
async function replace(page, value) { await page.evaluate(v => window.storageTest.replace(v), value); }
async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
  return fs.readFile(await file.path(), "utf8");
}

const org = '[data-protocol="org"]', status = "#tp-protocol-status";
const saved = { org: "QA", place: "", group: "", pre: "", post: "", delta: "", notes: "Учебная запись", teacher: "", signed: "" };
async function openProtocol(page, base) {
  await page.goto(base + "/teachers.html");
  await page.selectOption("#pc-jump", "tp-protocol");
}
async function print(page) {
  const before = await page.evaluate(() => window.storageTest.prints);
  await page.click("#tp-print-protocol");
  assert.equal(await page.evaluate(() => window.storageTest.prints), before + 1);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  assert.equal(await page.locator("body.print-protocol").count(), 0);
}

async function damagedProtocol(browser, base, lang, raw, denied = false) {
  const { page, errors } = await fixture(browser, protocol, lang, raw, denied);
  try {
    await openProtocol(page, base);
    assert.match(await page.innerText(status), { ru: /протокол/i, en: /protocol/i, zh: /记录/ }[lang]);
    assert.equal(await page.isDisabled("#tp-clear-protocol"), true);
    assert.equal(await page.isVisible("#tp-recover-protocol"), !denied);
    await print(page);
    if (denied) await page.evaluate(() => { window.storageTest.denyRead = false; });
    await page.fill(org, "Unsaved draft");
    await page.dispatchEvent(org, "change");
    await page.dispatchEvent("#tp-clear-protocol", "click");
    await print(page);
    await page.selectOption("[data-lang-select]", lang === "en" ? "zh" : "en");
    assert.equal(await page.inputValue("[data-lang-select]"), lang);
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-lang")), lang);
    assert.equal(await page.inputValue(org), "Unsaved draft");
    if (!denied) assert.equal(await download(page, "#tp-recover-protocol"), raw);
    assert.equal(await stored(page), raw);
    assert.equal(await page.evaluate(() => window.storageTest.writes), 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

async function normalProtocol(browser, base) {
  const { page, errors } = await fixture(browser, protocol, "ru", null);
  try {
    await openProtocol(page, base);
    await print(page);
    assert.equal(await stored(page), null);
    await page.fill(org, saved.org);
    await page.fill('[data-protocol="notes"]', saved.notes);
    assert.deepEqual(JSON.parse(await stored(page)), saved);
    const original = JSON.stringify(saved, null, 2);
    await replace(page, original);
    await openProtocol(page, base);
    assert.equal(await page.inputValue(org), saved.org);
    await print(page);
    assert.equal(await stored(page), original, "printing must not even reserialize JSON");
    await page.evaluate(() => { window.storageTest.denyWrite = true; });
    await page.fill(org, "draft");
    page.once("dialog", d => d.accept());
    await page.click("#tp-clear-protocol");
    await print(page);
    assert.equal(await page.inputValue(org), "draft");
    assert.equal(await page.evaluate(() => window.PP_PROTOCOL.hasUnsavedChanges()), true);
    assert.match(await page.innerText(status), /Не удалось сохранить/);
    assert.equal(await stored(page), original);
    await page.evaluate(() => { window.storageTest.denyWrite = false; });
    await page.fill(org, "recovered");
    assert.equal(JSON.parse(await stored(page)).org, "recovered");
    assert.equal(await page.innerText(status), "");
    assert.equal(await page.evaluate(() => window.PP_PROTOCOL.hasUnsavedChanges()), false);
    await page.evaluate(() => { window.storageTest.denyRead = true; });
    await page.fill(org, "blocked");
    await print(page);
    assert.equal(JSON.parse(await stored(page)).org, "recovered");
    await openProtocol(page, base);
    assert.equal(await page.inputValue(org), "recovered");
    const newer = JSON.stringify({ ...saved, org: "other tab" });
    await replace(page, newer);
    await page.fill(org, "obsolete");
    assert.equal(await stored(page), newer);
    assert.match(await page.innerText(status), /изменился/);
    await openProtocol(page, base);
    page.once("dialog", d => d.accept());
    await page.click("#tp-clear-protocol");
    assert.ok(Object.values(JSON.parse(await stored(page))).every(v => v === ""));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

const assignment = {
  kind: "pp-learner-assignment", version: 1, assignmentId: "qa", lessonId: "demo", title: "QA",
  briefing: "", scenarioIds: ["s001", "s002"], mode: "practice", createdAt: 1797200000000
};
const earlier = {
  assignmentId: "prior", title: "QA", studentCode: "QA-02", completedAt: 1797200000000,
  elapsedSeconds: 30, percent: 100,
  results: assignment.scenarioIds.map(scenarioId => ({ scenarioId, title: "QA", correct: 1, total: 1, percent: 100 }))
};
async function learner(browser, base, lang, consent = true) {
  const damaged = '{"other":"QA"}';
  const { page, errors } = await fixture(browser, history, lang, damaged);
  try {
    await page.goto(base + "/learner.html");
    await page.setInputFiles("#learner-assignment-file", {
      name: "qa.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(assignment))
    });
    await page.fill("#learner-code", "QA-01");
    assert.match(await page.innerText("#learner-history-list"), { ru: /прочитать историю/, en: /read history/, zh: /读取历史记录/ }[lang]);
    assert.ok(await page.isDisabled("#learner-history-clear"));
    if (consent) await page.check("#learner-save");
    await page.click("#learner-start");
    for (const id of assignment.scenarioIds) {
      await page.locator("#scn-choices [data-choice]").first().click();
      await page.click("#scn-mission-next");
    }
    const report = await download(page, "[data-mission-export]");
    const parsed = await page.evaluate(raw => window.PP_CLASSROOM_CORE.parseScenarioMissionResult(raw), report);
    assert.deepEqual(parsed.results.map(r => r.scenarioId), assignment.scenarioIds);
    assert.equal(parsed.studentCode, "QA-01");
    const warning = page.locator(".learner-result-export [role=alert]");
    const historySaved = () => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)).historySaved, checkpoint);
    assert.equal(await stored(page), damaged);
    assert.equal(await historySaved(), false);
    if (!consent) {
      assert.equal(await warning.count(), 0);
      assert.equal(await page.evaluate(() => window.storageTest.writes), 0);
      assert.deepEqual(errors, []);
      return;
    }
    const expectedWarning = {
      ru: "Не удалось подтвердить сохранение результата в истории. Скачайте отчёт сейчас. После восстановления хранилища откройте итог заново в этой вкладке.",
      en: "The result could not be verified as saved in history. Download the report now. When storage is restored, reopen the result in this tab.",
      zh: "无法确认结果已保存到历史记录。请立即下载报告。存储恢复后，请在此标签页重新打开结果。"
    }[lang];
    assert.equal(await warning.innerText(), expectedWarning);
    if (lang === "ru") {
      const badRow = { ...earlier, percent: 99 };
      for (const raw of ["", "null", "{", "false", "[null]", JSON.stringify([earlier, badRow]), JSON.stringify([{ ...earlier, future: true }])]) {
        await replace(page, raw);
        await page.reload();
        await warning.waitFor();
        assert.equal(await warning.innerText(), expectedWarning);
        assert.equal(await stored(page), raw);
        assert.equal(await historySaved(), false);
        assert.equal(await page.evaluate(() => window.storageTest.writes), 0);
      }
    }
    const prior = JSON.stringify([earlier], null, 2);
    await replace(page, prior);
    for (const denial of ["denyRead", "denyWrite"]) {
      await page.evaluate(flag => sessionStorage.setItem("test-denial", flag), denial);
      await page.reload();
      await warning.waitFor();
      assert.equal(await warning.innerText(), expectedWarning);
      assert.equal(await stored(page), prior);
      assert.equal(await historySaved(), false);
      assert.equal(await download(page, "[data-mission-export]"), report);
      assert.equal(await page.evaluate(() => window.storageTest.writes), denial === "denyRead" ? 0 : 1);
    }
    await page.evaluate(() => sessionStorage.removeItem("test-denial"));
    await page.reload();
    await page.locator("[data-mission-export]").waitFor();
    assert.equal(await warning.count(), 0);
    assert.equal(await historySaved(), true);
    assert.equal(await download(page, "[data-mission-export]"), report);
    const recovered = await stored(page);
    const rows = JSON.parse(recovered);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], earlier);
    assert.equal(rows[1].studentCode, "QA-01");
    await page.reload();
    assert.equal(await download(page, "[data-mission-export]"), report);
    assert.equal(await stored(page), recovered);
    await page.goto(base + "/learner.html");
    await page.waitForSelector("#learner-history-clear:enabled");
    const mixed = JSON.stringify([...rows, null]);
    await replace(page, mixed);
    page.once("dialog", d => d.accept());
    await page.click("#learner-history-clear");
    assert.ok(await page.isDisabled("#learner-history-clear"));
    assert.equal(await stored(page), mixed);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

async function classroomStorage(browser, base) {
  for (const lang of ["ru", "en", "zh"]) {
    await damagedProtocol(browser, base, lang, '  {"org":"未完成 QA"\n');
    await learner(browser, base, lang);
    console.log("Preserved both records and recovered a completed report in", lang);
  }
  for (const raw of ["", "null", "[]", "{}", JSON.stringify({ ...saved, org: 1 }), JSON.stringify({ ...saved, org: "a\nb" }), JSON.stringify({ ...saved, future: "" })]) {
    await damagedProtocol(browser, base, "ru", raw);
  }
  await damagedProtocol(browser, base, "ru", JSON.stringify(saved), true);
  await normalProtocol(browser, base);
  await learner(browser, base, "ru", false);
  console.log("Protocol print, edit, recovery copy, clear, stale tab, quota, denied reads and learner opt-out passed.");
}
module.exports = classroomStorage;
if (require.main === module) {
  (async () => {
    const browser = await require("playwright").chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
    try { await classroomStorage(browser, (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "")); }
    finally { await browser.close(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
