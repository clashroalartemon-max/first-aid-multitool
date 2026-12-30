"use strict";
// Independent synthetic browser workflow; baseline .13 and private candidate;
// no external calls, no source changes, no actual participants.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{execFileSync}=require("node:child_process"),{chromium}=require("playwright");
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const manifests=roots.map(root=>JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload);
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav",webm:"video/webm"};
const requests=[];
const server=http.createServer((req,res)=>{const url=new URL(req.url,"http://localhost"),m=url.pathname.match(/^\/(base|candidate)\/(.*)$/);requests.push([req.method,req.url]);if(!m)return res.writeHead(404).end();const i=m[1]==="base"?0:1,rel=m[2]||"index.html",r=manifests[i];if(rel!=="release.json"&&!Object.hasOwn(r.files,rel)&&!Object.hasOwn(r.images,rel)&&!Object.hasOwn(r.speech||{},rel))return res.writeHead(404).end();res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(fs.readFileSync(path.join(roots[i],rel)))});
const J="pp-classroom-v1",C="pp-classroom-consent",P="pp-live-classroom-v1",LOCK="pp-classroom-journal-mutation-v2";
const raw=p=>p.evaluate(keys=>keys.map(k=>window.__qaNativeGet?window.__qaNativeGet.call(localStorage,k):localStorage.getItem(k)),[J,C,P]);
const settle=p=>p.waitForFunction(()=>document.querySelector("#pp-classroom")?.dataset.journalPending!=="true");
const getPDF=async p=>execFileSync("pdftotext",["-raw","-","-"],{input:await p.pdf({format:"A4"}),encoding:"utf8"});
const choose=async(p,sel)=>{const [f]=await Promise.all([p.waitForEvent("filechooser"),p.locator(sel).click()]);return f};
const download=async(p,sel)=>{const [f]=await Promise.all([p.waitForEvent("download"),p.locator(sel).click()]);return fs.readFileSync(await f.path())};
const file=(report,name)=>({name,mimeType:"application/json",buffer:Buffer.from(JSON.stringify(report))});
async function group(p){await p.locator("#pc-consent").check();await settle(p);await p.waitForFunction(k=>localStorage.getItem(k)==="1",C);await p.locator("#pc-group").fill("QA-SYNTH");await p.locator("#pc-title").fill("QA synthetic journal");await p.locator("#pc-session-form button").click();await settle(p);await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"null")?.sessions.length===1,J);let id=await p.locator("#pc-session").inputValue();for(const code of ["QA-ACCEPTED-01","QA-ACCEPTED-02"]){await p.locator("#pc-student-code").fill(code);await p.locator("#pc-student-form button").click();await settle(p);await p.waitForFunction(([k,code])=>JSON.parse(localStorage.getItem(k)||"null")?.sessions[0].students.some(s=>s.code===code),[J,code])}await p.locator("#pc-score-0-0").selectOption("0");await settle(p);await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).sessions[0].students[0].scores[0]===0,J);return id}
async function report(p,l,base){await p.locator("#pc-jump").selectOption("tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);await p.locator("#tl-topic").selectOption("pravo");await p.locator("#tl-group").fill("QA-SYNTH");await p.locator("#tl-title").fill("QA synthetic task");await p.locator("#tl-generate").click();const assignment=await download(p,"#tl-assignment-export");await l.goto(base+"learner.html");await l.locator("#learner-assignment-file").setInputFiles({name:"qa-synthetic-assignment.json",mimeType:"application/json",buffer:assignment});await l.locator("#learner-code").fill("QA-ACCEPTED-01");await l.locator("#learner-start:enabled").click();await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click()}return JSON.parse(await download(l,'[data-mission-export="1"]'))}
async function preview(p,files){await p.locator("#pc-jump").selectOption("pp-classroom");await p.locator("#pc-scenario-stage").selectOption("practice");await (await choose(p,"#pc-scenario-batch-choose")).setFiles(files);await p.waitForFunction(()=>/Проверка завершена/.test(document.querySelector("#pc-scenario-batch-status").textContent));return p.locator("#pc-scenario-batch-summary").innerText()}
async function commit(p,decision="accept"){p.once("dialog",d=>d[decision]());await p.locator("#pc-scenario-batch-commit").click();await settle(p)}
(async()=>{let b;try{await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port+"/";b=await chromium.launch({headless:true,args:["--no-sandbox"]});const observations=[];
for(const i of [0,1]){const base=origin+(i===0?"base/":"candidate/");const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:"block",reducedMotion:"reduce",acceptDownloads:true});await c.addInitScript(()=>{window.__qaNativeGet=Storage.prototype.getItem;window.__qaNativeSet=Storage.prototype.setItem;window.__qaNativeRemove=Storage.prototype.removeItem;window.__qaPrint=false;window.print=()=>{window.__qaPrint=true}});const errors=[],external=[];c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});const open=async rel=>{const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(base+rel);return p};
 const p=await open("teachers.html"),l=await c.newPage();l.on("pageerror",e=>errors.push(e.message));const id=await group(p),before=await raw(p),auth=await report(p,l,base);await l.close();const afterTask=await raw(p);assert.deepEqual(afterTask,before,"generating separate assignment must not mutate journal");
 // A foreign report contains a synthetic marker not in the journal. Preview
 // excludes all raw filenames and unaccepted participant code, including PDF.
 const foreign={...structuredClone(auth),studentCode:"QA-FOREIGN-UNACCEPTED",startedAt:auth.startedAt+1000,completedAt:auth.completedAt+1000,reportId:"r-"+(auth.startedAt+1000).toString(36),results:auth.results.map(r=>({...r,completedAt:r.completedAt+1000}))};
 const f1=file(auth,"QA-PRIVATE-FILE-A.json"),f2=file(foreign,"QA-PRIVATE-FILE-B.json");
 let summary=await preview(p,[f1,f2]);assert.match(summary,/Проверено файлов: 2/);assert.match(summary,/Код отсутствует в журнале: 1/);assert.doesNotMatch(summary,/QA-(?:FOREIGN|PRIVATE|ACCEPTED)/);assert.deepEqual(await raw(p),before);
 const ordinaryPDF=await getPDF(p);assert.doesNotMatch(ordinaryPDF.replace(/\s/g,""),/QA-(?:FOREIGN-UNACCEPTED|PRIVATE-FILE)/);
 await p.locator("#pc-scenario-batch-cancel").click();assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),before);
 // Explicit journal print is allowed to contain saved pseudonymous codes,
 // not preview names or foreign unaccepted codes. Verify separate PDF.
 await p.locator("#pc-jump").selectOption("pc-files");await p.locator("#pc-print").click();assert.equal(await p.evaluate(()=>window.__qaPrint),true);
 const rosterPDF=await getPDF(p);assert.match(rosterPDF.replace(/\s/g,""),/QA-ACCEPTED-01/);assert.doesNotMatch(rosterPDF.replace(/\s/g,""),/QA-(?:FOREIGN-UNACCEPTED|PRIVATE-FILE)/);await p.evaluate(()=>{document.body.classList.remove("print-classroom");window.dispatchEvent(new Event("afterprint"))});
 assert.deepEqual(await raw(p),before);const bk=JSON.parse(await download(p,"#pc-export-json"));assert.equal(bk.sessions[0].students[0].scores[0],0);assert.equal(bk.sessions[0].students[0].scenarioResults.length,0);assert.ok(!Object.hasOwn(bk,"_ppMutationRevision"));
 console.log("PASS",manifests[i].version,"ordinary zero score, canceled foreign preview and default/explicit A4 excludes imported private markers; normalized backup exact semantics");
 if(i===1){
  await preview(p,[f1]);await commit(p,"dismiss");assert.deepEqual(await raw(p),before);assert.match(await p.locator("#pc-scenario-batch-status").innerText(),/отменено/);
  // Deny exactly one durable journal write; the batch must never be
  // presented as temporary or accepted. Then a READ failure as separate case.
  await p.evaluate(k=>{Storage.prototype.setItem=function(key,v){if(key===k)throw new DOMException("Synthetic quota","QuotaExceededError");return window.__qaNativeSet.call(this,key,v)}},J);await commit(p);await p.waitForFunction(()=>/Пакет не подтверждён/.test(document.querySelector("#pc-scenario-batch-status").textContent));assert.deepEqual(await raw(p),before);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary()),false);
  await p.evaluate(()=>Storage.prototype.setItem=window.__qaNativeSet);await preview(p,[f1]);await p.evaluate(k=>{Storage.prototype.getItem=function(key){if(key===k)throw new DOMException("Synthetic read denial","SecurityError");return window.__qaNativeGet.call(this,key)}},J);
  // Read denial may invalidate preview before confirmation: do not force a
  // stale operation; if click remains offered, allow only normal UI click.
  if(await p.locator("#pc-scenario-batch-commit").isVisible()){p.once("dialog",d=>d.accept());await p.locator("#pc-scenario-batch-commit").click();await settle(p)}
  assert.deepEqual(await raw(p),before);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary()),false);
  const readMessage=await p.locator("#pc-status").innerText()+" "+await p.locator("#pc-scenario-batch-status").innerText();assert.doesNotMatch(readMessage,/Пакет сохранён|[1-9]\d* отч[её]тов записано/);console.log("PASS batch quota and read denial cannot accept temporarily or change durable bytes",readMessage.slice(0,160));
  // Re-open after restoration, then exercise explicit single temporary
  // fallback and salvage its accepted local-only backup (no durable write).
  await p.evaluate(()=>Storage.prototype.getItem=window.__qaNativeGet);await p.reload();await settle(p);await p.locator("#pc-session").selectOption(id);await p.locator("#pc-jump").selectOption("pp-classroom");
  await p.evaluate(k=>{Storage.prototype.setItem=function(key,v){if(key===k)throw new DOMException("Synthetic quota","QuotaExceededError");return window.__qaNativeSet.call(this,key,v)}},J);
  const answers=[];const dialog=d=>{answers.push(d.message());return d.accept()};p.on("dialog",dialog);await p.locator("#pc-student-code").fill("QA-TEMP-ONLY");await p.locator("#pc-student-form button").click();await settle(p);p.off("dialog",dialog);assert.deepEqual(await raw(p),before);
  const temp=await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary());if(temp){const msg=await p.locator("#pc-status").innerText();assert.match(msg,/временн|только в памяти/i);await p.locator("#pc-jump").selectOption("pc-files");const backup=JSON.parse(await download(p,"#pc-export-json"));assert.ok(backup.sessions[0].students.some(x=>x.code==="QA-TEMP-ONLY"));assert.ok(!JSON.parse(before[0]).sessions[0].students.some(x=>x.code==="QA-TEMP-ONLY"))}else assert.match(await p.locator("#pc-status").innerText(),/Не удалось|не сохран/i);
  console.log("PASS ordinary quota path explicit temporary/failure boundary",temp?"temporary":"refused",answers.length);
  await p.evaluate(()=>Storage.prototype.setItem=window.__qaNativeSet);await p.reload();await settle(p);await p.locator("#pc-session").selectOption(id);assert.equal(await p.locator("#pc-roster").getByText("QA-TEMP-ONLY",{exact:true}).count(),0);assert.deepEqual(await raw(p),before);
  // The revocation marker must disappear first. Deliberately deny only
  // journal removal, leaving residual private bytes. Stale tab cannot
  // re-enable them or accept writes/exports; report any residual UX truth gap.
  const q=await open("teachers.html");await q.locator("#pc-session").selectOption(id);await p.locator("#pc-jump").selectOption("pp-classroom");await p.locator("#pc-student-code").fill("QA-STALE-UNSAVED");
  await q.evaluate(([j,c])=>{window.__qaRemoveOrder=[];Storage.prototype.removeItem=function(k){if(k===j||k===c)window.__qaRemoveOrder.push(k);if(k===j)throw new DOMException("Synthetic residual journal deny","SecurityError");return window.__qaNativeRemove.call(this,k)}},[J,C]);q.on("dialog",d=>d.accept());await q.locator("#pc-consent").uncheck();await settle(q);
  const residual=await raw(q);assert.equal(residual[1],null);assert.equal(residual[0],before[0]);const order=await q.evaluate(()=>window.__qaRemoveOrder);assert.deepEqual(order.slice(0,2),[C,J]);
  await p.waitForFunction(()=>!PP_CLASSROOM_APP.isEnabled());assert.equal(await p.locator("#pc-workspace").isVisible(),false);assert.equal(await q.locator("#pc-workspace").isVisible(),false);assert.equal(await q.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);
  assert.equal(await p.locator("#pc-export-json").isVisible(),false);assert.deepEqual(await raw(p),residual);
  const qText=await q.locator("#pp-classroom").innerText();assert.doesNotMatch(qText,/локальный журнал удалён с этого устройства/i);assert.match(qText,/удал|остат|сохран/i);assert.doesNotMatch((await getPDF(p)).replace(/\s/g,""),/QA-(?:ACCEPTED-01|STALE-UNSAVED)/);
  console.log("PASS consent removed before denied journal deletion, residual bytes not rehydrated; stale and revoking tabs hidden/no export; no false success: "+qText.replace(/\s+/g," ").slice(0,220));
  // New revision offers explicit residual cleanup without re-granting
  // consent. Reload alone must not remove or rehydrate residual bytes.
  await q.reload();await settle(q);assert.equal(await q.locator("#pc-workspace").isVisible(),false);assert.deepEqual(await raw(q),residual);
  const deleteResidual=q.locator("#pc-delete-residual");
  if(await deleteResidual.isVisible()){
   q.removeAllListeners("dialog");q.once("dialog",d=>d.dismiss());await deleteResidual.click();await settle(q);assert.deepEqual(await raw(q),residual);assert.equal(await q.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);
   q.once("dialog",d=>d.dismiss());await q.locator("#pc-consent").click();await settle(q);assert.deepEqual(await raw(q),residual);assert.equal(await q.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);assert.equal(await q.locator("#pc-consent").isChecked(),false);
   q.once("dialog",d=>d.accept());await deleteResidual.click();await settle(q);await q.waitForFunction(([j,c])=>localStorage.getItem(j)===null&&localStorage.getItem(c)===null,[J,C]);assert.equal(await q.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);assert.equal(await q.locator("#pc-workspace").isVisible(),false);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isEnabled()),false);
   console.log("PASS explicit residual cleanup after reload, cancel deletion/fresh re-consent keeps bytes, accept deletes without granting consent or rehydration");
  }else{console.log("RESIDUAL-CLEANUP-ABSENT old prototype, no assertion of cleanup");}
  await q.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await c.close();
}
assert.ok(requests.every(([method,url])=>method==="GET"&&!/QA-(?:PRIVATE|FOREIGN|STALE|TEMP)/i.test(url)));console.log("PASS all synthetic data remained local, no marker in request URL");
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
