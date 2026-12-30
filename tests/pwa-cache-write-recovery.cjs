"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {createHash, webcrypto} = require("node:crypto");

(async () => {
  const handlers = {};
  const root = path.join(__dirname, "..");
  const base = new URL("https://example.test/first-aid-multitool/");
  const file = "index.html";
  const bytes = fs.readFileSync(path.join(root, file));
  const manifest = fs.readFileSync(path.join(root, "release.json"));
  const expected = "sha256-" + createHash("sha256").update(bytes).digest("base64");
  function response(body, url, status=200) {
    return {
      ok: true, status, redirected: false, url, type: "basic", headers: new Headers({"Content-Type":"text/html; charset=utf-8"}),
      clone() { return response(body, url, status); },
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
      attempts++;
      assert.equal(request.integrity, expected);
      assert.equal(request.mode, "same-origin");
      assert.equal(request.redirect, "error");
      if (network === "offline") throw new TypeError("Network unavailable");
      if (network === "invalid") throw new TypeError("SRI mismatch");
      if (network === "wrong-status") return response(bytes, request.url, 201);
      if (network === "wrong-digest") return response(Buffer.concat([bytes, Buffer.from("synthetic corrupt")]), request.url);
      return response(bytes, request.url);
    }
  });
  const request = async () => {
    let result;
    handlers.fetch({request: new Request(new URL(file, base)), respondWith(task) { result = task; }});
    return result;
  };
  assert.equal((await request()).type, "error", "missing resource fails while offline");
  network = "invalid";
  assert.equal((await request()).type, "error", "failed SRI is never served");
  network = "wrong-status";
  assert.equal((await request()).type, "error", "signed bytes at wrong HTTP status fail closed");
  network = "wrong-digest";
  assert.equal((await request()).type, "error", "independent SHA rejects altered runtime response even without native SRI enforcement");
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
  assert.equal(attempts, 6);
  console.log("Offline/mismatch fail closed; correct online response survives quota; later offline recovery passes.");
})().catch(error => { console.error(error); process.exitCode = 1; });

require("node:test")("worker registration recovers from rejected background updates", async () => {
  const script = fs.readFileSync(path.join(__dirname, "../js/pwa.js"), "utf8");
  for (const mode of ["success", "offline-update", "failed-registration", "no-update", "file-protocol"]) {
    let load, registrations = 0, updates = 0;
    vm.runInNewContext(script, {
      location: { protocol: mode === "file-protocol" ? "file:" : "https:" },
      window: { addEventListener(name, callback) {
        assert.equal(name, "load");
        load = callback;
      } },
      navigator: { serviceWorker: { register(url, options) {
        assert.equal(url, "sw.js");
        assert.equal(options.updateViaCache, "none");
        registrations++;
        if (mode === "failed-registration") return Promise.reject(new TypeError("Registration failed"));
        if (mode === "no-update") return Promise.resolve({});
        return Promise.resolve({ update() {
          updates++;
          return mode === "offline-update" ? Promise.reject(new TypeError("Network unavailable")) : Promise.resolve();
        } });
      } } }
    });
    if (mode === "file-protocol") assert.equal(load, undefined);
    else load();
    // Node's test runner fails this test on a rejected promise that escapes the app.
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(registrations, mode === "file-protocol" ? 0 : 1, mode);
    assert.equal(updates, ["success", "offline-update"].includes(mode) ? 1 : 0, mode);
  }
});
