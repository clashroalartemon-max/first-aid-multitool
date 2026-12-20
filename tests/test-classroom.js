#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync("js/classroom-core.js", "utf8");
const context = { window: {}, globalThis: {}, Number, Date, Object, Array, String, Math, JSON, RegExp, Error };
vm.runInNewContext(source, context);
const core = context.window.PP_CLASSROOM_CORE;
assert.equal(core.version, 1);
assert.deepEqual(Array.from(core.blank().sessions), []);
const sample = { version: 1, sessions: [{ id: "lesson-1", date: "2026-12-14", group: "Группа-А", title: "Практика", createdAt: 123, students: [{ code: "К-01", scores: [2, 2, 1, null, 2] }, { code: "К-02", scores: [1, 1, 0, 2, null] }] }] };
const normalized = core.normalizeState(sample), stats = core.stats(normalized.sessions[0]);
assert.equal(stats.students, 2);
assert.equal(stats.assessed, 8);
assert.equal(stats.points, 11);
assert.equal(stats.percent, 69);
assert.equal(core.parseImport(JSON.stringify(sample)).sessions[0].students.length, 2);

const importContext = { sessionId: "lesson-1", studentCode: "К-01", stage: "pre" };
const resolvedImport = core.resolveImportTarget(normalized.sessions, "lesson-1", importContext);
assert.equal(resolvedImport.session.id, "lesson-1");
assert.equal(resolvedImport.student.code, "К-01");
assert.equal(resolvedImport.stage, "pre");
assert.equal(core.resolveImportTarget(normalized.sessions, "lesson-1", importContext, "К-02").student.code, "К-02");
assert.throws(() => core.resolveImportTarget(normalized.sessions, "lesson-2", importContext), /занятие изменилось/);
assert.throws(() => core.resolveImportTarget(normalized.sessions, "lesson-1", { ...importContext, studentCode: "К-99" }), /код участника больше не найден/);
assert.throws(() => core.resolveImportTarget(normalized.sessions, "lesson-1", { ...importContext, stage: "invalid" }), /корректный этап/);

const scenarioJournal = { version: 1, sessions: [{ id: "round-trip", date: "2026-12-14", group: "DEMO", title: "Round trip", createdAt: 123, students: [{
  code: "DEMO-01", scores: [2, 2, 1, 2, 1], scenarioResults: [{
    scenarioId: "demo-bleeding", title: "Контроль кровотечения", stage: "practice", level: 1, chain: false,
    correct: 3, total: 4, percent: 75, timed: false, elapsedSeconds: 240, completedAt: 123,
    decisions: [
      { text: "Безопасность", correct: true, comment: "Верно", source: "Демо" },
      { text: "Оценка", correct: true, comment: "Верно", source: "Демо" },
      { text: "Помощь", correct: true, comment: "Верно", source: "Демо" },
      { text: "Передача", correct: false, comment: "Повторить", source: "Демо" }
    ]
  }]
}] }] };
const normalizedScenarioJournal = core.normalizeState(scenarioJournal);
assert.doesNotThrow(() => core.normalizeState(normalizedScenarioJournal), "normalized journal with legacy scenario result must be readable after reload");
assert.equal(JSON.stringify(core.normalizeState(normalizedScenarioJournal)), JSON.stringify(normalizedScenarioJournal), "journal normalization must be idempotent");
const timedMissionPayload = {
  kind: "pp-scenario-mission-result", version: 1, assignmentId: "assignment-1", lessonId: "lesson-1",
  assignmentTitle: "Практическая миссия", studentCode: "DEMO-01", startedAt: 100, completedAt: 200, elapsedSeconds: 100,
  results: [{
    scenarioId: "demo-bleeding", title: "Контроль кровотечения", level: 1, chain: false, timed: false,
    correct: 1, total: 1, elapsedSeconds: 100, completedAt: 200,
    decisions: [{ sceneId: "start", text: "Оценить безопасность", correct: true, comment: "Верно", source: "Демо", elapsedSeconds: 7 }]
  }]
};
const legacyMissionPayload = {
  kind: "pp-scenario-mission-result", version: 1, assignmentId: "assignment-legacy", lessonId: "lesson-legacy",
  assignmentTitle: "Старая практическая миссия", studentCode: "DEMO-OLD", startedAt: 100, completedAt: 160, elapsedSeconds: 60,
  results: [{
    scenarioId: "demo-legacy", title: "Старая ситуация", level: 1, chain: false, timed: false,
    correct: 1, total: 1, elapsedSeconds: 60, completedAt: 160,
    decisions: [{ text: "Оценить безопасность", correct: true, comment: "Верно", source: "Старый отчёт" }]
  }]
};
const parsedLegacyMission = core.parseScenarioMissionResult(JSON.stringify(legacyMissionPayload));
assert.equal(parsedLegacyMission.results[0].decisions[0].text, "Оценить безопасность",
  "legacy mission reports without sceneId and elapsedSeconds must remain importable");
