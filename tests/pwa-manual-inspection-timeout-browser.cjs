"use strict";
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),release=JSON.parse(fs.readFileSync(path.join(root,"release.json")));
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};
let workerDown=true,holdNext=true,held=null,manifestGets=0,swGets=0;
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,"http://127.0.0.1").pathname.slice(1)||"index.html";
 if(rel==="sw.js"){swGets++;if(workerDown)return res.writeHead(503,{"Cache-Control":"no-store"}).end("synthetic outage");}
 if(rel!=="release.json" && !Object.hasOwn(release.payload.files,rel) && !Object.hasOwn(release.payload.images,rel) && !Object.hasOwn(release.payload.speech,rel))return res.writeHead(404).end();
 const raw=fs.readFileSync(path.join(root,rel));
 if(rel==="release.json"){manifestGets++;if(holdNext){holdNext=false;held={res,closed:false};res.on("close",()=>held.closed=true);return;}}
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(raw);
});
const wait=async(fn,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,50));}assert.fail("Timed out waiting for actual browser state");};
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 const c=await b.newContext({viewport:{width:320,height:680}});
 await c.addInitScript(()=>{localStorage.setItem("pp-lang","en");sessionStorage.setItem("pwa-timeout-sentinel","unchanged");window.__boot=Math.random();});
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"feedback.html");
 await p.waitForFunction(()=>window.PP_PWA_UPDATE?.snapshot()?.phase==="error");
 const field=p.locator("#fb-survey-comment"),marker="SYNTHETIC unsaved response";await field.fill(marker);
 const panel=p.locator("#site-update-panel"),check=panel.getByRole("button",{name:"Check for update"}),verification=panel.locator("p[aria-live]").first(),boot=await p.evaluate(()=>window.__boot);
 await check.focus();const start=Date.now();await p.keyboard.press("Enter");
 await wait(()=>!!held);await p.waitForFunction(()=>PP_PWA_UPDATE.snapshot().phase==="error");workerDown=false;
 assert.equal(await check.isDisabled(),true);assert.match(await verification.textContent(),/Checking the signature/);
 assert.equal(held.closed,false);assert.equal(manifestGets,1);
 if(process.env.QA_EXPECT_BASELINE==="1"){
  await new Promise(r=>setTimeout(r,16000));assert.equal(await check.isDisabled(),true);assert.match(await verification.textContent(),/Checking the signature/);
  console.log("BASELINE actual unfulfilled manifest fetch keeps check disabled after application deadline, despite native phase=error");return;
 }
 await wait(async()=>!(await check.isDisabled()),22000);
 const elapsed=Date.now()-start;assert(elapsed>=14500&&elapsed<=22500,elapsed);
 assert.match(await verification.textContent(),/signature was not checked: the response timed out/);assert.doesNotMatch(await verification.textContent(),/verified:/);
 assert.equal(await panel.getByRole("button",{name:"Reload page"}).isVisible(),false);
 await wait(()=>held.closed);assert.equal(manifestGets,1);
 const preserved=()=>p.evaluate(()=>({boot:window.__boot,comment:document.querySelector("#fb-survey-comment").value,sentinel:sessionStorage.getItem("pwa-timeout-sentinel"),controller:!!navigator.serviceWorker.controller}));
 assert.deepEqual(await preserved(),{boot,comment:marker,sentinel:"unchanged",controller:false});
 assert.equal(await check.evaluate(el=>document.activeElement===el),true);
 await check.click();await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==="activated",null,{timeout:90000});await wait(async()=>!(await check.isDisabled()),90000);
 assert.match(await verification.textContent(),new RegExp("verified: "+release.payload.version.replaceAll(".","\\.")));
 assert.deepEqual(await preserved(),{boot,comment:marker,sentinel:"unchanged",controller:true});assert.equal(await p.locator("#site-update-notice").count(),0);
 assert.equal(await p.evaluate(async()=>(await PP_TRUST.inspectRelease()).version),release.payload.version);assert.deepEqual(errors,[]);
 console.log("PASS actual held manual signature GET aborted after",elapsed,"ms; honest unverified status, keyboard retry retained, native install/second signature verification succeeds without replacing draft/document. HTTP",manifestGets,swGets);
 await c.close();
 }finally{if(held&&!held.closed)held.res.destroy();await b?.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
