"use strict";
// Serve only signed resources. Measure a cold, compressed mobile navigation
// separately from the axe audit and the worker's first offline installation.
const {chromium} = require("playwright");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {gzipSync} = require("node:zlib");
const root = path.resolve(__dirname, "..");
const {payload} = require(path.join(root, "release.json"));
const types = {html:"text/html; charset=utf-8", js:"text/javascript", css:"text/css",
  json:"application/json", svg:"image/svg+xml", webmanifest:"application/manifest+json",
  woff2:"font/woff2", png:"image/png", webp:"image/webp"};
const server = http.createServer((req, res) => {
  const name = new URL(req.url, "http://localhost").pathname.slice(1);
  if (name !== "release.json" && !Object.hasOwn(payload.files, name) && !Object.hasOwn(payload.images, name))
    return res.writeHead(404).end();
  const ext = name.split(".").pop();
  const bytes = fs.readFileSync(path.join(root, name));
  const gzip = !["woff2","png","webp"].includes(ext);
  res.writeHead(200, {"Content-Type":types[ext] || "application/octet-stream",
    ...(gzip ? {"Content-Encoding":"gzip"} : {})});
  res.end(gzip ? gzipSync(bytes) : bytes);
});

async function measure(browser, route, target) {
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true,
    hasTouch:true, locale:"ru-RU", serviceWorkers:"block"});
  try {
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.setCacheDisabled", {cacheDisabled:true});
    await session.send("Network.emulateNetworkConditions", {offline:false, latency:150,
      downloadThroughput:200000, uploadThroughput:93750, connectionType:"cellular3g"});
    await session.send("Emulation.setCPUThrottlingRate", {rate:4});
    await page.addInitScript(selector => {
      const result = window.sample = {cls:0, paints:[]};
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) result.cls += e.value;
      }).observe({type:"layout-shift", buffered:true});
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          result.lcp = e.startTime;
          result.paints.push([e.startTime,e.element?.tagName,e.element?.className]);
        }
      }).observe({type:"largest-contentful-paint", buffered:true});
      requestAnimationFrame(function check() {
        if (document.querySelector(selector)?.getBoundingClientRect().height) result.appeared = Math.round(performance.now());
        else requestAnimationFrame(check);
      });
    }, target);
    await page.goto("http://127.0.0.1:" + server.address().port + "/" + route + ".html");
    await page.waitForFunction(() => window.sample.appeared && window.sample.lcp);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(600);
    const result = await page.evaluate(() => ({...window.sample, resources:performance.getEntriesByType("resource")
      .map(e => [new URL(e.name).pathname, Math.round(e.startTime), Math.round(e.responseEnd), e.encodedBodySize])}));
    console.log(JSON.stringify({version:payload.version,browser:browser.version(),route,...result}));
    return result.lcp;
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch();
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const routes = [["scenarios","#scn-list [data-open]"],["index","h1"],["reference","#reference-catalog a"]];
    const values = {};
    for (let round=0; round<3; round++) {
      for (const [route, target] of routes) {
        (values[route] ||= []).push(await measure(browser,route,target));
      }
      routes.push(routes.shift());
    }
    for (const [route, samples] of Object.entries(values))
      console.error(route, "median LCP (ms)", samples.sort((a,b) => a-b)[1]);
  } finally { server.close(); await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
