"use strict";
// Independent signed loopback evidence. All labels and inputs are synthetic.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{execFileSync}=require("node:child_process");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp"};
const requests=[];
const server=http.createServer((req,res)=>{const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";requests.push([req.method,req.url]);if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(root,rel)))});
const press=async(p,sel,key="Enter")=>{await p.locator(sel).focus();await p.keyboard.press(key)};
// Await actual dialog occurrence and its single disposition before proceeding.
const answerDialog=async(p,sel,decision)=>{const handled=p.waitForEvent("dialog").then(d=>d[decision]());await Promise.all([handled,press(p,sel)])};
const focus=p=>p.evaluate(()=>document.activeElement.id);
async function download(p,sel){const [d]=await Promise.all([p.waitForEvent("download"),press(p,sel)]);return fs.readFileSync(await d.path())}
async function downloadButton(p,button){const [d]=await Promise.all([p.waitForEvent("download"),button.focus().then(()=>p.keyboard.press("Enter"))]);return fs.readFileSync(await d.path())}
const input=(p,sel,bytes,name="qa-synthetic.json")=>p.locator(sel).setInputFiles({name,mimeType:"application/json",buffer:Buffer.from(bytes)});
const pdf=async p=>execFileSync("pdftotext",["-raw","-","-"],{input:await p.pdf({format:"A4"}),encoding:"utf8"});
const storage=p=>p.evaluate(()=>({local:Object.entries(localStorage),session:Object.entries(sessionStorage)}));
const clearFileRead=async p=>p.evaluate(()=>{window.__qaReading=false;window.__qaRelease=null});
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});const JS=[],external=[];
  const makeContext=async()=>{const c=await b.newContext({viewport:{width:320,height:820},serviceWorkers:"block",acceptDownloads:true,reducedMotion:"reduce"});
   c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
   await c.addInitScript(()=>{const read=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){window.__qaReadFiles=(window.__qaReadFiles||[]).concat(this.name);if(this.name==="QA-DELAYED.json"){window.__qaReading=true;return new Promise(resolve=>{window.__qaRelease=resolve}).then(()=>read.call(this))}return read.call(this)}});
   return c};
  const c=await makeContext(),open=async(url,ctx=c)=>{const p=await ctx.newPage();p.on("pageerror",e=>JS.push(e.message));await p.goto(base+url);return p};
  const a=await open("lab/acceptance/index.html"),source=await open("lab/acceptance/index.html");
  const ids=await a.evaluate(()=>Array.from(document.querySelectorAll("#rows article")).slice(0,3).map(x=>x.id));assert.equal(ids.length,3);
  const [A,B,C]=ids;
  const row=(p,id)=>p.locator('article[id="'+id+'"]');
  async function mark(p,id,outcome,mode,note,commit=true){const r=row(p,id);await r.locator("select").nth(0).selectOption(outcome);await r.locator("select").nth(1).selectOption(mode);await r.locator("input[type=text]").fill(note);if(commit)await r.getByRole("button",{name:"Записать",exact:true}).click()}
  await mark(a,A,"fail","owner","QA-OWNER-PRIVATE");await mark(a,B,"blocked","physical","QA-DRAFT-PRIVATE",false);
  await mark(source,A,"pass","expert","QA-SOURCE-CONFLICT-A");await mark(source,B,"pass","independent","QA-SOURCE-CONFLICT-B");await mark(source,C,"blocked","physical","QA-MERGED-PRIVATE");
  const incoming=await download(source,"#export");
  const declared=JSON.parse((await download(source,"#export-summary")).toString());
  assert.equal(declared.formalAcceptance,false);assert.equal(declared.plans[0].marked.find(x=>x.id===A).mode,"expert");
  assert.equal(declared.provenance,"PERSONAL_SELF_REPORTED_MARKS_NOT_FORMAL_ACCEPTANCE");
  await source.close();
  const before=await download(a,"#export"),summaryBefore=JSON.parse((await download(a,"#export-summary")).toString());
  assert.equal(JSON.parse(before).records.length,1);assert.doesNotMatch(before.toString(),/QA-DRAFT/);assert.equal(summaryBefore.formalAcceptance,false);
  assert.equal(summaryBefore.provenance,"PERSONAL_SELF_REPORTED_MARKS_NOT_FORMAL_ACCEPTANCE");
  assert.equal(summaryBefore.plans[0].total,120);assert.equal(summaryBefore.plans[1].total,90);
  assert.deepEqual(Object.keys(summaryBefore.plans[0].marked[0]).sort(),["id","mode","outcome"]);assert.doesNotMatch(JSON.stringify(summaryBefore),/QA-OWNER|QA-DRAFT/);
  await input(a,"#import",incoming);await a.locator("#import-stage").waitFor();
  assert.match(await a.locator("#import-note").innerText(),new RegExp("Новых — 1.*"+A.replace(/\./g,"\\.")+".*"+B.replace(/\./g,"\\.")));
  assert.equal(await focus(a),"merge");assert.deepEqual(await download(a,"#export"),before);
  await press(a,"#merge");assert.match(await a.locator("#msg").innerText(),/Добавлено отметок — 1/);assert.equal(await focus(a),"import");
  const merged=await download(a,"#export"),records=JSON.parse(merged).records;
  assert.equal(records.length,2);assert.equal(records.find(x=>x.id===A).note,"QA-OWNER-PRIVATE");assert.equal(records.find(x=>x.id===C).note,"QA-MERGED-PRIVATE");
  assert.equal(await row(a,B).locator("input[type=text]").inputValue(),"QA-DRAFT-PRIVATE");
  // Actual print filters; private draft and recorded notes hidden unless opt-in.
  await a.locator("#outcome").selectOption("fail");await a.locator("#record-mode").selectOption("owner");assert.equal(await a.locator("#rows article").count(),1);
  const printDefault=await pdf(a);assert.doesNotMatch(printDefault,/QA-(?:OWNER|MERGED|DRAFT)/);assert.match(printDefault,/Фильтры печатного списка/);assert.match(printDefault,/Не прошло/);
  await a.locator("#print-private").check();assert.match(await pdf(a),/QA-OWNER-PRIVATE/);
  await a.locator("#print-private").uncheck();assert.doesNotMatch(await pdf(a),/QA-OWNER-PRIVATE/);
  await a.locator("#outcome").selectOption("all");await a.locator("#record-mode").selectOption("all");
  await a.locator("#query").fill("QA-PRIVATE-SEARCH");assert.equal(await a.locator("#rows article").count(),0);assert.doesNotMatch(await pdf(a),/QA-PRIVATE-SEARCH/);
  await a.locator("#query").fill("");
  await a.locator("#plan").selectOption("90");assert.ok((await a.locator("#rows article").count())>0);assert.ok(await a.locator("#rows article").evaluateAll(rows=>rows.every(r=>r.id.startsWith("90-"))));
  assert.match(await a.locator("#baseline-summary").innerText(),/Историческая техническая классификация.*не состояние текущего релиза.*План-90 \(90\)/);
  await a.locator("#plan").selectOption("II");
  // Cancel whole-journal replacement and late read after changing a draft.
  await input(a,"#import",incoming);await a.locator("#import-stage").waitFor();await answerDialog(a,"#apply","dismiss");
  assert.deepEqual(await download(a,"#export"),merged);assert.equal(await row(a,B).locator("input[type=text]").inputValue(),"QA-DRAFT-PRIVATE");await press(a,"#cancel");
  await clearFileRead(a);await input(a,"#import",incoming,"QA-DELAYED.json");await a.waitForFunction(()=>window.__qaReading);
  await row(a,B).locator("input[type=text]").fill("QA-DRAFT-NEW");await a.evaluate(()=>window.__qaRelease());assert.equal(await a.locator("#import-stage").isVisible(),false);
  await input(a,"#import","{","bad.json");await a.locator("#msg").getByText(/Файл не подходит/).waitFor();
  const reads=await a.evaluate(()=>window.__qaReadFiles.length);
  await input(a,"#import"," ".repeat(420001),"too-big.json");await a.locator("#msg").getByText(/Файл не подходит/).waitFor();assert.equal(await a.evaluate(()=>window.__qaReadFiles.length),reads);
  assert.deepEqual(await download(a,"#export"),merged);assert.equal(await row(a,B).locator("input[type=text]").inputValue(),"QA-DRAFT-NEW");
  const sk="fa-owner-review-session-v1";
  await a.locator("#review-persist").check();assert.equal(JSON.parse(await a.evaluate(k=>sessionStorage.getItem(k),sk)).records.length,2);
  assert.doesNotMatch(await a.evaluate(k=>sessionStorage.getItem(k),sk),/QA-DRAFT/);
  await a.reload();await a.locator("#review-restore").waitFor();assert.equal(JSON.parse((await download(a,"#export")).toString()).records.length,0);
  await row(a,B).locator("input[type=text]").fill("QA-BEFORE-RESTORE-DRAFT");await answerDialog(a,"#review-restore-apply","dismiss");assert.equal(await row(a,B).locator("input[type=text]").inputValue(),"QA-BEFORE-RESTORE-DRAFT");
  await answerDialog(a,"#review-restore-apply","accept");assert.equal(await a.locator("#review-restore").isVisible(),false);
  assert.deepEqual(await download(a,"#export"),merged);assert.equal(await row(a,B).locator("input[type=text]").inputValue(),"");
  await a.locator("#review-persist").uncheck();assert.equal(await a.evaluate(k=>sessionStorage.getItem(k),sk),null);assert.deepEqual(await download(a,"#export"),merged);
  await a.evaluate(k=>sessionStorage.setItem(k,"{"),sk);await a.reload();await a.locator("#review-restore").waitFor();assert.equal(await a.locator("#review-restore-apply").isDisabled(),true);
  await press(a,"#review-restore-delete");assert.equal(await a.evaluate(k=>sessionStorage.getItem(k),sk),null);
  assert.deepEqual(await storage(a),{local:[],session:[]});await a.close();
  // Simulate browsers rejecting a new session snapshot. The updated record
  // remains in memory/export; the obsolete stored snapshot is not retained.
  const denied=await open("lab/acceptance/index.html");
  await mark(denied,A,"fail","owner","QA-OLD-SNAPSHOT");await denied.locator("#review-persist").check();
  assert.match(await denied.evaluate(k=>sessionStorage.getItem(k),sk),/QA-OLD-SNAPSHOT/);
  await denied.evaluate(k=>{const real=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(this===sessionStorage&&name===k)throw new DOMException("Synthetic storage failure","QuotaExceededError");return real.call(this,name,value)}},sk);
  await mark(denied,A,"blocked","owner","QA-NEW-IN-MEMORY");assert.equal(await denied.locator("#review-persist").isChecked(),false);
  assert.equal(await denied.evaluate(k=>sessionStorage.getItem(k),sk),null);assert.match(await denied.locator("#review-storage-status").innerText(),/старый удалён/);
  assert.match((await download(denied,"#export")).toString(),/QA-NEW-IN-MEMORY/);await denied.close();
  console.log("PASS acceptance synthetic conflicts merge only new, private draft/record preserved, actual filtered PDF default redaction/opt-in, historical vs personal classification, oversized before read, late cancel, explicit current-tab snapshot recovery/cancel/delete, corrupt snapshot fails closed");
  // Organizer backup includes saved local records, never unsubmitted draft.
  const o=await open("lab/planqa/index.html");
  async function editor(phrase){await o.fill("#ed-phrase",phrase);await o.fill("#ed-a","QA-READING-A");await o.fill("#ed-b","QA-READING-B");await o.locator("#editor-create button").click()}
  await editor("QA-EDITOR-PRIVATE");await o.locator("#editor-list").getByText(/QA-EDITOR-PRIVATE/).waitFor();
  const noEvidence=(await download(o,"#summary-export")).toString();assert.match(noEvidence,/18\.3-confirmed,0,0,\n/);
  for(const [role,decision] of [["A","confirm"],["B","reject"]]){
   await o.locator("#ed-role").selectOption(role);await o.locator("#ed-decision").selectOption(decision);
   await o.fill("#ed-minutes","1");await o.fill("#ed-comment","QA-REVIEW-"+role);await o.locator("#editor-review button").click();
  }
  assert.match(await o.locator("#editor-list").innerText(),/Разногласие/);
  assert.match((await download(o,"#summary-export")).toString(),/18\.3-confirmed,0,1,0\.000000/);
  await o.fill("#q-prompt","QA-ORGANIZER-DRAFT");await o.fill("#q-answer","QA-PENDING-ANSWER");
  const ob=await download(o,"#export");assert.match(ob.toString(),/QA-EDITOR-PRIVATE/);assert.doesNotMatch(ob.toString(),/QA-ORGANIZER-DRAFT|QA-PENDING-ANSWER/);
  const oc=await download(o,"#summary-export");assert.doesNotMatch(oc.toString(),/QA-EDITOR|QA-READING|QA-ORGANIZER/);assert.match(oc.toString(),/local-synthetic-records/);
  assert.doesNotMatch(await pdf(o),/QA-EDITOR|QA-ORGANIZER|QA-PENDING/);
  await o.locator("#include-local-print").check();const opt=await pdf(o);assert.match(opt,/QA-EDITOR-PRIVATE/);assert.match(opt,/QA-ORGANIZER-DRAFT/);await o.locator("#include-local-print").uncheck();
  await input(o,"#import-file","{","broken.json");await press(o,"#import");await o.locator("#files-status").getByText(/Импорт отклонён/).waitFor();assert.deepEqual(await download(o,"#export"),ob);
  const ore=await o.evaluate(()=>window.__qaReadFiles.length);await input(o,"#import-file"," ".repeat(204801),"big.json");await press(o,"#import");await o.locator("#files-status").getByText(/Файл превышает/).waitFor();assert.equal(await o.evaluate(()=>window.__qaReadFiles.length),ore);
  await input(o,"#import-file",ob);await answerDialog(o,"#import","dismiss");assert.equal(await o.locator("#q-prompt").inputValue(),"QA-ORGANIZER-DRAFT");
  await clearFileRead(o);await input(o,"#import-file",ob,"QA-DELAYED.json");await press(o,"#import");await o.waitForFunction(()=>window.__qaReading);
  await editor("QA-NEW-EDITOR");await o.evaluate(()=>window.__qaRelease());await o.locator("#editor-list").getByText(/QA-NEW-EDITOR/).waitFor();
  const two=await download(o,"#export");assert.equal(JSON.parse(two).editors.length,2);
  await input(o,"#import-file",ob);await answerDialog(o,"#import","accept");
  await o.locator("#files-status").getByText(/импортирован и проверен/).waitFor();assert.deepEqual(await download(o,"#export"),ob);assert.equal(await o.locator("#q-prompt").inputValue(),"");assert.deepEqual(await storage(o),{local:[],session:[]});
  await o.close();console.log("PASS organizer backup excludes drafts, private report/print default, explicit printable opt-in, malformed/oversized/cancel/late state change preserves new records, confirmed replace restores exact prior backup");
  // Workflow separate role contexts. Actual local timer is required and no
  // role receives another role's result via assignment export.
  const w=await open("lab/planqa/workflow.html");
  await w.fill("#cf-phrase","QA-WORKFLOW-PRIVATE");await w.fill("#cf-a","QA-WF-A");await w.fill("#cf-b","QA-WF-B");await w.locator("#create button").click();
  assert.match(await w.locator("#report").innerText(),/среднее измеренное время нет данных/);
  const pa=await downloadButton(w,w.getByRole("button",{name:"Скачать назначение A",exact:true})),pb=await downloadButton(w,w.getByRole("button",{name:"Скачать назначение B",exact:true}));
  assert.equal(JSON.parse(pa).payload,null);assert.equal(JSON.parse(pb).payload,null);assert.notEqual(JSON.parse(pa).slot,JSON.parse(pb).slot);
  const ca=await makeContext(),cb=await makeContext(),ra=await open("lab/planqa/workflow.html",ca),rb=await open("lab/planqa/workflow.html",cb);
  async function role(p,packet){await input(p,"#import-assignment",packet);await press(p,"#open-assignment");await p.locator("#role-form").waitFor()}
  await role(ra,pa);await ra.fill("#rf-comment","QA-FIRST-ANSWER");await press(ra,"#role-form button[type=submit]");await ra.locator("#role-status").getByText(/Сначала начните замер/).waitFor();
  async function submitRole(p,note){await p.fill("#rf-comment",note);await p.getByRole("button",{name:"Начать замер работы",exact:true}).click();const data=await download(p,"#role-form button[type=submit]");assert.ok(JSON.parse(data).payload.elapsedMs>=0);return data}
  const ansA=await submitRole(ra,"QA-FIRST-ANSWER");await role(rb,pb);const ansB=await submitRole(rb,"QA-SECOND-ANSWER");
  async function accept(data,msg){
   await input(w,"#import-result",data);
   // Identical consecutive status strings (two accepted roles) must not
   // satisfy the wait for a new async read. Observe actual new DOM status.
   const previous=await w.evaluate(()=>{if(!window.__qaCoordObserver){window.__qaCoordRevision=0;window.__qaCoordObserver=new MutationObserver(()=>window.__qaCoordRevision++);window.__qaCoordObserver.observe(document.querySelector("#coord-status"),{childList:true,characterData:true,subtree:true})}return window.__qaCoordRevision});
   await press(w,"#accept-result");
   await w.waitForFunction(([revision,pattern])=>window.__qaCoordRevision>revision&&new RegExp(pattern).test(document.querySelector("#coord-status").textContent),[previous,msg]);
  }
  await accept(ansA,"принят");assert.match(await w.locator("#report").innerText(),/среднее измеренное время нет данных/);
  await accept(ansB,"принят");assert.match(await w.locator("#report").innerText(),/Пар 1 \/ 1.*замеров 2/s);
  await accept(ansA,"повтор не учтён");const paired=await download(w,"#export");
  const aggregate=await download(w,"#export-report");assert.doesNotMatch(aggregate.toString(),/QA-FIRST|QA-SECOND|QA-WORKFLOW|W-[A-F0-9]{16}/);
  const otherA=await submitRole(ra,"QA-CONFLICT-ANSWER");await accept(otherA,"разные ответы роли исключены");assert.match(await w.locator("#report").innerText(),/Пар 0 \/ 1.*среднее измеренное время нет данных.*Исключённых противоречивых ролей: 1/s);
  const conflict=await download(w,"#export");assert.equal(JSON.parse(conflict).submissions.length,3);
  await w.fill("#actual","QA-TRANSCRIPT-PRIVATE");assert.doesNotMatch(await pdf(w),/QA-TRANSCRIPT|QA-CONFLICT|QA-FIRST/);await w.locator("#include-local-print").check();assert.match(await pdf(w),/QA-TRANSCRIPT-PRIVATE/);await w.locator("#include-local-print").uncheck();
  await input(w,"#import-store","{");await press(w,"#restore");await w.locator("#coord-status").getByText(/Комплект отклонён/).waitFor();assert.deepEqual(await download(w,"#export"),conflict);
  await input(w,"#import-store",paired);await answerDialog(w,"#restore","dismiss");assert.deepEqual(await download(w,"#export"),conflict);
  await clearFileRead(w);await input(w,"#import-store",paired,"QA-DELAYED.json");await press(w,"#restore");await w.waitForFunction(()=>window.__qaReading);await input(w,"#import-store","{","new-file.json");await w.evaluate(()=>window.__qaRelease());assert.deepEqual(await download(w,"#export"),conflict);
  await input(w,"#import-store",paired);await answerDialog(w,"#restore","accept");await w.locator("#coord-status").getByText(/восстановлен/).waitFor();assert.deepEqual(await download(w,"#export"),paired);
  assert.equal(await w.locator("#actual").inputValue(),"QA-TRANSCRIPT-PRIVATE");assert.deepEqual(await storage(w),{local:[],session:[]});
  await ca.close();await cb.close();await w.close();await c.close();
  assert.deepEqual(JS,[]);assert.deepEqual(external,[]);assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-/i.test(url)));
  console.log("PASS workflow actual timed separate role submissions, no invented pair, duplicate ignored, conflicting role excluded, privacy-safe aggregate/default PDF, malformed/canceled/late restore preserves exact state and explicit restore exact backup");
 }finally{if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
