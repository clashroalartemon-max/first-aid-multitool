"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const coreSource = fs.readFileSync("js/classroom-core.js", "utf8");
const coreContext = { window: {}, globalThis: {}, Number, Date, Object, Array, String, Math, JSON, RegExp, Error };
vm.runInNewContext(coreSource, coreContext);
const core = coreContext.window.PP_CLASSROOM_CORE;
const now = Date.now();
const decisions = [
  { text: "Оценить безопасность", correct: true, comment: "Верно", source: "Учебный источник" },
  { text: "Передать сведения", correct: false, comment: "Нужно уточнить", source: "Учебный источник" }
];
function result(id, assignmentId, studentCode) {
  return {
    scenarioId: id, title: "Учебная ситуация " + id, level: 1, chain: false,
    correct: 1, total: 2, timed: false, elapsedSeconds: 60, completedAt: now,
    decisions: decisions,
    ...(assignmentId ? { assignmentId, assignmentTitle: "Практика по первой помощи", studentCode } : {})
  };
}
const assigned = {
  kind: "pp-scenario-result", version: 1, ...result("bleeding-01", "live-abc-123", "К-01")
};
const parsed = core.parseScenarioResult(JSON.stringify(assigned));
assert.equal(parsed.assignmentId, "live-abc-123");
assert.equal(parsed.studentCode, "К-01");
assert.equal(core.parseScenarioResult(JSON.stringify({ kind: "pp-scenario-result", version: 1, ...result("legacy-01") })).assignmentId, "");
assert.throws(() => core.parseScenarioResult(JSON.stringify({ ...assigned, studentCode: "Иван Иванов" })), /код курсанта/);
assert.throws(() => core.parseScenarioResult(JSON.stringify({ ...assigned, assignmentId: "bad id" })), /учебного задания/);

const mission = {
  kind: "pp-scenario-mission-result", version: 1, assignmentId: "live-abc-123", lessonId: "lesson-1", groupLabel: "Группа-А",
  assignmentTitle: "Практика по первой помощи", studentCode: "К-01",
  startedAt: now - 120000, completedAt: now, elapsedSeconds: 120,
  results: [result("bleeding-01"), result("cpr-02")]
};
const missionWithId = { ...mission, reportId: "r-" + mission.startedAt.toString(36) };
const parsedMission = core.parseScenarioMissionResult(JSON.stringify(missionWithId));
assert.equal(parsedMission.reportId, missionWithId.reportId);
assert.equal(parsedMission.lessonId, "lesson-1");
assert.equal(parsedMission.groupLabel, "Группа-А");
assert.equal(parsedMission.results.length, 2);
assert.equal(parsedMission.results[1].scenarioId, "cpr-02");
assert.throws(() => core.parseScenarioMissionResult(JSON.stringify({ ...mission, results: [result("same"), result("same")] })), /повторяется/);
assert.throws(() => core.parseScenarioMissionResult(JSON.stringify({ ...mission, studentCode: "К 01" })), /формат отчёта/);
assert.throws(() => core.parseScenarioMissionResult(JSON.stringify({ ...mission, reportId: "bad id" })), /формат отчёта/);
assert.throws(() => core.parseScenarioMissionResult(JSON.stringify({ ...mission, lessonId: "wrong lesson id" })), /формат отчёта/);
assert.throws(() => core.parseScenarioMissionResult(JSON.stringify({ ...mission, groupLabel: "Г".repeat(61) })), /формат отчёта/);
assert.throws(() => core.parseScenarioMissionResult("x".repeat(150001)), /150 КБ/);

