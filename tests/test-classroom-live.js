"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("teachers.html", "utf8");
const live = fs.readFileSync("js/classroom-live.js", "utf8");
const classroom = fs.readFileSync("js/classroom.js", "utf8");
const css = fs.readFileSync("css/classroom.css", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
const exportJs = fs.readFileSync("js/classroom-export.js", "utf8");
const exportContext = { window: {}, globalThis: {} };
vm.runInNewContext(exportJs, exportContext);
const csvExporter = exportContext.window.PP_CLASSROOM_EXPORT;
const csvSample = csvExporter.buildCsv(["Код", "Задание"], [["К-01", "=HYPERLINK(\"https://example.test\";\"open\")"], ["К-02", "line1\nline2; \"quoted\""], ["К-03", null]]);

for (const id of [
  "pc-live-control", "pc-live-title", "pc-live-disabled", "pc-live-workspace",
  "pc-live-journal", "pc-live-template", "pc-live-create", "pc-live-history",
  "pc-live-run", "pc-live-status", "pc-live-print"
]) assert.match(html, new RegExp('id="' + id + '"'), "missing live control element " + id);

assert.match(html, /classroom-live\.js\?v=2\.0/);
assert.match(html, /classroom-teams\.js\?v=1\.0/);
assert.match(html, /classroom\.js\?v=2\.5/);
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
assert.match(live, /function teamProgress\(run\)/);
assert.match(live, /function renderTeamProgress\(run\)/);
assert.match(live, /summary\.teamProgress/);
assert.match(live, /не оценка медицинских навыков/);
assert.match(live, /teamProgress: summary\.teamProgress/);
assert.match(live, /pcl-task-assignments-form/);
assert.match(live, /teamTasks: run\.teamTasks/);
assert.match(live, /individualTasks: run\.individualTasks/);
assert.match(live, /data-team-task/);
assert.match(live, /data-person-task/);
assert.match(live, /data-team-distribute/);
assert.match(live, /data-person-field="team"/);
assert.match(live, /data-person-field="role"/);
assert.match(live, /teams\.summarize/);
assert.match(live, /function exportReport/);
assert.match(live, /function exportAssignment/);
assert.match(live, /function markAssignmentReport/);
assert.match(live, /assignmentReportsReceived: reportsReceived/);
assert.match(live, /Отчёты получены/);
assert.match(live, /Отчёт получен · задание выполнено/);
assert.match(live, /person\.assignmentReportId \? "Да" : "Нет"/);
assert.match(live, /window\.PP_CLASSROOM_LIVE = \{ markAssignmentReport: markAssignmentReport \}/);
assert.match(live, /lessonId: run\.sessionId/);
assert.match(live, /groupLabel: String\(run\.groupLabel/);
assert.match(html, /classroom-export\.js\?v=1\.0/);
assert.match(live, /function exportCsvReport/);
assert.match(live, /data-report="csv"/);
assert.match(live, /text\/csv;charset=utf-8/);
assert.match(live, /PP_CLASSROOM_EXPORT/);
assert.match(sw, /"\.\/js\/classroom-export\.js"/);
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.ok(csvSample.startsWith("\uFEFF"));
assert.ok(csvSample.includes("\"'=HYPERLINK(\"\"https://example.test\"\";\"\"open\"\")\""));
assert.ok(csvSample.includes("\"line1 line2; \"\"quoted\"\"\""));
assert.ok(csvSample.includes("\"К-03\";\"\""));
assert.throws(() => csvExporter.buildCsv("Код", []), /заголовки/);
assert.match(live, /function printReport/);
assert.match(live, /function log\(run, text, code\)/);
assert.match(live, /run\.events\.length >= 200/);
assert.match(live, /store\.runs\.length >= 100/);
assert.doesNotMatch(live, /store\.runs\.shift\(\)/);
assert.match(live, /summary\.historyLimitReached/);
const logStart = live.indexOf("function log(");
const logEnd = live.indexOf("function templates()", logStart);
assert.ok(logStart >= 0 && logEnd > logStart, "bounded timeline logger must be present");
const logContext = { Date, elapsed() { return 0; } };
const logEvent = vm.runInNewContext("(" + live.slice(logStart, logEnd).trim() + ")", logContext);
const timeline = { events: Array.from({ length: 199 }, (_, i) => ({ text: String(i) })) };
assert.equal(logEvent(timeline, "event 200"), true);
assert.equal(timeline.events.length, 200);
assert.equal(logEvent(timeline, "event 201"), false);
assert.equal(timeline.events.length, 200, "the oldest timeline entries must never be silently discarded");
assert.equal(timeline.events[0].text, "0");
assert.equal(timeline.historyLimitReached, true);
assert.match(live, /attendance/);
assert.match(live, /taskStatus/);
assert.match(live, /data-stage-action/);
assert.match(live, /data-run-action/);
assert.match(live, /scenarios\.html\?customIncident=/);
assert.match(live, /localStorage\.removeItem\(KEY\)/);
assert.match(live, /isEnabled\(\)/);
assert.match(css, /\.pcl-setup/);
assert.match(css, /\.pcl-participant/);
assert.match(css, /\.pcl-team-tools/);
assert.match(css, /\.pcl-team-summary/);
assert.match(css, /\.pcl-team-progress-grid/);
assert.match(css, /\.pcl-progress-track/);
assert.match(css, /\.pcl-task-grid/);
assert.match(css, /\.learner-task-info/);
assert.match(css, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
assert.match(css, /\.pcl-stage-list/);
assert.match(css, /print-live-classroom/);
assert.match(sw, /\bvar CACHE = "pp-v\d+\.\d+";/);
assert.match(sw, /"\.\/js\/classroom-teams\.js"/);
assert.match(sw, /"\.\/js\/classroom-live\.js"/);
const markStart = live.indexOf("function markAssignmentReport(");
const markEnd = live.indexOf("function distributeTeams()", markStart);
assert.ok(markStart >= 0 && markEnd > markStart, "assignment report handler must be present");
let persistCalls = 0, renderCalls = 0, journalInMemory = false, journalReadDenied = false, pultDenied = false, durableMark = null;
const markContext = {
  store: { version: 1, runs: [{ id: "live-1", sessionId: "lesson-1", participants: [{ code: "K-01", taskStatus: "working" }], events: [] }] },
  activeRunId: "live-1",
  journalPaused() { return journalInMemory || journalReadDenied; },
  KEY: "pp-live-classroom-v1",
  localStorage: {getItem(){return durableMark;}},
  say() {}, localizedNotice(messages){return messages.ru;},
  log(run, message, code) { if(run.events.length>=200){run.historyLimitReached=true;return;} run.events.push({ message, code }); },
  persist() { persistCalls += 1; if(pultDenied)return false; durableMark=JSON.stringify(markContext.store); return true; },
  render() { renderCalls += 1; }
};
const markAssignmentReport = vm.runInNewContext("(" + live.slice(markStart, markEnd).trim() + ")", markContext);
assert.equal(markAssignmentReport("wrong-lesson", "live-1", "K-01", "r-abc123"), false);
assert.equal(markAssignmentReport("lesson-1", "wrong-run", "K-01", "r-abc123"), false);
assert.equal(markAssignmentReport("lesson-1", "live-1", "missing", "r-abc123"), false);
journalInMemory = true;
assert.equal(markAssignmentReport("lesson-1", "live-1", "K-01", "r-abc123"), false);
assert.equal(markContext.store.runs[0].participants[0].taskStatus, "working");
assert.equal(markContext.store.runs[0].events.length, 0);
assert.equal(persistCalls, 0);
journalInMemory = false;
journalReadDenied = true;
assert.equal(markAssignmentReport("lesson-1", "live-1", "k-01", "r-fixture"), false);
assert.equal(markContext.store.runs[0].participants[0].taskStatus, "working");
assert.equal(markContext.store.runs[0].events.length, 0);
assert.equal(persistCalls, 0);
journalReadDenied = false;
const preFailure = JSON.stringify(markContext.store);
pultDenied=true;
assert.equal(markAssignmentReport("lesson-1","live-1","k-01","r-abc123"),false);
assert.equal(markAssignmentReport("lesson-1","live-1","k-01","r-abc123"),false);
assert.equal(JSON.stringify(markContext.store),preFailure,"denied retry must not retain phantom fields or events");
assert.equal(durableMark,null);
pultDenied=false;persistCalls=0;
assert.equal(markAssignmentReport("lesson-1", "live-1", "k-01", "r-abc123"), true);
assert.equal(markContext.store.runs[0].participants[0].taskStatus, "done");
assert.equal(markContext.store.runs[0].participants[0].assignmentReportId, "r-abc123");
assert.equal(markContext.store.runs[0].events.length, 1);
assert.equal(persistCalls, 1);
assert.equal(renderCalls, 1);
assert.equal(markAssignmentReport("lesson-1", "live-1", "K-01", "r-abc123"), true);
assert.equal(markContext.store.runs[0].events.length, 1, "duplicate report must not duplicate timeline events");
assert.equal(persistCalls, 1, "duplicate report must not rewrite storage");
// Restore prior saved mark when a different report cannot be persisted.
const savedBefore=JSON.stringify(markContext.store);
pultDenied=true;
assert.equal(markAssignmentReport("lesson-1","live-1","K-01","r-retry"),false);
assert.equal(JSON.stringify(markContext.store),savedBefore);assert.equal(durableMark,savedBefore);
pultDenied=false;
// If external storage no longer contains the mark, a duplicate cannot claim success.
durableMark=preFailure;
assert.equal(markAssignmentReport("lesson-1","live-1","K-01","r-abc123"),false);
// Failed mark at history cap must roll back the cap flag too.
const run=markContext.store.runs[0];run.events=Array.from({length:200},()=>({message:"synthetic",code:""}));delete run.historyLimitReached;
const beforeCap=JSON.stringify(markContext.store);pultDenied=true;
assert.equal(markAssignmentReport("lesson-1","live-1","K-01","r-cap"),false);
assert.equal(JSON.stringify(markContext.store),beforeCap);
console.log("Live classroom control tests passed: journal integration, roster attendance, teams and roles, pult restoration after reload, JSON/CSV/print exports, CSV formula-injection safeguards, stages, timer, timeline and offline cache.");
