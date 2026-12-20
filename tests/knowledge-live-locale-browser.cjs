"use strict";
const assert = require("node:assert/strict");
const { chromium, firefox, webkit } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const routes = [
  ["international", "international-sources", "#international-sources", "International sources", "国际资料来源", "Международные источники", 9],
  ["special-conditions", "special-conditions", "#special-tracks", "First aid in special conditions", "特殊环境下的急救", "Первая помощь в особых условиях", 5]
];
// A small valid, synthetic progress snapshot using the application's persisted schema.
const retained = {
  "pp-theme": "dark",
  "pp-style": "graphite",
  "pp-progress-consent": "1",
  "pp-progress-v1": JSON.stringify({
    xp:26, history:[{t:1700000000000,type:"test",title:"QA synthetic attempt",xp:26}],
    ach:{}, tests:{"topic-01.json":80}, reviews:{},
    scn:{done:0,perfect:0,chains:0,completed:{}}
  })
};
const name = process.env.KNOWLEDGE_BROWSER || "chromium";
const browserType = {chromium, firefox, webkit, msedge:chromium}[name];

(async () => {
  assert.ok(browserType);
  const browser = await browserType.launch({
    ...(name === "msedge" ? {channel:"msedge"} : {}),
    ...(process.env.CHROMIUM_PATH && name === "chromium" ? {executablePath:process.env.CHROMIUM_PATH} : {})
  });
  try {
    for (const [file, catalogue, target, en, zh, ru, count] of routes) {
      const context = await browser.newContext({serviceWorkers:"block", viewport:{width:390,height:900}});
      await context.addInitScript(saved => {
        if (window !== window.top || sessionStorage.getItem("qa-catalog-state-seeded")) return;
        for (const [key,value] of Object.entries(saved)) localStorage.setItem(key,value);
        sessionStorage.setItem("qa-catalog-state-seeded","1");
      }, retained);
      const page = await context.newPage();
      const pageErrors = [];
      const allocations = new Map();
      let navigations = 0;
      const expectedWebKitDiagnostics = new Set();
      page.on("pageerror", error => {
        if (name === "webkit" && expectedWebKitDiagnostics.delete(error.message)) return;
        pageErrors.push(error.message);
      });
      const failCatalogue = async (route, body) => {
        if (name === "webkit") {
          const url = new URL(route.request().url());
          expectedWebKitDiagnostics.add("/" + url.host + url.pathname + " due to access control checks.");
        }
        await route.fulfill({status:503,body});
      };
      page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
      await page.goto(base + "/" + file + ".html");
      const select = page.locator("[data-lang-select]");
      const cards = page.locator(target + " article.knowledge-card");
      await cards.last().waitFor();
      const cardId = await cards.first().getAttribute("id");
      const start = await cards.first().innerText();
      const assertRetained = async label => {
        const observed=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),
          Object.keys(retained));
        assert.deepEqual(observed,retained,file+" "+label+": unrelated browser data must stay byte-for-byte unchanged");
        const preferences=await page.evaluate(()=>({
          theme:document.documentElement.dataset.theme, style:document.documentElement.dataset.style,
          enabled:window.PP_PROGRESS.get().enabled, xp:window.PP_PROGRESS.get().xp,
          score:window.PP_PROGRESS.get().tests["topic-01.json"]
        }));
        assert.deepEqual(preferences,{theme:"dark",style:"graphite",enabled:true,xp:26,score:80},
          file+" "+label+": appearance and consented progress must remain applied");
      };
      await assertRetained("initial load");

      const assertLanguage = async (lang, title, tab, mobile) => {
        await page.waitForFunction(([expected, expectedTitle]) =>
          document.documentElement.lang === expected && document.title === expectedTitle, [lang, title]);
        assert.equal(await page.locator("h1").textContent(), title);
        assert.equal(await page.locator(".knowledge-tabs").getAttribute("aria-label"), tab);
        assert.equal(await page.locator(".tabbar a").first().innerText(), mobile);
        assert.equal(await cards.count(), count);
        assert.equal(await cards.first().getAttribute("id"), cardId);
        assert.equal(navigations, 1, "locale changes cannot navigate the document");
        assert.ok(await page.evaluate(lang => localStorage.getItem("pp-lang") === lang, lang));
        await assertRetained("committed language "+lang);
      };

      // A stalled EN request may not erase the existing RU catalogue.
      for (const lang of ["en", "zh"]) {
        await page.route("**/" + lang + "/data/" + catalogue + ".json", route =>
          new Promise(resolve => allocations.set(lang, {route,resolve})));
      }
      await select.selectOption("en");
      await waitFor(() => allocations.has("en"));
      assert.equal(await page.locator("html").getAttribute("lang"), "ru");
      assert.equal(await cards.first().innerText(), start);
      await assertRetained("stalled English request");
      await select.selectOption("ru");
      let stale = allocations.get("en");
      await failCatalogue(stale.route, "delayed EN fixture");
      stale.resolve();
      allocations.delete("en");
      await page.unroute("**/en/data/" + catalogue + ".json");
      await assertRetained("discarded English failure");

      // Current EN succeeds, then delayed ZH loses to the explicit RU selection.
      await select.selectOption("en");
      await assertLanguage("en",en,"Knowledge base sections","Home");
      assert.notEqual(await cards.first().innerText(), start);
      await page.locator("#site-trust summary").click();
      const verify = page.getByRole("button",{name:"Verify this page",exact:true});
      await verify.click();
      await page.getByRole("status").filter({hasText:"Signature valid. Matching files"}).waitFor();
      await select.selectOption("zh");
      await waitFor(() => allocations.has("zh"));
      await select.selectOption("ru");
      await assertLanguage("ru",ru,"Разделы базы знаний","Главная");
      assert.equal(await cards.first().innerText(), start);
      stale = allocations.get("zh");
      const staleResponse = page.waitForResponse(response =>
        new URL(response.url()).pathname === "/zh/data/" + catalogue + ".json");
      await failCatalogue(stale.route, "delayed ZH fixture");
      await staleResponse;
      stale.resolve();
      allocations.delete("zh");
      await page.unroute("**/zh/data/" + catalogue + ".json");
      assert.equal(await page.locator("#knowledge-language-status").textContent(), "");
      assert.match(await page.locator("#trust-controls [role=status]").textContent(), /Подпись верна/);
      await assertRetained("discarded Chinese failure");

      // Latest request failure preserves the previous committed page.
      await page.route("**/zh/data/" + catalogue + ".json", route => failCatalogue(route, "current ZH fixture"));
      await select.selectOption("zh");
      await page.getByRole("status").filter({hasText:"Язык страницы не изменился"}).waitFor();
      await assertLanguage("ru",ru,"Разделы базы знаний","Главная");
      assert.equal(await select.inputValue(),"ru");
      await page.unroute("**/zh/data/" + catalogue + ".json");

      await select.selectOption("zh");
      await assertLanguage("zh",zh,"知识库分区","首页");
      assert.notEqual(await cards.first().innerText(), start);
      assert.match(await page.locator("#trust-controls [role=status]").textContent(), /签名有效/);
      assert.equal(await page.locator(".footer-extra a").first().textContent(),"使用说明");
      await page.locator("[data-style-btn]").click();
      await page.getByRole("dialog",{name:"外观"}).waitFor();
      await page.getByRole("button",{name:"完成",exact:true}).click();
      await page.keyboard.press("Control+k");
      await page.getByRole("dialog",{name:"快速导航"}).waitFor();
      await page.locator("#cmdk-input").fill("国际资料");
      await page.getByRole("option").filter({hasText:"国际资料来源"}).first().waitFor();
      await page.keyboard.press("Escape");

      await select.selectOption("ru");
      await assertLanguage("ru",ru,"Разделы базы знаний","Главная");
      await page.keyboard.press("Control+k");
      await page.getByRole("dialog",{name:"Быстрый переход"}).waitFor();
      await page.locator("#cmdk-input").fill("Международные");
      await page.getByRole("option").filter({hasText:"Международные источники"}).first().waitFor();
      assert.equal(await cards.first().innerText(), start);
      assert.deepEqual(pageErrors, []);
      await assertRetained("end of catalog flow");
      await context.close();
    }
    const fallback = await browser.newPage({serviceWorkers:"block"});
    await fallback.goto(base + "/index.html");
    const reload = fallback.waitForEvent("framenavigated", {predicate:frame => frame === fallback.mainFrame()});
    await fallback.locator("[data-lang-select]").selectOption("en");
    await reload;
    await fallback.waitForFunction(() => document.documentElement.lang === "en");
    await fallback.close();
    console.log(name + ": both catalogues switched RU→EN→RU→ZH→RU without navigation; consented progress and appearance retained; failure, trust status, mobile navigation, settings, search and default reload passed");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });

async function waitFor(predicate) {
  for (let i=0; i<120; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve,25));
  }
  throw new Error("Missing delayed catalogue request");
}
