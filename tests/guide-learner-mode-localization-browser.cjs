"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const variants = [
  ["ru", "ru-RU", "Язык сайта", /Повторить загрузку/, /Если браузер сохранил результаты завершённых ситуаций/, /Незавершённый экзамен/, /Скачайте общий отчёт/],
  ["en", "en-US", "Site language", /retry button on the same page/, /If the browser saved your completed cases/, /An unfinished exam restarts/, /Download the combined report/],
  ["zh", "zh-CN", "网站语言", /当前页面的重试按钮/, /如果浏览器已保存完成的情景/, /考试尚未完成时/, /下载汇总报告/]
];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const [lang, locale, label, retry, practice, exam, report] of variants) {
      const context = await browser.newContext({ locale, serviceWorkers: "block" });
      try {
        await context.addInitScript(value => localStorage.setItem("pp-lang", value), lang);
        await context.route(/^https?:\/\//, route =>
          new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
        const page = await context.newPage(), errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.goto(base + "/guide.html", { waitUntil: "domcontentloaded" });
        const row = page.locator("#guide-web-language");
        await row.getByRole("cell", { name: label, exact: true }).waitFor();
        const choices = page.locator("[data-lang-select]");
        assert.deepEqual(await choices.locator("option").evaluateAll(options => options.map(o => o.value)),
          ["ru", "en", "zh"]);
        assert.equal(await choices.inputValue(), lang);
        assert.match(await row.getByRole("cell").nth(2).innerText(), retry);
        await page.goto(base + "/learner.html", { waitUntil: "domcontentloaded" });
        const notice = page.locator('p.pc-note[data-atlas-en^="If the browser saved your completed cases"]');
        await notice.filter({ hasText: practice }).waitFor();
        const advice = await notice.innerText();
        assert.match(advice, exam);
        assert.match(advice, report);
        assert.equal(await page.locator("html").getAttribute("lang"), lang);
        assert.deepEqual(errors, []);
        console.log(lang + ": guide language selector and localized training/exam recovery notice.");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
