#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const context = { window: {}, globalThis: {}, Number, Date, Object, Array, String, Math, JSON, RegExp, Error };
vm.runInNewContext(fs.readFileSync("js/classroom-core.js", "utf8"), context);
const core = context.window.PP_CLASSROOM_CORE;
const session = { id: "lesson-analytics", date: "2026-12-14", group: "Группа-А", title: "Контроль", students: [
 { code: "A-01", scores: [2,2,2,2,2], preTest: 40, postTest: 70, topicScores: { cpr: { score: 0, reviewedAt: "2026-12-14" }, bleeding: { score: 1, reviewedAt: "2026-12-14" }, law: { score: 2, reviewedAt: "2026-12-14" } } },
 { code: "A-02", scores: [1,1,1,1,1], preTest: 60, postTest: 65, topicScores: { cpr: { score: 1, reviewedAt: "2026-12-14" }, law: { score: 0, reviewedAt: "2026-12-14" } } }
]};
const state = core.normalizeState({ version: 1, sessions: [session] });
const a = core.studentAnalytics(state.sessions[0].students[0]);
assert.equal(a.delta, 30);
assert.equal(a.weakTopics.length, 2);
assert.equal(a.achievements.includes("Заметный рост +30 п.п."), true);
assert.equal(a.topics.find(x => x.id === "cpr").nextReview, "2026-12-15");
assert.equal(a.topics.find(x => x.id === "bleeding").nextReview, "2026-12-17");
assert.equal(a.topics.find(x => x.id === "law").nextReview, "2026-12-21");
const g = core.groupAnalytics(state.sessions[0]);
assert.equal(g.preAverage, 50);
assert.equal(g.postAverage, 68);
assert.equal(g.delta, 18);
assert.equal(g.topics.find(x => x.id === "cpr").weak, 2);
assert.match(core.exportCSV(state), /Входной тест %/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "bad", date: "2026-12-14", students: [{ code: "X", scores: [null,null,null,null,null], preTest: 101 }] }] }), /Входной тест/);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "bad", date: "2026-12-14", students: [{ code: "X", scores: [null,null,null,null,null], topicScores: { unknown: { score: 2, reviewedAt: "2026-12-14" } } }] }] }), /Неизвестная учебная тема/);
console.log("Classroom analytics tests passed: pre/post comparison, weak-topic detection, individualized review intervals, group aggregation and achievements.");

const receipt = { kind: "pp-quiz-result", version: 1, file: "test-03-slr-and.json", title: "СЛР и АНД", score: 8, total: 10, completedAt: 1797200000000 };
const parsedReceipt = core.parseQuizResult(JSON.stringify(receipt));
assert.equal(parsedReceipt.percent, 80);
assert.equal(parsedReceipt.file, receipt.file);
assert.throws(() => core.parseQuizResult(JSON.stringify({ ...receipt, participantName: "Персональные данные" })), /неподдерживаемые поля/);
assert.throws(() => core.parseQuizResult(JSON.stringify({ ...receipt, score: 11 })), /неверные тест, баллы или дата/);
const importedStudent = {
 code: "B-01", scores: [null,null,null,null,null], preTest: 25, postTest: null,
 quizResults: [
  { file: "test-01-obiazannosti.json", title: "Правовые основы", stage: "pre", score: 7, total: 10, percent: 70, completedAt: 1797200000000 },
  { file: "test-03-slr-and.json", title: "СЛР и АНД", stage: "pre", score: 8, total: 10, percent: 80, completedAt: 1797200000001 },
  { file: "test-01-obiazannosti.json", title: "Правовые основы", stage: "post", score: 9, total: 10, percent: 90, completedAt: 1797200000002 }
 ]
};
const importedState = core.normalizeState({ version: 1, sessions: [{ id: "import-check", date: "2026-12-14", students: [importedStudent] }] });
const imported = importedState.sessions[0].students[0];
assert.equal(core.stagePercent(imported, "pre"), 75);
assert.equal(core.stagePercent(imported, "post"), 90);
assert.equal(core.studentAnalytics(imported).delta, 15);
assert.equal(core.quizResultsSummary(imported, "pre"), 2);
assert.throws(() => core.normalizeState({ version: 1, sessions: [{ id: "duplicate-check", date: "2026-12-14", students: [{ ...importedStudent, quizResults: [importedStudent.quizResults[0], importedStudent.quizResults[0]] }] }] }), /Повтор результата/);
assert.equal(core.stagePercent({ preTest: 44, postTest: null, quizResults: [] }, "pre"), 44);
assert.match(core.exportCSV(importedState), /75/);
console.log("Quiz receipt import tests passed: strict privacy schema, score validation, weighted stage averages, duplicate rejection and legacy manual-score fallback.");
