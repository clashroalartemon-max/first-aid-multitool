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
function assertAcceptedJournal(raw, expected) {
  const parsed=JSON.parse(raw),revision=parsed._ppMutationRevision;
  assert.match(revision,/^tx-[a-f0-9]{32}$/);
  delete parsed._ppMutationRevision;
  assert.deepEqual(parsed,expected);
  return revision;
}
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
  await page.waitForFunction(id=>document.querySelector("#pc-session").value===id&&document.getElementById("pp-classroom").dataset.journalPending==="false",data.sessions[0].id);
}
(async()=>{
  assert.ok(["red","diagnostic","healthy","recovered"].includes(mode));
  const b=await chromium.launch({args:["--no-sandbox"]});
  try {
    const c=await b.newContext({serviceWorkers:"block",locale:"ru-RU"});
    try {
      const p=await c.newPage();p.setDefaultTimeout(20000);
      await p.goto(new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href);
      assert.equal(await p.locator("#pc-consent").isChecked(),false);
      await p.locator("#pc-consent").check();
      await p.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");
      await applyReplacement(p,A);
      await p.locator("#pc-jump").selectOption("pc-live-control");
      await p.locator("#pc-live-journal").selectOption("lesson-before");
      await p.locator("#pc-live-create").click();
      const form=p.locator("#pc-live-run .pcl-event-form");
      await form.locator('input[name="event"]').fill(note);
      await form.locator('button[type="submit"]').click();
      await p.locator("#pc-live-run .pcl-event-list").getByText(note,{exact:true}).waitFor();
      const before=await persisted(p), beforeRun=JSON.parse(before.pult).runs[0];
      const beforeRevision=assertAcceptedJournal(before.journal,A);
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
      if(mode==="healthy")assert.notEqual(assertAcceptedJournal(during.journal,B),beforeRevision);
      else assert.equal(during.journal,before.journal);
      assert.equal(await p.locator("#pc-session").inputValue(),"lesson-after");
      if (mode!=="healthy") {
        assert.equal(await p.locator("#pc-status").getAttribute("data-state"),"warning");
        if (mode!=="diagnostic") {
          await p.locator("#pc-live-workspace").waitFor({state:"hidden"});
          assert.match(await p.locator("#pc-live-status").textContent(),/Пульт приостановлен/);
          await p.locator("#pc-live-create").dispatchEvent("click"); // exercise handler despite hidden controls
          assert.equal(await p.evaluate(([session,run])=>window.PP_CLASSROOM_LIVE.markAssignmentReport(session,run,"S-01","r-fixture"),
            [beforeRun.sessionId,beforeRun.id]),false);
          assert.equal((await persisted(p)).pult,before.pult,"guard must reject control/API mutations while volatile");
        }
      }
      if (mode==="recovered") {
        await p.evaluate(()=>{window.__pultTestAllowWrites=true;});
        await p.locator("#pc-score-0-0").selectOption("1"); // score save avoids explicit full journal render
        await p.locator("#pc-live-workspace").waitFor({state:"visible"});
        await p.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions[0]?.id==="lesson-after"&&JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students[0].scores[0]===1);
        const expected=structuredClone(B);expected.sessions[0].students[0].scores[0]=1;
        assert.notEqual(assertAcceptedJournal((await persisted(p)).journal,expected),beforeRevision);
        assert.equal(JSON.parse((await persisted(p)).pult).runs.length,0,"cleanup resumes when journal becomes durable");
      }
      await p.reload();
      const shouldRetain=mode==="red"||mode==="diagnostic";
      await p.waitForFunction(id=>document.querySelector("#pc-session").value===id,shouldRetain?"lesson-before":"lesson-after");
      const after=await persisted(p), runs=raw=>raw?JSON.parse(raw).runs:[];
      console.log(JSON.stringify({mode,beforeCount:runs(before.pult).length,duringCount:runs(during.pult).length,
        afterCount:runs(after.pult).length,storedPultIdenticalAfter:after.pult===before.pult,sentinelAfter:runs(after.pult).some(r=>r.events.some(e=>e.text===note))}));
      if (mode==="diagnostic") {
        assert.equal(runs(during.pult).length,0); assert.equal(runs(after.pult).length,0);
      } else if (mode==="healthy"||mode==="recovered") {
        assert.equal(runs(after.pult).length,0,"confirmed durable replacement must remove obsolete pult");
      } else {
        assert.equal(after.journal,before.journal);
        assert.equal(after.pult,before.pult,"volatile journal import must not destroy persisted pult or its timeline");
        assert.ok(runs(after.pult)[0].events.some(e=>e.text===note));
      }
    } finally { await c.close(); }
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
