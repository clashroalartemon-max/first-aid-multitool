"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),scope="/first-aid-multitool/",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};let fault=null,held=null,arrivals=0;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 let raw=fs.readFileSync(path.join(root,rel));if(fault?.rel===rel){
  if(fault.mode==="body")raw=Buffer.concat([raw,Buffer.from("\n<!-- SYNTHETIC tamper -->")]);
  if(fault.mode==="signature"){const bad=JSON.parse(raw),sig=Buffer.from(bad.signature,"base64");sig[0]^=1;bad.signature=sig.toString("base64");raw=Buffer.from(JSON.stringify(bad));}
 }
 const send=()=>res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(raw);
 if(fault?.mode==="hold"&&fault.rel===rel&&!held){held={res,closed:false};res.on("close",()=>held.closed=true);return;}
 arrivals++;send();
});
const wait=async(fn,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,50));}assert.fail("Timed out waiting for actual browser state");};
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+scope,total=Object.keys(rec.payload.files).length;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 async function fresh(){
  fault=null;held=null;
  const c=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:680}});
  await c.addInitScript(()=>{localStorage.setItem("pp-lang","en");window.__boot=Math.random();if(!sessionStorage.getItem("qa-auth-timeout-sentinel"))sessionStorage.setItem("qa-auth-timeout-sentinel","unchanged");});
  const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"feedback.html");
  await p.waitForFunction(()=>window.PP_TRUST&&window.PP_TRUST.sensitive);
  const marker="SYNTHETIC unsaved response";await p.locator("#fb-survey-comment").fill(marker);
  const block=p.locator("#site-trust");await block.locator("summary").click();
  const run=block.getByRole("button",{name:"Verify this page"}),full=block.getByRole("button",{name:"Verify offline package"}),status=block.locator('[role="status"]');
  const snapshot=()=>p.evaluate(()=>({boot:window.__boot,comment:document.querySelector("#fb-survey-comment").value,sentinel:sessionStorage.getItem("qa-auth-timeout-sentinel"),sensitive:PP_TRUST.sensitive}));
  return {c,p,block,run,full,status,marker,snapshot,errors};
 }
 async function healthy(x){
  const before=await x.snapshot();assert.equal(before.sensitive,true);
  await x.full.click();await wait(async()=>!(await x.full.isDisabled()),90000);
  assert.match(await x.status.textContent(),new RegExp("Signature valid. Matching files "+total+" / "+total));assert.match(await x.status.textContent(),new RegExp(rec.payload.version.replaceAll(".","\\.")));
  assert.deepEqual(await x.snapshot(),before);assert.deepEqual(x.errors,[]);
 }
 const stages=[["release.json",/Verifying signature/],["about.html",new RegExp("^0 / "+total+"$")],["css/main.css",new RegExp("^"+Math.floor(Object.keys(rec.payload.files).indexOf("css/main.css")/6)*6+" / "+total+"$")]];
 for(const [rel,expected] of stages){
  const x=await fresh(),before=await x.snapshot(),count=arrivals;fault={rel,mode:"hold"};const start=Date.now();await x.full.click();await wait(()=>!!held);
  await wait(async()=>expected.test((await x.status.textContent())||""),5000);assert.equal(await x.run.isDisabled(),true);assert.equal(await x.full.isDisabled(),true);assert.equal(held.closed,false);
  await wait(async()=>!(await x.full.isDisabled()),23000);const elapsed=Date.now()-start;assert(elapsed>=14500&&elapsed<=24000,elapsed);
  assert.equal(await x.run.isDisabled(),false);assert.match(await x.status.textContent(),/Authenticity was not confirmed: the response timed out/);assert.doesNotMatch(await x.status.textContent(),/Signature valid/);
  await wait(()=>held.closed);assert.deepEqual(await x.snapshot(),{...before,sensitive:false});assert.equal(await x.p.locator("#trust-alert").count(),1);
  assert.equal(await x.p.evaluate(async()=>{try{await PP_TRUST.authorize();return true}catch{return false}}),false);
  fault=null;
  const reload=x.p.locator("#site-update-panel").getByRole("button",{name:"Reload page"});assert.equal(await reload.isVisible(),true);let prompt=null;
  await reload.focus();x.p.once("dialog",d=>{prompt=d.message();return d.dismiss()});await x.p.keyboard.press("Enter");
  assert.match(prompt||"",/discard unsaved records/);assert.deepEqual(await x.snapshot(),{...before,sensitive:false});
  assert.equal(await x.p.evaluate(async()=>{try{await PP_TRUST.authorize();return true}catch{return false}}),false,"a healthy network alone cannot lift fail-closed state");
  console.log("PASS held",rel,"bounded",elapsed,"ms; honest progress then timeout, server closed request, no authorization, explicit reload cancellation preserves draft. Other completed requests",arrivals-count);
  if(rel==="release.json"){
   await x.p.evaluate(marker=>sessionStorage.setItem("qa-copied-draft",marker),x.marker);const nav=x.p.waitForNavigation();x.p.once("dialog",d=>d.accept());await x.p.keyboard.press("Enter");await nav;
   assert.notEqual(await x.p.evaluate(()=>window.__boot),before.boot);assert.equal(await x.p.evaluate(()=>sessionStorage.getItem("qa-copied-draft")),x.marker);
   assert.equal(await x.p.evaluate(()=>PP_TRUST.sensitive),true);if(!await x.full.isVisible())await x.block.locator("summary").click();await healthy(x);
   console.log("PASS only explicit accepted reload changes document; copied synthetic draft retained, complete healthy exact signed full verification",total,"files");
  }
  assert.deepEqual(x.errors,[]);await x.c.close();
 }
 for(const [rel,mode] of [["release.json","signature"],["about.html","body"]]){
  const x=await fresh(),before=await x.snapshot();fault={rel,mode};await x.full.click();await wait(async()=>!(await x.full.isDisabled()),20000);
  assert.match(await x.status.textContent(),/Verification failed/);assert.doesNotMatch(await x.status.textContent(),/Signature valid|timed out/);
  assert.deepEqual(await x.snapshot(),{...before,sensitive:false});assert.equal(await x.p.evaluate(async()=>{try{await PP_TRUST.authorize();return true}catch{return false}}),false);
  assert.deepEqual(x.errors,[]);await x.c.close();console.log("PASS genuine",mode,"mismatch remains fail-closed, not mislabeled as timeout");
 }
 }finally{if(held&&!held.closed&&!held.res.writableEnded)held.res.destroy();await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
