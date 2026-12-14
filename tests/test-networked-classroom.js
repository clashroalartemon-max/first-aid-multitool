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
  const teamPlan = { version: 1, members: [{ studentCode: "К-01", team: 1, role: "commander" }] };
  assert.deepEqual(api.validTeamAssignments(teamPlan, ["К-01"]), teamPlan);
  assert.equal(api.validTeamAssignments({ ...teamPlan, members: [{ studentCode: "К-02", team: 1, role: "commander" }] }, ["К-01"]), null);
  assert.equal(api.validTeamAssignments({ ...teamPlan, members: [{ studentCode: "К-01", team: 7, role: "commander" }] }, ["К-01"]), null);
  assert.equal(api.validTeamAssignments({ ...teamPlan, members: [{ studentCode: "К-01", team: 0, role: "commander" }] }, ["К-01"]), null);
  assert.equal(api.validTeamAssignments({ ...teamPlan, members: [{ studentCode: "К-01", team: 1, role: "root" }] }, ["К-01"]), null);
  assert.equal(api.validTeamAssignments({ ...teamPlan, members: [{ studentCode: "К-01", team: 1, role: "commander", name: "Иван" }] }, ["К-01"]), null);
  const workerSource = require("node:fs").readFileSync("cloudflare/worker.mjs", "utf8");
  assert.match(workerSource, /type\s*===\s*"close"/);
  assert.match(workerSource, /ROOM_TTL_MS/);
  assert.equal(api.ROOM_CODE_RE.test("ABCD23"), true);
  assert.equal(api.ROOM_CODE_RE.test("O0I1LL"), false);
  const roomState = { room: { code: "ABCD23", hostToken: "host-secret", title: "Тест", participants: ["К-01"], assignment, teams: teamPlan, results: [], expiresAt: Date.now() + 60000 }, sockets: [] };
  const hostMessages = [];
  const hostSocket = { attachment: { authenticated: true, role: "host", code: "" }, closed: false, deserializeAttachment() { return this.attachment; }, serializeAttachment(value) { this.attachment = value; }, send(value) { hostMessages.push(JSON.parse(value)); }, close() { this.closed = true; } };
  const oldLearner = { attachment: { authenticated: true, role: "learner", code: "К-01" }, closed: false, deserializeAttachment() { return this.attachment; }, serializeAttachment(value) { this.attachment = value; }, send() {}, close(code) { this.closed = true; this.closeCode = code; } };
  const newLearner = { attachment: { authenticated: false, role: "", code: "" }, closed: false, sent: [], deserializeAttachment() { return this.attachment; }, serializeAttachment(value) { this.attachment = value; }, send(value) { this.sent.push(JSON.parse(value)); }, close() { this.closed = true; } };
  roomState.sockets = [hostSocket, oldLearner, newLearner];
  const durableState = { storage: { async get(key) { return key === "room" ? roomState.room : null; }, async put(key, value) { roomState[key] = value; } }, getWebSockets() { return roomState.sockets.filter(socket => !socket.closed); } };
  const durableRoom = new api.ClassroomRoom(durableState, {});
  await durableRoom.webSocketMessage(newLearner, JSON.stringify({ type: "auth", role: "learner", code: "К-01" }));
  assert.equal(oldLearner.closed, true);
  assert.equal(oldLearner.closeCode, 4001);
  assert.equal(newLearner.attachment.authenticated, true);
  assert.deepEqual(newLearner.sent.find(message => message.type === "authenticated").team, teamPlan.members[0]);
  const updatedTeams = { version: 1, members: [{ studentCode: "К-01", team: 2, role: "safety" }] };
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "team-assignments", teams: updatedTeams }));
  assert.deepEqual(roomState.room.teams, updatedTeams);
  const learnerTeamMessage = newLearner.sent.find(message => message.type === "team-assignment");
  assert.deepEqual(learnerTeamMessage.team, updatedTeams.members[0]);
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "team-assignments", teams: { version: 1, members: [{ studentCode: "К-02", team: 1, role: "commander" }] } }));
  assert.deepEqual(roomState.room.teams, updatedTeams);
  assert.equal(hostMessages.some(message => message.type === "error" && message.message.includes("командам")), true);
  assert.equal(Object.prototype.hasOwnProperty.call(learnerTeamMessage, "members"), false);
  durableRoom.webSocketClose(oldLearner);
  assert.equal(hostMessages.some(message => message.type === "participant" && message.code === "К-01" && message.online === false), false);
  assert.equal(hostMessages.some(message => message.type === "participant" && message.code === "К-01" && message.online === true), true);
  console.log("Network classroom tests passed: assignment and team schema validation, private per-learner team delivery, participant binding, duplicate-session replacement, online state and room code format.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
