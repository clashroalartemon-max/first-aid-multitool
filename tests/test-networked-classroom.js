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
  const taskPlan = { version: 1, teamTasks: [{ team: 1, text: "Подготовить общий доклад" }], individualTasks: [{ studentCode: "К-01", text: "Проверить последовательность действий" }] };
  assert.deepEqual(api.validTaskAssignments(taskPlan, ["К-01"]), taskPlan);
  assert.equal(api.validTaskAssignments({ ...taskPlan, teamTasks: [{ team: 7, text: "Недопустимая команда" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-02", text: "Чужой код" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-01", text: "x".repeat(241) }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, unexpected: true }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, teamTasks: [{ team: 1, text: "x".repeat(241) }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, teamTasks: [{ team: 1, text: "A" }, { team: 1, text: "B" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-01", text: "A" }, { studentCode: "К-01", text: "B" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-01", text: " " }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, teamTasks: [{ team: 1, text: " " }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, teamTasks: [{ team: 1, text: "A", studentCode: "К-01" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-01", text: "A" }, { studentCode: "К-01", text: "B" }] }, ["К-01"]), null);
  assert.equal(api.validTaskAssignments({ ...taskPlan, individualTasks: [{ studentCode: "К-01", text: " " }] }, ["К-01"]), null);
  const workerSource = require("node:fs").readFileSync("cloudflare/worker.mjs", "utf8");
  assert.match(workerSource, /type\s*===\s*"close"/);
  assert.match(workerSource, /ROOM_TTL_MS/);
  assert.equal(api.ROOM_CODE_RE.test("ABCD23"), true);
  assert.equal(api.ROOM_CODE_RE.test("O0I1LL"), false);
  const roomState = { room: { code: "ABCD23", hostToken: "host-secret", title: "Тест", participants: ["К-01"], assignment, teams: teamPlan, tasks: taskPlan, results: [], expiresAt: Date.now() + 60000 }, sockets: [] };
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
  assert.deepEqual(newLearner.sent.find(message => message.type === "authenticated").tasks, { teamTask: { team: 1, text: "Подготовить общий доклад" }, individualTask: "Проверить последовательность действий" });
  const updatedTeams = { version: 1, members: [{ studentCode: "К-01", team: 2, role: "safety" }] };
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "team-assignments", teams: updatedTeams }));
  assert.deepEqual(roomState.room.teams, updatedTeams);
  const learnerTeamMessage = newLearner.sent.find(message => message.type === "team-assignment");
  assert.deepEqual(learnerTeamMessage.team, updatedTeams.members[0]);
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "team-assignments", teams: { version: 1, members: [{ studentCode: "К-02", team: 1, role: "commander" }] } }));
  assert.deepEqual(roomState.room.teams, updatedTeams);
  assert.equal(hostMessages.some(message => message.type === "error" && message.message.includes("командам")), true);
  assert.equal(Object.prototype.hasOwnProperty.call(learnerTeamMessage, "members"), false);
  const reassignedTaskMessage = newLearner.sent.filter(message => message.type === "learner-tasks").at(-1);
  assert.deepEqual(reassignedTaskMessage.tasks, { teamTask: null, individualTask: "Проверить последовательность действий" });
  const updatedTasks = { version: 1, teamTasks: [{ team: 2, text: "Команда 2: подготовить доклад" }], individualTasks: [{ studentCode: "К-01", text: "Проверить комплектность" }] };
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "task-assignments", tasks: updatedTasks }));
  assert.deepEqual(roomState.room.tasks, updatedTasks);
  assert.deepEqual(newLearner.sent.filter(message => message.type === "learner-tasks").at(-1).tasks, { teamTask: { team: 2, text: "Команда 2: подготовить доклад" }, individualTask: "Проверить комплектность" });
  await durableRoom.webSocketMessage(hostSocket, JSON.stringify({ type: "task-assignments", tasks: { version: 1, teamTasks: [], individualTasks: [{ studentCode: "К-02", text: "Чужое поручение" }] } }));
  assert.deepEqual(roomState.room.tasks, updatedTasks);
  assert.equal(hostMessages.some(message => message.type === "error" && message.message.includes("задания")), true);
  durableRoom.webSocketClose(oldLearner);
  assert.equal(hostMessages.some(message => message.type === "participant" && message.code === "К-01" && message.online === false), false);
  assert.equal(hostMessages.some(message => message.type === "participant" && message.code === "К-01" && message.online === true), true);
  const privateRoom = { code: "ZXCV23", hostToken: "private-host", title: "Приватность поручений", participants: ["К-01", "К-02"], assignment: null,
    teams: { version: 1, members: [{ studentCode: "К-01", team: 1, role: "commander" }, { studentCode: "К-02", team: 2, role: "observer" }] },
    tasks: { version: 1, teamTasks: [{ team: 1, text: "Только команда 1" }, { team: 2, text: "Только команда 2" }],
      individualTasks: [{ studentCode: "К-01", text: "Личное поручение 1" }, { studentCode: "К-02", text: "Личное поручение 2" }] },
    results: [], expiresAt: Date.now() + 60000 };
  const makeLearnerSocket = () => ({ attachment: { authenticated: false, role: "", code: "" }, sent: [], closed: false,
    deserializeAttachment() { return this.attachment; }, serializeAttachment(value) { this.attachment = value; },
    send(value) { this.sent.push(JSON.parse(value)); }, close() { this.closed = true; } });
  const learnerOne = makeLearnerSocket(), learnerTwo = makeLearnerSocket();
  const privateState = { storage: { async get(key) { return key === "room" ? privateRoom : null; }, async put(key, value) { privateRoom[key] = value; } },
    getWebSockets() { return [learnerOne, learnerTwo].filter(socket => !socket.closed); } };
  const privateDurableRoom = new api.ClassroomRoom(privateState, {});
  await privateDurableRoom.webSocketMessage(learnerOne, JSON.stringify({ type: "auth", role: "learner", code: "К-01" }));
  await privateDurableRoom.webSocketMessage(learnerTwo, JSON.stringify({ type: "auth", role: "learner", code: "К-02" }));
  const onePayload = learnerOne.sent.find(message => message.type === "authenticated");
  const twoPayload = learnerTwo.sent.find(message => message.type === "authenticated");
  assert.deepEqual(onePayload.tasks, { teamTask: { team: 1, text: "Только команда 1" }, individualTask: "Личное поручение 1" });
  assert.deepEqual(twoPayload.tasks, { teamTask: { team: 2, text: "Только команда 2" }, individualTask: "Личное поручение 2" });
  assert.equal(JSON.stringify(onePayload).includes("Личное поручение 2"), false);
  assert.equal(JSON.stringify(onePayload).includes("Только команда 2"), false);
  assert.equal(JSON.stringify(twoPayload).includes("Личное поручение 1"), false);
  assert.equal(JSON.stringify(twoPayload).includes("Только команда 1"), false);
  console.log("Network classroom tests passed: assignment/team/task schema validation including duplicate/blank/extra-field rejection, private per-learner team and task delivery, participant binding, duplicate-session replacement, online state and room code format.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