const normalized = core.normalizeState({
  version: 1, sessions: [{
    id: "lesson-1", date: "2026-12-14", group: "Группа-А", title: "Практика",
    students: [{
      code: "К-01", scores: [null, null, null, null, null],
      scenarioResults: [{
        scenarioId: "bleeding-01", title: "Кровотечение", stage: "practice", reportId: "r-abc123", level: 1,
        chain: false, correct: 1, total: 2, percent: 50, timed: false, elapsedSeconds: 60,
        completedAt: now, decisions: decisions, assignmentId: "live-abc-123", assignmentTitle: "Практика по первой помощи"
      }]
    }]
  }]
});
assert.equal(normalized.sessions[0].students[0].scenarioResults[0].assignmentId, "live-abc-123");
assert.equal(normalized.sessions[0].students[0].scenarioResults[0].reportId, "r-abc123");

const learnerHtml = fs.readFileSync("learner.html", "utf8");
const learnerJs = fs.readFileSync("js/learner.js", "utf8");
const scenariosJs = fs.readFileSync("js/scenarios.js", "utf8");
const liveJs = fs.readFileSync("js/classroom-live.js", "utf8");
const classroomJs = fs.readFileSync("js/classroom.js", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
const classroomCss = fs.readFileSync("css/classroom.css", "utf8");
for (const id of ["learner-assignment-file", "learner-assignment-preview", "learner-code", "learner-start", "learner-clear", "learner-status"]) {
  assert.match(learnerHtml, new RegExp('id="' + id + '"'));
}
assert.match(learnerHtml, /Задание курсанту/);
assert.match(learnerHtml, /class="[^"]*learner-hub/);
assert.match(learnerHtml, /Три шага до результата/);
assert.match(learnerHtml, /learning-hub\.css\?v=1\.1/);
assert.match(learnerJs, /pp-learner-assignment-v1/);
assert.match(learnerJs, /function loadScenarioCatalog/);
// Verify the actual learner localization helper's behavior, not its formal
// argument count. Execute its source and the shared PP.t implementation in an
// isolated context, with a controlled dictionary and selected language.
const localeStart = learnerJs.indexOf("  function localized(");
const localeEnd = learnerJs.indexOf("  function escapeHtml(", localeStart);
assert.ok(localeStart >= 0 && localeEnd > localeStart, "learner locale helper source boundary");
const commonJs = fs.readFileSync("js/common.js", "utf8");
const sharedStart = commonJs.indexOf("  function tr(");
const sharedEnd = commonJs.indexOf("  function renderError(", sharedStart);
assert.ok(sharedStart >= 0 && sharedEnd > sharedStart, "shared locale helper source boundary");
let selectedLocale = "ru";
const ruLabel = "Проверяем список", enLabel = "Checking the list", zhDictionary = "正在检查列表", zhExplicit = "正在验证列表";
const localeContext = { window: { PP_SETTINGS: { translate: value => value === ruLabel ? zhDictionary : value } },
  currentLang: () => selectedLocale };
