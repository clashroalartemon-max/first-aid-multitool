"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const runbook=fs.readFileSync("docs/contest/demo-runbook.md","utf8");
const index=fs.readFileSync("docs/contest/README.md","utf8");
const architecture=fs.readFileSync("docs/contest/architecture.md","utf8");
const presentation=fs.readFileSync("docs/contest/presentation-outline.md","utf8");
const checklist=fs.readFileSync("docs/demo-and-release-checklist.md","utf8");
const release=JSON.parse(fs.readFileSync("data/reference-release.json","utf8"));
const medical=JSON.parse(fs.readFileSync("data/medical-review.json","utf8"));
assert.match(runbook,/7 минут/);
assert.match(runbook,/5 минут/);
assert.match(runbook,/резервный сценарий/i);
assert.match(runbook,/commit SHA/i);
assert.match(runbook,/авиарежим/);
assert.match(index,/demo-runbook\.md/);
assert.match(index,/architecture\.md/);
assert.match(index,/presentation-outline\.md/);
assert.match(architecture,/Service Worker/);
assert.match(architecture,/локально/);
assert.match(architecture,/не является заменой практической подготовки|не средство диагностики или замена практической подготовки/i);
assert.match(presentation,/7 минут/);
assert.match(presentation,/5 минут/);
assert.match(presentation,/неподтверждённые проценты/i);
assert.match(checklist,/физическом Android-устройстве/);
assert.equal(release.review_status,"expert_review_required");
assert.ok(medical.findings.some(x=>x.priority==="critical"&&x.status==="review_required"),"critical medical item stays open");
assert.ok(!medical.findings.some(x=>x.status==="confirmed"||x.status==="closed"),"disputed items are not formally closed");
assert.match(runbook,/Не заявлять, что PWA offline проверен/);
// The acceptance guide identifies concrete observations as historical, not
// automatically current. Derive verification identity from the expected trusted
// checkout, never from the public endpoint or a stale hardcoded release number.
const acceptance=fs.readFileSync("FINAL_ACCEPTANCE.md","utf8");
const readiness=fs.readFileSync("CONTEST_READINESS.md","utf8");
assert.doesNotMatch(acceptance,/^## Текущая публикация ·/m);
assert.doesNotMatch(readiness,/^Текущий .*опубликованный сайт.*— \*\*\d{4}\.\d{2}\.\d{2}\.\d+\*\*/m);
assert.match(acceptance,/VERSION=\$\(node -p 'require\("\.\/release\.json"\)\.payload\.version'\)/);
assert.match(acceptance,/BLOB=\$\(git rev-parse HEAD:release\.json\)/);
assert.match(acceptance,/git hash-object release\.json/);
assert.match(acceptance,/--pin-sha256 "\$PIN" "\$BLOB" "\$VERSION"/);
assert.match(acceptance,/--localized --pin-sha256 "\$PIN" "\$BLOB" "\$VERSION"/);
for(const nomination of [2,5]) {
  const csv=fs.readFileSync(`docs/contest/pilot-${nomination}.csv`,"utf8");
  assert.equal(csv.trim().split(/\r?\n/).length,1,"public pilot template must not contain participant records");
}
const freeze=fs.readFileSync("docs/contest/pilot-freeze-manifest.md","utf8");
assert.equal((freeze.match(/^- \[ \]/gm)||[]).length,3,"three approval gates in the public template remain unmarked");
assert.doesNotMatch(freeze,/^- \[x\]/im,"public template must not assert external approval");
console.log("Contest release gate tests passed: timed demo, architecture, presentation, contingency, version traceability and open medical review.");
