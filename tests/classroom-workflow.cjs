"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

// Two independent browser profiles. Only downloaded files pass between them.
module.exports = async function checkClassroom(browser, base) {
  const options = { serviceWorkers: "block", reducedMotion: "reduce", viewport: {width: 360, height: 800} };
  const teacher = await browser.newPage(options);
  const learner = await browser.newPage(options);
  const errors = [];
  for (const page of [teacher, learner]) {
    page.setDefaultTimeout(7500);
    page.on("pageerror", error => errors.push(error.message));
  }
  async function download(page, selector) {
    const file = page.waitForEvent("download");
    await page.click(selector);
    return JSON.parse(fs.readFileSync(await (await file).path(), "utf8"));
  }
  function json(data) {
    return { name:"work.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify(data)) };
  }
  async function readReport(payload) {
    await teacher.waitForFunction(() => document.getElementById("pp-classroom")?.dataset.journalPending !== "true" && !!window.PP_CLASSROOM_APP?.isEnabled());
    const [chooser] = await Promise.all([teacher.waitForEvent("filechooser"), teacher.click("#pc-scenario-import")]);
    await chooser.setFiles(json(payload));
  }
  async function checkLayout(page) {
    for (const width of [320, 393, 768, 1365]) {
      await page.setViewportSize({width, height: 820});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, page.url() + " overflow at " + width + "px: " + overflow);
    }
    await page.setViewportSize(options.viewport);
  }
  try {
    await teacher.goto(base + "/teachers.html");
    await teacher.check("#pc-consent");
    await teacher.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1"&&document.getElementById("pp-classroom").dataset.journalPending!=="true"&&!!window.PP_CLASSROOM_APP?.isEnabled());
    await teacher.fill("#pc-group", "Г-10");
    await teacher.fill("#pc-title", "Контрольная работа");
    await teacher.click("#pc-session-form button");
    await teacher.waitForFunction(()=>{const id=document.querySelector("#pc-session")?.value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.find(x=>x.id===id);return s?.group==="Г-10"&&s.title==="Контрольная работа"&&document.getElementById("pp-classroom").dataset.journalPending!=="true";});
    await teacher.fill("#pc-student-codes-bulk", "А-01,А-02,а-01");
    await teacher.click("#pc-student-bulk-add");
    await teacher.waitForFunction(()=>{const id=document.querySelector("#pc-session")?.value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.find(x=>x.id===id);return s?.students?.length===2&&s.students.some(x=>x.code==="А-01")&&s.students.some(x=>x.code==="А-02")&&document.getElementById("pp-classroom").dataset.journalPending!=="true"&&document.querySelectorAll("#pc-quiz-student option").length===2;});
    assert.equal(await teacher.locator("#pc-quiz-student option").count(), 2);
    const lesson = await teacher.inputValue("#pc-session");
    assert.equal(await teacher.locator("#pc-live-recover").count(), 0);
    assert.ok(await teacher.locator("#pc-live-create").isEnabled());
    await teacher.click("#pc-live-create");
    await teacher.selectOption("#pcl-mode","exam");
    await teacher.fill("#pcl-filter","Отказ");
    await teacher.selectOption("#pcl-add-case","s001");
    await teacher.selectOption("#pcl-add-case","s002");
    await teacher.fill("#pcl-brief","Проверьте все решения");
    await teacher.click("[data-team-distribute]");
    await teacher.click(".pcl-individual-task-details summary");
    await teacher.fill('[data-person-task="А-01"]',"Доклад");
    await teacher.fill('[data-person-task="А-02"]',"Наблюдение");
    await teacher.click(".pcl-task-assignments-form button");
    await teacher.selectOption("#pcl-recipient","А-02");
    const personal = await download(teacher,'[data-report="assignment"]');
    assert.match(personal.briefing,/Наблюдение/);
    assert.doesNotMatch(JSON.stringify(personal),/Доклад|А-01/);
    const task = await download(teacher,'[data-report="assignment"]');
    assert.equal(task.mode,"exam");
    assert.equal(task.briefing, "Проверьте все решения");
    assert.deepEqual(task.scenarioIds,["s001","s002"]);
    await checkLayout(teacher);
    for (const id of ["pc-delete-session","pc-delete-all"]) {
      teacher.once("dialog", dialog => dialog.dismiss());
      await teacher.click("#" + id);
      assert.deepEqual(await download(teacher,'[data-report="assignment"]'), task);
    }
    await teacher.click("#pc-demo-load");
    await teacher.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.length===2&&document.getElementById("pp-classroom").dataset.journalPending!=="true"&&document.querySelectorAll("#pc-session option").length===2);
    assert.equal(await teacher.locator("#pc-session option").count(), 2);
    await teacher.selectOption("#pc-live-journal",lesson);
    assert.equal(await teacher.inputValue("#pc-session"),lesson);
    await teacher.reload();
    assert.equal(await teacher.inputValue("#pc-session"),lesson);
    assert.equal(await teacher.locator("#pc-scenario-student option").count(),2);
    await learner.goto(base + "/learner.html");
    await learner.setInputFiles("#learner-assignment-file",json({...task,scenarioIds:["absent","s002"]}));
    await learner.waitForSelector("#learner-assignment-preview:not([hidden])");
    assert.ok(await learner.isDisabled("#learner-start"));
    await learner.setInputFiles("#learner-assignment-file",json(task));
    await learner.fill("#learner-code","А-02");
    await learner.check("#learner-save");
    await learner.waitForSelector("#learner-start:enabled");
    assert.match(await learner.innerText("#learner-assignment-preview"),/Экзамен/);
    await checkLayout(learner);
    await learner.click("#learner-start");
    await learner.locator("[data-choice]").first().click();
    await learner.waitForSelector("#scn-mission-next");
    assert.equal(await learner.locator(".verdict,#scn-export,#scn-restart").count(),0);
    await learner.reload();
    await learner.waitForSelector("[data-choice]");
    // Leaving an unfinished exam clears its checkpoint, even between cases.
    assert.match(await learner.innerText("#scn-title"),/Отказ от помощи/);

    // Exercise the visibility event without unloading the page after the first case is stored.
    const firstCase = require("../scenarios/bank.json").items.find(item => item.id === task.scenarioIds[0]);
    assert.ok(firstCase && !firstCase.steps, "The fixture must start with a single-decision case");
    const options = firstCase.scenes[firstCase.start].choices;
    const [wrong, right] = [options.findIndex(option => !option.correct), options.findIndex(option => option.correct)];
    assert.ok(wrong >= 0 && right >= 0);
    const selectOption = index => learner.locator(`#scn-choices [data-choice="${index}"]`).click();
    await selectOption(wrong);
    await learner.waitForSelector("#scn-mission-next");
    const discarded = await learner.evaluate(() =>
      JSON.parse(sessionStorage.getItem("pp-learner-checkpoint-v1"))?.results?.[0]);
    assert.equal(discarded?.id, task.scenarioIds[0]);
    assert.equal(discarded.correct, 0);
    assert.equal(discarded.decisions.length, 1);

    await learner.evaluate(() => {
      Object.defineProperty(document, "hidden", {configurable:true, value:true});
      try { document.dispatchEvent(new Event("visibilitychange")); }
      finally { Reflect.deleteProperty(document, "hidden"); }
    });
    assert.match(await learner.innerText("#scn-caption"),/ответы сброшены/i);
    assert.equal(await learner.locator("[data-choice],#scn-export,[data-mission-export]").count(), 0);
    assert.deepEqual(await learner.evaluate(() => [
      sessionStorage.getItem("pp-learner-checkpoint-v1"),
      localStorage.getItem("pp-learner-history-v1")
    ]), [null, null], "An interrupted exam must leave neither a checkpoint nor a history record");

    await learner.goto(base + "/learner.html");
    await learner.click("#learner-start");
    await selectOption(right);
    await learner.click("#scn-mission-next");
    assert.match(await learner.innerText("#scn-title"),/Двое пострадавших/);
    await learner.locator("[data-choice]").first().click();
    await learner.click("#scn-mission-next");
    const report = await download(learner,"[data-mission-export]");
    const firstResult = report.results[0];
    assert.equal(firstResult.scenarioId, task.scenarioIds[0]);
    assert.equal(firstResult.correct, 1);
    assert.equal(firstResult.total, 1);
    assert.equal(firstResult.decisions.length, 1);
    assert.equal(firstResult.decisions[0].sceneId, firstCase.start);
    assert.equal(firstResult.decisions[0].correct, true);
    assert.ok(firstResult.decisions[0].text === options[right].text &&
      firstResult.decisions[0].text !== discarded.decisions[0].text,
    "The exported decision must come from the replacement attempt");
    await learner.click('.mission-summary a[href="learner.html"]');
    await learner.waitForSelector("#learner-start:enabled");
    assert.match(await learner.innerText("#learner-start"),/итог/);
    await learner.click("#learner-start");
    assert.deepEqual(await download(learner,"[data-mission-export]"),report);
    assert.equal(await learner.evaluate(() => JSON.parse(localStorage.getItem("pp-learner-history-v1")).length),1);
    await readReport({...report,results:report.results.slice(0,1)});
    await teacher.waitForFunction(() => document.querySelector("#pc-status").textContent.includes("не совпадает"));
    await readReport(report);
    await teacher.waitForFunction(() => document.querySelector("#pc-status").textContent.includes("Импортировано ситуаций"));
    assert.equal(await teacher.inputValue("#pc-card-code"),"А-02");
    assert.equal(await teacher.locator(".pc-scenario-results ul>li").count(),2);
    assert.match(await teacher.innerText("#pc-live-run"),/Отчёты получены\s*1 \/ 2/);
    // Seed 199 synthetic events and verify boundary behavior through the teacher form.
    await teacher.evaluate(() => {
      const key = "pp-live-classroom-v1", state = JSON.parse(localStorage.getItem(key));
      const id = document.querySelector("#pc-live-run").dataset.runId;
      state.runs.find(run => run.id === id).events = Array.from({length:199}, (_, i) =>
        ({at:0, elapsedSeconds:0, text:"Учебная запись " + i, code:""}));
      localStorage.setItem(key, JSON.stringify(state));
    });
    await teacher.reload();
    const eventInput = teacher.locator('.pcl-event-form [name="event"]');
    const eventButton = teacher.locator(".pcl-event-form button");
    await eventInput.fill("Последняя сохранённая заметка");
    await eventButton.click();
    assert.match(await teacher.innerText("#pc-live-status"), /Запись добавлена/);
    assert.equal(await eventInput.inputValue(), "");
    await eventInput.fill("Черновик сверх лимита");
    await eventButton.click();
    assert.match(await teacher.innerText("#pc-live-status"), /Запись не добавлена/);
    assert.equal(await teacher.locator("#pc-live-status").getAttribute("data-state"), "error");
    assert.equal(await eventInput.inputValue(), "Черновик сверх лимита");
    await teacher.reload();
    assert.match(await teacher.innerText("#pc-live-run"), /Достигнут предел в 200 записей/);
    const timeline = await download(teacher, '[data-report="json"]');
    assert.equal(timeline.summary.historyLimitReached, true);
    assert.equal(timeline.timeline.length, 200);
    assert.equal(timeline.timeline[0].text, "Учебная запись 0");
    assert.equal(timeline.timeline[199].text, "Последняя сохранённая заметка");
    // A corrupted live-board value must survive reload, journal edits, and attempts to create a board.
    const damaged = await teacher.evaluate(() => {
      const key = "pp-live-classroom-v1", raw = localStorage.getItem(key).slice(0, -1);
      localStorage.setItem(key, raw);
      return raw;
    });
    await teacher.reload();
    assert.match(await teacher.innerText("#pc-live-status"), /Создание заблокировано/);
    const createBoard = teacher.locator("#pc-live-create");
    assert.ok(await createBoard.isDisabled());
    await createBoard.dispatchEvent("click");
    await teacher.fill("#pc-student-codes-bulk", "А-03");
    await teacher.click("#pc-student-bulk-add");
    assert.ok(await createBoard.isDisabled());
    assert.match(await teacher.innerText("#pc-live-status"), /исходные данные не изменены/);
    assert.equal(await teacher.evaluate(() => localStorage.getItem("pp-live-classroom-v1")), damaged);
    const recoveryDownload = teacher.waitForEvent("download");
    await teacher.click("#pc-live-recover");
    const recovery = await recoveryDownload;
    assert.equal(recovery.suggestedFilename(), "pult-recovery.txt");
    assert.equal(fs.readFileSync(await recovery.path(), "utf8"), damaged);
    await learner.goto(base + "/learner.html");
    await learner.evaluate(() => {
      const key = "pp-learner-history-v1", rows = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key,JSON.stringify([...rows,{...rows[0],studentCode:"Б-01"}]));
    });
    learner.once("dialog", dialog => dialog.accept());
    await learner.click("#learner-history-clear");
    assert.deepEqual(await learner.evaluate(() => JSON.parse(localStorage.getItem("pp-learner-history-v1")).map(r=>r.studentCode)), ["Б-01"]);
    assert.deepEqual(errors,[]);
    console.log("Classroom workflow passed with separate teacher and learner profiles.");
  } finally {
    await teacher.close(); await learner.close();
  }
};
