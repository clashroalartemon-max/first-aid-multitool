"use strict";
// Actual local Chromium, signed fixture, synthetic silence only.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{execFileSync}=require("node:child_process"),os=require("node:os");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let deny="",gate=null,requests=[],workerHits=0,partHits=0;
const server=http.createServer(async(req,res)=>{
 const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";
 requests.push([req.method,req.url]);
 if(rel==="lab/speech/worker.js")workerHits++;
 if(/^lab\/speech\/ru022-\d\d\.bin$/.test(rel))partHits++;
 if(gate&&gate.path===rel){gate.arrived();await gate.promise}
 if(deny===rel)return res.writeHead(503,{"Content-Type":"text/plain","Cache-Control":"no-store"}).end("Synthetic unavailable asset");
 if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)));
});
const newGate=path=>{let resolve,arrived;const promise=new Promise(r=>resolve=r),seen=new Promise(r=>arrived=r);return{path,promise,seen,arrived,resolve}};
function audioFixture(){
 const n=16000,raw=Buffer.alloc(44+n*2);
 raw.write("RIFF");raw.writeUInt32LE(raw.length-8,4);raw.write("WAVEfmt ",8);raw.writeUInt32LE(16,16);raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);
 raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write("data",36);raw.writeUInt32LE(n*2,40);
 return{name:"QA-PRIVATE-FILENAME.wav",mimeType:"audio/wav",buffer:raw};
}
async function large(p){
 await p.evaluate(()=>{const els=[...document.querySelectorAll("body,body *")],sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));els.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOldFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px"}})});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.body).fontSize),"32px");
}
async function normal(p){await p.evaluate(()=>document.querySelectorAll("[data-qa-old-font]").forEach(e=>{e.style.fontSize=e.dataset.qaOldFont;delete e.dataset.qaOldFont}))}
async function layout(p){const size=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));assert.ok(size.scroll<=size.viewport+1,JSON.stringify(size));}
async function press(p,sel,key="Enter"){await p.locator(sel).focus();await p.keyboard.press(key)}
const state=p=>p.evaluate(()=>({local:Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]),session:Object.keys(sessionStorage).map(k=>[k,sessionStorage.getItem(k)])}));
const ready=p=>p.waitForFunction(()=>!document.querySelector("#run").disabled);
const noDraft=async p=>{assert.equal(await p.locator("#actual").inputValue(),"");assert.equal(await p.locator("#result").innerText(),"");assert.equal(await p.locator("#confirm").isChecked(),false);assert.equal(await p.locator("#draft").isVisible(),false);assert.equal(await p.locator("#player").isVisible(),false);assert.equal(await p.locator("#file").evaluate(e=>e.files.length),0)};
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"lab-ux-"));
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const c=await b.newContext({viewport:{width:320,height:800},serviceWorkers:"block",reducedMotion:"reduce"});
  const JS=[],external=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  await c.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(/^webgl/i.test(type))return null;return orig.call(this,type,...args)}});
  const speech=await c.newPage();speech.on("pageerror",e=>JS.push(e.message));await speech.goto(base+"lab/speech/index.html");
  const before=await state(speech);await large(speech);await layout(speech);
  await speech.locator("#actual").fill("QA-SECRET-TRANSCRIPT");
  await press(speech,"#confirm","Space");await press(speech,"#compare");
  assert.match(await speech.locator("#result").innerText(),/qa, secret, transcript/i);await layout(speech);
  assert.match(await speech.locator("main").innerText(),/не медицинская оценка.*Оценку навыка даёт преподаватель/s);
  await normal(speech);
  const pdf=path.join(temp,"speech.pdf");await speech.pdf({path:pdf,format:"A4"});const text=execFileSync("pdftotext",[pdf,"-"],{encoding:"utf8"});
  assert.doesNotMatch(text,/qa[-, ]secret|qa[-, ]private[-, ]filename|подтверждённый текст/i,"ordinary printout must not reveal transient transcript/result/file name");
  assert.match(text,/Расслышать числа и названия/,"instructions remain printable");
  assert.deepEqual(await state(speech),before);
  await press(speech,"#clear");await noDraft(speech);
  console.log("PASS speech keyboard manual comparison, honest grading text, 200% text within 320px, print excludes transient record, clear/no persistent learner storage");
  // Library unavailable; clear during a delayed download cannot publish a stale result.
  gate=newGate("lab/speech/vosk.js");const delayed=gate;
  await speech.locator("#file").setInputFiles(audioFixture());await ready(speech);await press(speech,"#run");await delayed.seen;
  await press(speech,"#clear");await noDraft(speech);delayed.resolve();gate=null;
  await speech.waitForFunction(()=>typeof window.Vosk?.Model==="function",null,{timeout:30000});
  assert.equal(workerHits,0,"cancelled generation must not start the recognizer after late library load");
  assert.match(await speech.locator("#state").innerText(),/очищены/);
  console.log("PASS explicit cancel while library response delayed, late response cannot launch worker");
  // Worker and model failures independently: typed text survives, manual retry
  // available, then a real valid model retry is cancellable while in flight.
  await speech.locator("#file").setInputFiles(audioFixture());await ready(speech);
  await speech.locator("#actual").fill("QA-KEEP-MANUAL");
  deny="lab/speech/worker.js";
  speech.once("dialog",d=>d.accept());await press(speech,"#run");
  await speech.locator("#state").getByText(/Распознать не удалось/).waitFor({timeout:30000});await ready(speech);
  assert.equal(await speech.locator("#actual").inputValue(),"QA-KEEP-MANUAL");assert.equal(await speech.locator("#actual").isEnabled(),true);
  deny="lab/speech/ru022-00.bin";
  speech.once("dialog",d=>d.accept());await press(speech,"#run");
  await speech.locator("#state").getByText(/Распознать не удалось/).waitFor({timeout:45000});await ready(speech);
  assert.equal(await speech.locator("#actual").inputValue(),"QA-KEEP-MANUAL");assert.ok(partHits>0);
  deny="";gate=newGate("lab/speech/ru022-00.bin");const modelGate=gate;
  speech.once("dialog",d=>d.accept());await press(speech,"#run");await modelGate.seen;
  await press(speech,"#clear");await noDraft(speech);modelGate.resolve();gate=null;
  assert.match(await speech.locator("#state").innerText(),/очищены/);
  await speech.locator("#file").setInputFiles(audioFixture());await ready(speech);await press(speech,"#run");
  await speech.waitForFunction(()=>document.querySelector("#state").textContent.includes("Распознавание на устройстве") ||
    /Короткая реплика|Черновик готов|Распознать не удалось/.test(document.querySelector("#state").textContent),null,{timeout:240000});
  await ready(speech);
  assert.match(await speech.locator("#state").innerText(),/Короткая реплика не распознана|Черновик готов/);
  await press(speech,"#clear");await noDraft(speech);assert.deepEqual(await state(speech),before);
  // IndexedDB may legitimately keep model resources. Inspect database/store
  // key metadata only (not the model contents or any real user files).
  const dbKeys=await speech.evaluate(async()=>{
    if(!indexedDB.databases)return {supported:false,keys:[]};
    const keys=[];
    for(const info of await indexedDB.databases()){
      if(!info.name)continue;
      const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(info.name);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
      try{
        keys.push(info.name);
        for(const store of Array.from(db.objectStoreNames)){
          keys.push(store);
          const items=await new Promise((resolve,reject)=>{const request=db.transaction(store,"readonly").objectStore(store).getAllKeys();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
          keys.push(...items.map(String));
        }
      }finally{db.close()}
    }
    return {supported:true,keys};
  });
  assert.ok(dbKeys.supported);assert.doesNotMatch(dbKeys.keys.join("\n"),/QA-(?:SECRET|PRIVATE|KEEP)/i);
  console.log("IndexedDB model key metadata",dbKeys.keys.length,"entries, no synthetic learner markers");
  // Printing after choosing a private-like file name is equally constrained.
  await speech.locator("#file").setInputFiles(audioFixture());await ready(speech);
  const pdf2=path.join(temp,"speech-file.pdf");await speech.pdf({path:pdf2,format:"A4"});const text2=execFileSync("pdftotext",[pdf2,"-"],{encoding:"utf8"});
  assert.doesNotMatch(text2,/qa[-, ]private[-, ]filename/i);
  await press(speech,"#clear");
  console.log("PASS worker/model failure fallback, manual draft preserved, in-flight model cancel, genuine retry synthetic silence, print filename excluded");
  const room=await c.newPage();room.on("pageerror",e=>JS.push(e.message));await room.goto(base+"lab/room/index.html");
  await room.locator("#status").getByText(/3D недоступно/).waitFor();assert.ok(await room.locator("#description").isVisible());assert.equal(await room.locator("#stage").isVisible(),false);
  await large(room);await layout(room);
  await press(room,"#next");assert.match(await room.locator("#view").innerText(),/2 из 4/);
  await room.keyboard.press("Enter");assert.match(await room.locator("#view").innerText(),/3 из 4/);
  await room.keyboard.press("Enter");assert.match(await room.locator("#view").innerText(),/4 из 4/);await layout(room);
  await press(room,"#recall");assert.equal(await room.evaluate(()=>document.activeElement.id),"title");await layout(room);
  for(let i=0;i<4;i++){await room.locator("#questions select").nth(i).focus();await room.keyboard.press("ArrowDown")}
  await room.locator("#questions button").focus();await room.keyboard.press("Enter");
  assert.match(await room.locator("#score").innerText(),/Верно [0-4] из 4/);await layout(room);
  assert.equal(await room.evaluate(()=>document.activeElement.id),"score","graded result receives focus, not body");
  await room.keyboard.press("Tab");assert.equal(await room.evaluate(()=>document.activeElement.id),"again");
  await room.keyboard.press("Enter");assert.match(await room.locator("#view").innerText(),/1 из 4/);
  assert.equal(await room.evaluate(()=>document.activeElement.id),"prev");assert.equal(await room.locator("#quiz").isVisible(),false);
  assert.deepEqual(await state(room),before);
  assert.deepEqual(external,[]);assert.deepEqual(JS,[]);
  assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-(?:SECRET|PRIVATE|KEEP)/i.test(url)),"no learner data in HTTP requests");
  console.log("PASS no-WebGL room text/keyboard four views, accessible quiz score/retry, no enlarged horizontal overflow, no learner storage/network leakage");
  await c.close();
 }finally{gate?.resolve();if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
