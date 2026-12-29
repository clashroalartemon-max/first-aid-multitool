"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),crypto=require("node:crypto"),{execFileSync}=require("node:child_process");
const {chromium}=require("playwright");
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const records=roots.map(x=>JSON.parse(fs.readFileSync(path.join(x,"release.json"))));assert.notEqual(records[0].key,records[1].key);
const scope="/first-aid-multitool/",types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav",webm:"video/webm"};
let serving=0,tamper="",hits=0;const requests=[];
const server=http.createServer((req,res)=>{const url=new URL(req.url,"http://localhost");requests.push([req.method,req.url]);if(!url.pathname.startsWith(scope))return res.writeHead(404).end();
 const rel=url.pathname.slice(scope.length)||"index.html",m=records[serving].payload;if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();
 let bytes=fs.readFileSync(path.join(roots[serving],rel));if(rel===tamper){hits++;bytes=Buffer.concat([Buffer.from("window.__qaUnexpectedDependency=true;\n"),bytes])}
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(bytes);
});
const digest=b=>crypto.createHash("sha256").update(b).digest("base64");
const version=p=>p.evaluate(async()=>{try{return (await PP_TRUST.inspectRelease()).version}catch{return "rejected"}});
const phase=(p,value)=>p.waitForFunction(v=>window.PP_PWA_UPDATE?.snapshot().phase===v,value,{timeout:90000});
const snapshot=p=>p.evaluate(()=>Object.fromEntries(["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1"].map(k=>[k,localStorage.getItem(k)])));
const pdf=async p=>execFileSync("pdftotext",["-raw","-","-"],{input:await p.pdf({format:"A4"}),encoding:"utf8"});
function audioFixture(){const n=16000,raw=Buffer.alloc(44+n*2);raw.write("RIFF");raw.writeUInt32LE(raw.length-8,4);raw.write("WAVEfmt ",8);raw.writeUInt32LE(16,16);raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write("data",36);raw.writeUInt32LE(n*2,40);return {name:"QA-PRIVATE-FILE.wav",mimeType:"audio/wav",buffer:raw}}
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+scope;b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:"allow",reducedMotion:"reduce"});const errors=[],external=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
 await c.addInitScript(()=>{window.__qaBoot=Math.random();window.__qaControllers=0;navigator.serviceWorker?.addEventListener("controllerchange",()=>window.__qaControllers++)});
 const open=async(rel,i)=>{const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));const response=await p.goto(base+rel);assert.ok(response?.ok());if(i!==undefined){assert.equal(response.fromServiceWorker(),true);assert.equal(digest(await response.body()),records[i].payload.files[rel],rel+" signed navigation bytes")}return p};
 const p=await open("index.html");await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});await p.goto(base+"progress.html");await p.locator("#pp-consent-toggle").press("Space");await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1"&&!!localStorage.getItem("pp-progress-generation-v1")&&!!localStorage.getItem("pp-progress-v1"));
 await p.evaluate(()=>document.dispatchEvent(new CustomEvent("pp:scenario-complete",{detail:{id:"s031",title:"Synthetic local QA",topic:"bleed",level:2,correct:4,total:5,elapsedSeconds:12,completedAt:Date.now(),decisions:[]}})));
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-progress-v1")||"null")?.xp===12&&JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||"null")?.attempts?.some(x=>x.id==="s031"));
 const saved=await snapshot(p);assert.ok(saved["pp-progress-generation-v1"]);assert.equal(JSON.parse(saved["pp-progress-v1"]).xp,12);
 await p.goto(base+"index.html");await phase(p,"unchanged");assert.equal(await version(p),records[0].payload.version);
 const speechOld=await open("lab/speech/index.html",0),mediaOld=await open("lab/media/index.html",0),rootBoot=await p.evaluate(()=>window.__qaBoot),oldBoots=await Promise.all([speechOld,mediaOld].map(x=>x.evaluate(()=>window.__qaBoot)));
 await speechOld.locator("#actual").fill("QA-PRIVATE-OLD-SPEECH");await mediaOld.locator("#audio-words").fill("QA-PRIVATE-OLD-MEDIA");
 serving=1;await p.locator("#site-update-panel").getByRole("button",{name:"Проверить обновление"}).click();await phase(p,"available");assert.equal(await p.evaluate(()=>window.__qaBoot),rootBoot);assert.equal(await version(p),"rejected");assert.deepEqual(await snapshot(p),saved);
 for(const [i,x] of [speechOld,mediaOld].entries()){await x.waitForFunction(()=>window.__qaControllers>0);assert.equal(await x.evaluate(()=>window.__qaBoot),oldBoots[i]);}
 assert.equal(await speechOld.locator("#actual").inputValue(),"QA-PRIVATE-OLD-SPEECH");assert.equal(await mediaOld.locator("#audio-words").inputValue(),"QA-PRIVATE-OLD-MEDIA");
 const nav=p.waitForNavigation();p.once("dialog",d=>d.accept());await p.locator("#site-update-panel").getByRole("button",{name:"Обновить страницу"}).click();await nav;assert.equal(await version(p),records[1].payload.version);assert.deepEqual(await snapshot(p),saved);
 // New direct lab tabs are verified from the new cache, including offline.
 await c.setOffline(true);
 const speech=await open("lab/speech/index.html",1),media=await open("lab/media/index.html",1),room=await open("lab/room/index.html",1),bank=await open("lab/bank/index.html",1);
 assert.equal(await speech.locator("#actual").inputValue(),"");assert.equal(await media.locator("#audio-words").inputValue(),"");
 await speech.locator("#actual").fill("QA-PRIVATE-NEW-SPEECH");await speech.locator("#confirm").check();await speech.locator("#compare").click();assert.match(await speech.locator("#result").innerText(),/qa, private, new, speech/i);assert.doesNotMatch(await pdf(speech),/QA[-, ]PRIVATE/i);assert.match(await speech.locator("main").innerText(),/не медицинская оценка/);
 await media.locator("#audio-words").fill("QA-PRIVATE-NEW-MEDIA");await media.locator("#vstatic").click();assert.equal(await media.locator("#prediction").isDisabled(),false);
 await room.locator("#mode").click();await room.locator("#description").waitFor();await room.locator("#next").click();assert.match(await room.locator("#view").innerText(),/2 из 4/);await room.locator("#recall").click();await room.locator("#quiz").waitFor();
 const importMap=await room.locator('script[type=importmap]').textContent();const parsed=JSON.parse(importMap);for(const rel of ["three.module.js","three.core.js"]){const bytes=fs.readFileSync(path.join(roots[1],"lab/room",rel));assert.equal(parsed.integrity["./"+rel],"sha384-"+crypto.createHash("sha384").update(bytes).digest("base64"))}
 await bank.locator("#choice-clarify").waitFor();await bank.locator("#choice-clarify").check();await bank.locator("#submit").click();await bank.locator("#choice-current").check();await bank.locator("#submit").click();await bank.locator("#choice-clarify").check();await bank.locator("#submit").click();await bank.locator("#start-lookup").click();await bank.locator("#open-ref").click();await bank.locator("#query").fill("QA-PRIVATE-BANK-QUERY");await bank.locator("#find").click();assert.doesNotMatch(await pdf(bank),/QA-PRIVATE-BANK-QUERY/);
 const state=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));assert.doesNotMatch(state,/QA-PRIVATE-(?:OLD|NEW|BANK)/);assert.deepEqual(await snapshot(p),saved);
 // Ensure old docs preserved only in old DOM, fresh navigation gets new bytes.
 for(const [x,rel,selector] of [[speechOld,"lab/speech/index.html","#actual"],[mediaOld,"lab/media/index.html","#audio-words"]]){const r=await x.reload();assert.ok(r.fromServiceWorker());assert.equal(digest(await r.body()),records[1].payload.files[rel]);assert.equal(await x.locator(selector).inputValue(),"")}
 assert.deepEqual(await snapshot(p),saved);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(requests.every(([meth,url])=>meth==="GET"&&!/QA-PRIVATE/i.test(url)));
 console.log("PASS controlled old tabs, explicit signed root update, prior progress bytes unchanged, new lab direct routes SHA256 match .13 offline, old drafts stay only in old DOM until reload; new speech/bank PDF redacted, real room fallback and media/bank flow");
 await c.close();
 // Clean, uncontrolled direct .13 visit: modified dynamic/transitive JS bytes
 // never execute (the native worker itself remains an explicitly documented boundary).
 const fresh=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:844}});
 tamper="lab/speech/vosk.js";let x=await fresh.newPage();await x.goto(base+"lab/speech/index.html");await x.locator("#file").setInputFiles(audioFixture());await x.locator("#run").click();await x.locator("#state").getByText(/Распознать не удалось/).waitFor();assert.ok(hits>0);assert.equal(await x.evaluate(()=>!!window.__qaUnexpectedDependency),false);await x.close();
 tamper="lab/room/three.module.js";const previous=hits;x=await fresh.newPage();await x.goto(base+"lab/room/index.html");await x.waitForLoadState("networkidle");assert.ok(hits>previous);assert.equal(await x.evaluate(()=>!!window.__qaUnexpectedDependency),false);assert.ok(await x.locator("a[href='../media/panorama/index.html']").isVisible());await fresh.close();
 console.log("PASS .13 fresh direct SRI blocks modified dynamic Vosk and ESM module (manual fallback links remain)");
 }finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
