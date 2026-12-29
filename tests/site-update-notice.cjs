"use strict";
// Actual signed-tree transitions in a fresh, isolated browser profile. No live
// hosting, credentials, real participants, or user data are modified.
// Args: legacy signed tree, first signed tree containing this fix, later signed tree.
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const roots=process.argv.slice(2).map(x=>path.resolve(x));
assert.equal(roots.length,3,"Provide legacy, patched and later signed directories");
const records=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));
assert.equal(new Set(records.map(r=>r.key)).size,3);
const scope="/first-aid-multitool/";
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let serving=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(!url.pathname.startsWith(scope))return res.writeHead(404).end();
 const relative=url.pathname.slice(scope.length)||"index.html";
 const p=records[serving].payload;
 if(relative!=="release.json"&&!Object.hasOwn(p.files,relative)&&!Object.hasOwn(p.images,relative)&&!Object.hasOwn(p.speech||{},relative))return res.writeHead(404).end();
 const bytes=fs.readFileSync(path.join(roots[serving],relative));
 res.writeHead(200,{"Content-Type":types[path.extname(relative).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"});
 res.end(bytes);
});
const marker="site-update-notice";
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+server.address().port+scope;
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const errors=[];
 try{
  const c=await browser.newContext({serviceWorkers:"allow",viewport:{width:390,height:844},reducedMotion:"reduce"});
  await c.addInitScript(()=>{
    window.__updateBoot=Math.random();
    window.__controllerChanges=0;
    navigator.serviceWorker?.addEventListener("controllerchange",()=>window.__controllerChanges++);
  });
  function watch(p){p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(20000);return p}
  const home=watch(await c.newPage());
  const version=page=>page.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
  const waitController=page=>page.waitForFunction(()=>window.__controllerChanges>0,null,{timeout:90000});
  const durableJournal=JSON.stringify({version:1,sessions:[{id:"upgrade",date:"2026-12-19",group:"QA",title:"Synthetic saved class",createdAt:1,students:[{code:"QA-01",scores:[2,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]});
  await home.goto(base);
  await home.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});
  await home.reload();
  assert.equal(await version(home),records[0].payload.version);
  await home.evaluate(j=>{localStorage.setItem("pp-classroom-consent","1");localStorage.setItem("pp-classroom-v1",j);localStorage.setItem("pp-lang","en");localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-progress-v1","{\"xp\":12}")},durableJournal);
  const storageSnapshot=page=>page.evaluate(()=>Object.fromEntries(["pp-classroom-consent","pp-classroom-v1","pp-progress-consent","pp-progress-v1","pp-lang"].map(k=>[k,localStorage.getItem(k)])));
  const saved=await storageSnapshot(home);
  // Legacy JS cannot show code that it has not loaded yet. Verify real
  // service worker installation, a second user reload, and no data loss.
  serving=1;
  await home.reload({waitUntil:"domcontentloaded"});
  await waitController(home);
  assert.equal(await home.locator("#"+marker).count(),0);
  await home.reload();
  assert.equal(await version(home),records[1].payload.version);
  assert.deepEqual(await storageSnapshot(home),saved);
  assert.equal(await home.locator("#"+marker).count(),0);
  console.log("PASS legacy signed site → patched release after user reload; journal/progress/language bytes retained");

  // Actual open scenario and a temporary teacher journal under write denial.
  const exercise=watch(await c.newPage());
  await exercise.goto(base+"scenarios.html?case=s001");
  await exercise.locator("#scn-choices [data-choice]").first().waitFor();
  const beforeCase=await exercise.locator("#scn-title").innerText();
  const teacher=watch(await c.newPage());
  await teacher.addInitScript(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key){if(this===localStorage&&key==="pp-classroom-v1")throw new DOMException("Synthetic quota","QuotaExceededError");return original.apply(this,arguments)};
  });
  await teacher.goto(base+"teachers.html");
  await teacher.waitForFunction(()=>window.PP_CLASSROOM_APP);
  await teacher.locator("#pc-group").fill("QA-TEMP");
  await teacher.locator("#pc-title").fill("Temporary synthetic class");
  await teacher.locator("#pc-session-form button").click();
  await teacher.locator("#pc-student-code").fill("QA-TEMP-01");
  await teacher.locator("#pc-student-form button").click();
  await teacher.locator("#pc-score-0-0").selectOption("2");
  assert.ok(await teacher.evaluate(()=>PP_CLASSROOM_APP.isTemporary()));
  const beforeTemp=await teacher.evaluate(()=>JSON.stringify(PP_CLASSROOM_APP.getState()));
  const beforeExerciseBoot=await exercise.evaluate(()=>window.__updateBoot);
  const beforeTeacherBoot=await teacher.evaluate(()=>window.__updateBoot);
  const form=watch(await c.newPage());
  await form.goto(base+"feedback.html");
  await form.locator("#fb-what").fill("Synthetic unsaved ordinary form draft");
  await form.locator("#fb-what").blur();
  assert.equal(await form.evaluate(()=>!!document.querySelector("textarea:focus,input:focus")),false);
  const beforeFormBoot=await form.evaluate(()=>window.__updateBoot);
  // Simulate an ordinary resource failure before a genuine SW transition;
  // no server bytes or signature are modified.
  await form.evaluate(()=>{
    const resource=document.createElement("script");
    resource.integrity=document.querySelector("script[integrity]").integrity;
    document.head.appendChild(resource);
    resource.dispatchEvent(new Event("error"));resource.remove();
  });
  assert.equal(await form.evaluate(()=>PP_TRUST.sensitive),false);

  // Browser update is naturally triggered by a normal reload of the old page.
  // Other tabs are deliberately not navigated/reloaded.
  serving=2;
  await home.reload({waitUntil:"domcontentloaded"});
  for(const p of [home,exercise,teacher,form]) {
    await p.locator("#"+marker).waitFor({timeout:90000});
    assert.equal(await p.locator("#"+marker).count(),1);
    assert.match(await p.locator("#"+marker+" [role=status]").innerText(),/new site version/i);
    assert.equal(await p.locator("#"+marker+" button").innerText(),"Reload page");
    assert.equal(await p.locator("#"+marker+" button").isEnabled(),true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.equal(await exercise.evaluate(()=>window.__updateBoot),beforeExerciseBoot);
  assert.equal(await teacher.evaluate(()=>window.__updateBoot),beforeTeacherBoot);
  assert.equal(await exercise.locator("#scn-title").innerText(),beforeCase);
  assert.ok(await exercise.locator("#scn-choices [data-choice]").first().isVisible());
  assert.equal(await teacher.evaluate(()=>JSON.stringify(PP_CLASSROOM_APP.getState())),beforeTemp);
  assert.equal(await form.evaluate(()=>window.__updateBoot),beforeFormBoot);
  assert.equal(await form.locator("#fb-what").inputValue(),"Synthetic unsaved ordinary form draft");
  assert.equal(await form.evaluate(()=>PP_TRUST.sensitive),false);
  assert.deepEqual(await storageSnapshot(home),saved);
  assert.equal(await version(home),"rejected","Old page must not authorize rotated key from new manifest");
  // Dismiss intentional reload prompt in temporary journal. No loss.
  teacher.once("dialog",d=>d.dismiss());
  await teacher.locator("#"+marker+" button").click();
  assert.equal(await teacher.evaluate(()=>window.__updateBoot),beforeTeacherBoot);
  assert.equal(await teacher.evaluate(()=>JSON.stringify(PP_CLASSROOM_APP.getState())),beforeTemp);
  // Explicitly accept the reload on home only.
  const nav=home.waitForNavigation();
  home.once("dialog",d=>d.accept());
  await home.locator("#"+marker+" button").click();
  await nav;
  assert.equal(await version(home),records[2].payload.version);
  assert.equal(await home.locator("#"+marker).count(),0);
  assert.deepEqual(await storageSnapshot(home),saved);
  assert.equal(await teacher.evaluate(()=>window.__updateBoot),beforeTeacherBoot);
  assert.equal(await exercise.evaluate(()=>window.__updateBoot),beforeExerciseBoot);
  assert.equal(await form.evaluate(()=>window.__updateBoot),beforeFormBoot);
  assert.equal(await form.locator("#fb-what").inputValue(),"Synthetic unsaved ordinary form draft");
  assert.deepEqual(errors,[]);
  console.log("PASS natural controllerchange notice in home, active scenario, temporary journal and unguarded ordinary form after asset error; no auto reload, 390px fit, fail-closed old pin, cancelled unsafe reload retains temporary records, confirmed home reload verifies new version and durable bytes");
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
