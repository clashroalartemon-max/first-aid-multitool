"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises"),{execFileSync}=require("node:child_process");
const http=require("node:http"),path=require("node:path");
const root=path.resolve(__dirname,".."), probePath="/__qa_uncached_offline_probe__";
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".woff":"font/woff",".woff2":"font/woff2",".mp3":"audio/mpeg",".wav":"audio/wav",".bin":"application/octet-stream"};
// Dedicated origin avoids relying on shared CI server or network emulation.
// Every site resource is served from the exact checkout bytes, without HTTP
// rewriting. Only a synthetic, explicitly non-cacheable probe is added.
async function startFixture(){
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,"http://127.0.0.1");
   res.setHeader("Cache-Control","no-store");
   if(url.pathname===probePath){res.writeHead(200,{"Content-Type":"text/plain"});res.end("QA origin reachable");return;}
   const file=path.resolve(root,"."+decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname));
   if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
   const bytes=await fs.readFile(file);
   res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream","Content-Length":bytes.length});
   res.end(bytes);
  }catch(e){res.writeHead(e.code==="ENOENT"||e.code==="EISDIR"?404:500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 const base="http://127.0.0.1:"+server.address().port;
 const stop=async()=>{if(!server.listening)return;await new Promise((resolve,reject)=>{server.close(err=>err?reject(err):resolve());server.closeAllConnections();});};
 return {server,base,stop};
}
function directProbe(base){
 return new Promise((resolve,reject)=>{
  const r=http.get(base+probePath,{agent:false},res=>{res.resume();res.on("end",()=>resolve(res.statusCode));});
  r.on("error",reject);r.setTimeout(2000,()=>r.destroy(new Error("Origin probe timed out")));
 });
}
const LK="pp-classroom-v1",PK="pp-live-classroom-v1",CK="pp-learner-checkpoint-v1",HK="pp-learner-history-v1";
async function file(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.locator(selector).focus().then(()=>p.keyboard.press("Enter"))]);return fs.readFile(await d.path());}
async function offlineHint(p,label){
 // navigator.onLine is a browser hint and can stay true in a recreated
 // document even when the origin is impossible to reach. Log it honestly;
 // actual offline acceptance is proven independently below.
 await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:2000}).catch(()=>{});
 const online=await p.evaluate(()=>navigator.onLine);
 if(online===false)assert.equal(online,false);
 console.log(label+" navigator.onLine="+online+" (diagnostic)");
}
async function proveOffline(p,fixture,label){
 assert.equal(fixture.server.listening,false,"fixture origin must remain closed");
 await assert.rejects(directProbe(fixture.base),e=>e.code==="ECONNREFUSED");
 const result=await p.evaluate(async probePath=>{
  const url=new URL(probePath+"?nonce="+Date.now()+"-"+Math.random(),location.href);
  const cached=await caches.match(url.href);
  let rejected=false;try{await fetch(url.href,{cache:"no-store"});}catch(e){rejected=true;}
  return {cached:!!cached,rejected};
 },probePath);
 assert.deepEqual(result,{cached:false,rejected:true},"an uncached browser fetch must actually fail");
 await offlineHint(p,label);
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
 const fixture=await startFixture(),base=fixture.base,origin=new URL(base).origin;let b;
 try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"allow",acceptDownloads:true,viewport:{width:320,height:640},reducedMotion:"reduce"});
 const external=[];await c.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,null,{timeout:90000});
 await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});
 await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>=10);
 const available=await p.evaluate(async()=>{const keys=await caches.keys();const out=[];for(const key of keys){const cache=await caches.open(key);for(const f of ["teachers.html","learner.html","scenarios.html","scenarios/index.json","js/lesson-builder.js"])if(await cache.match(new URL(f,location.href).href))out.push(f);}return [...new Set(out)];});
 assert.equal(available.length,5,JSON.stringify(available));
 assert.equal(await directProbe(base),200);
 const onlineProbe=await p.evaluate(async probe=>{const r=await fetch(new URL(probe,location.href),{cache:"no-store"});return {ok:r.ok,body:await r.text()};},probePath);
 assert.deepEqual(onlineProbe,{ok:true,body:"QA origin reachable"});
 await c.setOffline(true);await offlineHint(p,"Before offline reload");
 await fixture.stop();await proveOffline(p,fixture,"Before offline teacher reload");
 const offlineTeacher=await p.reload();assert.ok(offlineTeacher?.ok()&&offlineTeacher.fromServiceWorker(),"offline teacher navigation served by active service worker");await proveOffline(p,fixture,"Offline teacher");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>=10);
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
 const offlineLearner=await p.goto(base+"/learner.html");assert.ok(offlineLearner?.ok()&&offlineLearner.fromServiceWorker(),"offline learner navigation served by active service worker");await proveOffline(p,fixture,"Offline learner");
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
 assert.deepEqual(errors,[]);await proveOffline(p,fixture,"Offline teacher after result import");
 console.log("Offline teacher duplicate result rejected, overlapping results refuse/confirm, two exact new results not inflated, pult and history untouched PASS; external intercepted:",external.length);
 }finally{await fixture.stop();if(b)await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
