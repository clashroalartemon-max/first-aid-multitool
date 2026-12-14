"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("js/scenarios.js", "utf8");
const html = fs.readFileSync("scenarios.html", "utf8");
const css = fs.readFileSync("css/v6.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
for (const name of ["startMission", "advanceMission", "renderMissionSummary"]) {
  assert.match(js, new RegExp("function " + name + "\\("), "missing " + name);
}
for (const size of [3, 5, 8]) assert.match(js, new RegExp('data-mission="' + size + '"'));
assert.match(js, /state\.mission\.results\.push/);
assert.match(js, /mission\.results\.forEach/);
assert.match(js, /data-mission-retry=/);
assert.match(js, /data-mission-back=/);
assert.match(js, /recordedFor !== state\.currentId/, "mission result must be recorded once per scenario");
assert.match(js, /missionMode: "practice"/);
assert.match(js, /data-mission-mode="exam"/);
assert.match(js, /mission\.mode === "exam"/);
assert.match(js, /document\.body\.classList\.toggle\("mission-exam"/);
assert.match(js, /decisions: state\.path\.map/);
assert.match(js, /mission-review/);
assert.match(js, /state\.mission = null/, "mission state must be cleared after summary");
assert.match(js, /not a measure of real-world first-aid competence/);
assert.match(html, /scenarios\.js\?v=9\.26/);
assert.match(css, /\.mission-summary/);
assert.match(css, /body\.mission-exam/);
assert.match(sw, /pp-v9\.52/);
console.log("Scenario mission tests passed: mission lengths, sequential flow, practice/exam modes, delayed feedback, answer review and offline cache.");
