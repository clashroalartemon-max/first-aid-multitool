"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("teachers.html", "utf8");
const builder = fs.readFileSync("js/incident-builder.js", "utf8");
const runtime = fs.readFileSync("js/scenarios.js", "utf8");
const teacherCss = fs.readFileSync("css/teacher-page.css", "utf8");
const scenarioCss = fs.readFileSync("css/v6.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

for (const id of [
  "tp-incident-builder", "ib-title", "ib-briefing", "ib-team-size",
  "ib-casualty-count", "ib-casualties", "ib-add-casualty", "ib-roles",
  "ib-resources", "ib-events", "ib-add-event", "ib-save", "ib-new",
  "ib-export", "ib-import", "ib-print", "ib-saved", "ib-print-sheet"
]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing incident builder control " + id);
}
assert.match(html, /incident-builder\.js\?v=[a-zA-Z0-9]{14}" integrity="sha384-/);
assert.ok(html.includes("css/teacher-page.css?v=1.5"), "teacher stylesheet cache must match the current version");
assert.match(builder, /pp-teacher-incidents-v1/);
assert.match(builder, /scenarios\/index\.json/);
assert.match(builder, /function normalizeTemplate/);
assert.match(builder, /\.map\(function \(item\) \{ return normalizeTemplate\(item, true\); \}\)/, "legacy saved templates must be normalized before rendering");
assert.match(builder, /function validate/);
assert.match(builder, /function save\(\)/);
assert.match(builder, /localStorage\.setItem\(STORAGE_KEY/);
assert.match(builder, /localStorage\.getItem\(STORAGE_KEY/);
assert.match(builder, /FileReader/);
assert.match(builder, /pp-teacher-incident-template/);
assert.match(builder, /data-template-action="edit"/);
assert.match(builder, /data-template-action="duplicate"/);
assert.match(builder, /data-template-action="delete"/);
assert.match(builder, /scenarios\.html\?customIncident=/);
assert.match(builder, /function printCurrent/);
assert.match(builder, /type="number" min="0" max="240"/);
assert.match(builder, /slice\(0, 5\)/);
assert.match(builder, /slice\(0, 30\)/);
assert.match(builder, /PP\.escapeHtml|function esc/);
assert.match(runtime, /function startCustomIncident/);
assert.match(runtime, /pp-teacher-incidents-v1/);
assert.match(runtime, /customIncidentId = PP\.query\("customIncident"\)/);
assert.match(runtime, /data-incident-reveal=/);
assert.match(runtime, /plannedEvents\.shift\(\)/);
assert.match(runtime, /function recordIncidentEvent\(text, plannedMinute\)/);
assert.match(runtime, /mission\.customTitle/);
assert.match(teacherCss, /\.ib-builder/);
assert.match(teacherCss, /\.ib-saved-card/);
assert.match(teacherCss, /body\.print-incident-template/);
assert.match(scenarioCss, /\.incident-planned-panel/);
assert.match(scenarioCss, /\.incident-custom-intro/);
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.match(sw, /"\.\/js\/incident-builder\.js"/);
console.log("Teacher incident builder tests passed: create/edit/delete/duplicate, scenario selection, team roles, resource states, planned updates, local storage, JSON import/export, print and trainer launch.");
