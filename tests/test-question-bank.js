"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("js/question-bank.js", "utf8"), {
  window, globalThis: {}, Date, JSON, Object, String, Number, Array, RegExp, Error
}, { filename: "js/question-bank.js" });
const bank = window.PP_QUESTION_BANK;
assert.ok(bank, "question bank helpers must be exported for regression tests");

const q1 = {
  testFile: "test-01-obiazannosti.json",
  testTitle: "Обязанности сотрудника полиции",
  question: {
    id: "q1", level: 1, type: "single", text: "Что должен сделать сотрудник?",
    options: ["Вызвать помощь", "Игнорировать"], correct: [0],
    explanation: "Пояснение", source: "ФЗ-3"
  }
};
const q2 = {
  testFile: "test-02-algoritm.json",
  testTitle: "Алгоритм первой помощи",
  question: {
    id: "q2", level: 2, type: "single", text: "Как оценить ситуацию?",
    options: ["Безопасность", "Ничего"], correct: [0],
    explanation: "Сначала безопасность", source: "Приказ № 220н"
  }
};

assert.equal(bank.filterQuestions([q1, q2], "безопасность").length, 1);
assert.equal(bank.filterQuestions([q1, q2], "", "test-01-obiazannosti.json").length, 1);
assert.equal(bank.filterQuestions([q1, q2], "", "", "2").length, 1);
assert.equal(bank.filterQuestions([q1, q2], "missing").length, 0);

const pack = bank.makePack("Контрольная подборка", [q1, q2]);
assert.equal(pack.kind, "pp-teacher-question-pack");
assert.equal(pack.questions.length, 2);
const parsed = bank.parsePack(JSON.stringify(pack));
assert.equal(parsed.title, "Контрольная подборка");
assert.equal(parsed.questions[0].question.correct[0], 0);
assert.throws(() => bank.makePack("", [q1]), /название/);
assert.throws(() => bank.makePack("Пустая", []), /Выберите/);
assert.throws(() => bank.makePack("Повтор", [q1, q1]), /повторяющийся/);
assert.throws(() => bank.makePack("Неверный ключ", [{
  ...q1, question: { ...q1.question, correct: [9] }
}]), /структурой/);
assert.throws(() => bank.parsePack("{broken"), /JSON/);
assert.throws(() => bank.parsePack("x".repeat(500001)), /500 КБ/);
assert.throws(() => bank.parsePack(JSON.stringify({ ...pack, unexpected: true })), /Формат/);
assert.throws(() => bank.parsePack(JSON.stringify({ ...pack, questions: [] })), /Формат/);
assert.match(bank.escapeHtml('<img src=x onerror="alert(1)">'), /&lt;img/);
assert.doesNotMatch(bank.escapeHtml('<img src=x onerror="alert(1)">'), /<img/);

const html = fs.readFileSync("teachers.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
const workflow = fs.readFileSync(".github/workflows/validate-content.yml", "utf8");
for (const id of ["tp-question-bank", "qb-search", "qb-test", "qb-level", "qb-title", "qb-list", "qb-save", "qb-export", "qb-saved", "qb-import", "qb-import-file"]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing question bank control " + id);
}
assert.match(html, /js\/question-bank\.js\?v=1\.0/);
assert.match(sw, /"\.\/js\/question-bank\.js"/, "question bank script must be precached for offline use");
assert.match(workflow, /tests\/test-question-bank\.js/);
assert.match(html, /Исходные формулировки и ключи доступны только для чтения/);
assert.match(fs.readFileSync("js/question-bank.js", "utf8"), /reader\.readAsText\(file\)/);

console.log("Teacher question bank tests passed: filtering, safe question packs, strict import validation, XSS-safe rendering, teacher UI and offline resource coverage.");
