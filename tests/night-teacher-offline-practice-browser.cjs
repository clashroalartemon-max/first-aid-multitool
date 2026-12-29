"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises"),{execFileSync}=require("node:child_process");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),origin=new URL(base).origin;
const LK="pp-classroom-v1",PK="pp-live-classroom-v1",CK="pp-learner-checkpoint-v1",HK="pp-learner-history-v1";
async function file(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.locator(selector).focus().then(()=>p.keyboard.press("Enter"))]);return fs.readFile(await d.path());}
async function requireOffline(p){
 // Chromium reports the network change asynchronously, including in a fresh
 // document after reload. Never treat setOffline's resolved promise as proof
 // navigator.onLine already reflects it; assert the state after propagation.
 await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:20000});
 assert.equal(await p.evaluate(()=>navigator.onLine),false);
}
async function set(p,selector,value){await p.locator(selector).setInputFiles({name:"qa.json",mimeType:"application/json",buffer:value});}
async function ui(p,selector){
 const info=await p.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return{width:r.width,height:r.height,left:r.left,right:r.right,viewport:innerWidth,scroll:document.documentElement.scrollWidth,client:e.clientWidth,scrollWidth:e.scrollWidth}});
 assert.ok(info.width>0&&info.height>0&&info.left>=-1&&info.right<=info.viewport+1,JSON.stringify({selector,...info}));
 return info;
}
// This is text-only 200% enlargement of the current computed font sizes,
// not pinch zoom, implemented in the test and restored before print.
async function enlarge(p,selector){return p.locator(selector).evaluate(root=>{const list=[root,...root.querySelectorAll("*")];const sizes=list.map(e=>parseFloat(getComputedStyle(e).fontSize));list.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOldFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px";}});return list.length;});}
async function resetSize(p,selector){await p.locator(selector).evaluate(root=>{[root,...root.querySelectorAll("[data-qa-old-font]")].forEach(e=>{if(Object.hasOwn(e.dataset,"qaOldFont")){e.style.fontSize=e.dataset.qaOldFont;delete e.dataset.qaOldFont;}})});}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"allow",acceptDownloads:true,viewport:{width:320,height:640},reducedMotion:"reduce"});
 const external=[];await c.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,null,{timeout:90000});
 await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
 await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>=10);
 const available=await p.evaluate(async()=>{const keys=await caches.keys();const out=[];for(const key of keys){const cache=await caches.open(key);for(const f of ["teachers.html","learner.html","scenarios.html","scenarios/index.json","js/lesson-builder.js"])if(await cache.match(new URL(f,location.href).href))out.push(f);}return [...new Set(out)];});
 assert.equal(available.length,5,JSON.stringify(available));
 await c.setOffline(true);await requireOffline(p);const offlineTeacher=await p.reload();assert.ok(offlineTeacher?.ok()&&offlineTeacher.fromServiceWorker(),"offline teacher navigation served by active service worker");await requireOffline(p);await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>=10);
 await p.check("#pc-consent");await p.fill("#pc-group","QA-OFF");await p.fill("#pc-title","QA-JOURNAL-PRIVATE");await p.click("#pc-session-form button");await p.locator("#pc-current").getByText("QA-JOURNAL-PRIVATE",{exact:false}).waitFor();
 await p.fill("#pc-student-code","QA-SECRET");await p.click("#pc-student-form button");await p.locator("#pc-roster").getByText("QA-SECRET",{exact:true}).waitFor();
 const get=()=>p.evaluate(([j,l])=>[localStorage.getItem(j),localStorage.getItem(l)],[LK,PK]);const before=await get();
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.selectOption("#tl-topic","pravo");await p.selectOption("#tl-level","2");await p.fill("#tl-title","QA practice one");await p.fill("#tl-group","QA-OFF");await p.click("#tl-generate");await p.locator('.tp-stage-card [data-field="description"]').first().fill("QA-STAGE-PRIVATE\nQA-PRINT-END");
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.locator("#tl-assignment-export").scrollIntoViewIfNeeded();assert.equal(await p.locator("#tl-assignment-export").isVisible(),true);await ui(p,"#tl-assignment-export");
 const original=await file(p,"#tl-assignment-export"),assignment=JSON.parse(original);
 assert.deepEqual(Object.keys(assignment).sort(),["kind","version","assignmentId","groupLabel","title","briefing","scenarioIds","mode","createdAt"].sort());
 assert.ok(!original.toString().includes("QA-STAGE-PRIVATE")&&!original.toString().includes("QA-SECRET")&&!original.toString().includes("QA-JOURNAL-PRIVATE"));
 assert.deepEqual(await file(p,"#tl-assignment-export"),original);assert.deepEqual(await get(),before);
 await p.fill("#tl-title","QA practice two");const second=await file(p,"#tl-assignment-export");assert.notEqual(JSON.parse(second).assignmentId,assignment.assignmentId);
 // Actual browser screen text resize: retain usable untruncated button and
 // enough vertical space at 320px. Record rendered geometry, do not treat as
 // a full WCAG claim.
 await enlarge(p,"#tp-lesson-builder");await p.locator("#tl-assignment-export").scrollIntoViewIfNeeded();
 const enlarged=await ui(p,"#tl-assignment-export");assert.ok(enlarged.scrollWidth<=enlarged.client+1,JSON.stringify(enlarged));
 assert.deepEqual(await file(p,"#tl-assignment-export"),second);await resetSize(p,"#tp-lesson-builder");
 console.log("Teacher offline 320px/200% computed text, keyboard export, repeat exact bytes, changed ID and strict privacy fields PASS",JSON.stringify(enlarged));
 await p.evaluate(()=>{window.__printFlags=[];window.print=()=>window.__printFlags.push(document.body.classList.contains("print-lesson"));});
 await p.locator("#tl-print").focus();await p.keyboard.press("Enter");assert.deepEqual(await p.evaluate(()=>window.__printFlags),[true]);await p.emulateMedia({media:"print"});
 const pdf=await p.pdf({format:"A4",preferCSSPageSize:true});const txt=execFileSync("pdftotext",["-layout","-","-"],{input:pdf,encoding:"utf8"});
 assert.ok(txt.includes("QA practice two")&&txt.includes("QA-STAGE-PRIVATE")&&txt.includes("QA-PRINT-END"));assert.ok(!txt.includes("QA-SECRET")&&!txt.includes("QA-JOURNAL-PRIVATE"));
 await p.evaluate(()=>window.dispatchEvent(new Event("afterprint")));await p.emulateMedia({media:"screen"});assert.ok(await p.locator("#tl-print").isVisible());await p.locator("#tl-print").focus();assert.equal(await p.evaluate(()=>document.activeElement.id),"tl-print");
 console.log("Offline real A4 PDF text and privacy; screen/focus after print PASS",pdf.length);
 const offlineLearner=await p.goto(base+"/learner.html");assert.ok(offlineLearner?.ok()&&offlineLearner.fromServiceWorker(),"offline learner navigation served by active service worker");await requireOffline(p);
 await set(p,"#learner-assignment-file",original);await p.fill("#learner-code","QA-SECRET");
 assert.equal(await p.locator("#learner-save").isChecked(),false);
 await p.locator("#learner-start:enabled").waitFor();await p.locator("#learner-start").focus();await p.keyboard.press("Enter");await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await p.locator("#scn-choices [data-choice]").first().click();await p.locator("#scn-mission-next").click();}
 const oldReport=await file(p,'[data-mission-export="1"]'),old=JSON.parse(oldReport);assert.equal(old.assignmentId,assignment.assignmentId);assert.equal(await p.evaluate(k=>localStorage.getItem(k),HK),null);
 const checkpoint=await p.evaluate(k=>sessionStorage.getItem(k),CK);assert.ok(checkpoint);
 await p.goto(base+"/learner.html");await set(p,"#learner-assignment-file",original);await p.fill("#learner-code","QA-SECRET");await p.locator("#learner-start:enabled").waitFor();
 assert.match(await p.locator("#learner-start").textContent(),/Открыть итог/);
 await enlarge(p,"#learner-assignment-preview");await ui(p,"#learner-start");await resetSize(p,"#learner-assignment-preview");
 await set(p,"#learner-assignment-file",second);await p.locator("#learner-start:enabled").waitFor();p.once("dialog",d=>d.dismiss());await p.click("#learner-start");assert.match(p.url(),/learner\.html/);assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),CK),checkpoint);
 await set(p,"#learner-assignment-file",original);await p.locator("#learner-start:enabled").waitFor();await p.click("#learner-start");await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);const oldAgain=JSON.parse(await file(p,'[data-mission-export="1"]'));assert.equal(oldAgain.reportId,old.reportId);
 await p.goto(base+"/learner.html");await set(p,"#learner-assignment-file",second);await p.fill("#learner-code","QA-SECRET");await p.locator("#learner-start:enabled").waitFor();p.once("dialog",d=>d.accept());await p.click("#learner-start");await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await p.locator("#scn-choices [data-choice]").first().click();await p.locator("#scn-mission-next").click();}
 const newReport=await file(p,'[data-mission-export="1"]');assert.equal(JSON.parse(newReport).assignmentId,JSON.parse(second).assignmentId);
 console.log("Learner offline old checkpoint cancellation, reopening same assignment/report, replacement confirmed, default no permanent history PASS");
 await p.goto(base+"/teachers.html");await p.locator("#pc-scenario-student").selectOption("QA-SECRET");
 async function receive(bytes,decision){if(decision)p.once("dialog",d=>d[decision]());const [chooser]=await Promise.all([p.waitForEvent("filechooser"),p.locator("#pc-scenario-import").click()]);await chooser.setFiles({name:"qa-result.json",mimeType:"application/json",buffer:bytes});}
 await receive(oldReport);await p.waitForFunction(()=>/Импортировано ситуаций: 2/.test(document.querySelector("#pc-status").textContent));const first=await get();assert.equal(first[1],before[1]);
 await receive(oldReport);await p.waitForFunction(()=>/уже импортирован/.test(document.querySelector("#pc-status").textContent));assert.deepEqual(await get(),first);
 let refused=0;p.once("dialog",d=>{refused++;return d.dismiss()});await receive(newReport);await p.waitForFunction(()=>document.querySelector("#pc-scenario-import").disabled===false);
 // File reading is async; wait specifically for the real confirmation event.
 for(let i=0;i<100&&!refused;i++)await p.waitForTimeout(100);assert.equal(refused,1);assert.deepEqual(await get(),first);
 await receive(newReport,"accept");await p.waitForFunction(()=>/Импортировано ситуаций: 2/.test(document.querySelector("#pc-status").textContent));const replaced=await get();const actual=JSON.parse(replaced[0]).sessions.flatMap(s=>s.students).find(s=>s.code==="QA-SECRET").scenarioResults;
 assert.equal(actual.length,2);assert.ok(actual.every(x=>x.assignmentId===JSON.parse(second).assignmentId));assert.equal(replaced[1],before[1]);assert.equal(await p.evaluate(k=>localStorage.getItem(k),HK),null);
 assert.deepEqual(errors,[]);await requireOffline(p);
 console.log("Offline teacher duplicate result rejected, overlapping results refuse/confirm, two exact new results not inflated, pult and history untouched PASS; external intercepted:",external.length);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
