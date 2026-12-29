"use strict";
// Two independently signed local fixtures. Faults are synthetic and scoped to loopback.
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),path=require("node:path");
const {chromium}=require("playwright");
const training=require("./night-pwa-consented-fixture.cjs");
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const records=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));
assert.notEqual(records[0].key,records[1].key);
const scope="/first-aid-multitool/";
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let serving=0,fault="",hits=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(!url.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=url.pathname.slice(scope.length)||"index.html",p=records[serving].payload;
 if(rel!=="release.json"&&!Object.hasOwn(p.files,rel)&&!Object.hasOwn(p.images,rel)&&!Object.hasOwn(p.speech||{},rel))return res.writeHead(404).end();
 if(fault===rel){hits++;return res.writeHead(503,{"Cache-Control":"no-store","Content-Type":"text/plain"}).end("Temporary local fault")}
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"});
 res.end(fs.readFileSync(path.join(roots[serving],rel)));
});
const phase=(p,value)=>p.waitForFunction(v=>window.PP_PWA_UPDATE?.snapshot().phase===v,value,{timeout:90000});
const version=p=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
const panel=p=>p.locator("#site-update-panel");
const check=p=>panel(p).getByRole("button",{name:"Проверить обновление"});
const reload=p=>panel(p).getByRole("button",{name:"Обновить страницу"});
const boot=p=>p.evaluate(()=>window.__qaBoot);
const assertLayout=async(p,button)=>{const box=await button.boundingBox();assert.ok(box&&box.height>=44);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))};
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+scope;
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const open=async(denied=false)=>{
   const c=await b.newContext({serviceWorkers:"allow",viewport:{width:320,height:800},reducedMotion:"reduce"});
   await c.addInitScript(denied=>{
    window.__qaBoot=Math.random();
    if(denied)for(const name of ["localStorage","sessionStorage"])Object.defineProperty(window,name,{get(){throw new DOMException("Synthetic storage denied","SecurityError")}});
   },denied);
   const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
   await p.goto(base);
   return {c,p,errors,external};
  };
  // No SW on a first visit with the signed release list temporarily unavailable.
  fault="release.json";const initial=await open();const {c,p}=initial;
  try{
   await phase(p,"error");console.log("initial unavailable phase");assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),false);assert.ok(hits>0);
   await assertLayout(p,check(p));assert.ok(await check(p).isEnabled());
   const before=await boot(p);await check(p).focus();await p.keyboard.press("Enter");
   await phase(p,"error");
   await panel(p).getByText(/Не удалось отдельно подтвердить/).waitFor();assert.equal(await version(p),"rejected");
   console.log("manual manifest verification rejected");await reload(p).waitFor();p.once("dialog",d=>d.dismiss());await reload(p).click();assert.equal(await boot(p),before);
   // A 503 for a single signed asset must also reject initial precache.
   fault="scenarios/bank.json";const previousHits=hits;await check(p).click();await phase(p,"error");await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);assert.ok(hits>previousHits);console.log("partial core install rejected");
   assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),false);
   assert.deepEqual(await p.evaluate(()=>caches.keys()),[]);
   assert.equal(await boot(p),before);
   fault="";await check(p).click();console.log("repair retry clicked",await p.evaluate(()=>PP_PWA_UPDATE.snapshot()));await p.waitForFunction(()=>!!navigator.serviceWorker.controller || PP_PWA_UPDATE.snapshot().phase==="error"&&!document.querySelector("#site-update-panel button").disabled,null,{timeout:90000});console.log("after repaired retry",await p.evaluate(async()=>({state:PP_PWA_UPDATE.snapshot(),controller:!!navigator.serviceWorker.controller,regs:(await navigator.serviceWorker.getRegistrations()).map(x=>({active:x.active?.state,installing:x.installing?.state,waiting:x.waiting?.state}))})));assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),true);await phase(p,"unchanged");
   assert.equal(await version(p),records[0].payload.version);
   assert.equal(await p.locator("#site-update-notice").count(),0);
   await assertLayout(p,check(p));await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
   const saved=await training.create(p,base);
   await p.goto(base);await phase(p,"unchanged");
   await p.evaluate(()=>localStorage.setItem("qa-retained","local"));
   console.log("PASS first visit HTTP 503 manifest, incomplete signed precache, explicit recovery cancelled, online retry, 320px");
   // Update from another tab; old open document retains its own pinned signature
   // and never reloads automatically. A new deep-link opens the new signed copy.
   const oldTab=await c.newPage();await oldTab.goto(base+"teachers.html");await oldTab.waitForFunction(()=>!!navigator.serviceWorker.controller);
   const oldBoot=await boot(oldTab),firstBoot=await boot(p);
   serving=1;await check(p).click();await phase(p,"available");await phase(oldTab,"available");
   assert.equal(await boot(oldTab),oldBoot);assert.equal(await boot(p),firstBoot);assert.equal(await version(oldTab),"rejected");
   const deep=await c.newPage();await deep.goto(base+"search.html?q="+encodeURIComponent("турникет"));
   await deep.locator('.study-links a[href="scenarios.html?case=k06"]').waitFor();
   assert.equal(await version(deep),records[1].payload.version);await c.setOffline(true);
   await deep.locator('.study-links a[href="scenarios.html?case=k06"]').click();
   await deep.locator("[data-choice]").first().waitFor();assert.equal(await version(deep),records[1].payload.version);
   assert.equal(await deep.evaluate(()=>localStorage.getItem("qa-retained")),"local");
   assert.deepEqual(await training.snapshot(deep),saved,"the consented training and teacher journals survive the two-tab deep-link update");
   assert.deepEqual(initial.errors,[]);assert.deepEqual(initial.external,[]);
   console.log("PASS other-tab update, old document pinned/not reloaded, new deep-link and subsequent scenario offline");
  }finally{await c.close()}
  // Storage blocked independently from CacheStorage, no identity or consent
  // fallback, safe update controls must still work without reloading.
  const denied=await open(true);
  try{
   await denied.p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});await phase(denied.p,"unchanged");await assertLayout(denied.p,check(denied.p));
   assert.equal(await version(denied.p),records[1].payload.version);
   const before=await boot(denied.p);await check(denied.p).click();await phase(denied.p,"unchanged");
   await panel(denied.p).getByText(/Подпись списка открытой копии подтверждена/).waitFor();
   assert.equal(await boot(denied.p),before);assert.deepEqual(denied.external,[]);
   assert.deepEqual(denied.errors,[],"First page must not throw unhandled errors when Web Storage is denied");
   console.log("PASS first visit Local/SessionStorage denied, signed install/check, 320px controls and no JS errors");
  }finally{await denied.c.close()}
 } finally {if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
