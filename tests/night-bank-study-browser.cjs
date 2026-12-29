"use strict";
// Real signed local neutral exercises, synthetic choices/files only.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),{execFileSync}=require("node:child_process");
const {chromium}=require("playwright");const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav",webm:"video/webm"};
let fault="",gate=null;const httpLog=[];
const server=http.createServer(async(req,res)=>{
 const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";httpLog.push([req.method,req.url]);
 if(rel==="lab/bank/data/reference-v1.json"){
  if(gate){gate.arrived();await gate.promise}
  if(fault==="oversized")return res.writeHead(200,{"Content-Type":"application/json"}).end(" ".repeat(8193));
  if(fault==="wrong")return res.writeHead(200,{"Content-Type":"application/json"}).end('{"wrong":true}');
  if(fault==="http")return res.writeHead(503).end();
 }
 if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)));
});
const press=async(p,sel,key="Enter")=>{await p.locator(sel).focus();await p.keyboard.press(key)};
const focus=p=>p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id}));
const key="pp-plan2-v5-neutral-journey";
const raw=p=>p.evaluate(k=>localStorage.getItem(k),key);
async function large(p){await p.evaluate(()=>{const els=[...document.querySelectorAll("body,body *")],sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize));els.forEach((e,i)=>{if(Number.isFinite(sizes[i])){e.dataset.qaOldFont=e.style.fontSize;e.style.fontSize=sizes[i]*2+"px"}})})}
async function layout(p){const v=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(v[0]<=v[1]+1,JSON.stringify(v))}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"bank-study-qa-"));
async function pdfText(p,name){const file=path.join(tmp,name+".pdf");await p.pdf({path:file,format:"A4"});return execFileSync("pdftotext",[file,"-"],{encoding:"utf8"})}
async function download(p,sel){const [d]=await Promise.all([p.waitForEvent("download"),press(p,sel)]);return fs.readFileSync(await d.path())}
const jsonFile=(name,bytes)=>({name,mimeType:"application/json",buffer:Buffer.from(bytes)});
const state=p=>p.evaluate(()=>({local:Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]),session:Object.keys(sessionStorage).map(k=>[k,sessionStorage.getItem(k)])}));
const newGate=()=>{let resolve,arrived;const promise=new Promise(r=>resolve=r),seen=new Promise(r=>arrived=r);return{promise,seen,resolve,arrived}};
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const c=await b.newContext({viewport:{width:320,height:800},serviceWorkers:"block",acceptDownloads:true,reducedMotion:"reduce"});
  const JS=[],external=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  await c.addInitScript(k=>{
   const set=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===k&&window.__qaFailWrite)throw new DOMException("Synthetic quota","QuotaExceededError");return set.call(this,name,value)};
   const request=navigator.locks.request.bind(navigator.locks);navigator.locks.request=(name,...args)=>{
    if(name!==k||!window.__qaHoldLock)return request(name,...args);
    return new Promise(resolve=>{window.__qaReleaseLock=resolve}).then(()=>request(name,...args));
   };
   const read=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){
    window.__qaReadFiles=(window.__qaReadFiles||[]).concat(this.name);
    if(this.name==="QA-DELAYED.json"){window.__qaReading=true;return new Promise(resolve=>{window.__qaReleaseFile=resolve}).then(()=>read.call(this))}
    return read.call(this);
   };
   window.addEventListener("pageshow",e=>window.__qaPersisted=e.persisted);
  },key);
  const open=async url=>{const p=await c.newPage();p.on("pageerror",e=>JS.push(e.message));await p.goto(base+url);return p};
  const a=await open("lab/bank/index.html"),s=await open("lab/bank/index.html");
  // An actual rejected quota write must restore the still-present button.
  await a.evaluate(()=>window.__qaFailWrite=true);await a.locator("#choice-clarify").check();await press(a,"#submit");
  await a.locator("#status").getByText(/Не удалось сохранить/).waitFor();assert.equal((await focus(a)).id,"submit");assert.equal(await raw(a),null);assert.ok(await a.locator("#choice-clarify").isChecked());
  await a.evaluate(()=>window.__qaFailWrite=false);await press(a,"#submit");await a.locator("#choice-current").waitFor();assert.equal((await focus(a)).id,"step-heading");
  const one=await raw(a);assert.equal(JSON.parse(one).revision,1);
  await s.locator("#choice-old").check();await press(s,"#submit");
  await s.locator("#status").getByText(/Запись изменена в другой вкладке/).waitFor();assert.equal((await focus(s)).id,"submit");assert.equal(await raw(s),one);
  // If focus is moved while a stale mutation is waiting, error recovery
  // must not pull it away from the new control.
  await s.evaluate(()=>window.__qaHoldLock=true);await press(s,"#submit");await s.waitForFunction(()=>typeof window.__qaReleaseLock==="function");
  await s.locator("#choice-other").focus();await s.evaluate(()=>window.__qaReleaseLock());await s.waitForFunction(()=>!document.querySelector("#submit").disabled);
  assert.equal((await focus(s)).id,"choice-other");assert.equal(await raw(s),one);
  await s.close();
  await a.locator("#choice-current").check();await press(a,"#submit");await a.locator("#choice-clarify").waitFor();assert.equal((await focus(a)).id,"step-heading");
  await a.locator("#choice-clarify").check();await press(a,"#submit");await a.locator("#start-lookup").waitFor();assert.equal((await focus(a)).id,"step-heading");
  const complete=await raw(a);assert.equal(JSON.parse(complete).revision,3);assert.deepEqual((await state(a)).local.map(x=>x[0]),[key]);
  // Real fault types for local source; nothing rendered under weak integrity.
  await press(a,"#start-lookup");assert.equal((await focus(a)).id,"lookup-heading");
  for(const mode of ["http","oversized","wrong"]){
   fault=mode;await press(a,mode==="http"?"#open-ref":"#retry-ref");await a.locator("#ref-error").waitFor();
   assert.equal(await a.locator("#query").count(),0);assert.equal(await a.locator("[id^=card-]").count(),0);
  }
  fault="";await press(a,"#return-task");gate=newGate();const delayed=gate;await press(a,"#open-ref");await delayed.seen;
  await press(a,"#return-task");delayed.resolve();gate=null;await a.locator("#lookup-heading").waitFor();assert.equal(await a.locator("#query").count(),0);
  await press(a,"#open-ref");await a.locator("#query").waitFor();assert.equal((await focus(a)).id,"ref-heading");
  await large(a);await layout(a);
  await a.locator("#query").fill("QA-PRIVATE-SEARCH");await press(a,"#find");assert.match(await a.locator("#results").innerText(),/Нет совпадений/);
  const pdf=await pdfText(a,"bank");assert.doesNotMatch(pdf,/QA-PRIVATE-SEARCH/);assert.match(pdf,/Нейтральный\s+справочник/);
  await a.locator("#query").fill("метка");await press(a,"#find");await press(a,"#card-current-label");assert.equal((await focus(a)).id,"card-heading");
  await press(a,"#back-list");assert.equal((await focus(a)).id,"query");
  await press(a,"#start-comparison");
  for(const [label,card] of [["supported","current-label"],["contradicted","shown-fact"],["not-addressed","none"]]){
   await a.locator("#claim-"+label).check();await press(a,"#use-"+card);await press(a,"#check-claim");assert.equal((await focus(a)).id,"next-claim");await press(a,"#next-claim");
  }
  assert.equal((await focus(a)).id,"comparison-done");await press(a,"#claim-restart");assert.equal((await focus(a)).id,"comparison-claim");assert.equal(await raw(a),complete);
  await a.goto(base+"lab/index.html");await a.goBack();await a.locator("#step-heading").waitFor();assert.equal(await a.locator("#query").count(),0);assert.equal(await a.locator("#comparison-claim").count(),0);assert.equal(await raw(a),complete);
  console.log("PASS bank failed storage/CAS focus, no focus stealing, durable criteria unchanged, malformed/oversized/failed source hidden, late cancellation, comparison/repetition keyboard, 320px/200% and PDF query privacy; real Back clears transient view (persisted="+await a.evaluate(()=>window.__qaPersisted)+")");
  // Malformed durable record is retained until explicit restart.
  const broken=await open("lab/bank/index.html");
  for(const value of ["{","x".repeat(251)]){
   await broken.evaluate(([k,v])=>localStorage.setItem(k,v),[key,value]);await broken.reload();await broken.locator("#step-heading").getByText(/Локальная запись повреждена/).waitFor();
   assert.equal(await raw(broken),value);await press(broken,"#restart");await press(broken,"#clear-cancel");assert.equal(await raw(broken),value);
  }
  await press(broken,"#restart");await press(broken,"#clear-yes");await broken.locator("#choice-clarify").waitFor();const blank=JSON.parse(await raw(broken));assert.equal(blank.revision,0);assert.equal(blank.phase,"first");assert.ok(blank.generation);
  await broken.close();await a.close();
  // Study: actual pause export contains only checked answers and not next draft.
  const p=await open("lab/study/index.html#adaptive"),before=await state(p);
  await large(p);await layout(p);await press(p,"#run");assert.equal((await focus(p)).tag,"H1");
  await p.locator('[name=level]').first().check();await p.locator('[name=choice]').first().check();await p.locator('[name=proof7]').first().check();await press(p,"#check7");assert.equal((await focus(p)).tag,"H1");await press(p,"#continue7");
  await p.locator('[name=level]').last().check();await p.locator('[name=choice]').last().check();
  const pause=await download(p,"#pause"),pauseDoc=JSON.parse(pause.toString());
  assert.deepEqual(Object.keys(pauseDoc).sort(),["code","id","schema","steps"]);assert.deepEqual(pauseDoc.steps,[[0,0,0]]);
  await p.reload();await p.locator("#run").waitFor();assert.equal(await p.locator('[name=choice]').count(),0);
  await p.locator('details summary').click();
  await p.locator("#resume").setInputFiles(jsonFile("QA-PRIVATE-FILENAME.json","{"));await p.locator("#resume-status").getByText(/Нужен исходный файл/).waitFor();
  const reads=await p.evaluate(()=>window.__qaReadFiles.length);
  await p.locator("#resume").setInputFiles(jsonFile("oversized.json"," ".repeat(4097)));
  await p.locator("#resume-status").getByText(/Нужен исходный файл/).waitFor();assert.equal(await p.evaluate(()=>window.__qaReadFiles.length),reads);
  assert.equal(await p.locator("#run").count(),1);assert.doesNotMatch(await pdfText(p,"study"),/QA-PRIVATE-FILENAME/);
  await p.locator("#resume").setInputFiles(jsonFile("valid-pause.json",pause));await p.locator('[name=level]').first().waitFor();
  assert.equal(await p.locator('[name=level]:checked,[name=choice]:checked,[name=proof7]:checked').count(),0);
  let answered=1,sawRepeat=false;
  while(await p.locator("#check7").count()){
   assert.equal((await focus(p)).tag,"H1");
   if(/Повторение/i.test(await p.locator("#eyebrow").innerText()))sawRepeat=true;
   await p.locator('[name=level]').first().check();await p.locator('[name=choice]').first().check();await p.locator('[name=proof7]').first().check();await press(p,"#check7");
   assert.equal((await focus(p)).tag,"H1");answered++;assert.ok(answered<=10);
   await press(p,"#continue7");
  }
  console.log("study finished",answered,sawRepeat,await p.locator("#eyebrow").innerText(),await p.locator("#page h1").innerText());assert.ok(sawRepeat&&answered>=6);await p.locator("#result7").waitFor();
  const result=await download(p,"#result7"),resultDoc=JSON.parse(result.toString());
  assert.equal(resultDoc.id,pauseDoc.id);assert.equal(resultDoc.steps.length,answered);assert.deepEqual(resultDoc.steps[0],pauseDoc.steps[0]);
  assert.deepEqual(Object.keys(resultDoc).sort(),["code","id","schema","steps"]);assert.deepEqual(await state(p),before);
  await press(p,"#desk7");await p.locator("#import7").setInputFiles(jsonFile("QA-PRIVATE-RESULT.json",result));
  await p.locator("#status7").getByText(/В подборке — 1/).waitFor();const csv=await download(p,"#csv7");assert.doesNotMatch(csv.toString(),new RegExp(resultDoc.id+"|QA-PRIVATE"));
  await p.locator("#import7").setInputFiles([jsonFile("duplicate.json",result),jsonFile("broken.json","{"),jsonFile("oversized.json"," ".repeat(4097))]);
  await p.locator("#status7").getByText(/Повторов — 1.*Отклонено — 2/).waitFor();assert.deepEqual(await download(p,"#csv7"),csv);
  await p.locator("#import7").setInputFiles(Array.from({length:51},(_,i)=>jsonFile("extra-"+i+".json",result)));
  await p.locator("#status7").getByText(/Выберите до 50 файлов/).waitFor();assert.deepEqual(await download(p,"#csv7"),csv);
  // Late file read after leaving the desk must not publish old results back.
  await p.locator("#import7").setInputFiles(jsonFile("QA-DELAYED.json",result));await p.waitForFunction(()=>window.__qaReading);
  await press(p,"#close7");await p.evaluate(()=>window.__qaReleaseFile());await p.locator("#go-desk").waitFor();await press(p,"#go-desk");
  assert.equal(await p.locator("#csv7").isDisabled(),true);assert.equal(await p.locator("#board").innerText(),"");assert.deepEqual(await state(p),before);
  // Actual Back to the study page returns the launch, not the prior draft.
  await p.goto(base+"lab/index.html");await p.goBack();await p.locator("#run").waitFor();assert.equal(await p.locator('[name=choice]').count(),0);
  console.log("PASS study actual pause/result schema and no draft/identity, reload/back cleared, malformed/oversized before read, 51-file cap and duplicate/invalid preserve exact aggregate CSV, explicit close invalidates delayed import, answer/repetition keyboard focus, file-name print privacy");
  // Original two-story neutral V6 route, independently from adaptive V7.
  await press(p,"#old");await p.locator("#order").selectOption("AB");await press(p,"#begin");
  for(let round=0;round<2;round++){
   assert.equal((await focus(p)).tag,"H1");await press(p,"#hide");assert.equal((await focus(p)).tag,"H1");
   for(const i of [0,1,2,3,4,5])await p.locator('#page input[type=checkbox][value="'+i+'"]').check();
   await press(p,"#grade");assert.equal((await focus(p)).tag,"H1");await press(p,"#claims");
   await press(p,"#proof");assert.equal((await focus(p)).id,"q0","missing source answer focuses first unfilled control");
   await p.locator("#helper summary").click();await p.locator("#helper summary").click();
   await p.locator("#q0").selectOption("yes");await p.locator("#q1").selectOption("no");await p.locator("#q2").selectOption("na");
   await press(p,"#proof");assert.equal((await focus(p)).id,"later");await press(p,"#later");
   await p.locator("#change").selectOption({index:1});await press(p,"#compare");assert.equal((await focus(p)).id,"next");await press(p,"#next");
  }
  await p.locator("#download").waitFor();const legacy=await download(p,"#download"),legacyDoc=JSON.parse(legacy.toString());
  assert.deepEqual(Object.keys(legacyDoc).sort(),["exercise","mode","order","receipt","rounds","schema"]);
  assert.equal(legacyDoc.rounds.length,2);assert.ok(legacyDoc.rounds.every(x=>x.helper===true));
  assert.deepEqual(await state(p),before);
  await press(p,"#clear");await press(p,"#collect");await p.locator("#reports").setInputFiles(jsonFile("QA-PRIVATE-LEGACY.json",legacy));
  await p.locator("#import-status").getByText(/Всего принято — 1/).waitFor();const legacyCSV=await download(p,"#csv");
  assert.doesNotMatch(legacyCSV.toString(),new RegExp(legacyDoc.receipt+"|QA-PRIVATE"));
  await p.locator("#reports").setInputFiles([jsonFile("duplicate.json",legacy),jsonFile("broken.json","{"),jsonFile("oversized.json"," ".repeat(4097))]);
  await p.locator("#import-status").getByText(/Повторов — 1.*Неверный формат — 2/).waitFor();assert.deepEqual(await download(p,"#csv"),legacyCSV);
  await p.locator("#reports").setInputFiles(Array.from({length:51},(_,i)=>jsonFile("extra-"+i+".json",legacy)));
  await p.locator("#import-status").getByText(/Выберите до 50 файлов/).waitFor();assert.deepEqual(await download(p,"#csv"),legacyCSV);
  assert.doesNotMatch(await pdfText(p,"legacy-group"),/QA-PRIVATE|duplicate\.json|oversized\.json/);
  await press(p,"#end");assert.equal(await p.locator("#reports").count(),0);await press(p,"#collect");assert.equal(await p.locator("#csv").isDisabled(),true);
  assert.deepEqual(await state(p),before);
  assert.deepEqual(JS,[]);assert.deepEqual(external,[]);assert.ok(httpLog.every(([method,url])=>method==="GET"&&!/QA-PRIVATE/i.test(url)));
  console.log("PASS V6 two neutral story rounds, source-help observation, answer/update/repetition focus, exact summary schema, malformed/oversized/51-file/duplicate retain same CSV, no private name/receipt exported, print/import and explicit clear");
  await c.close();
 }finally{gate?.resolve();if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
