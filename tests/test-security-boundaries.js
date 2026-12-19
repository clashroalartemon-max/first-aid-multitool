"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadCommon() {
  const source = fs.readFileSync(path.join(__dirname, "..", "js", "common.js"), "utf8");
  const document = { baseURI: "https://example.test/", addEventListener() {}, querySelector() {}, getElementById() {} };
  const window = {};
  const context = {
    window, document, location: { protocol: "https:", search: "", hash: "" },
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    fetch: async () => ({ ok: true, status: 200, text: async () => "{}" }),
    URL, Promise, Object, String, RegExp, Math, Array, Error, JSON, Number,
    setTimeout() { return 1; }, console
  };
  vm.runInNewContext(source, context, { filename: "js/common.js" });
  return window.PP;
}

function loadClassroomCore() {
  const source = fs.readFileSync(path.join(__dirname, "..", "js", "classroom-core.js"), "utf8");
  const window = {};
  vm.runInNewContext(source, {
    window, globalThis: {}, Number, Date, Object, Array, String, Math, JSON, RegExp, Error
  }, { filename: "js/classroom-core.js" });
  return window.PP_CLASSROOM_CORE;
}

(function htmlOutputIsEscaped() {
  const common = loadCommon();
  const payload = '<img src=x onerror="globalThis.pwned=1"><script>alert(1)</script>&';
  const escaped = common.escapeHtml(payload);
  assert.equal(escaped.includes("<"), false, "untrusted markup must not survive HTML escaping");
  assert.equal(escaped.includes(">"), false, "untrusted markup must not survive HTML escaping");
  assert.equal(escaped.includes("&lt;img"), true);
  assert.equal(escaped.includes("&amp;"), true);
  const highlighted = common.highlightHtml(payload, "script");
  assert.equal(highlighted.includes("<script>"), false, "highlighting must not reintroduce raw HTML");
  assert.equal(highlighted.includes("<img"), false, "highlighting must not reintroduce event-handler markup");
})();

(function importedFilesAreBoundedAndStrict() {
  const core = loadClassroomCore();
  const valid = {
    kind: "pp-scenario-result", version: 1, scenarioId: "bleeding-01",
    title: "Учебная ситуация", level: 1, chain: false, correct: 1, total: 1,
    timed: false, elapsedSeconds: 30, completedAt: 100,
    decisions: [{ text: "Оценить безопасность", correct: true, comment: "Верно", source: "Учебный источник" }]
  };
  assert.equal(core.parseScenarioResult(JSON.stringify(valid)).scenarioId, "bleeding-01");
  assert.throws(() => core.parseScenarioResult(JSON.stringify({ ...valid, extra: "unexpected" })), /неподдерживаемые поля/);
  assert.throws(() => core.parseScenarioResult(JSON.stringify({ ...valid, scenarioId: "../outside" })), /идентификатор|ситуации/);
  assert.throws(() => core.parseScenarioResult("x".repeat(40001)), /40 КБ/);
  assert.throws(() => core.parseScenarioResult(JSON.stringify({ ...valid, decisions: "not-an-array" })), /неверные поля|решени|формат/);
})();

(function journalAndCsvBoundaries() {
  const core = loadClassroomCore();
  assert.throws(() => core.parseImport("x".repeat(1000001)), /1 МБ/);
  assert.throws(() => core.parseImport("{broken"), /JSON/);
  assert.throws(() => core.normalizeState({ version: 2, sessions: [] }), /формат|версия/);
  for (const formula of ["=1+1", "+SUM(1,1)", "-2+3", "@SUM(A1:A2)", "\t=1+1", "\r=1+1"]) {
    const safe = core.csvCell(formula);
    assert.ok(safe.startsWith('"'), "CSV cells must be quoted");
    assert.ok(safe.includes("'"), "spreadsheet formula prefixes must be neutralized");
  }
  assert.equal(core.csvCell("ordinary text"), '"ordinary text"');
})();

(function localProgressConsentIsCoveredByDedicatedSuite() {
  const source = fs.readFileSync(path.join(__dirname, "test-progress.js"), "utf8");
  assert.match(source, /explicit consent/i,
    "the dedicated progress suite must retain its consent regression");
  assert.match(source, /setEnabled\(false\)/,
    "the dedicated progress suite must retain opt-out/deletion coverage");
})();

console.log("Security boundary tests passed: HTML escaping, safe highlighting, strict and size-limited imports, journal schema validation, CSV formula neutralization, and consent regression presence.");

require("../tools/release.cjs").verify();
