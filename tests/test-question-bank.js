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

// Use the shipping catalog, including free-text questions in every language.
for (const prefix of ["", "en/", "zh/"]) {
  const read = name => JSON.parse(fs.readFileSync(prefix + "tests/" + name, "utf8"));
  const catalog = read("index.json").tests.flatMap(entry =>
    read(entry.file).questions.map(question => ({ testFile:entry.file, testTitle:entry.title, question })));
  const before = JSON.stringify(catalog);
  const all = bank.makePack("DEMO", catalog);
  const roundTrip = bank.parsePack(JSON.stringify(all));
  assert.equal(roundTrip.questions.length, 200);
  const typed = roundTrip.questions.filter(x => x.question.type === "input");
  assert.equal(typed.length, 7);
  assert.deepEqual(typed[0].question.correct, catalog.find(x => x.question.type === "input").question.correct);
  assert.throws(() => bank.makePack("DEMO", [{...typed[0], question:{...typed[0].question, correct:[0]}}]), /структурой/);
  assert.equal(JSON.stringify(catalog), before);
}

// Local packs may contain archived or authored questions absent from the live bank.
const newerQ1 = {...q1, question: {...q1.question, text:"Updated live copy"}};
const archived = {...q2, testFile:"teacher-local.json", testTitle:"Synthetic authored pack",
  question: {...q2.question, id:"draft01", text:"Synthetic archived question"}};
const snapshot = bank.parsePack(JSON.stringify(bank.makePack("Snapshot", [q1, archived])));
const sourceBefore = JSON.stringify([newerQ1, q2]);
const union = bank.questionsForSelection([newerQ1, q2], snapshot.questions);
assert.equal(union.length, 3);
assert.equal(union[0].question.text, q1.question.text);
assert.equal(union[2].question.text, archived.question.text);
assert.equal(JSON.stringify([newerQ1, q2]), sourceBefore);
assert.equal(bank.questionsForSelection([newerQ1], [])[0].question.text, "Updated live copy");

const authored = bank.makeAuthoredQuestion({text:"Authored question",options:"One\nTwo",correct:"2",level:"1"},
  "local-test", "Test authors");
assert.equal(authored.question.correct[0], 1);
assert.equal(bank.parsePack(JSON.stringify(bank.makePack("Authored pack", [authored]))).questions[0].question.text, "Authored question");
assert.throws(() => bank.makeAuthoredQuestion({text:"Example", options:"One\none",correct:1,level:1},"local-test","Test"),/invalid/);
assert.throws(() => bank.makeAuthoredQuestion({text:"Example", options:"One\nTwo",correct:3,level:1},"local-test","Test"),/invalid/);
const html = fs.readFileSync("teachers.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
const workflow = fs.readFileSync(".github/workflows/validate-content.yml", "utf8");
for (const id of ["tp-question-bank", "qb-search", "qb-test", "qb-level", "qb-title", "qb-list", "qb-save", "qb-export", "qb-saved", "qb-import", "qb-import-file", "qb-author-form", "qb-author-question", "qb-author-status"]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing question bank control " + id);
}
assert.match(html, /js\/question-bank\.js\?v=1\.0/);
assert.match(sw, /"\.\/js\/question-bank\.js"/, "question bank script must be precached for offline use");
assert.match(workflow, /tests\/test-question-bank\.js/);
assert.match(html, /Исходные формулировки и ключи доступны только для чтения/);
assert.match(fs.readFileSync("js/question-bank.js", "utf8"), /reader\.readAsText\(file\)/);

console.log("Teacher question bank tests passed: filtering, safe question packs, strict import validation, XSS-safe rendering, teacher UI and offline resource coverage.");

for (const prefix of ["", "en/", "zh/"]) {
  const read = name => JSON.parse(fs.readFileSync(prefix + "tests/" + name, "utf8"));
  const seen = new Set(), topics = new Map();
  const index = read("index.json").tests;
  assert.equal(index.length,21);
  for (const [i,t] of index.entries()) {
    if (i>=5) assert.equal(t.topic,i-4);
    else assert.equal(t.topics.length,t.count);
    read(t.file).questions.forEach((q,j)=>{
      const topic = t.topic || t.topics[j];
      assert.ok(topic>=1 && topic<=16);
      assert.ok(!seen.has(q.text.trim()),"Duplicate prompt: "+q.text);
      seen.add(q.text.trim());
      const key = topic+"-"+q.level;
      topics.set(key,(topics.get(key)||0)+1);
    });
  }
  for(let i=1;i<=16;i++) for(let level=1;level<=3;level++)
    assert.ok(topics.get(i+"-"+level)>=2, "Full course must support two per topic at every level");
}
