"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;

async function route(browser, fault) {
  const page = await browser.newPage({ locale: "ru-RU", viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  let failedCore = 0, failedVersion = 0;
  try {
    await page.route("**/*", requestRoute => {
      const url = new URL(requestRoute.request().url());
      if (url.origin !== origin) return requestRoute.abort();
      if (fault && url.pathname.endsWith("/data/method-index.json")) {
        failedCore++;
        return requestRoute.fulfill({ status: 503, body: "Synthetic catalog unavailable" });
      }
      if (fault === "core+version" && url.pathname.endsWith("/data/reference-release.json")) {
        failedVersion++;
        return requestRoute.fulfill({ status: 503, body: "Synthetic version unavailable" });
      }
      return requestRoute.continue();
    });

    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    const status = page.locator("#reference-status");
    const version = page.locator("#reference-version");
    const review = page.locator("#reference-review");
    const search = page.locator("#reference-search");
    const type = page.locator("#reference-type");
    const typed = async text => { await search.focus(); await page.keyboard.type(text); };
    const reset = async () => { await page.keyboard.press("Control+a"); await page.keyboard.press("Backspace"); };
    const active = locator => locator.evaluate(el => el === document.activeElement && el.matches(":focus-visible"));

    if (!fault) {
      const versionLink = version.getByRole("link");
      await versionLink.waitFor();
      await type.focus();
      await page.keyboard.press("Tab");
      assert.ok(await active(versionLink), "Tab reaches visible reference version link");
      let reached = false;
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        reached = await review.evaluate(el => el.contains(document.activeElement) &&
          document.activeElement.matches('a[href^="https:"]:focus-visible'));
        if (reached) break;
      }
      assert.ok(reached, "review source links are reachable by Tab");
      await typed("zz-no-match");
      assert.match(await status.textContent(), /Найдено материалов: 0 из/);
      await reset();
      assert.equal(await search.inputValue(), "");
      assert.ok(await active(search), "reset retains search focus");
      assert.match(await status.textContent(), /Найдено материалов: [1-9]/);
      return;
    }

    const error = page.locator("#reference-catalog .notice.danger");
    await error.waitFor();
    assert.ok(failedCore > 0);
    const original = await status.textContent();
    assert.match(original, /Не удалось загрузить каталог/);
    await typed("x");
    await reset();
    assert.equal(await status.textContent(), original, "keyboard reset must not replace the load error");
    assert.ok(await active(search), "reset retains usable search focus");
    await page.keyboard.press("Tab");
    assert.ok(await active(type), "type select is still keyboard reachable");
    await page.keyboard.press("ArrowDown");
    assert.notEqual(await type.inputValue(), "all", "type selection actually changes");
    assert.equal(await status.textContent(), original, "type change must not replace the load error");
    assert.ok(await error.isVisible());
    await review.getByRole("heading", { name: "Экспертная проверка материалов" }).waitFor();
    if (fault === "core") {
      await version.getByRole("link").waitFor();
      assert.match(await version.textContent(), /Выпуск справочника/);
      assert.equal(failedVersion, 0);
    } else {
      await version.getByRole("status").waitFor();
      assert.match(await version.textContent(), /Версия справочника недоступна/);
      assert.ok(failedVersion > 0);
    }
    assert.doesNotMatch(await version.textContent(), /Загрузка версии/);
  } finally { await page.close(); }
}

const copy = {
  ru: { release: "Выпуск справочника", badge: "Требуется экспертная проверка", review: "Экспертная проверка материалов", open: "Открытых вопросов:", source: "Источники для сверки:",
    versionError: "Версия справочника недоступна.", reviewError: "Статус экспертной проверки не удалось загрузить." },
  en: { release: "Reference release", badge: "Expert review required", review: "Expert review of materials", open: "Open issues:", source: "Sources for verification:",
    versionError: "Reference version unavailable.", reviewError: "Could not load the expert review status." },
  zh: { release: "参考资料版本", badge: "需要专家审核", review: "材料专家审核", open: "待审事项：", source: "核查来源：",
    versionError: "无法获取参考资料版本。", reviewError: "无法加载专家审核状态。" }
};
async function verifyReferenceBox(browser, lang, metadataFault) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const local = copy[lang], failures = new Set();
  try {
    await page.addInitScript(locale => localStorage.setItem("pp-lang", locale), lang);
    await page.route("**/*", requestRoute => {
      const url = new URL(requestRoute.request().url());
      if (url.origin !== origin) return requestRoute.abort();
      const relevant = url.pathname.match(/\/(reference-release|medical-review)\.json$/);
      if (metadataFault && relevant) {
        failures.add(relevant[1]);
        return requestRoute.fulfill({ status: 503, body: "Synthetic reference metadata unavailable" });
      }
      return requestRoute.continue();
    });
    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    const version = page.locator("#reference-version");
    const review = page.locator("#reference-review");
    if (metadataFault) {
      const unavailable = version.getByRole("status");
      const warning = review.getByRole("note");
      await unavailable.waitFor();
      await warning.waitFor();
      assert.equal((await unavailable.locator("strong").textContent()).trim(), local.versionError);
      assert.equal((await warning.locator("strong").textContent()).trim(), local.reviewError);
      if (lang !== "ru") {
        assert.doesNotMatch(await unavailable.textContent(), /[А-Яа-яЁё]/u);
        assert.doesNotMatch(await warning.textContent(), /[А-Яа-яЁё]/u);
      }
      assert.equal((await version.getByRole("link").count()), 0);
      assert.equal((await review.locator("article").count()), 0);
      assert.deepEqual([...failures].sort(), ["medical-review", "reference-release"]);
      await page.locator("#reference-catalog article").first().waitFor();
    } else {
      await review.locator("#reference-review-title").waitFor();
      assert.equal((await version.locator(".pp-kicker").textContent()).trim(), local.release);
      assert.equal((await version.locator("p").nth(2).textContent()).trim(), local.badge);
      assert.equal((await review.locator("h2").textContent()).trim(), local.review);
      assert.ok((await review.locator(".pp-level").textContent()).includes(local.open + " 5"));
      assert.match(await review.locator(".pp-level").textContent(), /2026-12-25/);
      assert.match(await version.textContent(), /2026\.12\.5.*2026-12-25/);
      assert.equal(await version.getByRole("link").getAttribute("href"), "docs/medical-content-versioning.md");
      const cards = review.locator("article");
      const expected = ["MED-CLIN-001","MED-CLIN-002","MED-CLIN-003","MED-CLIN-008","MED-REF-002"];
      assert.equal(await cards.count(), expected.length);
      for (const [i, id] of expected.entries()) assert.ok((await cards.nth(i).textContent()).includes(id));
      assert.ok((await cards.first().locator("strong").allTextContents()).includes(local.source));
      assert.equal(await cards.first().locator('a[href="https://publication.pravo.gov.ru/document/0001202405310015"]').count(), 1);
    }
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    console.log("Reference metadata locale:", lang, metadataFault ? "503 warnings" : "healthy status and links", "passed.");
  } finally { await page.close(); }
}

