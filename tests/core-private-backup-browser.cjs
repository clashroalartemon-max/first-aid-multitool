"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),bank=require("../scenarios/bank.json").items;
const testFixture=require("../tests/test-02-algoritm.json");
const key="pp-progress-v1",adaptive="pp-adaptive-learning-v1",gen="pp-progress-generation-v1",lock="pp-local-learning-journal-v1";
async function wait(p,f,arg){await p.waitForFunction(f,arg,{timeout:20000});}
async function state(p){return p.evaluate(([k,a,g])=>[localStorage.getItem(k),localStorage.getItem(a),localStorage.getItem(g),localStorage.getItem("pp-progress-consent")],[key,adaptive,gen]);}
async function complete(p,id){await p.goto(base+"/scenarios.html?case="+id);const a=bank.find(x=>x.id===id);await p.locator("#scn-choices [data-choice]").first().waitFor();await p.locator('[data-choice="'+a.scenes[a.start].choices.findIndex(c=>c.correct)+'"]').click();await p.locator(".pp-quality").waitFor();await wait(p,()=>PP_PROGRESS.pending()===0);await p.goto(base+"/progress.html");}
async function preview(p,buffer,pattern=/Предпросмотр готов/){await p.locator("#pp-core-backup-file").setInputFiles({name:"private-points.json",mimeType:"application/json",buffer});await wait(p,pat=>new RegExp(pat).test(document.getElementById("pp-core-backup-status").textContent),pattern.source);}
async function restore(p,pattern){p.once("dialog",d=>d.accept());await p.locator("#pp-core-backup-restore").click();await wait(p,pat=>new RegExp(pat).test(document.getElementById("pp-core-backup-status").textContent),pattern.source);}
async function exportFile(p){const d=p.waitForEvent("download");await p.locator("#pp-core-backup-export").click();return fs.readFileSync(await (await d).path());}
async function hold(p){await p.evaluate(name=>{window.ready=false;navigator.locks.request(name,()=>{window.ready=true;return new Promise(resolve=>window.release=resolve);});},lock);await wait(p,()=>window.ready===true);}
async function pending(p){await wait(p,async name=>(await navigator.locks.query()).pending.some(x=>x.name===name),lock);}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce",viewport:{width:320,height:800},acceptDownloads:true}),a=await ctx.newPage(),other=await ctx.newPage();
  await a.goto(base+"/progress.html");assert.equal(await a.locator("#pp-core-backup-file").count(),0);
  await a.locator("#pp-consent-toggle").check();await wait(a,()=>localStorage.getItem("pp-progress-consent")==="1");
  await complete(a,"s031");const one=await state(a),buffer=await exportFile(a),data=JSON.parse(buffer);
  assert.equal(data.format,"pp-core-private-backup");assert.equal(data.progress.xp,3);assert.ok(!("generation" in data.progress));assert.ok(!("selfRestored" in data.progress));assert.deepEqual(await state(a),one);
  await complete(a,"s032");const two=await state(a);
  await preview(a,buffer);assert.match(await a.locator("#pp-core-backup-preview").innerText(),/Сейчас: 6 XP/);assert.deepEqual(await state(a),two);
  a.once("dialog",d=>d.dismiss());await a.locator("#pp-core-backup-restore").click();assert.deepEqual(await state(a),two);
  await a.locator("#pp-core-backup-cancel").click();assert.deepEqual(await state(a),two);
  await preview(a,buffer);await restore(a,/Баллы и достижения заменены/);
  let restored=await state(a);assert.deepEqual(restored.slice(1),two.slice(1));const copy=JSON.parse(restored[0]);assert.equal(copy.selfRestored,true);delete copy.selfRestored;delete copy.generation;assert.deepEqual(copy,data.progress);
  await a.reload();assert.equal(await a.evaluate(()=>PP_PROGRESS.get().selfRestored),true);await a.getByText("Личный игровой прогресс восстановлен",{exact:false}).waitFor();
  // A real repeated completed case does not mint XP; a new case does, retaining provenance.
  await complete(a,"s031");assert.equal(await a.evaluate(()=>PP_PROGRESS.get().xp),3);
  await complete(a,"s033");assert.equal(await a.evaluate(()=>PP_PROGRESS.get().xp),6);assert.equal(await a.evaluate(()=>PP_PROGRESS.get().selfRestored),true);
  const current=await state(a);
  const invalid=[Buffer.from([0xff,0xfe]),Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),buffer]),Buffer.alloc(128*1024+1,65),Buffer.from(buffer.toString().replace('"version":1','"version":2')),Buffer.from(buffer.toString().replace('"version":1','"version":1,"generation":"foreign"')),Buffer.from(buffer.toString().replace('"version":1','"version":1,"version":1')),Buffer.from(buffer.toString().replace('"xp":3','"xp":0')),Buffer.from(buffer.toString().replace('"done":1','"done":2')),Buffer.from(buffer.toString().replace('"first_scn":','"xp_300":')),Buffer.from(JSON.stringify({...data,progress:{...data.progress,history:[...data.progress.history,...data.progress.history]}}))];
  for(const bad of invalid){await preview(a,bad,/Копия не принята/);assert.deepEqual(await state(a),current);}
  // Old-format absence of generation and reviews explicitly supported in separate context.
  const oldCtx=await b.newContext({serviceWorkers:"block",acceptDownloads:true}),old=await oldCtx.newPage();await old.goto(base+"/progress.html");
  await old.evaluate(progress=>{localStorage.setItem("pp-progress-consent","1");delete progress.reviews;localStorage.setItem("pp-progress-v1",JSON.stringify(progress));},data.progress);await old.reload();
  const legacy=await state(old),legacyFile=await exportFile(old);assert.deepEqual(JSON.parse(legacyFile).progress.reviews,{});assert.deepEqual(await state(old),legacy);await preview(old,legacyFile);await restore(old,/Баллы и достижения заменены/);assert.equal((await state(old))[2],null);assert.equal(await old.evaluate(()=>PP_PROGRESS.get().selfRestored),true);await oldCtx.close();
  // Ambiguous current bytes are not normalized away during preview.
  const ambiguous=current[0].replace('"xp":6','"xp":6,"xp":6');
  await a.evaluate(raw=>localStorage.setItem("pp-progress-v1",raw),ambiguous);
  await preview(a,buffer,/Копия не принята/);assert.equal((await state(a))[0],ambiguous);
  await a.evaluate(raw=>localStorage.setItem("pp-progress-v1",raw),current[0]);await a.reload();
  // Other tab completes after preview -> stale CAS.
  await preview(a,buffer);await complete(other,"s034");const fresh=await state(a);assert.notEqual(fresh[0],current[0]);
  await restore(a,/Восстановление отменено/);assert.deepEqual(await state(a),fresh);
  // Quota and queued read denial.
  await preview(a,buffer);await a.evaluate(()=>{window.setReal=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="pp-progress-v1")throw new DOMException("Test quota","QuotaExceededError");return window.setReal.call(this,k,v);};});
  await restore(a,/Прежние байты подтверждены/);assert.deepEqual(await state(a),fresh);await a.evaluate(()=>Storage.prototype.setItem=window.setReal);
  await preview(a,buffer);await other.goto(base+"/progress.html");await hold(other);
  a.once("dialog",d=>d.accept());await a.locator("#pp-core-backup-restore").click();await pending(other);
  await a.evaluate(()=>{window.getReal=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==="pp-progress-v1")throw Error("Read denied");return window.getReal.call(this,k);};});
  await other.evaluate(()=>window.release());await wait(a,()=>document.getElementById("pp-core-backup-status").textContent.includes("Восстановление отменено"));assert.deepEqual(await state(other),fresh);await a.evaluate(()=>Storage.prototype.getItem=window.getReal);
  // Postwrite verification denied even for consent: show unknown, hide controls, no rollback.
  await preview(a,buffer);
  await a.evaluate(()=>{const set=Storage.prototype.setItem,get=Storage.prototype.getItem;let wrote=false;Storage.prototype.setItem=function(k,v){set.call(this,k,v);if(k==="pp-progress-v1")wrote=true;};Storage.prototype.getItem=function(k){if(wrote&&k==="pp-progress-consent")throw Error("Postwrite consent read denied");return get.call(this,k);};});
  await restore(a,/Исход записи неизвестен/);assert.equal(await a.locator("#pp-core-backup-file").count(),0);assert.equal(JSON.parse((await state(other))[0]).xp,3);assert.deepEqual((await state(other)).slice(1),fresh.slice(1));await a.reload();
  // True opt-out while pending: denied lock requests use existing privacy fallback.
  await preview(a,buffer);await other.goto(base+"/progress.html");await hold(other);
  a.once("dialog",d=>d.accept());await a.locator("#pp-core-backup-restore").click();await pending(other);
  await other.evaluate(()=>Object.defineProperty(navigator,"locks",{value:{request(){return Promise.reject(Error("synthetic lock denial"));}},configurable:true}));
  other.once("dialog",d=>d.accept());await other.locator("#pp-consent-toggle").uncheck();await wait(a,()=>localStorage.getItem("pp-progress-consent")!=="1");await other.evaluate(()=>window.release());await wait(a,()=>PP_PROGRESS.pending()===0);
  assert.equal((await state(other))[0],null);assert.equal(await a.locator("#pp-core-backup-root").isVisible(),false);
  // No lock allows download/preview, no hidden restore action.
  await a.reload();await a.evaluate(()=>Object.defineProperty(navigator,"locks",{value:undefined,configurable:true}));await a.locator("#pp-consent-toggle").check();await wait(a,()=>localStorage.getItem("pp-progress-consent")==="1");const blank=await state(a);await preview(a,buffer);assert.equal(await a.locator("#pp-core-backup-restore").isVisible(),false);assert.deepEqual(await state(a),blank);
  // Restore again with locks; explicit reset removes provenance.
  await a.reload();await preview(a,buffer);await restore(a,/Баллы и достижения заменены/);a.once("dialog",d=>d.accept());await a.locator("#pp-reset").click();await wait(a,()=>PP_PROGRESS.pending()===0);assert.equal(await a.evaluate(()=>PP_PROGRESS.get().selfRestored),false);
  // Real quiz best/review and XP survive a separately selected restore.
  await a.goto(base+"/tests.html");await a.locator('[data-test="test-02-algoritm.json"]').click();
  for(let i=0;i<testFixture.questions.length;i++){
   await a.locator("#q-next").waitFor();
   if(await a.locator("#q-input").count())await a.locator("#q-input").fill("TEST");
   else await a.locator(".q-opt input").first().check();
   await a.locator("#q-next").click();if(await a.locator(".q-opt input:disabled,#q-input:disabled").count())await a.locator("#q-next").click();
  }
  await a.locator(".review-item").first().waitFor();await wait(a,()=>PP_PROGRESS.pending()===0);await a.goto(base+"/progress.html");
  const quizFile=await exportFile(a),quiz=JSON.parse(quizFile).progress;
  assert.equal(typeof quiz.tests["test-02-algoritm.json"],"number");assert.ok(quiz.reviews["test-02-algoritm.json"]);
  const beforeQuizRestore=await state(a);await preview(a,quizFile);await restore(a,/Баллы и достижения заменены/);const afterQuizRestore=await state(a);
  assert.deepEqual(afterQuizRestore.slice(1),beforeQuizRestore.slice(1));
  const quizState=JSON.parse(afterQuizRestore[0]);assert.deepEqual(quizState.tests,quiz.tests);assert.deepEqual(quizState.reviews,quiz.reviews);assert.equal(quizState.xp,quiz.xp);
  for(const [lang,title] of [["en","Private points and achievements backup"],["zh","个人积分及成就备份"]]){await a.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);await a.reload();await a.locator("#pp-core-backup-root").getByRole("heading",{name:title}).waitFor();assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  console.log("Core private backup: actual download/preview/cancel/replace; adaptive exact untouched, durable selfRestored and no XP duplicate, subsequent completion/reset, old no-generation/no-reviews; 10 invalid files, corrupt current, actual quiz best/review, stale CAS, quota/read denial, unknown consent read, queued opt-out, no-lock preview, RU/EN/ZH 320px PASS.");
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
