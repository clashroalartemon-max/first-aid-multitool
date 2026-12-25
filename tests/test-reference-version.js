"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const release = JSON.parse(fs.readFileSync("data/reference-release.json", "utf8"));
const review = JSON.parse(fs.readFileSync("data/medical-review.json", "utf8"));
const html = fs.readFileSync("reference.html", "utf8");
const js = fs.readFileSync("js/reference.js", "utf8");
const common = fs.readFileSync("js/common.js", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
assert.match(release.content_release, /^20\d{2}\.\d{2}\.\d+$/);
assert.equal(release.medical_review_register, "data/medical-review.json");
assert.equal(release.medical_review_checked_on, review.checked_on);
assert.equal(release.review_status, "expert_review_confirmed");
assert.ok(Array.isArray(release.changelog) && release.changelog.length > 0);
const international = require("../data/international-sources.json");
assert.equal(release.sources.find(s => s.id === "ERC-2025").url,
  international.sources.find(s => s.id === "ERC-2025").url);
const source220 = "https://publication.pravo.gov.ru/document/0001202405310015";
const source323 = "https://publication.pravo.gov.ru/Document/View/0001201111220007";
assert.equal(release.sources.find(source => source.id === "RU-220N")?.url, source220);
assert.equal(release.changelog[0].release, release.content_release);
assert.equal(release.changelog[0].date, release.published_on);
for (const prefix of ["", "en/", "zh/"]) {
  const register = JSON.parse(fs.readFileSync(prefix + release.medical_review_register, "utf8"));
  assert.equal(register.checked_on, release.medical_review_checked_on);
  assert.equal(JSON.parse(fs.readFileSync(prefix + "data/npa-220n.json","utf8")).source.url, source220);
  assert.equal(JSON.parse(fs.readFileSync(prefix + "data/npa-323.json","utf8")).source.url, source323);
  for (const source of release.sources.filter(s => s.id.startsWith("RU-"))) {
    assert.equal(register.sources.find(s => s.id === source.id)?.url, source.url);
  }
}
assert.match(html, /id="reference-version"/);
assert.match(js, /function renderVersion\(release\)/);
assert.match(js, /Версия справочника недоступна/);
assert.match(js, /PP\.loadReferenceReleaseJson\(\)/);
assert.match(common, /function loadReferenceReleaseJson\(\)\s*\{\s*var path = "data\/reference-release\.json";\s*return isBundledPage\(\) \? loadJson\(path\) : loadJsonRaw\(path\);/);
assert.match(sw, /"\.\/data\/reference-release\.json"/);
console.log("Reference versioning tests passed.");
