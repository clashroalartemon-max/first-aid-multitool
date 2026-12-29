"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const journal = "pp-classroom-v1", consent = "pp-classroom-consent";
const original = { version:1,sessions:[{id:"lesson-consent-retry",date:"2026-12-20",group:"SYNTH",title:"Synthetic consent retry",createdAt:1,
  students:[{code:"S-01",scores:[1,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}] };
const backupScore = (state) => state.sessions[0].students[0].scores[0];
async function settled(page){await page.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");}
async function read(page) {
  return page.evaluate(([j,c]) => ({
    journal:localStorage.getItem(j), consent:localStorage.getItem(c), attempts:window.__consentAttempts || [],
    temporary:window.PP_CLASSROOM_APP.isTemporary()
  }),[journal,consent]);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
  try {
    for (const fail of [true,false]) {
      const context=await browser.newContext({acceptDownloads:true,serviceWorkers:"block",locale:"ru-RU"});
      try {
        await context.addInitScript(({journal,consent,original,fail})=>{
          if (sessionStorage.getItem("synConsentFixture")) return;
          sessionStorage.setItem("synConsentFixture","1");
          localStorage.setItem(journal,JSON.stringify(original));
          window.__consentFail=fail; window.__consentAttempts=[];
          const real=Storage.prototype.setItem;
          Storage.prototype.setItem=function(key,value){
            if (this===localStorage && (key===journal || key===consent)) {
              window.__consentAttempts.push(key);
              if (key===consent && window.__consentFail) throw new DOMException("Synthetic consent write failure","QuotaExceededError");
            }
            return real.call(this,key,value);
          };
        },{journal,consent,original,fail});
        const page=await context.newPage(); page.setDefaultTimeout(15000);
        await page.goto(base+"/teachers.html");
        assert.equal(await page.locator("#pc-consent").isChecked(),false);
        page.once("dialog",async d=>{assert.match(d.message(),/остался ранее отключённый журнал/);await d.accept();});
        await page.locator("#pc-consent").check();await settled(page);
        await page.locator("#pc-score-0-0").selectOption("2");await settled(page);
        const interim=await read(page);
        if (fail) {
          assert.equal(interim.journal,JSON.stringify(original),"failed consent must not overwrite previously durable journal");
          assert.equal(interim.consent,null);
          assert.deepEqual(interim.attempts.filter(key=>key===journal),[],"no durable journal write attempt while consent is unavailable");
          assert.equal(interim.temporary,true);
          await page.locator("#pc-jump").selectOption("pc-files");
          const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#pc-export-json").click()]);
          assert.equal(backupScore(JSON.parse(await fs.readFile(await download.path(),"utf8"))),2,"tab backup contains the unsaved score");
          await page.evaluate(()=>{window.__consentFail=false;window.__consentAttempts=[];});
          await page.locator("#pc-score-0-0").selectOption("0");await settled(page);
        }
        const recovered=await read(page);
        assert.equal(recovered.consent,"1");
        assert.equal(backupScore(JSON.parse(recovered.journal)),fail?0:2);
        assert.equal(recovered.temporary,false);
        assert.deepEqual(recovered.attempts.slice(0,2),[consent,journal],"durable consent must precede durable journal");
        await page.locator("#pc-live-workspace").waitFor({state:"visible"});
        await page.reload();
        assert.equal(await page.locator("#pc-consent").isChecked(),true);
        assert.equal(await page.locator("#pc-score-0-0").inputValue(),fail?"0":"2");
        console.log(fail?"failed consent + backup + ordered recovery + reload":"normal consent + score + reload","PASS");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
