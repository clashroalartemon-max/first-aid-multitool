"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const requests=[];
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";requests.push([req.method,req.url]);if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)))});
const H="pp-learner-history-v1",J="pp-learner-checkpoint-v1";
const assignment={kind:"pp-learner-assignment",version:1,assignmentId:"qa-learner-accessibility",lessonId:"qa-lesson",groupLabel:"Г".repeat(60),title:"Т".repeat(120),briefing:"Б".repeat(600),scenarioIds:["s001","s002"],mode:"practice",createdAt:1797200000000};
const file={name:"qa-synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(assignment))};
const active=p=>p.evaluate(()=>{const e=document.activeElement;return {id:e.id,tag:e.tagName,outer:e.outerHTML.slice(0,150)}});
const snapshot=p=>p.evaluate(([h,j])=>[localStorage.getItem(h),sessionStorage.getItem(j)],[H,J]);
const press=async(p,l,k="Enter")=>{await l.focus();await p.keyboard.press(k)};
async function large(p){await p.evaluate(()=>{const elements=[...document.querySelectorAll("body,body *")],sizes=elements.map(e=>parseFloat(getComputedStyle(e).fontSize));elements.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOriginalFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px"}})})}
async function normal(p){await p.evaluate(()=>document.querySelectorAll("[data-qa-original-font]").forEach(e=>{e.style.fontSize=e.dataset.qaOriginalFont;delete e.dataset.qaOriginalFont}))}
const findings=[],observations=[];
async function layout(p,label){const data=await p.evaluate(()=>({width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,overflow:Array.from(document.querySelectorAll("main *")).filter(e=>e.getBoundingClientRect().right>321&&e.getBoundingClientRect().width>0&&!e.closest(".pp-table-wrap")).slice(0,8).map(e=>[e.id,e.className,Math.round(e.getBoundingClientRect().right),e.textContent.trim().slice(0,65),e.closest(".learner-result-export")?"export":e.closest(".mission-summary")?"summary":"other"])}));observations.push({label,...data});if(data.scroll>321||data.width>321)findings.push({label,...data})}
async function visibleTarget(p,l,label){await l.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));const data=await l.evaluate(async e=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const b=e.getBoundingClientRect(),n=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {w:b.width,h:b.height,hit:e.contains(n)||e===n,top:b.top,bottom:b.bottom,left:b.left,right:b.right,edgeHit:[.05,.5,.95].map(f=>{const x=document.elementFromPoint(b.x+b.width*f,b.y+b.height/2);return e.contains(x)||e===x})}});observations.push({label,...data});if(!data.hit||data.w<24||data.h<24)findings.push({label,...data})}
(async()=>{let b;try{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});const c=await b.newContext({viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:true});const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});await p.goto(base+"learner.html");
 const upload=p.locator("#learner-assignment-file"),code=p.locator("#learner-code"),save=p.locator("#learner-save"),start=p.locator("#learner-start"),clear=p.locator("#learner-clear"),hc=p.locator("#learner-history-clear");
 await upload.focus();await p.keyboard.press("Tab");assert.equal((await active(p)).id,"learner-code");await p.keyboard.press("Tab");assert.equal((await active(p)).id,"learner-save");
 await upload.focus();await upload.setInputFiles(file);await start.waitFor();await code.fill("QA-CODE");await p.waitForFunction(()=>!document.querySelector("#learner-start").disabled);assert.equal(await save.isChecked(),false);
 await layout(p,"assignment320");await large(p);await layout(p,"assignment320x200");await visibleTarget(p,start,"start320x200");await visibleTarget(p,clear,"clear320x200");await normal(p);
 await press(p,save,"Space");assert.equal(await save.isChecked(),true);await p.keyboard.press("Tab");assert.equal((await active(p)).id,"learner-start");
 await p.keyboard.press("Enter");await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await p.locator("#scn-choices [data-choice]").first().waitFor();await press(p,p.locator("#scn-choices [data-choice]").first());await p.locator("#scn-mission-next").waitFor();await press(p,p.locator("#scn-mission-next"))}
 const report=p.locator("[data-mission-export]");await report.waitFor();observations.push({resultFocus:await active(p)});await layout(p,"result320");await large(p);await layout(p,"result320x200");await visibleTarget(p,report,"export320x200");await normal(p);
 const [download]=await Promise.all([p.waitForEvent("download"),press(p,report)]);const receipt=JSON.parse(fs.readFileSync(await download.path(),"utf8"));assert.equal(receipt.assignmentId,assignment.assignmentId);assert.equal(receipt.studentCode,"QA-CODE");assert.deepEqual(receipt.results.map(r=>r.scenarioId),assignment.scenarioIds);assert.ok(await report.evaluate(e=>document.activeElement===e));
 await press(p,p.locator('.mission-summary a[href="learner.html"]'));await p.waitForURL(/learner\.html$/);await p.locator("#learner-history-list .learner-history-entry").waitFor();assert.ok(await save.isDisabled());assert.match(await start.innerText(),/Открыть итог/);const original=await snapshot(p);assert.ok(JSON.parse(original[0]).some(x=>x.studentCode==="QA-CODE"));
 await layout(p,"history320");await large(p);await layout(p,"history320x200");await visibleTarget(p,hc,"history-clear320x200");await normal(p);
 // Older native engines may immediately blur a focused button on a
 // disabled transition. Record that transition, not a fabricated storage
 // outcome, and verify that no transient disable happens when rows remain.
 await p.evaluate(()=>{
   const native=Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype,"disabled");
   const clear=document.getElementById("learner-history-clear");
   window.__qaClearDisabled=[];
   Object.defineProperty(clear,"disabled",{configurable:true,get(){return native.get.call(this)},set(value){
     window.__qaClearDisabled.push({value:!!value,active:document.activeElement===this});
     native.set.call(this,value);
     if(value&&document.activeElement===this)this.blur();
   }});
 });
 // Native cancel retains accepted history and focused clear.
 p.once("dialog",d=>d.dismiss());await press(p,hc);assert.deepEqual(await snapshot(p),original);assert.equal((await active(p)).id,"learner-history-clear");
 // Selective write failure leaves exact history; control should remain
 // focused or move to an explicitly useful target, not the document body.
 await p.evaluate(k=>{const native=Storage.prototype.setItem;window.__qaWrite=native;Storage.prototype.setItem=function(key,v){if(key===k)throw new DOMException("Synthetic history quota","QuotaExceededError");return native.call(this,key,v)}},H);
 p.once("dialog",d=>d.accept());await press(p,hc);assert.deepEqual(await snapshot(p),original);assert.match(await p.locator("#learner-status").innerText(),/Не удалось очистить историю/);const failedFocus=await active(p);observations.push({historyClearWriteFailureFocus:failedFocus});if(failedFocus.id!=="learner-history-clear")findings.push("history-clear-write-failure-focus-lost");assert.equal(await p.evaluate(()=>window.__qaClearDisabled.some(x=>x.value)),false,"failed clear must not transiently disable the still-available control");
 // Even when browser focus is lost independently of disabling, restore the
 // initiating clear button only when it owned focus before the operation.
 await p.evaluate(k=>{Storage.prototype.setItem=function(key,v){if(key===k){document.getElementById("learner-history-clear").blur();throw new DOMException("Synthetic history quota","QuotaExceededError");}return window.__qaWrite.call(this,key,v)}},H);
 p.once("dialog",d=>d.accept());await press(p,hc);assert.deepEqual(await snapshot(p),original);assert.equal((await active(p)).id,"learner-history-clear");
 await code.focus();p.once("dialog",d=>d.accept());await hc.evaluate(e=>e.click());assert.deepEqual(await snapshot(p),original);assert.equal((await active(p)).id,"learner-code","non-owning action must not steal focus");
 await p.evaluate(()=>Storage.prototype.setItem=window.__qaWrite);
 // Actual history deletion, no checkpoint mutation. Button disabled,
 // keyboard should be directed to an available control or heading.
 p.once("dialog",d=>d.accept());await press(p,hc);const after=await snapshot(p);assert.equal(after[0],"[]");assert.equal(after[1],original[1]);assert.equal(await hc.isDisabled(),true);const clearFocus=await active(p);observations.push({historyClearSuccessFocus:clearFocus});if(clearFocus.id!=="learner-history-title")findings.push("history-clear-success-focus-lost");
 // Completed assignment can be reopened and exported without re-adding
 // explicitly deleted history; clear cancel/accept retains correct state.
 await press(p,start);await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);await report.waitFor();assert.equal((await snapshot(p))[0],"[]");
 await press(p,p.locator('.mission-summary a[href="learner.html"]'));await p.waitForURL(/learner\.html$/);p.once("dialog",d=>d.dismiss());await press(p,clear);assert.equal((await snapshot(p))[1],after[1]);assert.equal((await active(p)).id,"learner-clear");
 p.once("dialog",d=>d.accept());await press(p,clear);assert.deepEqual(await snapshot(p),["[]",null]);assert.equal(await start.isDisabled(),true);assert.equal(await upload.isVisible(),true);assert.equal((await active(p)).id,"learner-clear");
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-CODE/.test(url)));console.log(JSON.stringify({version:m.version,observations,findings},null,2));if(process.env.PROBE_A11Y!=="1")assert.deepEqual(findings,[]);
 await c.close();
 }finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
