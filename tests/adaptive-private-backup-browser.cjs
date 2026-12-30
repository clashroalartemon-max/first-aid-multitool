"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),bank=require("../scenarios/bank.json").items;
const key="pp-adaptive-learning-v1",core="pp-progress-v1",gen="pp-progress-generation-v1",lock="pp-local-learning-journal-v1";
async function wait(p,f,arg){await p.waitForFunction(f,arg,{timeout:20000});}
async function state(p){return p.evaluate(([k,c,g])=>[localStorage.getItem(k),localStorage.getItem(c),localStorage.getItem(g),localStorage.getItem("pp-progress-consent")],[key,core,gen]);}
async function complete(p,id){await p.goto(base+"/scenarios.html?case="+id);const a=bank.find(x=>x.id===id);await p.locator("#scn-choices [data-choice]").first().waitFor();await p.locator('[data-choice="'+a.scenes[a.start].choices.findIndex(c=>c.correct)+'"]').click();await p.locator(".pp-quality").waitFor();await wait(p,()=>PP_PROGRESS.pending()===0);await p.goto(base+"/progress.html");}
async function preview(p,buffer,pattern=/Предпросмотр готов/){await p.locator("#pp-backup-file").setInputFiles({name:"private.json",mimeType:"application/json",buffer});await wait(p,pat=>new RegExp(pat).test(document.getElementById("pp-backup-status").textContent),pattern.source);}
async function restore(p,pattern){p.once("dialog",d=>d.accept());await p.locator("#pp-backup-restore").click();await wait(p,pat=>new RegExp(pat).test(document.getElementById("pp-backup-status").textContent),pattern.source);}
async function hold(p){await p.evaluate(name=>{navigator.locks.request(name,()=>{window.ready=true;return new Promise(resolve=>window.release=resolve);});},lock);await wait(p,()=>window.ready===true);}
async function pending(p){await wait(p,async name=>(await navigator.locks.query()).pending.some(x=>x.name===name),lock);}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce",viewport:{width:320,height:800},acceptDownloads:true});
  const a=await ctx.newPage(),other=await ctx.newPage();
  await a.goto(base+"/progress.html");assert.equal(await a.locator("#pp-backup-file").count(),0);
  await a.locator("#pp-consent-toggle").check();await wait(a,()=>localStorage.getItem("pp-progress-consent")==="1");
  await complete(a,"s031");
  const initial=await state(a);
  const d=a.waitForEvent("download");await a.locator("#pp-backup-export").click();const file=await d;
  const buffer=fs.readFileSync(await file.path());const parsed=JSON.parse(buffer);
  assert.equal(parsed.format,"pp-adaptive-private-backup");assert.equal(parsed.attempts.length,1);assert.ok(parsed.attempts[0].attemptId);assert.ok(!("generation" in parsed));
  assert.deepEqual(await state(a),initial);
  await complete(a,"s032");const two=await state(a);
  await preview(a,buffer);assert.deepEqual(await state(a),two);
  assert.match(await a.locator("#pp-backup-preview").innerText(),/Сейчас попыток: 2; в копии: 1/);
  // Explicit cancellation and refusal preserve bytes.
  a.once("dialog",d=>d.dismiss());await a.locator("#pp-backup-restore").click();assert.deepEqual(await state(a),two);
  await a.locator("#pp-backup-cancel").click();assert.deepEqual(await state(a),two);
  await preview(a,buffer);await restore(a,/Личный журнал заменён/);
  let restored=await state(a);assert.deepEqual(restored.slice(1),two.slice(1));assert.deepEqual(JSON.parse(restored[0]).attempts,parsed.attempts);
  await a.reload();assert.equal(await a.evaluate(()=>PP_ADAPTIVE.snapshot().length),1);
  // Strict wrong files produce no writes.
  const invalid=[Buffer.from([0xff,0xfe]),Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),buffer]),Buffer.alloc(256*1024+1,65),Buffer.from(buffer.toString().replace('"version":1','"version":2')),Buffer.from(buffer.toString().replace('"version":1','"version":1,"generation":"foreign"')),Buffer.from(buffer.toString().replace('"version":1','"version":1,"version":1')),Buffer.from(JSON.stringify({...parsed,attempts:[parsed.attempts[0],parsed.attempts[0]]}))];
  for(const bad of invalid){await preview(a,bad,/Копия не принята/);assert.deepEqual(await state(a),restored);}
  // Other-tab actual completion after preview invalidates exact snapshot.
  await preview(a,buffer);await complete(other,"s033");const newState=await state(a);assert.notEqual(newState[0],restored[0]);
  await restore(a,/Восстановление отменено/);assert.deepEqual(await state(a),newState);
  // Quota fault preserves bytes, outcome confirmed.
  await preview(a,buffer);await a.evaluate(()=>{window.setReal=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="pp-adaptive-learning-v1")throw new DOMException("Test quota","QuotaExceededError");return window.setReal.call(this,k,v);};});
  await restore(a,/Прежние байты подтверждены/);assert.deepEqual(await state(a),newState);
  await a.evaluate(()=>Storage.prototype.setItem=window.setReal);
  // Read fault on queued commit (not in preview). No write.
  await preview(a,buffer);await other.goto(base+"/progress.html");await hold(other);
  a.once("dialog",d=>d.accept());await a.locator("#pp-backup-restore").click();await pending(other);
  await a.evaluate(()=>{window.getReal=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==="pp-adaptive-learning-v1")throw Error("Read denied");return window.getReal.call(this,k);};});
  await other.evaluate(()=>window.release());await wait(a,()=>document.getElementById("pp-backup-status").textContent.includes("Восстановление отменено"));
  assert.deepEqual(await state(other),newState);
  await a.evaluate(()=>Storage.prototype.getItem=window.getReal);
  // Post-write verification deny must say uncertain, never success or rollback.
  await preview(a,buffer);
  await a.evaluate(()=>{window.setReal=Storage.prototype.setItem;window.getReal=Storage.prototype.getItem;let wrote=false;Storage.prototype.setItem=function(k,v){window.setReal.call(this,k,v);if(k==="pp-adaptive-learning-v1")wrote=true;};Storage.prototype.getItem=function(k){if(wrote&&k==="pp-adaptive-learning-v1")throw Error("Post-write read denied");return window.getReal.call(this,k);};});
  await restore(a,/Исход записи неизвестен/);assert.deepEqual(JSON.parse((await state(other))[0]).attempts,parsed.attempts);assert.deepEqual((await state(other)).slice(1),newState.slice(1));
  await a.reload();
  // Corrupt current duplicate key: preview must not replace it.
  const beforeCorrupt=await state(a),ambiguous=beforeCorrupt[0].replace('"version":1','"version":1,"version":1');
  await a.evaluate(raw=>localStorage.setItem("pp-adaptive-learning-v1",raw),ambiguous);
  await preview(a,buffer,/Копия не принята/);assert.equal((await state(a))[0],ambiguous);
  await a.evaluate(raw=>localStorage.setItem("pp-adaptive-learning-v1",raw),beforeCorrupt[0]);await a.reload();
  // Queue restore behind an actual lock, then revoke in another tab via
  // privacy-prioritized no-lock fallback; queued restore must not resurrect.
  await preview(a,buffer);await other.goto(base+"/progress.html");
  await other.evaluate(()=>{window.ready=false;});await hold(other);
  a.once("dialog",d=>d.accept());await a.locator("#pp-backup-restore").click();await pending(other);
  await other.evaluate(()=>Object.defineProperty(navigator,"locks",{value:{request(){return Promise.reject(Error("synthetic lock denial"));}},configurable:true}));
  other.once("dialog",d=>d.accept());await other.locator("#pp-consent-toggle").uncheck();await wait(a,()=>localStorage.getItem("pp-progress-consent")!=="1");
  await other.evaluate(()=>window.release());await wait(a,()=>PP_PROGRESS.pending()===0);
  assert.equal(await a.locator("#pp-adaptive-backup-root").isVisible(),false);assert.equal((await state(other))[0],null);
  // Lock unavailable permits preview only, with no implicit consent.
  await a.reload();await a.evaluate(()=>Object.defineProperty(navigator,"locks",{value:undefined,configurable:true}));
  await a.locator("#pp-consent-toggle").check();await wait(a,()=>localStorage.getItem("pp-progress-consent")==="1");
  const blank=await state(a);await preview(a,buffer);assert.equal(await a.locator("#pp-backup-restore").isVisible(),false);assert.match(await a.locator("#pp-backup-preview").innerText(),/только скачивание и предпросмотр/);assert.deepEqual(await state(a),blank);
  assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  for(const [lang,title] of [["en","Private attempt backup"],["zh","个人练习备份"]]){
   await a.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);await a.reload();
   await a.locator("#pp-adaptive-backup-root").getByRole("heading",{name:title}).waitFor();
   assert.ok(await a.locator("label[for=pp-backup-file]").isVisible());
   assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  console.log("Private adaptive backup actual browser: download/preview/refuse/cancel/replace/reload; XP, consent and generation unchanged; 7 invalid files preserve; concurrent stale, quota, queued read denial, uncertain postwrite, queued opt-out, corrupt current preservation, no-lock preview; RU/EN/ZH 320px PASS.");
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
