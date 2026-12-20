"use strict";

const assert = require("node:assert/strict");
const browsers = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const routes = [
  {page:"international", file:"international-sources", cards:"#international-sources > article.knowledge-card[id^='source-']",
    output:"#international-sources", count:9, titles:{en:"International sources",zh:"国际资料来源"}},
  {page:"special-conditions", file:"special-conditions", cards:"#special-tracks > article.knowledge-card[id^='track-']",
    output:"#special-tracks", count:5, titles:{en:"First aid in special conditions",zh:"特殊环境下的急救"}}
];

(async () => {
  const name = process.env.KNOWLEDGE_BROWSER || "chromium";
  assert.ok(["chromium","firefox","webkit","msedge"].includes(name));
  const engine = name === "msedge" ? "chromium" : name;
  const browser = await browsers[engine].launch({headless:true,
    ...(name === "msedge" ? {channel:"msedge"} : {}),
    ...(engine === "chromium" ? {args:["--no-sandbox"]} : {})
  });
  try {
    for (const [lang, width] of [["ru",1365],["en",390],["zh",320]]) {
      const context = await browser.newContext({serviceWorkers:"block", viewport:{width,height:900}});
      await context.addInitScript(lang => localStorage.setItem("pp-lang", lang), lang);
      const page = await context.newPage();
      const unexpected = [];
      let controlledFailure = null;
      page.on("pageerror", error => {
        if (name === "webkit" && controlledFailure) controlledFailure.errors.push(error.message);
        else unexpected.push(error.message);
      });
      for (const route of routes) {
        const url = base + "/" + route.page + ".html";
        const data = "/" + (lang === "ru" ? "" : lang + "/") + "data/" + route.file + ".json";
        const request = page.waitForResponse(response => new URL(response.url()).pathname === data);
        const load = await page.goto(url);
        assert.ok(load?.ok());
        assert.ok((await request).ok(), lang + " should retrieve its own catalogue");
        await page.locator(route.cards).last().waitFor();
        assert.equal(await page.locator(route.cards).count(), route.count);
        if (route.page === "international") assert.equal(await page.locator("#international-categories > article.knowledge-card").count(), 4);
        await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
        await page.keyboard.press("Tab");
        assert.ok(await page.locator(".skip-link").evaluate(el => el === document.activeElement),
          name + ": skip link must be the first Tab stop");
        await page.keyboard.press("Enter");
        await page.waitForURL(url + "#main");
        await page.keyboard.press("Tab");
        assert.ok(await page.locator("main").evaluate(el => el.contains(document.activeElement)),
          name + ": skip link must advance keyboard navigation into main");
        if (lang !== "ru") {
          await page.waitForFunction(title => document.title.includes(title), route.titles[lang]);
          const russian = "/data/" + route.file + ".json";
          const leaks = [];
          const watch = request => { if (new URL(request.url()).pathname === russian) leaks.push(request.url()); };
          page.on("request", watch);
          const fixture = { errors: [], url: null };
          const handle = resource => {
            fixture.url = new URL(resource.request().url());
            return resource.fulfill({status:503, body:"fixture unavailable"});
          };
          controlledFailure = fixture;
          await page.route("**" + data, handle);
          await page.reload();
          const notice = page.locator(route.output + " .notice.danger > strong");
          await notice.waitFor();
          assert.equal(await notice.innerText(), lang === "en" ? "Failed to load data." : "无法加载数据。");
          assert.equal(await page.locator(route.cards).count(), 0);
          assert.deepEqual(leaks, [], "Localized failures must not fall back to Russian");
          await page.unroute("**" + data, handle);
          page.off("request", watch);
          controlledFailure = null;
          assert.equal(fixture.url?.pathname, data, "The fixture must exercise the intended local 503");
          // Some WebKit builds report exactly the intentionally failed request
          // as a resource diagnostic. Do not ignore other page exceptions.
          const diagnostic = "/" + fixture.url.host + fixture.url.pathname + " due to access control checks.";
          const diagnosticWithScheme = fixture.url.href + " due to access control checks.";
          for (const error of fixture.errors) {
            if (error !== diagnostic && error !== diagnosticWithScheme) unexpected.push(error);
          }
          await page.reload();
          await page.locator(route.cards).last().waitFor();
          assert.equal(await page.locator(route.cards).count(), route.count);
        }
      }
      assert.deepEqual(unexpected, []);
      await context.close();
    }
    console.log(name + ": both knowledge routes passed Russian, English and Chinese; localized failure and recovery verified.");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
