"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("js/scenarios.js", "utf8");
const html = fs.readFileSync("scenarios.html", "utf8");
const css = fs.readFileSync("css/v6.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
for (const name of ["startMission", "startIncident", "startCustomIncident", "renderIncidentBoard", "advanceMission", "renderMissionSummary"]) {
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
assert.match(js, /data-team-role=/);
assert.match(js, /data-team-resource=/);
assert.ok(js.includes("eventLog: []"));
assert.match(js, /function recordIncidentEvent/);
assert.match(js, /pp-teacher-incidents-v1/);
assert.match(js, /data-incident-reveal=/);
assert.match(js, /plannedEvents\.shift\(\)/);
assert.match(js, /customEventTotal/);
assert.match(js, /customIncidentId = PP\.query\("customIncident"\)/);
assert.match(js, /PP\.escapeHtml\(mission\.customTitle/);
assert.match(js, /function incidentElapsed/);
assert.match(js, /data-incident-event=/);
assert.match(js, /data-incident-event-custom=/);
assert.match(js, /data-incident-note/);
assert.match(js, /choicesEl\.innerHTML = buttons;\s*if \(state\.mission && state\.mission\.incident\)/);
assert.match(js, /Хронология происшествия/);
assert.match(js, /oldRole/);
assert.match(js, /oldResource/);
assert.match(js, /teamRoles: \{\}, resources: \{\}/);
assert.match(js, /Журнал координации/);
assert.match(js, /Not an assessment of medical priorities|not an assessment of medical priorities/);
assert.match(js, /choicesEl\.querySelector\("\.incident-board"\)/);
assert.match(js, /not a measure of real-world first-aid competence/);
assert.match(html, /scenarios\.js\?v=10\.15/);
assert.match(html, /css\/v6\.css\?v=9\.29/);
assert.match(css, /\.incident-coordination/);
assert.match(css, /\.incident-report/);
assert.match(css, /\.incident-timeline/);
assert.match(css, /\.incident-event-list/);
assert.match(css, /\.incident-custom-intro/);
assert.match(css, /\.incident-planned-panel/);
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.match(sw, /incident-builder\.js/);
console.log("Scenario mission tests passed: multi-casualty incidents, practice/exam, team-role assignment, resource log, report and offline cache.");
require("./test-scenario-routes.js");

// Exercise the actual renderer for every outcome, including opposite meanings
// of "absent". Equal field names alone cannot detect an inverted translation.
const renderStatus = require("node:vm").runInNewContext(
  js.slice(js.indexOf("function statesBlock("), js.indexOf("function isChain(")) + "\nstatesBlock",
  {missionText: ru => ru, PP: {escapeHtml: String}}
);
const fields = {
  conscious: {
    "есть": ["responsive","有","good"], "нет": ["unresponsive","无","bad"],
    "спутано": ["confused","意识模糊","bad"]
  },
  breath: {
    "есть": ["present","有","good"], "нет": ["absent","无","bad"],
    "нарушено": ["abnormal","异常","bad"], "восстановилось": ["restored","已恢复","mid"],
    "не проверено": ["not assessed","未检查","mid"]
  },
  bleed: {
    "нет": ["absent","无","good"], "продолжается": ["continues","持续","bad"],
    "уменьшилось": ["decreased","减少","bad"], "остановлено": ["stopped","已停止","good"],
    "наложен жгут": ["tourniquet applied","已绑止血带","mid"],
    "не проверено": ["not assessed","未检查","mid"]
  }
};
const banks = ["","en/","zh/"].map(prefix =>
  new Map(JSON.parse(fs.readFileSync(prefix+"scenarios/bank.json","utf8")).items.map(it=>[it.id,it.scenes])));
let checked = 0;
for (const [id, scenes] of banks[0]) {
  for (const [name, scene] of Object.entries(scenes)) {
    if (!scene.end) continue;
    const outcomes = banks.map(b=>b.get(id)[name].statuses);
    for (const [key, table] of Object.entries(fields)) {
      const expected = table[outcomes[0][key]];
      assert.ok(expected, id+"/"+name+"/"+key);
      assert.deepEqual(outcomes.slice(1).map(st=>st[key]), expected.slice(0,2), id+"/"+name+"/"+key);
      for (const st of outcomes) {
        assert.ok(renderStatus({[key]:st[key]}).includes('class="scn-state '+expected[2]+'"'), id+"/"+name+"/"+key);
      }
    }
    checked++;
  }
}
assert.ok(checked >= 406);
assert.doesNotMatch(html, /Выбор оценивается по требованиям Порядка/);
console.log("Outcome translations and status colours checked:", checked);
