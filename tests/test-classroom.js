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
