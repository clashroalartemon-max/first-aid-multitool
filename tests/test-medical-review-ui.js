"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const registry = JSON.parse(fs.readFileSync(path.join(root, "data/medical-review.json"), "utf8"));
const method = fs.readFileSync(path.join(root, "js/method.js"), "utf8");
const serviceWorker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const handbookPage = fs.readFileSync(path.join(root, "method.html"), "utf8");
const englishRegistry = JSON.parse(fs.readFileSync(path.join(root, "en/data/medical-review.json"), "utf8"));
const chineseRegistry = JSON.parse(fs.readFileSync(path.join(root, "zh/data/medical-review.json"), "utf8"));
const pending = registry.findings.filter(item => item.status === "review_required");

assert.ok(pending.length > 0, "the review register should expose pending expert-review findings");
assert.deepEqual(englishRegistry, registry, "English fallback path must use the canonical medical review register");
assert.deepEqual(chineseRegistry, registry, "Chinese fallback path must use the canonical medical review register");
assert.match(method, /function reviewNotice\(article\)/, "the handbook should render review notices");
assert.match(method, /finding\.status === "review_required"/, "only unresolved findings should trigger notices");
assert.match(method, /medical-review-notice/, "the notice should have a dedicated semantic class");
assert.match(method, /state\.reviewUnavailable/, "the page should disclose when review status cannot be loaded");
assert.match(method, /PP\.loadJson\("data\/medical-review\.json"\)/, "the handbook should load the review register");
assert.equal((method.match(/reviewNotice\(a\)/g) || []).length, 2, "notices should appear in both full articles and search results");

const affected = new Set();
for (const finding of pending) {
  assert.ok(Array.isArray(finding.paths) && finding.paths.length, finding.id + " must identify affected content");
  for (const relative of finding.paths) {
    assert.ok(fs.existsSync(path.join(root, relative)), finding.id + " references missing content: " + relative);
    const match = relative.match(/^data\/method\/(m\d{2})-/);
    if (match) affected.add(match[1]);
  }
}
assert.ok(!affected.has("m04"), "the CPR wording issue closed by 2025 source comparison must not produce a pending notice");
assert.ok(affected.has("m10"), "the poisoning article with open expert-review findings must be covered");
assert.ok(affected.has("m11"), "the open chest-wound interpretation must be surfaced in the trauma article");
assert.ok(!affected.has("m03"), "resolved tourniquet attribution findings must not produce a pending notice");

assert.match(serviceWorker, /\bvar CACHE = "pp-v\d+\.\d+";/, "the service-worker cache must be versioned for the new asset");
assert.match(serviceWorker, /"\.\/data\/medical-review\.json"/, "the Russian review register must be available offline");
assert.match(serviceWorker, /"\.\/en\/data\/medical-review\.json"/, "the English review register must be available offline");
assert.match(serviceWorker, /"\.\/zh\/data\/medical-review\.json"/, "the Chinese review register must be available offline");

const referencePage = fs.readFileSync(path.join(root, "reference.html"), "utf8");
const referenceScript = fs.readFileSync(path.join(root, "js/reference.js"), "utf8");
assert.match(serviceWorker, /"\.\/reference\.html"/, "the reference page must be available offline");
assert.match(serviceWorker, /"\.\/js\/reference\.js"/, "the reference script must be available offline");
assert.match(referencePage, /id="reference-review"/, "the reference page must expose the review-status section");
assert.match(referenceScript, /function renderReview\(registry, methods\)/, "the reference catalog must display review-register findings");
assert.match(referenceScript, /review register could not be loaded|Статус экспертной проверки не удалось загрузить/i, "the reference page must disclose an unavailable review register");

console.log("Medical review UI tests passed: unresolved findings are surfaced in article and search views, unavailable status is disclosed, and the register is precached.");
