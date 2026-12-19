"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173";
const output = process.env.SMOKE_ARTIFACT_DIR || "artifacts/browser-smoke";
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const errors = [];
  const failedRequests = [];
const failedResponses = [];
const pageTimings = [];
  const context = await browser.newContext({
    viewport: { width: 1365, height: 900 },
    acceptDownloads: true,
    serviceWorkers: "block"
  });
  await context.addInitScript(() => {
    window.__printCalls = 0;
    window.print = function () { window.__printCalls += 1; };
  });
  const page = await context.newPage();
  const capture = require("./demo-screen.cjs")(page);
  page.on("pageerror", error => errors.push("pageerror at " + page.url() + ": " + (error.stack || error.message)));
  page.on("console", message => {
    if (message.type() === "error") errors.push("console: " + message.text());
  });
  page.on("requestfailed", request => {
    const reason = request.failure()?.errorText || "";
    // Chromium reports an intentional navigation cancellation as ERR_ABORTED;
    // it is not a missing or unreachable resource.
    if (request.url().startsWith(base) && reason !== "net::ERR_ABORTED") {
      failedRequests.push(request.url() + " — " + reason);
    }
  });
  page.on("response", response => {
    if (response.url().startsWith(base) && response.status() >= 400) {
      failedResponses.push(response.status() + " " + response.url());
    }
  });

  async function visit(name, width, height) {
    await page.setViewportSize({ width, height });
    const response = await page.goto(base + "/" + name, { waitUntil: "networkidle" });
    assert.ok(response && response.ok(), name + " должен открываться по HTTP");
    await page.waitForTimeout(250);
    const timing = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource").filter(entry => entry.name.startsWith(location.origin));
      return {
        domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd || 0),
        loadEventMs: Math.round(navigation?.loadEventEnd || 0),
        localResourceCount: resources.length,
        transferredKB: Math.round(resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0) / 1024)
      };
    });
    pageTimings.push({ page: name, ...timing });
    console.log("Page timing " + name + ": " + JSON.stringify(timing));
    const dimensions = await page.evaluate(() => {
      const result = {
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        bodyOverflowX: getComputedStyle(document.body).overflowX
      };
      window.scrollTo(5000, 0);
      result.actualHorizontalScroll = window.scrollX;
      window.scrollTo(0, 0);
      return result;
    });
    if (dimensions.actualHorizontalScroll > 1) {
      const offenders = await page.evaluate(() => Array.from(document.querySelectorAll("body *")).map(el => {
        const rect = el.getBoundingClientRect();
        return { tag: el.tagName, id: el.id, className: typeof el.className === "string" ? el.className : "", left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
      }).filter(item => item.width > 0 && (item.right > window.innerWidth + 1 || item.left < -1)).sort((a,b) => b.right-a.right).slice(0,30));
      console.log("Horizontal overflow details for " + name + ": " + JSON.stringify(offenders));
      await page.screenshot({ path: path.join(output, name.replace(".html", "") + "-overflow.png") });
    }
    assert.ok(
      dimensions.actualHorizontalScroll <= 1,
      name + " допускает горизонтальную прокрутку всей страницы: " + JSON.stringify(dimensions)
    );
    return dimensions;
  }

  try {
    await visit("index.html", 1365, 900);
    await page.screenshot({ path: path.join(output, "home-desktop.png"), fullPage: true });

    await visit("teachers.html", 1365, 900);
    await page.screenshot({ path: path.join(output, "teacher-desktop-before.png"), fullPage: true });

    await page.evaluate(() => {
      localStorage.setItem("pp-classroom-consent","1");
      localStorage.setItem("pp-classroom-v1","{broken");
    });
    await page.reload({waitUntil:"networkidle"});
    assert.equal(await page.locator("#pc-demo-load").isDisabled(),true);
    const recovery = page.waitForEvent("download");
    await page.locator("#pc-recover").click();
    assert.equal(fs.readFileSync(await (await recovery).path(),"utf8"),"{broken");
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-classroom-v1")),"{broken");
    await page.evaluate(() => { localStorage.removeItem("pp-classroom-v1"); localStorage.removeItem("pp-classroom-consent"); });
    await page.reload({ waitUntil: "networkidle" });
    await page.locator("#pc-demo-load").click();
    await page.waitForTimeout(250);
    const savedRegister = await page.evaluate(() => localStorage.getItem("pp-classroom-v1"));
    const [backup] = await Promise.all([page.waitForEvent("download"),page.locator("#pc-export-json").click()]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await backup.path(),"utf8")), JSON.parse(savedRegister));
    await page.setInputFiles("#pc-import-file", {name:"invalid.json",mimeType:"application/json",buffer:Buffer.from("{")});
    await page.waitForFunction(()=>document.querySelector("#pc-import-file").value === "");
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-classroom-v1")),savedRegister);
    page.once("dialog", dialog => dialog.accept());
    await page.setInputFiles("#pc-import-file",await backup.path());
    await page.waitForFunction(()=>document.querySelector("#pc-status").textContent.includes("импортирована"));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("pp-classroom-v1"))),JSON.parse(savedRegister));
    page.once("dialog", dialog => dialog.dismiss());
    await page.locator("#pc-consent").click();
    assert.equal(await page.locator("#pc-consent").isChecked(), true);
    const demoDebug = await page.evaluate(() => ({
      status: document.querySelector("#pc-status")?.innerText || "",
      roster: document.querySelector("#pc-roster")?.innerText || "",
      workspaceHidden: document.querySelector("#pc-workspace")?.hidden,
      coreAvailable: !!window.PP_CLASSROOM_CORE
    }));
    console.log("Teacher demo state: " + JSON.stringify(demoDebug));
    if (!demoDebug.roster.includes("DEMO-01")) {
      console.log("Browser errors before demo assertion: " + JSON.stringify(errors));
      await page.screenshot({ path: path.join(output, "teacher-demo-failure.png"), fullPage: true });
    }
    await page.locator('#pc-roster th[scope="row"]').filter({ hasText: "DEMO-01" }).waitFor({ state: "visible", timeout: 10000 });
    assert.match(await page.locator("#pc-roster").innerText(), /DEMO-04/);
    await capture("journal", "#pc-roster");
    await page.locator("#pc-analytics-content").waitFor();
    assert.ok((await page.locator("#pc-analytics-content").innerText()).length > 20, "аналитика должна заполниться");

    // Full teacher → learner → teacher assignment/report round trip using local JSON files.
    // Seed a minimal, valid teacher incident template from known scenario-bank IDs.
    await page.evaluate(() => {
      localStorage.setItem("pp-teacher-incidents-v1", JSON.stringify({
        version: 1,
        templates: [{
          id: "browser-smoke-assignment",
          title: "Сквозное учебное задание",
          briefing: "Автоматическая проверка передачи учебного задания и отчёта.",
          casualties: [{ scenarioId: "s001" }, { scenarioId: "s002" }]
        }]
      }));
    });
    await page.reload({ waitUntil: "networkidle" });
    const assignmentSetupDebug = await page.evaluate(() => ({
      templateStore: localStorage.getItem("pp-teacher-incidents-v1"),
      journalEnabled: !!(window.PP_CLASSROOM_APP && window.PP_CLASSROOM_APP.isEnabled()),
      workspaceHidden: document.querySelector("#pc-live-workspace")?.hidden,
      templateOptions: Array.from(document.querySelector("#pc-live-template")?.options || []).map(option => ({ value: option.value, label: option.textContent })),
      liveStatus: document.querySelector("#pc-live-status")?.innerText || ""
    }));
    console.log("Assignment setup state: " + JSON.stringify(assignmentSetupDebug));
    await page.waitForFunction(() => Array.from(document.querySelector("#pc-live-template")?.options || []).some(option => option.value === "browser-smoke-assignment"), { timeout: 5000 });
    await page.locator("#pc-live-template").selectOption("browser-smoke-assignment");
    await page.locator("#pc-live-create").click();
    await page.locator('#pc-live-run [data-report="assignment"]').waitFor();
    const assignmentDownloadPromise = page.waitForEvent("download");
    await page.locator('#pc-live-run [data-report="assignment"]').click();
    const assignmentDownload = await assignmentDownloadPromise;
    const assignmentPath = path.join(output, assignmentDownload.suggestedFilename());
    await assignmentDownload.saveAs(assignmentPath);
    const assignmentPayload = JSON.parse(fs.readFileSync(assignmentPath, "utf8"));
    assert.equal(assignmentPayload.kind, "pp-learner-assignment");
    assert.equal(assignmentPayload.lessonId.length > 0, true, "задание должно быть привязано к занятию");
    assert.equal(assignmentPayload.groupLabel, "DEMO-TRAINING");
    assert.deepEqual(assignmentPayload.scenarioIds, ["s001", "s002"]);

    await page.goto(base + "/learner.html", { waitUntil: "networkidle" });
    await page.locator("#learner-assignment-file").setInputFiles(assignmentPath);
    await page.waitForFunction(() => document.querySelector("#learner-start") && !document.querySelector("#learner-start").disabled);
    assert.match(await page.locator("#learner-assignment-preview").innerText(), /Отказ от помощи/);
    assert.match(await page.locator("#learner-assignment-preview").innerText(), /Двое пострадавших/);
    await page.locator("#learner-code").fill("DEMO-01");
    await page.locator("#learner-start").click();
    await page.waitForURL(/scenarios\.html\?learnerAssignment=1/);
    await page.locator("#scn-choices [data-choice]").first().waitFor();
    for (let scenarioIndex = 0; scenarioIndex < 2; scenarioIndex += 1) {
      await page.locator("#scn-choices [data-choice]").first().click();
      await page.locator("#scn-mission-next").waitFor();
      await page.locator("#scn-mission-next").click();
      if (scenarioIndex === 0) await page.locator("#scn-choices [data-choice]").first().waitFor();
    }
    await page.locator('[data-mission-export="1"]').waitFor();
    assert.match(await page.locator(".mission-stats").innerText(), /Ситуаций\s*2/);
    const reportDownloadPromise = page.waitForEvent("download");
    await page.locator('[data-mission-export="1"]').click();
    const reportDownload = await reportDownloadPromise;
    const reportPath = path.join(output, reportDownload.suggestedFilename());
    await reportDownload.saveAs(reportPath);
    const reportPayload = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    assert.equal(reportPayload.kind, "pp-scenario-mission-result");
    assert.equal(reportPayload.assignmentId, assignmentPayload.assignmentId);
    assert.equal(reportPayload.lessonId, assignmentPayload.lessonId);
    assert.equal(reportPayload.groupLabel, assignmentPayload.groupLabel);
    assert.equal(reportPayload.studentCode, "DEMO-01");
    assert.equal(reportPayload.results.length, 2);

    await page.goto(base + "/teachers.html", { waitUntil: "networkidle" });
    const importStatusBefore = await page.locator("#pc-status").innerText();
    await page.locator("#pc-scenario-import").click();
    await page.locator("#pc-scenario-file").setInputFiles(reportPath);
    await page.waitForFunction(previous => {
      const current = document.querySelector("#pc-status")?.innerText || "";
      return current && current !== previous;
    }, importStatusBefore, { timeout: 10000 });
    const importDebug = await page.evaluate(() => ({
      status: document.querySelector("#pc-status")?.innerText || "",
      selectedStudent: document.querySelector("#pc-scenario-student")?.value || "",
      selectedSession: document.querySelector("#pc-session")?.value || "",
      liveText: document.querySelector("#pc-live-run")?.innerText || ""
    }));
    console.log("Scenario report import state: " + JSON.stringify(importDebug));
    assert.match(importDebug.status, /Импортировано ситуаций: 2/, "отчёт должен импортироваться: " + importDebug.status);
    assert.match(importDebug.status, /Статус задания в пульте обновлён/);
    assert.match(await page.locator("#pc-live-run").innerText(), /Отчёты получены[\s\S]*1 \/ 4/);
    assert.match(await page.locator("#pc-live-run").innerText(), /Отчёт получен · задание выполнено/);

    // Re-importing the same report must be rejected without incrementing the received-report counter.
    await page.locator("#pc-scenario-import").click();
    await page.locator("#pc-scenario-file").setInputFiles(reportPath);
    await page.waitForFunction(() => /уже импортирован/.test(document.querySelector("#pc-status")?.innerText || ""));
    assert.match(await page.locator("#pc-live-run").innerText(), /Отчёты получены[\s\S]*1 \/ 4/);

    await page.locator("#pc-live-journal").waitFor();
    await page.locator("#pc-live-create").click();
    await page.locator("#pc-live-run .pcl-person-code strong").filter({ hasText: "DEMO-01" }).waitFor();
    await page.locator("[data-team-distribute]").click();
    await page.locator('[data-person-field="attendance"]').first().selectOption("present");
    await page.locator('[data-team-task="1"]').fill("Демонстрационное поручение команды");
    await page.locator(".pcl-individual-task-details summary").click();
    await page.locator('[data-person-task="DEMO-01"]').fill("Демонстрационное индивидуальное поручение");
    await page.locator(".pcl-task-assignments-form button[type=submit]").click();
    await page.locator("#pc-live-status").waitFor();
    assert.match(await page.locator("#pc-live-status").innerText(), /сохран|задани/i);

    await page.locator("#pc-jump").selectOption("tp-lesson-builder");
    await page.locator("#tl-duration").selectOption("90");
    await page.locator("#tl-generate").click();
    await page.locator("#tl-total").waitFor();
    assert.match(await page.locator("#tl-total").innerText(), /90 минут/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, "teacher-desktop-demo.png"), fullPage: true });

    const downloadPromise = page.waitForEvent("download");
    await page.locator('[data-report="csv"]').click();
    const download = await downloadPromise;
    const csvPath = path.join(output, download.suggestedFilename());
    await download.saveAs(csvPath);
    const csv = fs.readFileSync(csvPath, "utf8");
    assert.ok(csv.charCodeAt(0) === 0xFEFF, "CSV должен содержать UTF-8 BOM");
    assert.match(csv, /DEMO-01/);
    assert.match(csv, /Демонстрационное поручение команды/);

    await page.locator("#pc-jump").selectOption("tp-protocol");
    await page.locator("#tp-print-protocol").click();
    assert.equal(await page.evaluate(() => window.__printCalls), 1, "кнопка печати должна вызывать окно печати");
    assert.ok(await page.locator("body").evaluate(el => el.classList.contains("print-protocol")));
    await page.emulateMedia({ media: "print" });
    const printStyles = await page.evaluate(() => ({
      protocol: getComputedStyle(document.querySelector("#tp-protocol")).display,
      printed: document.querySelector("#tp-protocol").getBoundingClientRect().height > 0,
      journal: getComputedStyle(document.querySelector("#pp-classroom")).display,
      header: getComputedStyle(document.querySelector(".topbar")).display
    }));
    assert.equal(printStyles.protocol, "block");
    assert.equal(printStyles.printed, true);
    assert.equal(printStyles.journal, "none");
    assert.equal(printStyles.header, "none");
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    assert.equal(await page.locator("body").evaluate(el => el.classList.contains("print-protocol")), false);
    await page.emulateMedia({ media: "screen" });

    await page.reload({ waitUntil: "networkidle" });
    const persistence = await page.evaluate(() => ({
      consent: localStorage.getItem("pp-classroom-consent"),
      journal: localStorage.getItem("pp-classroom-v1"),
      live: localStorage.getItem("pp-live-classroom-v1"),
      workspaceHidden: document.querySelector("#pc-workspace").hidden,
      rosterText: document.querySelector("#pc-roster").innerText
    }));
    console.log("Persistence diagnostics: " + JSON.stringify({
      consent: persistence.consent,
      journalPresent: Boolean(persistence.journal),
      journalHasDemo: Boolean(persistence.journal && persistence.journal.includes("DEMO-01")),
      livePresent: Boolean(persistence.live),
      liveHasTask: Boolean(persistence.live && persistence.live.includes("Демонстрационное поручение команды")),
      workspaceHidden: persistence.workspaceHidden,
      rosterText: persistence.rosterText.slice(0, 180)
    }));
    assert.equal(persistence.consent, "1", "согласие на локальное сохранение должно пережить перезагрузку");
    assert.ok(persistence.journal && persistence.journal.includes("DEMO-01"), "демонстрационный журнал должен сохраняться в localStorage");
    await page.locator('#pc-roster th[scope="row"]').filter({ hasText: "DEMO-01" }).waitFor();
    const restoredTeamTask = page.locator('#pc-live-run textarea[data-team-task="1"]');
    const restoredIndividualTask = page.locator('#pc-live-run textarea[data-person-task="DEMO-01"]');
    await restoredTeamTask.waitFor();
    assert.equal(await restoredTeamTask.inputValue(), "Демонстрационное поручение команды");
    assert.equal(await restoredIndividualTask.inputValue(), "Демонстрационное индивидуальное поручение");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, "teacher-desktop-persisted.png"), fullPage: true });

    await visit("teachers.html", 390, 844);
    await page.screenshot({ path: path.join(output, "teacher-mobile.png"), fullPage: true });

    await visit("learner.html", 390, 844);
    await page.screenshot({ path: path.join(output, "learner-mobile.png"), fullPage: true });

    await visit("index.html", 390, 844);
    const mobileMenu = page.locator(".nav-toggle");
    const menuBox = await mobileMenu.boundingBox();
    assert.ok(menuBox && menuBox.width >= 44 && menuBox.height >= 44, "mobile navigation toggle must meet the 44px touch target");
    await mobileMenu.click();
    assert.equal(await mobileMenu.getAttribute("aria-expanded"), "true", "mobile navigation must expose its expanded state");
    await page.locator("#main-nav.open").waitFor();
    assert.equal(await page.locator(".nav-backdrop.show").count(), 1, "mobile navigation must expose its dismissible backdrop");
    await page.keyboard.press("Escape");
    assert.equal(await mobileMenu.getAttribute("aria-expanded"), "false", "Escape must close mobile navigation");
    const practiceMenu = page.locator(".atlas-group").filter({has: page.locator('a[href="scenarios.html"]')});
    await mobileMenu.click();
    await practiceMenu.locator("summary").click();
    await practiceMenu.locator('a[href="scenarios.html"]').waitFor({state: "visible"});
    await page.keyboard.press("Escape");
    assert.equal(await practiceMenu.getAttribute("open"), null);
    await page.keyboard.press("Escape");
    assert.equal(await mobileMenu.getAttribute("aria-expanded"), "false");
    await page.locator(".atlas-search").click();
    await page.locator("#cmdk-input").waitFor({state: "visible"});
    await page.keyboard.press("Escape");
    assert.ok(await page.locator(".atlas-search").evaluate(el => el === document.activeElement),
      "Escape must return focus from search to the Atlas cover");
    await page.screenshot({ path: path.join(output, "home-mobile.png"), fullPage: true });


    // Full public-site route sweep: every remaining page at desktop and mobile widths.
    const remainingPages = [
      "about.html", "alg.html", "faq.html", "feedback.html",
      "glossary.html", "guide.html", "international.html", "method.html", "npa.html",
      "progress.html", "reference.html", "scenarios.html", "search.html", "special-conditions.html", "tests.html", "tools.html"
    ];
    for (const route of remainingPages) {
      await visit(route, 1365, 900);
      await visit(route, 390, 844);
      if (route === "progress.html") {
        assert.equal(await page.locator("#pp-adaptive-root").count(), 1, "adaptive learning section must exist on mobile");
        const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        assert.equal(mobileOverflow, false, "progress page must not overflow horizontally on mobile");
      }
    }


    // Verify adaptive-learning persistence and teacher report export through the real page.
    await visit("progress.html", 1365, 900);
    await page.evaluate(() => localStorage.setItem("pp-progress-consent", "1"));
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => document.dispatchEvent(new CustomEvent("pp:scenario-complete", { detail: {
      id: "s031", title: "Browser smoke scenario", topic: "bleed", level: 1,
      correct: 1, total: 1, elapsedSeconds: 12, completedAt: Date.now(), decisions: []
    }})));
    await page.locator("[data-adaptive-action=\"json\"]").waitFor();
    const adaptiveReportDownloadPromise = page.waitForEvent("download");
    await page.locator("[data-adaptive-action=\"json\"]").click();
    const adaptiveReportDownload = await adaptiveReportDownloadPromise;
    assert.equal(adaptiveReportDownload.suggestedFilename(), "first-aid-learning-report.json", "teacher report export must download a JSON file");
    const adaptiveReport = JSON.parse(fs.readFileSync(await adaptiveReportDownload.path(), "utf8"));
    assert.equal(adaptiveReport.summary.find(row => row.topic === "bleed").score, 100);
    assert.ok(adaptiveReport.attempts.some(row => row.id === "s031"));
    await page.evaluate(() => localStorage.clear());

    // Exercise core interactive learning flows, not only page navigation.
    await visit("alg.html", 1365, 900);
    await page.locator("#tab-steps").click();
    await page.locator("#step-card").waitFor();
    assert.ok((await page.locator("#step-card").innerText()).trim().length > 10, "пошаговый алгоритм должен отображать содержимое");
    const step = index => page.locator('#step-card [data-ans="' + index + '"]').click();
    await step(0);
    await step(0);
    await step(1);
    assert.match(await page.locator("#step-card .step-note").innerText(),/Кровотечение продолжается/);
    await step(0);
    await step(1);
    await step(2);
    assert.match(await page.locator("#step-card .step-note").innerText(),/СЛР/);
    assert.equal(await page.locator("#step-card [data-ans]").count(),3);
    await step(1);
    await step(0);
    assert.equal(await page.locator("#step-card .step-done").count(),1);
    await page.locator("#tab-scheme").click();
    await page.locator('#flow [data-node="1"]').click();
    await page.locator("#node-panel:not([hidden])").waitFor();
    assert.ok((await page.locator("#np-body").innerText()).length > 30, "узел алгоритма должен открывать подробное описание");

    await visit("tests.html", 1365, 900);
    await page.locator('#test-list [data-test]').first().waitFor();
    const quizSourceBefore = await page.evaluate(async () => JSON.stringify(await PP.loadJson("tests/test-01-obiazannosti.json")));
    await page.locator('#test-list [data-test]').first().click();
    await page.locator("#q-next").waitFor();
    assert.equal(await page.evaluate(async () => JSON.stringify(await PP.loadJson("tests/test-01-obiazannosti.json"))), quizSourceBefore, "starting a quiz must not mutate cached source data");
    assert.ok((await page.locator(".q-text").innerText()).length > 10, "тест должен загружать первый вопрос");
    await page.locator(".q-opt input").first().check();
    await capture("test", ".q-opts");
    await page.locator("#q-next").click();
    await page.waitForFunction(() => {
      const count = document.querySelector(".q-count");
      return count && /2\s/.test(count.textContent);
    });
    assert.ok((await page.locator(".q-text").innerText()).length > 10, "тест должен переходить к следующему вопрос");
    const questionCount = JSON.parse(quizSourceBefore).questions.length;
    for (let index = 1; index < questionCount; index++) {
      if (await page.locator("#q-input").count()) await page.fill("#q-input", "DEMO");
      else await page.locator(".q-opt input").first().check();
      await page.locator("#q-next").press("Enter");
    }
    assert.equal(await page.locator(".review-item").count(), questionCount);
    assert.ok((await page.locator(".rv-expl").first().innerText()).trim().length > 0);
    await capture("test-result", ".rv-expl");
    await require("./course-quiz.cjs")(page);

    await visit("scenarios.html", 1365, 900);
    await page.locator("#scn-q").fill("zz-no-matching-case-987654");
    await page.waitForFunction(() => Array.from(document.querySelectorAll("[data-mission], [data-incident], [data-random]")).every(button => button.disabled) && document.querySelectorAll("[data-mission]").length > 0);
    assert.equal(await page.locator("#pane-player").isVisible(), false);
    await page.locator("#scn-q").fill("");
    await page.locator("[data-random]:enabled").waitFor();
    await page.locator('#scn-list [data-open]').first().waitFor();
    await page.locator('#scn-list [data-open]').first().click();
    await page.locator("#scn-title").waitFor();
    await page.locator("#scn-choices [data-choice]").first().waitFor();
    const scenarioCaptionBefore = (await page.locator("#scn-caption").innerText()).trim();
    const scenarioChoicesBefore = await page.locator("#scn-choices [data-choice]").allTextContents();
    await page.locator("#scn-choices [data-choice]").first().click();
    const scenarioCaptionAfter = (await page.locator("#scn-caption").innerText()).trim();
    const scenarioChoicesAfter = await page.locator("#scn-choices [data-choice]").allTextContents();
    const scenarioFeedback = (await page.locator("#scn-note").innerText()).trim()
      || (await page.locator("#scn-debrief").innerText()).trim();
    assert.ok(scenarioFeedback || scenarioCaptionAfter !== scenarioCaptionBefore
      || JSON.stringify(scenarioChoicesAfter) !== JSON.stringify(scenarioChoicesBefore),
      "выбор в ситуации должен переводить на следующий этап или показывать обратную связь");

    // Every guided route must preserve the first error after remediation.
    const chains = JSON.parse(fs.readFileSync("scenarios/bank.json","utf8")).items.filter(x => x.steps);
    assert.equal(chains.length, 8);
    const responseTimes = [];
    for (const chain of chains) {
      await visit("scenarios.html?case=" + chain.id, 390, 844);
      for (const [i, id] of chain.steps.entries()) {
        const choices = chain.scenes[id].choices;
        const right = choices.findIndex(c => c.correct);
        const first = i === 0 ? choices.findIndex(c => !c.correct) : right;
        const button = page.locator('[data-choice="' + first + '"]');
        await button.waitFor();
        await page.locator("#scn-stage img").evaluate(img => img.decode());
        if (chain.id === "k06" && i < 2) {
          await capture("case-" + i, "#scn-stage");
          if (!i) await capture("choice", "#scn-choices");
        }
        responseTimes.push(await button.evaluate(el => {
          const start = performance.now();
          el.click();
          return performance.now() - start;
        }));
        if (chain.id === "k06" && i === 0) await capture("correction", "[data-correct-step]");
        if (i === 0) await page.locator('[data-correct-step="' + right + '"]').click();
        if (i + 1 < chain.steps.length) await page.locator("#scn-next").click();
      }
      assert.ok((await page.locator(".pp-quality").innerText()).includes(Math.round(100*(chain.steps.length-1)/chain.steps.length) + "%"));
      if (chain.id === "k06") await capture("first-attempt", ".pp-quality");
    }
    console.log("Decision handler ms (synthetic click, excludes paint)", JSON.stringify(responseTimes));
    await visit("scenarios.html?topic=bleed&level=2", 390, 844);
    assert.ok(await page.locator('.chip[data-lvl="2"].is-on').count(), "рекомендованный уровень сложности должен применяться к списку ситуаций");
    assert.ok(await page.locator('.chip[data-topic="bleed"].is-on').count(), "персональный маршрут должен сохранять фильтр слабой темы");
    await page.evaluate(() => {
      sessionStorage.setItem("pp-learner-code-v1","T01");
      sessionStorage.setItem("pp-learner-assignment-v1",JSON.stringify({
        kind:"pp-learner-assignment",version:1,assignmentId:"check",title:"Контроль",
        mode:"exam",scenarioIds:["s001","s003","k01"]
      }));
    });
    await visit("scenarios.html?learnerAssignment=1", 390, 844);
    for (const [missionIndex, count] of [3,4,3].entries()) {
      assert.equal(await page.locator("[data-choice]").count(), count);
      assert.equal(await page.locator("#scn-note:visible").count(),0);
      // Hold the first exam decision long enough to verify a non-zero elapsed time in the debrief.
      if (missionIndex === 0) await page.waitForTimeout(1100);
      await page.locator("[data-choice]").first().click();
      assert.equal(await page.locator(".scn-review,.verdict,.scn-summary,[data-next],.pp-quality").count(),0);
      if (await page.locator("#scn-next").count()) {
        for (let i=1;i<5;i++) {
          await page.locator("#scn-next").click();
          await page.locator("[data-choice]").first().click();
        }
      }
      await page.locator("#scn-mission-next").click();
    }
    assert.equal(await page.locator(".mission-review").count(),3);
    await page.locator(".mission-review summary").first().press("Enter");
    await page.locator(".mission-review li small").first().waitFor({state:"visible"});
    await capture("exam", ".mission-review li small");
    const decisionTiming = await page.locator(".mission-review li small").allTextContents();
    assert.ok(decisionTiming.some(text => text.includes("Время на решение:") && /0:0[1-9]|0:[1-9][0-9]/.test(text)),
      "экзаменационный разбор должен показывать ненулевое время принятия решения");

    await visit("tools.html", 1365, 900);
    await page.locator("#tq-start").evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
    await page.locator("#tq-start").click();
    await page.waitForFunction(() => document.querySelector("#tq-status-text")?.textContent.length > 0);
    assert.notEqual(await page.locator("#tq-clock").innerText(), "", "таймер жгута должен отображать время");
    await page.waitForFunction(() => document.querySelector("#tq-clock").textContent !== "00:00");
    await page.locator("#tq-reset").press("Space");
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-tourniquet-start-v1")), null);
    assert.equal((await page.locator("#tq-clock").innerText()).trim(), "00:00", "сброс таймера должен возвращать 00:00");
    const checklist = page.locator("#checklist input[type=checkbox]").first();
    await checklist.press("Space");
    assert.ok(await checklist.isChecked(), "пункт чек-листа должен отмечаться с клавиатуры");
    await page.reload({waitUntil:"networkidle"});
    assert.ok(await checklist.isChecked(), "отметка должна восстановиться при перезагрузке");
    await checklist.evaluate(el => el.scrollIntoView({block:"center", behavior:"instant"}));
    await checklist.uncheck();
    assert.equal(await checklist.isChecked(), false, "щелчок мыши снимает отметку");

    await visit("method.html", 1365, 900);
    await page.locator("#method-list a[data-art]").first().waitFor();
    await page.locator("#method-search").fill("кровотечение");
    await page.waitForFunction(() => document.querySelectorAll("#method-list a[data-art]").length > 0);
    assert.ok((await page.locator("#method-content").innerText()).length > 30, "поиск по методичке должен показывать материал");

    await visit("npa.html", 1365, 900);
    await page.locator("#npa-content .article").first().waitFor();
    await page.locator("#npa-search").fill("первая помощь");
    await page.waitForFunction(() => document.querySelectorAll("#npa-content mark").length > 0);
    assert.ok((await page.locator("#npa-content").innerText()).length > 30, "поиск по нормативным актам должен находить текст");

    await visit("index.html", 1365, 900);
    const languageSelect = page.locator("[data-lang-select]").first();
    if (await languageSelect.count()) {
      await languageSelect.selectOption("en");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      const englishChrome = await page.locator(".topbar .brand-text, .topbar .nav").allInnerTexts();
      assert.ok(englishChrome.length > 0, "английская локализация шапки должна быть доступна");
      assert.doesNotMatch(englishChrome.join(" "), /[А-Яа-яЁё]{3,}/, "в английской шапке и навигации не должно оставаться русских фрагментов");
      assert.match(englishChrome.join(" "), /Reference/, "пункт «Справочник» должен переводиться как Reference");

      const zhJsonResponsePromise = page.waitForResponse(
        response => response.url().includes("/js/i18n-zh.json"),
        { timeout: 20000 }
      ).catch(() => null);
      await languageSelect.selectOption("zh");
      await page.waitForFunction(() => document.documentElement.lang === "zh" &&
        window.PP_I18N_ZH && window.PP_I18N_ZH["Главная"] === "首页" &&
        document.querySelector(".topbar .nav")?.innerText.includes("首页"), null, { timeout: 15000 });
      const zhJsonResponse = await zhJsonResponsePromise;
      const zhDiagnostics = await page.evaluate(() => ({
        loader: window.__ppZhLoadDiagnostics || null,
        dictionaryKeys: Object.keys(window.PP_I18N_ZH || {}).length,
        brand: document.querySelector(".brand-title")?.textContent?.trim() || "",
        subtitle: document.querySelector(".brand-sub")?.textContent?.trim() || "",
        navigation: Array.from(document.querySelectorAll(".topbar .nav a")).filter(node => ["index.html", "npa.html", "alg.html", "method.html", "tests.html", "scenarios.html", "tools.html"].includes(node.getAttribute("href"))).map(node => node.textContent.trim())
      }));
      console.log("Chinese locale network diagnostics: " + JSON.stringify({
        jsonStatus: zhJsonResponse ? zhJsonResponse.status() : null,
        contentLength: zhJsonResponse ? (await zhJsonResponse.body()).length : null,
        ...zhDiagnostics
      }));
      assert.ok(zhJsonResponse && zhJsonResponse.ok() && zhJsonResponse.url().includes("v=9.73"), "китайский словарь JSON должен загружаться с новой версией кеша по HTTP 200");
      const settingsRev = require("node:crypto").createHash("sha256")
        .update(fs.readFileSync(path.join(__dirname, "../js/settings.js")))
        .digest("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 14);
      assert.ok(await page.evaluate(rev => performance.getEntriesByType("resource").some(entry =>
        entry.name.endsWith("/js/settings.js?v=" + rev)), settingsRev), "Версия settings.js должна соответствовать содержимому файла");
      assert.ok(zhDiagnostics.dictionaryKeys > 0, "китайский словарь должен быть загружен и разобран");
      assert.equal(zhDiagnostics.brand, "急救", "название сайта должно быть переведено на китайский");
      assert.equal(zhDiagnostics.subtitle, "面向警察", "подзаголовок сайта должен быть переведён на китайский");
      assert.deepEqual(zhDiagnostics.navigation.slice(0, 7), ["首页", "规范性法律文件", "急救流程", "教学材料", "自我检测", "情景演练", "工具"],
        "основные семь пунктов навигации должны быть переведены на китайский");
      assert.doesNotMatch(zhDiagnostics.navigation.join(" "), /[А-Яа-яЁё]{3,}/,
        "дополнительные пункты навигации также не должны содержать русские фрагменты");
      const chineseChrome = await page.locator(".topbar .brand-text, .topbar .nav").allInnerTexts();
      assert.ok(chineseChrome.length > 0, "китайская локализация шапки должна быть доступна");
      assert.doesNotMatch(chineseChrome.join(" "), /[А-Яа-яЁё]{3,}/, "в китайской шапке и навигации не должно оставаться русских фрагментов");

      await languageSelect.selectOption("ru");
      await page.waitForFunction(() => document.documentElement.lang === "ru");
      assert.match(await page.locator(".topbar .nav").innerText(), /Главная/, "возврат на русский должен восстановить исходную навигацию");
    }


    // Verify EN → ZH → RU switching on every public page with the shared selector.
    const localeRoutes = [
      "about.html", "alg.html", "faq.html", "feedback.html", "glossary.html",
      "guide.html", "international.html", "learner.html", "method.html", "npa.html", "progress.html", "reference.html",
      "scenarios.html", "search.html", "special-conditions.html", "teachers.html", "tests.html", "tools.html"
    ];
    for (const route of localeRoutes) {
      await page.goto(base + "/" + route, { waitUntil: "networkidle" });
      const selector = page.locator("[data-lang-select]").first();
      assert.equal(await selector.count(), 1, "Missing language selector on " + route);

      await selector.selectOption("en");
      await page.waitForFunction(() => document.documentElement.lang === "en"
        && window.PP_I18N && Object.keys(window.PP_I18N).length > 0
        && document.querySelector(".topbar .nav")?.innerText.includes("Home"),
      null, { timeout: 15000 });
      const englishPageChrome = await page.locator(".topbar .brand-text, .topbar .nav").allInnerTexts();
      assert.ok(englishPageChrome.length > 0, "английская шапка должна быть доступна на " + route);
      assert.doesNotMatch(englishPageChrome.join(" "), /[А-Яа-яЁё]{3,}/,
        "на странице " + route + " не должно оставаться русских фрагментов в английской шапке и навигации");
      if (route === "learner.html") {
        assert.match(englishPageChrome.join(" "), /Learner assignment/,
          "название кабинета курсанта должно быть переведено на английский");
      }

      await selector.selectOption("zh");
      await page.waitForFunction(() => document.documentElement.lang === "zh"
        && window.PP_I18N_ZH && Object.keys(window.PP_I18N_ZH).length > 0
        && document.querySelector(".topbar .nav")?.innerText.includes("首页"),
      null, { timeout: 15000 });
      const chinesePageChrome = await page.locator(".topbar .brand-text, .topbar .nav").allInnerTexts();
      assert.ok(chinesePageChrome.length > 0, "китайская шапка должна быть доступна на " + route);
      assert.doesNotMatch(chinesePageChrome.join(" "), /[А-Яа-яЁё]{3,}/,
        "на странице " + route + " не должно оставаться русских фрагментов в китайской шапке и навигации");
      if (route === "learner.html") {
        assert.match(chinesePageChrome.join(" "), /学员任务/,
          "название кабинета курсанта должно быть переведено на китайский");
      }

      await selector.selectOption("ru");
      await page.waitForFunction(() => document.documentElement.lang === "ru"
        && document.querySelector(".topbar .nav")?.innerText.includes("Главная"),
      null, { timeout: 15000 });
      const russianPageChrome = await page.locator(".topbar .brand-text, .topbar .nav").allInnerTexts();
      assert.match(russianPageChrome.join(" "), /Задание курсанту|Главная/,
        "возврат на русский должен восстановить исходную навигацию на " + route);
      console.log("Locale round-trip passed: " + route);
    }

    // Exercise the newly added knowledge sections at desktop/mobile sizes and in all locales.
    for (const route of ["international.html", "special-conditions.html"]) {
      await visit(route, 1365, 900);
      const expectedCards = route === "international.html" ? 9 : 5;
      const cardRoot = route === "international.html" ? "#international-sources" : "#special-tracks";
      if (route === "international.html") {
        await page.locator("#international-categories .knowledge-card").first().waitFor({ timeout: 10000 });
        assert.equal(await page.locator("#international-categories .knowledge-card").count(), 4,
          "международный каталог должен загрузить все четыре категории");
      }
      await page.locator(cardRoot + " .knowledge-card").first().waitFor({ timeout: 10000 });
      assert.equal(await page.locator(cardRoot + " .knowledge-card").count(), expectedCards,
        route + " должен загрузить полный набор динамических карточек");
      await page.screenshot({ path: path.join(output, route.replace(".html", "") + "-desktop.png"), fullPage: true });

      const selector = page.locator("[data-lang-select]").first();
      assert.equal(await selector.count(), 1, route + " должен содержать переключатель языка");
      await selector.selectOption("en");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      await page.waitForFunction(({ root, count }) => {
        const node = document.querySelector(root);
        return node && node.querySelectorAll(".knowledge-card").length === count
          && !/[А-Яа-яЁё]{3,}/.test(node.innerText);
      }, { root: cardRoot, count: expectedCards }, { timeout: 10000 });
      const englishText = await page.locator("#main").innerText();
      assert.doesNotMatch(englishText, /[А-Яа-яЁё]{3,}/,
        route + " EN не должен оставлять русские фрагменты в основном содержимом");

      await selector.selectOption("zh");
      await page.waitForFunction(() => document.documentElement.lang === "zh");
      await page.waitForFunction(({ root, count }) => {
        const node = document.querySelector(root);
        return node && node.querySelectorAll(".knowledge-card").length === count
          && !/[А-Яа-яЁё]{3,}/.test(node.innerText);
      }, { root: cardRoot, count: expectedCards }, { timeout: 10000 });
      const chineseText = await page.locator("#main").innerText();
      assert.doesNotMatch(chineseText, /[А-Яа-яЁё]{3,}/,
        route + " ZH не должен оставлять русские фрагменты в основном содержимом");

      await selector.selectOption("ru");
      await page.waitForFunction(() => document.documentElement.lang === "ru");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(100);
      const mobileDimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
      }));
      assert.ok(mobileDimensions.document <= mobileDimensions.viewport + 1
        && mobileDimensions.body <= mobileDimensions.viewport + 1,
      route + " RU mobile не должен иметь горизонтального переполнения: " + JSON.stringify(mobileDimensions));
      assert.equal(await page.locator(cardRoot + " .knowledge-card").count(), expectedCards,
        route + " RU mobile должен сохранить все карточки");
      await page.screenshot({ path: path.join(output, route.replace(".html", "") + "-mobile.png"), fullPage: true });
    }

    // Verify that the installed PWA service worker serves a core page offline.
    const offlineContext = await browser.newContext({ serviceWorkers: "allow" });
    const offlinePage = await offlineContext.newPage();
    const offlineErrors = [];
    offlinePage.on("pageerror", error => offlineErrors.push(error.message));
    await offlinePage.goto(base + "/index.html", { waitUntil: "networkidle" });
    await offlinePage.waitForFunction(() => "serviceWorker" in navigator);
    await offlinePage.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve => {
          navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
          setTimeout(resolve, 8000);
        });
      }
    });
    assert.equal(await offlinePage.evaluate(() => Boolean(navigator.serviceWorker.controller)), true,
      "service worker должен управлять страницей до проверки офлайн-режима");
    const offlineSession = await offlineContext.newCDPSession(offlinePage);
    await offlineSession.send("Network.enable");
    await offlineSession.send("Network.emulateNetworkConditions", {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
    });
    const offlineResponse = await offlinePage.goto(base + "/alg.html", { waitUntil: "domcontentloaded" });
    assert.ok(offlineResponse && offlineResponse.ok(), "алгоритм должен открываться без сети из офлайн-кэша");
    assert.ok((await offlinePage.locator("main").innerText()).length > 100, "офлайн-страница должна содержать учебный материал");
    assert.deepEqual(offlineErrors, [], "офлайн-режим не должен вызывать ошибки JavaScript");
    const offlineProgressResponse = await offlinePage.goto(base + "/progress.html", { waitUntil: "domcontentloaded" });
    assert.ok(offlineProgressResponse && offlineProgressResponse.ok(), "страница адаптивного обучения должна открываться без сети");
    await offlinePage.locator("#pp-adaptive-root").waitFor();
    assert.ok(await offlinePage.locator("link[href*=\"adaptive-learning.css\"]").count(), "стили адаптивного обучения должны быть доступны в офлайн-кэше");
    await offlineContext.close();

    assert.deepEqual(failedRequests, [], "ресурсы не должны завершаться сетевой ошибкой");
    assert.deepEqual(failedResponses, [], "страницы не должны запрашивать отсутствующие локальные ресурсы");
    assert.deepEqual(errors, [], "страницы не должны выдавать ошибки JavaScript/console");
    await require("./classroom-workflow.cjs")(browser, base);
    await require("./settings-functional.cjs")(browser, base);
    console.log("Browser smoke passed: all 19 public pages desktop/mobile plus algorithm, quiz, scenario, first-aid tools, manual/NPA search, language switching with mixed-language chrome assertions, service-worker offline navigation, teacher journal, live classroom, teams, attendance, tasks, lesson builder, CSV, print scope and persistence.");
    console.log("Browser timing summary: " + JSON.stringify(pageTimings));
    console.log("Screenshots and CSV saved to " + output);
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
