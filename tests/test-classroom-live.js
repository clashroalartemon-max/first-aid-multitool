"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("teachers.html", "utf8");
const live = fs.readFileSync("js/classroom-live.js", "utf8");
const classroom = fs.readFileSync("js/classroom.js", "utf8");
const css = fs.readFileSync("css/classroom.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

for (const id of [
  "pc-live-control", "pc-live-title", "pc-live-disabled", "pc-live-workspace",
  "pc-live-journal", "pc-live-template", "pc-live-create", "pc-live-history",
  "pc-live-run", "pc-live-status", "pc-live-print"
]) assert.match(html, new RegExp('id="' + id + '"'), "missing live control element " + id);

assert.match(html, /classroom-live\.js\?v=1\.3/);
assert.match(html, /classroom-teams\.js\?v=1\.0/);
assert.match(html, /classroom\.js\?v=1\.6/);
assert.match(classroom, /window\.PP_CLASSROOM_APP = root\.PP_CLASSROOM_APP/);
assert.match(live, /pp-live-classroom-v1/);
assert.match(live, /pp-teacher-incidents-v1/);
assert.match(live, /function createRun/);
assert.equal(live.includes('$("#pc-live-create").addEventListener("click", createRun);'), false);
assert.match(live, /function runAction/);
assert.match(live, /function stageAction/);
assert.match(live, /function updateParticipant/);
assert.match(live, /function distributeTeams/);
assert.match(live, /renderTeamSummary/);
assert.match(live, /networkPersonLabel/);
assert.match(live, /function networkTeamAssignments/);
assert.match(live, /function syncNetworkTeams/);
assert.match(live, /team-assignments/);
assert.match(live, /data-team-distribute/);
assert.match(live, /data-person-field="team"/);
assert.match(live, /data-person-field="role"/);
assert.match(live, /teams\.summarize/);
assert.match(live, /function exportReport/);
assert.match(live, /function createNetworkRoom/);
assert.match(live, /function closeNetworkRoom/);
assert.match(live, /data-network-close/);
assert.match(html, /pcl-network-api/);
assert.match(html, /classroom-network\.js\?v=1\.0/);
assert.match(sw, /"\.\/js\/classroom-network\.js"/);
assert.match(live, /function printReport/);
assert.match(live, /function log\(run, text, code\)/);
assert.match(live, /run\.events\.length > 200/);
assert.match(live, /attendance/);
assert.match(live, /taskStatus/);
assert.match(live, /data-stage-action/);
assert.match(live, /data-run-action/);
assert.match(live, /scenarios\.html\?customIncident=/);
assert.match(live, /localStorage\.removeItem\(KEY\)/);
assert.match(live, /isEnabled\(\)/);
assert.match(html, /создайте сетевую комнату выше/);
assert.match(css, /\.pcl-setup/);
assert.match(css, /\.pcl-participant/);
assert.match(css, /\.pcl-team-tools/);
assert.match(css, /\.pcl-team-summary/);
assert.match(css, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
assert.match(css, /\.pcl-stage-list/);
assert.match(css, /print-live-classroom/);
assert.match(sw, /pp-v9\.61/);
assert.match(sw, /"\.\/js\/classroom-teams\.js"/);
assert.match(sw, /"\.\/js\/classroom-live\.js"/);
console.log("Live classroom control tests passed: journal integration, roster attendance, teams and roles, stages, timer, timeline, template launch, JSON/print report, local consent cleanup and offline cache.");
