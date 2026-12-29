"use strict";
const assert=require("node:assert/strict");const {chromium}=require("playwright");
const base=process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173",key="pp-field-check-20261225";
async function run(browser,lang){
 const ctx=await browser.newContext({serviceWorkers:"block"});await ctx.addInitScript(saved=>localStorage.setItem("pp-lang",saved),lang);
 const a=await ctx.newPage(), b=await ctx.newPage();const errors=[];a.on("pageerror",e=>errors.push(e.message));b.on("pageerror",e=>errors.push(e.message));
 const controls=p=>p.locator("#field-list input");
 const raw=p=>p.evaluate(k=>localStorage.getItem(k),key);
 try{
  await a.goto(base+"/field.html");await controls(a).first().waitFor();
  await b.goto(base+"/field.html");await controls(b).first().waitFor();
  await controls(a).nth(0).check();await a.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").home===true,key);await controls(b).nth(1).check();await b.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").alg===true,key);
  let s=JSON.parse(await raw(a));console.log(lang+" two-tab marks="+JSON.stringify(s));if(!process.env.REPRO){assert.equal(s.home,true);assert.equal(s.alg,true);}
  await a.locator("#field-reset").click();await a.waitForFunction(k=>localStorage.getItem(k)===null,key);await controls(b).nth(2).check();await b.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").search===true,key);s=JSON.parse(await raw(a));console.log(lang+" after reset third mark="+JSON.stringify(s));if(!process.env.REPRO){assert.notEqual(s.home,true);assert.notEqual(s.alg,true);assert.equal(s.search,true);}
  if(!process.env.REPRO){
   await Promise.all([controls(a).nth(3).check(),controls(b).nth(4).check()]);
   await a.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k)||"{}");return s.scene===true&&s.tool===true;},key);
   await a.waitForFunction(()=>document.querySelectorAll("#field-list input:checked").length===3);
   console.log(lang+" simultaneous Web Locks merged");
  }
  await a.evaluate(k=>localStorage.setItem(k,"null"),key);await a.reload();await a.waitForTimeout(500);
  const count=await controls(a).count();console.log(lang+" malformed-null count="+count+" errors="+JSON.stringify(errors));
  if(!process.env.REPRO){assert.equal(count,8);assert.equal(await raw(a),"null");assert.ok(await a.locator("#field-storage-warning").isVisible());await controls(a).nth(0).check();assert.equal(await raw(a),"null");await a.locator("#field-reset").click();await a.waitForFunction(k=>localStorage.getItem(k)===null,key);assert.equal(await raw(a),null);assert.equal(await a.locator("#field-storage-warning").isVisible(),false);}
  if(!process.env.REPRO){
   await a.evaluate(k=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(name,val){if(name===k) throw Error("synthetic quota");return set.apply(this,arguments);};},key);
   await controls(a).nth(1).check();await a.locator("#field-storage-warning").waitFor();assert.ok(await a.locator("#field-storage-warning").isVisible());assert.equal(await raw(a),null);assert.deepEqual(errors,[]);
   console.log(lang+" explicit reset and quota warning passed");
  }
  console.log("PASS "+lang+" field storage");
 }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});try{for(const lang of ["ru","en","zh"])await run(browser,lang);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
