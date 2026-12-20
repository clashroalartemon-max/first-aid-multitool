#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("js/common.js", "utf8");
function runtime(options = {}) {
  const values = new Map(Object.entries(options.storage || {}));
  let search = options.search || "";
  const storage = options.storageApi || {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
  const document = { baseURI: "https://example.test/app/", addEventListener() {}, querySelector() { return null; }, getElementById() { return null; } };
  const location = { protocol: "https:", pathname: options.pathname || "/app/reference.html", get search() { return search; }, hash: "" };
  const window = { PP_EMBEDDED: options.embedded || null, scrollTo() {}, addEventListener() {} };
  const fetch = options.fetch || (async () => ({ ok: true, status: 200, text: async () => '{"source":"network"}' }));
  window.PP_TRUST = { data: fetch };
  const context = { window, document, location, localStorage: storage, fetch, URL, Promise, Object, String, RegExp, Math, Array, Error, JSON, Number, setTimeout() { return 1; }, console };
  vm.runInNewContext(source, context, { filename: "js/common.js" });
  return { PP: window.PP, values };
}
(async function main() {
  const basic = runtime();
  assert.equal(basic.PP.escapeHtml("<img src=x> &"), "&lt;img src=x&gt; &amp;");
  assert.equal(basic.PP.normalizeText("  Ёлка\n  ДВА  "), "елка два");
  assert.equal(basic.PP.highlightHtml("<script>x</script> Ёлка", "елка"), "&lt;script&gt;x&lt;/script&gt; <mark>Ёлка</mark>");
  assert.equal(basic.PP.highlightHtml("<b>safe</b>", ""), "&lt;b&gt;safe&lt;/b&gt;");
  const query = runtime({ search: "?q=hello+world&bad=%E0%A4%A" });
  assert.equal(query.PP.query("q"), "hello world");
  assert.equal(query.PP.query("bad"), "%E0%A4%A");
  assert.equal(query.PP.query("missing"), "");
  const en = runtime({ storage: { "pp-lang": "en" } });
  assert.equal(en.PP.getLang(), "en");
  assert.equal(en.PP.t("Привет", "Hello"), "Hello");
  assert.equal(runtime({ storage: { "pp-lang": "de" } }).PP.getLang(), "ru");
  const embeddedSource = { safe: true };
  const embedded = runtime({ embedded: { "data/sample.json": embeddedSource }, fetch: async () => { throw new Error("unexpected fetch"); } });
  const first = await embedded.PP.loadJson("data/sample.json");
  first.safe = false;
  assert.equal(embeddedSource.safe, true, "embedded data must be cloned before entering the shared cache");
  assert.equal((await embedded.PP.loadJson("data/sample.json")).safe, false, "cached reads reuse the isolated parsed object");
  let fallbackCalls = 0;
  const fallback = runtime({ storage: { "pp-lang": "en" }, fetch: async url => {
    fallbackCalls++;
    if (url.includes("/en/data/missing.json")) return { ok: false, status: 404, text: async () => "" };
    return { ok: true, status: 200, text: async () => '{"language":"ru-fallback"}' };
  }});
  assert.equal((await fallback.PP.loadJson("data/missing.json")).language, "ru-fallback");
  assert.equal(fallbackCalls, 2);
  const strictPaths = [];
  const reference = runtime({ storage: { "pp-lang": "zh" }, fetch: async url => {
    strictPaths.push(new URL(url).pathname);
    if (url.endsWith("/zh/data/glossary.json")) return {ok:false,status:503,text:async()=>""};
    return {ok:true,status:200,text:async()=> '{"fixture":"shared"}'};
  }});
  await assert.rejects(reference.PP.loadReferenceJson("data/glossary.json"), /503/);
  assert.equal((await reference.PP.loadReferenceReleaseJson()).fixture, "shared");
  assert.deepEqual(strictPaths, ["/app/zh/data/glossary.json","/app/data/reference-release.json"]);
  await assert.rejects(reference.PP.loadReferenceJson("data/unrelated.json"), /Unsupported reference asset/);
  const bundledReference = runtime({
    storage: {"pp-lang":"en"},
    embedded: {"data/glossary.json": {fixture:"bundled"} },
    fetch: async()=>{ throw new Error("missing localized bundled asset"); }
  });
  assert.equal((await bundledReference.PP.loadReferenceJson("data/glossary.json")).fixture, "bundled");
  for (const lang of ["en", "zh"]) {
    const paths = [];
    const app = runtime({ storage: { "pp-lang": lang }, fetch: async url => {
      paths.push(new URL(url).pathname);
      if (paths.length === 1) return { ok:false, status:503 };
      return { ok:true, status:200, text:async () => JSON.stringify({ lang }) };
    }}).PP;
    const initial = app.loadScenarioBankJson();
    assert.equal(app.loadScenarioBankJson(), initial, "warm-up and visible catalogue reuse one promise");
    await assert.rejects(initial, /503/);
    assert.deepEqual(paths, ["/app/" + lang + "/scenarios/bank.json"], "no silent RU request");
    assert.equal((await app.loadScenarioBankJson()).lang, lang);
    assert.deepEqual(paths, Array(2).fill("/app/" + lang + "/scenarios/bank.json"));
  }
  const embeddedScenarios = runtime({
    storage: { "pp-lang":"en" },
    embedded: { "scenarios/bank.json": { fixture:"bundled" } },
    fetch: async () => { throw new Error("missing localized bundled asset"); }
  });
  assert.equal((await embeddedScenarios.PP.loadScenarioBankJson()).fixture, "bundled");
  let attempts = 0;
  const retry = runtime({ fetch: async () => {
    attempts++;
    if (attempts === 1) throw new Error("temporary network failure");
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  }});
  await assert.rejects(retry.PP.loadJson("data/retry.json"), /temporary network failure/);
  assert.equal((await retry.PP.loadJson("data/retry.json")).ok, true);
  assert.equal(attempts, 2);
  for (const lang of ["ru", "en", "zh"]) {
    const prefix = lang === "ru" ? "" : lang + "/";
    const sources = {};
    for (const file of ["data/algorithm.json", "data/method/m10-otravleniya.json", "data/method/m04-slr.json", "tests/test-04-krovotecheniya.json"]) {
      sources[prefix + file] = JSON.parse(fs.readFileSync(prefix + file, "utf8"));
    }
    const app = runtime({ storage: { "pp-lang": lang }, embedded: sources }).PP;
    const alg = await app.loadJson("data/algorithm.json");
    for (const [id, code] of [["6.2","001"], ["6.3","002"], ["4.1","003"]]) {
      const node = alg.nodes.find(n => n.id === id);
      assert.ok(node.how[id === "6.3" ? 3 : 0].includes("MED-CLIN-" + code));
      assert.equal(node.full, sources[prefix + "data/algorithm.json"].nodes.find(n => n.id === id).full);
    }
    const m = await app.loadJson("data/method/m10-otravleniya.json");
    assert.ok(m.sections[1].paras[0].includes("MED-CLIN-001"));
    assert.ok(m.sections[3].list[1].includes("MED-CLIN-002"));
    assert.ok((await app.loadJson("data/method/m04-slr.json")).sections[0].paras[0].includes("MED-CLIN-003"));
    const quiz = await app.loadJson("tests/test-04-krovotecheniya.json");
    assert.ok(quiz.questions.find(q => q.id === "q10").text.includes("6.2"));
    assert.equal(quiz.questions.length, 13);
    const dressing = quiz.questions.find(q => q.id === "q13");
    assert.ok(!dressing.correct.some(key => ["occlusal","咬合的"].includes(key)));
    const gas = JSON.parse(fs.readFileSync(prefix + "tests/test-05-situacii.json","utf8")).questions[3];
    assert.ok(gas.options[gas.correct[0]].includes("112") && m.sections[2].paras[1].includes("112"));
    const rate = JSON.parse(fs.readFileSync(prefix + "tests/test-03-slr-and.json","utf8")).questions[7];
    assert.ok(rate.correct.includes("100-120") && !rate.correct.includes("120"));
    assert.ok(rate.source.includes("2025"));
  }
  const brokenStorage = runtime({ storageApi: {
    getItem() { throw new Error("storage blocked"); },
    setItem() { throw new Error("storage blocked"); },
    removeItem() { throw new Error("storage blocked"); }
  }});
  assert.equal(brokenStorage.PP.getLang(), "ru");
  console.log("Common utilities tests passed: escaping, highlighting, query parsing, language fallback, embedded JSON isolation and retryable loading.");
})().catch(error => { console.error(error); process.exitCode = 1; });
