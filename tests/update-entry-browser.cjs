"use strict";
// Two real signed checkouts on the same origin. Do not route/intercept
// requests in Playwright: the old worker must control the browser normally.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const prior = path.resolve(process.argv[2]);
const latest = path.resolve(process.argv[3] || ".");
const old = require(path.join(prior,"release.json")).payload;
const current = require(path.join(latest,"release.json")).payload;
assert.notEqual(old.version, current.version);
const scope = "/first-aid-multitool/";
const mime = {html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",
  svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const helper = new Set(["update/index.html","update/run.js","update/target.json","update/style.css"]);
let released = false, fault = false, failures = 0;
const server = http.createServer((req,res) => {
  const {pathname} = new URL(req.url,"http://localhost");
  if (!pathname.startsWith(scope)) return res.writeHead(404).end();
  let name = pathname.slice(scope.length);
  if (name.endsWith("/") || !name) name += "index.html";
  const data = released ? current : old;
  if (!Object.hasOwn(data.files,name) && !Object.hasOwn(data.images,name) &&
      name !== "release.json" && !(released && helper.has(name))) return res.writeHead(404).end();
  if (fault && name === "teachers.html") { failures++; return res.writeHead(503).end(); }
  res.writeHead(200,{"Content-Type":mime[path.extname(name).slice(1)] || "application/octet-stream",
    "Cache-Control":"no-store"});
  res.end(fs.readFileSync(path.join(released ? latest : prior,name)));
});

(async () => {
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined,args:["--no-sandbox"]});
    const base = "http://127.0.0.1:" + server.address().port + scope;
    const context = await browser.newContext({locale:"ru-RU",isMobile:true,hasTouch:true,viewport:{width:393,height:852}});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    page.on("console", m=>{if (m.type()==="error") console.log("Console:",m.text().slice(0,120));});
    await page.goto(base+"index.html");
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state === "activated",null,{timeout:90000});
    const record = JSON.stringify({version:1,sessions:[{id:"sentinel",title:"Example lesson",students:[]}]});
    await page.evaluate(raw=>{
      localStorage.setItem("pp-classroom-v1",raw);
      localStorage.setItem("pp-splash","0");
      localStorage.setItem("pp-lang","ru");
    },record);
    released = true;
    const stillOld = await page.evaluate(async () => {
      const file = await fetch("index.html?v=after",{cache:"no-store"});
      const bytes = await file.arrayBuffer();
      return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))));
    });
    assert.equal(stillOld,old.files["index.html"]);
    console.log("PASS old controller reproduces stale index.html even with query",old.version);
    fault = true;
    await page.goto(base+"update/");
    await page.locator("#retry").waitFor({state:"visible",timeout:60000});
    assert.ok(failures > 0);
    assert.equal(await page.locator("#local").textContent(),old.version);
    assert.equal(await page.locator("#target").textContent(),current.version);
    assert.equal(await page.evaluate(()=>localStorage.getItem("pp-classroom-v1")),record);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    if(process.env.UPDATE_PROOF) await page.screenshot({path:process.env.UPDATE_PROOF+"/retry.png"});
    console.log("PASS interrupted download, no false success, browser data retained");
    fault = false;
    await page.locator("#retry").tap();
    await page.waitForFunction(()=>!document.querySelector("#progress")?.hidden && document.querySelector("#progress")?.value>0,null,{timeout:60000});
    if(process.env.UPDATE_PROOF) await page.screenshot({path:process.env.UPDATE_PROOF+"/loading.png"});
    await page.waitForURL(base+"index.html",{timeout:90000});
    assert.equal(await page.locator("[data-web-release]").first().textContent(),current.version);
    assert.equal(await page.locator(".key-orange").first().evaluate(e=>getComputedStyle(e).getPropertyValue("--depth").trim()),"2px");
    assert.equal(await page.evaluate(()=>localStorage.getItem("pp-classroom-v1")),record);
    if(process.env.UPDATE_PROOF) await page.screenshot({path:process.env.UPDATE_PROOF+"/updated.png"});
    await context.setOffline(true);
    const response = await page.reload();
    assert.ok(response.ok() && response.fromServiceWorker());
    assert.equal(await page.locator("[data-web-release]").first().textContent(),current.version);
    assert.equal(await page.evaluate(()=>localStorage.getItem("pp-classroom-v1")),record);
    assert.deepEqual(errors,[]);
    console.log("PASS retry, automatic navigation, raised keys, journal and offline reload",current.version);
    const fresh = await browser.newPage({serviceWorkers:"block",locale:"en-US",viewport:{width:320,height:780}});
    await fresh.goto(base+"update/");
    await fresh.waitForURL(base+"index.html?v="+current.version,{timeout:15000});
    assert.equal(await fresh.locator("[data-web-release]").first().textContent(),current.version);
    console.log("PASS new browser without an offline controller");
  } finally {await browser?.close(); server.close();}
})().catch(err=>{console.error(err); process.exitCode=1;});
