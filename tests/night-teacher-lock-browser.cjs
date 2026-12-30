"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const lessonKey="pp-teacher-lesson-plan-v1",incidentKey="pp-teacher-incidents-v1";
const raw=(p,k)=>p.evaluate(k=>localStorage.getItem(k),k);
const status=(p,id)=>p.locator(id).textContent();
async function open(p,section){
 await p.goto(base+"/teachers.html");
 await p.selectOption("#pc-jump",section);
 await p.waitForFunction(()=>document.querySelector("#tl-test").options.length>1&&!document.querySelector("#ib-save").disabled);
}
async function hold(p,k){
 await p.evaluate(k=>{window.__lockHeld=false;window.__lockRelease=null;navigator.locks.request(k,{mode:"exclusive"},()=>new Promise(resolve=>{window.__lockRelease=resolve;window.__lockHeld=true;}));},k);
 await p.waitForFunction(()=>window.__lockHeld);
}
async function pending(p,k,n){
 await p.waitForFunction(async([k,n])=>(await navigator.locks.query()).pending.filter(x=>x.name===k).length>=n,[k,n]);
}
async function release(p){await p.evaluate(()=>window.__lockRelease());}
async function download(p,selector){
 const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);
 return JSON.parse(await fs.readFile(await d.path(),"utf8"));
}
async function lockFault(p,kind){
 await p.evaluate(kind=>{
  window.__originalLocksRequest=navigator.locks.request;
  if(kind==="async")navigator.locks.request=()=>Promise.reject(new DOMException("QA async refusal","SecurityError"));
  else if(kind==="sync")navigator.locks.request=()=>{throw new DOMException("QA sync refusal","SecurityError");};
  else Object.defineProperty(navigator,"locks",{value:undefined,configurable:true});
 },kind);
}
async function restoreLock(p,kind){await p.evaluate(kind=>{if(kind==="absent")delete navigator.locks;else navigator.locks.request=window.__originalLocksRequest;},kind);}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const a=await c.newPage(),q=await c.newPage(),errors=[];for(const p of [a,q])p.on("pageerror",e=>errors.push(e.message));
 await Promise.all([open(a,"tp-lesson-builder"),open(q,"tp-lesson-builder")]);
 for(const [p,t] of [[a,"QA lesson A"],[q,"QA lesson B"]]){await p.fill("#tl-title",t);await p.click("#tl-generate");}
 await hold(a,lessonKey);
 await Promise.all([a.click("#tl-save"),q.click("#tl-save")]);await pending(a,lessonKey,2);
 for(const p of [a,q])assert.ok(await p.locator("#tl-save").isDisabled());
 await a.locator("#tl-save").dispatchEvent("click");
 assert.equal(await a.evaluate(async k=>(await navigator.locks.query()).pending.filter(x=>x.name===k).length,lessonKey),2,"double submit did not enqueue a third write");
 assert.equal(await raw(a,lessonKey),null,"both writers are queued behind the real Web Lock");
 await release(a);await Promise.all([a,q].map(p=>p.waitForFunction(()=>/План сохранён|Исходная копия не перезаписана/.test(document.querySelector("#tl-status").textContent))));
 for(const p of [a,q])await p.locator("#tl-save:enabled").waitFor();
 const saved=await raw(a,lessonKey),w=JSON.parse(saved).title;assert.ok(["QA lesson A","QA lesson B"].includes(w));
 const loser=w==="QA lesson A"?q:a, loserTitle=w==="QA lesson A"?"QA lesson B":"QA lesson A";
 assert.equal(await loser.locator("#tl-title").inputValue(),loserTitle);assert.match(await status(loser,"#tl-status"),/другой вкладке/);
 assert.equal((await download(loser,"#tl-export")).title,loserTitle);assert.equal(await raw(loser,lessonKey),saved);
 loser.once("dialog",d=>d.accept());await loser.click("#tl-load");await loser.waitForFunction(w=>document.querySelector("#tl-title").value===w&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true",w);assert.equal(await loser.locator("#tl-title").inputValue(),w);
 for(const mode of ["async","sync","absent"]){await lockFault(loser,mode);await loser.fill("#tl-title","QA lock "+mode);await loser.click("#tl-save");await loser.waitForFunction(()=>/блокировка сохранения/.test(document.querySelector("#tl-status").textContent));assert.equal(await raw(loser,lessonKey),saved);assert.equal((await download(loser,"#tl-export")).title,"QA lock "+mode);await restoreLock(loser,mode);}
 await hold(loser,lessonKey);await loser.fill("#tl-title","QA before queued edit");await loser.click("#tl-save");await pending(loser,lessonKey,1);await loser.fill("#tl-title","QA changed while waiting");await release(loser);
 await loser.waitForFunction(()=>/Черновик изменился/.test(document.querySelector("#tl-status").textContent));assert.equal(await raw(loser,lessonKey),saved);assert.equal(await loser.locator("#tl-title").inputValue(),"QA changed while waiting");
 console.log("Lesson: queued concurrent writes (only one wins), loser JSON recovery, async/sync/absent locks, edit during queued save PASS.");
 // Seed a genuine incident via the UI, then independently open two fresh tabs
 // observing exactly the same durable baseline.
 await a.selectOption("#pc-jump","tp-incident-builder");await a.fill("#ib-title","QA incident seed");await a.click("#ib-save");await a.waitForFunction(()=>document.querySelectorAll("#ib-saved .ib-saved-card").length===1);
 const seedRaw=await raw(a,incidentKey);await Promise.all([open(a,"tp-incident-builder"),open(q,"tp-incident-builder")]);
 for(const [p,t] of [[a,"QA incident A"],[q,"QA incident B"]]){await p.locator('[data-template-action="edit"]').click();await p.fill("#ib-title",t);}
 await hold(a,incidentKey);await Promise.all([a.click("#ib-save"),q.click("#ib-save")]);await pending(a,incidentKey,2);
 for(const p of [a,q]){assert.ok(await p.locator("#ib-save").isDisabled());assert.ok(await p.locator("#ib-import").isDisabled());assert.ok(await p.locator('[data-template-action="duplicate"]').isDisabled());}
 await q.locator("#ib-save").dispatchEvent("click");
 assert.equal(await q.evaluate(async k=>(await navigator.locks.query()).pending.filter(x=>x.name===k).length,incidentKey),2,"double submit did not enqueue another write");
 assert.equal(await raw(a,incidentKey),seedRaw);await release(a);
 await Promise.all([a,q].map(p=>p.waitForFunction(()=>/Шаблон сохранён|Комплект изменён в другой вкладке/.test(document.querySelector("#ib-status").textContent))));
 for(const p of [a,q])await p.locator("#ib-save:enabled").waitFor();
 const after=await raw(a,incidentKey),value=JSON.parse(after);assert.equal(value.templates.length,1);const winner=value.templates[0].title;assert.ok(["QA incident A","QA incident B"].includes(winner));
 const il=winner==="QA incident A"?q:a, it=winner==="QA incident A"?"QA incident B":"QA incident A";
 assert.equal(await il.locator("#ib-title").inputValue(),it);assert.match(await status(il,"#ib-status"),/другой вкладке/);
 assert.equal((await download(il,"#ib-export")).template.title,it);assert.equal(await raw(il,incidentKey),after);
 await open(il,"tp-incident-builder");await il.locator('[data-template-action="edit"]').click();
 for(const mode of ["async","sync","absent"]){await lockFault(il,mode);await il.fill("#ib-title","QA incident lock "+mode);await il.click("#ib-save");await il.waitForFunction(()=>/блокировка сохранения/.test(document.querySelector("#ib-status").textContent));assert.equal(await raw(il,incidentKey),after);assert.equal((await download(il,"#ib-export")).template.title,"QA incident lock "+mode);await restoreLock(il,mode);}
 await hold(il,incidentKey);await il.fill("#ib-title","QA incident before queued edit");await il.click("#ib-save");await pending(il,incidentKey,1);await il.fill("#ib-title","QA incident changed");await release(il);await il.waitForFunction(()=>/Черновик изменился/.test(document.querySelector("#ib-status").textContent));assert.equal(await raw(il,incidentKey),after);assert.equal(await il.locator("#ib-title").inputValue(),"QA incident changed");
 assert.deepEqual(errors,[]);
 console.log("Incident: queued concurrent edits (only one wins), no duplicate template, loser JSON recovery, async/sync/absent locks, edit during queued save PASS.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
