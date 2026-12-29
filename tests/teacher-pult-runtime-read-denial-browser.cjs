"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = new URL(process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname) &&
  ["http:","https:"].includes(base.protocol) && !base.username && !base.password,
  "Run only against local synthetic data");
const keys = ["pp-classroom-consent","pp-classroom-v1","pp-live-classroom-v1"];
const beforeNote = "SYNTH durable original chronology";
const rejectedNote = "SYNTH blocked runtime note";
const recoveredNote = "SYNTH accepted after access returned";
const board = "#pc-live-workspace";
const noteInput = '#pc-live-run .pcl-event-form input[name="event"]';
const eventList = "#pc-live-run .pcl-event-list";
const reviewMode = process.env.PULT_RUNTIME_CASE || "journal-submit";

(async () => {
  const cases = {
    "journal-submit": [keys[1],"submit"],
    "consent-submit": [keys[0],"submit"],
    "journal-click": [keys[1],"click"],
    "consent-change": [keys[0],"change"]
  };
  assert.ok(cases[reviewMode]);
  const [denyKey,action] = cases[reviewMode];
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try {
    const context = await browser.newContext({locale:"ru-RU",serviceWorkers:"block"});
    await context.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href);
    await page.check("#pc-consent");
    await page.waitForFunction(()=>window.PP_CLASSROOM_APP?.isEnabled() &&
      document.querySelector("#pp-classroom")?.dataset.journalPending==="false" &&
      localStorage.getItem("pp-classroom-consent")==="1");
    await page.fill("#pc-group","QA-GROUP");
    await page.fill("#pc-title","Проверка хронологии");
    await page.click("#pc-session-form button");
    await page.waitForFunction(()=>{const active=window.PP_CLASSROOM_APP?.getActive();return active?.group==="QA-GROUP"&&active?.title==="Проверка хронологии"&&document.querySelector("#pc-session").value===active.id&&document.querySelector("#pp-classroom").dataset.journalPending==="false"});
    await page.fill("#pc-student-codes-bulk","QA-01,QA-02");
    await page.click("#pc-student-bulk-add");
    await page.waitForFunction(()=>{const active=window.PP_CLASSROOM_APP?.getActive();return active?.students.map(x=>x.code).join(",")==="QA-01,QA-02"&&document.querySelector("#pp-classroom").dataset.journalPending==="false"});
    await page.click("#pc-live-create");
    await page.waitForFunction(()=>{const active=window.PP_CLASSROOM_APP?.getActive(),raw=localStorage.getItem("pp-live-classroom-v1");return active&&raw&&JSON.parse(raw).runs.some(run=>run.sessionId===active.id&&run.participants.map(x=>x.code).join(",")==="QA-01,QA-02")});
    await page.fill(noteInput,beforeNote);
    await page.locator(noteInput).press("Enter");
    await page.locator(eventList).getByText(beforeNote,{exact:true}).waitFor();
    assert.equal(await page.locator(board).isVisible(),true);
    const before = await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
    assert.equal(before[0],"1");
    assert.ok(JSON.parse(before[1]).sessions.length);
    assert.ok(JSON.parse(before[2]).runs[0].events.some(e=>e.text===beforeNote));
    await page.evaluate(({denyKey,keys})=>{
      const nativeGet = Storage.prototype.getItem, nativeSet = Storage.prototype.setItem;
      const nativeRemove = Storage.prototype.removeItem;
      const log = window.__qaBoardRuntime = {denied:0, writes:[], snapshot:()=>keys.map(k=>nativeGet.call(localStorage,k))};
      Storage.prototype.getItem=function(k){
        if(this===localStorage&&k===denyKey){ log.denied++; throw new DOMException("Synthetic runtime read failure","SecurityError"); }
        return nativeGet.call(this,k);
      };
      Storage.prototype.setItem=function(k,v){
        if(this===localStorage&&keys.includes(k))log.writes.push(["set",k]);
        return nativeSet.call(this,k,v);
      };
      Storage.prototype.removeItem=function(k){
        if(this===localStorage&&keys.includes(k))log.writes.push(["remove",k]);
        return nativeRemove.call(this,k);
      };
    },{denyKey,keys});

    if (action==="submit") {
      await page.fill(noteInput,rejectedNote);
      assert.equal(await page.evaluate(()=>window.__qaBoardRuntime.denied),0,"Typing must not probe durable journal");
      await page.locator(noteInput).press("Enter");
    } else if (action==="click") {
      await page.click("[data-team-distribute]");
    } else {
      await page.selectOption('[data-person="QA-01"][data-person-field="team"]',"1");
    }

    const probe=await page.evaluate(()=>{
      const {denied,writes,snapshot}=window.__qaBoardRuntime;
      return {denied,writes,persisted:snapshot(),
        status:document.querySelector("#pc-live-status").textContent,
        journalAlert:document.querySelector("#pc-conflict-status")?.textContent};
    });
    assert.deepEqual(probe.persisted,before,
      "Runtime journal read denial must preserve the exact consent/journal/board bytes; status: "+probe.status);
    assert.ok(probe.denied>=1,"Runtime read guard must have encountered the actual denied storage key");
    assert.deepEqual(probe.writes,[],"Blocked board action cannot attempt a write or removal");
    await page.locator(board).waitFor({state:"hidden"});
    assert.match(probe.status,/пульт заблокирован.*недоступен для чтения/i);
    assert.match(probe.journalAlert,/не удалось проверить сохранённый журнал/i);

    await page.reload(); // Fault was scoped to the prior document; the browser can read again.
    await page.locator(board).waitFor({state:"visible"});
    await page.locator(eventList).getByText(beforeNote,{exact:true}).waitFor();
    assert.equal(await page.locator(eventList).getByText(rejectedNote,{exact:true}).count(),0);
    assert.deepEqual(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys),before);
    await page.fill(noteInput,recoveredNote);
    await page.locator(noteInput).press("Enter");
    await page.locator(eventList).getByText(recoveredNote,{exact:true}).waitFor();
    const after=await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
    assert.deepEqual(after.slice(0,2),before.slice(0,2));
    assert.deepEqual(JSON.parse(after[2]).runs[0].events.map(e=>e.text),
      [...JSON.parse(before[2]).runs[0].events.map(e=>e.text),recoveredNote]);
    assert.deepEqual(errors,[]);
    console.log("PASS runtime PULT " + reviewMode + ": protected exact bytes; original chronology restored and normal save resumed");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
