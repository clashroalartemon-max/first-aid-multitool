"use strict";
// Usage: node tests/night-pwa-update-browser.cjs <legacy signed> <signed
// update-panel fixture> <later signed update-panel fixture>. All three roots
// are isolated local files and have independently signed, rotated keys.
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const roots=process.argv.slice(2).map(x=>path.resolve(x));
assert.equal(roots.length,3);
const records=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));
assert.equal(new Set(records.map(r=>r.key)).size,3);
const scope="/first-aid-multitool/";
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let serving=0,badWorker=false,swRequests=0,gate=null;
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(!url.pathname.startsWith(scope))return res.writeHead(404).end();
 const relative=url.pathname.slice(scope.length)||"index.html",current=serving,p=records[current].payload;
 if(relative==="sw.js"){swRequests++;if(badWorker)return res.writeHead(503).end()}
 if(relative!=="release.json"&&!Object.hasOwn(p.files,relative)&&!Object.hasOwn(p.images,relative)&&!Object.hasOwn(p.speech||{},relative))return res.writeHead(404).end();
 if(current===2&&relative==="release.json"&&gate) await gate.promise;
 const bytes=fs.readFileSync(path.join(roots[current],relative));
 res.writeHead(200,{"Content-Type":types[path.extname(relative).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"});
 res.end(bytes);
});
const panelId="#site-update-panel";
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{resolve,promise}};
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+server.address().port+scope;
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const c=await browser.newContext({serviceWorkers:"allow",viewport:{width:390,height:844},reducedMotion:"reduce"});
  const errors=[],external=[];
  c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  await c.addInitScript(()=>{window.__qaBoot=Math.random();window.__qaControllerChanges=0;navigator.serviceWorker?.addEventListener("controllerchange",()=>window.__qaControllerChanges++)});
  function watch(p){p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(15000);return p}
  const page=watch(await c.newPage());
  const version=p=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
  const phase=async(p,value)=>p.waitForFunction(v=>PP_PWA_UPDATE?.snapshot().phase===v,value,{timeout:90000});
  const controller=p=>p.waitForFunction(()=>window.__qaControllerChanges>0,null,{timeout:90000});
  const check=p=>p.locator(panelId).getByRole("button",{name:"Check for update"});
  const reload=p=>p.locator(panelId).getByRole("button",{name:"Reload page"});
  const savedJournal=JSON.stringify({version:1,sessions:[{id:"night-audit",date:"2026-12-19",group:"QA",title:"Synthetic saved class",createdAt:1,students:[{code:"QA-01",scores:[2,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]});
  await page.goto(base);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});await page.reload();
  assert.equal(await version(page),records[0].payload.version);
  assert.equal(await page.locator(panelId).count(),0);
  await page.evaluate(j=>{localStorage.setItem("pp-classroom-consent","1");localStorage.setItem("pp-classroom-v1",j);localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-progress-v1",'{"xp":12}');localStorage.setItem("pp-lang","en")},savedJournal);
  const durable=p=>p.evaluate(()=>Object.fromEntries(["pp-classroom-consent","pp-classroom-v1","pp-progress-consent","pp-progress-v1","pp-lang"].map(k=>[k,localStorage.getItem(k)])));
  const storage=await durable(page);
  serving=1;await page.reload({waitUntil:"domcontentloaded"});await controller(page);
  await page.reload();assert.equal(await version(page),records[1].payload.version);assert.deepEqual(await durable(page),storage);
  await phase(page,"unchanged");
  assert.match(await page.locator(panelId).innerText(),new RegExp("Declared version of this open copy: "+records[1].payload.version.replace(/\./g,"\\.")));
  assert.match(await page.locator(panelId+" [role=status]").innerText(),/does not guarantee/);
  await check(page).click();await phase(page,"unchanged");
  await page.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled&&document.getElementById("site-update-panel").textContent.includes("File list signature of this open copy verified"));
  assert.match(await page.locator(panelId).innerText(),/may have been cached/);
  assert.ok(!(await reload(page).isVisible()));
  const count=swRequests;
  await c.setOffline(true);await phase(page,"offline");
  assert.match(await page.locator(panelId+" [role=status]").innerText(),/offline/);
  await check(page).click();
  await page.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
  assert.equal(swRequests,count,"offline manual check must not issue a worker network update");
  assert.match(await page.locator(panelId).innerText(),/may have been cached/);
  await c.setOffline(false);await phase(page,"idle");
  badWorker=true;await check(page).click();await phase(page,"error");
  assert.match(await page.locator(panelId+" [role=status]").innerText(),/Unable to check or prepare/);
  assert.deepEqual(await durable(page),storage);
  badWorker=false;await check(page).click();await phase(page,"unchanged");
  await page.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
  console.log("PASS declared copy number, independent signature caveat, no-update wording, actual offline and failed SW request retry");

  const draft=watch(await c.newPage());
  await draft.goto(base+"feedback.html");
  await draft.locator("#fb-what").fill("Synthetic unsaved local draft");
  await draft.locator("#fb-what").blur();
  const draftBoot=await draft.evaluate(()=>window.__qaBoot);
  const exercise=watch(await c.newPage());
  await exercise.goto(base+"scenarios.html?case=s001");
  await exercise.locator("#scn-choices [data-choice]").first().waitFor();
  const caseBoot=await exercise.evaluate(()=>window.__qaBoot);
  const caseTitle=await exercise.locator("#scn-title").innerText();
  gate=defer();serving=2;
  await check(page).click();
  await phase(page,"installing");
  assert.match(await page.locator(panelId+" [role=status]").innerText(),/preparing/);
  assert.equal(await check(page).isDisabled(),true);
  assert.equal(await reload(page).isVisible(),false);
  gate.resolve();gate=null;
  for(const p of [page,draft,exercise]){
    await phase(p,"available");
    await p.locator("#site-update-notice").waitFor();
    assert.match(await p.locator(panelId+" [role=status]").innerText(),/version number can be confirmed after reloading/);
    assert.ok(!(await p.locator(panelId).innerText()).includes(records[2].payload.version));
    assert.ok(await p.locator(panelId).getByRole("button",{name:"Reload page"}).isVisible());
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.equal(await version(page),"rejected","old page must not accept new signing key");
  assert.equal(await draft.evaluate(()=>window.__qaBoot),draftBoot);
  assert.equal(await draft.locator("#fb-what").inputValue(),"Synthetic unsaved local draft");
  assert.equal(await exercise.evaluate(()=>window.__qaBoot),caseBoot);
  assert.equal(await exercise.locator("#scn-title").innerText(),caseTitle);
  assert.deepEqual(await durable(page),storage);
  draft.once("dialog",d=>d.dismiss());await reload(draft).click();
  assert.equal(await draft.locator("#fb-what").inputValue(),"Synthetic unsaved local draft");
  assert.equal(await draft.evaluate(()=>window.__qaBoot),draftBoot);
  const navigation=page.waitForNavigation();page.once("dialog",d=>d.accept());await reload(page).click();await navigation;
  assert.equal(await version(page),records[2].payload.version);
  assert.match(await page.locator(panelId).innerText(),new RegExp(records[2].payload.version.replace(/\./g,"\\.")));
  assert.equal(await page.locator("#site-update-notice").count(),0);assert.deepEqual(await durable(page),storage);
  assert.equal(await draft.locator("#fb-what").inputValue(),"Synthetic unsaved local draft");
  assert.equal(await exercise.evaluate(()=>window.__qaBoot),caseBoot);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("PASS signed lifecycle legacy→panel→later, gated real install, no false available / numerical network claim, no auto reload, explicit cancel/confirm, retained journal/draft/exercise, old pin refused new signed bytes, zero external or JS errors");
 }finally{gate?.resolve();await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
