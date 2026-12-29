"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4189");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"private localhost only");
const journal="pp-classroom-v1",consent="pp-classroom-consent",pult="pp-live-classroom-v1",lock="pp-classroom-journal-mutation-v2";
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[journal,consent,pult]);
const readScore=(p,code,field,value)=>p.waitForFunction(({journal,code,field,value})=>{
 const state=JSON.parse(localStorage.getItem(journal)||"null");return !!state&&state.sessions.some(s=>s.students.some(x=>x.code===code&&x[field]===value));
},{journal,code,field,value});
async function hold(p){await p.evaluate(lock=>{window.releaseTestLock=null;navigator.locks.request(lock,{mode:"exclusive"},()=>new Promise(r=>window.releaseTestLock=r));},lock);await p.waitForFunction(()=>typeof releaseTestLock==="function");}
const pending=(p,n)=>p.waitForFunction(async({lock,n})=>(await navigator.locks.query()).pending.filter(x=>x.name===lock).length===n,{lock,n});
const release=p=>p.evaluate(()=>releaseTestLock());
async function fill(p,field,value){const input=p.locator('[data-field="'+field+'"]');await input.fill(value===null?"":String(value));await input.press("Tab");}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
 const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:900}}),a=await ctx.newPage(),b=await ctx.newPage(),errors=[];
 for(const p of [a,b]){p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));}
 const url=new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href;
 await a.goto(url);await a.locator("#pc-consent").check();
 await a.waitForFunction(key=>localStorage.getItem(key)==="1",consent);
 await a.locator("#pc-group").fill("SYNTH");await a.locator("#pc-title").fill("Synthetic shared lock");
 await a.locator("#pc-session-form button").click();
 await a.waitForFunction(journal=>JSON.parse(localStorage.getItem(journal)||"null")?.sessions.length===1,journal);
 for(const code of ["QA-1","QA-2"]){
  await a.locator("#pc-student-code").fill(code);await a.locator("#pc-student-form button").click();
  await a.waitForFunction(({journal,code})=>JSON.parse(localStorage.getItem(journal)||"null")?.sessions[0]?.students.some(s=>s.code===code),{journal,code});
 }
 await a.locator("#pc-card-code").selectOption("QA-1");
 await fill(a,"preTest",0);await readScore(a,"QA-1","preTest",0);
 await fill(a,"postTest",0);await readScore(a,"QA-1","postTest",0);
 await fill(a,"postTest",null);await readScore(a,"QA-1","postTest",null);
 const topic=a.locator('[data-topic="law"]');await topic.selectOption("0");
 await a.waitForFunction(journal=>JSON.parse(localStorage.getItem(journal)).sessions[0].students[0].topicScores.law?.score===0,journal);
 // Queued edit then card away/back: stable generation cancels old edit.
 await b.goto(url);await hold(b);const beforeAway=await raw(a);
 await fill(a,"postTest",88);await pending(b,1);
 await a.locator("#pc-card-code").selectOption("QA-2");await a.locator("#pc-card-code").selectOption("QA-1");
 await release(b);await a.locator('[data-field="postTest"]:enabled').waitFor();assert.deepEqual(await raw(a),beforeAway);
 // Two tabs with same revision, queue two edits. First accepted; loser
 // cannot overwrite or claim its new value saved.
 await b.reload();await b.locator("#pc-card-code").selectOption("QA-2");await a.locator("#pc-card-code").selectOption("QA-1");
 await hold(a);await fill(a,"preTest",25);await pending(a,1);await fill(b,"preTest",70);await pending(a,2);
 await release(a);await readScore(a,"QA-1","preTest",25);
 await b.waitForFunction(()=>document.getElementById("pc-status").textContent.includes("измен")||document.getElementById("pc-status").textContent.includes("Не удалось"));
 const afterRace=await raw(a);assert.equal(JSON.parse(afterRace[0]).sessions[0].students.find(s=>s.code==="QA-2").preTest,null);
 // Ordinary single-edit storage denial may be explicitly temporary or fail
 // closed; neither may mutate durable keys or claim durable acceptance.
 await a.reload();await a.locator("#pc-card-code").selectOption("QA-1");await a.evaluate(journal=>{
  const native=Storage.prototype.setItem;window.oldSet=native;Storage.prototype.setItem=function(k,v){if(k===journal)throw new DOMException("synthetic journal denial","QuotaExceededError");return native.call(this,k,v);};
 },journal);
 const deniedBefore=await raw(a);await fill(a,"postTest",55);
 await a.waitForFunction(()=>/временно|временн|Не удалось/.test(document.getElementById("pc-status").textContent));
 assert.deepEqual(await raw(a),deniedBefore);await a.evaluate(()=>Storage.prototype.setItem=oldSet);await a.reload();
 assert.equal(JSON.parse((await raw(a))[0]).sessions[0].students.find(s=>s.code==="QA-1").postTest,null);
 // Cooperating consent revoke ahead of queued edit: no journal resurrection.
 await b.reload();await a.locator("#pc-card-code").selectOption("QA-1");
 await hold(a);b.on("dialog",d=>d.accept());await b.locator("#pc-consent").uncheck();await pending(a,1);
 await fill(a,"postTest",99);await pending(a,2);await release(a);
 await a.waitForFunction(({journal,consent})=>localStorage.getItem(journal)===null&&localStorage.getItem(consent)===null,{journal,consent});
 assert.equal((await raw(a))[0],null);assert.equal((await raw(a))[1],null);
 assert.deepEqual(errors,[]);
 console.log("PASS private integrated analytics normal zero/blank/topic, queued stable selection, two-tab revision race, durable denial/explicit temporary boundary, consent revoke prevents queued score resurrection.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
