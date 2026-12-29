#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const KEY="pp-classroom-v1";
const receipt=(score,title="Synthetic race fixture")=>Buffer.from(JSON.stringify({kind:"pp-quiz-result",version:1,file:"test-03-slr-and.json",title,score,total:10,completedAt:1797200000000+score}));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const context=await browser.newContext({locale:"ru-RU",serviceWorkers:"block",reducedMotion:"reduce"});
  await context.addInitScript(()=>{
    localStorage.setItem("pp-splash","0");
    const native=FileReader.prototype.readAsArrayBuffer;
    const pending=[];window.fixtureReads={delayNext:false,completed:0,pending};
    FileReader.prototype.readAsArrayBuffer=function(file){
      if(window.fixtureReads.delayNext){
        window.fixtureReads.delayNext=false;const reader=this;
        pending.push(()=>{reader.addEventListener("loadend",()=>window.fixtureReads.completed++,{once:true});native.call(reader,file);});
      } else native.call(this,file);
    };
  });
  const page=await context.newPage(),errors=[],dialogMessages=[];let dialogs=0,nextDialog="dismiss";
  page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>{dialogs++;dialogMessages.push(d.message());const action=nextDialog;nextDialog="dismiss";return d[action]();});
  await page.goto(base+"/teachers.html");await page.locator("#pc-consent").check();
  await page.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");
  async function create(group,code){
    await page.locator("#pc-group").fill(group);await page.locator("#pc-title").fill("Synthetic fixture");await page.locator("#pc-session-form button").click();
    await page.waitForFunction(group=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group===group&&s.title==="Synthetic fixture";},group);
    const id=await page.locator("#pc-session").inputValue();
    await addStudent(id,code);
    return id;
  }
  async function addStudent(id,code){
    await page.locator("#pc-student-code").fill(code);await page.locator("#pc-student-form button").click();
    await page.waitForFunction(({id,code})=>{const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.students.some(student=>student.code===code)&&Array.from(document.getElementById("pc-quiz-student").options).some(o=>o.value===code);},{id,code});
  }
  const one=await create("QA-ONE","QA-01"),two=await create("QA-TWO","QA-02");
  await page.selectOption("#pc-session",one);
  async function pick(buffer,delay=false){
    if(delay) await page.evaluate(()=>window.fixtureReads.delayNext=true);
    const [chooser]=await Promise.all([page.waitForEvent("filechooser"),page.click("#pc-quiz-import")]);
    await chooser.setFiles({name:"synthetic-race.json",mimeType:"application/json",buffer});
    if(delay) await page.waitForFunction(()=>window.fixtureReads.pending.length>0);
    else await page.waitForFunction(()=>document.getElementById("pc-quiz-file").value==="");
  }
  async function releaseDelayed(){
    const n=await page.evaluate(()=>window.fixtureReads.completed);
    await page.evaluate(()=>window.fixtureReads.pending.shift()());
    await page.waitForFunction(n=>window.fixtureReads.completed===n+1,n);
  }
  const snapshot=()=>page.evaluate(k=>localStorage.getItem(k),KEY);
  // Superseded A is intentionally left in EMPTY readyState until after B finishes.
  await page.selectOption("#pc-quiz-student","QA-01");await page.selectOption("#pc-quiz-stage","pre");
  await pick(receipt(1),true);await pick(receipt(8));await page.waitForFunction(()=>document.querySelector('[data-field="preTest"]').value==="80");
  const accepted=await snapshot();await releaseDelayed();assert.equal(dialogs,0);assert.equal(await snapshot(),accepted);
  assert.equal(await page.locator('[data-field="preTest"]').inputValue(),"80");
  // Changing control away and back still invalidates the original chooser.
  await pick(receipt(2),true);await page.selectOption("#pc-quiz-stage","post");await page.selectOption("#pc-quiz-stage","pre");
  await releaseDelayed();assert.equal(dialogs,0);assert.equal(await snapshot(),accepted);
  // Switching to a different session and back cannot resurrect the old intent.
  await pick(receipt(3),true);await page.selectOption("#pc-session",two);await page.selectOption("#pc-session",one);
  await releaseDelayed();assert.equal(dialogs,0);assert.equal(await snapshot(),accepted);
  // Invalid UTF-8 in a syntactically repairable title used to be silently replaced by U+FFFD.
  const invalid=Buffer.concat([Buffer.from('{"kind":"pp-quiz-result","version":1,"file":"test-03-slr-and.json","title":"'),Buffer.from([0xff]),Buffer.from('","score":2,"total":10,"completedAt":1797200000002}')]);
  await pick(invalid);
  assert.match(await page.locator("#pc-status").innerText(),/UTF-8/);assert.equal(dialogs,0);assert.equal(await snapshot(),accepted);
  // Exact same receipt/target is an idempotent no-op with no replace prompt.
  await pick(receipt(8));assert.equal(dialogs,0);assert.equal(await snapshot(),accepted);
  assert.match(await page.locator("#pc-status").innerText(),/Повторный импорт ничего не изменил/);
  // Same receipt on another stage requires explicit acknowledgement; decline
  // leaves storage untouched. Accept preserves the observation with a flag.
  await page.selectOption("#pc-quiz-stage","post");
  await pick(receipt(8));assert.equal(dialogs,1);assert.match(dialogMessages[0],/Совпадающие поля/);assert.equal(await snapshot(),accepted);
  nextDialog="accept";await pick(receipt(8));assert.equal(dialogs,2);
  await page.waitForFunction(()=>document.querySelector('[data-field="postTest"]').value==="80");
  const acceptedPair=await snapshot();assert.notEqual(acceptedPair,accepted);
  const pair=page.locator('section[aria-labelledby="pc-paired-title"]');
  assert.match(await pair.innerText(),/Групп совпадений \/ записей: 1 \/ 2/);
  await addStudent(one,"QA-03");
  await page.selectOption("#pc-quiz-student","QA-03");await page.selectOption("#pc-quiz-stage","pre");
  const beforeOther=await snapshot();await pick(receipt(8));assert.equal(dialogs,3);assert.equal(await snapshot(),beforeOther);
  nextDialog="accept";await pick(receipt(8));assert.equal(dialogs,4);assert.match(await pair.innerText(),/Групп совпадений \/ записей: 1 \/ 3/);
  assert.deepEqual(errors,[]);console.log("PASS quiz import races and duplicate gates: late superseded read, stage/session round-trip, UTF-8, idempotent same-target no-op, cross-stage/student duplicate decline/accept and aggregate flags.");

 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
