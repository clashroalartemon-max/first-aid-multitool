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
  const location = { protocol: "https:", get search() { return search; }, hash: "" };
  const window = { PP_EMBEDDED: options.embedded || null, scrollTo() {}, addEventListener() {} };
  const fetch = options.fetch || (async () => ({ ok: true, status: 200, text: async () => '{"source":"network"}' }));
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
  let attempts = 0;
  const retry = runtime({ fetch: async () => {
    attempts++;
    if (attempts === 1) throw new Error("temporary network failure");
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  }});
  await assert.rejects(retry.PP.loadJson("data/retry.json"), /temporary network failure/);
  assert.equal((await retry.PP.loadJson("data/retry.json")).ok, true);
  assert.equal(attempts, 2);
  const brokenStorage = runtime({ storageApi: {
    getItem() { throw new Error("storage blocked"); },
    setItem() { throw new Error("storage blocked"); },
    removeItem() { throw new Error("storage blocked"); }
  }});
  assert.equal(brokenStorage.PP.getLang(), "ru", "language lookup must tolerate blocked localStorage");
  console.log("Common utilities tests passed: escaping, highlighting, query parsing, language fallback, embedded JSON isolation and retryable loading.");
})().catch(error => { console.error(error); process.exitCode = 1; });