const catalogueCopy = {
  ru: { search: "Найти состояние, термин или ситуацию", type: "Тип материала", all: "Все материалы", term: "Термины",
    count: (shown, total) => "Найдено материалов: " + shown + " из " + total,
    empty: "По запросу ничего не найдено. Попробуйте другое название или выберите «Все материалы»." },
  en: { search: "Find a condition, term or scenario", type: "Material type", all: "All materials", term: "Terms",
    count: (shown, total) => "Materials found: " + shown + " of " + total,
    empty: "No materials match your search. Try another name or select “All materials”." },
  zh: { search: "查找状况、术语或情景", type: "资料类型", all: "全部资料", term: "术语",
    count: (shown, total) => "找到 " + shown + " 项资料（共 " + total + " 项）",
    empty: "未找到匹配的资料。请尝试其他名称，或选择“全部资料”。" }
};

async function verifyHealthyCatalogue(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const local = catalogueCopy[lang];
  const errors = [], bankRequests = [], releaseRequests = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    const path = new URL(r.url()).pathname;
    if (path.endsWith("/scenarios/bank.json")) bankRequests.push(path);
    if (path.endsWith("/data/reference-release.json")) releaseRequests.push(path);
  });
  try {
    await page.addInitScript(locale => localStorage.setItem("pp-lang", locale), lang);
    await page.route("**/*", requestRoute => new URL(requestRoute.request().url()).origin === origin
      ? requestRoute.continue() : requestRoute.abort());
    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(value => document.documentElement.lang === value, lang);
    const status = page.locator("#reference-status");
    const cards = page.locator("#reference-catalog article");
    const hint = page.locator("#reference-catalog .notice p");
    const search = page.getByRole("searchbox", { name: local.search, exact: true });
    const type = page.getByRole("combobox", { name: local.type, exact: true });
    await cards.first().waitFor();
    const total = await cards.count();
    assert.equal((await status.textContent()).trim(), local.count(total, total), "localized healthy count (" + lang + ")");
    assert.equal(await status.getAttribute("aria-live"), "polite");
    await search.waitFor();
    await type.waitFor();
    assert.equal(await type.inputValue(), "all");
    assert.equal((await type.locator("option:checked").textContent()).trim(), local.all);

    await type.selectOption("term");
    assert.equal((await type.locator("option:checked").textContent()).trim(), local.term);
    const selected = await cards.count();
    assert.ok(selected > 0 && selected < total);
    assert.equal((await status.textContent()).trim(), local.count(selected, total));

    await search.fill("qxvzzqf987654zz");
    await hint.waitFor();
    assert.equal(await cards.count(), 0);
    assert.equal((await status.textContent()).trim(), local.count(0, total));
    assert.equal((await hint.textContent()).trim(), local.empty);
    assert.equal(await type.inputValue(), "term");

    await search.press("Control+a");
    await search.press("Backspace");
    assert.equal(await search.inputValue(), "");
    assert.equal(await cards.count(), selected);
    assert.equal((await status.textContent()).trim(), local.count(selected, total));
    assert.ok(await search.evaluate(el => document.activeElement === el));
    assert.equal(await hint.count(), 0);
    assert.deepEqual(errors, []);
    const bankPath = (lang === "ru" ? "" : lang + "/") + "scenarios/bank.json";
    assert.deepEqual(bankRequests, [new URL(base + "/" + bankPath).pathname],
      "healthy reference must consume one verified bank request in the active locale");
    assert.deepEqual(releaseRequests, [new URL(base + "/data/reference-release.json").pathname],
      "reference metadata must make one request for the shared root asset");
    console.log("Reference healthy catalogue locale:", lang, "count/filter/no-hit/keyboard clear, single locale bank and shared release passed.");
  } finally { await page.close(); }
}

