"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)))});
const key=["pp-learner-assignment-v1","pp-learner-checkpoint-v1","pp-learner-code-v1","pp-learner-save","pp-learner-history-v1","pp-progress-v1","pp-progress-consent","pp-adaptive-learning-v1"];
const raw=p=>p.evaluate(keys=>({local:keys.map(k=>localStorage.getItem(k)),session:keys.map(k=>sessionStorage.getItem(k)),events:window.__qaEvents}),key);
const empty={local:key.map(()=>null),session:key.map(()=>null),events:[]};
const valid={kind:"pp-learner-assignment",version:1,assignmentId:"qa-strict",lessonId:"qa-lesson",groupLabel:"QA",title:"QA synthetic title",briefing:"QA synthetic details",scenarioIds:["s001","s002"],mode:"practice",createdAt:1797200000000};
const json=JSON.stringify(valid);
const fixtures=[
 ["plain duplicate key",Buffer.from(json.replace('"assignmentId":','"assignmentId":"qa-first","assignmentId":')),false],
 ["duplicate escaped key",Buffer.from(json.replace('"assignmentId":','"\\u0061ssignmentId":"qa-first","assignmentId":')),false],
 ["duplicate mode invalid then valid",Buffer.from(json.replace('"mode":','"mode":"unknown","mode":')),false],
 ["invalid UTF8 in title",Buffer.concat([Buffer.from(json.slice(0,json.indexOf("QA synthetic title"))),Buffer.from([0xc0,0xaf]),Buffer.from(json.slice(json.indexOf("QA synthetic title")+2))]),false],
 ["truncated UTF8 in title",Buffer.concat([Buffer.from(json.slice(0,json.indexOf("QA synthetic title"))),Buffer.from([0xe2,0x82]),Buffer.from(json.slice(json.indexOf("QA synthetic title")+2))]),false],
 ["invalid JSON",Buffer.from("{bad"),false],
 ["repeated BOM",Buffer.concat([Buffer.from([0xef,0xbb,0xbf,0xef,0xbb,0xbf]),Buffer.from(json)]),false],
 ["nonobject / nested unknown",Buffer.from(json.replace('"briefing":"QA synthetic details"','"briefing":{"a":1,"a":2}')),false],
 ["duplicate private field",Buffer.from(json.replace('{"kind"','{"QA-PRIVATE-KEY":"secret","QA-PRIVATE-KEY":"other","kind"')),false],
 ["empty",Buffer.alloc(0),false],
 ["oversize",Buffer.alloc(20001,0x20),false],
 ["exact size valid",Buffer.concat([Buffer.from(json),Buffer.alloc(20000-Buffer.byteLength(json),0x20)]),true],
 ["compact valid",Buffer.from(json),true],
 ["pretty/reordered valid",Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(valid).reverse()),null,2)),true],
 ["single BOM valid",Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from(json)]),true],
 ["escaped unique field valid",Buffer.from(json.replace('"assignmentId"','"\\u0061ssignmentId"')),true],
 ["escaped quote/value valid",Buffer.from(JSON.stringify({...valid,title:"QA synthetic \"quoted\" { }, : \u4e2d\u6587",briefing:"QA\\n details"})),true],
];
const asFile=(bytes,name="qa-synthetic.json")=>({name,mimeType:"application/json",buffer:bytes});
(async()=>{let b;try{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});const c=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:640},reducedMotion:"reduce"});await c.addInitScript(()=>{window.__qaEvents=[];for(const event of ["pp:scenario-complete","pp:test-complete"])document.addEventListener(event,()=>window.__qaEvents.push(event));const read=File.prototype.arrayBuffer,txt=File.prototype.text;window.__qaReadBytes=0;window.__qaReadText=0;File.prototype.arrayBuffer=function(){window.__qaReadBytes++;return read.call(this)};File.prototype.text=function(){window.__qaReadText++;return txt.call(this)}});const p=await c.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
 const actual=[];
 for(const [label,bytes,expected] of fixtures){await p.goto(base+"learner.html");await p.locator("#learner-code").fill("QA-CODE");await p.locator("#learner-assignment-file").setInputFiles(asFile(bytes));await p.waitForFunction(()=>document.querySelector("#learner-status").textContent.trim()!=="");
  // Catalog load can complete after file decoding; for valid candidates wait
  // for Start or an explicit rejection, not a transient loading state.
  await p.waitForFunction(()=>document.querySelector("#learner-status").dataset.state==="error"||!document.querySelector("#learner-start").disabled);
  const accepted=await p.locator("#learner-start").isEnabled(),preview=await p.locator("#learner-assignment-preview").isVisible(),status=await p.locator("#learner-status").innerText();assert.equal(preview,accepted);assert.deepEqual(await raw(p),empty);const reads=await p.evaluate(()=>({bytes:window.__qaReadBytes,text:window.__qaReadText}));if(label==="oversize"||label==="empty")assert.deepEqual(reads,{bytes:0,text:0});if(!expected)assert.doesNotMatch(status,/QA-PRIVATE-KEY|QA synthetic title/);actual.push({label,expected,accepted,status,reads});}
 console.log(JSON.stringify({version:m.version,actual},null,2));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const mismatches=actual.filter(x=>x.accepted!==x.expected);if(process.env.PROBE_JSON!=="1"){assert.deepEqual(mismatches,[]);assert.ok(actual.filter(x=>!["oversize","empty"].includes(x.label)).every(x=>x.reads.bytes===1&&x.reads.text===0));}
 if(process.env.PROBE_JSON!=="1"){
  // Exact length mismatch (synthetic browser failure) rejects before preview.
  await p.goto(base+"learner.html");await p.evaluate(()=>{const native=File.prototype.arrayBuffer;File.prototype.arrayBuffer=async function(){const bytes=await native.call(this);return this.name==="QA-TRUNCATED-READ.json"?bytes.slice(0,-1):bytes}});await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from(json),"QA-TRUNCATED-READ.json"));await p.waitForFunction(()=>document.querySelector("#learner-status").dataset.state==="error");assert.equal(await p.locator("#learner-start").isDisabled(),true);assert.match(await p.locator("#learner-status").innerText(),/целиком/);assert.deepEqual(await raw(p),empty);
  // User can supersede or clear a pending real read; releasing late bytes
  // must not resurrect an assignment or overwrite a more recent valid one.
  await p.goto(base+"learner.html");await p.evaluate(()=>{const native=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){const f=this;if(!/^QA-HOLD/.test(f.name))return native.call(f);return new Promise(resolve=>{window.__qaRelease=resolve}).then(()=>native.call(f)).finally(()=>{window.__qaLateDone=true})}});
  await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from(json),"QA-HOLD-VALID.json"));await p.waitForFunction(()=>typeof window.__qaRelease==="function");await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from("{bad"),"QA-NEW-BAD.json"));await p.waitForFunction(()=>document.querySelector("#learner-status").dataset.state==="error");await p.evaluate(()=>window.__qaRelease());await p.waitForFunction(()=>window.__qaLateDone===true);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await p.locator("#learner-assignment-preview").isVisible(),false);assert.equal(await p.locator("#learner-start").isDisabled(),true);assert.deepEqual(await raw(p),empty);
  await p.evaluate(()=>{window.__qaRelease=null;window.__qaLateDone=false});await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from("{bad"),"QA-HOLD-BAD.json"));await p.waitForFunction(()=>typeof window.__qaRelease==="function");const replacement={...valid,title:"QA replacement valid"};await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from(JSON.stringify(replacement)),"QA-NEW-VALID.json"));await p.locator("#learner-start:enabled").waitFor();await p.evaluate(()=>window.__qaRelease());await p.waitForFunction(()=>window.__qaLateDone===true);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.match(await p.locator("#learner-assignment-preview").innerText(),/QA replacement valid/);assert.equal(await p.locator("#learner-start").isEnabled(),true);assert.deepEqual(await raw(p),empty);
  await p.evaluate(()=>{window.__qaRelease=null;window.__qaLateDone=false});await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.from(json),"QA-HOLD-CLEAR.json"));await p.waitForFunction(()=>typeof window.__qaRelease==="function");await p.locator("#learner-clear").click();await p.evaluate(()=>window.__qaRelease());await p.waitForFunction(()=>window.__qaLateDone===true);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.equal(await p.locator("#learner-assignment-preview").isVisible(),false);assert.equal(await p.locator("#learner-start").isDisabled(),true);assert.deepEqual(await raw(p),empty);
  // Existing legitimate assignment, preserved Unicode/single BOM, executes
  // actual two-case scenario journey and exports the matching report.
  await p.locator("#learner-assignment-file").setInputFiles(asFile(Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from(JSON.stringify(valid,null,2))])));await p.locator("#learner-code").fill("QA-CODE");await p.locator("#learner-start:enabled").waitFor();assert.equal(await p.locator("#learner-save").isChecked(),false);await p.locator("#learner-start").click();await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);for(let i=0;i<2;i++){await p.locator("#scn-choices [data-choice]").first().click();await p.locator("#scn-mission-next").click()}
  const [download]=await Promise.all([p.waitForEvent("download"),p.locator('[data-mission-export="1"]').click()]);const result=JSON.parse(fs.readFileSync(await download.path(),"utf8"));assert.equal(result.assignmentId,valid.assignmentId);assert.equal(result.studentCode,"QA-CODE");assert.deepEqual(result.results.map(r=>r.scenarioId),valid.scenarioIds);assert.deepEqual((await raw(p)).local,empty.local);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("PASS exact read length, obsolete valid/invalid reads, clear during read, actual 2-case report and no history/XP without consent");
 }
 await c.close();
 }finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
