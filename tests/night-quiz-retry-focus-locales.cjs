"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
let fault=null,gate=null;
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();const bytes=fs.readFileSync(path.join(root,rel));if(fault&&rel.endsWith(fault))return res.writeHead(503,{"Cache-Control":"no-store"}).end("temporary fault");const send=()=>res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(bytes);if(gate&&rel===gate.path){const g=gate;g.arrival();g.wait.then(send);return}send()});
function hold(rel){let arrival,release;const seen=new Promise(r=>arrival=r),wait=new Promise(r=>release=r);gate={path:rel,arrival,wait};return {seen,release(){gate=null;release()}}}
const active=p=>p.evaluate(()=>document.activeElement);
async function exactFocus(locator){assert.ok(await locator.evaluate(x=>document.activeElement===x))}
async function enter(p,l){await l.focus();await p.keyboard.press("Enter")}
(async()=>{let b;try{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});
for(const lang of ["ru","en","zh"]){const c=await b.newContext({viewport:{width:320,height:640},serviceWorkers:"block",reducedMotion:"reduce"});await c.addInitScript(lang=>localStorage.setItem("pp-lang",lang),lang);const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
 // Fresh initial load does not move focus to a builder or file input.
 await p.goto(base+"tests.html");await p.locator("#generate").waitFor();assert.equal(await p.evaluate(()=>document.activeElement.tagName),"BODY");
 fault="tests/index.json";await p.goto(base+"tests.html");const retry=p.locator("#test-list button");await retry.waitFor();await enter(p,retry);await p.waitForFunction(()=>!document.querySelector("#test-list button").hasAttribute("aria-disabled")&&!document.querySelector("#test-list button").disabled&&!!document.querySelector("#test-list .notice.danger:not([hidden])"));await exactFocus(retry);
 fault=null;await enter(p,retry);await p.locator("#generate").waitFor();await exactFocus(p.locator("#builder h2"));await p.keyboard.press("Tab");assert.ok(await p.evaluate(()=>document.activeElement.closest("#builder")!==null));
 // A user who moves to a real link while the retry's index response is held
 // should retain that focus after the bank finishes loading.
 fault="tests/index.json";await p.goto(base+"tests.html");await retry.waitFor();fault=null;let g=hold((lang==="ru"?"":lang+"/")+"tests/index.json");await enter(p,retry);await g.seen;const skip=p.locator(".skip-link");await skip.focus();g.release();await p.locator("#generate").waitFor();await exactFocus(skip);
 // Learner retry without a file returns focus to the upload control rather
 // than a disabled Start; if the user moves elsewhere, never steal focus.
 fault="scenarios/index.json";await p.goto(base+"learner.html");const lr=p.locator("#learner-retry");await lr.waitFor();await enter(p,lr);await p.waitForFunction(()=>!document.getElementById("learner-retry").hidden&&!document.getElementById("learner-retry").hasAttribute("aria-disabled"));await exactFocus(lr);fault=null;await enter(p,lr);await p.waitForFunction(()=>document.activeElement===document.querySelector("#learner-assignment-file"));await exactFocus(p.locator("#learner-assignment-file"));
 fault="scenarios/index.json";await p.goto(base+"learner.html");await lr.waitFor();await p.locator("#learner-assignment-file").setInputFiles({name:"qa-localized-retry.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({kind:"pp-learner-assignment",version:1,assignmentId:"qa-retry",title:"Synthetic QA",briefing:"QA",scenarioIds:["s001","s002"],mode:"practice",createdAt:1797200000000}))});await p.locator("#learner-assignment-preview").waitFor();fault=null;g=hold((lang==="ru"?"":lang+"/")+"scenarios/index.json");await enter(p,lr);await g.seen;await p.locator("#learner-code").focus();g.release();await p.locator("#learner-start:enabled").waitFor();await exactFocus(p.locator("#learner-code"));
 if(lang==="ru"){
  fault=null;await p.goto(base+"tests.html?set=1");await p.locator("#pane-quiz").waitFor();await exactFocus(p.locator("#pane-quiz .quiz-head"));
  fault="tests/index.json";await p.goto(base+"tests.html?set=1");await retry.waitFor();fault=null;g=hold("tests/index.json");await enter(p,retry);await g.seen;await skip.focus();g.release();await p.locator("#pane-quiz").waitFor();await exactFocus(skip);
  console.log("PASS deep-link quiz still starts; focused outside control not stolen on delayed retry");
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await c.close();console.log("PASS",lang,"320px retry failure, meaningful success, Tab order, and user-moved focus preserved, initial load unchanged");
}
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