vm.runInNewContext(commonJs.slice(sharedStart, sharedEnd), localeContext);
localeContext.PP = localeContext.window.PP = { t: localeContext.tr, getLang: () => selectedLocale };
vm.runInNewContext(learnerJs.slice(localeStart, localeEnd), localeContext);
assert.equal(typeof localeContext.localized, "function");
for (const [lang, twoArgs, threeArgs] of [["ru", ruLabel, ruLabel], ["en", enLabel, enLabel], ["zh", zhDictionary, zhExplicit]]) {
  selectedLocale = lang;
  assert.equal(localeContext.localized(ruLabel, enLabel), twoArgs, lang + " legacy two-argument locale behavior");
  assert.equal(localeContext.localized(ruLabel, enLabel, zhExplicit), threeArgs, lang + " explicit third locale behavior");
  assert.equal(localeContext.localized(ruLabel, enLabel, undefined), twoArgs, lang + " absent explicit third locale retains legacy behavior");
}
selectedLocale = "zh";
assert.equal(localeContext.localized("Нет перевода", "No dictionary entry"), "No dictionary entry", "legacy Chinese fallback when dictionary has no entry");
assert.equal(localeContext.localized("Нет перевода", "No dictionary entry", zhExplicit), zhExplicit, "explicit Chinese overrides missing dictionary entry");
assert.match(learnerJs, /PP\.t\(ru, en\)/, "catalog status messages must follow the selected interface language");
assert.match(learnerJs, /scenarioCatalogState = "loading"/);
assert.match(learnerJs, /scenarioCatalogState = "ready"/);
assert.match(learnerJs, /scenarioCatalogState = "error"/);
assert.match(learnerJs, /function missingScenarioIds\(\)/);
assert.match(learnerJs, /Object\.prototype\.hasOwnProperty\.call\(scenarioCatalog, id\)/);
assert.match(learnerJs, /scenarioCatalogState !== "ready" \|\| missing\.length > 0/);
assert.match(learnerJs, /Выполнение заблокировано/);
assert.doesNotMatch(learnerJs, /catch \(function \(\) \{\s*\}\)/, "catalog failures must not be silently swallowed");
const historyJs = fs.readFileSync("js/learner-history.js", "utf8");
assert.match(learnerJs, /PP_LEARNER_HISTORY\.read\(\)/);
assert.match(learnerJs, /PP_LEARNER_HISTORY\.clearCode\(code\)/);
for (const page of ["learner", "scenarios"]) {
  const html = fs.readFileSync(page + ".html", "utf8");
  assert.ok(html.includes("js/learner-history.js?") && html.indexOf("js/learner-history.js?") < html.indexOf("js/" + page + ".js?"));
}
assert.ok(sw.includes('"./js/learner-history.js"'));
assert.match(learnerJs, /function renderHistory\(\)/);
assert.match(historyJs, /pp-learner-history-v1/);
assert.match(learnerJs, /Стоит повторить/);
assert.match(learnerJs, /historyClear.addEventListener\("click"/);
assert.match(learnerHtml, /learner-history-list/);
assert.match(learnerJs, /learner-scenario-list/);
assert.match(learnerJs, /scenarios\/index\.json/);
assert.match(learnerJs, /PP\.loadJson\("scenarios\/index\.json"\)/, "scenario names should follow the selected RU/EN/ZH catalog");
assert.doesNotMatch(learnerHtml + learnerJs + liveJs + scenariosJs, /PP_CLASSROOM_NETWORK|classroom-network|workers\\.dev|pcl-network|learner-room-connect/);
assert.match(learnerJs, /sessionStorage\.setItem/);
assert.match(learnerJs, /scenarios\.html\?learnerAssignment=1/);
assert.match(liveJs, /function exportAssignment/);
assert.match(learnerHtml, /learner\.js\?v=[a-zA-Z0-9]{14}" integrity="sha384-/);
assert.match(liveJs, /pp-learner-assignment/);
assert.match(liveJs, /lessonId: run\.sessionId/);
assert.match(liveJs, /groupLabel: String\(run\.groupLabel/);
assert.match(learnerJs, /lessonId: data\.lessonId \|\| ""/);
assert.match(learnerJs, /groupLabel: String\(data\.groupLabel \|\| ""\)/);
assert.match(scenariosJs, /lessonId: assignment\.lessonId \|\| ""/);
assert.match(scenariosJs, /groupLabel: String\(assignment\.groupLabel/);
assert.match(scenariosJs, /lessonId: mission\.lessonId \|\| ""/);
assert.match(classroomJs, /parsed\.lessonId !== session\.id/);
assert.match(classroomJs, /parsed\.groupLabel/);
// The durable transaction replaced the old synchronous direct pult call.
// Check the stronger contract: verified journal first, separately serialized
// pult persistence, with prior consent and exact-report reconciliation.
assert.match(classroomJs, /if\(outcome\.durable&&parsed\.lessonId&&parsed\.assignmentId&&live&&typeof live\.markAssignmentReportDurable==="function"\)/);
assert.match(classroomJs, /await live\.markAssignmentReportDurable\(lessonId,assignmentId,studentCode,reportId\)/);
assert.match(liveJs, /navigator\.locks\.request\("pp-classroom-journal-mutation-v2"/);
assert.match(liveJs, /window\.PP_CLASSROOM_LIVE\.markAssignmentReportDurable = markAssignmentReportDurable/);
assert.match(liveJs, /localStorage\.getItem\("pp-classroom-consent"\)===?"1"/);
assert.match(classroomJs, /pultUpdated/);
assert.match(scenariosJs, /function startAssignedMission/);
assert.match(scenariosJs, /function exportAssignedMissionResult/);
assert.match(scenariosJs, /function saveLearnerHistory\(mission\)/);
assert.match(scenariosJs, /PP_LEARNER_HISTORY\.append\(record\)/);
assert.match(historyJs, /localStorage\.setItem\(key,/);
assert.match(scenariosJs, /saveLearnerHistory\(mission\)/);
assert.match(scenariosJs, /pp-scenario-mission-result/);
assert.match(scenariosJs, /reportId: "r-" \+ mission\.startedAt\.toString\(36\)/);
assert.match(classroomJs, /parseScenarioMissionResult/);
assert.match(classroomJs, /Этот отчёт уже импортирован в журнал/);
assert.match(classroomJs, /state\.sessions\.some/);
assert.match(classroomJs, /studentItem\.scenarioResults/);
assert.match(classroomJs, /item\.reportId === parsed\.reportId/);
assert.match(classroomJs, /reportId: result\.reportId \|\| parsed\.reportId/);
assert.match(coreSource, /reportId: reportId/);
assert.match(classroomJs, /PP_CLASSROOM_APP\.render\(\)/);
assert.match(classroomJs, /Код из файла/);
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.match(sw, /"\.\/learner\.html"/);
assert.match(sw, /"\.\/css\/learning-hub\.css"/);
assert.match(sw, /"\.\/scenarios\/index\.json"/);
assert.match(sw, /"\.\/js\/learner\.js"/);
console.log("Learner assignment workflow tests passed: assignment package validation, learner code privacy, fixed scenario list, combined mission result validation, legacy result compatibility, roster import and offline precache.");

// A missing key starts a fresh history. Re-trying the same checkpoint is idempotent.
{
  const key = "pp-learner-history-v1";
  let raw = null, writes = 0, onRead;
  const localStorage = {
    getItem(name) {
      assert.equal(name, key);
      const value = raw;
      if (onRead) onRead();
      return value;
    },
    setItem(name, value) { assert.equal(name, key); raw = value; writes++; }
  };
  const ctx = { window: {}, localStorage };
  vm.runInNewContext(historyJs, ctx);
  const history = ctx.window.PP_LEARNER_HISTORY;
  const record = completedAt => ({
    assignmentId: "qa", studentCode: "QA-01", title: "QA", completedAt, elapsedSeconds: 1, percent: 50,
    results: [{ scenarioId: "s001", title: "QA", correct: 1, total: 2, percent: 50 }]
  });
  assert.equal(history.read().length, 0);
  assert.equal(raw, null);
  for (let i = 1; i <= 31; i++) history.append(record(i));
  const retained = JSON.parse(raw);
  assert.equal(retained.length, 30);
  assert.deepEqual(retained[0], record(2));
  history.append(record(31));
  assert.throws(() => history.append({ ...record(31), title: "Conflict" }));
  assert.equal(writes, 31);
  for (const damaged of ["", "null", "[]x", "[null]", JSON.stringify(retained.concat(record(32))),
      JSON.stringify([{ ...record(1), results: [{ ...record(1).results[0], correct: 10 }] }])]) {
    raw = damaged;
    assert.throws(() => history.append(record(32)));
    assert.throws(() => history.clearCode("qa-01"));
    assert.equal(raw, damaged);
  }
  raw = "[]";
  const concurrent = JSON.stringify([record(33)]);
  onRead = () => { raw = concurrent; };
  assert.throws(() => history.append(record(32)), /changed/);
  assert.equal(raw, concurrent);
  assert.equal(writes, 31);
  console.log("Learner history: retention, duplicates, damaged rows and concurrent change passed.");
}
