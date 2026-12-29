"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const mode = process.env.JOURNAL_READ_DENIAL_MODE || "acceptance";
const source = process.env.JOURNAL_READ_DENIAL_SOURCE || "journal";
const lang = process.env.JOURNAL_READ_DENIAL_LANG || "ru";
const warnings = {ru:/чтени|прочит|доступ/i,en:/did not allow.+read/i,zh:/未允许读取/};
const journal = "pp-classroom-v1", pult = "pp-live-classroom-v1", consent = "pp-classroom-consent";
const originalId = "lesson-read-denial", sentinel = "SYNTH original chronology";
const original = {version:1,sessions:[{id:originalId,date:"2026-12-20",group:"SYNTH",title:"Original durable synthetic journal",createdAt:1,
  students:[{code:"S-01",scores:[2,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]};
async function storage(page) {
  return page.evaluate(([j,p,c])=>{
    const raw=window.__syntheticReadDenial?.get || ((k)=>localStorage.getItem(k));
    return {journal:raw(j),pult:raw(p),consent:raw(c),denials:window.__syntheticReadDenial?.denials || 0,
      attempts:window.__syntheticReadDenial?.attempts || []};
  },[journal,pult,consent]);
}
(async()=>{
  assert.ok(["diagnostic","acceptance","corrupt"].includes(mode));
  assert.ok(["journal","consent"].includes(source));
  assert.ok(warnings[lang]);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
  try {
    const context=await browser.newContext({acceptDownloads:true,serviceWorkers:"block",locale:"ru-RU"});
    await context.addInitScript(lang=>localStorage.setItem("pp-lang",lang),lang);
    try {
      const page=await context.newPage(); page.setDefaultTimeout(15000);
      await page.goto(base+"/teachers.html");
      await page.locator("#pc-consent").check();
      await page.waitForFunction(()=>window.PP_CLASSROOM_APP?.isEnabled() &&
        document.querySelector("#pp-classroom")?.dataset.journalPending==="false" &&
        localStorage.getItem("pp-classroom-consent")==="1");
      await page.locator("#pc-jump").selectOption("pc-files");
      const [chooser]=await Promise.all([page.waitForEvent("filechooser"),page.locator("#pc-import-json").click()]);
      const accept=page.waitForEvent("dialog").then(async dialog=>{
        assert.equal(dialog.type(),"confirm"); await dialog.accept();
      });
      await Promise.all([accept,chooser.setFiles({ name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(original)) })]);
      await page.waitForFunction(id=>document.querySelector("#pc-session").value===id &&
        window.PP_CLASSROOM_APP?.getActive()?.id===id &&
        document.querySelector("#pp-classroom").dataset.journalPending==="false" &&
        JSON.parse(localStorage.getItem("pp-classroom-v1"))?.sessions.some(s=>s.id===id),originalId);
      await page.locator("#pc-jump").selectOption("pc-live-control");
      await page.locator("#pc-live-create").click();
      const eventForm=page.locator("#pc-live-run .pcl-event-form");
      await eventForm.locator('input[name="event"]').fill(sentinel);
      await eventForm.locator('button[type="submit"]').click();
      await page.locator("#pc-live-run .pcl-event-list").getByText(sentinel,{exact:true}).waitFor();
      const before=await storage(page);
      assert.equal(before.consent,"1");
      const normalized=JSON.parse(before.journal);assert.match(normalized._ppMutationRevision,/^tx-[a-f0-9]{32}$/);delete normalized._ppMutationRevision;assert.deepEqual(normalized,original);
      assert.ok(JSON.parse(before.pult).runs[0].events.some(e=>e.text===sentinel));

      if (mode==="corrupt") {
        const originalCorrupt="SYNTH malformed original }";
        await page.evaluate(([k,raw])=>localStorage.setItem(k,raw),[journal,originalCorrupt]);
        await page.reload();
        await page.waitForFunction(()=>window.PP_CLASSROOM_APP && window.PP_CLASSROOM_LIVE);
        assert.equal(await page.locator("#pc-workspace").isVisible(),false);
        const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#pc-recover").click()]);
        assert.equal(await fs.readFile(await download.path(),"utf8"),originalCorrupt);
        const corrupt=await storage(page);
        assert.equal(corrupt.journal,originalCorrupt);
        assert.equal(corrupt.pult,before.pult);
        console.log(JSON.stringify({mode,rawRecoveryByteIdentical:true,pultPreserved:true}));
        return;
      }
      await context.addInitScript(({journal,pult,denyKey})=>{
        const marker="synthetic-journal-read-denial-used";
        if (sessionStorage.getItem(marker)) return;
        sessionStorage.setItem(marker,"1");
        const nativeGet=Storage.prototype.getItem, nativeSet=Storage.prototype.setItem, nativeRemove=Storage.prototype.removeItem;
        const trace=window.__syntheticReadDenial={denials:0,attempts:[],get:k=>nativeGet.call(localStorage,k)};
        Storage.prototype.getItem=function(key){
          if (this===localStorage && key===denyKey) {
            trace.denials++;
            throw new DOMException("Synthetic selective journal read denial","SecurityError");
          }
          return nativeGet.call(this,key);
        };
        Storage.prototype.setItem=function(key,value){
          if (this===localStorage && (key===journal || key===pult)) trace.attempts.push(["set",key]);
          return nativeSet.call(this,key,value);
        };
        Storage.prototype.removeItem=function(key){
          if (this===localStorage && (key===journal || key===pult)) trace.attempts.push(["remove",key]);
          return nativeRemove.call(this,key);
        };
      },{journal,pult,denyKey:source==="journal"?journal:consent});
      await page.reload();
      await page.waitForFunction(()=>window.PP_CLASSROOM_APP && window.PP_CLASSROOM_LIVE);
      const initial=await storage(page);
      assert.ok(initial.denials>=1,"read fault must actually have run");
      const workspace=page.locator("#pc-workspace");
      const status=await page.locator("#pc-status").textContent();

      if (mode==="diagnostic" && source==="consent") {
        assert.equal(initial.journal,before.journal);
        assert.equal(initial.consent,before.consent);
        assert.deepEqual(initial.attempts,[["remove",pult]]);
        assert.equal(initial.pult,null);
        console.log(JSON.stringify({mode,source,attempts:initial.attempts,pultSentinelLost:true}));
      } else if (mode==="diagnostic") {
        assert.equal(initial.journal,before.journal,"precondition: bytes exist behind the denied read");
        assert.equal(await workspace.isVisible(),true,"baseline incorrectly shows a writable blank journal");
        assert.equal(await page.locator("#pc-session").inputValue(),"");
        await page.locator("#pc-jump").selectOption("pc-session-form");
        await page.locator("#pc-group").fill("SYNTH-NEW");
        await page.locator("#pc-title").fill("Created while read denied");
        await page.locator('#pc-session-form button[type="submit"]').click();
        const damaged=await storage(page);
        assert.ok(damaged.attempts.some(op=>op[0]==="set" && op[1]===journal));
        assert.ok(damaged.attempts.some(op=>op[0]==="set" && op[1]===pult));
        assert.ok(JSON.parse(damaged.journal).sessions.every(s=>s.id!==originalId));
        assert.deepEqual(JSON.parse(damaged.pult).runs,[]);
        await page.reload(); // injection now disabled; losses remain.
        await page.waitForFunction(()=>window.PP_CLASSROOM_APP && window.PP_CLASSROOM_LIVE);
        const after=await storage(page);
        assert.equal(after.journal,damaged.journal);
        assert.equal(after.pult,damaged.pult);
        console.log(JSON.stringify({mode,attempts:damaged.attempts,originalJournalLost:true,pultSentinelLost:true}));
      } else {
        assert.match(status,warnings[lang],"journal must explicitly explain the read failure");
        assert.equal(await page.locator("#pc-consent").isDisabled(),true);
        assert.equal(await page.locator("#pc-demo-load").isDisabled(),true);
        assert.equal(await page.locator("#pc-live-workspace").isVisible(),false);
        await page.locator("#pc-consent").dispatchEvent("change");
        await page.locator("#pc-demo-load").dispatchEvent("click");
        await page.evaluate(()=>window.PP_CLASSROOM_APP.render());
        assert.deepEqual((await storage(page)).attempts,[],"API render and dispatched controls cannot bypass the lock");
        assert.equal(await page.locator("#pc-recover").isVisible(),false,"unreadable bytes cannot be offered as a recovered download");
        assert.ok(!(await workspace.isVisible()) || await page.locator('#pc-session-form button[type="submit"]').isDisabled(),"read failure must disable session creation");
        assert.ok(!(await workspace.isVisible()) || await page.locator("#pc-import-json").isDisabled(),"read failure must disable journal import");
        assert.equal(initial.journal,before.journal);
        assert.equal(initial.pult,before.pult);
        assert.equal(initial.consent,before.consent);
        assert.deepEqual(initial.attempts,[],"read denial must not touch the two data keys");
        await page.reload();
        await page.waitForFunction(id=>document.querySelector("#pc-session").value===id,originalId);
        await page.locator("#pc-jump").selectOption("pc-live-control");
        await page.locator("#pc-live-run .pcl-event-list").getByText(sentinel,{exact:true}).waitFor();
        const after=await storage(page);
        assert.equal(after.journal,before.journal);
        assert.equal(after.pult,before.pult);
        console.log(JSON.stringify({mode,source,lang,originBytesPreserved:true,explicitReloadRecoveredJournalAndPult:true}));
      }
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
