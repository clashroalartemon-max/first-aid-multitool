"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const expectOldReload = process.env.QA_EXPECT_OLD_AUTOMATIC_RELOAD === "1";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const context = await browser.newContext({ locale:"en-US", acceptDownloads:true, serviceWorkers:"block" });
    try {
      const origin = new URL(base).origin;
      await context.route(/^https?:\/\//, route =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await context.addInitScript(() => {
        const original = Storage.prototype.setItem;
        original.call(localStorage, "pp-lang", "en");
        Storage.prototype.setItem = function (key) {
          if (this === localStorage && key === "pp-classroom-v1") throw new DOMException("Test write denial", "QuotaExceededError");
          return original.apply(this, arguments);
        };
      });
      const page = await context.newPage(), errors=[];
      page.setDefaultTimeout(7500);
      page.on("pageerror", error=>errors.push(error.message));
      await page.goto(base + "/teachers.html", {waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.PP_CLASSROOM_APP && document.documentElement.lang==="en");
      await page.check("#pc-consent");
      // Native input actions complete before protected journal transactions do.
      // Wait for accepted state AND the corresponding rendered workspace.
      await page.waitForFunction(() => {
        const app=window.PP_CLASSROOM_APP,root=document.getElementById("pp-classroom");
        return app.isEnabled() && app.isTemporary() && root.dataset.journalPending==="false" &&
          !document.getElementById("pc-workspace").hidden && !document.querySelector("#pc-session-form button").disabled;
      });
      await page.fill("#pc-group","QA");
      await page.fill("#pc-title","Synthetic offline class");
      await page.click("#pc-session-form button");
      await page.waitForFunction(() => {
        const app=window.PP_CLASSROOM_APP,session=app.getActive();
        return document.getElementById("pp-classroom").dataset.journalPending==="false" &&
          app.getState().sessions.length===1 && session?.group==="QA" && session.title==="Synthetic offline class" &&
          document.getElementById("pc-session").value===session.id;
      });
      await page.fill("#pc-student-code","QA-RELOAD-01");
      await page.click("#pc-student-form button");
      await page.waitForFunction(() => {
        const app=window.PP_CLASSROOM_APP,session=app.getActive();
        const score=document.getElementById("pc-score-0-0");
        return document.getElementById("pp-classroom").dataset.journalPending==="false" &&
          session?.students.length===1 && session.students[0].code==="QA-RELOAD-01" &&
          !!score && !score.disabled && score.getClientRects().length>0;
      });
      await page.selectOption("#pc-score-0-0","2");
      await page.waitForFunction(() => {
        const app=window.PP_CLASSROOM_APP,session=app.getActive(),score=document.getElementById("pc-score-0-0");
        return document.getElementById("pp-classroom").dataset.journalPending==="false" &&
          session?.students[0]?.scores[0]===2 && score?.value==="2";
      });
      const records = () => page.evaluate(() => {
        const app=window.PP_CLASSROOM_APP;
        return {temporary:app.isTemporary(), score:app.getState().sessions[0]?.students[0]?.scores[0]??null,
          length:app.getState().sessions.length, flag:sessionStorage.getItem("pp-reload-key")};
      });
      const initial={temporary:true,score:2,length:1,flag:null};
      assert.deepEqual(await records(),initial);
      await page.locator("#pc-export-json").focus();
      const changed = expectOldReload ? page.waitForEvent("framenavigated",{predicate:frame=>frame===page.mainFrame()}) : null;
      await page.evaluate(() => {
        // Emulate an ordinary resource-error notification and the controller callback.
        // No real asset bytes, signature or Service Worker cache are modified.
        const resource = document.createElement("script");
        resource.integrity = document.querySelector("script[integrity]").integrity;
        document.head.appendChild(resource);
        resource.dispatchEvent(new Event("error"));
        resource.remove();
        navigator.serviceWorker.dispatchEvent(new Event("controllerchange"));
      });
      if (expectOldReload) {
        await changed;
        await page.waitForFunction(()=>window.PP_CLASSROOM_APP);
        assert.equal((await records()).length,0,"comparison must observe loss of the temporary score");
        assert.ok((await records()).flag);
        console.log("Earlier fixture: automatic reload lost the synthetic temporary score.");
      } else {
        const alert=page.locator("#trust-alert");
        assert.match(await alert.innerText(),/JSON backup/);
        assert.match(await alert.innerText(),/keep this tab open/);
        assert.match(await alert.innerText(),/Do not enter keys/);
        assert.equal(await page.evaluate(()=>window.PP_TRUST.sensitive),false);
        assert.deepEqual(await records(),initial);
        const [file]=await Promise.all([page.waitForEvent("download"),page.click("#pc-export-json")]);
        assert.equal(file.suggestedFilename(),"zhurnal-praktiki-backup.json");
        const stream=await file.createReadStream(), chunks=[];
        for await(const chunk of stream)chunks.push(chunk);
        const exported=JSON.parse(Buffer.concat(chunks).toString("utf8"));
        assert.equal(exported.sessions[0].students[0].scores[0],2);
        assert.deepEqual(await records(),initial);
        console.log("Temporary score and JSON retained after the simulated cache-recovery callback; trust stays blocked.");
      }
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
