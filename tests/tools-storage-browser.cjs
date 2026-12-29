"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const CK = "pp-first-aid-checklist-v1", TK = "pp-tourniquet-start-v1";
(async()=> {
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});
 let groups=0;
 try {
  for(const lang of ["ru","en","zh"]) {
   const context=await browser.newContext({serviceWorkers:"block"});
   await context.addInitScript(({lang,CK,TK})=>{
     localStorage.setItem("pp-lang",lang);
     window.__toolsFault={read:[],write:[],remove:[]};
     const methods={read:Storage.prototype.getItem,write:Storage.prototype.setItem,remove:Storage.prototype.removeItem};
     window.__toolsRawGet=key=>methods.read.call(localStorage,key);
     window.__toolsNow=Date.now.bind(Date);
     for(const [name,method] of [["read","getItem"],["write","setItem"],["remove","removeItem"]]){
       Storage.prototype[method]=function(key,...args){if((key===CK||key===TK)&&window.__toolsFault[name].includes(key))throw new Error("Synthetic storage denial");return methods[name].call(this,key,...args);};
     }
   },{lang,CK,TK});
   const errors=[];
   const a=await context.newPage(),b=await context.newPage();
   for(const p of [a,b]) {
     p.on("pageerror",e=>errors.push(e.message));
     assert.ok((await p.goto(base+"/tools.html"))?.ok());
     await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
   }
   const check=(p,id)=>p.locator(`#checklist input[data-check="${id}"]`);
   const raw=(p,key)=>p.evaluate(key=>window.__toolsRawGet(key),key);
   const awaitValue=(p,key,value)=>p.waitForFunction(([key,value])=>window.__toolsRawGet(key)===value,[key,value]);
   const fault=(p,op,key,on=true)=>p.evaluate(({op,key,on})=>{window.__toolsFault[op]=on?[key]:[];},{op,key,on});
   const reset=async(p)=>{await p.locator("#cl-reset").click();await awaitValue(p,CK,"[]");};

   // Two actual contexts within one browser share storage; individual intents merge, reset never resurrects old marks.
   await check(a,"1").check(); await awaitValue(a,CK,'["1"]');
   await check(b,"2").check(); await awaitValue(b,CK,'["1","2"]');
   await a.waitForFunction(()=>document.querySelector('#checklist input[data-check="2"]').checked);
   await reset(a);
   await check(b,"3").check(); await awaitValue(b,CK,'["3"]');
   await b.waitForFunction(()=>!document.querySelector('#checklist input[data-check="1"]').checked&&!document.querySelector('#checklist input[data-check="2"]').checked);
   await reset(b);
   if(await a.evaluate(()=>!!navigator.locks)){
     await Promise.all([check(a,"4").check(),check(b,"5").check()]);
     await awaitValue(a,CK,'["4","5"]');
   }
   groups++; console.log(lang+": merged tabs, reset and lock concurrency passed");

   // Read/write failures preserve previously stored values and keep the error visible.
   await reset(a); await check(a,"1").check(); await awaitValue(a,CK,'["1"]');
   await fault(a,"read",CK);await check(a,"2").check();await a.locator("#cl-storage-warning").waitFor({state:"visible"});
   assert.equal(await raw(a,CK),'["1"]');
   assert.equal(await check(a,"2").isChecked(),true);
   await fault(a,"read",CK,false);await check(a,"3").check();
   assert.equal(await raw(a,CK),'["1"]',"ordinary edits cannot overwrite storage after a failed read");
   await reset(a);await a.locator("#cl-storage-warning").waitFor({state:"hidden"});
   await fault(a,"write",CK);await check(a,"4").check();await a.locator("#cl-storage-warning").waitFor({state:"visible"});
   assert.equal(await raw(a,CK),'[]');
   await fault(a,"write",CK,false);await reset(a);await a.locator("#cl-storage-warning").waitFor({state:"hidden"});
   const corrupt="{SYNTHETIC_BAD_CHECKS";
   await a.evaluate(({CK,corrupt})=>localStorage.setItem(CK,corrupt),{CK,corrupt});await a.reload();
   await a.waitForFunction(lang=>document.documentElement.lang===lang,lang);
   await a.locator("#cl-storage-warning").waitFor({state:"visible"});await check(a,"1").check();
   assert.equal(await raw(a,CK),corrupt);
   await reset(a);await a.locator("#cl-storage-warning").waitFor({state:"hidden"});
   groups++; console.log(lang+": read/write denial, explicit recovery and malformed storage passed");

   // Timer state follows the stored timestamp without inventing negative elapsed time.
   await a.locator("#tq-start").click();const saved=await raw(a,TK);assert.ok(Number(saved)>0);
   await b.waitForFunction(()=>document.querySelector("#tq-panel").classList.contains("is-running"));
   const past=Number(saved)-180000;
   await a.evaluate(past=>{Date.now=()=>past;document.dispatchEvent(new Event("visibilitychange"));},past);
   assert.equal(await a.locator("#tq-clock").textContent(),"--:--");
   await a.addInitScript(past=>{Date.now=()=>past;},past); await a.reload();
   await a.waitForFunction(lang=>document.documentElement.lang===lang,lang);
   assert.equal(await raw(a,TK),saved);
   assert.equal(await a.locator("#tq-clock").textContent(),"--:--");
   await a.evaluate(saved=>{Date.now=()=>Number(saved)+120000;document.dispatchEvent(new Event("visibilitychange"));},saved);
   assert.equal(await a.locator("#tq-clock").textContent(),"02:00");
   await a.evaluate(saved=>{Date.now=()=>Number(saved)+60000;document.dispatchEvent(new Event("visibilitychange"));},saved);
   assert.equal(await a.locator("#tq-clock").textContent(),"--:--");
   await a.evaluate(saved=>{Date.now=()=>Number(saved)+180000;document.dispatchEvent(new Event("visibilitychange"));},saved);
   assert.equal(await a.locator("#tq-clock").textContent(),"03:00");
   groups++;console.log(lang+": timer backward clock, reload and explicit uncertain display passed");

   // A local timer can be used after storage denial but cannot claim to be durable.
   await fault(a,"write",TK);await a.locator("#tq-start").click();await a.locator("#tq-storage-warning").waitFor({state:"visible"});
   assert.equal(await raw(a,TK),saved);
   await fault(a,"write",TK,false);await fault(a,"remove",TK);
   await a.locator("#tq-reset").click();assert.equal(await raw(a,TK),saved);assert.equal(await a.locator("#tq-clock").textContent(),"00:00");
   await a.locator("#tq-storage-warning").waitFor({state:"visible"});
   await fault(a,"remove",TK,false);await a.locator("#tq-reset").click();assert.equal(await raw(a,TK),null);
   await a.locator("#tq-storage-warning").waitFor({state:"hidden"});
   await b.waitForFunction(()=>!document.querySelector("#tq-panel").classList.contains("is-running"));
   groups++;console.log(lang+": timer write/delete refusal and explicit recovery passed");
   assert.deepEqual(errors,[]);
   await context.close();

   const noLocks=await browser.newContext({serviceWorkers:"block"});
   await noLocks.addInitScript(lang=>{localStorage.setItem("pp-lang",lang);Object.defineProperty(navigator,"locks",{configurable:true,value:undefined});},lang);
   const x=await noLocks.newPage(),y=await noLocks.newPage();
   for(const p of [x,y]){assert.ok((await p.goto(base+"/tools.html"))?.ok());await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);}
   await check(x,"1").check();await check(y,"2").check();
   assert.equal(await y.evaluate(CK=>localStorage.getItem(CK),CK),'["1","2"]');
   await x.locator("#cl-reset").click();await check(y,"3").check();
   assert.equal(await y.evaluate(CK=>localStorage.getItem(CK),CK),'["3"]');
   groups++;console.log(lang+": fallback without Web Locks passed sequential stale-tab regression");
   await noLocks.close();
  }
  console.log(`Tools state passed ${groups}/15 actual Chromium scenario groups (RU/EN/ZH).`);
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
