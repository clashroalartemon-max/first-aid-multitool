"use strict";
// Real failed worker installation/retry and persistent offline cold start.
// Only two independently signed, isolated local fixtures; never a live site.
const assert=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),os=require("node:os"),path=require("node:path");
const {chromium}=require("playwright");
const training=require("./night-pwa-consented-fixture.cjs");
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const records=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));
assert.notEqual(records[0].key,records[1].key);
const prefix=i=>fs.readFileSync(path.join(roots[i],"sw.js"),"utf8").match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
assert.equal(prefix(0),prefix(1),"Exercise a normal same-prefix, rotated-key release");
const scope="/first-aid-multitool/";
const keys=records.map((r,i)=>prefix(i)+"-first-aid-"+scope+"-"+r.key.slice(-25));
const sibling=prefix(0)+"-first-aid-/unrelated-scope/-"+records[0].key.slice(-25);
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let serving=0,corruption=null,alteredManifest=0,alteredAsset=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(!url.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=url.pathname.slice(scope.length)||"index.html",r=records[serving],p=r.payload;
 if(rel!=="release.json"&&!Object.hasOwn(p.files,rel)&&!Object.hasOwn(p.images,rel)&&!Object.hasOwn(p.speech||{},rel))return res.writeHead(404).end();
 let bytes=fs.readFileSync(path.join(roots[serving],rel));
 if(serving===1&&corruption==="manifest"&&rel==="release.json"){
   const changed=JSON.parse(bytes),sig=Buffer.from(changed.signature,"base64");
   sig[0]^=1;changed.signature=sig.toString("base64");bytes=Buffer.from(JSON.stringify(changed));alteredManifest++;
 }
 if(serving===1&&corruption==="asset"&&rel==="css/main.css"){
   // Preserve a successful HTTP response and valid CSS while changing bytes.
   bytes=Buffer.concat([bytes,Buffer.from("\n/* synthetic bad signed asset */\n")]);alteredAsset++;
 }
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"});res.end(bytes);
});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"pp-signed-install-fault-"));
const launch=offline=>chromium.launchPersistentContext(dir,{headless:true,offline,args:["--no-sandbox"],reducedMotion:"reduce",viewport:{width:390,height:844}});
const phase=(p,value)=>p.waitForFunction(v=>PP_PWA_UPDATE?.snapshot().phase===v,value,{timeout:90000});
const version=p=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
const checkButton=p=>p.locator("#site-update-panel").getByRole("button",{name:"Check for update"});
const reloadButton=p=>p.locator("#site-update-panel").getByRole("button",{name:"Reload page"});
// A browser may begin a clean background retry while the native button is
// still waiting to be clicked. Only a genuinely new controller can satisfy
// this alternative; a disabled button or phase alone is never success.
async function cleanRetry(p){
  const end=Date.now()+90000;
  const state=()=>p.evaluate(async()=>{
    const controller=navigator.serviceWorker.controller,reg=await navigator.serviceWorker.getRegistration();
    const info=PP_PWA_UPDATE.snapshot();
    return {phase:info.phase,busy:info.busy,disabled:document.querySelector("#site-update-panel button").disabled,
      changed:!!controller&&controller!==window.__qaOldController,
      active:!!controller&&controller===reg?.active&&controller.state==="activated",
      pending:!!(reg?.installing||reg?.waiting),notice:!!document.querySelector("#site-update-notice")};
  });
  async function requireActivated(){
    // Poll the awaited async registration snapshot in Node, so a browser
    // predicate resolving to false cannot accidentally count as a truthy Promise.
    const deadline=Date.now()+90000;
    while(Date.now()<deadline){
      const accepted=await state();
      if(accepted.phase==="available"&&accepted.changed&&accepted.active&&accepted.notice)return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.fail("Available must correspond to an actual replaced controller and notice: "+JSON.stringify(await state()));
  }
  while(Date.now()<end){
    const before=await state();
    if(before.phase==="available"){
      await requireActivated();
      console.log("Clean background installation already activated before manual retry");return;
    }
    if(!before.disabled&&!before.busy&&!before.changed){
      try{await checkButton(p).click({timeout:1000});}
      catch(error){if(error.name!=="TimeoutError")throw error;continue;}
      await phase(p,"available");
      await requireActivated();return;
    }
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.fail("Clean retry did not yield an actual replacement: "+JSON.stringify(await state()));
}
(async()=>{
 let c;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base="http://127.0.0.1:"+server.address().port+scope;
  c=await launch(false);
  await c.addInitScript(()=>window.__qaBoot=Math.random());
  const p=await c.newPage(),errors=[],external=[];
  p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  await p.goto(base);
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});
  await training.create(p,base);
  await p.evaluate(async key=>{await caches.open(key);localStorage.setItem("pp-lang","en")},sibling);
  await p.goto(base);await phase(p,"unchanged");assert.equal(await version(p),records[0].payload.version);
  const snapshot=async()=>({...await training.snapshot(p),language:await p.evaluate(()=>localStorage.getItem("pp-lang"))});
  const saved=await snapshot(),oldBoot=await p.evaluate(()=>window.__qaBoot);
  await p.evaluate(()=>window.__qaOldController=navigator.serviceWorker.controller);
  serving=1;
  for(const fault of ["manifest","asset"]){
   corruption=fault;
   await checkButton(p).click();await phase(p,"error");
   await p.waitForFunction(()=>!document.querySelector("#site-update-panel button").disabled);
   assert.equal(await version(p),records[0].payload.version);
   assert.equal(await p.evaluate(()=>window.__qaBoot),oldBoot);
   assert.equal(await p.locator("#site-update-notice").count(),0);
   assert.ok(!(await reloadButton(p).isVisible()),"A failed install must not be presented as available");
   const cacheNames=await p.evaluate(()=>caches.keys());
   assert.ok(cacheNames.includes(keys[0]));assert.ok(cacheNames.includes(sibling));
   assert.ok(!cacheNames.includes(keys[1]),"The failed new cache must be discarded");
   assert.deepEqual(await snapshot(),saved);
   console.log("Rejected new",fault,"while old signed worker, unrelated cache and data remained intact");
  }
  assert.ok(alteredManifest>0&&alteredAsset>0,"Both deliberate install failures must have reached the server");
  corruption=null;
  await cleanRetry(p);
  assert.equal(await version(p),"rejected");
  assert.equal(await p.evaluate(()=>window.__qaBoot),oldBoot);
  assert.deepEqual(await snapshot(),saved);
  assert.deepEqual((await p.evaluate(()=>caches.keys())).sort(),[keys[1],sibling].sort());
  const nav=p.waitForNavigation();
  p.once("dialog",d=>d.accept());await reloadButton(p).click();await nav;
  assert.equal(await version(p),records[1].payload.version);assert.deepEqual(await snapshot(),saved);
  assert.deepEqual((await p.evaluate(()=>caches.keys())).sort(),[keys[1],sibling].sort());
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await c.close();c=null;await new Promise(r=>server.close(r));
  c=await launch(true);const cold=await c.newPage();await c.setOffline(true);
  const response=await cold.goto(base+"scenarios.html");
  assert.ok(response?.ok()&&response.fromServiceWorker());
  await cold.locator("#scn-list [data-open]").first().waitFor();assert.match(await cold.locator("#scn-count").innerText(),/500/);
  assert.equal(await cold.locator("html").getAttribute("lang"),"en");assert.equal(await version(cold),records[1].payload.version);
  const teachers=await cold.goto(base+"teachers.html");
  assert.ok(teachers?.ok()&&teachers.fromServiceWorker());
  await cold.locator("#pc-score-0-0").waitFor({state:"attached"});
  assert.equal(await cold.inputValue("#pc-score-0-0"),"2");
  assert.deepEqual(await training.snapshot(cold),Object.fromEntries(Object.entries(saved).filter(([k])=>k!=="language")));
  assert.equal(await cold.evaluate(async()=>fetch("night-qa-fresh-network-probe.txt",{cache:"no-store"}).then(()=>true,()=>false)),false);
  console.log("PASS successful retry, explicit trusted reload, only current/sibling caches retained, persistent cold offline scenario catalog and journal with real server stopped");
 }finally{if(c)await c.close();if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
