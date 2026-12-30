"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||"."),rec=JSON.parse(fs.readFileSync(path.join(root,"release.json"))),scope="/first-aid-multitool/",types={html:"text/html; charset=utf-8",js:"application/javascript; charset=utf-8",css:"text/css; charset=utf-8",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2"};let fault=null,held=null;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");if(!u.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=u.pathname.slice(scope.length)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(rec.payload.files,rel)&&!Object.hasOwn(rec.payload.images,rel)&&!Object.hasOwn(rec.payload.speech,rel))return res.writeHead(404).end();
 let raw=fs.readFileSync(path.join(root,rel));if(fault?.rel===rel&&fault.mode==="body")raw=Buffer.concat([raw,Buffer.from("\n<!-- SYNTHETIC tamper -->")]);
 const send=()=>res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store"}).end(raw);
 if(fault?.mode==="hold"&&fault.rel===rel&&!held){held={res,send,closed:false};res.on("close",()=>held.closed=true);return;}
 send();
});
const wait=async(fn,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,25));}assert.fail("Timed out waiting for actual browser state");};
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+scope;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 async function fresh(){
  fault=null;held=null;const c=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:680}});
  await c.addInitScript(()=>{localStorage.setItem("pp-lang","en");window.__boot=Math.random();});
  const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"feedback.html");
  await p.waitForFunction(()=>window.PP_TRUST&&window.PP_TRUST.sensitive);
  const field=p.locator("#fb-survey-comment"),marker="SYNTHETIC draft";await field.fill(marker);
  const block=p.locator("#site-trust");await block.locator("summary").click();
  const run=block.getByRole("button",{name:"Verify this page"}),full=block.getByRole("button",{name:"Verify offline package"}),status=block.locator('[role="status"]');
  const snapshot=()=>p.evaluate(()=>({boot:window.__boot,comment:document.querySelector("#fb-survey-comment").value,sensitive:PP_TRUST.sensitive}));
  return {c,p,field,marker,run,full,status,snapshot,errors};
 }
 const activate=async(x,button)=>{await button.focus();assert.equal(await button.evaluate(el=>document.activeElement===el),true);await x.p.keyboard.press("Enter");};
 const focused=button=>button.evaluate(el=>document.activeElement===el);
 let x=await fresh(),before=await x.snapshot();
 await activate(x,x.run);await wait(async()=>/Signature valid/.test((await x.status.textContent())||""));assert.equal(await focused(x.run),true);assert.deepEqual(await x.snapshot(),before);assert.deepEqual(x.errors,[]);await x.c.close();
 console.log("PASS successful actual keyboard page verification restores original Verify this page focus");
 x=await fresh();before=await x.snapshot();fault={rel:"feedback.html",mode:"body"};
 await activate(x,x.run);await wait(async()=>/Verification failed/.test((await x.status.textContent())||""));assert.equal(await focused(x.run),true);assert.deepEqual(await x.snapshot(),{...before,sensitive:false});assert.deepEqual(x.errors,[]);await x.c.close();
 console.log("PASS actual corrupt signed-body failure restores original keyboard trigger, trust remains fail-closed and draft intact");
 x=await fresh();before=await x.snapshot();fault={rel:"release.json",mode:"hold"};await activate(x,x.full);await wait(()=>!!held);assert.equal(await x.full.isDisabled(),true);
 await wait(async()=>/response timed out/.test((await x.status.textContent())||""),23000);assert.equal(await focused(x.full),true);await wait(()=>held.closed);
 assert.deepEqual(await x.snapshot(),{...before,sensitive:false});assert.deepEqual(x.errors,[]);await x.c.close();
 console.log("PASS actual held manifest timeout restores original Verify offline package keyboard focus, fail-closed/no draft loss");
 x=await fresh();before=await x.snapshot();fault={rel:"feedback.html",mode:"hold"};await activate(x,x.run);await wait(()=>!!held);assert.equal(await x.run.isDisabled(),true);
 await x.field.focus();assert.equal(await focused(x.field),true);await x.field.fill("SYNTHETIC changed while verifying");
 held.send();await wait(async()=>/Signature valid/.test((await x.status.textContent())||""));assert.equal(await focused(x.field),true);
 assert.deepEqual(await x.snapshot(),{...before,comment:"SYNTHETIC changed while verifying"});assert.deepEqual(x.errors,[]);await x.c.close();
 console.log("PASS actual user moved focus and edited draft during held signed-page verification; completed verification does not steal focus or alter draft");
 }finally{if(held&&!held.closed&&!held.res.writableEnded)held.res.destroy();await b?.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