assert.equal(parsedLegacyMission.results[0].decisions[0].sceneId, undefined,
  "legacy mission reports must not receive invented scene identifiers");
assert.equal(parsedLegacyMission.results[0].decisions[0].elapsedSeconds, undefined,
  "legacy mission reports must remain valid without per-decision timing");
const parsedTimedMission = core.parseScenarioMissionResult(JSON.stringify(timedMissionPayload));
assert.equal(parsedTimedMission.results[0].decisions[0].sceneId, "start", "mission import must retain the scene identifier");
assert.equal(parsedTimedMission.results[0].decisions[0].elapsedSeconds, 7, "mission import must retain per-decision timing");
const timedJournal = { version: 1, sessions: [{ id: "timed-round-trip", date: "2026-12-14", group: "DEMO", title: "Timed round trip", createdAt: 123, students: [{
  code: "DEMO-01", scores: [2, 2, 1, 2, 1], scenarioResults: [{
    scenarioId: "demo-bleeding", title: "Контроль кровотечения", stage: "practice", level: 1, chain: false,
    correct: 1, total: 1, percent: 100, timed: false, elapsedSeconds: 100, completedAt: 200,
    decisions: parsedTimedMission.results[0].decisions
  }]
}] }] };
const normalizedTimedJournal = core.normalizeState(timedJournal);
assert.equal(normalizedTimedJournal.sessions[0].students[0].scenarioResults[0].decisions[0].elapsedSeconds, 7,
  "journal normalization must retain per-decision timing after import and reload");


