"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const assignment = '[data-report="assignment"]';
const long = "А".repeat(600);
const role = "\nКоманда 1 · Командир группы";
const student = "QA-A";
const notices = {
  ru: [/До первого скачивания сократите общую инструкцию минимум на/, /инструкция уже закреплена.*создайте новый пульт/,
    /сократите общую инструкцию или поручения/, /инструкция уже закреплена.*Сократите поручение/],
  en: [/Before the first download, shorten the shared instructions by at least/, /already locked.*create a new control board/,
    /shorten the shared instructions or the tasks/, /already locked.*Shorten the team task or the individual task/],
  zh: [/首次下载前，请将通用说明至少缩短/, /通用说明已锁定。.*请新建管理台/, /请将通用说明或任务内容至少缩短/,
    /通用说明已锁定。.*请将团队任务或个人任务至少缩短/]
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try {
    for (const [lang, expected] of Object.entries(notices)) await checkLanguage(browser, lang, expected);
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});

async function checkLanguage(browser, lang, expected) {
  const context = await browser.newContext({locale:lang,serviceWorkers:"block"});
  try {
    await context.addInitScript(language => localStorage.setItem("pp-lang",language),lang);
    await context.route(/^https?:\/\//, route =>
      new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    const teacher = await context.newPage();
    teacher.setDefaultTimeout(7500);
    const errors = [];
    let downloads = 0;
    teacher.on("pageerror", error => errors.push(error.message));
    teacher.on("download", () => downloads++);
    async function download() {
      const file = teacher.waitForEvent("download");
      await teacher.click(assignment);
      const downloaded = await file;
      const raw = fs.readFileSync(await downloaded.path(), "utf8");
      return {raw, task:JSON.parse(raw)};
    }
    const pultBytes = () => teacher.evaluate(() => localStorage.getItem("pp-live-classroom-v1"));
    async function expectWarning(index, excess) {
      const button = teacher.locator(assignment);
      await button.focus();
      await teacher.keyboard.press("Enter");
      const status = teacher.locator("#pc-live-status");
      const text = await status.innerText();
      assert.match(text,expected[index],lang + " warning " + (index + 1));
      assert.match(text,/600/);
      if (excess !== undefined) assert.match(text,new RegExp("(?:^|\\D)" + excess + "(?:\\D|$)"));
      assert.equal(await status.getAttribute("role"),"status");
      assert.equal(await status.getAttribute("aria-live"),"polite");
      assert.equal(await status.getAttribute("data-state"),"error");
      assert.equal(await button.evaluate(el => document.activeElement === el),true,"Keyboard remains at the export button");
    }
    async function newRun() {
      await teacher.click("#pc-live-create");
      await teacher.selectOption("#pcl-add-case","s001");
      await teacher.selectOption("#pcl-add-case","s002");
    }

    await teacher.goto(base + "/teachers.html");
    await teacher.check("#pc-consent");
    await teacher.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");
    await teacher.fill("#pc-group","QA-GROUP");
    await teacher.fill("#pc-title","Модельная выдача");
    await teacher.click("#pc-session-form button");
    await teacher.waitForFunction(()=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="QA-GROUP"&&s.title==="Модельная выдача";});
    await teacher.fill("#pc-student-codes-bulk",student + ",QA-B");
    await teacher.click("#pc-student-bulk-add");
    await teacher.waitForFunction(student=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.students.some(p=>p.code===student)&&s.students.some(p=>p.code==="QA-B");},student);
    await newRun();
    await teacher.click("[data-team-distribute]");
    await teacher.fill("#pcl-brief",long);
    await teacher.locator("#pcl-brief").blur();
    const draft = await pultBytes();
    assert.equal(await teacher.inputValue("#pcl-recipient"), "", "Group is selected for first download");
    await expectWarning(0,role.length);
    assert.equal(await teacher.inputValue("#pcl-brief"),long);
    assert.equal(await pultBytes(),draft,"Rejection must not freeze, mutate, or replace the draft");
    assert.equal(downloads,0);

    const trimmed = long.slice(0,600-role.length);
    await teacher.fill("#pcl-brief",trimmed);
    const group = await download();
    assert.equal(group.task.briefing,trimmed);
    await teacher.selectOption("#pcl-recipient",student);
    const personal = await download();
    assert.equal(personal.task.briefing,trimmed + role);
    assert.equal(personal.task.briefing.length,600);
    assert.deepEqual({...personal.task,briefing:group.task.briefing},group.task,"Schema and non-briefing content stay unchanged");
    const learner = await context.newPage();
    learner.on("pageerror", error => errors.push(error.message));
    await learner.goto(base + "/learner.html");
    await learner.setInputFiles("#learner-assignment-file",{name:"qa.json",mimeType:"application/json",buffer:Buffer.from(personal.raw)});
    await learner.fill("#learner-code",student);
    await learner.waitForSelector("#learner-start:enabled");
    assert.match(await learner.locator("#learner-assignment-preview").innerText(),/Команда 1 · Командир группы/);

    // Reproduce the same frozen state through ordinary controls, without altering durable JSON.
    await newRun();
    await teacher.fill("#pcl-brief",long);
    const oldGroup = await download();
    assert.equal(oldGroup.task.briefing,long,"600 characters are still allowed for an unassigned group");
    await teacher.click("[data-team-distribute]");
    await teacher.selectOption("#pcl-recipient",student);
    const prior = await pultBytes();
    await expectWarning(1);
    assert.equal(await pultBytes(),prior,"Legacy frozen record and participant assignments must remain untouched");
    assert.equal(downloads,3);
    await teacher.selectOption("#pcl-recipient","");
    const again = await download();
    assert.equal(again.raw,oldGroup.raw,"Existing issued group bytes must remain identical");
    // Optional tasks cannot block a group's valid first export; they remain editable.
    await newRun();
    await teacher.click("[data-team-distribute]");
    await teacher.click(".pcl-individual-task-details summary");
    const individual = '[data-person-task="' + student + '"]';
    await teacher.fill(individual,"Б".repeat(80));
    await teacher.click(".pcl-task-assignments-form button");
    await teacher.fill("#pcl-brief",long.slice(0,560));
    await teacher.selectOption("#pcl-recipient",student);
    await expectWarning(2,560 + role.length + "\nЛично вам — ".length + 80 - 600);
    assert.equal(await teacher.locator("#pcl-brief").count(),1);
    assert.equal(downloads,4);
    await teacher.selectOption("#pcl-recipient","");
    const withOptionalOverflow = await download();
    assert.equal(withOptionalOverflow.task.briefing.length,560);
    await teacher.selectOption("#pcl-recipient",student);
    await expectWarning(3,560 + role.length + "\nЛично вам — ".length + 80 - 600);
    assert.equal(downloads,5);
    if (!(await teacher.locator(individual).isVisible())) await teacher.click(".pcl-individual-task-details summary");
    await teacher.fill(individual,"");
    await teacher.click(".pcl-task-assignments-form button");
    await teacher.selectOption("#pcl-recipient",student);
    assert.equal((await download()).task.briefing,withOptionalOverflow.task.briefing + role);
    assert.deepEqual(errors,[]);
    console.log("PASS " + lang + " assignment preflight: four localized keyboard warnings, draft retained, exact 600 accepted, frozen bytes unchanged");
  } finally { await context.close(); }
}
