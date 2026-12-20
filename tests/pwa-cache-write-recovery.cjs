"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {createHash, webcrypto} = require("node:crypto");

(async () => {
  const handlers = {};
  const root = path.join(__dirname, "..");
  // A background update can fail after registration has succeeded.
  for (const installing of [true, false]) {
    let load, updates = 0;
    vm.runInNewContext(fs.readFileSync(path.join(root, "js/pwa.js"), "utf8"), {
      location: {protocol: "https:"},
      window: {addEventListener(event, callback) { assert.equal(event, "load"); load = callback; }},
      navigator: {serviceWorker: {async register() {
        return {active: true, installing, async update() { updates++; throw new Error("offline"); }};
      }}}
    });
    load();
    // node --test treats an unhandled rejection here as a test failure.
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(updates, installing ? 0 : 1);
  }
  const base = new URL("https://example.test/first-aid-multitool/");
  const file = "index.html";
  const bytes = fs.readFileSync(path.join(root, file));
  const manifest = fs.readFileSync(path.join(root, "release.json"));
  const expected = "sha256-" + createHash("sha256").update(bytes).digest("base64");
  function response(body, url) {
    return {
      ok: true, status: 200, redirected: false, url,
      clone() { return response(body, url); },
      async json() { return JSON.parse(body); },
      async arrayBuffer() { return Uint8Array.from(body).buffer; }
    };
  }
  const manifestUrl = new URL("release.json", base).href;
  const stored = new Map([[manifestUrl, response(manifest, manifestUrl)]]);
  const quota = new DOMException("Test CacheStorage is full", "QuotaExceededError");
  let writable = false, network = "offline", attempts = 0, writes = 0;
  vm.runInNewContext(fs.readFileSync(process.env.TEST_WORKER || path.join(root, "sw.js"), "utf8"), {
    URL, Request, Response, atob, btoa, TextEncoder, crypto: webcrypto,
    self: {
      location: {href: new URL("sw.js", base).href},
      addEventListener(name, callback) { handlers[name] = callback; }
    },
    caches: {async open() { return {
      async match(url) { return stored.get(String(url))?.clone(); },
      async put(url, response) {
        writes++;
        if (!writable) throw quota;
        stored.set(String(url), response.clone());
      }
    }; }},
    async fetch(request) {
      if (String(request) === manifestUrl) {
        if (network === "offline") throw new TypeError("Network unavailable");
        return response(network === "invalid" ? "{}" : manifest,manifestUrl);
      }
      attempts++;
      assert.equal(request.integrity, expected);
      assert.equal(request.mode, "same-origin");
      assert.equal(request.redirect, "error");
      if (network === "offline") throw new TypeError("Network unavailable");
      if (network === "invalid") throw new TypeError("SRI mismatch");
      return response(bytes, request.url);
    }
  });
  const request = async (target=file) => {
    let result;
    handlers.fetch({request: new Request(new URL(target, base)), respondWith(task) { result = task; }});
    return result;
  };
  assert.equal((await request()).type, "error", "missing resource fails while offline");
  network = "invalid";
  assert.equal((await request()).type, "error", "failed SRI is never served");
  assert.equal(writes, 0);
  network = "valid";
  const restored = await request();
  assert.equal(restored.status, 200, "valid same-release response is still served if quota denies its cache write");
  assert.deepEqual(Buffer.from(await restored.arrayBuffer()), bytes);
  assert.equal(writes, 1);
  writable = true;
  assert.equal((await request()).status, 200);
  network = "offline";
  assert.deepEqual(Buffer.from(await (await request()).arrayBuffer()), bytes, "offline works after successfully restoring the cache");
  assert.equal(attempts, 4);
  stored.delete(manifestUrl);
  writable = false;
  assert.equal((await request("release.json")).type, "error");
  network = "invalid";
  assert.equal((await request("release.json")).type, "error", "do not trust a malformed release");
  network = "valid";
  const fresh = await request("release.json");
  assert.equal(fresh.status, 200, "a verified manifest survives a refused repair write");
  assert.equal((await fresh.json()).key, JSON.parse(manifest).key);
  assert.equal(stored.has(manifestUrl), false);
  writable = true;
  await request("release.json");
  network = "offline";
  assert.equal((await request("release.json")).status, 200, "manifest usable offline after repair");

  console.log("Offline/mismatch fail closed; correct online response survives quota; later offline recovery passes.");
})().catch(error => { console.error(error); process.exitCode = 1; });
