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
const closed = registry.findings.filter(item => item.status === "confirmed" || item.status === "closed");
const expectedLocalizedScope = {
  "en/": "Editorial and source audit. This register does not constitute clinical validation or a legal opinion. Disputed items stay open: comparison with Order No. 220n, the 2025 Ministry of Health manual and international guidance does not replace a specialist signature and does not change the teaching wording.",
  "zh/": "编辑与来源核查。本登记表不构成临床验证或法律意见。争议事项保持开放：与第220н号令、2025年卫生部教材及国际建议的对照不能代替专家签署，也不改变教学表述。"
};

assert.equal(pending.length, 5, "disputed findings stay open");
assert.equal(closed.length, 0, "disputed findings are not formally closed");
const newRows = new Set(["MED-CLIN-008", "MED-REF-002"]);
function metadata(register) {
  const {scope, ...catalogueMetadata} = register;
  return {...catalogueMetadata, findings: register.findings.map(row => {
    if (!newRows.has(row.id)) return row;
    const {title, summary, required_action, ...trace} = row;
    return trace;
  })};
}
for (const [prefix, register] of [["", registry], ["en/", englishRegistry], ["zh/", chineseRegistry]]) {
  assert.deepEqual(metadata(register), metadata(registry), "only localised display copy may differ between mirrors");
  if (prefix) assert.equal(register.scope, expectedLocalizedScope[prefix], prefix + " reference review disclaimer must be localised");
  for (const id of newRows) {
    const row = register.findings.find(f => f.id === id);
    assert.equal(row?.status, "review_required", id + ": disputed item stays open");
    for (const key of ["title", "summary", "required_action"]) {
      assert.ok(row[key]?.trim());
      if (prefix) assert.ok(!/[А-Яа-яЁё]/u.test(row[key]), prefix + id + ": untranslated " + key);
    }
  }
  function load(file) { return JSON.parse(fs.readFileSync(path.join(root, prefix + file), "utf8")); }
  const chest = register.findings.find(f => f.id === "MED-CLIN-008");
  const article = load("data/method-index.json").articles.find(a => a.id === "m11");
  assert.ok(chest.paths.includes(article.file) && chest.paths.includes(prefix + article.file));
  assert.equal(load(article.file).id, "m11");
  const bankFile = "scenarios/bank.json";
  const bank = load(bankFile).items;
  assert.ok(chest.paths.includes(prefix + bankFile) && bank.some(s => s.id === "s068"));
  assert.ok(chest.paths.includes(prefix + "data/algorithm.json") && load("data/algorithm.json").nodes.some(n => n.id === "6.1"));
  assert.ok(chest.paths.includes(prefix + "data/glossary.json") && load("data/glossary.json").items.some(n => n.id === "okklyuzionnaya-povyazka"));
  for (const [file, ids] of [["tests/topic-11.json", ["s068","g35"]], ["tests/test-02-algoritm.json", ["q6"]], ["tests/test-04-krovotecheniya.json", ["q7","q13"]]]) {
    assert.ok(chest.paths.includes(prefix + file) && ids.every(id => load(file).questions.some(q => q.id === id)));
  }
  assert.ok(register.findings.find(f => f.id === "MED-REF-002").paths.includes(prefix + bankFile));
  for (let i=1; i<=8; i++) {
    const chain = bank.find(s => s.id === "k0" + i);
    assert.ok(chain?.steps.length);
    for (const step of chain.steps) {
      const choices = chain.scenes[step].choices;
      assert.ok(choices.length && choices.every(c => c.source?.trim()), chain.id + "/" + step + ": missing citation");
    }
  }
}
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
assert.ok(affected.has("m04"), "the CPR article must stay in the open review");
assert.ok(affected.has("m10"), "the poisoning article must stay in the open review");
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
assert.match(referenceScript, /esc\(registry\.scope \|\|/, "the reference catalog must render the localised disclaimer as text");
assert.match(referenceScript, /review register could not be loaded|Статус экспертной проверки не удалось загрузить/i, "the reference page must disclose an unavailable review register");

console.log("Medical review UI tests passed: unresolved findings are surfaced in article and search views, unavailable status is disclosed, and the register is precached.");
