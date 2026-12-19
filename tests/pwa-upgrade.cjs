"use strict";
// Two local immutable site trees at the same origin. The old tree must have
// a signed release and a different release key. No network service is needed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const os = require("node:os");
const { chromium } = require("playwright");

(async () => {
  const prior = path.resolve(process.argv[2] || "../base");
  const current = path.resolve(__dirname, "..");
  const before = require(path.join(prior, "release.json"));
  const after = require(path.join(current, "release.json"));
  assert.notEqual(before.key, after.key);
  let root = prior;
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (file !== "release.json" && !Object.hasOwn(require(path.join(root,"release.json")).payload.files, file)) {
      res.writeHead(404).end();
      return;
    }
    const type = {html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",
      webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
    res.setHeader("Content-Type",type[file.split(".").pop()] || "application/octet-stream");
    res.setHeader("Cache-Control","no-store");
    res.end(fs.readFileSync(path.join(root,file)));
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"first-aid-web-"));
  const launch = offline => chromium.launchPersistentContext(dir,{headless:true,offline,args:["--no-sandbox"]});
  let context;
  try {
    await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/";
    context = await launch(false);
    const page = await context.newPage();
    await page.goto(base);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout:60000});
    const version = () => page.evaluate(async () => (await (await caches.match("release.json")).json()).payload.version);
    assert.equal(await version(), before.payload.version);
    await page.evaluate(() => localStorage.setItem("pp-lang","en"));
    root = current;
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      await new Promise((resolve,reject) => {
        const timeout = setTimeout(()=>reject(Error("No controller change")),60000);
        navigator.serviceWorker.addEventListener("controllerchange",()=>{clearTimeout(timeout);resolve();},{once:true});
        reg.update().catch(reject);
      });
    });
    // controllerchange may precede the end of asynchronous cache cleanup.
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && await version() !== after.payload.version) {
      await new Promise(resolve => setTimeout(resolve,100));
    }
    assert.equal(await version(), after.payload.version);
    assert.equal(await page.evaluate(async () => (await caches.keys()).filter(k=>k.startsWith("pp-v")).length), 1);
    await context.close();
    context = null;
    server.close();
    context = await launch(true);
    const cold = await context.newPage();
    await cold.goto(base + "international.html");
    await cold.locator("#international-sources article").first().waitFor();
    assert.equal(await cold.locator("html").getAttribute("lang"),"en");
    assert.equal(await cold.locator("#international-sources article").count(),9);
    assert.equal(await cold.evaluate(()=>navigator.onLine),false);
    console.log("Upgrade and cold offline restart passed",before.payload.version,after.payload.version);
  } finally {
    if (context) await context.close();
    if (server.listening) server.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
