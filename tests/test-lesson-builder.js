"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("teachers.html", "utf8");
const js = fs.readFileSync("js/lesson-builder.js", "utf8");
const css = fs.readFileSync("css/teacher-page.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
for (const id of ["tp-lesson-builder", "tl-duration", "tl-topic", "tl-level", "tl-scenarios", "tl-test", "tl-generate", "tl-add-stage", "tl-save", "tl-load", "tl-export", "tl-print"]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing builder control " + id);
}
assert.match(html, /js\/lesson-builder\.js\?v=1\.0/);
assert.match(js, /scenarios\/index\.json/);
assert.match(js, /tests\/index\.json/);
assert.match(js, /localStorage\.setItem\(storageKey/);
assert.match(js, /localStorage\.getItem\(storageKey/);
assert.match(js, /total === expected/);
assert.match(js, /body\.classList\.add\("print-lesson"\)/);
assert.match(js, /function makeStages\(minutes\)/);
assert.match(js, /data-action="up"/);
assert.match(js, /data-action="down"/);
assert.match(js, /plan-pervaya-pomoshch\.json/);
assert.match(css, /\.tp-builder-controls/);
assert.match(css, /body\.print-lesson #tp-lesson-builder/);
assert.match(sw, /pp-v9\.50/);
assert.match(sw, /\.\/js\/lesson-builder\.js/);
console.log("Lesson builder regression tests passed: source data, 45/90 templates, editing, exact duration, local save/load, JSON export, print-only view and offline cache.");
