"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),KEY="pp-classroom-v1",CONSENT="pp-classroom-consent",LOCK="pp-classroom-journal-mutation-v2";
const read=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[KEY,CONSENT,"pp-lang"]);
async function hold(p){await p.evaluate(key=>{window.__release=null;navigator.locks.request(key,{mode:"exclusive"},()=>new Promise(resolve=>window.__release=resolve));},LOCK);await p.waitForFunction(()=>typeof window.__release==="function");}
async function waitPending(p){await p.waitForFunction(async key=>document.getElementById("pp-classroom").dataset.journalPending==="true"&&(await navigator.locks.query()).pending.some(x=>x.name===key),LOCK);}
async function release(p){await p.evaluate(()=>window.__release());}
async function settle(p){await p.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending!=="true");}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",viewport:{width:390,height:840}});await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/teachers.html");const picker=p.locator("[data-lang-select]");
 await hold(p);const pre=await read(p);await p.check("#pc-consent");await waitPending(p);
 await picker.focus();await picker.selectOption("en");assert.equal(await picker.inputValue(),"ru");assert.equal(await p.evaluate(()=>document.documentElement.lang),"ru");assert.match(await p.locator("#pc-status").textContent(),/Язык не изменён.*Дождитесь/);assert.equal(await picker.evaluate(e=>e===document.activeElement),true);assert.deepEqual(await read(p),pre);
 // A separate manual reload while pending uses the browser's native warning.
 let unload=0;const listener=async d=>{if(d.type()==="beforeunload")unload++;await d.dismiss();};p.on("dialog",listener);await p.reload({timeout:2500}).catch(()=>{});p.off("dialog",listener);assert.equal(unload,1);await waitPending(p);assert.deepEqual(await read(p),pre);
 await release(p);await settle(p);assert.equal((await read(p))[1],"1");assert.ok(await p.locator("#pc-workspace").isVisible());
 await p.fill("#pc-group","QA");await p.fill("#pc-title","QA pending language");await p.click("#pc-session-form button");await settle(p);await p.fill("#pc-student-code","QA-01");await p.click("#pc-student-form button");await settle(p);
 const before=await read(p);await hold(p);await p.selectOption("#pc-score-0-0","2");await waitPending(p);
 await picker.selectOption("zh");assert.equal(await picker.inputValue(),"ru");assert.deepEqual(await read(p),before);assert.match(await p.locator("#pc-status").textContent(),/Язык не изменён/);
 await picker.selectOption("en");assert.equal(await picker.inputValue(),"ru");assert.deepEqual(await read(p),before);await release(p);await settle(p);
 const after=await read(p);assert.equal(JSON.parse(after[0]).sessions[0].students[0].scores[0],2);assert.equal(after[1],"1");
 await picker.selectOption("en");await p.waitForFunction(()=>document.documentElement.lang==="en");assert.equal(await picker.inputValue(),"en");await p.locator("#pc-score-0-0").waitFor();assert.equal(await p.locator("#pc-score-0-0").inputValue(),"2");assert.equal((await read(p))[0],after[0]);assert.deepEqual(errors,[]);
 console.log("Actual queued consent enable and manual grade: language changes blocked, exact prior bytes and picker focus, manual beforeunload cancellation, successful durable result then normal language reload PASS");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
