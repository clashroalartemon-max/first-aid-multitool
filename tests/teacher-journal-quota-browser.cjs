"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const mode = process.env.EXPECT_QUOTA_BEHAVIOR || "baseline"; // baseline or candidate
const key = "pp-classroom-v1";
const state = (id,score) => ({version:1,sessions:[{id,date:"2026-12-20",group:"SYNTH",title:"Synthetic "+id,createdAt:1,
  students:[{code:"S-01",scores:[score,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]});
const original=state("lesson-before",1), next=state("lesson-after",2);
async function importFile(page, data) {
  const [file] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#pc-import-json").click()]);
  const confirm = page.waitForEvent("dialog").then(async dialog => {
    assert.equal(dialog.type(),"confirm"); await dialog.accept();
  });
  await Promise.all([confirm, file.setFiles({ name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data)) })]);
  await page.waitForFunction(id => document.querySelector("#pc-session").value===id,data.sessions[0].id);
}
function normalized(raw){const value=JSON.parse(raw);delete value._ppMutationRevision;return value;}
async function rawJournal(page) { return page.evaluate(key=>localStorage.getItem(key),key); }
async function readStatus(page) {
  return page.locator("#pc-status").evaluate(node=>({ message:node.textContent,state:node.dataset.state,aria:node.getAttribute("aria-live") }));
}
(async()=>{
  assert.ok(["baseline","candidate"].includes(mode));
  const b=await chromium.launch({args:["--no-sandbox"]});
  try {
    for (const failKey of [key,"pp-classroom-active"]) {
      const c=await b.newContext({acceptDownloads:true,serviceWorkers:"block",locale:"ru-RU"});
      try {
        const p=await c.newPage();p.setDefaultTimeout(20000);
        await p.goto(base+"/teachers.html"); await p.locator("#pc-consent").check();
        await p.locator("#pc-jump").selectOption("pc-files");
        await importFile(p,original);const acceptedRaw=await rawJournal(p);assert.deepEqual(normalized(acceptedRaw),original);assert.match(JSON.parse(acceptedRaw)._ppMutationRevision,/^tx-[a-f0-9]{32}$/);
        const first=await readStatus(p); assert.equal(first.state,"ok");
        await p.evaluate(failKey=>{
          const setItem=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){
            if (this===localStorage && k===failKey) throw new DOMException("Synthetic quota failure","QuotaExceededError");
            return setItem.call(this,k,v);
          };
        },failKey);
        await importFile(p,next);
        const status=await readStatus(p);
        assert.equal(status.aria,"polite");
        const journalFailed=failKey===key;
        const afterRaw=await rawJournal(p);if(journalFailed)assert.equal(afterRaw,acceptedRaw);else{assert.deepEqual(normalized(afterRaw),next);assert.notEqual(JSON.parse(afterRaw)._ppMutationRevision,JSON.parse(acceptedRaw)._ppMutationRevision);}
        if (mode==="baseline" || journalFailed) {
          assert.equal(status.state,"warning");
          assert.match(status.message,/^Резервная копия импортирована\. ВНИМАНИЕ: временное хранение/);
        } else {
          assert.equal(status.state,"ok");
          assert.doesNotMatch(status.message,/только в этой вкладке|временное хранение/);
        }
        const [download]=await Promise.all([p.waitForEvent("download"),p.locator("#pc-export-json").click()]);
        assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),"utf8")),next,"copy remains recoverable from this tab");
        await p.reload(); await p.waitForFunction(id=>document.querySelector("#pc-session").value===id,
          (journalFailed?original:next).sessions[0].id);
        assert.equal(await rawJournal(p),afterRaw);
        console.log(failKey,status.state,JSON.stringify(status.message));
      } finally { await c.close(); }
    }
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
