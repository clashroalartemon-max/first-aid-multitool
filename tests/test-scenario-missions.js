"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("js/scenarios.js", "utf8");
const html = fs.readFileSync("scenarios.html", "utf8");
const css = fs.readFileSync("css/v6.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
for (const name of ["startMission", "startIncident", "renderIncidentBoard", "advanceMission", "renderMissionSummary"]) {
  assert.match(js, new RegExp("function " + name + "\\("), "missing " + name);
}
for (const size of [3, 5, 8]) assert.match(js, new RegExp('data-mission="' + size + '"'));
for (const size of [3, 5]) assert.match(js, new RegExp('data-incident="' + size + '"'));
assert.match(js, /state\.mission\.results\.push/);
assert.match(js, /mission\.results\.forEach/);
assert.match(js, /data-incident-open=/);
assert.match(js, /data-incident-finish=/);
assert.match(js, /Selection order is not scored and is not medical triage/);
assert.match(js, /!state\.mission\.results\.some/);
assert.match(js, /missionMode: "practice"/);
assert.match(js, /data-mission-mode="exam"/);
assert.match(js, /mission\.mode === "exam"/);
assert.match(js, /decisions: state\.path\.map/);
assert.match(js, /mission-review/);
assert.match(js, /not a measure of real-world first-aid competence/);
assert.match(html, /scenarios\.js\?v=9\.27/);
assert.match(css, /\.incident-board/);
assert.match(sw, /pp-v9\.53/);
console.log("Scenario mission tests passed: practice/exam missions, multi-casualty incident board, non-triage disclaimer, result deduplication and offline cache.");
