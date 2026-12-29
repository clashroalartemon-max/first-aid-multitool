"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
const lock="pp-local-learning-journal-v1";
const key="pp-progress-v1",adaptive="pp-adaptive-learning-v1",gen="pp-progress-generation-v1",consent="pp-progress-consent";
async function open(p,id){await p.goto(base+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();}
async function finish(p,id){const item=bank.find(x=>x.id===id);const i=item.scenes[item.start].choices.findIndex(x=>x.correct);assert.ok(i>=0);await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();}
async function wait(p,f,arg){await p.waitForFunction(f,arg,{timeout:20000,polling:50});}
async function all(p){return p.evaluate(([k,a,g,c])=>({p:JSON.parse(localStorage.getItem(k)||"null"),a:JSON.parse(localStorage.getItem(a)||"null"),g:localStorage.getItem(g),c:localStorage.getItem(c)}),[key,adaptive,gen,consent]);}
async function hold(p){await p.evaluate(name=>{window.__lockReady=false;navigator.locks.request(name,()=>{window.__lockReady=true;return new Promise(resolve=>window.__releaseLock=resolve);});},lock);await wait(p,()=>window.__lockReady);}
async function release(p){await p.evaluate(()=>window.__releaseLock());}
async function queue(p,n){await wait(p,async ([name,n])=>(await navigator.locks.query()).pending.filter(x=>x.name===name).length>=n,[lock,n]);}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"});
  const holder=await ctx.newPage(),a=await ctx.newPage(),x=await ctx.newPage(),y=await ctx.newPage();
  for(const p of [holder,a,x,y])p.setDefaultTimeout(20000);
  await holder.goto(base+"/progress.html");await a.goto(base+"/progress.html");
  assert.ok(await holder.evaluate(()=>!!navigator.locks));
  await a.locator("#pp-consent-toggle").check();await wait(a,()=>localStorage.getItem("pp-progress-consent")==="1"&&PP_PROGRESS.enabled()&&PP_PROGRESS.pending()===0);
  await Promise.all([open(x,"s031"),open(y,"s032")]);
  await hold(holder);
  await Promise.all([finish(x,"s031"),finish(y,"s032")]);
  await queue(holder,4);
  assert.equal((await all(a)).p.scn.done,0);
  assert.equal(await x.evaluate(()=>PP_PROGRESS.pending()),2);
  await release(holder);
  await Promise.all([wait(x,()=>PP_PROGRESS.pending()===0),wait(y,()=>PP_PROGRESS.pending()===0)]);
  await wait(a,()=>JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||"{}").attempts?.length===2&&JSON.parse(localStorage.getItem("pp-progress-v1")).scn.done===2);
  let s=await all(a);assert.deepEqual(Object.keys(s.p.scn.completed).sort(),["s031","s032"]);assert.deepEqual(s.a.attempts.map(x=>x.id).sort(),["s031","s032"]);assert.equal(s.p.xp,6);assert.equal(s.p.generation,s.g);assert.equal(s.a.generation,s.g);
  console.log("Actual simultaneous completions held at same Web Lock: both journals retain both distinct records and exact XP.");
  // Reset queued before a result must invalidate that result's captured generation.
  const epoch=s.g;
  await open(x,"s033");await hold(holder);
  a.once("dialog",d=>d.accept());await a.locator("#pp-reset").click();await queue(holder,1);
  await finish(x,"s033");await queue(holder,3);await release(holder);
  await wait(a,async name=>(await navigator.locks.query()).held.filter(x=>x.name===name).length===0&&(await navigator.locks.query()).pending.filter(x=>x.name===name).length===0,lock);
  s=await all(a);assert.notEqual(s.g,epoch);assert.equal(s.p.scn.done,0);assert.equal(s.a,null);
  await open(x,"s034");await finish(x,"s034");await wait(a,()=>JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||"{}").attempts?.length===1);
  s=await all(a);assert.deepEqual(Object.keys(s.p.scn.completed),["s034"]);assert.equal(s.a.attempts[0].id,"s034");
  console.log("Reset before queued completion discards old epoch, next actual attempt retained.");
  // Read/write errors must not replace the old journal.
  const original=await a.evaluate(([k,a])=>[localStorage.getItem(k),localStorage.getItem(a)],[key,adaptive]);
  await open(x,"s035");
  await x.evaluate(()=>{const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==="pp-progress-v1"||k==="pp-adaptive-learning-v1")throw Error("test read denied");return get.call(this,k);};});
  await finish(x,"s035");await wait(x,()=>PP_PROGRESS.pending()===0);
  assert.deepEqual(await a.evaluate(([k,a])=>[localStorage.getItem(k),localStorage.getItem(a)],[key,adaptive]),original);
  // A rejected lock is not retried as an unsafe uncoordinated write.
  await open(x,"s035");
  await x.evaluate(()=>{navigator.locks.request=()=>Promise.reject(Error("test lock denial"));});
  await finish(x,"s035");await wait(x,()=>PP_PROGRESS.pending()===0);
  assert.deepEqual(await a.evaluate(([k,a])=>[localStorage.getItem(k),localStorage.getItem(a)],[key,adaptive]),original);
  await x.locator(".pp-toast").first().waitFor();
  console.log("Denied read and denied lock preserve saved bytes and show warning.");
  // Reset generation failure preserves both old journals and consent.
  await a.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="pp-progress-generation-v1")throw Error("generation denied");return set.call(this,k,v);};});
  a.once("dialog",d=>d.accept());await a.locator("#pp-reset").click();await wait(a,()=>PP_PROGRESS.pending()===0);
  assert.deepEqual(await a.evaluate(([k,a])=>[localStorage.getItem(k),localStorage.getItem(a)],[key,adaptive]),original);
  // Revoke preceding a queued result: no saved records reappear.
  await open(x,"s036");await hold(holder);
  a.once("dialog",d=>d.accept());await a.locator("#pp-consent-toggle").uncheck();await queue(holder,1);
  await finish(x,"s036");await queue(holder,3);await release(holder);
  await wait(a,async name=>(await navigator.locks.query()).held.filter(x=>x.name===name).length===0&&(await navigator.locks.query()).pending.filter(x=>x.name===name).length===0,lock);
  s=await all(a);assert.deepEqual(s,{p:null,a:null,g:null,c:null});
  console.log("Revocation before queued result prevents resurrection in either journal.");
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