assert.throws(() => core.normalizeState({ version: 2, sessions: [] }), /формат|версия/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "x", date: "2026-02-30", students: [] }] }), /дата/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "x", date: "2026-12-14", students: [{ code: "A", scores: [3, null, null, null, null] }] }] }), /Оценка/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "x", date: "2026-12-14", students: [{ code: "Иван Иванов", scores: [null, null, null, null, null] }] }] }), /код обучающегося/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "x", date: "2026-12-14", students: [{ code: "A", scores: [null, null, null, null, null] }, { code: "a", scores: [null, null, null, null, null] }] }] }), /уникальными/);
assert.throws(() => core.parseImport("{broken"), /JSON/);
assert.throws(() => core.parseImport("x".repeat(1000001)), /1 МБ/);
assert.match(core.exportCSV(normalized), /К-01/);
assert.match(core.csvCell("=HYPERLINK(1)"), /^"'=HYPERLINK/);
assert.match(core.csvCell("normal;value"), /^"normal;value"$/);
console.log("Classroom register core tests passed: schema validation, privacy-safe identifiers, scoring, import limits, CSV formula-injection protection and idempotent journal round-trip with legacy scenario results.");

// Exercise the actual export click handler, with the same core parser used by import.
const classroomSource = fs.readFileSync("js/classroom.js", "utf8");
const exportStart = classroomSource.indexOf('  root.querySelector("#pc-export-json")');
const exportEnd = classroomSource.indexOf('  root.querySelector("#pc-import-json")', exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart);
function syntheticBackup(count, quiz) {
  return core.normalizeState({ version: 1, sessions: Array.from({ length: count }, (_, i) => ({
    id: "lesson-" + i, date: "2026-12-20", group: "SYNTH", title: quiz ? "Учебный пример" : "Test", createdAt: 1,
    students: Array.from({ length: 60 }, (_, j) => ({
      code: "S-" + j, scores: [2, 1, null, 0, 2],
      quizResults: quiz ? [{ file: "test-03-slr-and.json", title: "Синтетический тест", stage: "pre",
        score: 5, total: 10, percent: 50, completedAt: 1 }] : []
    }))
  })) });
}
function exportJournal(state, lang, enabled = true) {
  const downloads = [], notices = [];
  let click;
  const root = { querySelector(selector) {
    assert.equal(selector, "#pc-export-json");
    return { addEventListener(event, handler) { assert.equal(event, "click"); click = handler; } };
  } };
  const before = JSON.stringify(state);
  vm.runInNewContext(classroomSource.slice(exportStart, exportEnd),
    { root, enabled, state, Blob, document: { documentElement: { lang } },
      download: (...args) => downloads.push(args), say: (message, error) => notices.push({ message, error: !!error }) });
  click();
  assert.equal(JSON.stringify(state), before, "export cannot mutate the journal");
  return { downloads, notices };
}
const smallBackup = syntheticBackup(1, false);
assert.deepEqual(exportJournal(smallBackup, "ru").downloads,
  [["zhurnal-praktiki-backup.json", "application/json;charset=utf-8", JSON.stringify(smallBackup, null, 2)]]);
assert.deepEqual(exportJournal(smallBackup, "ru", false), { downloads: [], notices: [] });
const largeBackup = syntheticBackup(60, false);
assert.ok(new Blob([JSON.stringify(largeBackup, null, 2)]).size > 1000000);
const largeDownload = exportJournal(largeBackup, "ru").downloads;
assert.equal(largeDownload.length, 1);
assert.ok(new Blob([largeDownload[0][2]]).size <= 1000000);
assert.equal(JSON.stringify(core.parseImport(largeDownload[0][2])), JSON.stringify(largeBackup));
const oversizedBackup = syntheticBackup(64, true), oversizedCompact = JSON.stringify(oversizedBackup);
assert.ok(oversizedCompact.length <= 1000000 && new Blob([oversizedCompact]).size > 1000000,
  "fixture must breach the byte cap without breaching the character count");
for (const [lang, text] of [["ru", /копия не создана/], ["en", /No restorable backup was created/], ["zh", /未创建可恢复的备份/]]) {
  const blocked = exportJournal(oversizedBackup, lang);
  assert.deepEqual(blocked.downloads, [], "oversized export must not reach browser or Android download");
  assert.equal(blocked.notices.length, 1);
  assert.equal(blocked.notices[0].error, true);
  assert.match(blocked.notices[0].message, text);
}
console.log("Journal export round-trip verified: small format preserved, large backup compact, oversized UTF-8 blocked.");

for (const changes of [{elapsedSeconds:-1},{elapsedSeconds:86401},{elapsedSeconds:"0"},
    {level:0},{chain:"false"},{timed:1},{correct:0,percent:0},{assignmentId:"a".repeat(65)}]) {
  const damaged = structuredClone(timedJournal);
  Object.assign(damaged.sessions[0].students[0].scenarioResults[0],changes);
  assert.throws(()=>core.parseImport(JSON.stringify(damaged)), JSON.stringify(changes));
}
const oversizedCode = structuredClone(sample);
oversizedCode.sessions[0].students[0].code = "x".repeat(25);
assert.throws(()=>core.parseImport(JSON.stringify(oversizedCode)));
console.log("Journal backup rejects truncated identifiers, inconsistent scores and malformed timing.");
