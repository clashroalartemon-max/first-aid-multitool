import test from "node:test";
import assert from "node:assert/strict";
import {
  validAssignment,
  validTeamAssignments,
  validTaskAssignments,
  validMissionResult,
  validStudentCode,
  randomRoomCode,
  ROOM_CODE_RE
} from "../cloudflare/worker.mjs";

const participants = ["CADET-01", "CADET-02"];
const assignment = {
  kind: "pp-learner-assignment",
  version: 1,
  assignmentId: "mission-001",
  title: "Учебная отработка",
  briefing: "Выполните сценарии по порядку.",
  scenarioIds: ["s001", "s002"],
  mode: "practice",
  createdAt: 1760000000000
};
const teams = {
  version: 1,
  members: [
    { studentCode: "CADET-01", team: 1, role: "commander" },
    { studentCode: "CADET-02", team: 2, role: "first_aid" }
  ]
};
const tasks = {
  version: 1,
  teamTasks: [{ team: 1, text: "Проверить безопасность места." }],
  individualTasks: [{ studentCode: "CADET-02", text: "Вызвать помощь." }]
};
function missionResult(code = "CADET-01") {
  const startedAt = 1760000000000;
  const completedAt = startedAt + 60000;
  return {
    kind: "pp-scenario-mission-result",
    version: 1,
    assignmentId: assignment.assignmentId,
    assignmentTitle: assignment.title,
    studentCode: code,
    startedAt,
    completedAt,
    elapsedSeconds: 60,
    results: assignment.scenarioIds.map((scenarioId, index) => ({
      scenarioId,
      title: "Сценарий " + scenarioId,
      level: 1,
      chain: false,
      correct: 1,
      total: 1,
      timed: false,
      elapsedSeconds: 20,
      completedAt: completedAt + index,
      decisions: [{
        text: "Действие",
        correct: true,
        comment: "Верно",
        source: "Учебный материал"
      }]
    }))
  };
}

test("assignment accepts a valid mission and returns a sanitized copy", () => {
  const result = validAssignment(assignment);
  assert.ok(result);
  assert.notEqual(result, assignment);
  assert.deepEqual(result.scenarioIds, assignment.scenarioIds);
});

test("assignment rejects duplicate and malformed scenario identifiers", () => {
  assert.equal(validAssignment({ ...assignment, scenarioIds: ["s001", "s001"] }), null);
  assert.equal(validAssignment({ ...assignment, scenarioIds: ["../secret", "s002"] }), null);
  assert.equal(validAssignment({ ...assignment, unexpected: true }), null);
});

test("team assignments require every participant exactly once", () => {
  assert.ok(validTeamAssignments(teams, participants));
  assert.equal(validTeamAssignments({ ...teams, members: [teams.members[0]] }, participants), null);
  assert.equal(validTeamAssignments({
    version: 1,
    members: [teams.members[0], { ...teams.members[1], studentCode: "CADET-01" }]
  }, participants), null);
});

test("team assignments reject invalid team numbers and roles", () => {
  assert.equal(validTeamAssignments({
    version: 1,
    members: [{ ...teams.members[0], team: 7 }, teams.members[1]]
  }, participants), null);
  assert.equal(validTeamAssignments({
    version: 1,
    members: [{ ...teams.members[0], role: "administrator" }, teams.members[1]]
  }, participants), null);
});

test("task assignments accept bounded team and individual tasks", () => {
  assert.ok(validTaskAssignments(tasks, participants));
  assert.equal(validTaskAssignments({
    version: 1,
    teamTasks: [{ team: 1, text: "x".repeat(241) }],
    individualTasks: []
  }, participants), null);
});

test("task assignments cannot target an unknown participant or duplicate a team", () => {
  assert.equal(validTaskAssignments({
    version: 1,
    teamTasks: [],
    individualTasks: [{ studentCode: "UNKNOWN", text: "Задание" }]
  }, participants), null);
  assert.equal(validTaskAssignments({
    version: 1,
    teamTasks: [{ team: 1, text: "A" }, { team: 1, text: "B" }],
    individualTasks: []
  }, participants), null);
});

test("mission result must match the assignment and authenticated participant", () => {
  assert.ok(validMissionResult(missionResult(), assignment, "CADET-01"));
  assert.equal(validMissionResult(missionResult("CADET-02"), assignment, "CADET-01"), null);
  assert.equal(validMissionResult(missionResult(), { ...assignment, assignmentId: "other" }, "CADET-01"), null);
});

test("mission result rejects inconsistent scores and unassigned scenarios", () => {
  const badScore = missionResult();
  badScore.results[0].correct = 0;
  assert.equal(validMissionResult(badScore, assignment, "CADET-01"), null);
  const badScenario = missionResult();
  badScenario.results[0].scenarioId = "s999";
  assert.equal(validMissionResult(badScenario, assignment, "CADET-01"), null);
});

test("mission result rejects oversized decision text and extra properties", () => {
  const oversized = missionResult();
  oversized.results[0].decisions[0].comment = "x".repeat(1201);
  assert.equal(validMissionResult(oversized, assignment, "CADET-01"), null);
  const extra = missionResult();
  extra.admin = true;
  assert.equal(validMissionResult(extra, assignment, "CADET-01"), null);
});

test("participant codes and generated room codes follow strict formats", () => {
  assert.equal(validStudentCode("CADET-01"), true);
  assert.equal(validStudentCode("../room"), false);
  assert.equal(validStudentCode(""), false);
  for (let i = 0; i < 50; i++) assert.match(randomRoomCode(), ROOM_CODE_RE);
});
