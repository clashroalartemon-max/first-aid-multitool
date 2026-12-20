"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const { chromium } = require("playwright");

const delayedTopic = "/tests/topic-06.json";

async function quizNavigationCancel(browser, base) {
  const prior = new URL(base);
  assert.ok(prior.protocol === "http:" && prior.hostname === "127.0.0.1" &&
    prior.port && prior.pathname === "/" && !prior.username && !prior.password && !prior.search && !prior.hash,
    "The cancellation fixture requires a dedicated local HTTP origin.");
  // Forward real, signed candidate bytes. Pause one response after its first
  // chunk so the language reload occurs during an integrity-checked body read.
  let disconnected = false;
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, prior);
    if (request.method !== "GET" || url.origin !== prior.origin) {
      response.writeHead(404).end();
      return;
    }
    const upstream = http.get(url, source => {
      source.on("error", () => response.destroy());
      response.writeHead(source.statusCode, source.headers);
      if (request.url !== delayedTopic || source.statusCode !== 200) {
        source.pipe(response);
        return;
      }
      const chunks = [];
      source.on("data", chunk => chunks.push(chunk));
      source.on("end", () => {
        if (response.destroyed) return;
        const body = Buffer.concat(chunks);
        response.write(body.subarray(0, 1024));
        const timer = setTimeout(() => response.end(body.subarray(1024)), 12000);
        response.once("close", () => {
          disconnected = !response.writableFinished;
          clearTimeout(timer);
        });
      });
    });
    response.once("close", () => upstream.destroy());
    upstream.on("error", () => response.destroy());
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    const context = await browser.newContext({ serviceWorkers: "block" });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const uncaught = [];
      const consoleErrors = [];
      page.on("pageerror", error => uncaught.push(error.message));
      page.on("console", message => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      await cdp.send("Network.enable");
      let requestId, saw200 = false, sawPartial = false, canceled;
      cdp.on("Network.responseReceived", event => {
        if (event.response.url !== origin + delayedTopic) return;
        requestId = event.requestId;
        saw200 = event.response.status === 200;
      });
      cdp.on("Network.dataReceived", event => {
        if (event.requestId === requestId && event.dataLength > 0) sawPartial = true;
      });
      cdp.on("Network.loadingFailed", event => {
        if (event.requestId === requestId) canceled = event;
      });

      await page.goto(origin + "/tests.html", { waitUntil: "domcontentloaded" });
      const deadline = Date.now() + 10000;
      while (!sawPartial && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
      assert.ok(saw200 && sawPartial, "must have received a partial quiz HTTP 200 response before reloading");
      assert.equal(await page.locator("#test-list [data-test]").count(), 0, "first quiz bank is still pending");
      await page.locator("[data-lang-select]").first().selectOption("en");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      const sets = page.locator("#test-list [data-test]");
      await sets.first().waitFor({ timeout: 15000 });
      assert.equal(await sets.count(), 21, "all quiz sets must load after a language reload");
      // Chromium can discard the old CDP session before Network.loadingFailed.
      // Verify the exact, still-incomplete HTTP response was closed at the server.
      for (let i = 0; i < 100 && !disconnected; i++) await new Promise(resolve => setTimeout(resolve, 20));
      assert.ok(disconnected, "obsolete response must close before the final bytes are sent");
      if (canceled) {
        assert.ok(canceled.canceled);
        assert.equal(canceled.errorText, "net::ERR_ABORTED");
      }
      assert.deepEqual(uncaught, []);
      // Only this fixture deliberately cancels a download, proven above by
      // its request ID. Normal smoke still rejects every console error.
      const knownMessage = "Fetch API cannot load " + origin + delayedTopic + ".";
      assert.deepEqual(consoleErrors.filter(text => text.trim() !== knownMessage), []);
      console.log("Quiz reload passed: partially read HTTP 200 canceled, 21 English sets loaded.");
    } finally {
      await context.close();
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = quizNavigationCancel;

if (require.main === module) {
  (async () => {
    const browser = await chromium.launch({
      args: ["--no-sandbox"],
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined
    });
    try {
      await quizNavigationCancel(browser, process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173");
    } finally {
      await browser.close();
    }
  })().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
