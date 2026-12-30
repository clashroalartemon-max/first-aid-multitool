"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const journalKey = "pp-classroom-v1";
const quizA = "test-03-slr-and.json";
const quizB = "test-04-krovotecheniya.json";

function receipt(file, total, score, sequence, title) {
  return {
    kind: "pp-quiz-result", version: 1, file, title, score, total,
    completedAt: 1797200000000 + sequence
  };
}

async function importQuiz(page, stage, result, duplicate) {
  await page.selectOption("#pc-quiz-student", "QA-01");
  await page.selectOption("#pc-quiz-stage", stage);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"), page.click("#pc-quiz-import")
  ]);
  const confirmation = duplicate && page.waitForEvent("dialog").then(async dialog => {
    assert.equal(dialog.type(), "confirm");
    assert.match(dialog.message(), /Заменить его новым/);
    await dialog[duplicate]();
  });
  const chosen = chooser.setFiles({
    name: "synthetic-quiz.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(result))
  });
  await Promise.all([chosen, confirmation]);
  await page.waitForFunction(() => document.getElementById("pc-quiz-file").value === "");
}

async function checkStage(page, pre, post, delta, count) {
  await page.waitForFunction(([pre,post,count]) =>
    document.getElementById("pp-classroom").dataset.journalPending==="false" &&
    document.querySelector('[data-field="preTest"]')?.value===String(pre) &&
    document.querySelector('[data-field="postTest"]')?.value===(post===null?"":String(post)) &&
    document.querySelectorAll(".pc-student-card .pc-imported-results li").length===count,
    [pre,post,count],{polling:50});
  assert.equal(await page.inputValue('[data-field="preTest"]'), String(pre));
  assert.equal(await page.inputValue('[data-field="postTest"]'), post === null ? "" : String(post));
  assert.equal(await page.locator(".pc-student-card .pc-imported-results li").count(), count);
  assert.deepEqual(await page.locator("#pc-analytics-content > .pc-analytics-summary article > strong").allTextContents(),
    ["1", pre + "%", post === null ? "—" : post + "%", delta === null ? "—" : "+" + delta + " п.п."]);
}

async function exportFile(page, selector, filename) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
  assert.equal(download.suggestedFilename(), filename);
  const stream = await download.createReadStream(), chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const context = await browser.newContext({ locale: "ru-RU", acceptDownloads: true, serviceWorkers: "block" });
    try {
      const origin = new URL(base).origin;
      await context.route(/^https?:\/\//, route =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const page = await context.newPage(), errors = [];
      page.setDefaultTimeout(10000);
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" });
      await page.check("#pc-consent");
      await page.waitForFunction(() => localStorage.getItem("pp-classroom-consent")==="1" &&
        document.getElementById("pp-classroom").dataset.journalPending==="false",{},{polling:50});
      await page.fill("#pc-group", "QA");
      await page.fill("#pc-title", "Синтетическая проверка импорта тестов");
      await page.click("#pc-session-form button");
      await page.waitForFunction(key=> {
        const id=document.getElementById("pc-session").value;
        return id && document.getElementById("pp-classroom").dataset.journalPending==="false" &&
          JSON.parse(localStorage.getItem(key)||"{}").sessions?.some(s=>s.id===id && s.group==="QA");
      },journalKey,{polling:50});
      await page.fill("#pc-student-code", "QA-01");
      await page.click("#pc-student-form button");
      await page.waitForFunction(key=>{
        const id=document.getElementById("pc-session").value;
        return document.getElementById("pp-classroom").dataset.journalPending==="false" &&
          JSON.parse(localStorage.getItem(key)||"{}").sessions?.find(s=>s.id===id)?.students?.some(s=>s.code==="QA-01") &&
          [...document.getElementById("pc-quiz-student").options].some(o=>o.value==="QA-01");
      },journalKey,{polling:50});

      await importQuiz(page, "pre", receipt(quizA, 10, 5, 0, "Синтетический тест А"));
      await checkStage(page, 50, null, null, 1);
      await importQuiz(page, "pre", receipt(quizB, 13, 13, 1, "Синтетический тест Б"));
      await checkStage(page, 78, null, null, 2); // 18/23, not (50% + 100%)/2
      const durableBefore = await page.evaluate(key => localStorage.getItem(key), journalKey);
      assert.ok(durableBefore, "the synthetic journal must actually be stored");

      const replacement = receipt(quizA, 10, 0, 2, "Синтетический тест А");
      await importQuiz(page, "pre", replacement, "dismiss");
      await checkStage(page, 78, null, null, 2);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), journalKey), durableBefore);
      await importQuiz(page, "pre", replacement, "accept");
      await checkStage(page, 57, null, null, 2); // replaces only the matching test and stage
      await importQuiz(page, "post", receipt(quizA, 10, 10, 3, "Синтетический тест А"));
      await checkStage(page, 57, 100, 43, 3);

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('.pc-student-card [data-field="preTest"]').waitFor();
      await checkStage(page, 57, 100, 43, 3);
      const backup = JSON.parse(await exportFile(page, "#pc-export-json", "zhurnal-praktiki-backup.json"));
      assert.deepEqual(backup.sessions[0].students[0].quizResults.map(x => [x.file, x.stage, x.score, x.total]),
        [[quizA, "pre", 0, 10], [quizB, "pre", 13, 13], [quizA, "post", 10, 10]]);
      const csv = await exportFile(page, "#pc-export-csv", "zhurnal-praktiki.csv");
      assert.deepEqual(csv.split("\r\n")[1].split(";").slice(12, 15), ['"57"', '"100"', '"43"']);
      assert.deepEqual(errors, []);
      console.log("Quiz import: weighted stages, cancelled/accepted replacement, reload, JSON and CSV passed.");
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
