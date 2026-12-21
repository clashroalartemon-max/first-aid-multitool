"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const slug = "/glossary.html#g-obzornyy-osmotr";
const title = "Обзорный осмотр";
const testOffline = process.env.GLOSSARY_ANCHOR_OFFLINE !== "0";

const staticRoot = path.resolve(process.env.GLOSSARY_STATIC_ROOT || path.join(__dirname, ".."));
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8", ".cjs": "text/plain; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff"
};

async function disposableOrigin() {
  const manifest = JSON.parse(await readFile(path.join(staticRoot, "release.json"), "utf8"));
  const fileNames = new Set(["release.json", "tests/glossary-anchor-browser.cjs",
    ...Object.keys(manifest.payload.files), ...Object.keys(manifest.payload.images || {})]);
  const sockets = new Set();
  const server = http.createServer(async (req, res) => {
    try {
      const file = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname.slice(1)) || "index.html";
      const full = path.resolve(staticRoot, file);
      if (req.method !== "GET" || !fileNames.has(file) || !full.startsWith(staticRoot + path.sep)) {
        res.writeHead(404).end();
        return;
      }
      const body = await readFile(full);
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Content-Length": body.length,
        "Cache-Control": "no-store"
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.on("connection", socket => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  let stopped;
  return {
    url: "http://127.0.0.1:" + server.address().port,
    stop() {
      if (!stopped) stopped = new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
        // End existing keep-alive connections as well as preventing new ones.
        for (const socket of sockets) socket.destroy();
      });
      return stopped;
    }
  };
}

const cases = [
  ["mobile normal", 390, "no-preference", "search"],
  ["mobile normal", 390, "no-preference", "bookmark"],
  ["mobile reduced", 390, "reduce", "search"],
  ["mobile reduced", 390, "reduce", "bookmark"],
  ["desktop normal", 1365, "no-preference", "search"],
  ["desktop reduced", 1365, "reduce", "search"]
];

async function run(browser, [label, width, reducedMotion, route], offline) {
  const context = await browser.newContext({
    serviceWorkers: offline ? "allow" : "block",
    viewport: { width, height: 844 },
    reducedMotion
  });
  const errors = [];
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  let origin;
  let navigatorOnline;
  try {
    if (offline) {
      origin = await disposableOrigin();
      assert.ok((await page.goto(origin.url + "/index.html"))?.ok(), "precache entry must load online");
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
      // This repository-local path is intentionally outside the PWA cache.
      const probeAvailable = await page.evaluate(async () => {
        const response = await fetch("tests/glossary-anchor-browser.cjs?offline-proof=online", { cache: "no-store" });
        await response.body?.cancel();
        return response.ok;
      });
      assert.ok(probeAvailable, "the uncached same-origin network probe must be reachable online");
      await origin.stop();
    }
    const response = await page.goto((origin?.url || base) + (route === "search" ? "/search.html" : slug));
    assert.ok(response?.ok(), "entry document must load");
    if (offline) {
      assert.ok(response.fromServiceWorker(), "entry document must load from the service worker");
      // navigator.onLine describes the connection, not reachability of this origin.
      navigatorOnline = await page.evaluate(() => navigator.onLine);
      const probeBlocked = await page.evaluate(async () => {
        try {
          await fetch("tests/glossary-anchor-browser.cjs?offline-proof=offline", { cache: "no-store" });
        } catch (error) {
          return error instanceof TypeError;
        }
        return false;
      });
      assert.ok(probeBlocked, "the uncached same-origin request must fail at the network layer");
    }
    if (route === "search") {
      for (const id of ["npa", "method", "alg", "faq", "pages"]) {
        await page.locator("#f-" + id).uncheck();
      }
      await page.locator("#site-q").fill("первичный осмотр");
      const link = page.getByRole("link", { name: title, exact: true })
        .and(page.locator('#site-results a[href="glossary.html#g-obzornyy-osmotr"]'));
      const navigation = [page.waitForURL("**" + slug)];
      if (offline) {
        navigation.push(page.waitForResponse(r =>
          r.request().isNavigationRequest() && new URL(r.url()).pathname.endsWith("/glossary.html")
        ).then(r => assert.ok(r.ok() && r.fromServiceWorker(), "the linked offline document must also come from the service worker")));
      }
      await Promise.all([...navigation, link.press("Enter")]);
    }
    assert.equal(new URL(page.url()).hash, "#g-obzornyy-osmotr");
    const heading = page.locator("#g-obzornyy-osmotr").getByRole("heading", { name: title, exact: true });
    await heading.waitFor({ state: "attached" });
    // Do not call click(), focus(), or scrollIntoViewIfNeeded() on the target.
    // The test requires the browser's real navigation to position it.
    try {
      await page.waitForFunction(expected => {
        const h = document.querySelector("#g-obzornyy-osmotr h3");
        if (!h || h.innerText.trim() !== expected) return false;
        const range = document.createRange();
        range.selectNodeContents(h);
        const box = range.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0 || box.top < 0 || box.bottom > innerHeight) return false;
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return Boolean(hit && h.contains(hit));
      }, title, { timeout: 3500 });
    } catch (error) {
      const geometry = await heading.evaluate(h => {
        const rect = h.getBoundingClientRect();
        return { scrollY, top: Math.round(rect.top), bottom: Math.round(rect.bottom), height: innerHeight };
      });
      throw new Error("target loaded but was not positioned visibly: " + JSON.stringify(geometry), { cause: error });
    }
    assert.deepEqual(errors, [], "no page error on the journey");
    console.log("PASS " + label + " " + route + " " + (offline
      ? "offline (origin stopped and uncached network request rejected; navigator.onLine=" + navigatorOnline + ")"
      : "online"));
  } finally {
    try {
      await origin?.stop();
    } finally {
      await context.close();
    }
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const failures = [];
  try {
    for (const offline of (testOffline ? [false, true] : [false])) {
      // Keep service-worker installations bounded; each case uses its own profile.
      for (let i = 0; i < cases.length; i += 2) {
        const batch = cases.slice(i, i + 2);
        const outcomes = await Promise.allSettled(batch.map(item => run(browser, item, offline)));
        outcomes.forEach((result, index) => {
          if (result.status !== "rejected") return;
          const item = batch[index];
          const failure = item[0] + " " + item[3] + " " + (offline ? "offline" : "online") +
            ": " + result.reason.message;
          failures.push(failure);
          console.error("FAIL " + failure);
        });
      }
    }
    assert.equal(failures.length, 0, failures.join("\n"));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
