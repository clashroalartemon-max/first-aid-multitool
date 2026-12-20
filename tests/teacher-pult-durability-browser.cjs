"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = new URL(process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname) &&
  ["http:","https:"].includes(base.protocol) && !base.username && !base.password,
  "Run only against a local test checkout, never a public or personal browser origin");
const mode = process.env.PULT_TEST_MODE || "red";
const journalKey="pp-classroom-v1", pultKey="pp-live-classroom-v1";
const note="SYNTH-chronology-sentinel";
const snapshot = id => ({version:1,sessions:[{id,date:"2026-12-20",group:"SYNTH",title:"Synthetic "+id,createdAt:1,
  students:[{code:"S-01",scores:[2,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]});
const A=snapshot("lesson-before"), B=snapshot("lesson-after");
async function persisted(page) {
  return page.evaluate(([j,p])=>({journal:localStorage.getItem(j),pult:localStorage.getItem(p)}),[journalKey,pultKey]);
}
async function applyReplacement(page, data) {
  await page.locator("#pc-jump").selectOption("pc-files");
  const [chooser]=await Promise.all([page.waitForEvent("filechooser"),page.locator("#pc-import-json").click()]);
  assert.equal(await chooser.element().getAttribute("id"),"pc-import-file");
  const accept=page.waitForEvent("dialog").then(async dialog=>{
    assert.equal(dialog.type(),"confirm"); assert.match(dialog.message(),/Заменить локальный журнал/); await dialog.accept();
  });
  await Promise.all([accept,chooser.setFiles({ name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data)) })]);
  await page.waitForFunction(id=>document.querySelector("#pc-session").value===id,data.sessions[0].id);
}
(async()=>{
  assert.ok(["red","healthy","recovered","stale"].includes(mode));
  const b=await chromium.launch({args:["--no-sandbox"]});
  try {
    const c=await b.newContext({serviceWorkers:"block",locale:"ru-RU"});
    try {
      const p=await c.newPage();p.setDefaultTimeout(20000);
      await p.goto(new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href);
      assert.equal(await p.locator("#pc-consent").isChecked(),false);
      await p.locator("#pc-consent").check();
      await applyReplacement(p,A);
      await p.locator("#pc-jump").selectOption("pc-live-control");
      await p.locator("#pc-live-journal").selectOption("lesson-before");
      await p.locator("#pc-live-create").click();
      const form=p.locator("#pc-live-run .pcl-event-form");
      await form.locator('input[name="event"]').fill(note);
      await form.locator('button[type="submit"]').click();
      await p.locator("#pc-live-run .pcl-event-list").getByText(note,{exact:true}).waitFor();
      const before=await persisted(p), beforeRun=JSON.parse(before.pult).runs[0];
      assert.equal(before.journal,JSON.stringify(A));
      assert.equal(beforeRun.sessionId,"lesson-before");assert.ok(beforeRun.events.some(e=>e.text===note));
      if (mode!=="healthy") await p.evaluate(key=>{
        const setItem=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
          if (this===localStorage && k===key && !window.__pultTestAllowWrites) throw new DOMException("Synthetic failure for journal only","QuotaExceededError");
          return setItem.call(this,k,v);
        };
      },journalKey);
      await applyReplacement(p,B);
      const during=await persisted(p);
      assert.equal(during.journal,mode==="healthy"?JSON.stringify(B):before.journal);
      assert.equal(await p.locator("#pc-session").inputValue(),"lesson-after");
      if (mode!=="healthy") {
        assert.equal(await p.locator("#pc-status").getAttribute("data-state"),"warning");
        await p.locator("#pc-live-workspace").waitFor({state:"hidden"});
        assert.match(await p.locator("#pc-live-status").textContent(),/Пульт приостановлен/);
        await p.locator("#pc-live-create").dispatchEvent("click"); // exercise handler despite hidden controls
        assert.equal(await p.evaluate(([session,run])=>window.PP_CLASSROOM_LIVE.markAssignmentReport(session,run,"S-01","r-fixture"),
          [beforeRun.sessionId,beforeRun.id]),false);
        assert.equal((await persisted(p)).pult,before.pult,"guard must reject control/API mutations while volatile");
      }
      if (mode==="stale") {
        // A different tab saved a newer score while the replacement was in memory.
        const other=await c.newPage();
        await other.goto(p.url());
        await other.locator("#pc-score-0-0").selectOption("1");
        const newer=await persisted(other);
        assert.equal(JSON.parse(newer.journal).sessions[0].students[0].scores[0],1);
        await other.close();
        await p.evaluate(()=>{window.__pultTestAllowWrites=true;});
        await p.locator("#pc-score-0-0").selectOption("0");
        assert.match(await p.locator("#pc-status").textContent(),/Журнал изменён/);
        assert.deepEqual(await persisted(p),newer,"recovering tab must not overwrite more recent durable data");
        await p.reload();
        assert.equal(await p.locator("#pc-score-0-0").inputValue(),"1");
        assert.equal((await persisted(p)).pult,before.pult);
        console.log("Newer durable journal and live history retained after quota recovery.");
        return;
      }
      if (mode==="recovered") {
        await p.evaluate(()=>{window.__pultTestAllowWrites=true;});
        await p.locator("#pc-score-0-0").selectOption("1"); // score save avoids explicit full journal render
        await p.locator("#pc-live-workspace").waitFor({state:"visible"});
        assert.equal(JSON.parse((await persisted(p)).pult).runs.length,0,"cleanup resumes when journal becomes durable");
      }
      await p.reload();
      const shouldRetain=mode==="red";
      await p.waitForFunction(id=>document.querySelector("#pc-session").value===id,shouldRetain?"lesson-before":"lesson-after");
      const after=await persisted(p), runs=raw=>raw?JSON.parse(raw).runs:[];
      console.log(JSON.stringify({mode,beforeCount:runs(before.pult).length,duringCount:runs(during.pult).length,
        afterCount:runs(after.pult).length,storedPultIdenticalAfter:after.pult===before.pult,sentinelAfter:runs(after.pult).some(r=>r.events.some(e=>e.text===note))}));
      if (mode==="healthy"||mode==="recovered") {
        assert.equal(runs(after.pult).length,0,"confirmed durable replacement must remove obsolete pult");
      } else {
        assert.equal(after.journal,before.journal);
        assert.equal(after.pult,before.pult,"volatile journal import must not destroy persisted pult or its timeline");
        assert.ok(runs(after.pult)[0].events.some(e=>e.text===note));
      }
    } finally { await c.close(); }
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
