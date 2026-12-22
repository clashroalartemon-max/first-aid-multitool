"use strict";

const assert = require("node:assert/strict");
const browsers = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const bibliography = {
  ru: ["Дата выпуска по данным издателя:", "Дата PDF в карточке издателя:", "Дата сверки сведений об источнике:"],
  en: ["Publisher release date:", "PDF date in the publisher’s listing:", "Source details checked on:"],
  zh: ["出版机构标注的发布日期:", "出版机构页面标注的 PDF 日期:", "来源信息核对日期:"]
};
async function assertBibliography(page, lang) {
  const selector="#international-sources [data-source-date]";
  assert.equal(await page.locator(selector).count(), 4, "Only two sources carry row-level evidence");
  for (const [id,date,labelIndex] of [["ERC-2025","2025-10-22",0],["IFRC-FA-2025","2026-03-18",1]]) {
    for (const [kind,value,label] of [["publication",date,bibliography[lang][labelIndex]],["verified","2026-12-20",bibliography[lang][2]]]) {
      const row=page.locator('#source-'+id+' [data-source-date="'+kind+'"]');
      assert.equal(await row.locator("strong").innerText(), label);
      assert.equal(await row.locator("time").innerText(), value);
      assert.equal(await row.locator("time").getAttribute("datetime"), value);
    }
  }
  assert.equal(await page.locator("#source-ILCOR-CoSTR [data-source-date]").count(), 0, "Never apply catalogue checked_on to a source");
  assert.match(await page.locator("#source-IFRC-FA-2025 .knowledge-meta").nth(2).innerText(), /2025/);
}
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
        if (route.page === "international") {
          assert.equal(await page.locator("#international-categories > article.knowledge-card").count(), 4);
          await assertBibliography(page, lang);
        }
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
          const label = name + " " + lang + " " + route.page;
          const russian = new Set(["/data/international-sources.json", "/data/special-conditions.json"]);
          const leaks = [];
          const watch = request => { if (russian.has(new URL(request.url()).pathname)) leaks.push(request.url()); };
          const fixture = { errors: [], url: null, recover: false, hits: [], responses: [], failed: [] };
          const wanted = url => new URL(url).pathname === data;
          const onResponse = response => {
            if (wanted(response.url())) fixture.responses.push([response.request().method(), response.status()]);
          };
          const onFailed = request => {
            if (wanted(request.url())) fixture.failed.push([request.method(), request.failure()?.errorText]);
          };
          const handle = resource => {
            const request = resource.request();
            fixture.url = new URL(request.url());
            fixture.hits.push([fixture.recover ? "retry" : "initial", request.method(), fixture.url.pathname]);
            return fixture.recover ? resource.continue() :
              resource.fulfill({status:503, headers:{"cache-control":"no-store"}, body:"fixture unavailable"});
          };
          let retryState = null;
          page.on("request", watch);
          page.on("response", onResponse);
          page.on("requestfailed", onFailed);
          controlledFailure = fixture;
          await page.route("**" + data, handle);
          try {
            await Promise.all([
              page.waitForResponse(response => wanted(response.url()) && response.status() === 503),
              page.reload()
            ]);
            const notice = page.locator(route.output + " .notice.danger > strong");
            await notice.waitFor();
            assert.equal(await notice.innerText(), lang === "en" ? "Failed to load data." : "无法加载数据。");
            assert.equal(await page.locator(route.cards).count(), 0);
            assert.deepEqual(leaks, [], "Localized failures must not fall back to Russian");
            assert.equal(fixture.url?.pathname, data, "The fixture must exercise the intended local 503");
            controlledFailure = null;
            // Some WebKit builds report exactly the intentionally failed request
            // as a resource diagnostic. Do not ignore other page exceptions.
            const diagnostic = "/" + fixture.url.host + fixture.url.pathname + " due to access control checks.";
            const diagnosticWithScheme = fixture.url.href + " due to access control checks.";
            for (const error of fixture.errors) {
              if (error !== diagnostic && error !== diagnosticWithScheme) unexpected.push(error);
            }
            const beforeRetry = await page.evaluate(() => {
              window.__knowledgeRetrySameDocument = true;
              window.__knowledgeRetryClicks = 0;
              return {url: location.href, lang: document.documentElement.lang, stored: localStorage.getItem("pp-lang")};
            });
            const retry = page.getByRole("button", {name: lang === "en" ? "Retry loading" : "重试加载", exact:true});
            await retry.waitFor({state:"visible", timeout:5000});
            await retry.evaluate(button => button.addEventListener("click", () => { window.__knowledgeRetryClicks++; }));
            fixture.recover = true;
            await Promise.all([
              page.waitForResponse(response => wanted(response.url()) && response.ok()),
              retry.press("Enter")
            ]);
            await page.locator(route.cards).last().waitFor();
            assert.ok(fixture.hits.some(([phase, method, path]) => phase === "retry" && method === "GET" && path === data),
              "Keyboard Retry must issue a new request for the selected catalogue");
            assert.deepEqual(leaks, [], "Localized retry must not fall back to Russian");
            assert.equal(await page.locator(route.cards).count(), route.count);
            assert.equal(await retry.count(), 0, "Retry must disappear after recovery");
            assert.ok(await page.locator(route.cards).first().locator("h2").evaluate(el => el === document.activeElement),
              "Keyboard retry should move focus to recovered content");
            assert.deepEqual(await page.evaluate(() => ({
              url: location.href, lang: document.documentElement.lang, stored: localStorage.getItem("pp-lang"),
              sameDocument: window.__knowledgeRetrySameDocument === true
            })), {...beforeRetry, sameDocument:true}, "Retry must not reload or change the locale");
            if (process.env.KNOWLEDGE_RETRY_DIAGNOSTICS === "1") {
              console.log(label + " Retry: " + JSON.stringify({hits:fixture.hits, responses:fixture.responses, failed:fixture.failed}));
            }
          } catch (error) {
            retryState = await page.evaluate(() => ({
              clicks: window.__knowledgeRetryClicks ?? null,
              ready: document.readyState,
              active: document.activeElement?.tagName ?? null,
              sameDocument: window.__knowledgeRetrySameDocument === true
            })).catch(() => null);
            throw new Error(label + " Retry: " + JSON.stringify({
              hits:fixture.hits, responses:fixture.responses, failed:fixture.failed, leaks, state:retryState
            }), {cause:error});
          } finally {
            controlledFailure = null;
            await page.unroute("**" + data, handle);
            page.off("request", watch);
            page.off("response", onResponse);
            page.off("requestfailed", onFailed);
          }
        }
      }
      assert.deepEqual(unexpected, []);
      await context.close();
    }
    console.log(name + ": both knowledge routes passed Russian, English and Chinese; localized failure and recovery verified.");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
