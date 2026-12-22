"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const key = "pp-learner-checkpoint-v1";
const assignment = {
  kind: "pp-learner-assignment", version: 1, assignmentId: "qa-practice-resume", lessonId: "qa-practice",
  groupLabel: "QA", title: "Синтетическое занятие на продолжение", briefing: "Проверка интерфейса",
  scenarioIds: ["s001", "s002"], mode: "practice", createdAt: 1797200000000
};

async function hide(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    try { document.dispatchEvent(new Event("visibilitychange")); }
    finally { Reflect.deleteProperty(document, "hidden"); }
  });
}

async function attempt(browser, interruption) {
  const context = await browser.newContext({ locale: "ru-RU", acceptDownloads: true, serviceWorkers: "block" });
  try {
    const origin = new URL(base).origin;
    await context.route(/^https?:\/\//, route =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    let chain = null;
    if (interruption === "refresh") {
      const response = await context.request.get(base + "/scenarios/bank.json");
      assert.ok(response.ok());
      chain = (await response.json()).items.find(item => item.id === "k06");
      assert.equal(chain?.steps.length, 5);
    }
    const ids = chain ? ["s001", chain.id] : assignment.scenarioIds;
    const secondTitle = chain ? chain.title : "Двое пострадавших";
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    page.on("pageerror", error => errors.push(error.message));
    const choice = () => page.locator("#scn-choices [data-choice]").first();
    const raw = () => page.evaluate(key => sessionStorage.getItem(key), key);
    const start = async () => {
      await page.waitForSelector("#learner-start:enabled");
      assert.equal(await page.isChecked("#learner-save"), false);
      await page.click("#learner-start");
      await page.waitForURL(/scenarios\.html\?learnerAssignment=1/);
      await choice().waitFor();
    };
    await page.goto(base + "/learner.html", { waitUntil: "load" });
    await page.setInputFiles("#learner-assignment-file", {
      name: "qa-practice.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ ...assignment, scenarioIds: ids }))
    });
    await page.fill("#learner-code", "QA-PRACTICE-01");
    await page.waitForSelector("#learner-start:enabled");
    assert.match(await page.locator("#learner-assignment-preview").innerText(), /Тренировка/);
    await start();
    assert.match(await page.locator("#scn-title").innerText(), /Отказ от помощи/);
    await choice().click();
    await page.locator("#scn-mission-next").waitFor();
    const before = await raw(), completed = JSON.parse(before);
    assert.deepEqual(completed.results.map(result => result.id), ["s001"]);

    await page.click("#scn-mission-next");
    assert.ok((await page.locator("#scn-title").innerText()).includes(secondTitle));
    assert.equal(await raw(), before);
    if (interruption === "checkpoint write denied") {
      await page.evaluate(key => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name) {
          if (this === sessionStorage && name === key) throw new DOMException("Test checkpoint write denied", "QuotaExceededError");
          return set.apply(this, arguments);
        };
      }, key);
      await choice().click();
      await page.locator("#scn-mission-next").waitFor();
      assert.equal(await raw(), before, "the failed second write cannot overwrite the saved first case");
      await hide(page);
      assert.equal(await raw(), before, "interrupting after a failed write preserves previously accepted bytes");
      assert.equal(await page.locator("#scn-practice-resume").count(), 0);
      assert.doesNotMatch(await page.locator("#scn-caption").innerText(), /Завершённые ситуации сохранены/);
      assert.deepEqual(errors, []);
      console.log("Assigned practice refused checkpoint write: no recovery promise, earlier checkpoint retained.");
      return;
    }
    let abandonedChoice;
    if (interruption === "refresh") {
      const options = chain.scenes[chain.start].choices;
      const wrong = options.findIndex(option => !option.correct);
      assert.ok(wrong >= 0);
      abandonedChoice = options[wrong].text;
      await page.locator(`#scn-choices [data-choice="${wrong}"]`).click();
      await page.click("#scn-next");
      assert.match(await page.locator(".scn-step-label").innerText(), /2\s*(из|\/)\s*5/);
      assert.equal(await raw(), before, "the current partial chain must not enter the completed checkpoint");
      await page.reload({ waitUntil: "domcontentloaded" });
      await choice().waitFor();
    } else {
      await hide(page);
      assert.match(await page.locator("#scn-caption").innerText(), /Завершённые ситуации сохранены в этой вкладке/);
      assert.equal(await page.locator("#scn-choices [data-choice]").count(), 0);
      assert.equal(await raw(), before);
      const resume = page.getByRole("link", { name: "Продолжить задание" });
      assert.equal(await resume.getAttribute("href"), "learner.html");
      await Promise.all([page.waitForURL(/learner\.html$/), resume.click()]);
      await page.waitForSelector("#learner-start:enabled");
      assert.match(await page.locator("#learner-assignment-preview").innerText(), /Пройдено 1 из 2/);
      await start();
    }
    assert.equal(await raw(), before, "the current interruption cannot erase or rewrite an accepted checkpoint");
    assert.ok((await page.locator("#scn-title").innerText()).includes(secondTitle));
    if (chain) {
      assert.match(await page.locator(".scn-step-label").innerText(), /1\s*(из|\/)\s*5/);
      for (const [index, step] of chain.steps.entries()) {
        const right = chain.scenes[step].choices.findIndex(option => option.correct);
        assert.ok(right >= 0);
        await page.locator(`#scn-choices [data-choice="${right}"]`).click();
        if (index + 1 < chain.steps.length) await page.click("#scn-next");
      }
    } else {
      await choice().click();
    }
    await page.click("#scn-mission-next");
    const [download] = await Promise.all([
      page.waitForEvent("download"), page.locator("[data-mission-export]").click()
    ]);
    const stream = await download.createReadStream(), chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const report = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.deepEqual(report.results.map(result => result.scenarioId), ids);
    assert.equal(report.results[0].decisions[0].sceneId, "start");
    assert.deepEqual(report.results[0].decisions, completed.results[0].decisions);
    assert.equal(report.results[0].correct, completed.results[0].correct);
    if (chain) {
      const restarted = report.results[1];
      assert.equal(restarted.total, 5);
      assert.equal(restarted.correct, 5);
      assert.equal(restarted.decisions[0].sceneId, chain.start);
      assert.equal(restarted.decisions[0].text, chain.scenes[chain.start].choices.find(option => option.correct).text);
      assert.notEqual(restarted.decisions[0].text, abandonedChoice);
    }
    assert.deepEqual(errors, []);
    console.log("Assigned practice " + interruption + ": completed case preserved exactly, next case restarts and final JSON includes both." +
      (chain ? " A wrong decision before reload is absent from the restarted 5-step case." : ""));
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const interruption of ["refresh", "synthetic hide", "checkpoint write denied"]) await attempt(browser, interruption);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
