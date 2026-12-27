"use strict";

// Serve two independently signed trees at the same origin; the first uses a
// different cache-prefix version. Browser profiles and synthetic cache keys
// are isolated from any deployed site or personal records.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const prior = path.resolve(process.argv[2]);
  const current = path.resolve(process.argv[3]);
  const before = require(path.join(prior, "release.json"));
  const after = require(path.join(current, "release.json"));
  const prefix = dir => fs.readFileSync(path.join(dir, "sw.js"), "utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
  assert.notEqual(prefix(prior), prefix(current));
  assert.notEqual(before.key, after.key);
  const scope = "/first-aid/";
  const oldKey = prefix(prior) + "-first-aid-" + scope + "-" + before.key.slice(-25);
  const newKey = prefix(current) + "-first-aid-" + scope + "-" + after.key.slice(-25);
  const keep = [prefix(current) + "-first-aid-" + scope + "nested/-" + after.key.slice(-25),
    prefix(prior) + "-first-aid-/other/-" + before.key.slice(-25), "fixtures-unrelated"];
  const types = {html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",
    svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
  let root = prior;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith(scope)) return res.writeHead(404).end();
    const relative = url.pathname.slice(scope.length) || "index.html";
    const manifest = root === prior ? before : after;
    if (relative !== "release.json" && !Object.hasOwn(manifest.payload.files, relative)
      && !Object.hasOwn(manifest.payload.images, relative)) return res.writeHead(404).end();
    res.writeHead(200, {"Content-Type":types[path.extname(relative).slice(1)] || "application/octet-stream",
      "Cache-Control":"no-store", "Connection":"close"});
    res.end(fs.readFileSync(path.join(root, relative)));
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pp-signed-upgrade-"));
  const launch = offline => chromium.launchPersistentContext(dir, {headless:true, offline, args:["--no-sandbox"]});
  const until = async (probe, label) => {
    const end = Date.now() + 60000;
    while (Date.now() < end) {
      if (await probe()) return;
      await new Promise(resolve => setTimeout(resolve, 125));
    }
    throw new Error(label);
  };
  let context;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const base = "http://127.0.0.1:" + server.address().port + scope;
    context = await launch(false);
    const page = await context.newPage();
    console.log("Installing prior signed fixture", before.payload.version);
    await page.goto(base);
    await page.locator(".footer-build").waitFor();
    assert.match(await page.locator(".footer-build").textContent(), new RegExp(before.payload.version.replaceAll(".", "\\.")));
    await until(() => page.evaluate(async ([key, url]) => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!navigator.serviceWorker.controller || registration?.active?.state !== "activated" || !await caches.has(key)) return false;
      return !!await (await caches.open(key)).match(url);
    }, [oldKey, base + "release.json"]), "Prior fixture never installed and cached its signed manifest");
    await page.evaluate(async keys => { for (const key of keys) await caches.open(key); localStorage.setItem("pp-lang", "en"); }, keep);
    const journal = JSON.stringify({version:1, sessions:[{id:"upgrade",date:"2026-12-19",group:"QA",
      title:"Offline upgrade",createdAt:1, students:[{code:"QA-01",scores:[2,null,null,null,null],
        preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]});
    await page.evaluate(raw => {
      localStorage.setItem("pp-classroom-consent", "1");
      localStorage.setItem("pp-classroom-v1", raw);
    }, journal);
    root = current;
    console.log("Switching to signed candidate", after.payload.version);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error("Updated worker did not take control")), 60000);
        navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(timeout); resolve(); }, {once:true});
        reg.update().catch(reject);
      });
    });
    await until(() => page.evaluate(async ([oldKey, newKey]) => !await caches.has(oldKey) && await caches.has(newKey),
      [oldKey, newKey]), "The old cache was not replaced by the updated cache");
    assert.deepEqual((await page.evaluate(() => caches.keys())).sort(), [newKey, ...keep].sort());
    assert.equal(await page.evaluate(async ([key, url]) => (await (await (await caches.open(key)).match(url)).json()).payload.version,
      [newKey, base + "release.json"]), after.payload.version);
    await context.close();
    context = null;
    await new Promise(resolve => server.close(resolve));
    context = await launch(true);
    console.log("Cold-starting the retained browser profile without network");
    const cold = await context.newPage();
    await context.setOffline(true);
    const response = await cold.goto(base + "scenarios.html");
    assert.ok(response?.ok() && response.fromServiceWorker(), "Cold navigation must come from the service worker");
    await cold.locator("#scn-list [data-open]").first().waitFor();
    assert.equal(await cold.locator("html").getAttribute("lang"), "en");
    await cold.locator(".footer-build").waitFor();
    assert.equal(await cold.locator(".footer-build").textContent(), "Web build " + after.payload.version);
    assert.equal(await cold.locator(".footer-build").evaluate(node=>new Promise(resolve=>{
      let count=0;
      const observer=new MutationObserver(records=>count+=records.length);
      observer.observe(node,{childList:true,subtree:true,characterData:true});
      // Force the common language observer to reapply an unchanged language.
      document.documentElement.setAttribute("lang","en");
      setTimeout(()=>{observer.disconnect();resolve(count)},500);
    })),0,"Stable technical label must not create a language observer feedback loop");
    assert.match(await cold.locator("#scn-count").innerText(), /500/);
    // navigator.onLine can differ across Chromium builds for an offline
    // persistent context. Prove a non-cached request cannot reach the server.
    assert.equal(await cold.evaluate(async () => {
      try { await fetch("signed-upgrade-network-probe.txt", {cache:"no-store"}); return true; }
      catch (_) { return false; }
    }), false, "A fresh request must fail while the cached training route still works");
    const teachers = await cold.goto(base + "teachers.html");
    assert.ok(teachers?.ok() && teachers.fromServiceWorker());
    await cold.locator("#pc-score-0-0").waitFor({state:"attached"});
    assert.equal(await cold.inputValue("#pc-score-0-0"), "2");
    assert.equal(await cold.evaluate(() => localStorage.getItem("pp-classroom-v1")), journal);
    console.log("Signed upgrade passed. Sibling caches, language and journal retained. Scenarios and gradebook opened offline.");
  } finally {
    if (context) await context.close();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, {recursive:true, force:true});
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
