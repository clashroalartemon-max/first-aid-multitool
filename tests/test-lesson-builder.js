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
assert.match(html, /js\/lesson-builder\.js\?v=[a-zA-Z0-9]{14}" integrity="sha384-/);
assert.match(js, /scenarios\/index\.json/);
assert.match(js, /window\.PP_TRUST\.data\("scenarios\/lesson-topics\.json"\)/);
assert.doesNotMatch(js, /scenarios\/bank\.json/);
assert.match(sw, /\.\/scenarios\/lesson-topics\.json/);
require("../tools/lesson_topics.cjs").verify(process.cwd());
assert.match(js, /tests\/index\.json/);
assert.match(js, /topics = \(data\[1\]\.topics/);
const template45 = js.match(/"45": \[([\s\S]*?)\n    \],/)[1];
const template90 = js.match(/"90": \[([\s\S]*?)\n    \]/)[1];
const sumMinutes = (block) => Array.from(block.matchAll(/, (\d+), "/g)).reduce((sum, match) => sum + Number(match[1]), 0);
assert.equal(sumMinutes(template45), 45, "45-minute template must total 45 minutes");
assert.equal(sumMinutes(template90), 90, "90-minute template must total 90 minutes");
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
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.match(sw, /\.\/js\/lesson-builder\.js/);

const vm = require("node:vm");
const renderStart = js.indexOf("  function renderScenarios(");
const renderEnd = js.indexOf("  function selectedTopicTitle(", renderStart);
const applyStart = js.indexOf("  function applyPlan(");
const applyEnd = js.indexOf("  function download(", applyStart);
assert.ok(renderStart >= 0 && renderEnd > renderStart && applyStart >= 0 && applyEnd > applyStart);
const fixture = {duration:45, topic:"sample", level:2, test:"fixture.json",
  stages:[{title:"Synthetic stage", description:"Synthetic", minutes:45, href:"teachers.html"}]};
const env = {
  duration:{}, topic:{}, level:{}, title:{}, group:{}, testSelect:{}, scenarioBox:{},
  tests:[{file:"fixture.json"}], topics:[{id:"sample"}],
  scenarios:["s001","s002","s003"].map(id=>({id,topic:"sample",level:1,title:id})),
  esc:value=>String(value), renderPlan(){}, say(){}
};
vm.runInNewContext(js.slice(renderStart,renderEnd)+js.slice(applyStart,applyEnd),env);
const checked = () => Array.from(env.scenarioBox.innerHTML.matchAll(/value="([^"]*)" checked/g), m=>m[1]);
env.applyPlan(fixture);
assert.deepEqual(checked(),["s001","s002"],"older plan with absent selection keeps template defaults");
env.applyPlan({...fixture,scenarios:["s003"]});
assert.deepEqual(checked(),["s003"],"an explicit non-default saved selection is restored");
env.applyPlan({...fixture,scenarios:[]});
assert.deepEqual(checked(),[],"restoring explicit empty selection must not add default scenarios");

env.testSelect.value = "current-default.json";
env.applyPlan({...fixture,test:""});
assert.equal(env.testSelect.value,"","restoring a saved plan without a test must clear the default test");
env.applyPlan(fixture);
assert.equal(env.testSelect.value,"fixture.json","a known saved test is restored");
for (const test of [undefined, "removed.json"]) {
  env.testSelect.value = "current-default.json";
  env.applyPlan({...fixture,test});
  assert.equal(env.testSelect.value,"current-default.json","legacy or unavailable test values retain the current fallback");
}

console.log("Lesson builder regression tests passed: source data, 45/90 templates, editing, exact duration, local save/load, JSON export, print-only view and offline cache.");
