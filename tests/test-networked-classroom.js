"use strict";
const assert = require("node:assert/strict");
(async function () {
  const api = await import("../cloudflare/worker.mjs");
  const assignment = {
    kind: "pp-learner-assignment", version: 1, assignmentId: "live-demo-1",
    title: "Комплексная практика", briefing: "Учебная вводная",
    scenarioIds: ["bleeding-01", "cpr-02"], mode: "practice", createdAt: 1797200000000
  };
  const makeResult = (scenarioId) => ({
    scenarioId, title: "Учебная ситуация", level: 1, chain: false, correct: 1, total: 1,
    timed: false, elapsedSeconds: 30, completedAt: 1797200000100,
    decisions: [{ text: "Безопасно оценить обстановку", correct: true, comment: "Верно", source: "Учебный источник" }]
  });
  const result = {
    kind: "pp-scenario-mission-result", version: 1, assignmentId: assignment.assignmentId,
    assignmentTitle: assignment.title, studentCode: "К-01", startedAt: 1797200000000,
    completedAt: 1797200000200, elapsedSeconds: 200,
    results: [makeResult("bleeding-01"), makeResult("cpr-02")]
  };
  assert.deepEqual(api.validAssignment(assignment), assignment);
  assert.equal(api.validAssignment({ ...assignment, scenarioIds: ["bleeding-01", "bleeding-01"] }), null);
  assert.equal(api.validAssignment({ ...assignment, scenarioIds: ["../private", "cpr-02"] }), null);
  assert.equal(api.validAssignment({ ...assignment, unexpected: true }), null);
  assert.equal(api.validMissionResult(result, assignment, "К-01").results.length, 2);
  assert.equal(api.validMissionResult({ ...result, studentCode: "К-02" }, assignment, "К-01"), null);
  assert.equal(api.validMissionResult({ ...result, results: [makeResult("bleeding-01"), makeResult("unknown")] }, assignment, "К-01"), null);
  assert.equal(api.validMissionResult({ ...result, results: [makeResult("bleeding-01"), makeResult("bleeding-01")] }, assignment, "К-01"), null);
  assert.equal(api.validMissionResult({ ...result, results: [makeResult("bleeding-01")] }, assignment, "К-01"), null);
  assert.equal(api.validMissionResult({ ...result, extra: "field" }, assignment, "К-01"), null);
  assert.equal(api.validStudentCode("К-01"), true);
  assert.equal(api.validStudentCode("Иван Иванов"), false);
  const workerSource = require("node:fs").readFileSync("cloudflare/worker.mjs", "utf8");
  assert.match(workerSource, /type\s*===\s*"close"/);
  assert.match(workerSource, /ROOM_TTL_MS/);
  assert.equal(api.ROOM_CODE_RE.test("ABCD23"), true);
  assert.equal(api.ROOM_CODE_RE.test("O0I1LL"), false);
  console.log("Network classroom tests passed: strict assignment validation, participant binding, scenario allowlist, duplicate rejection, payload schema and room code format.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