async function verifyNoReferenceFallback(browser, lang, asset) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const local = copy[lang], healthy = catalogueCopy[lang];
  const localized = new URL(base + "/" + lang + "/" + asset).pathname;
  const fallback = new URL(base + "/" + asset).pathname;
  const sharedRelease = new URL(base + "/data/reference-release.json").pathname;
  let localizedFailures = 0, russianRequests = 0, sharedRequests = 0;
  try {
    await page.addInitScript(locale => localStorage.setItem("pp-lang", locale), lang);
    await page.route("**/*", requestRoute => {
      const url = new URL(requestRoute.request().url());
      if (url.origin !== origin) return requestRoute.abort();
      if (url.pathname === localized) {
        localizedFailures++;
        return requestRoute.fulfill({ status: 503, body: "Synthetic localized reference data unavailable" });
      }
      if (url.pathname === fallback) russianRequests++;
      if (url.pathname === sharedRelease) sharedRequests++;
      return requestRoute.continue();
    });

    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    const version = page.locator("#reference-version");
    const catalog = page.locator("#reference-catalog");
    const status = page.locator("#reference-status");
    // A missing review register cannot confirm the release's review status.
    if (asset === "data/medical-review.json") {
      const unavailable = lang === "en" ? "Expert review status is unconfirmed: the release and register could not be reconciled." : "专家审核状态未经确认：版本与登记表无法核对。";
      await version.getByText(unavailable, { exact: true }).waitFor();
      assert.equal(await version.getByText(local.badge, { exact: true }).count(),0);
      assert.ok(await page.locator("#reference-metadata-retry").isVisible());
    } else await version.getByText(local.badge, { exact: true }).waitFor();
    assert.match(await version.textContent(), /2026\.12\.5.*2026-12-25/);
    if (asset === "data/medical-review.json") {
      const unavailable = page.locator("#reference-review").getByRole("note");
      await unavailable.waitFor();
      assert.equal((await unavailable.locator("strong").textContent()).trim(), local.reviewError);
      await catalog.locator("article").first().waitFor();
      const total = await catalog.locator("article").count();
      assert.equal((await status.textContent()).trim(), healthy.count(total, total));
    } else {
      const error = catalog.locator(".notice.danger");
      await error.waitFor();
      const message = (await status.textContent()).trim();
      assert.equal(message, lang === "en" ? "Could not load the catalogue. Check your connection or try again."
        : "无法加载目录，请检查网络连接或重试。");
      assert.equal(await status.getAttribute("aria-live"), "polite");
      await page.getByRole("searchbox", { name: healthy.search, exact: true }).fill("qxvzzqf987654zz");
      await page.getByRole("combobox", { name: healthy.type, exact: true }).selectOption("term");
      assert.equal((await status.textContent()).trim(), message);
      assert.equal(await catalog.locator("article").count(), 0);
      assert.ok(await error.isVisible());
    }
    assert.ok(localizedFailures > 0);
    assert.equal(russianRequests, 0, "localized reference failures must not request the Russian asset");
    assert.equal(sharedRequests, 1, "shared reference release must be fetched and remain independently available");
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    console.log("Reference strict locale:", lang, asset, "localized 503, no Russian fallback, shared release passed.");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    for (const fault of [null, "core", "core+version"]) {
      await route(browser, fault);
      console.log("Reference catalog state: " + (fault || "healthy keyboard controls") + " passed.");
    }
    for (const lang of ["ru", "en", "zh"]) {
      await verifyReferenceBox(browser, lang, false);
      await verifyReferenceBox(browser, lang, true);
    }
    const checks = await Promise.allSettled(["ru", "en", "zh"].map(lang => verifyHealthyCatalogue(browser, lang)));
    const failures = checks.filter(check => check.status === "rejected");
    for (const failure of failures) console.error(failure.reason.message);
    assert.equal(failures.length, 0, "localized healthy reference catalogue checks failed");
    const strict = await Promise.allSettled([
      verifyNoReferenceFallback(browser, "en", "data/method-index.json"),
      verifyNoReferenceFallback(browser, "zh", "data/glossary.json"),
      verifyNoReferenceFallback(browser, "en", "scenarios/bank.json"),
      verifyNoReferenceFallback(browser, "en", "data/medical-review.json"),
      verifyNoReferenceFallback(browser, "zh", "data/medical-review.json")
    ]);
    const unexpected = strict.filter(check => check.status === "rejected");
    for (const result of unexpected) console.error(result.reason);
    assert.equal(unexpected.length, 0, "localized failures must not replace Chinese or English content with Russian data");
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
